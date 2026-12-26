import { and, asc, desc, eq, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import { withEntreprise } from "../db/with-entreprise";
import {
  chantiers,
  clients,
  devis,
  entreprises,
  equipes,
  equipesDuChantier,
  fichesSecurite,
  fichesSecuriteMemoire,
  fichesSecuritePhotos,
  lignesDevis,
  photos,
  users,
} from "../db/schema";
import type { Ctx } from "./context";
import { ligneSansTexte } from "@/lib/taches-du-devis";
import { RANG_DU_PATRON, nomDuPatronSurUnPapier, patronSeCoche } from "@/lib/equipes";
import { RANG_DE_LA_COCHE } from "./occupation-chantiers";
import { patronDans } from "./membres-entreprise";
import {
  appliquerLaMemoire,
  contenuVide,
  type ChantierSigne,
  memoireDepuis,
  memoireVide,
  type ContenuFiche,
  type MemoireDesFiches,
} from "../../lib/fiche-securite";
import { croquisDansLaFeuille } from "../../lib/croquis-securite";

// LE DÉPÔT DE LA FICHE DE SÉCURITÉ — une par chantier, gardée deux ans.
//
// Tout passe par `withEntreprise` : hors de ce cadre, une requête ne renvoie
// rien, silencieusement (`CLAUDE.md` §3). Le contenu est un jsonb typé par
// `ContenuFiche` ; ce dépôt ne le lit pas case par case, il le rend entier.

export type FicheEnregistree = {
  id: string;
  chantierId: string;
  contenu: ContenuFiche;
  etapeVue: number;
  loiLue: boolean;
  signaturePng: string | null;
  signataire: string | null;
  signeeLe: Date | null;
  transmiseLe: Date | null;
  /** Ce qu'elle dit du chantier, arrêté à sa signature ; `null` tant qu'elle n'est pas signée (`ChantierSigne`). */
  chantierSigne: ChantierSigne | null;
};

/**
 * Le contenu tel qu'il est gardé : ce que les écritures reprennent. Un contenu
 * enregistré par une version plus ancienne du formulaire n'a pas forcément tous
 * les champs : les manquants prennent leur valeur vide, jamais une valeur
 * devinée — c'est une fiche de sécurité.
 */
function lireContenu(brut: unknown): ContenuFiche {
  return { ...contenuVide(), ...(brut as Partial<ContenuFiche>) };
}

function versFiche(ligne: typeof fichesSecurite.$inferSelect): FicheEnregistree {
  const contenu = lireContenu(ligne.contenu);
  return {
    id: ligne.id,
    chantierId: ligne.chantierId,
    // Le croquis montré et imprimé tient dans la feuille : un repère d'avant le
    // 26 décembre 2026 resté hors d'elle se montre au bord au lieu d'être rogné
    // (`croquisDansLaFeuille`). Montré seulement : une fiche signée garde en base
    // le croquis signé, et les gestes qui la complètent reprennent celui-là
    // (`lireContenu`) ; une fiche en cours le reçoit ramené à son prochain
    // enregistrement (`croquisRecu`).
    contenu: { ...contenu, croquis: croquisDansLaFeuille(contenu.croquis) },
    etapeVue: ligne.etapeVue,
    loiLue: ligne.loiLue,
    signaturePng: ligne.signaturePng,
    signataire: ligne.signataire,
    signeeLe: ligne.signeeLe,
    transmiseLe: ligne.transmiseLe,
    chantierSigne: ligne.chantierSigne as ChantierSigne | null,
  };
}

export async function ficheDuChantier(ctx: Ctx, chantierId: string): Promise<FicheEnregistree | null> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [ligne] = await tx.select().from(fichesSecurite).where(eq(fichesSecurite.chantierId, chantierId)).limit(1);
    return ligne ? versFiche(ligne) : null;
  });
}

