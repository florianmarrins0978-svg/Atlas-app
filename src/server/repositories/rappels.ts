import { and, desc, eq, isNull, isNotNull, lt, gt, or, sql } from "drizzle-orm";
import { withEntreprise } from "../db/with-entreprise";
import { chantiers, creneauxChantier, entreprises, envoisDevis, factures, rappelsVus, retoursIntervention } from "../db/schema";
import {
  lireRappels,
  normaliserRappels,
  reglagesPourLeRole,
  seuilAncienneté,
  rappelFactureDu,
  rappelEncoreTu,
  silenceApresVuJours,
  type GenreRappel,
  type GenreAcquittable,
  type GenreVu,
  type ReglagesRappels,
} from "../../lib/rappels";
import type { Ctx } from "./context";
import { getRole } from "../autorisation";
import { recoitLesRappels } from "../../lib/acces-roles";
import { dernierJourTravaille, retoursPasRecus, type JourTravaille } from "../../lib/retour-intervention";
import { creneauxOccupes, dernierJourDuChantier, finiDepuis } from "../../lib/creneaux-chantier";
import { A_SA_FACTURE, creneauxParChantier } from "./occupation-chantiers";
import type { Creneau, Moment } from "../../lib/disponibilites";
import { jourIso } from "../../lib/jour";
import { avoirsDesFactures } from "./avoirs";
import { apresAvoirs } from "@/lib/exigibilite-tva";

/**
 * Les quatre rappels : leur réglage, et ce qu'ils rappellent.
 *
 * **Tout passe par `withEntreprise`** — ici les données appartiennent bien à une
 * entreprise, contrairement au compte de la personne (`compte.ts`). Une requête
 * hors de ce cadre ne renverrait rien, silencieusement.
 */

export async function lireReglagesRappels(ctx: Ctx): Promise<ReglagesRappels> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [ligne] = await tx
      .select({
        chantierSansDevisJours: entreprises.rappelChantierSansDevisJours,
        devisSansReponseJours: entreprises.rappelDevisSansReponseJours,
        chantierNonFactureJours: entreprises.rappelChantierNonFactureJours,
        factureImpayeeJours: entreprises.rappelFactureImpayeeJours,
        factureImpayeeRythmeJours: entreprises.rappelFactureRythmeJours,
      })
      .from(entreprises)
      .where(eq(entreprises.id, ctx.entrepriseId))
      .limit(1);
    return lireRappels(ligne);
  });
}

export async function ecrireReglagesRappels(ctx: Ctx, saisie: Partial<ReglagesRappels>): Promise<ReglagesRappels> {
  const propre = normaliserRappels(saisie);
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    await tx
      .update(entreprises)
      .set({
        rappelChantierSansDevisJours: propre.chantierSansDevisJours,
        rappelDevisSansReponseJours: propre.devisSansReponseJours,
        rappelChantierNonFactureJours: propre.chantierNonFactureJours,
        rappelFactureImpayeeJours: propre.factureImpayeeJours,
        rappelFactureRythmeJours: propre.factureImpayeeRythmeJours,
      })
      .where(eq(entreprises.id, ctx.entrepriseId));
    return propre;
  });
}

export type Rappel = {
  genre: GenreRappel;
  chantierId: string;
  chantierNom: string;
  /** Depuis quand la situation dure — jamais un nombre de jours pré-calculé,
   *  pour que l'écran le formule dans sa langue. */
  depuis: Date;
  /**
   * Ce que porte le seul rappel d'impayé, et lui seul.
   *
   * **Le RESTE dû, jamais le total.** Sur une facture partiellement réglée,
   * afficher le total ferait réclamer une somme déjà encaissée ; afficher le
   * reste sans rappeler le total la ferait passer pour une petite facture. Les
   * deux sont donc là (sa planche, écran 1).
   */
  facture?: {
    id: string;
    numero: string;
    /** En centimes d'euro, pour que l'écran mette la forme sans arrondir deux fois. */
    resteDuCts: number;
    totalCts: number;
  };
};

