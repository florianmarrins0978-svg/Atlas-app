import { recoitLesRappels, type DomaineDesRappels, type Role } from "./acces-roles";

/**
 * Les trois rappels qu'Atlas peut vraiment tenir aujourd'hui.
 *
 * *Dessinés le 13 août 2026 (`maquettes/atlas-reglages-notifications.html`),
 * codés le 14 — rubrique « Notifications ».*
 *
 * ─── POURQUOI DEUX, ET PAS LES HUIT DE LA PLANCHE ───────────────────────────
 *
 * La planche listait huit familles d'alertes. Une seule existait — la réponse à
 * un devis — et elle le disait : *« rien ne part encore sur votre téléphone »*.
 * Dessiner les sept autres avec un interrupteur aurait fait valider un écran de
 * réglages qui ne règle rien, et le défaut ne serait apparu qu'à l'usage.
 *
 * **Ces deux-là se calculent avec ce que la base porte déjà**, sans nouveau
 * jalon ni nouveau geste :
 *
 *   · un chantier ouvert depuis N jours dont AUCUN devis n'est parti ;
 *   · un devis parti, toujours valable, sans réponse depuis N jours ;
 *   · un chantier terminé, sans facture, depuis N jours.
 *
 * **Le premier a été demandé le 14 août 2026** : *« un rappel lorsque le chantier
 * a été ouvert mais le devis n'a pas été envoyé »*. Il ne se déduit PAS du
 * deuxième : celui-là part d'un envoi, et un devis jamais parti n'a pas de ligne
 * d'envoi à interroger. Le sien se lit sur le chantier — `createdAt` et
 * `devisEnvoyeAt`.
 *
 * Les six autres attendent une donnée qui n'existe pas — au premier rang de
 * laquelle **« cette facture est payée »**, que rien n'enregistre. Une alerte
 * « facture impayée » bâtie sans cette donnée hurlerait sur toutes les
 * factures, pour toujours.
 *
 * ─── LA RÈGLE DES INTERRUPTEURS, ET ELLE VIENT DE LUI ───────────────────────
 *
 * Le patron, le 13 août 2026 : *« [des interrupteurs] seulement à celles où la
 * désactivation n'entraîne pas de problème juridique ou moral ou de
 * dysfonctionnement à l'appli »*.
 *
 * Ces deux rappels **se coupent**, et c'est légitime : ce sont des conforts. Ne
 * pas être rappelé qu'un devis dort ne fait rien perdre — le devis est toujours
 * là, sur la fiche du chantier. **Ce qui NE se coupe PAS**, en revanche, c'est
 * la réponse d'un client et le lien de devis expiré : les éteindre, ce serait
 * ne plus savoir qu'on a été refusé. Ces deux-là n'ont donc pas d'interrupteur,
 * et l'écran dit pourquoi.
 */

/** `null` : le rappel est éteint. Aucune colonne « actif » à côté du nombre —
 *  deux champs pour une seule idée finissent par se contredire. */
export type ReglagesRappels = {
  chantierSansDevisJours: number | null;
  devisSansReponseJours: number | null;
  chantierNonFactureJours: number | null;
  /**
   * Le quatrième rappel : une facture dont le règlement n'est pas arrivé.
   *
   * *Dessiné le 16 août 2026 (`maquettes/atlas-rappel-facture-impayee.html`),
   * codé le même jour sur sa réponse :* ***« faut faire A plus B »***.
   *
   * **Le nombre de jours se compte APRÈS L'ÉCHÉANCE quand elle existe** —
   * Atlas connaît le délai de paiement réglé dans « Devis & factures » — et à
   * défaut après l'envoi de la facture. C'est le « A plus B » : l'échéance
   * quand on la connaît, un délai réglé sinon, et plus aucun cas muet.
   */
  factureImpayeeJours: number | null;
  /**
   * **Tous les combien il le redit — et pas tous les jours.**
   *
   * Sa demande du 16 août 2026 : *« je veux un rappel toutes les semaines ou
   * tous les quinze jours, mais pas qu'il y ait la notification tous les
   * jours »*. Sans ce rythme, la carte resterait à l'écran chaque jour jusqu'au
   * paiement — et au bout d'une semaine on ne la lit plus. C'est le rappel
   * entier qu'on perdrait.
   *
   * **Jamais nul :** ce n'est pas un interrupteur. Éteindre le rappel se fait
   * par `factureImpayeeJours`, et deux façons de l'éteindre finiraient par se
   * contredire.
   */
  factureImpayeeRythmeJours: number;
};