/**
 * Ce qu'Atlas sait déjà du chantier, pour ne rien faire ressaisir — *« plus de
 * vingt par an »*. Ce qui n'est pas connu reste `null` : le formulaire le
 * laisse vide, il ne l'invente pas.
 */
export type ContexteDuChantier = {
  chantierNom: string;
  adresse: string | null;
  /** Où le chantier est, d'après son adresse : là que s'ouvre la carte du point GPS avant tout relevé. */
  position: { lat: number; lon: number } | null;
  datePlanifiee: string | null;
  numeroDevis: string | null;
  lignesDuDevis: string[];
  client: { nom: string; telephone: string | null } | null;
  equipes: string[];
  entreprise: { nom: string; telephone: string | null };
  patron: { nom: string | null; prenom: string | null };
};

/**
 * `memeSupprime` : pour LIRE une fiche, jamais pour en remplir une. Sa règle,
 * écrite sous chaque fiche de Paysage et au mode d'emploi : *« gardée deux ans
 * après la signature, même si le chantier est supprimé »*. Le chantier supprimé
 * n'est qu'une ligne marquée (`supprimerChantier`) : son nom, son adresse et son
 * client restent, et le PDF les imprime. Sans ce choix, la fiche restait dans la
 * liste et son PDF répondait 404 (26 décembre 2026). Une fiche signée depuis la
 * 0261 porte son chantier (`ChantierSigne`) et ne le relit plus : ce choix sert
 * à l'aperçu d'une fiche pas encore signée, et à celle que le code d'avant
 * aurait signée pendant le déploiement de la 0261. L'ouvrir, la signer et la
 * finaliser, eux, ne voient pas un chantier supprimé (`ouvrirLaFicheAction`,
 * `signerLaFicheAction`, `finaliserLaFicheAction`) ; l'enregistrement au fil de
 * la saisie et « Modifier » ne lisent pas le chantier : ils écrivent une fiche
 * déjà ouverte.
 */
