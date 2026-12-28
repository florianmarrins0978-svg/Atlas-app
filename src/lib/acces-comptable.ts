import type { AnnulationDuDossier } from "./annulations-au-registre";
import { adresseEnvoyable, adresseNormalisee } from "@/lib/donner-un-acces";
import { nombreAccorde } from "@/lib/accord";
import { nombreEcrit } from "@/lib/chiffre-saisi";
import { fournisseurDeLaPiece, motDeLaPiece, nomChezLeComptable, rienAArreter, titreDeLaPiece, titreDeLEntree, venteDeLaLigne, type PieceDeLaLigne } from "@/lib/pour-mon-comptable";
import { estUneFactureDAcompte, registreEnSuite, ventesEnMots, type FactureDAcompteDuDossier, type RangDuRegistre } from "@/lib/dossier-du-comptable";
import type { AchatDAilleurs } from "@/lib/achats-par-la-piece";
import { enEuros } from "@/lib/euros";
import { exerciceDuJour, finDExerciceEnMots } from "@/lib/exercice";
import { duJourAuJourEnEntier, jourDeLettre, jourEtMois } from "@/lib/jour";
import { enCapitale, enMinuscule } from "@/lib/capitale";
import { objetDeLaFactureDAcompte } from "@/lib/facture-d-acompte";

/**
 * L'ACCÈS PERMANENT DU COMPTABLE — les règles, sans base ni écran.
 *
 * Sa demande du 14 décembre 2026, *« Tu peux coder la planche aussi »*
 * (`appli/soignee/comptable-acces.html`). Le patron invite son comptable par
 * son e-mail ; elle entre avec un code reçu par e-mail, à chaque connexion, et
 * trouve tous ses clients au même endroit. Elle lit et télécharge, rien ne se
 * modifie.
 *
 * Le code lui-même suit les règles de `code-verification.ts` (six chiffres, un
 * quart d'heure, cinq essais, trois envois) : elles ne sont pas redites ici.
 */

/**
 * Trois personnes au plus par entreprise : la comptable, l'expert-comptable, et
 * une de plus pour un changement de cabinet. Au-delà, chaque invitation est un
 * e-mail qui part vers une adresse qu'on ne connaît pas : une borne, pas un tarif.
 */
export const ACCES_COMPTABLES_MAX = 3;

/**
 * **Sa décision du 14 décembre 2026 : elle reste connectée « tout le temps,
 * sans limite ».** La session n'a pas d'échéance en base ; c'est le navigateur
 * qui en pose une, 400 jours au plus pour un cookie. Il se renouvelle à chaque
 * fichier qu'elle télécharge : tant qu'elle vient, elle ne retape rien.
 * Retirer l'accès coupe à l'instant, et c'est cela qui protège.
 */
export const DUREE_DU_COOKIE_COMPTABLE_S = 400 * 24 * 60 * 60;

export const NOM_COMPTABLE_MAX = 120;

/** Ce qui se télécharge d'un dossier arrêté, et rien d'autre. */
export const FORMES_DU_DOSSIER = ["pdf", "excel", "fec"] as const;
export type FormeDuDossier = (typeof FORMES_DU_DOSSIER)[number];

export function estFormeDuDossier(valeur: string): valeur is FormeDuDossier {
  return (FORMES_DU_DOSSIER as readonly string[]).includes(valeur);
}

/** L'adresse tapée à la connexion, telle qu'elle se cherche en base ; `null` si elle ne peut pas en être une. */
export function adresseDeConnexion(saisie: unknown): string | null {
  if (typeof saisie !== "string" || !adresseEnvoyable(saisie)) return null;
  return adresseNormalisee(saisie);
}

export type Invitation = { email: string; nom: string };

/**
 * L'invitation tapée par le patron, relue. `vivants` : les adresses qui ont
 * déjà un accès dans son entreprise (retirées exclues).
 */
