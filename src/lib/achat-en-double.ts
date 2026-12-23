import { nomDeFournisseur, type NatureAchat } from "./achat-tva";
import type { TenueDunAchat } from "./achats-par-la-piece";
import { jourIso } from "./jour";

/**
 * « EN DOUBLE ? » — deux achats en base pour un seul payé : sa TVA se
 * déduirait deux fois, et le dossier du comptable porterait deux dépenses.
 *
 * Deux portes y mènent. **La facture d'un fournisseur** (son choix B du
 * 22 décembre 2026, planche `appli/soignee/sans-banque-quatre-choix.html`) :
 * prise en photo le 3, déposée le 22 sur la fiche, elle fait naître un second
 * achat (`entrerLaFactureAuxAchats`). **Le même ticket photographié deux
 * fois** (sa remarque du même jour : *« il y a 2 fois le même ticket, que j'ai
 * scanné 2 fois, il s'en est pas aperçu »*) : jusque-là, rien ne le signalait.
 *
 * Cette règle est la seule : Ma TVA pose la question, le dossier tient l'achat
 * hors de ses fichiers tant qu'elle attend, et le serveur tranche avec elle.
 */
export type AchatComparable = {
  id: string;
  fournisseur: string;
  totalTtc: string | null;
  dateAchat: string;
  nature: NatureAchat | null;
  /** Né d'une facture déposée sur la fiche d'un fournisseur. */
  facture: boolean;
  saisiLe: Date;
};

/**
 * Deux achats qui disent le même achat : le même total TTC, au centime, et
 *
 * - une facture face à un ticket : le même fournisseur, à toute date, car la
 *   facture arrive souvent des semaines après le ticket ;
 * - deux tickets, ou deux factures : **le même jour** (deux pleins du même
 *   montant à une semaine d'écart sont deux achats), et le même fournisseur OU
 *   la même nature. Deux photos du même ticket se lisent parfois sous deux
 *   noms (« TOTAL », « TotalEnergies ») : exiger le nom laisserait passer
 *   justement celles-là. Une date que la photo n'a pas donnée se pose au jour
 *   de la saisie (`FeuilleAchat`) : le même fournisseur saisi deux fois le même
 *   jour, dont une fois à la date de ce jour, est aussi le même ticket.
 */
export function sontEnDouble(a: AchatComparable, b: AchatComparable): boolean {
  if (a.id === b.id || a.totalTtc === null || a.totalTtc !== b.totalTtc) return false;
  const memeFournisseur = nomDeFournisseur(a.fournisseur) === nomDeFournisseur(b.fournisseur);
  if (a.facture !== b.facture) return memeFournisseur;
  if (a.dateAchat === b.dateAchat) return memeFournisseur || (a.nature !== null && a.nature === b.nature);
  const saisi = jourIso(a.saisiLe);
  return memeFournisseur && saisi === jourIso(b.saisiLe) && (a.dateAchat === saisi || b.dateAchat === saisi);
}

/**
 * Des deux, l'achat sous lequel Ma TVA pose la question : la facture déposée,
 * sinon le dernier saisi, celui qui vient d'arriver. L'ordre ne change jamais
 * pour deux achats donnés : c'est sous lui que « Une autre » se range
 * (`achats_distincts.facture_id`, migration 0254).
 */
export function porteLaQuestion(a: AchatComparable, b: AchatComparable): boolean {
  if (a.facture !== b.facture) return a.facture;
  const ecart = a.saisiLe.getTime() - b.saisiLe.getTime();
  return ecart !== 0 ? ecart > 0 : a.id > b.id;
}

/** Ce qui tient chaque achat (`achatTenu`), du moins au plus fort. */
const FORCE = new Map<TenueDunAchat, number>([[null, 0], ["arrete", 1], ["ligne", 2]]);

/**
 * Lequel « La même » retire : le moins tenu des deux. Un achat qu'une ligne de
 * banque paie ne se retire jamais, l'argent est sorti ; deux lignes, ce sont
 * deux achats, et la question ne se pose pas. Un achat qu'un dossier arrêté a
 * écrit reste devant celui qu'aucun n'a écrit ; **les deux arrêtés, l'un se
 * retire quand même, et le dossier suivant l'annule** (migration 0258) : deux
 * copies d'un ticket restaient deux dépenses pour toujours (sa plainte du
 * 23 décembre 2026). À égalité, le ticket face à la facture, qui est la pièce
 * du fournisseur, et le dernier saisi de deux semblables.
 */