export async function contexteDuChantier(
  ctx: Ctx,
  chantierId: string,
  { memeSupprime }: { memeSupprime: boolean } = { memeSupprime: false }
): Promise<ContexteDuChantier | null> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [c] = await tx
      .select({
        nom: chantiers.nom,
        adresse: chantiers.adresseChantier,
        latitude: chantiers.latitude,
        longitude: chantiers.longitude,
        adresseSituee: chantiers.adresseSituee,
        datePlanifiee: chantiers.datePlanifiee,
        clientNom: clients.nom,
        clientTelephone: clients.telephone,
      })
      .from(chantiers)
      .leftJoin(clients, eq(chantiers.clientId, clients.id))
      .where(memeSupprime ? eq(chantiers.id, chantierId) : and(eq(chantiers.id, chantierId), isNull(chantiers.deletedAt)))
      .limit(1);
    if (!c) return null;
    const [dernierDevis] = await tx
      .select({ numero: devis.numeroCommercial, id: devis.id })
      .from(devis)
      .where(eq(devis.chantierId, chantierId))
      .orderBy(desc(devis.numeroVersion))
      .limit(1);
    const lignes = dernierDevis
      ? await tx
          .select({ libelle: lignesDevis.libelle })
          .from(lignesDevis)
          .where(eq(lignesDevis.devisId, dernierDevis.id))
          .orderBy(asc(lignesDevis.ordre))
      : [];
    // **Le patron coché y est aussi** (sa réponse du 7 décembre 2026, *« oui
    // je veux y figurer »*) : sa coche n'a pas de salarié (`equipe_id` NULL,
    // migration 0216), donc une jointure externe et le rang 0 en tête. Le
    // nombre de travailleurs proposé sur une fiche neuve se compte sur cette
    // liste : sans lui, trois hommes sur le chantier en annonçaient deux.
    const siennes = await tx
      .select({ nom: equipes.nom, rang: RANG_DE_LA_COCHE })
      .from(equipesDuChantier)
      .leftJoin(equipes, eq(equipesDuChantier.equipeId, equipes.id))
      .where(eq(equipesDuChantier.chantierId, chantierId));
    const [entreprise] = await tx
      .select({
        nom: entreprises.nom,
        telephone: entreprises.telephone,
        nombreSalaries: entreprises.nombreSalaries,
        patronSurLesChantiers: entreprises.patronSurLesChantiers,
        nomDuPatronAuPlanning: entreprises.nomDuPatronAuPlanning,
      })
      .from(entreprises)
      .where(eq(entreprises.id, ctx.entrepriseId))
      .limit(1);
    const [patron] = await tx
      .select({ nom: users.nom, prenom: users.prenom })
      .from(users)
      .where(eq(users.id, ctx.utilisateurId))
      .limit(1);
    const patronCoche = entreprise !== undefined && patronSeCoche(entreprise) && siennes.some((e) => e.rang === RANG_DU_PATRON);
    const nomsDEquipes = [
      ...(patronCoche
        ? [nomDuPatronSurUnPapier(entreprise.nomDuPatronAuPlanning, (await patronDans(tx, ctx.entrepriseId))?.nom ?? null)]
        : []),
      ...new Set(siennes.filter((e) => e.rang !== RANG_DU_PATRON).map((e) => e.nom?.trim() || `Équipe ${e.rang}`)),
    ];
    return {
      chantierNom: c.nom,
      adresse: c.adresse,
      // Des coordonnées posées sur une adresse corrigée depuis seraient pires que rien (schéma, `adresseSituee`).
      position:
        c.latitude !== null && c.longitude !== null && c.adresseSituee !== null && c.adresseSituee === c.adresse
          ? { lat: Number(c.latitude), lon: Number(c.longitude) }
          : null,
      datePlanifiee: c.datePlanifiee,
      numeroDevis: dernierDevis?.numero ?? null,
      lignesDuDevis: lignes.map((l) => l.libelle).filter((l) => !ligneSansTexte(l)),
      client: c.clientNom ? { nom: c.clientNom, telephone: c.clientTelephone } : null,
      equipes: nomsDEquipes,
      entreprise: { nom: entreprise?.nom ?? "", telephone: entreprise?.telephone ?? null },
      patron: { nom: patron?.nom ?? null, prenom: patron?.prenom ?? null },
    };
  });
}

/**
 * Le chantier tel qu'une fiche le dit : arrêté si elle est signée
 * (`ChantierSigne`, sa règle du 26 décembre 2026), le chantier du jour sinon.
 * L'écran d'une fiche signée et son enregistrement final lisent celui-là : un
 * chantier déplacé depuis ne lui fait pas refuser le minimum légal qu'elle
 * avait à sa signature.
 */
export function contexteArrete(vivant: ContexteDuChantier, arrete: ChantierSigne | null): ContexteDuChantier {
  if (!arrete) return vivant;
  return {
    ...vivant,
    chantierNom: arrete.chantierNom,
    adresse: arrete.adresse,
    datePlanifiee: arrete.datePlanifiee,
    numeroDevis: arrete.numeroDevis,
    entreprise: { ...vivant.entreprise, nom: arrete.entrepriseNom },
    client: arrete.clientNom === null ? null : { nom: arrete.clientNom, telephone: vivant.client ? vivant.client.telephone : null },
  };
}

export async function memoireDeLEntreprise(ctx: Ctx): Promise<MemoireDesFiches> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [ligne] = await tx
      .select({ contenu: fichesSecuriteMemoire.contenu })
      .from(fichesSecuriteMemoire)
      .where(eq(fichesSecuriteMemoire.entrepriseId, ctx.entrepriseId))
      .limit(1);
    return ligne ? { ...memoireVide(), ...(ligne.contenu as Partial<MemoireDesFiches>) } : memoireVide();
  });
}

/**
 * Une fiche neuve part de ce qui a été gardé ; une fiche existante est rendue
 * telle quelle. C'est le seul endroit qui CRÉE une fiche.
 */