/**
 * Ce qu'il y a à rappeler, maintenant.
 *
 * **`maintenant` est un PARAMÈTRE, jamais `new Date()` pris ici.** Sans cela,
 * aucune suite ne pourrait éprouver « au bout de sept jours » sans attendre
 * sept jours — et c'est exactement le contrôle qui compte.
 *
 * **Un rappel éteint ne coûte aucune requête.** Ce n'est pas une optimisation :
 * une requête jouée puis jetée finirait par être lue comme la preuve que le
 * rappel fonctionne, alors qu'il est coupé.
 */
export async function rappelsEnCours(ctx: Ctx, maintenant: Date): Promise<Rappel[]> {
  // **Le tri par rôle se fait ICI, pas à l'écran** : l'assistant lit cette
  // même fonction (`lire-rappels.ts`), et un commercial ne doit pas y retrouver
  // les factures qu'on lui cache à l'accueil (27 septembre 2026).
  const [lus, role] = await Promise.all([lireReglagesRappels(ctx), getRole(ctx)]);
  const reglages = reglagesPourLeRole(lus, role);
  if (
    reglages.chantierSansDevisJours === null &&
    reglages.devisSansReponseJours === null &&
    reglages.chantierNonFactureJours === null &&
    reglages.factureImpayeeJours === null
  ) {
    return [];
  }

  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const sortie: Rappel[] = [];

    // **Le chantier ouvert dont aucun devis n'est parti.** Sa demande du
    // 14 août 2026 — « comme la Mme Félicie, vue il y a quatorze jours, aucun
    // devis envoyé ».
    //
    // Il se lit sur le CHANTIER, pas sur un envoi : c'est ce qui le distingue
    // de « devis sans réponse » juste en dessous. Un devis jamais parti ne
    // laisse aucune ligne dans `envois_devis`, donc rien à interroger là-bas.
    if (reglages.chantierSansDevisJours !== null) {
      const seuil = seuilAncienneté(maintenant, reglages.chantierSansDevisJours);
      const lignes = await tx
        .select({ id: chantiers.id, nom: chantiers.nom, creeAt: chantiers.createdAt })
        .from(chantiers)
        .where(
          and(
            eq(chantiers.entrepriseId, ctx.entrepriseId),
            isNull(chantiers.deletedAt),
            isNull(chantiers.devisEnvoyeAt),
            // **Un chantier TERMINÉ ne réclame plus de devis.** Sans cette
            // ligne, un petit dépannage fait et clos sans devis rappellerait
            // pour toujours — et c'est justement le cas où le patron a raison
            // de ne pas en avoir fait.
            isNull(chantiers.termineAt),
            sql`${chantiers.createdAt} < ${seuil}`
          )
        )
        .orderBy(desc(chantiers.createdAt));

      for (const l of lignes) {
        sortie.push({
          genre: "chantier-sans-devis",
          chantierId: l.id,
          chantierNom: l.nom,
          depuis: l.creeAt,
        });
      }
    }

    if (reglages.devisSansReponseJours !== null) {
      const seuil = seuilAncienneté(maintenant, reglages.devisSansReponseJours);
      const lignes = await tx
        .select({
          chantierId: envoisDevis.chantierId,
          chantierNom: chantiers.nom,
          envoyeAt: envoisDevis.envoyeAt,
        })
        .from(envoisDevis)
        .innerJoin(chantiers, eq(envoisDevis.chantierId, chantiers.id))
        .where(
          and(
            eq(envoisDevis.entrepriseId, ctx.entrepriseId),
            isNull(envoisDevis.reponse),
            isNull(chantiers.deletedAt),
            // **Glissé hors de la liste, il ne revient pas par un rappel** : il
            // l'a retiré en sachant qu'il attendait. Un envoi parti APRÈS le
            // retrait, lui, se rappelle (`retireDeLaListe`, la même frontière).
            or(isNull(chantiers.retireDeLaListeAt), gt(envoisDevis.envoyeAt, chantiers.retireDeLaListeAt)),
            lt(envoisDevis.envoyeAt, seuil),
            // **Un lien EXPIRÉ a déjà sa propre alerte** (`EnvoiCaduc`, sur
            // l'accueil). Le rappeler ici une seconde fois ferait deux cartes
            // pour un seul devis, et le patron chercherait la différence.
            gt(envoisDevis.expireAt, maintenant)
          )
        )
        .orderBy(desc(envoisDevis.envoyeAt));

      // **Un seul rappel par chantier.** Un devis renvoyé en deuxième version
      // laisse deux envois : deux cartes pour un même chantier se lisent comme
      // deux chantiers qui dorment.
      const vus = new Set<string>();
      for (const l of lignes) {
        if (vus.has(l.chantierId)) continue;
        vus.add(l.chantierId);
        sortie.push({
          genre: "devis-sans-reponse",
          chantierId: l.chantierId,
          chantierNom: l.chantierNom,
          depuis: l.envoyeAt,
        });
      }
    }

    if (reglages.chantierNonFactureJours !== null) {
      const seuil = seuilAncienneté(maintenant, reglages.chantierNonFactureJours);
      // **Déclaré fini, ou sa facture qui attend** (sa 2 du 28 décembre 2026) :
      // ouverte avant son dernier jour, elle ne le déclare plus fini, et il
      // attend depuis la fin de ce dernier jour (`finiDepuis`), lu sur ses
      // demi-journées comme le planning les dessine. La fin écrite garde son
      // seuil en SQL ; les demi-journées ne se lisent que si une facture attend
      // sans elle : l'accueil et la tournée des notifications l'appellent.
      const lignes = await tx
        .select({
          id: chantiers.id,
          nom: chantiers.nom,
          termineAt: chantiers.termineAt,
          jour: chantiers.datePlanifiee,
          moment: chantiers.creneauDebut,
          dureeDemiJournees: chantiers.dureeDemiJournees,
          aSaFacture: A_SA_FACTURE,
        })
        .from(chantiers)
        .where(
          and(
            eq(chantiers.entrepriseId, ctx.entrepriseId),
            isNull(chantiers.deletedAt),
            isNull(chantiers.factureEnvoyeeAt),
            or(lt(chantiers.termineAt, seuil), and(isNull(chantiers.termineAt), A_SA_FACTURE))
          )
        );
      const poses = lignes.some((l) => l.termineAt === null)
        ? await creneauxParChantier(tx, ctx.entrepriseId)
        : new Map<string, Creneau[]>();

      for (const l of lignes) {
        const depuis = finiDepuis(l, dernierJourDuChantier(l, poses.get(l.id) ?? []));
        if (depuis === null || depuis >= seuil) continue;
        sortie.push({
          genre: "chantier-non-facture",
          chantierId: l.id,
          chantierNom: l.nom,
          depuis,
        });
      }
    }

    // ── Le quatrième : une facture dont le règlement n'est pas arrivé ─────
    //
    // **Depuis l'échéance INSCRITE SUR LA FACTURE — sa décision du 7 octobre
    // 2026**, qui remplace « A plus B » (16 août). Le délai des Réglages n'est
    // pas celui de chaque facture : un devis « comptant » ou une échéance
    // changée à la main faisaient prévenir un mois trop tard, ou relancer un
    // client qui n'était pas en retard. Ce que le client lit est la date qui
    // compte ; le jour de l'envoi ne sert qu'à une facture sans échéance.
    if (reglages.factureImpayeeJours !== null) {
      const lignes = await tx
        .select({
          id: factures.id,
          numero: factures.numeroCommercial,
          chantierId: factures.chantierId,
          chantierNom: chantiers.nom,
          dateEmission: factures.dateEmission,
          dateEcheance: factures.dateEcheance,
          totalHt: factures.totalHt,
          totalTva: factures.totalTva,
          totalTtc: factures.totalTtc,
          envoyeeLe: chantiers.factureEnvoyeeAt,
          repousseeLe: chantiers.rappelFactureRepousseLe,
          // **La somme des règlements décide, jamais un état posé à la main.**
          // Une facture marquée « payée » sans règlement enregistré, ou
          // l'inverse, se contrediraient — et c'est le premier des trois
          // pièges de sa planche.
          recu: sql<string>`COALESCE((
            SELECT SUM(p.montant) FROM paiements_facture p WHERE p.facture_id = ${factures.id}
          ), 0)`,
        })
        .from(factures)
        .innerJoin(chantiers, eq(factures.chantierId, chantiers.id))
        .where(
          and(
            eq(factures.entrepriseId, ctx.entrepriseId),
            eq(factures.statut, "emise"),
            isNull(chantiers.deletedAt),
            isNotNull(chantiers.factureEnvoyeeAt),
            // « Il ne me paiera pas » : il l'a dit, on ne le lui rappelle plus
            // (sa planche du 24 septembre 2026). La facture reste réclamable ;
            // c'est le rappel seul qui se tait.
            sql`NOT EXISTS (SELECT 1 FROM factures_non_payees n WHERE n.facture_id = ${factures.id})`
          )
        );

      // **Ce qu'il doit se compte APRÈS les avoirs** : sans eux, le rappel
      // réclamerait une somme qu'un avoir a déjà annulée.
      const avoirsParFacture = await avoirsDesFactures(tx, lignes.map((l) => l.id));

      for (const l of lignes) {
        const net = apresAvoirs({ ...l, avoirs: avoirsParFacture.get(l.id) ?? [] });
        const totalCts = Math.round(Number(net.totalTtc) * 100);
        const resteDuCts = totalCts - Math.round(Number(l.recu) * 100);
        // Soldée : elle sort du rappel le jour même, sans geste.
        if (resteDuCts <= 0) continue;

        // Une date civile en base : on la lit comme un jour, pas un instant.
        const echeance = l.dateEcheance ? new Date(`${l.dateEcheance}T00:00:00Z`) : l.envoyeeLe!;
        const du = rappelFactureDu({
          maintenant,
          echeance,
          apresJours: reglages.factureImpayeeJours,
          rythmeJours: reglages.factureImpayeeRythmeJours,
          // Une date civile en base : on la lit comme un jour, pas un instant.
          repousseeLe: l.repousseeLe ? new Date(`${l.repousseeLe}T00:00:00Z`) : null,
        });
        if (!du) continue;

        sortie.push({
          genre: "facture-impayee",
          chantierId: l.chantierId,
          chantierNom: l.chantierNom,
          // Ce qui compte pour lui, c'est le retard : on compte depuis
          // l'échéance, pas depuis l'envoi.
          depuis: echeance,
          facture: { id: l.id, numero: l.numero, resteDuCts, totalCts },
        });
      }
    }

    // ── Ce qu'il a déjà acquitté d'un « J'ai vu » ────────────────────────
    //
    // **Lu APRÈS coup, en une requête, et non genre par genre.** Trois requêtes
    // rendraient la même table trois fois ; et filtrer dans chaque bloc
    // dupliquerait la règle en trois exemplaires qui finiraient par diverger.
    //
    // L'impayé n'est pas concerné : son silence à lui vit sur le chantier
    // (`rappelFactureRepousseLe`) et il est déjà appliqué plus haut.
    // **Aucun rappel acquittable en vue : pas de requête.** Une requête jouée
    // puis jetée finit par être lue comme la preuve que l'acquit fonctionne.
    const acquittables = sortie.some((r) => r.genre !== "facture-impayee");
    const acquittements = acquittables
      ? await tx
          .select({ genre: rappelsVus.genre, chantierId: rappelsVus.chantierId, vuLe: rappelsVus.vuLe })
          .from(rappelsVus)
          .where(eq(rappelsVus.entrepriseId, ctx.entrepriseId))
      : [];
    const vus = new Map(acquittements.map((a) => [`${a.genre}:${a.chantierId}`, a.vuLe]));

    const parlants = sortie.filter((r) => {
      if (r.genre === "facture-impayee") return true;
      const vuLe = vus.get(`${r.genre}:${r.chantierId}`) ?? null;
      // **Un devis RENVOYÉ après le « J'ai vu » n'est pas caché pour autant**, et
      // aucune ligne n'est nécessaire pour ça : le silence dure le délai du
      // rappel, et un envoi parti APRÈS l'acquittement met ce même délai à
      // devenir rappelable. Il arrive donc toujours après le réveil. Une garde
      // « situation née après l'acquittement » a été écrite ici puis retirée :
      // elle ne pouvait jamais devenir vraie, et un contrôle qu'on ne peut pas
      // voir rougir ne prouve rien (`CLAUDE.md` §5).
      return !rappelEncoreTu({
        maintenant,
        vuLe,
        silenceJours: silenceApresVuJours(r.genre as GenreAcquittable, reglages),
      });
    });

    // Le plus ancien EN PREMIER : c'est celui qui a le plus attendu, et celui
    // qu'on risque le plus d'oublier tout à fait.
    return parlants.sort((a, b) => a.depuis.getTime() - b.depuis.getTime());
  });
}


