import { hash } from "bcryptjs";
import { eq } from "drizzle-orm";
import { db } from "@/server/db/client";
import { abonnements, entreprises, users } from "@/server/db/schema";
import { FORMULE_DE_LESSAI, finDeLEssai } from "@/lib/abonnements";
import { CHOIX_PAR_DEFAUT } from "@/lib/essai-avec-carte";
import { MAX_EQUIPES } from "@/lib/equipes";
import { adresseNormalisee } from "@/lib/donner-un-acces";
import { formeADuCapital } from "@/lib/formes-juridiques";
import { metierEnBase, REFUS_METIER } from "@/lib/metiers";
import { capitalEnBase } from "@/lib/mentions-legales";
import { estUnMoyenAccepte } from "@/lib/modalites-paiement";
import { messageRefus, verifierNouveauMotDePasse } from "@/lib/mot-de-passe";
import { siretBienForme, sirenDeLEssai } from "@/lib/siren";
import { prendreLEssaiDuSiren } from "@/server/repositories/essais-par-siren";
import { causeDeLaPanne, codeSqlDe, messageSansLesValeurs, phraseDeLaPanne } from "@/lib/panne-de-base";
import { estBancDEssai } from "@/profil-banc";
import { logger } from "@/server/logger";
import { poserLEntrepriseNeuve } from "./entreprises";

/**
 * CRÉER SON COMPTE ET SON ENTREPRISE — le geste de la porte.
 *
 * **Sa décision du 8 septembre 2026** : la porte en plein air, et « Créer un
 * compte » qui pose seize questions une à une. Ce fichier écrit ce qu'elles ont
 * récolté.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * **CE QUI EST CRÉÉ, ET C'EST LE POINT 5 DE LA PLANCHE** : un PATRON et SON
 * entreprise. Un salarié, lui, ne passe jamais par ici — il reçoit son accès de
 * son patron dans les réglages (`donnerUnAcces`). C'est ce qui fait que ce
 * chemin peut créer une entreprise sans qu'aucune ne préexiste.
 *
 * **POURQUOI PAS `creerEntreprise`, QUI EXISTE DÉJÀ.** Elle crée bien
 * l'entreprise, l'adhésion et le compteur — mais elle insère l'utilisateur
 * SANS mot de passe (elle sert au jeu de démonstration et aux migrations de
 * données). Un compte sans condensat ne peut pas se connecter, et
 * `changer_mot_de_passe` réclame l'ancien : il n'y en a pas. On insère donc
 * l'utilisateur ici, avec son condensat, exactement comme `donnerUnAcces` le
 * fait pour un salarié — même chemin, même coût, une seule façon de créer un
 * compte dans ce dépôt.
 *
 * **LA TRANSACTION EST LE POINT DÉLICAT.** Un compte créé sans entreprise
 * laisserait quelqu'un dedans sans rien à ouvrir, et il ne pourrait ni
 * recommencer (son adresse serait prise) ni entrer. Tout est donc dans une
 * seule transaction : ou les trois lignes existent, ou aucune.
 */

export type SaisieCompte = {
  civilite: "mr" | "mme";
  prenom: string;
  nom: string;
  email: string;
  motDePasse: string;
  entreprise: string;
  forme: string;
  siret?: string;
  adresse?: string;
  capital?: string;
  rcs?: string;
  telephone?: string;
  emailPro?: string;
  tva: "assujettie" | "franchise";
  numeroTva?: string;
  iban?: string;
  titulaire?: string;
  moyens?: string;
  /** Son métier (migration 0266) : un nom de `METIERS` ; absent ou vide, rien de choisi. */
  metier?: string;
  /**
   * Les réglages nés après septembre, demandés à la porte depuis le
   * 26 octobre 2026 (`src/lib/creation-compte.ts`). Tous facultatifs ici :
   * absents, la colonne garde la valeur d'office qu'elle avait avant.
   */
  periodiciteTva?: "mensuelle" | "trimestrielle";
  tvaExigibilite?: "encaissements" | "debits";
  assureur?: string;
  adresseAssureur?: string;
  couverture?: string;
  mediateur?: string;
  mediateurCoordonnees?: string;
  nombreEquipes?: number;
};