export async function ouvrirLaFiche(ctx: Ctx, chantierId: string): Promise<FicheEnregistree> {
  const existante = await ficheDuChantier(ctx, chantierId);
  if (existante) return existante;
  const memoire = await memoireDeLEntreprise(ctx);
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [ligne] = await tx
      .insert(fichesSecurite)
      .values({
        entrepriseId: ctx.entrepriseId,
        chantierId,
        contenu: appliquerLaMemoire(contenuVide(), memoire),
      })
      .onConflictDoNothing({ target: fichesSecurite.chantierId })
      .returning();
    if (ligne) return versFiche(ligne);
    // Deux ouvertures au même instant : la seconde relit celle de la première.
    const [deja] = await tx.select().from(fichesSecurite).where(eq(fichesSecurite.chantierId, chantierId)).limit(1);
    return versFiche(deja);
  });
}

/**
 * Enregistrer ce qui est rempli — à chaque « Suivant », et à chaque retour au
 * planning. Ce qu'il a demandé de garder d'une fiche à l'autre repart dans la
 * mémoire de l'entreprise au même moment : la prochaine fiche en partira.
 */
export async function enregistrerLaFiche(
  ctx: Ctx,
  chantierId: string,
  quoi: { contenu: ContenuFiche; etapeVue: number; loiLue: boolean }
): Promise<FicheEnregistree | null> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    // **Les photos de la fiche sont celles DU CHANTIER, et c'est ce qui
    // s'enregistre** (audit du 25 octobre 2026, E6). La liste venait du
    // navigateur et s'écrivait telle quelle dans le contenu : un salarié y
    // glissait la photo d'un chantier hors de sa portée, puis la « retirait »
    // de la fiche, ce qui l'effaçait. Seules celles du chantier entrent, dans
    // l'ordre où il les a posées.
    const siennes =
      quoi.contenu.photoIds.length === 0
        ? new Set<string>()
        : new Set(
            (
              await tx
                .select({ id: photos.id })
                .from(photos)
                .where(and(eq(photos.chantierId, chantierId), isNull(photos.deletedAt), inArray(photos.id, quoi.contenu.photoIds)))
            ).map((p) => p.id)
          );
    const contenu: ContenuFiche = { ...quoi.contenu, photoIds: quoi.contenu.photoIds.filter((id) => siennes.has(id)) };

    const [ligne] = await tx
      .update(fichesSecurite)
      .set({ contenu, etapeVue: quoi.etapeVue, loiLue: quoi.loiLue, updatedAt: new Date() })
      // **Signée, elle ne se réécrit plus** : sinon le contenu, et avec lui la
      // liste des photos, changeait sous une signature sans passer par
      // « Modifier ». C'est la porte que la campagne QA du 13 octobre a ouverte.
      .where(and(eq(fichesSecurite.chantierId, chantierId), isNull(fichesSecurite.signeeLe)))
      .returning();
    if (!ligne) return null;
    await tx
      .insert(fichesSecuriteMemoire)
      .values({ entrepriseId: ctx.entrepriseId, contenu: memoireDepuis(contenu) })
      .onConflictDoUpdate({
        target: fichesSecuriteMemoire.entrepriseId,
        set: { contenu: memoireDepuis(contenu), updatedAt: new Date() },
      });
    await tx.delete(fichesSecuritePhotos).where(eq(fichesSecuritePhotos.ficheId, ligne.id));
    if (contenu.photoIds.length > 0) {
      await tx.insert(fichesSecuritePhotos).values(
        contenu.photoIds.map((photoId, ordre) => ({ entrepriseId: ctx.entrepriseId, ficheId: ligne.id, photoId, ordre }))
      );
    }
    return versFiche(ligne);
  });
}