/**
 * Les trois rythmes proposés — et il n'y en a que trois, délibérément.
 *
 * Une case de saisie inviterait à écrire « 3 jours », ce qu'il vient
 * précisément d'exclure. Ce sont ses mots : *« toutes les semaines ou tous les
 * quinze jours »*, et « chaque jour » reste offert à qui le veut.
 */
export const RYTHMES_RAPPEL = [
  { jours: 1, libelle: "Chaque jour" },
  { jours: 7, libelle: "Chaque semaine" },
  { jours: 15, libelle: "Tous les 15 jours" },
] as const;

/**
 * Ce qui s'applique quand rien n'a jamais été réglé.
 *
 * **Allumés d'origine, et c'est un choix.** Un rappel éteint par défaut n'est
 * jamais découvert : il faudrait aller le chercher dans un écran de réglages
 * pour savoir qu'il existe. Sept et trois jours sont des délais de métier — un
 * client met une semaine à répondre, une facture se fait dans la semaine qui
 * suit le chantier.
 */
export const RAPPELS_PAR_DEFAUT: ReglagesRappels = {
  // **Quatre jours, choisis par lui le 16 août 2026** — « la B et 4 » —, au
  // milieu des « deux, trois, quatre, cinq, six » qu'il avait énumérés.
  chantierSansDevisJours: 4,
  devisSansReponseJours: 7,
  chantierNonFactureJours: 3,
  // **Le lendemain de l'échéance.** Un client en retard l'est dès le premier
  // jour ; attendre pour le lui dire ne fait que retarder le coup de fil.
  factureImpayeeJours: 1,
  // Chaque semaine : celui du milieu, et celui qu'il a nommé en premier.
  factureImpayeeRythmeJours: 7,
};

/** Bornes de bon sens, les mêmes à l'écran et au serveur. */
export const BORNES_RAPPELS = {
  chantierSansDevisJours: { min: 1, max: 90 },
  devisSansReponseJours: { min: 1, max: 90 },
  chantierNonFactureJours: { min: 1, max: 90 },
  factureImpayeeJours: { min: 1, max: 90 },
} as const;

/** Les quatre rappels qui portent un délai, donc un interrupteur. */
export type CleDelaiRappel = keyof typeof BORNES_RAPPELS;

/**
 * Le délai qu'un rappel reprend quand on le rallume : celui qu'il porte s'il
 * est allumé, sinon le dernier qu'on lui a connu, sinon son délai d'origine.
 *
 * **L'écran le remettait à 7 jours, quel qu'il fût** — alors que son
 * commentaire promettait « le délai d'origine » : l'impayé réglé à 1 jour
 * revenait à 7, et le devis jamais parti, choisi à 4 par lui le 16 août, aussi.
 * Sa planche soignée du 26 octobre 2026 l'a montré, et il a dit oui :
 * *« rallumé, un rappel reprend le délai qu'il avait »*.
 *
 * **Éteindre écrit `null`, et rien d'autre** (aucune colonne « actif » à côté
 * du nombre, voir `ReglagesRappels`) : le dernier délai ne survit donc qu'à
 * l'écran, qui le garde dans `avant`. Après un rechargement, un rappel éteint
 * ne le connaît plus, et c'est `RAPPELS_PAR_DEFAUT` qui répond, jamais un
 * nombre écrit dans un écran.
 */
export function derniersDelais(
  reglages: ReglagesRappels,
  avant: Record<CleDelaiRappel, number> | null
): Record<CleDelaiRappel, number> {
  const connu = (cle: CleDelaiRappel): number =>
    // `RAPPELS_PAR_DEFAUT` est typé comme un réglage, donc nullable ; ses
    // quatre délais valent pourtant un nombre, écrit à côté de sa raison.
    reglages[cle] ?? avant?.[cle] ?? RAPPELS_PAR_DEFAUT[cle]!;
  return {
    chantierSansDevisJours: connu("chantierSansDevisJours"),
    devisSansReponseJours: connu("devisSansReponseJours"),
    chantierNonFactureJours: connu("chantierNonFactureJours"),
    factureImpayeeJours: connu("factureImpayeeJours"),
  };
}