/**
 * « RETOUR PAS REÇU » — sa planche du 26 septembre 2026.
 *
 * Ce fichier lit ; la règle (quel jour, quels chantiers, ce que « J'ai vu »
 * fait taire) vit dans `retoursPasRecus`, et s'éprouve sans base.
 *
 * **`demande` vient de `reglesDuRetour`**, qui tient la formule : un réglage
 * éteint, ou une formule sans retours, ne coûte aucune requête.
 *
 * **Les jours travaillés se lisent comme le planning les dessine** : les
 * demi-journées posées, et à défaut le bloc d'un seul tenant de ses trois
 * colonnes (`creneauxOccupes`). Une seconde lecture finirait par annoncer un
 * jour travaillé que le planning ne montre pas.
 */
export async function retoursPasRecusEnCours(
  ctx: Ctx,
  demande: boolean,
  maintenant: Date
): Promise<JourTravaille[]> {
  if (!demande) return [];
  // Le retour d'un chantier est l'affaire du patron seul (27 septembre 2026).
  const role = await getRole(ctx);
  if (role === null || !recoitLesRappels(role, "retour")) return [];
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [lesChantiers, poses] = await Promise.all([
      tx
        .select({
          id: chantiers.id,
          nom: chantiers.nom,
          jour: chantiers.datePlanifiee,
          moment: chantiers.creneauDebut,
          dureeDemiJournees: chantiers.dureeDemiJournees,
        })
        .from(chantiers)
        .where(and(eq(chantiers.entrepriseId, ctx.entrepriseId), isNull(chantiers.deletedAt))),
      tx
        .select({ chantierId: creneauxChantier.chantierId, jour: creneauxChantier.jour, demi: creneauxChantier.demi })
        .from(creneauxChantier)
        .where(eq(creneauxChantier.entrepriseId, ctx.entrepriseId)),
    ]);

    const posesParChantier = new Map<string, Creneau[]>();
    for (const p of poses) {
      const liste = posesParChantier.get(p.chantierId) ?? [];
      liste.push({ jour: p.jour, moment: p.demi as Moment });
      posesParChantier.set(p.chantierId, liste);
    }
    const travailles: JourTravaille[] = [];
    for (const c of lesChantiers) {
      const jours = new Set(
        creneauxOccupes(c, posesParChantier.get(c.id) ?? []).map((creneau) => creneau.jour)
      );
      for (const jour of jours) travailles.push({ chantierId: c.id, chantierNom: c.nom, jour });
    }

    const aujourdHui = jourIso(maintenant);
    const cible = dernierJourTravaille(travailles, aujourdHui);
    if (cible === null) return [];

    // **Les retours de CE jour seulement**, lus à Paris : une journée à Paris
    // déborde d'une heure ou deux sur la veille et le lendemain en UTC, d'où
    // la marge d'un jour de chaque côté, puis le tri par `jourIso`.
    const debut = new Date(`${cible}T00:00:00Z`);
    debut.setUTCDate(debut.getUTCDate() - 1);
    const fin = new Date(`${cible}T00:00:00Z`);
    fin.setUTCDate(fin.getUTCDate() + 2);
    const [retours, vus] = await Promise.all([
      tx
        .select({ chantierId: retoursIntervention.chantierId, poseLe: retoursIntervention.poseLe })
        .from(retoursIntervention)
        .where(
          and(
            eq(retoursIntervention.entrepriseId, ctx.entrepriseId),
            gt(retoursIntervention.poseLe, debut),
            lt(retoursIntervention.poseLe, fin)
          )
        ),
      tx
        .select({ chantierId: rappelsVus.chantierId, vuLe: rappelsVus.vuLe })
        .from(rappelsVus)
        .where(and(eq(rappelsVus.entrepriseId, ctx.entrepriseId), eq(rappelsVus.genre, "retour-pas-recu"))),
    ]);

    return retoursPasRecus({
      demande,
      travailles,
      retours: retours.map((r) => ({ chantierId: r.chantierId, jour: jourIso(new Date(r.poseLe)) })),
      vus: new Map(vus.map((v) => [v.chantierId, jourIso(new Date(v.vuLe))])),
      aujourdHui,
    });
  });
}