/** Signer : la date, le nom, le trait. C'est ce qui engage sa responsabilité. */
export async function signerLaFiche(
  ctx: Ctx,
  chantierId: string,
  quoi: { signaturePng: string; signataire: string; chantier: ChantierSigne }
): Promise<FicheEnregistree | null> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [ligne] = await tx
      .update(fichesSecurite)
      .set({
        signaturePng: quoi.signaturePng,
        signataire: quoi.signataire.trim(),
        signeePar: ctx.utilisateurId,
        signeeLe: new Date(),
        transmiseLe: null,
        // Arrêté avec elle : son PDF ne relira plus le chantier (sa règle du 26 décembre 2026).
        chantierSigne: quoi.chantier,
        updatedAt: new Date(),
      })
      // Une signature ne se pose pas par-dessus une autre : elle effacerait la
      // date d'envoi d'une fiche transmise. On la refait après « Modifier ».
      .where(and(eq(fichesSecurite.chantierId, chantierId), isNull(fichesSecurite.signeeLe)))
      .returning();
    return ligne ? versFiche(ligne) : null;
  });
}

/**
 * Rouvrir une fiche signée pour la modifier : la signature part, on re-signe.
 * Ce qu'elle disait du chantier part avec elle : rouverte, elle suit de nouveau
 * le chantier du jour, et la signature suivante l'arrête de nouveau.
 *
 * `memeTransmise` vient de `peutRouvrirUneFicheTransmise`. Faux, la condition
 * est dans le `WHERE` et non dans un test fait avant : une fiche transmise entre
 * la lecture et l'écriture ne se rouvrirait pas davantage.
 */
export async function rouvrirLaFiche(
  ctx: Ctx,
  chantierId: string,
  { memeTransmise }: { memeTransmise: boolean }
): Promise<FicheEnregistree | null> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const cible = eq(fichesSecurite.chantierId, chantierId);
    const [actuelle] = await tx.select().from(fichesSecurite).where(cible).limit(1);
    if (!actuelle) return null;
    // Les lectures de l'équipe portaient sur la fiche d'avant : une fiche modifiée se relit et se re-signe.
    const contenu = { ...lireContenu(actuelle.contenu), lectures: [], envois: [], prevention: null, finaliseeLe: null };
    const [ligne] = await tx
      .update(fichesSecurite)
      .set({ contenu, signaturePng: null, signataire: null, signeePar: null, signeeLe: null, transmiseLe: null, chantierSigne: null, updatedAt: new Date() })
      .where(memeTransmise ? cible : and(cible, isNull(fichesSecurite.transmiseLe)))
      .returning();
    return ligne ? versFiche(ligne) : null;
  });
}

/**
 * « Transmettre le PDF » a ouvert la feuille de partage du téléphone : Atlas
 * n'envoie rien lui-même (`TransmettreAuClient.tsx`), il note que c'est fait.
 */
export async function marquerTransmise(ctx: Ctx, chantierId: string): Promise<FicheEnregistree | null> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [ligne] = await tx
      .update(fichesSecurite)
      .set({ transmiseLe: new Date(), updatedAt: new Date() })
      .where(and(eq(fichesSecurite.chantierId, chantierId), isNull(fichesSecurite.transmiseLe)))
      .returning();
    return ligne ? versFiche(ligne) : null;
  });
}

/**
 * APRÈS LA SIGNATURE DU CHEF : la lecture de chaque salarié, l'envoi, la
 * question du plan de prévention, l'enregistrement final.
 *
 * **Seulement sur une fiche signée et pas encore enregistrée**, et seulement
 * ces champs-là : le reste du contenu ne bouge plus sans « Modifier »
 * (`enregistrerLaFiche` refuse d'écrire une fiche signée). La décision de ce
 * qui est permis est prise AVANT, par l'action, avec les règles pures ; ici,
 * on écrit sous la même condition, dans la même transaction que la lecture.
 */