export function lireLInvitation(
  brut: { email: unknown; nom: unknown },
  vivants: readonly string[]
): { ok: true; valeur: Invitation } | { ok: false; raison: string } {
  const email = adresseDeConnexion(brut.email);
  if (!email) return { ok: false, raison: "Cette adresse e-mail ne semble pas complète." };
  const nom = typeof brut.nom === "string" ? brut.nom.trim().replace(/\s+/g, " ") : "";
  if (!nom) return { ok: false, raison: "Son nom manque." };
  if (nom.length > NOM_COMPTABLE_MAX) return { ok: false, raison: "Ce nom est trop long." };
  if (vivants.includes(email)) return { ok: false, raison: "Cette personne est déjà invitée." };
  if (vivants.length >= ACCES_COMPTABLES_MAX) return { ok: false, raison: "Trois personnes ont déjà accès. Retirez-en une d’abord." };
  return { ok: true, valeur: { email, nom } };
}

export type PersonneInvitee = { nom: string; email: string; inviteLe: Date; premiereConnexion: Date | null };

/** La ligne sous le titre de l'écran « Votre comptable ». */
export function situationDesAcces(personnes: readonly Pick<PersonneInvitee, "premiereConnexion">[]): string {
  if (!personnes.length) return "Aucun accès pour l’instant.";
  const ouverts = personnes.filter((p) => p.premiereConnexion).length;
  if (!ouverts) return "En attente de sa première connexion.";
  return ouverts > 1 ? `${ouverts} personnes ont accès.` : "Une personne a accès.";
}

/** La ligne de la porte, sous « Votre comptable », sur l'écran Pour mon comptable. */
export function porteDuComptable(personnes: readonly Pick<PersonneInvitee, "nom" | "premiereConnexion">[]): string {
  if (!personnes.length) return "Aucun accès";
  const ouverts = personnes.filter((p) => p.premiereConnexion);
  if (!ouverts.length) return "Invitation envoyée";
  return ouverts.length > 1 ? `${ouverts.length} personnes ont accès` : `${ouverts[0].nom} a accès`;
}

/** L'étiquette d'une personne : verte une fois entrée, ambre tant qu'elle ne l'est pas. */
export function etatDeLaPersonne(p: Pick<PersonneInvitee, "inviteLe" | "premiereConnexion">, jour: (d: Date) => string): { ton: "vert" | "ambre"; texte: string; ouvert: boolean } {
  return p.premiereConnexion
    ? { ton: "vert", texte: `Accès ouvert le ${jourEtMois(jour(p.premiereConnexion))}`, ouvert: true }
    : { ton: "ambre", texte: `Invitation envoyée le ${jourEtMois(jour(p.inviteLe))}`, ouvert: false };
}

/**
 * L'e-mail d'invitation. **Aucun lien qui ouvre quoi que ce soit** : il mène à
 * la page de connexion, où il faut encore le code. Un e-mail transféré ou lu
 * par-dessus l'épaule ne donne donc rien.
 *
 * Une espace insécable avant « : » et « ? » : sa capture du 14 décembre
 * montrait « : rien » seul en début de ligne. Et rien à taper : le lien porte
 * déjà son adresse jusque dans la case de la page.
 */
export function courrielDInvitation(d: { entreprise: string; adresse: string }): { objet: string; texte: string } {
  return {
    objet: `${d.entreprise} vous donne accès à ses dossiers sur Cause`,
    texte:
      `${d.entreprise} vous invite à lire ses dossiers comptables sur Cause\u00a0: ses dossiers arrêtés, en PDF, Excel et FEC.\n\n` +
      `Pour entrer\u00a0: ${d.adresse}\n` +
      `Appuyez sur «\u00a0Recevoir un code\u00a0», il arrive par e-mail. Aucun mot de passe.\n\n` +
      `Vous ne connaissez pas ${d.entreprise}\u00a0? Ignorez ce message\u00a0: rien ne s'ouvre sans le code.`,
  };
}

export function courrielDuCodeComptable(code: string): { objet: string; texte: string } {
  return {
    objet: `Votre code Cause\u00a0: ${code}`,
    texte: `Votre code\u00a0: ${code}\n\nIl vaut un quart d'heure. Si vous n'avez pas demandé à entrer sur Cause, ignorez ce message.`,
  };
}

/** « Du 1ᵉʳ novembre 2026 au 30 novembre 2026 » : le nom d'un dossier, en titre et dans le nom de ses fichiers. */
export function periodeDuDossier(d: { du: string; au: string }): string {
  return enCapitale(duJourAuJourEnEntier(d.du, d.au));
}