function jours(valeur: unknown, bornes: { min: number; max: number }): number | null {
  if (valeur === null || valeur === undefined || valeur === "") return null;
  const n = typeof valeur === "number" ? valeur : Number(String(valeur).trim());
  if (!Number.isFinite(n)) return null;
  // **On borne au lieu de refuser.** Une saisie hors bornes vient d'un doigt qui
  // a glissé, pas d'une intention ; refuser laisserait le champ vide, donc le
  // rappel éteint — l'inverse de ce qu'il voulait.
  return Math.min(bornes.max, Math.max(bornes.min, Math.round(n)));
}

/** Ce que la base rend, mis en forme. `undefined` = jamais réglé → le défaut. */
export function lireRappels(brut: Partial<Record<keyof ReglagesRappels, number | null>> | null | undefined): ReglagesRappels {
  return {
    chantierSansDevisJours:
      brut?.chantierSansDevisJours === undefined
        ? RAPPELS_PAR_DEFAUT.chantierSansDevisJours
        : jours(brut.chantierSansDevisJours, BORNES_RAPPELS.chantierSansDevisJours),
    // **`undefined` et `null` ne veulent PAS dire la même chose.** Jamais réglé
    // → le défaut d'Atlas. Réglé puis éteint (`null` en base) → rien n'est
    // rappelé. Les confondre rallumerait un rappel qu'il a délibérément coupé.
    devisSansReponseJours:
      brut?.devisSansReponseJours === undefined
        ? RAPPELS_PAR_DEFAUT.devisSansReponseJours
        : jours(brut.devisSansReponseJours, BORNES_RAPPELS.devisSansReponseJours),
    chantierNonFactureJours:
      brut?.chantierNonFactureJours === undefined
        ? RAPPELS_PAR_DEFAUT.chantierNonFactureJours
        : jours(brut.chantierNonFactureJours, BORNES_RAPPELS.chantierNonFactureJours),
    factureImpayeeJours:
      brut?.factureImpayeeJours === undefined
        ? RAPPELS_PAR_DEFAUT.factureImpayeeJours
        : jours(brut.factureImpayeeJours, BORNES_RAPPELS.factureImpayeeJours),
    // **Le rythme n'est jamais nul**, contrairement aux délais : il ne sert pas
    // à éteindre. Une valeur inconnue retombe sur « chaque semaine » plutôt que
    // de rendre le rappel muet — un rythme absent ne doit pas se lire comme un
    // rappel coupé.
    factureImpayeeRythmeJours: rythmeConnu(brut?.factureImpayeeRythmeJours),
  };
}

/** Un rythme de la liste, ou celui par défaut. Jamais une valeur inventée. */
export function rythmeConnu(valeur: unknown): number {
  const n = typeof valeur === "number" ? valeur : Number(valeur);
  return RYTHMES_RAPPEL.some((r) => r.jours === n) ? n : RAPPELS_PAR_DEFAUT.factureImpayeeRythmeJours;
}

/** Ce qui part en base après une saisie — la même fonction que pour l'affichage. */
export function normaliserRappels(saisie: Partial<ReglagesRappels>): ReglagesRappels {
  return lireRappels({
    chantierSansDevisJours: saisie.chantierSansDevisJours ?? null,
    devisSansReponseJours: saisie.devisSansReponseJours ?? null,
    chantierNonFactureJours: saisie.chantierNonFactureJours ?? null,
    factureImpayeeJours: saisie.factureImpayeeJours ?? null,
    factureImpayeeRythmeJours: saisie.factureImpayeeRythmeJours,
  });
}

/**
 * L'échéance d'une facture : son délai de paiement compté depuis sa date.
 * `null` : aucun délai, l'échéance est la date même.
 *
 * Elle s'IMPRIME sur la facture (`poserLaFactureBrouillon`), et c'est cette
 * date imprimée que le rappel d'impayé relit depuis le 7 octobre 2026 : sa
 * règle « A plus B » du 16 août recalculait ici l'échéance depuis le délai des
 * Réglages, qui n'est pas celui de chaque facture.
 */
