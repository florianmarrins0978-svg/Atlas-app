import { and, asc, desc, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { withEntreprise } from "../db/with-entreprise";
import {
  chantiers,
  clients,
  devis,
  factures,
  lignesPassage,
  envoisFactures,
  lignesPrix,
  paiementsFacture,
  passagesEntretien,
  prestations,
  avoirs,
  piecesImportees,
} from "../db/schema";
import type { Ctx } from "./context";
import { composerFicheClient, type FicheClient } from "@/lib/fiche-client";
import { resteDu } from "@/lib/exigibilite-tva";
import { jourDeRangement, rangerParNom } from "@/lib/bandes-clients";
import { dateAbregee, jourIso } from "@/lib/jour";
import { aHiverner, PIECES_QUI_REPONDENT } from "@/lib/hivernage";
import { lireLesPiecesQuiParlent, SES_REPONSES } from "./hivernage";
import { avoirsDesFactures } from "./avoirs";
import { facturesDAcompteDesChantiers } from "./factures-d-acompte";
import { receptionEnMots, type ReceptionLisible } from "@/lib/reception-facture";
import { categorieDuClient, type CategorieClient } from "../../lib/civilite";
import {
  dernierePrestation,
  derniereTraceDuClient,
  rangerDuPlusRecent,
  type DerniereePrestation,
  type PieceDuClient,
  type TraceDuClient,
} from "@/lib/documents-du-client";
import { surUneFacture } from "../../lib/acomptes-du-chantier";
import { dernierJourDuChantier, finiDepuis } from "../../lib/creneaux-chantier";
import type { Creneau } from "../../lib/disponibilites";
import { A_SA_FACTURE, creneauxParChantier } from "./occupation-chantiers";

/**
 * Tout ce que l'application sait d'un client, en une lecture.
 *
 * *Arrangement B de `docs/maquettes/66-ce-que-je-sais-du-client.html`, retenu
 * par le patron le 16 août 2026.*
 *
 * **Ce fichier ne calcule rien** : il lit, et passe à `composerFicheClient`
 * (`src/lib/fiche-client.ts`), qui est éprouvé sans base. La séparation n'est
 * pas décorative — les totaux d'un client sont de l'argent qu'il lira sur un
 * téléphone avant de rappeler quelqu'un, et une règle testable vaut mieux
 * qu'une requête qu'on relit.
 *
 * **Rien ne sort de `withEntreprise`.** C'est ce qui pose l'isolation : une
 * requête hors de ce cadre ne rendrait rien, silencieusement (`CLAUDE.md` §3).
 * Ici l'enjeu est direct — la fiche porte le chiffre d'affaires d'un client.
 */
export type FicheClientComplete = FicheClient & {
  client: { id: string; nom: string; adresse: string | null; telephone: string | null; email: string | null };
  /**
   * La dernière chose qu'on a faite chez lui, et ce qu'elle comprenait.
   *
   * *Sa demande du 20 août 2026 :* « en dessous de l'adresse, en titre noir
   * gras, dernière prestation avec ce qu'elle comprend ».
   */
  derniere: DerniereePrestation | null;
  /**
   * Le chantier que rouvre « Dernier devis » — celui du devis le plus récent.
   *
   * **Absent quand il n’a encore aucun devis chez ce client** : le bouton
   * disparaît alors, plutôt que de promettre de reprendre ce qui n’existe pas.
   */
  chantierDuDernierDevis: string | null;
  /**
   * Les trois colonnes de PDF — devis, fiches de chantier, factures —, chacune
   * du plus récent au plus ancien.
   *
   * *Le 20 août 2026 :* « pas trois encadrés, seulement deux », puis, le même
   * jour : « tu peux rajouter une colonne facture et ranger les factures dans
   * le même ordre ».
   */
  pieces: { devis: PieceDuClient[]; fiches: PieceDuClient[]; factures: PieceDuClient[]; avoirs: PieceDuClient[] };
};

/** Les trois colonnes vides — un client sans aucun chantier. */
const AUCUNE_PIECE = { devis: [], fiches: [], factures: [], avoirs: [] };

// ─── D'une ligne lue à une pièce ─────────────────────────────────────────
//
// **Écrites une fois, pour la fiche ET pour Vos clients** : la loupe de la
// liste annonce ce que la fiche montre (28 octobre 2026). Deux façons de
// composer la même pièce finiraient par écrire deux numéros ou deux montants
// différents d'un écran à l'autre (`CLAUDE.md` §3).

type DevisLu = { id: string; numero: string; version: number; jour: string; titre: string | null; totalTtc: string };

/**
 * **UNE pièce par devis, sa dernière version envoyée.**
 *
 * Trouvé par `test-fiche-client-e2e.ts`, et invisible à la lecture : le
 * numéro commercial est STABLE à travers les versions (`schema.ts`). Un
 * devis révisé puis renvoyé produisait donc deux lignes portant le même
 * « n° 2026-0003 », à la même date, impossibles à distinguer — le patron
 * aurait dû ouvrir les deux pour savoir laquelle il tenait.
 *
 * La dernière version est celle qui vaut : c'est le devis, pour lui comme
 * pour son client. Les révisions restent en base, et l'écran du chantier
 * les porte.
 */
function dernieresVersions<T extends Pick<DevisLu, "numero" | "version">>(lus: T[]): T[] {
  const dernierParNumero = new Map<string, T>();
  for (const d of lus) {
    const connu = dernierParNumero.get(d.numero);
    if (!connu || d.version > connu.version) dernierParNumero.set(d.numero, d);
  }
  return [...dernierParNumero.values()];
}

function pieceDeDevis(d: DevisLu): PieceDuClient {
  return {
    id: d.id,
    titre: `n° ${d.numero}`,
    // **La date, et non le nom du chantier.** Sur 97 px de colonne, un
    // « Rénovation de la salle de bain » se coupe à « Rénovation de… » et
    // n'apprend rien ; la date, elle, tient en entier et c'est par elle
    // qu'il cherche. Le nom du chantier reste sur la fiche de chantier,
    // dont la colonne porte déjà la date en titre.
    precision: dateAbregee(d.jour),
    jour: d.jour,
    // Ceux de la version envoyée, celle que le client a entre les mains.
    objet: d.titre,
    montant: d.totalTtc,
    href: `/api/devis/${d.id}/pdf`,
  };
}

function pieceDeFacture(f: {
  id: string;
  numeroCommercial: string;
  dateEmission: string;
  titre: string | null;
  totalTtc: string;
}): PieceDuClient {
  return {
    id: f.id,
    titre: `n° ${f.numeroCommercial}`,
    precision: dateAbregee(f.dateEmission),
    jour: f.dateEmission,
    objet: f.titre,
    montant: f.totalTtc,
    href: `/api/factures/${f.id}/pdf`,
  };
}

function pieceImportee(p: {
  id: string;
  genre: "devis" | "facture" | null;
  numero: string | null;
  jour: string | null;
  montantTtc: string | null;
  fichierCle: string | null;
  objet: string | null;
  adresseChantier: string | null;
}): PieceDuClient {
  return {
    // Une ligne de tableau n'a pas de PDF (migration 0154) : la fiche l'ouvre
    // sur ses chiffres. Son titre et son chantier se montrent aussi pour un
    // PDF (sa remarque du 3 novembre 2026 : « objet et titre, c'est la même
    // chose », et la ligne ne portait que le numéro).
    ...(p.fichierCle ? {} : { format: "tableau" as const }),
    objet: p.objet,
    chantier: p.adresseChantier,
    id: p.id,
    // Un numéro qu'on n'a pas lu ne s'invente pas : la pièce porte alors son
    // jour en titre, et ne le redit pas dessous (jusqu'au 20 décembre 2026, la
    // fiche écrivait « 1ᵉʳ déc. 2026, 1ᵉʳ déc. 2026 »).
    titre: p.numero ? `n° ${p.numero}` : p.jour ? dateAbregee(p.jour) : "Sans numéro",
    precision: p.numero && p.jour ? dateAbregee(p.jour) : null,
    jour: p.jour,
    // Le TTC lu sur le PDF, ou celui de la ligne du tableau.
    montant: p.montantTtc,
    href: `/api/pieces-importees/${p.genre}/${p.id}/pdf`,
  };
}

export async function chargerFicheClient(
  ctx: Ctx,
  clientId: string,
  maintenant: Date = new Date()
): Promise<FicheClientComplete | null> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [client] = await tx.select().from(clients).where(eq(clients.id, clientId)).limit(1);
    if (!client) return null;

    // **Les chantiers supprimés ne comptent pas.** Un chantier retiré par le
    // patron n'a plus à peser dans ce qu'un client lui a rapporté — il l'a
    // retiré précisément pour qu'il disparaisse.
    const sesChantiers = await tx
      .select({
        id: chantiers.id,
        nom: chantiers.nom,
        datePlanifiee: chantiers.datePlanifiee,
        termineAt: chantiers.termineAt,
        creeLe: chantiers.createdAt,
        // De quoi lire sa fin quand sa facture, ouverte avant son dernier jour,
        // ne l'a pas déclaré fini (`finiDepuis`).
        creneauDebut: chantiers.creneauDebut,
        dureeDemiJournees: chantiers.dureeDemiJournees,
        aSaFacture: A_SA_FACTURE,
      })
      .from(chantiers)
      .where(and(eq(chantiers.clientId, clientId), isNull(chantiers.deletedAt)));

    // ─── La colonne « Fiche chantier » ───────────────────────────────────
    //
    // **Elle ne porte QUE les fiches d'entretien qu'il a remplies lui-même**,
    // et envoyées — sa règle du 23 août 2026 : *« cette catégorie est réservée
    // lorsque les paysagistes créent une fiche chantier avec les informations
    // type la tonte, la taille, ce qu'ils ont fait. À aucun moment, lorsqu'une
    // facture doit être envoyée, une fiche chantier doit être créée. »*
    //
    // **CE QU'ELLE PORTAIT AVANT, ET POURQUOI C'ÉTAIT FAUX.** Elle listait les
    // chantiers `termineAt IS NOT NULL`. Or facturer POSE cette date
    // (`factures.ts` : `COALESCE(termine_at, now())`) : émettre une facture
    // fabriquait donc une pièce que personne n'avait écrite. Pire, le document
    // qu'elle ouvrait est la feuille INTERNE — équipe, créneau, note vocale,
    // adresse du chantier —, celle que ses salariés ouvrent dans la camionnette.
    // Rangée dans le dossier d'un client, elle donnait à croire qu'il l'avait
    // reçue.
    //
    // **Envoyées seulement**, comme les devis et les factures de cette même
    // rangée : un brouillon n'est pas une pièce, et il n'a d'ailleurs pas
    // d'adresse publique tant qu'il n'est pas figé (`passages_entretien`).
    const sesFiches = await tx
      .select({
        id: passagesEntretien.id,
        jour: passagesEntretien.jour,
        jeton: passagesEntretien.jeton,
        // **`passages_entretien.id` écrit EN TOUTES LETTRES, et c'est
        // indispensable.** `${passagesEntretien.id}` se rend en `"id"` NU dès
        // qu'aucune jointure n'oblige Drizzle à qualifier ses colonnes : la
        // sous-requête devenait `l.passage_id = l.id`, jamais vraie, et chaque
        // fiche s'annonçait « 0 prestation » sur une base qui en portait deux ou
        // trois. Aucun test ne l'a vu — c'est la CAPTURE qui l'a montré, la
        // cinquième fois dans ce dépôt (`CLAUDE.md` §5).
        //
        // Le voisin `listerPassages` écrit la même chose et fonctionne : il
        // porte un `leftJoin`, qui force la qualification. Le défaut n'apparaît
        // donc que dans la requête SANS jointure — d'où l'illusion que le motif
        // était éprouvé.
        faites: sql<number>`(
          select count(*)::int from ${lignesPassage} l
           where l.passage_id = passages_entretien.id and l.faite
        )`,
        // **Sa première tâche cochée, son titre sur la fiche** (28 octobre
        // 2026, « met la première tâche »). Le même ordre que la fiche reçue
        // par le client (`lirePassage`), et le même nom écrit en toutes lettres
        // que le compte juste au-dessus, pour la même raison.
        premiere: sql<string | null>`(
          select l.libelle from ${lignesPassage} l
           where l.passage_id = passages_entretien.id and l.faite
           order by l.ordre, l.libelle
           limit 1
        )`,
      })
      .from(passagesEntretien)
      .where(
        and(
          eq(passagesEntretien.clientId, clientId),
          isNotNull(passagesEntretien.envoyeLe),
          isNotNull(passagesEntretien.jeton)
        )
      )
      .orderBy(desc(passagesEntretien.jour));

    const piecesFiches = rangerDuPlusRecent(
      sesFiches.map((f) => ({
        id: f.id,
        // Le jour en titre : à l'inverse des devis et des factures, une fiche
        // n'a pas de numéro — c'est sa date qui la désigne.
        titre: dateAbregee(f.jour),
        jour: f.jour,
        // Ce qu'elle porte, en un chiffre. « 6 prestations » distingue deux
        // passages du même mois mieux que ne le ferait le nom du client, qui
        // est déjà celui de la fiche qu'on regarde.
        precision: `${f.faites} prestation${f.faites > 1 ? "s" : ""}`,
        objet: f.premiere,
        // **L'adresse que le client a reçue**, et non un PDF : ce rapport n'est
        // figé nulle part en fichier. `format` le dit à la vignette.
        href: `/entretien/${f.jeton}`,
        format: "page" as const,
      }))
    );

    // ─── Les devis et factures IMPORTÉS (migration 0136) ────────────────────
    //
    // Sa règle du 22 octobre 2026 : « une fois que le devis est ajouté, il n'y a
    // pas besoin de marquer ancienne appli ». Ils se rangent dans les mêmes
    // onglets, au même ordre, sans mention. Lus ICI, avant le cas « aucun
    // chantier » : un client créé par l'import n'en a aucun, et ses pièces
    // disparaîtraient de sa fiche.
    const importees = await tx
      .select({
        id: piecesImportees.id,
        genre: piecesImportees.genre,
        numero: piecesImportees.numero,
        jour: piecesImportees.jour,
        montantTtc: piecesImportees.montantTtc,
        fichierCle: piecesImportees.fichierCle,
        objet: piecesImportees.objet,
        adresseChantier: piecesImportees.adresseChantier,
      })
      .from(piecesImportees)
      .where(and(eq(piecesImportees.clientId, clientId), eq(piecesImportees.statut, "rangee")));
    const devisImportes = importees.filter((p) => p.genre === "devis").map(pieceImportee);
    const facturesImportees = importees.filter((p) => p.genre === "facture").map(pieceImportee);

    if (sesChantiers.length === 0) {
      return {
        ...composerFicheClient([], []),
        client: {
          id: client.id,
          nom: client.nom,
          adresse: client.adresse,
          telephone: client.telephone,
          email: client.email,
        },
        derniere: null,
        // Aucun chantier, donc aucun devis : rien à reprendre.
        chantierDuDernierDevis: null,
        // **Un client peut n'avoir AUCUN chantier et une fiche d'entretien.**
        // La fiche s'ouvre depuis Paysage, se nomme, s'envoie — sans qu'aucun
        // chantier n'existe. Rendre `AUCUNE_PIECE` ici l'aurait fait
        // disparaître de son dossier.
        pieces: {
          ...AUCUNE_PIECE,
          devis: rangerDuPlusRecent(devisImportes),
          factures: rangerDuPlusRecent(facturesImportees),
          fiches: piecesFiches,
        },
      };
    }

    const ids = sesChantiers.map((c) => c.id);

    // **Seules les factures ÉMISES comptent.** Un brouillon n'a pas été envoyé :
    // le compter dans « facturé » annoncerait de l'argent que le client ne sait
    // pas encore devoir.
    const [sesFactures, sesLignes, sesDevis] = await Promise.all([
      tx
        .select({
          id: factures.id,
          chantierId: factures.chantierId,
          numeroCommercial: factures.numeroCommercial,
          dateEmission: factures.dateEmission,
          totalHt: factures.totalHt,
          totalTva: factures.totalTva,
          totalTtc: factures.totalTtc,
          titre: factures.titre,
        })
        .from(factures)
        .where(and(inArray(factures.chantierId, ids), eq(factures.statut, "emise"))),
      tx
        .select({ chantierId: lignesPrix.chantierId, libelle: lignesPrix.libelle, montant: lignesPrix.montant })
        .from(lignesPrix)
        .where(inArray(lignesPrix.chantierId, ids)),
      // **Seuls les devis ENVOYÉS entrent dans la colonne.** Un brouillon n'est
      // pas une pièce : le client ne l'a jamais reçu, son numéro peut encore
      // changer de version, et le patron chercherait dans sa colonne un
      // document que personne n'a. Même raison que pour les factures émises.
      tx
        .select({
          id: devis.id,
          chantierId: devis.chantierId,
          numero: devis.numeroCommercial,
          version: devis.numeroVersion,
          jour: devis.dateEmission,
          titre: devis.titre,
          totalTtc: devis.totalTtc,
        })
        .from(devis)
        .where(and(inArray(devis.chantierId, ids), eq(devis.statut, "envoye"))),
    ]);

    const paiements = sesFactures.length
      ? await tx
          .select()
          .from(paiementsFacture)
          .where(
            inArray(
              paiementsFacture.factureId,
              sesFactures.map((f) => f.id)
            )
          )
      : [];

    // **CE QUE SES CLIENTS ONT FAIT DE LEURS FACTURES — sa réponse du
    // 9 septembre 2026.** Je lui demandais où il chercherait le jour d’un
    // litige : *« je vais dans mes clients sur la catégorie facture »*. C’est
    // donc ici, et pas seulement sur « En attente de paiement ».
    //
    // Une seule requête pour toutes les factures du client, jamais une par
    // ligne — et le DERNIER envoi de chacune : une facture peut partir deux
    // fois (le lien expire, le client en redemande un), et mêler les deux
    // afficherait l’ouverture d’un lien mort à côté d’un lien vivant jamais
    // ouvert.
    const envois = sesFactures.length
      ? await tx
          .select()
          .from(envoisFactures)
          .where(
            inArray(
              envoisFactures.factureId,
              sesFactures.map((f) => f.id)
            )
          )
      : [];

    const receptionParFacture = new Map<string, ReceptionLisible>();
    {
      const dernier = new Map<string, (typeof envois)[number]>();
      for (const e of envois) {
        const connu = dernier.get(e.factureId);
        // `envoyeAt` départage, jamais l’ordre rendu par la base : sans
        // `ORDER BY`, PostgreSQL n’en promet aucun.
        if (!connu || e.envoyeAt.getTime() > connu.envoyeAt.getTime()) dernier.set(e.factureId, e);
      }
      for (const [factureId, e] of dernier) {
        // **Mis en mots ICI, au serveur** : une heure formatée par le téléphone
        // changerait selon l’appareil qui la lit, et une preuve qui change
        // d’heure selon qui la regarde ne prouve rien.
        receptionParFacture.set(
          factureId,
          receptionEnMots({ ouverteLe: e.ouverteAt, accuseLe: e.accuseAt })
        );
      }
    }

    const parFacture = new Map<string, { date: string; montant: string }[]>();
    for (const p of paiements.filter(surUneFacture)) {
      const liste = parFacture.get(p.factureId) ?? [];
      liste.push({ date: p.datePaiement, montant: p.montant });
      parFacture.set(p.factureId, liste);
    }

    // Le reste dû se compte APRÈS les avoirs : sans eux, sa fiche lui
    // réclamerait une somme qu'il a déjà annulée.
    const avoirsParFacture = await avoirsDesFactures(tx, sesFactures.map((f) => f.id));
    const factureParChantier = new Map<string, { totalTtc: string; reste: string; jour: string }>();
    for (const f of sesFactures) {
      // **`resteDu` et non une soustraction écrite ici.** C'est la règle qui
      // sert déjà à l'écran des paiements et au relevé de TVA ; deux calculs du
      // même reste finiraient par se contredire, et c'est le client qui verrait
      // la différence.
      factureParChantier.set(f.chantierId, {
        totalTtc: f.totalTtc,
        reste: resteDu({ ...f, avoirs: avoirsParFacture.get(f.id) ?? [] }, parFacture.get(f.id) ?? []),
        jour: f.dateEmission,
      });
    }

    const composables = sesChantiers.map((c) => {
      const f = factureParChantier.get(c.id);
      return {
        id: c.id,
        nom: c.nom,
        // Le jour de la facture s'il y en a une, sinon la date posée, sinon la
        // création : on veut ranger du plus récent, pas laisser des trous.
        jour: f?.jour ?? c.datePlanifiee ?? jourIso(c.creeLe),
        totalTtc: f?.totalTtc ?? null,
        reste: f?.reste ?? null,
      };
    });

    // ─── Les trois colonnes de pièces ────────────────────────────────────
    //
    // Les trois passent par `rangerDuPlusRecent` — une seule règle de tri, pas
    // trois. Il a dit « le même ordre » : trois tris écrits séparément
    // finiraient par diverger, et c'est lui qui verrait une colonne remonter le
    // temps pendant que les deux autres la descendent (`CLAUDE.md` §3).
    // Une pièce par devis, sa dernière version envoyée (`dernieresVersions`).
    const piecesDevis = rangerDuPlusRecent([...devisImportes, ...dernieresVersions(sesDevis).map(pieceDeDevis)]);

    /**
     * **Le chantier du DERNIER DEVIS — ce qui allume « Dernier devis ».**
     *
     * **Il l’a vu manquer sur sa propre fiche, le 9 septembre 2026** : Julien
     * porte un devis du 7 septembre, et le bouton n’était pas là. Il tenait
     * à `derniere`, c’est-à-dire au dernier chantier TERMINÉ — or un devis
     * envoyé n’est pas un chantier fini, et la plupart de ses clients n’en
     * ont aucun. Le bouton était donc invisible chez presque tout le monde.
     *
     * **Un bouton nommé « Dernier devis » se lit sur le dernier DEVIS**, et
     * la même liste ordonnée sert aux deux : la colonne qu’il voit et le
     * chantier qu’on rouvre. Deux façons de dire « le plus récent »
     * finiraient par désigner deux devis différents (`CLAUDE.md` §3).
     */
    const chantierParDevis = new Map(sesDevis.map((d) => [d.id, d.chantierId]));
    // Le premier devis D'ATLAS de la liste : un devis importé n'a pas de
    // chantier à rouvrir, et ne doit pas éteindre « Dernier devis ».
    const dernierDevisAtlas = piecesDevis.find((p) => chantierParDevis.has(p.id));
    const chantierDuDernierDevis = dernierDevisAtlas ? (chantierParDevis.get(dernierDevisAtlas.id) ?? null) : null;

    const piecesFactures = rangerDuPlusRecent([
      ...facturesImportees,
      ...sesFactures.map((f) => ({
        ...pieceDeFacture(f),
        // Absente quand la facture n’est jamais partie : sans lien, il n’y a
        // rien à ouvrir, et « pas encore ouverte » accuserait le client d’un
        // envoi qui n’a pas eu lieu.
        reception: receptionParFacture.get(f.id),
      })),
      // Ses factures d'acompte (0256) : des factures parties chez lui, que sa
      // fiche range avec les autres et que son dossier emporte.
      ...(await facturesDAcompteDesChantiers(
        tx,
        ids,
        ids.length
          ? (await tx.select({ id: factures.id }).from(factures).where(inArray(factures.chantierId, ids))).map((f) => f.id)
          : []
      )).map((f) => ({
        id: f.id,
        titre: `n° ${f.numero}`,
        precision: dateAbregee(f.date),
        jour: f.date,
        objet: "Facture d’acompte",
        montant: f.totalTtc,
        href: `/api/factures/acompte/${f.id}/pdf`,
      })),
    ]);

    // **Ses avoirs, dans leur onglet à eux** — sa demande du 24 septembre 2026 :
    // *« le jour où j'envoie un avoir, il faut pouvoir le retrouver dans une
    // nouvelle catégorie avoir chez mes clients »*. La page ne montre l'onglet
    // que s'il y en a un (`clients/[id]/page.tsx`).
    const sesAvoirs = sesFactures.length
      ? await tx
          .select({ id: avoirs.id, numero: avoirs.numero, dateEmission: avoirs.dateEmission })
          .from(avoirs)
          .where(inArray(avoirs.factureId, sesFactures.map((f) => f.id)))
      : [];
    const piecesAvoirs = rangerDuPlusRecent(
      sesAvoirs.map((a) => ({
        id: a.id,
        titre: `n° ${a.numero}`,
        precision: dateAbregee(a.dateEmission),
        jour: a.dateEmission,
        href: `/api/avoirs/${a.id}/pdf`,
      }))
    );

    // ─── La dernière prestation ──────────────────────────────────────────
    //
    // **Seuls les chantiers TERMINÉS comptent**, et cela s'est appris à
    // l'écran. La première version prenait les chantiers « dont la date est
    // passée » — or un chantier créé le matin même, sans devis ni date posée,
    // porte la date du jour : il devenait « la dernière prestation » alors que
    // personne n'y était encore allé, et l'écran annonçait un travail qui
    // n'avait pas eu lieu (`CLAUDE.md` §4). Trouvé par
    // `test-fiche-client-e2e.ts`, invisible à la lecture.
    //
    // C'est aussi ce qui aligne cet endroit sur la colonne « Fiche chantier »,
    // qui n'existe que pour les chantiers terminés : les deux disent la même
    // chose du même chantier.
    //
    // **Terminé : déclaré fini, ou sa facture ouverte et son dernier jour
    // passé** (sa 2 du 28 décembre 2026, `finiDepuis`). Ouverte au jour 1 pour
    // la facture d'acompte, elle ne le déclare plus fini : sans sa fin lue sur
    // ses demi-journées, il ne serait la dernière prestation qu'une fois sa
    // facture partie. **Le jour se compare au jour du patron**, comme le
    // rangement de Terminés (`ongletDepuisJalons`) : l'instant de `finiDepuis`
    // est un jour civil lu à minuit UTC, et une heure de Paris l'aurait décalé.
    const poses = sesChantiers.some((c) => c.termineAt === null && c.aSaFacture)
      ? await creneauxParChantier(tx, ctx.entrepriseId)
      : new Map<string, Creneau[]>();
    const termines = new Set(
      sesChantiers
        .filter((c) => {
          const dernier = dernierJourDuChantier(
            { jour: c.datePlanifiee, moment: c.creneauDebut, dureeDemiJournees: c.dureeDemiJournees },
            poses.get(c.id) ?? []
          );
          const depuis = finiDepuis(c, dernier);
          return depuis !== null && jourIso(depuis) <= jourIso(maintenant);
        })
        .map((c) => c.id)
    );
    const faits = composables.filter((c) => termines.has(c.id));
    const idDernier = rangerDuPlusRecent(faits)[0]?.id;
    // Les prestations du SEUL dernier chantier : les charger toutes ferait
    // voyager la liste entière d'un client fidèle pour n'en afficher que trois.
    const prestationsDuDernier = idDernier
      ? await tx
          .select({ libelle: prestations.libelle })
          .from(prestations)
          .where(eq(prestations.chantierId, idDernier))
          .orderBy(asc(prestations.ordre))
      : [];

    return {
      ...composerFicheClient(composables, sesLignes),
      client: {
        id: client.id,
        nom: client.nom,
        adresse: client.adresse,
        telephone: client.telephone,
        email: client.email,
      },
      derniere: dernierePrestation(
        faits,
        new Map(idDernier ? [[idDernier, prestationsDuDernier.map((p) => p.libelle)]] : [])
      ),
      chantierDuDernierDevis,
      pieces: { devis: piecesDevis, fiches: piecesFiches, factures: piecesFactures, avoirs: piecesAvoirs },
    };
  });
}