/** La ligne sous le nom d'un client, dans la liste du comptable. */
export function situationDuClient(c: { dossiers: number; dernierAu: string | null }): string {
  if (!c.dossiers || !c.dernierAu) return "Aucun dossier arrêté pour l’instant.";
  const combien = c.dossiers > 1 ? `${c.dossiers} dossiers` : "Un dossier";
  return `${combien}, le dernier jusqu’au ${jourDeLettre(c.dernierAu)}.`;
}

/** À partir de combien de clients la recherche paraît : en dessous, elle n'aide pas à trouver. */
export const CLIENTS_AVANT_RECHERCHE = 6;

function pourChercher(texte: string): string {
  return texte.normalize("NFD").replace(/[̀-ͯ]/g, "").toLocaleLowerCase("fr-FR").trim();
}

/** Les clients dont le nom contient la saisie, accents et capitales ignorés. */
export function clientsTrouves<T extends { entreprise: string }>(clients: readonly T[], saisie: string): T[] {
  const q = pourChercher(saisie);
  return q ? clients.filter((c) => pourChercher(c.entreprise).includes(q)) : [...clients];
}

// ─── Le dossier en cours, chez le comptable ──────────────────────────────────
//
// Sa demande du 15 décembre 2026 : *« ce qui serait bien, c'est qu'il puisse
// avoir accès en temps réel au dossier comptable et voir l'évolution, pas
// seulement au dossier arrêté »*. Sa planche du 8 décembre le dessinait déjà
// (« Les mois en cours », `appli/soignee/comptable-acces.html`) : elle le
// regarde au fil des jours, marqué « peut encore changer », rangé en Ventes,
// Achats et frais, Banque ; il ne se télécharge qu'une fois arrêté, sans quoi
// une copie prise avant deviendrait fausse chez elle sans qu'elle le sache.

/**
 * Le dossier en cours se nomme ainsi dans les adresses de la comptable, là où
 * un dossier arrêté porte son identifiant : la pièce d'un rang s'ouvre par le
 * même chemin dans les deux cas.
 */
export const DOSSIER_EN_COURS = "en-cours";

/** Le dossier en cours se range dans l'exercice où il commence. */
export function enCoursDansLExercice(enCours: { du: string } | null, exercice: number | null, moisFin: number): boolean {
  return enCours !== null && exercice !== null && exerciceDuJour(enCours.du, moisFin) === exercice;
}

/** Les trois rangées du dossier en cours, dans l'ordre de sa planche. */
export const RANGEES_EN_COURS = [
  { cle: "ventes", nom: "Ventes", icone: "facture" },
  { cle: "achats", nom: "Achats et frais", icone: "carte" },
  { cle: "banque", nom: "Banque", icone: "banque" },
] as const;
export type RangeeEnCours = (typeof RANGEES_EN_COURS)[number]["cle"];

export function estUneRangee(valeur: unknown): valeur is RangeeEnCours {
  return RANGEES_EN_COURS.some((r) => r.cle === valeur);
}

/**
 * Une entrée du dossier telle que le dossier en cours la lit : une ligne de
 * banque, ou un ticket qu'il écrit seul (`origine`, sa règle du 20 décembre
 * 2026). Le serveur dit si elle attend sa pièce (`ligneAJustifier`), si elle a
 * un fichier à montrer (`pieceDeLaLigne`), et si elle ne fait que payer un
 * achat qu'un autre dossier a écrit (`achatDAilleurs`).
 */
export type LigneEnCours = PieceDeLaLigne & {
  id: string;
  jour: string;
  montant: string;
  libelle: string;
  contrepartie: string | null;
  aJustifier: boolean;
  piece: boolean;
  origine: "banque" | "ticket";
  achatDAilleurs: AchatDAilleurs;
};

/**
 * Un rang d'une rangée : son nom, sa date et ce qui la porte, son montant, et
 * ce qu'il ouvre (`null` : rien à montrer). Une vente s'ouvre par son numéro,
 * une ligne par elle-même.
 */
export type RangDuCabinet = { cle: string; jour: string; nom: string; situation: string; montant: string; sansPiece: boolean; ouvre: string | null };