export async function completerLaFicheSignee(
  ctx: Ctx,
  chantierId: string,
  changer: (contenu: ContenuFiche) => ContenuFiche | null
): Promise<FicheEnregistree | null> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [ligne] = await tx
      .select()
      .from(fichesSecurite)
      .where(and(eq(fichesSecurite.chantierId, chantierId), isNotNull(fichesSecurite.signeeLe)))
      .limit(1)
      .for("update");
    if (!ligne) return null;
    const avant = lireContenu(ligne.contenu);
    if (avant.finaliseeLe) return null;
    const apres = changer(avant);
    if (!apres) return null;
    const [ecrite] = await tx
      .update(fichesSecurite)
      .set({ contenu: apres, updatedAt: new Date() })
      .where(and(eq(fichesSecurite.id, ligne.id), isNotNull(fichesSecurite.signeeLe)))
      .returning();
    return ecrite ? versFiche(ecrite) : null;
  });
}

export type FicheEnListe = {
  chantierId: string;
  chantierNom: string;
  client: string;
  signataire: string | null;
  signeeLe: Date;
  transmiseLe: Date | null;
};

/**
 * TOUTES les fiches ENREGISTRÉES, de la plus récente à la plus ancienne — la
 * liste de Paysage. Une fiche commencée, ou signée mais pas encore lue par toute
 * l'équipe, n'y est pas : elle vit sur la fiche du jour du planning jusqu'à son
 * enregistrement (sa règle du 14 octobre 2026).
 *
 * **Pas un mois, toutes** — depuis sa demande du 22 septembre 2026 : *« une
 * recherche par nom, et il te sort toutes les fiches de ce client »*. Le mois
 * et le nom se choisissent à l'écran (`fichesAMontrer`), sans aller-retour au
 * serveur à chaque lettre ; une fiche se garde deux ans, la liste reste courte.
 */
export async function listerLesFichesSignees(ctx: Ctx): Promise<FicheEnListe[]> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const lignes = await tx
      .select({
        chantierId: fichesSecurite.chantierId,
        chantierSigne: fichesSecurite.chantierSigne,
        chantierNom: chantiers.nom,
        client: clients.nom,
        signataire: fichesSecurite.signataire,
        signeeLe: fichesSecurite.signeeLe,
        transmiseLe: fichesSecurite.transmiseLe,
      })
      .from(fichesSecurite)
      .innerJoin(chantiers, eq(fichesSecurite.chantierId, chantiers.id))
      .leftJoin(clients, eq(chantiers.clientId, clients.id))
      .where(
        and(
          isNotNull(fichesSecurite.signeeLe),
          // Enregistrée pour de bon, ou signée avant que l'équipe signe à son tour
          // (les fiches d'avant le 14 octobre 2026 n'ont pas d'équipe à faire lire).
          or(
            sql`${fichesSecurite.contenu}->>'finaliseeLe' is not null`,
            sql`coalesce(jsonb_array_length(${fichesSecurite.contenu}->'equipe'), 0) = 0`
          )
        )
      )
      .orderBy(desc(fichesSecurite.signeeLe));
    return lignes
      .filter((l): l is typeof l & { signeeLe: Date } => l.signeeLe !== null)
      .map(({ chantierSigne, ...l }) => {
        // Le nom et le client qu'elle a signés, pas ceux du chantier d'aujourd'hui
        // (`ChantierSigne`). Sans eux, signée par le code d'avant la 0261 pendant
        // son déploiement : le chantier du jour, comme avant.
        const arrete = chantierSigne as ChantierSigne | null;
        const client = arrete ? arrete.clientNom : l.client;
        return { ...l, chantierNom: arrete ? arrete.chantierNom : l.chantierNom, client: client?.trim() || "Sans client" };
      });
  });
}