export function achatARetirer<A extends AchatComparable>(porteur: A, autre: A, tenus: ReadonlyMap<string, TenueDunAchat>): A | null {
  const force = (a: A) => FORCE.get(tenus.get(a.id) ?? null)!;
  if (force(porteur) !== force(autre)) return force(porteur) < force(autre) ? porteur : autre;
  if (tenus.get(porteur.id) === "ligne") return null;
  return porteur.facture !== autre.facture ? autre : porteur;
}

/** Une question ouverte : l'achat qui la porte, celui qui lui ressemble, et celui des deux que « La même » retirerait. */
export type AchatEnDouble<A extends AchatComparable = AchatComparable> = { porteur: A; autre: A; aRetirer: A };

/**
 * Les questions ouvertes, une seule à la fois par achat : la plus proche par
 * sa date, sauf celles qu'il a dites « Une autre ». Tranchée, la suivante
 * vient s'il y en a une.
 */
export function achatsEnDouble<A extends AchatComparable>(
  achats: readonly A[],
  distincts: readonly { factureId: string; autreId: string }[],
  tenus: ReadonlyMap<string, TenueDunAchat>
): AchatEnDouble<A>[] {
  const parTotal = new Map<string, A[]>();
  for (const a of achats) if (a.totalTtc !== null) parTotal.set(a.totalTtc, [...(parTotal.get(a.totalTtc) ?? []), a]);
  const dits = new Set(distincts.map((d) => `${d.factureId} ${d.autreId}`));
  const ecart = (a: A, b: A) => Math.abs(Date.parse(a.dateAchat) - Date.parse(b.dateAchat));
  return achats.flatMap((porteur) => {
    const semblables = porteur.totalTtc === null ? [] : parTotal.get(porteur.totalTtc)!;
    const ouvertes = semblables
      .filter((autre) => sontEnDouble(porteur, autre) && porteLaQuestion(porteur, autre) && !dits.has(`${porteur.id} ${autre.id}`))
      .flatMap((autre) => {
        const aRetirer = achatARetirer(porteur, autre, tenus);
        return aRetirer ? [{ porteur, autre, aRetirer }] : [];
      })
      .sort((x, y) => ecart(porteur, x.autre) - ecart(porteur, y.autre));
    return ouvertes.slice(0, 1);
  });
}

/**
 * « Payé par » se dit-il avant de répondre ? Sa demande du 22 décembre 2026 :
 * *« il faut d'abord sélectionner le mode de paiement avant de pouvoir la
 * valider ou non »*. Une facture dit le sien, c'est elle qui reste. De deux
 * tickets, il suffit que l'un le dise : c'est le même achat, celui qui reste
 * prend ce que l'autre disait (`trancherLeDouble`).
 */
export function paiementDAbord(d: Pick<AchatEnDouble, "porteur" | "autre">, aDire: ReadonlySet<string>): boolean {
  if (!aDire.has(d.porteur.id)) return false;
  return d.porteur.facture !== d.autre.facture || aDire.has(d.autre.id);
}

/** La question telle que l'écran la pose sous l'un des deux achats, dans Ma TVA comme au dossier (`EnDouble.tsx`). */
export type QuestionDeDouble = {
  porteurId: string;
  autreId: string;
  /** Celui des deux sous lequel elle ne se pose pas : « Le même montant que… ». */
  face: { dateAchat: string; facture: boolean };
  /** Une facture : « La même », « Une autre ». Deux tickets : « Le même », « Un autre ». */
  facture: boolean;
  paiementDAbord: boolean;
};

export function questionDeDouble(d: AchatEnDouble, sous: string, aDire: ReadonlySet<string>): QuestionDeDouble {
  const face = d.porteur.id === sous ? d.autre : d.porteur;
  return {
    porteurId: d.porteur.id,
    autreId: d.autre.id,
    face: { dateAchat: face.dateAchat, facture: face.facture },
    facture: d.porteur.facture || d.autre.facture,
    paiementDAbord: paiementDAbord(d, aDire),
  };
}