export type ResultatCreation =
  | { ok: true; utilisateurId: string; entrepriseId: string }
  | { ok: false; refus: string };

const vide = (v: string | undefined) => !v || !v.trim();
const propre = (v: string | undefined) => (vide(v) ? undefined : v!.trim());

/**
 * CRÉER LE COMPTE — **et ne jamais laisser une panne de base sortir d'ici.**
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * **Ce que cette enveloppe répare, le 13 septembre 2026.** Sa capture : « Une
 * erreur · Cette page n'a pas pu s'afficher · Référence : 3285538552 », après
 * seize questions remplies. Une exception levée par la base traversait l'action
 * serveur, et Next.js la remplaçait par ce numéro — sans un mot pour lui, sans
 * une ligne dans le journal pour nous. Reproduit à l'identique en retirant une
 * migration (`scripts/test-creer-son-compte-e2e.ts`).
 *
 * **Ce n'est pas un `catch` qui avale** (`CLAUDE.md` §4 quater) : l'erreur est
 * journalisée entière, avec son code `SQLSTATE`, et ce qui sort à l'écran NOMME
 * la cause quand elle est connaissable. Ce qui disparaît, c'est le chemin muet.
 *
 * **Et la saisie ne repart jamais dans le journal.** Drizzle recopie dans son
 * message TOUT ce qui partait en base — adresse, SIRET, IBAN, condensat du mot
 * de passe. `messageSansLesValeurs` coupe à la ligne des valeurs : il ne reste
 * que la requête, qui dit ce qui a échoué et ne contient aucune donnée.
 */
/**
 * `siretConfirme` : ce que le registre des entreprises a répondu, demandé par
 * l'action AVANT d'entrer ici (une demande réseau n'a rien à faire dans la
 * transaction). Absent, rien n'est confirmé : un SIRET tapé attend alors le
 * registre, et c'est le côté sûr (migration 0196).
 */
/**
 * `carteRequise` : le paiement est branché, et la carte se pose avant d'entrer
 * (le modèle A, migration 0199). L'action le décide, pas ce dépôt : c'est elle
 * qui sait si le prestataire répond. Absent, l'essai d'avant, sans carte.
 */
export async function creerSonCompte(
  saisie: SaisieCompte,
  registre: { siretConfirme: boolean } = { siretConfirme: false },
  essai: { carteRequise: boolean } = { carteRequise: false }
): Promise<ResultatCreation> {
  try {
    return await ecrireLeCompte(saisie, registre, essai);
  } catch (erreur) {
    const cause = causeDeLaPanne(erreur);
    const codeSql = codeSqlDe(erreur);
    logger.error("Création de compte : la base a refusé", {
      cause,
      codeSql,
      erreur: messageSansLesValeurs(erreur instanceof Error ? erreur.message : String(erreur)),
    });
    return { ok: false, refus: phraseDeLaPanne(cause, estBancDEssai(), codeSql, "Votre compte n’a pas pu être créé") };
  }
}