export function echeanceFacture(envoyeeLe: Date, delaiPaiementJours: number | null): Date {
  if (delaiPaiementJours === null) return envoyeeLe;
  return new Date(envoyeeLe.getTime() + delaiPaiementJours * 24 * 60 * 60 * 1000);
}

/**
 * Cette facture doit-elle être rappelée aujourd'hui ?
 *
 * **Le rythme n'avance QUE par un geste.** `repousseeLe` est la date du dernier
 * « Plus tard ». Tant qu'il n'a rien touché, la carte reste — une carte qui
 * s'endormirait toute seule pourrait passer un jour où il n'ouvre pas
 * l'application, et il ne saurait jamais qu'elle est passée (sa planche, écran
 * 5).
 */
export function rappelFactureDu(params: {
  maintenant: Date;
  echeance: Date;
  apresJours: number;
  rythmeJours: number;
  repousseeLe: Date | null;
}): boolean {
  const debut = params.echeance.getTime() + params.apresJours * 24 * 60 * 60 * 1000;
  if (params.maintenant.getTime() < debut) return false;
  if (params.repousseeLe === null) return true;
  const reveil = params.repousseeLe.getTime() + params.rythmeJours * 24 * 60 * 60 * 1000;
  return params.maintenant.getTime() >= reveil;
}

/** Les rappels, nommés une seule fois — écran, dépôt et base s'accordent. */
export type GenreRappel =
  | "chantier-sans-devis"
  | "devis-sans-reponse"
  | "chantier-non-facture"
  | "facture-impayee"
  | "retour-pas-recu";

/** De quoi parle chaque rappel : c'est ce qui dit à qui il revient. */
export function domaineDuRappel(genre: GenreRappel): DomaineDesRappels {
  switch (genre) {
    case "chantier-sans-devis":
    case "devis-sans-reponse":
      return "devis";
    case "chantier-non-facture":
    case "facture-impayee":
      return "facture";
    case "retour-pas-recu":
      return "retour";
  }
}

/**
 * Les réglages, vus par une personne : un rappel qui ne lui revient pas est
 * ÉTEINT pour elle (sa règle du 27 septembre 2026, `recoitLesRappels`).
 *
 * **Éteint, et non filtré après coup** : un rappel éteint ne coûte aucune
 * requête (`rappelsEnCours`), et il ne faut pas qu'une requête jouée puis jetée
 * passe un jour pour la preuve qu'il est envoyé. Un rôle inconnu n'en reçoit
 * aucun : une adhésion retirée entre deux requêtes ne lit plus rien.
 */
export function reglagesPourLeRole(reglages: ReglagesRappels, role: Role | null): ReglagesRappels {
  const recoit = (genre: GenreRappel) => role !== null && recoitLesRappels(role, domaineDuRappel(genre));
  return {
    ...reglages,
    chantierSansDevisJours: recoit("chantier-sans-devis") ? reglages.chantierSansDevisJours : null,
    devisSansReponseJours: recoit("devis-sans-reponse") ? reglages.devisSansReponseJours : null,
    chantierNonFactureJours: recoit("chantier-non-facture") ? reglages.chantierNonFactureJours : null,
    factureImpayeeJours: recoit("facture-impayee") ? reglages.factureImpayeeJours : null,
  };
}

/** Les trois qui s'acquittent par « J'ai vu ». L'impayé a son propre moteur. */
export const GENRES_ACQUITTABLES = [
  "chantier-sans-devis",
  "devis-sans-reponse",
  "chantier-non-facture",
] as const;

export type GenreAcquittable = (typeof GENRES_ACQUITTABLES)[number];

/**
 * Ceux qui se rangent d'un « J'ai vu » écrit dans `rappels_vus` : les trois
 * d'avant, plus « Retour pas reçu » (26 septembre 2026, migration 0104).
 *
 * **Le retour n'est pas dans `GENRES_ACQUITTABLES`**, et c'est voulu : ceux-là
 * se taisent le délai réglé dans « Notifications », puis reviennent. Le retour
 * n'a pas de délai réglé ; son « J'ai vu » fait taire les jours d'avant, et un
 * soir manqué plus tard revient (`retoursPasRecus`).
 */
export const GENRES_VUS = [...GENRES_ACQUITTABLES, "retour-pas-recu"] as const;

export type GenreVu = (typeof GENRES_VUS)[number];