const leJour = (jour: string) => `Le ${jourEtMois(jour)}`;
const signe = (l: Pick<LigneEnCours, "sens" | "montant">) => `${l.sens === "entree" ? "+" : "\u2212"}${enEuros(l.montant)}`;

/**
 * Les trois rangées. **Les ventes sont celles du registre du dossier**
 * (`registreDesVentes`) : celles de sa période, puis les factures d'avant
 * qu'un client a payées pendant lui, qui disent quand. **Les achats sont ses
 * pièces**, entrées seules ou avec leur ligne, et la facture d'un dossier
 * d'avant qu'il a dite payée dans celui-ci, avec sa pièce ; **la banque, ses seules lignes de banque**. Et **la pièce d'une
 * ligne porte le mot du lien privé** (`motDeLaPiece`) : ce qu'elle lit en cours
 * est ce qu'elle recevra à l'arrêt, sous les mêmes noms.
 *
 * **Un règlement annulé se lit sous les ventes** (son choix du 22 décembre
 * 2026, `appli/soignee/annulations-chez-la-comptable.html`), comme sur le PDF :
 * c'est la facture qui change, et c'est elle qu'il ouvre.
 */
export function rangsDuDossierEnCours(a: {
  lignes: readonly LigneEnCours[];
  ventes: readonly RangDuRegistre[];
  facturesDAcompte: readonly FactureDAcompteDuDossier[];
  ventesDAvant: readonly RangDuRegistre[];
  annulations: readonly AnnulationDuDossier[];
}): Record<RangeeEnCours, RangDuCabinet[]> {
  const enRang = (r: RangDuRegistre, situation: string): RangDuCabinet => ({
    cle: `${r.genre}-${r.numero}`,
    jour: r.date,
    nom: `${r.genre === "avoir" ? "Avoir" : "Facture"} n\u00b0\u00a0${r.numero}`,
    situation,
    montant: `${r.ttc < 0 ? "\u2212" : ""}${enEuros(Math.abs(r.ttc) / 100)}`,
    sansPiece: false,
    ouvre: `${r.genre}-${r.numero}`,
  });
  // Une facture d'acompte, à son rang parmi les factures (son choix A du
  // 23 décembre 2026, comme le registre du PDF), s'ouvre comme elles.
  const enRangDAcompte = (f: FactureDAcompteDuDossier): RangDuCabinet => ({
    cle: `acompte-${f.numero}`,
    jour: f.date,
    nom: `Facture d'acompte n\u00b0\u00a0${f.numero}`,
    situation: `${leJour(f.date)}, ${f.client}. ${enCapitale(objetDeLaFactureDAcompte(f))}.`,
    montant: enEuros(f.ttc / 100),
    sansPiece: false,
    ouvre: `acompte-${f.numero}`,
  });
  const ventes = [
    ...registreEnSuite(a.ventes, a.facturesDAcompte).map((r) => (estUneFactureDAcompte(r) ? enRangDAcompte(r) : enRang(r, `${leJour(r.date)}, ${r.client}.`))),
    ...a.ventesDAvant.map((r) => enRang(r, `${leJour(r.date)}, ${r.client}${r.payeeLe ? `, payée${r.enPartie ? " en partie" : ""} le ${jourEtMois(r.payeeLe)}` : ""}.`)),
    ...a.annulations.map((n): RangDuCabinet => ({
      cle: `annulation-${n.cle}`,
      jour: n.jour,
      nom: `${n.nom} annulé`,
      situation: `${leJour(n.jour)}, ${n.client}. ${enCapitale(n.origine)}${n.reste === null ? "" : `, reste dû ${enEuros(n.reste / 100)}`}.`,
      montant: `\u2212${enEuros(n.montant / 100)}`,
      sansPiece: false,
      // Un acompte annulé sous son devis n'a aucune facture à ouvrir.
      ouvre: n.reste === null ? null : `facture-${n.facture}`,
    })),
  ];
  const achats = a.lignes
    // Une facture d'avant, payée d'ici : sa ligne de banque le dit dans sa
    // rangée ; dite payée sans elle, il n'y a que la sienne pour le dire.
    .filter((l) => l.sens === "sortie" && (l.achatDAilleurs === null || l.origine === "ticket"))
    .filter((l) => (l.justification === "ticket" && l.ticket) || (l.justification === "facture" && l.factureRecue) || (l.justification === "facture_hors_atlas" && l.pieceJointe))
    .map((l) => {
      // Un ticket entré seul dit comment il a été payé (son choix B du
      // 22 décembre 2026) ; payé par une ligne, c'est la rangée de la banque
      // qui le dit. S'il attend encore une réponse du patron, l'arrêt ne le
      // prendrait pas : elle le lit.
      const seul = l.origine === "ticket";
      return { cle: l.id, jour: l.jour, nom: seul ? nomChezLeComptable(l) : titreDeLaPiece(l), situation: `${leJour(l.jour)}${seul && l.aJustifier ? ", pas encore au dossier" : ""}.`, montant: signe(l), sansPiece: false, ouvre: l.piece ? l.id : null };
    });
  const banque = a.lignes.filter((l) => l.origine === "banque").map((l) => {
    const fournisseur = fournisseurDeLaPiece(l);
    return {
      cle: l.id,
      jour: l.jour,
      nom: titreDeLEntree(l) || "Ligne sans libellé",
      situation: l.aJustifier ? `${leJour(l.jour)}, sans pièce.` : `${leJour(l.jour)}, ${enMinuscule(motDeLaPiece(l))}${fournisseur ? ` ${fournisseur}` : ""}.`,
      montant: signe(l),
      sansPiece: l.aJustifier,
      // Le virement d'un client montre la facture, ou la facture d'acompte, qu'il paie, même émise avant le dossier.
      ouvre: l.piece ? l.id : venteDeLaLigne(l),
    };
  });
  return { ventes, achats, banque };
}