/**
 * « J'ai vu » sur un rappel — sa demande du 30 août 2026.
 *
 * *« Pour chaque notification je dois pouvoir cliquer sur vu pour les faire
 * disparaître ; pourquoi certaines n'ont pas cette fonction ? »*
 *
 * **Le dernier geste écrase le précédent** (`ON CONFLICT DO UPDATE`) : deux
 * lignes pour un même rappel donneraient deux dates de réveil, et la plus
 * ancienne le ferait revenir alors qu'il vient d'être acquitté.
 *
 * **`false` quand le chantier n'est pas à cette entreprise** — la RLS le rendrait
 * de toute façon invisible, mais l'écran doit pouvoir le DIRE plutôt que de
 * laisser la carte partir puis revenir sans explication.
 */
export async function marquerRappelVu(
  ctx: Ctx,
  genre: GenreVu,
  chantierId: string,
  maintenant: Date = new Date()
): Promise<boolean> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [c] = await tx
      .select({ id: chantiers.id })
      .from(chantiers)
      .where(and(eq(chantiers.id, chantierId), eq(chantiers.entrepriseId, ctx.entrepriseId)))
      .limit(1);
    if (!c) return false;
    await tx
      .insert(rappelsVus)
      .values({ entrepriseId: ctx.entrepriseId, chantierId, genre, vuLe: maintenant })
      .onConflictDoUpdate({
        target: [rappelsVus.entrepriseId, rappelsVus.genre, rappelsVus.chantierId],
        set: { vuLe: maintenant },
      });
    return true;
  });
}