/** Ce que la liste des clients montre de chacun : son nom, son lieu, ses chiffres. */
export type ClientEnListe = {
  id: string;
  nom: string;
  /**
   * Sa liste : les particuliers d’office, les entreprises et les services
   * publics derrière leur porte (4 et 22 octobre 2026).
   */
  categorie: CategorieClient;
  /**
   * Là où il habite — **ce qui distingue quatre clients du même nom**.
   *
   * *Sa remarque du 3 septembre 2026 :* « j'ai vingt et un clients, dont QUATRE
   * qui s'appellent Martins. Aujourd'hui la ligne ne montre que le nom et des
   * comptes : rien ne me dit lequel c'est. »
   *
   * La colonne existait déjà (`clients.adresse`, migration 0038) et la fiche
   * l'affichait ; seule cette liste-ci ne la chargeait pas. `null` est un état
   * normal — un client saisi à la volée n'a pas toujours eu droit à un appui de
   * plus —, et la ligne se contente alors de ses chantiers.
   */
  adresse: string | null;
  /**
   * **La dernière chose qui s'est produite chez lui** — sa demande du
   * 9 septembre 2026, en remplacement du compte de chantiers.
   *
   * `null` est un état normal et fréquent : un client dont aucun document n'est
   * encore parti. La ligne se contente alors de son adresse, plutôt que
   * d'annoncer un manque qu'il n'a pas demandé à combler.
   *
   * La règle vit dans `src/lib/documents-du-client.ts` : ce fichier lit, il ne
   * décide pas (`CLAUDE.md` §4 sexies).
   */
  derniere: TraceDuClient | null;
  /**
   * Les jours de TOUS ses devis envoyés et de toutes ses factures émises :
   * le Filtre de la liste (22 octobre 2026) cherche un devis de 2017 chez un
   * client revu depuis (`clientsDuMois`, `src/lib/tri-clients.ts`).
   */
  joursDevis: string[];
  joursFactures: string[];
  /** `null` : rien n'a encore été facturé — ce n'est pas « zéro euro ». */
  facture: string | null;
  /** Ce qui reste dû. `null` quand rien n'est facturé. */
  du: string | null;
  /** Le dernier jour DÉJÀ PASSÉ chez lui (`jourDeRangement`) : il départage deux homonymes. */
  dernierJour: string | null;
  /**
   * Ses devis et ses factures, ceux que sa fiche montre, pour la loupe de Vos
   * clients (28 octobre 2026) : un titre ou un montant tapé dans la liste
   * trouve la pièce, et mène à sa fiche.
   */
  pieces: PieceDuClient[];
  /**
   * La goutte à côté de son nom (sa planche du 5 novembre 2026, « la B ») :
   * un arrosage, l'hivernage par nous, en saison, et pas encore fait.
   */
  aHiverner: boolean;
};