/**
 * Ce que sa recherche parcourt d'un dossier : ses ventes, sa banque, et les
 * achats qui n'y sont pas, un ticket entré sans ligne de banque (sa règle du
 * 20 décembre 2026). Un achat payé par sa ligne sort par elle : chaque entrée
 * ne sort qu'une fois.
 */
export function rangsCherches(rangs: Record<RangeeEnCours, RangDuCabinet[]>): RangDuCabinet[] {
  const deLaBanque = new Set(rangs.banque.map((r) => r.cle));
  return [...rangs.ventes, ...rangs.banque, ...rangs.achats.filter((r) => !deLaBanque.has(r.cle))];
}

/** Où est la pièce d'un rang : la ligne du relevé, ou la vente par son numéro. */
export type PieceDUnRang = { ligne: string } | { genre: GenreDeVente; numero: string };

/** Ce qu'une vente du dossier est : une facture, un avoir, ou une facture d'acompte (`acompte`). */
export type GenreDeVente = "facture" | "avoir" | "acompte";

/**
 * La pièce qu'un rang demandé ouvre, **s'il est dans la liste qu'elle voit**
 * (`rangsDuDossierEnCours`) : la page et la route lisent la même règle, et
 * rien d'autre ne s'ouvre, ni une ligne sans pièce, ni une facture hors du
 * dossier. Un identifiant de ligne ne commence jamais par « facture- », « avoir- » ni « acompte- ».
 */
export function pieceDuRang(rangs: Record<RangeeEnCours, readonly RangDuCabinet[]>, demande: string): PieceDUnRang | null {
  if (!demande || !Object.values(rangs).some((liste) => liste.some((r) => r.ouvre === demande))) return null;
  return venteDemandee(demande) ?? { ligne: demande };
}

/** La vente qu'une demande nomme (`facture-2026-0012`, `avoir-…`, `acompte-…`), ou rien : une ligne de banque. */
export function venteDemandee(demande: string): { genre: GenreDeVente; numero: string } | null {
  const vente = /^(facture|avoir|acompte)-(.+)$/.exec(demande);
  return vente ? { genre: vente[1] as GenreDeVente, numero: vente[2]! } : null;
}