async function ecrireLeCompte(
  saisie: SaisieCompte,
  registre: { siretConfirme: boolean },
  essai: { carteRequise: boolean }
): Promise<ResultatCreation> {
  const email = adresseNormalisee(saisie.email);

  const [existant] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  if (existant) {
    // **On le dit, et on ne fait pas semblant.** Cacher qu'une adresse est
    // prise sur un écran de CRÉATION n'apprend rien à personne : celui qui
    // essaie sait déjà s'il a un compte, et celui qui ne l'a pas se retrouve
    // devant un échec sans explication.
    return { ok: false, refus: "Cette adresse a déjà un compte. Connectez-vous plutôt." };
  }

  // **La MÊME fonction que l'écran**, et c'est ce qui empêche l'écart
  // habituel : un bouton qui s'allume sur une saisie que le serveur refuse.
  const refusMdp = verifierNouveauMotDePasse(saisie.motDePasse, saisie.motDePasse, [
    saisie.prenom,
    saisie.nom,
    saisie.email,
  ]);
  if (refusMdp) return { ok: false, refus: messageRefus(refusMdp) };

  // Même liste que la porte (`MOYENS_ACCEPTES`) : depuis le 18 septembre 2026
  // elle ne propose plus un champ libre, et ce qui n'en vient pas n'en vient pas.
  const moyens = propre(saisie.moyens);
  if (moyens !== undefined && !estUnMoyenAccepte(moyens)) {
    return { ok: false, refus: "Choisissez un moyen de paiement dans la liste." };
  }
  if (vide(saisie.entreprise)) return { ok: false, refus: "Le nom de l’entreprise est nécessaire." };
  // La même règle que Mon entreprise (`metierEnBase`) : le bandeau n'offre que
  // la liste, et ce qui n'en vient pas ne crée pas de compte.
  const metier = metierEnBase(saisie.metier);
  if (metier === undefined) return { ok: false, refus: REFUS_METIER };
  // La même règle que l'écran (`refusDe`, la clé de Luhn) : un SIRET qui ne
  // peut pas exister ne passe pas plus ici qu'à la porte.
  if (!vide(saisie.siret) && !siretBienForme(saisie.siret)) {
    return { ok: false, refus: "Ce SIRET n'existe pas. Vérifiez les 14 chiffres." };
  }

  // Les deux réglages de TVA ne se lisent que dans LEUR liste, et n'ont de sens
  // que pour qui la facture : une franchise garde la valeur d'office, qu'elle
  // n'emploie jamais. Les bornes des équipes sont celles de Réglages.
  const assujettie = saisie.tva === "assujettie";
  const periodiciteTva =
    assujettie && (saisie.periodiciteTva === "mensuelle" || saisie.periodiciteTva === "trimestrielle")
      ? saisie.periodiciteTva
      : undefined;
  const tvaExigibilite =
    assujettie && (saisie.tvaExigibilite === "encaissements" || saisie.tvaExigibilite === "debits")
      ? saisie.tvaExigibilite
      : undefined;
  const nombreEquipes =
    saisie.nombreEquipes !== undefined && Number.isFinite(saisie.nombreEquipes)
      ? Math.min(MAX_EQUIPES, Math.max(1, Math.trunc(saisie.nombreEquipes)))
      : undefined;

  // Coût 10 : celui d'`authorize`, du changement de mot de passe, de
  // `donnerUnAcces` et du jeu de démonstration. En changer ici rendrait ce
  // chemin plus lent ou plus faible que les autres, sans que rien ne le dise.
  const passwordHash = await hash(saisie.motDePasse, 10);

  // **Le capital et le RCS ne s'écrivent que si la forme en a un.** Sans ce
  // filtre, une micro-entreprise pourrait porter un capital saisi avant de
  // changer de forme — et il s'imprimerait sur ses devis.
  const aDuCapital = formeADuCapital(saisie.forme);

  // **`undefined` veut dire « on n'a pas compris »** (`capitalEnBase`). À la
  // création il n'y a rien à préserver : le champ reste vide, et l'écran de fin
  // le nomme parmi ce qui reste à remplir. L'écran refuse déjà une saisie
  // illisible — ceci est la ceinture.
  const capital = aDuCapital ? capitalEnBase(saisie.capital) ?? null : null;

  return db.transaction(async (tx) => {
    const [entreprise] = await tx
      .insert(entreprises)
      .values({
        nom: saisie.entreprise.trim(),
        siret: propre(saisie.siret),
        siretAConfirmer: propre(saisie.siret) !== undefined && !registre.siretConfirme,
        adresse: propre(saisie.adresse),
        telephone: propre(saisie.telephone),
        email: propre(saisie.emailPro),
        iban: propre(saisie.iban),
        formeJuridique: propre(saisie.forme),
        metier,
        capitalSocial: capital,
        villeRcs: aDuCapital ? propre(saisie.rcs) : null,
        regimeTva: saisie.tva,
        numeroTva: saisie.tva === "assujettie" ? propre(saisie.numeroTva) : null,
        titulaireCompte: propre(saisie.titulaire),
        moyensPaiement: moyens,
        periodiciteTva,
        tvaExigibilite,
        assureurDecennale: propre(saisie.assureur),
        adresseAssureurDecennale: propre(saisie.adresseAssureur),
        couvertureDecennale: propre(saisie.couverture),
        mediateurNom: propre(saisie.mediateur),
        mediateurCoordonnees: propre(saisie.mediateurCoordonnees),
        nombreEquipes,
      })
      .returning({ id: entreprises.id });

    const [compte] = await tx
      .insert(users)
      .values({
        email,
        passwordHash,
        civilite: saisie.civilite,
        prenom: saisie.prenom.trim(),
        nom: saisie.nom.trim(),
      })
      .returning({ id: users.id });

    // Son propriétaire, son compteur de numéros, son modèle de fiche : la même
    // mise en place que toute entreprise neuve (`poserLEntrepriseNeuve`). Elle
    // était recopiée ici, sans le compteur, et son premier devis tombait.
    await poserLEntrepriseNeuve(tx, entreprise.id, compte.id);

    // **L'essai commence ICI, et seulement ici** — sa décision du 10 septembre
    // 2026 : « essai gratuit 15 jours ». Un compte créé par la porte est le
    // seul qui en reçoive un ; les entreprises déjà en place n'ont pas de
    // ligne d'abonnement, et l'on ne leur en invente pas. Aucune carte n'est
    // demandée : Stripe ne connaît pas cette ligne, c'est Atlas qui compte.
    //
    // **Un essai par entreprise, reconnue à son SIREN** (sa décision du
    // 23 novembre 2026, migration 0195). Le SIREN déjà essayé ne bloque pas le
    // compte, qui se crée : l'essai, lui, est fini dès maintenant, et le ruban
    // dira pourquoi (`essaiDejaPris`). Sans SIRET, l'essai démarre ; il
    // s'arrêtera quand le SIRET sera tapé, puisqu'aucun devis ni aucune facture
    // ne part sans lui.
    const siren = sirenDeLEssai(saisie.siret);
    const accorde = siren === null || (await prendreLEssaiDuSiren(tx, siren, entreprise.id));
    //
    // **Avec la carte (le modèle A)**, la ligne porte la formule que « Votre
    // essai » propose, et l'essai de quinze jours, lui, est tenu par le
    // prestataire dès la carte posée : d'ici là, l'appli reste fermée
    // (`garderLaPage`). Le SIREN déjà essayé y vaut zéro jour
    // (`joursDEssaiAuPaiement`).
    const maintenant = new Date();
    await tx.insert(abonnements).values({
      entrepriseId: entreprise.id,
      formule: essai.carteRequise ? CHOIX_PAR_DEFAUT.formule : FORMULE_DE_LESSAI,
      periodicite: essai.carteRequise ? CHOIX_PAR_DEFAUT.periodicite : "mensuelle",
      modules: essai.carteRequise ? [...CHOIX_PAR_DEFAUT.modules] : [],
      statut: "essai",
      periodeFin: accorde ? finDeLEssai(maintenant) : maintenant,
      essaiDejaPris: !accorde,
      carteRequise: essai.carteRequise,
    });

    logger.info("Compte créé depuis la porte", {
      entrepriseId: entreprise.id,
      forme: saisie.forme,
      regimeTva: saisie.tva,
    });

    return { ok: true, utilisateurId: compte.id, entrepriseId: entreprise.id };
  });
}