/**
 * LA PHOTO POSÉE SUR LA FICHE LUI APPARTIENT — DÈS QU'ELLE EST POSÉE.
 *
 * **Sa règle du 22 septembre 2026 :** *« les photos dans la fiche de sécurité
 * restent à l'intérieur de la fiche, et les photos de la fiche client restent à
 * l'intérieur de la feuille travaux à faire »*. Ce qui décide n'est donc pas la
 * photo, c'est l'ENDROIT où il l'a posée — et cet endroit doit être écrit tout
 * de suite.
 *
 * **Pourquoi pas au prochain « Suivant »**, qui réécrit déjà la liaison
 * (`enregistrerLaFiche`) : entre la photo posée et l'enregistrement, il peut
 * ranger son téléphone. La photo serait alors une photo du chantier comme une
 * autre, et elle s'afficherait dans « Travaux à faire » — exactement le
 * mélange qu'il a fait retirer.
 *
 * Les deux écritures vont ensemble : la liaison, et l'identifiant dans le
 * contenu de la fiche. Sans la seconde, la photo disparaîtrait des deux côtés
 * à la fois — visible nulle part, ni sur la fiche ni sur la feuille.
 */
export async function attacherPhotoALaFiche(ctx: Ctx, chantierId: string, photoId: string): Promise<boolean> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [ligne] = await tx.select().from(fichesSecurite).where(eq(fichesSecurite.chantierId, chantierId)).limit(1);
    // Signée, la fiche ne gagne pas plus de photos qu'elle n'en perd.
    if (!ligne || ligne.signeeLe !== null) return false;
    const contenu = lireContenu(ligne.contenu);
    if (contenu.photoIds.includes(photoId)) return true;
    await tx
      .update(fichesSecurite)
      .set({ contenu: { ...contenu, photoIds: [...contenu.photoIds, photoId] }, updatedAt: new Date() })
      .where(eq(fichesSecurite.id, ligne.id));
    await tx
      .insert(fichesSecuritePhotos)
      .values({ entrepriseId: ctx.entrepriseId, ficheId: ligne.id, photoId, ordre: contenu.photoIds.length })
      .onConflictDoNothing();
    return true;
  });
}

/**
 * La retirer de la fiche — **la seule porte, puisqu'elle ne se voit plus
 * ailleurs.** Une fiche SIGNÉE ne perd pas ses photos : elle fait foi devant un
 * contrôleur, et ce qu'elle montrait le jour du chantier ne se réécrit pas.
 *
 * Ne touche pas au fichier : c'est `supprimerPhoto` qui décide de la purge, et
 * lui seul sait qui d'autre tient cette photo (un retour, par exemple).
 */
export async function detacherPhotoDeLaFiche(
  ctx: Ctx,
  chantierId: string,
  photoId: string
): Promise<{ ok: true } | { ok: false; raison: string }> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const [ligne] = await tx.select().from(fichesSecurite).where(eq(fichesSecurite.chantierId, chantierId)).limit(1);
    if (!ligne) return { ok: false, raison: "La fiche n’existe pas encore." };
    if (ligne.signeeLe !== null) return { ok: false, raison: "La fiche est signée : ses photos ne se retirent plus." };
    const contenu = lireContenu(ligne.contenu);
    // **Seulement une photo de CETTE fiche.** Sans cette condition, n'importe
    // quelle photo de l'entreprise passait pour « retirée », et l'action qui
    // suit l'effaçait (campagne QA, 13 octobre 2026).
    if (!contenu.photoIds.includes(photoId)) return { ok: false, raison: "Cette photo n’est pas sur la fiche." };
    await tx
      .update(fichesSecurite)
      .set({
        contenu: { ...contenu, photoIds: contenu.photoIds.filter((id) => id !== photoId) },
        updatedAt: new Date(),
      })
      .where(eq(fichesSecurite.id, ligne.id));
    await tx
      .delete(fichesSecuritePhotos)
      .where(and(eq(fichesSecuritePhotos.ficheId, ligne.id), eq(fichesSecuritePhotos.photoId, photoId)));
    return { ok: true };
  });
}

export async function photoTenueParUneFiche(ctx: Ctx, photoId: string): Promise<boolean> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const lignes = await tx
      .select({ id: fichesSecuritePhotos.id })
      .from(fichesSecuritePhotos)
      .where(eq(fichesSecuritePhotos.photoId, photoId))
      .limit(1);
    return lignes.length > 0;
  });
}