// ─── Chercher une pièce sur l'exercice ───────────────────────────────────────
//
// Sa planche du 8 décembre (`appli/soignee/comptable-acces.html`) : « une
// recherche sur tout l'exercice : un numéro de facture, un nom, un montant
// (« 1250 » trouve 1 250,00 €). C'est par le montant qu'un comptable cherche
// une pièce. » Elle cherche dans les ventes et la banque de chaque dossier
// (`rangsDuDossierEnCours`) : un achat est une ligne de la banque, il ne
// sortirait pas deux fois.

/** Ce qu'une recherche montre d'un coup ; le titre dit quand il y en a plus. */
export const PIECES_TROUVEES_MAX = 30;

/** Le numéro d'une vente, lu dans sa clé (`facture-2026-0012`) ; une ligne de banque n'en a pas. */
const numeroDuRang = (cle: string) => venteDemandee(cle)?.numero ?? null;

/** Le numéro par lequel on cherche un rang : celui de sa vente, ou de la facture dont il annule un règlement. */
const numeroCherche = (r: Pick<RangDuCabinet, "cle" | "ouvre">) => numeroDuRang(r.cle.startsWith("annulation-") && r.ouvre ? r.ouvre : r.cle);

/**
 * Les pièces que la saisie désigne, les plus récentes d'abord. **Une saisie en
 * chiffres est un montant** : sa partie entière doit être celle de la pièce,
 * et ses centimes commencer comme les siens. « 1250 » trouve 1 250,00 € et
 * 1 250,40 €, jamais 12 500 € ni 125 € : la planche cherchait par le début du
 * nombre, et 12 500 € serait sorti avec. Le signe ne compte pas : elle tape le
 * montant du relevé, une dépense comme une rentrée. Les mêmes chiffres
 * cherchent aussi dans le numéro d'une vente (« 0012 »). **Sinon, c'est un
 * nom** : la ligne et sa pièce, accents et capitales ignorés.
 */
export function piecesTrouvees<T extends Pick<RangDuCabinet, "cle" | "jour" | "nom" | "situation" | "montant" | "ouvre">>(pieces: readonly T[], saisie: string): T[] {
  const q = pourChercher(saisie);
  if (!q) return [];
  // Sans son signe : elle cherche une dépense comme une rentrée.
  const ecrit = nombreEcrit(saisie.trim().replace(/^[-+\u2212]\s*/, ""));
  const montant = ecrit === null ? null : /^(\d+)(?:\.(\d*))?$/.exec(ecrit);
  const trouvees = pieces.filter((p) => {
    if (!montant) return pourChercher(`${p.nom} ${p.situation} ${numeroCherche(p) ?? ""}`).includes(q);
    const [entiers, centimes = ""] = p.montant.replace(/[^\d,]/g, "").split(",");
    if (entiers === montant[1] && centimes.startsWith(montant[2] ?? "")) return true;
    const numero = numeroCherche(p);
    return montant[2] === undefined && numero !== null && numero.replace(/\D/g, "").includes(montant[1]);
  });
  return trouvees.sort((a, b) => (a.jour < b.jour ? 1 : a.jour > b.jour ? -1 : 0));
}

/** Le titre au-dessus des pièces trouvées. */
export function piecesTrouveesEnMots(n: number): string {
  if (!n) return "Rien sur cet exercice";
  const compte = nombreAccorde(n, "pièce trouvée", "pièces trouvées");
  return n > PIECES_TROUVEES_MAX ? `${compte}, les ${PIECES_TROUVEES_MAX} plus récentes` : compte;
}

/** La ligne sous le nom d'une rangée : « 3 factures, 1 avoir. », « 12 lignes, 2 sans pièce. » */
export function situationDeLaRangee(cle: RangeeEnCours, rangs: readonly RangDuCabinet[]): string {
  if (cle === "ventes") {
    const avoirs = rangs.filter((r) => r.cle.startsWith("avoir-")).length;
    const annulations = rangs.filter((r) => r.cle.startsWith("annulation-")).length;
    const acomptes = rangs.filter((r) => r.cle.startsWith("acompte-")).length;
    const factures = rangs.length - avoirs - annulations - acomptes;
    if (!rangs.length) return "Aucune facture pour l\u2019instant.";
    return `${ventesEnMots({ factures, acomptes, avoirs, annulations })}.`;
  }
  if (cle === "achats") return rangs.length ? `${nombreAccorde(rangs.length, "pièce", "pièces")}.` : "Aucune pièce pour l\u2019instant.";
  if (!rangs.length) return "Aucune ligne pour l\u2019instant.";
  const sans = rangs.filter((r) => r.sansPiece).length;
  if (rangs.length === 1) return sans ? "1 ligne, sans pièce." : "1 ligne, justifiée.";
  return `${rangs.length} lignes, ${sans ? `${sans} sans pièce` : "toutes justifiées"}.`;
}