/**
 * « Plus tard » — repousser le rappel d'UNE facture.
 *
 * **C'est le seul moteur du rythme.** Tant qu'il n'a rien touché, la carte
 * reste : une carte qui s'endormirait toute seule pourrait passer un jour où il
 * n'ouvre pas l'application, et il ne saurait jamais qu'elle est passée (sa
 * planche du 16 août 2026, écran 5).
 *
 * `jour` est une date CIVILE, calculée au serveur : le téléphone peut être à
 * l'heure d'ailleurs, et « toutes les semaines » se compte en jours.
 */
export async function repousserRappelFacture(ctx: Ctx, factureId: string, jour: string): Promise<boolean> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    // **On écrit sur le CHANTIER, pas sur la facture.** Une facture émise est
    // immuable (`trg_facture_immuable`, migration 0018), et l'affaiblir pour
    // une commodité d'écran serait un contournement — ce que `CLAUDE.md` §4
    // interdit. La relation est de un à un : rien ne se perd.
    const [f] = await tx
      .select({ chantierId: factures.chantierId })
      .from(factures)
      .where(and(eq(factures.id, factureId), eq(factures.entrepriseId, ctx.entrepriseId)))
      .limit(1);
    if (!f) return false;
    const r = await tx
      .update(chantiers)
      .set({ rappelFactureRepousseLe: jour })
      .where(and(eq(chantiers.id, f.chantierId), eq(chantiers.entrepriseId, ctx.entrepriseId)));
    return r.rowCount === 1;
  });
}