/**
 * Tous ses clients, de A à Z (`rangerParNom`).
 *
 * **Sa remarque du 17 août 2026 au soir :** *« la catégorie client n'a pas été
 * créée »*. La fiche d'un client existait depuis la veille — mais **seulement
 * atteinte depuis un chantier** (arrangement B de la planche 66). Il n'y avait
 * donc aucun endroit d'où voir SES clients, ni chercher celui qu'on a en tête
 * sans se rappeler pour quel chantier on l'avait noté.
 *
 * **En quatre requêtes, pas en une par client.** Charger la fiche complète de
 * chaque client à tour de rôle donnerait cinq requêtes par ligne : sur un
 * téléphone, la liste s'ouvrirait d'autant plus lentement qu'il a de clients —
 * exactement l'inverse de ce qu'on veut d'un écran d'accueil.
 *
 * **Et le calcul reste celui de la fiche** (`composerFicheClient`) : deux façons
 * d'additionner ce qu'un client doit finiraient par se contredire, et c'est LUI
 * qui verrait la différence, d'un écran à l'autre.
 */
export async function listerFichesClients(ctx: Ctx, maintenant: Date = new Date()): Promise<ClientEnListe[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [sesClients, sesChantiers, piecesQuiRepondent] = await Promise.all([
      tx
        .select({
          id: clients.id,
          nom: clients.nom,
          adresse: clients.adresse,
          civilite: clients.civilite,
          faits: SES_REPONSES,
        })
        .from(clients)
        // **Un client supprimé quitte la liste, même retenu par une pièce** :
        // sa règle du 2 novembre 2026, *« si je le coche, il faut que je
        // puisse le supprimer »*. Son nom reste sur la facture, et la fiche
        // derrière elle ; le montrer encore ici lui faisait croire à un échec.
        // `listerClients` le filtrait déjà, cette liste l'avait oublié.
        .where(and(eq(clients.entrepriseId, ctx.entrepriseId), isNull(clients.deletedAt))),
      tx
        .select({
          id: chantiers.id,
          clientId: chantiers.clientId,
          nom: chantiers.nom,
          datePlanifiee: chantiers.datePlanifiee,
          creeLe: chantiers.createdAt,
        })
        .from(chantiers)
        .where(and(eq(chantiers.entrepriseId, ctx.entrepriseId), isNull(chantiers.deletedAt))),
      // **La goutte ne lit que les pièces qui répondent à sa place**, par la
      // lecture de sa fiche (`lireLesPiecesQuiParlent`) : un aller de plus, et
      // non les lignes de toutes ses factures (sa plainte du 24 décembre).
      lireLesPiecesQuiParlent(tx, ctx.entrepriseId, PIECES_QUI_REPONDENT),
    ]);

    if (sesClients.length === 0) return [];

    const ids = sesChantiers.map((c) => c.id);
    const [sesFactures, sesLignes] = ids.length
      ? await Promise.all([
          tx
            .select({
              id: factures.id,
              chantierId: factures.chantierId,
              dateEmission: factures.dateEmission,
              totalHt: factures.totalHt,
              totalTva: factures.totalTva,
              totalTtc: factures.totalTtc,
              numeroCommercial: factures.numeroCommercial,
              titre: factures.titre,
            })
            .from(factures)
            .where(and(inArray(factures.chantierId, ids), eq(factures.statut, "emise"))),
          tx
            .select({ chantierId: lignesPrix.chantierId, libelle: lignesPrix.libelle, montant: lignesPrix.montant })
            .from(lignesPrix)
            .where(inArray(lignesPrix.chantierId, ids)),
        ])
      : [[], []];

    const paiements = sesFactures.length
      ? await tx
          .select()
          .from(paiementsFacture)
          .where(
            inArray(
              paiementsFacture.factureId,
              sesFactures.map((f) => f.id)
            )
          )
      : [];

    // ─── CE QUI S'EST PRODUIT CHEZ CHAQUE CLIENT ─────────────────────────
    //
    // **Deux requêtes pour toute la liste, jamais deux par client** : c'est la
    // règle de ce dépôt depuis que cette fonction existe, et elle vaut plus
    // encore ici — il a trente-sept clients, et cette page est celle qu'il
    // ouvre en arrivant.
    //
    // **Les mêmes conditions que la FICHE, mot pour mot** : un devis compte
    // s'il est parti, une facture si elle est émise, une fiche si elle a été
    // envoyée. C'est ce qui permet à la ligne d'annoncer ce que la fiche
    // contient — deux jeux de conditions finiraient par se contredire, et
    // c'est lui qui verrait la différence d'un écran à l'autre.
    const [sesDevis, sesFiches, sesImportees] = await Promise.all([
      ids.length
        ? tx
            .select({
              id: devis.id,
              chantierId: devis.chantierId,
              jour: devis.dateEmission,
              numero: devis.numeroCommercial,
              version: devis.numeroVersion,
              titre: devis.titre,
              totalTtc: devis.totalTtc,
            })
            .from(devis)
            .where(and(inArray(devis.chantierId, ids), eq(devis.statut, "envoye")))
        : Promise.resolve([] as (DevisLu & { chantierId: string })[]),
      tx
        .select({ clientId: passagesEntretien.clientId, jour: passagesEntretien.jour })
        .from(passagesEntretien)
        .where(
          and(
            eq(passagesEntretien.entrepriseId, ctx.entrepriseId),
            isNotNull(passagesEntretien.envoyeLe),
            isNotNull(passagesEntretien.jeton)
          )
        ),
      // Les pièces importées rangées : elles sont sur la fiche, la loupe les
      // trouve aussi (les mêmes conditions que `chargerFicheClient`).
      tx
        .select({
          id: piecesImportees.id,
          clientId: piecesImportees.clientId,
          genre: piecesImportees.genre,
          numero: piecesImportees.numero,
          jour: piecesImportees.jour,
          montantTtc: piecesImportees.montantTtc,
          fichierCle: piecesImportees.fichierCle,
          objet: piecesImportees.objet,
          adresseChantier: piecesImportees.adresseChantier,
        })
        .from(piecesImportees)
        .where(and(eq(piecesImportees.entrepriseId, ctx.entrepriseId), eq(piecesImportees.statut, "rangee"))),
    ]);

    const clientDuChantier = new Map(sesChantiers.map((c) => [c.id, c.clientId]));
    /** Le jour le plus récent par client, pour un genre de document donné. */
    const plusRecent = new Map<string, string>();
    const retenir = (cle: string, jour: string | null) => {
      if (!jour) return;
      const connu = plusRecent.get(cle);
      if (!connu || jour > connu) plusRecent.set(cle, jour);
    };
    for (const d of sesDevis) retenir(`devis:${clientDuChantier.get(d.chantierId) ?? ""}`, d.jour);
    for (const f of sesFactures) retenir(`facture:${clientDuChantier.get(f.chantierId) ?? ""}`, f.dateEmission);
    for (const f of sesFiches) retenir(`fiche:${f.clientId ?? ""}`, f.jour);

    // Toutes les dates, pas seulement la plus récente : le Filtre en a besoin.
    const tousLesJours = new Map<string, string[]>();
    const noter = (cle: string, jour: string | null) => {
      if (!jour) return;
      const liste = tousLesJours.get(cle) ?? [];
      liste.push(jour);
      tousLesJours.set(cle, liste);
    };
    for (const d of sesDevis) noter(`devis:${clientDuChantier.get(d.chantierId) ?? ""}`, d.jour);
    for (const f of sesFactures) noter(`facture:${clientDuChantier.get(f.chantierId) ?? ""}`, f.dateEmission);

    const parFacture = new Map<string, { date: string; montant: string }[]>();
    for (const p of paiements.filter(surUneFacture)) {
      const liste = parFacture.get(p.factureId) ?? [];
      liste.push({ date: p.datePaiement, montant: p.montant });
      parFacture.set(p.factureId, liste);
    }

    // Le reste dû se compte APRÈS les avoirs : sans eux, sa fiche lui
    // réclamerait une somme qu'il a déjà annulée.
    const avoirsParFacture = await avoirsDesFactures(tx, sesFactures.map((f) => f.id));
    const factureParChantier = new Map<string, { totalTtc: string; reste: string; jour: string }>();
    for (const f of sesFactures) {
      factureParChantier.set(f.chantierId, {
        totalTtc: f.totalTtc,
        reste: resteDu({ ...f, avoirs: avoirsParFacture.get(f.id) ?? [] }, parFacture.get(f.id) ?? []),
        jour: f.dateEmission,
      });
    }

    const lignesParChantier = new Map<string, { chantierId: string; libelle: string; montant: string }[]>();
    for (const l of sesLignes) {
      const liste = lignesParChantier.get(l.chantierId) ?? [];
      liste.push(l);
      lignesParChantier.set(l.chantierId, liste);
    }

    // Ses pièces, client par client, composées comme sur sa fiche.
    const piecesParClient = new Map<string, PieceDuClient[]>();
    const ranger = (clientId: string | null | undefined, piece: PieceDuClient) => {
      if (!clientId) return;
      const liste = piecesParClient.get(clientId) ?? [];
      liste.push(piece);
      piecesParClient.set(clientId, liste);
    };
    const devisParClient = new Map<string, (typeof sesDevis)[number][]>();
    for (const d of sesDevis) {
      const clientId = clientDuChantier.get(d.chantierId);
      if (!clientId) continue;
      const lus = devisParClient.get(clientId) ?? [];
      lus.push(d);
      devisParClient.set(clientId, lus);
    }
    for (const [clientId, lus] of devisParClient) for (const d of dernieresVersions(lus)) ranger(clientId, pieceDeDevis(d));
    for (const f of sesFactures) ranger(clientDuChantier.get(f.chantierId), pieceDeFacture(f));
    for (const p of sesImportees) ranger(p.clientId, pieceImportee(p));

    const aujourdHui = jourIso(maintenant);
    const liste = sesClients.map((client) => {
      const aLui = sesChantiers.filter((c) => c.clientId === client.id);
      const composables = aLui.map((c) => {
        const f = factureParChantier.get(c.id);
        return {
          id: c.id,
          nom: c.nom,
          jour: f?.jour ?? c.datePlanifiee ?? jourIso(c.creeLe),
          totalTtc: f?.totalTtc ?? null,
          reste: f?.reste ?? null,
        };
      });
      const derniere = derniereTraceDuClient({
        devis: plusRecent.get(`devis:${client.id}`) ?? null,
        facture: plusRecent.get(`facture:${client.id}`) ?? null,
        fiche: plusRecent.get(`fiche:${client.id}`) ?? null,
      });
      const fiche = composerFicheClient(
        composables,
        aLui.flatMap((c) => lignesParChantier.get(c.id) ?? [])
      );
      return {
        id: client.id,
        nom: client.nom,
        adresse: client.adresse,
        // Ses deux portes (4 et 22 octobre 2026) : la même règle que le
        // « Mr. » retiré, la sous-traitance et la facture pour Chorus Pro.
        categorie: categorieDuClient(client.nom, client.civilite),
        derniere,
        joursDevis: tousLesJours.get(`devis:${client.id}`) ?? [],
        joursFactures: tousLesJours.get(`facture:${client.id}`) ?? [],
        facture: fiche.facture,
        du: fiche.du,
        dernierJour: jourDeRangement(
          [
            ...composables.map((c) => c.jour),
            ...aLui.map((c) => jourIso(c.creeLe)),
            derniere?.jour,
          ],
          aujourdHui
        ),
        pieces: rangerDuPlusRecent(piecesParClient.get(client.id) ?? []),
        // La goutte de sa planche du 5 novembre 2026 : la règle vit dans
        // `src/lib/hivernage.ts`, la liste ne fait que la porter.
        aHiverner: aHiverner(
          {
            faits: client.faits,
            // Un client dont aucun devis accepté ne parle d'arrosage n'a pas d'entrée.
            pieces: piecesQuiRepondent.get(client.id) ?? [],
          },
          aujourdHui
        ),
      };
    });

    // De A à Z, sa demande du 27 septembre 2026 : quand il cherche un client,
    // c'est par son nom. La règle vit dans `src/lib/` (`CLAUDE.md` §3).
    return rangerParNom(liste);
  });
}