/**
 * La ligne « En cours » chez son client : depuis quand. Un dossier arrêté le
 * jour même laisse un dossier en cours qui commence demain ; il peut pourtant
 * porter déjà ce qui a été saisi le soir même (`dansLeDossier`), donc il ne se
 * dit pas vide : il dit quand il commence, comme chez le patron.
 */
export function situationDuDossierEnCours(p: { du: string; au: string }): string {
  return rienAArreter({ du: p.du, aujourdhui: p.au }) ? `Prochain dossier à partir du ${jourDeLettre(p.du)}.` : `Depuis le ${jourDeLettre(p.du)}.`;
}

// ─── Le rangement par exercice (planche du 8 décembre 2026) ─────────────────
//
// Sa planche `appli/soignee/comptable-acces.html` : chez le comptable, le
// client, l'exercice, puis ses dossiers, « rangé comme dans son logiciel ».
// Un dossier ne passe plus la fin d'un exercice (`refusDExercice`, le
// 15 décembre 2026) ; un dossier arrêté avant, à cheval, se range dans les
// deux exercices qu'il touche, plutôt que de manquer à l'un.

/**
 * Où s'ouvre un dossier arrêté chez elle : sa carte, dans SON exercice. Sans
 * l'exercice, la page montre celui du jour, où la carte d'un dossier passé
 * n'est pas.
 */
export function adresseDuDossierArrete(acces: string, d: { id: string; au: string }, moisFin: number): string {
  return `/comptable/clients/${acces}?exercice=${exerciceDuJour(d.au, moisFin)}#dossier-${d.id}`;
}

/** Le nom d'un exercice : « 2026 » s'il suit l'année civile, « 2025-2026 » sinon. */
export function nomDeLExercice(exercice: number, moisFin: number): string {
  return moisFin === 12 ? String(exercice) : `${exercice - 1}-${exercice}`;
}

/** La ligne sous le nom du client : « SARL, exercice clos le 31 mars. » */
export function situationDeLExercice(c: { forme: string | null; moisFin: number }): string {
  const forme = c.forme?.trim();
  const clos = `xercice clos le ${finDExerciceEnMots(c.moisFin)}.`;
  return forme ? `${forme}, e${clos}` : `E${clos}`;
}

const exercicesDuDossier = (d: { du: string; au: string }, moisFin: number): number[] => {
  const premier = exerciceDuJour(d.du, moisFin);
  return Array.from({ length: exerciceDuJour(d.au, moisFin) - premier + 1 }, (_, i) => premier + i);
};

/** Les exercices d'un client, le plus récent d'abord : ceux de ses dossiers, et celui où commence son dossier en cours. */
export function exercicesDuClient(c: { dossiers: readonly { du: string; au: string }[]; enCours: { du: string; au: string } | null; moisFin: number }): number[] {
  const tous = new Set(c.dossiers.flatMap((d) => exercicesDuDossier(d, c.moisFin)));
  if (c.enCours) tous.add(exerciceDuJour(c.enCours.du, c.moisFin));
  return [...tous].sort((a, b) => b - a);
}

/** Les dossiers qu'un exercice range, dans l'ordre reçu. */
export function dossiersDeLExercice<D extends { du: string; au: string }>(dossiers: readonly D[], exercice: number, moisFin: number): D[] {
  return dossiers.filter((d) => exercicesDuDossier(d, moisFin).includes(exercice));
}

/** L'exercice que l'adresse demande, s'il est l'un des siens ; sinon le plus récent. */
export function exerciceChoisi(demande: string | undefined, exercices: readonly number[]): number | null {
  const lu = demande && /^\d{4}$/.test(demande) ? Number(demande) : null;
  return lu !== null && exercices.includes(lu) ? lu : (exercices[0] ?? null);
}