export function estGenreVu(valeur: unknown): valeur is GenreVu {
  return GENRES_VUS.includes(valeur as GenreVu);
}

/**
 * Combien de temps un rappel se tait après un « J'ai vu ».
 *
 * **Le délai réglé pour ce rappel, et rien d'autre.** Un rappel qui paraît au
 * bout de sept jours se tait sept jours : le patron a déjà dit, dans
 * « Réglages › Notifications », à quel rythme il veut être repris — inventer ici
 * un second nombre serait un réglage caché qu'il ne pourrait pas changer.
 *
 * **Éteint (`null`) : la question ne se pose pas** — le rappel ne sort plus du
 * tout. On rend quand même un nombre, pour que l'appelant n'ait pas à traiter
 * un cas qui n'arrive jamais : un rappel éteint est filtré bien avant.
 */
export function silenceApresVuJours(genre: GenreAcquittable, reglages: ReglagesRappels): number {
  const champ = CHAMP_DU_GENRE[genre];
  return reglages[champ] ?? RAPPELS_PAR_DEFAUT[champ]!;
}

/** Les quatre rappels qu'on règle dans « Notifications » : le retour n'a pas de délai. */
export type GenreReglable = Exclude<GenreRappel, "retour-pas-recu">;

/** Quel réglage commande quel rappel — écrit une seule fois, et l'écran Notifications le lit ici. */
export const CHAMP_DU_GENRE: Record<GenreReglable, CleDelaiRappel> = {
  "chantier-sans-devis": "chantierSansDevisJours",
  "devis-sans-reponse": "devisSansReponseJours",
  "chantier-non-facture": "chantierNonFactureJours",
  "facture-impayee": "factureImpayeeJours",
};

/** Le délai réglé pour ce rappel ; `null`, il est éteint. */
export function delaiDuRappel(genre: GenreReglable, reglages: ReglagesRappels): number | null {
  return reglages[CHAMP_DU_GENRE[genre]];
}

/**
 * Ce rappel se tait-il encore ?
 *
 * **« Vu » fait taire, il n'efface pas** — sa demande du 30 août 2026 tenue
 * sans perdre ce que les rappels servent à éviter. Passé le silence, si la
 * situation n'a toujours pas bougé, le rappel revient : le devis dort encore,
 * le chantier n'est toujours pas facturé.
 *
 * **Jamais acquitté (`vuLe` nul) : il parle.** C'est le cas de tous les rappels
 * d'avant cette fonction, et l'absence d'acquittement ne doit jamais se lire
 * comme un acquittement.
 */
export function rappelEncoreTu(params: {
  maintenant: Date;
  vuLe: Date | null;
  silenceJours: number;
}): boolean {
  if (params.vuLe === null) return false;
  const reveil = params.vuLe.getTime() + params.silenceJours * 24 * 60 * 60 * 1000;
  return params.maintenant.getTime() < reveil;
}

/**
 * L'instant avant lequel un envoi compte comme « sans réponse ».
 *
 * Rendu comme une DATE plutôt qu'un nombre de jours : la requête compare des
 * instants, et calculer la soustraction dans le SQL disperserait la règle entre
 * deux endroits.
 */
export function seuilAncienneté(maintenant: Date, joursEcoules: number): Date {
  return new Date(maintenant.getTime() - joursEcoules * 24 * 60 * 60 * 1000);
}

/**
 * Le nombre de jours pleins écoulés — la SEULE source du compte.
 *
 * Sortie séparée parce que l'étiquette du rappel qu'il a retenu l'affiche nu
 * (« Devis en attente · 14 jours ») pendant que la phrase le met en mots. Deux
 * calculs du même délai finiraient par se contredire d'une ligne à l'autre :
 * l'étiquette dirait 14 et la phrase « depuis 13 jours ».
 */
export function joursEcoules(maintenant: Date, quand: Date): number {
  return Math.max(0, Math.floor((maintenant.getTime() - quand.getTime()) / (24 * 60 * 60 * 1000)));
}

/** « depuis 8 jours », « depuis hier » — jamais une date brute à décoder. */
export function depuisCombien(maintenant: Date, quand: Date): string {
  const j = joursEcoules(maintenant, quand);
  if (j <= 0) return "aujourd'hui";
  if (j === 1) return "depuis hier";
  return `depuis ${j} jours`;
}
