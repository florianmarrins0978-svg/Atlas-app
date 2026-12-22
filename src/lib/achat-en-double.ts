import { nomDeFournisseur } from "./achat-tva";

/**
 * « EN DOUBLE ? » DANS MA TVA — son choix B du 22 décembre 2026 (planche
 * `appli/soignee/sans-banque-quatre-choix.html`, « En double ») : pris en photo
 * le 3, la même facture déposée le 22 sur la fiche du fournisseur y fait naître
 * un second achat (`entrerLaFactureAuxAchats`), et Ma TVA comptait deux fois sa
 * TVA. La question se pose sur l'achat né de la facture, celui qui arrive par
 * la fiche, quel que soit l'ordre des deux gestes : c'est lui que « La même »
 * garde d'abord, et sa demande (« il faut d'abord sélectionner le mode de
 * paiement avant de pouvoir la valider ou non ») porte donc sur lui.
 *
 * Seul un achat né d'une facture déposée se compare : deux pleins du même
 * montant chez la même station sont deux achats, et rien ne les signale.
 */
export type AchatComparable = { id: string; fournisseur: string; totalTtc: string | null; dateAchat: string };

/** Deux achats qui disent le même achat : le même fournisseur, le même total TTC, au centime. */
export function sontEnDouble(a: AchatComparable, b: AchatComparable): boolean {
  return a.id !== b.id && a.totalTtc !== null && a.totalTtc === b.totalTtc && nomDeFournisseur(a.fournisseur) === nomDeFournisseur(b.fournisseur);
}

/**
 * Pour chaque achat né d'une facture déposée, l'achat qui lui ressemble, le
 * plus proche par sa date, sauf ceux qu'il a dits « Une autre ». Une seule
 * question à la fois : tranchée, la suivante vient s'il y en a une. Deux achats
 * déjà TENUS (`achatARetirer`) ne se demandent pas : aucune réponse n'y
 * changerait rien, et la question resterait pour toujours.
 */
export function achatsEnDouble(
  factures: readonly AchatComparable[],
  autres: readonly AchatComparable[],
  distincts: readonly { factureId: string; autreId: string }[],
  tenus: ReadonlySet<string>
): Map<string, AchatComparable> {
  const ecart = (a: AchatComparable, b: AchatComparable) => Math.abs(Date.parse(a.dateAchat) - Date.parse(b.dateAchat));
  const doubles = new Map<string, AchatComparable>();
  for (const f of factures) {
    const proches = autres
      .filter((a) => sontEnDouble(f, a) && !distincts.some((d) => d.factureId === f.id && d.autreId === a.id))
      .filter((a) => achatARetirer({ tenu: tenus.has(f.id) }, { tenu: tenus.has(a.id) }) !== null)
      .sort((a, b) => ecart(f, a) - ecart(f, b));
    if (proches[0]) doubles.set(f.id, proches[0]);
  }
  return doubles;
}

/**
 * Lequel « La même » retire. L'achat écrit ou photographié, car la facture est
 * la pièce du fournisseur ; sauf s'il est déjà TENU ailleurs (un dossier
 * arrêté l'a écrit, ou une ligne de banque le paie) : alors la facture, dont
 * la TVA n'a encore compté nulle part. Les deux tenus, aucun ne se retire :
 * c'est à son comptable de corriger.
 */
export function achatARetirer(facture: { tenu: boolean }, autre: { tenu: boolean }): "autre" | "facture" | null {
  if (!autre.tenu) return "autre";
  if (!facture.tenu) return "facture";
  return null;
}
