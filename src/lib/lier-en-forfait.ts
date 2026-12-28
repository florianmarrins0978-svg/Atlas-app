import { Decimal } from "decimal.js";
import { montantDeLaLigne } from "./montant-de-ligne";
import { mainDoeuvreDeLaLigne } from "./main-doeuvre-devis";
import { tauxTvaValide } from "./reduction-devis";
import { formeDuLibelle, formeSimple, rognerLaForme, texteDeLaForme, type MiseEnForme } from "./mise-en-forme";

/**
 * LIER DES LIGNES DU DEVIS EN UN FORFAIT — sa planche du 9 décembre 2026
 * (`appli/soignee/devis-lier-en-forfait.html`), et son « ta planche me va ».
 *
 * La dictée pose une ligne par tâche ; il touche celles qu'il veut vendre
 * ensemble, et elles deviennent UNE ligne : 1 forfait, au prix de leur somme,
 * chaque tâche sur sa ligne dans la description. « Délier » les rend.
 *
 * **Ce que la règle tient, et que rien d'autre ne tient à sa place :**
 *
 * | | |
 * |---|---|
 * | le total | la somme exacte des montants, en `Decimal` (`montantDeLaLigne`), donc ni le HT ni la TVA ne bougent d'un centime |
 * | « dont main d'œuvre » | la part du forfait est celle que ses lignes portaient (`mainDoeuvreDeLaLigne`) : le crédit d'impôt de son client n'y perd rien |
 * | une ligne à chiffrer | refusée : son prix n'existe pas, le forfait en inventerait un (`docs/AGENT.md` §3) |
 * | deux TVA | refusées : un forfait n'a qu'un taux, et fondre 10 % dans 20 % changerait ce que paie le client |
 * | la mise en forme | chaque tâche garde la sienne (son gras, sa couleur, sa liste) dans la description du forfait |
 *
 * Une seule fonction décide, et le serveur la rejoue sur les lignes qu'il lit
 * en base : l'écran n'envoie que des identifiants (`CLAUDE.md` §3).
 */

export type LigneALier = {
  id: string;
  libelle: string;
  quantite: string;
  prixUnitaire: string;
  aChiffrer?: boolean | null;
  tauxTva?: string | null;
  mainDoeuvre?: boolean | null;
  partMainDoeuvre?: string | null;
  miseEnForme?: unknown;
};

export type ForfaitNeuf = {
  libelle: string;
  quantite: "1";
  prixUnitaire: string;
  unite: "forfait";
  /** Le taux tel que la première ligne le portait : `null` suit toujours le devis. */
  tauxTva: string | null;
  partMainDoeuvre: string | null;
  /** `null` quand aucune tâche n'était mise en forme : le texte simple suffit. */
  miseEnForme: MiseEnForme | null;
};

export type ForfaitOuRefus = { ok: true; forfait: ForfaitNeuf } | { ok: false; raison: string };

const NOM_DE_LA_MAIN_DOEUVRE = "Main d’œuvre";

export function forfaitDesLignes(lignes: readonly LigneALier[], tauxDuDevis: string, sansTva = false): ForfaitOuRefus {
  if (lignes.length < 2) return { ok: false, raison: "Touchez au moins deux lignes à lier." };

  for (const l of lignes) {
    const montant = new Decimal(montantDeLaLigne(l.quantite, l.prixUnitaire));
    // La même lecture que l'écran et l'envoi (`ligneAttendSonPrix`) : le
    // drapeau tombe dès qu'un montant est posé.
    if (l.aChiffrer && !montant.greaterThan(0)) {
      return { ok: false, raison: `${nomDeLaTache(l) || "Une ligne"} attend son prix : chiffrez-la avant de la lier.` };
    }
  }

  // **Sans TVA (franchise, sous-traitance)**, les taux restés sur les lignes ne
  // comptent pas : l'écran les montre toutes ensemble, et le devis à zéro.
  if (!sansTva) {
    const taux = new Set(lignes.map((l) => tauxTvaValide(l.tauxTva ?? tauxDuDevis) ?? tauxTvaValide(tauxDuDevis)));
    if (taux.size > 1) {
      return { ok: false, raison: "Ces lignes ne sont pas à la même TVA : un forfait n'a qu'un taux." };
    }
  }

  const total = lignes.reduce((s, l) => s.plus(montantDeLaLigne(l.quantite, l.prixUnitaire)), new Decimal(0));
  const part = lignes.reduce(
    (s, l) =>
      s.plus(
        mainDoeuvreDeLaLigne({
          mainDoeuvre: l.mainDoeuvre,
          montant: montantDeLaLigne(l.quantite, l.prixUnitaire),
          partMainDoeuvre: l.partMainDoeuvre,
        })
      ),
    new Decimal(0)
  );
  const nommees = lignes.filter((l) => nomDeLaTache(l) !== "");
  const libelle = nommees.length > 0 ? nommees.map(nomDeLaTache).join("\n") : "Forfait";

  return {
    ok: true,
    forfait: {
      libelle,
      quantite: "1",
      prixUnitaire: total.toFixed(2),
      unite: "forfait",
      tauxTva: sansTva ? null : (lignes[0].tauxTva ?? null),
      partMainDoeuvre: part.greaterThan(0) ? part.toFixed(2) : null,
      // Sa capture du 15 décembre 2026 : « Cyprès : » en gras sur sa ligne,
      // en texte simple dans le forfait. La forme se recoud dans l'ordre des
      // tâches, et le texte gagne comme partout (`formeDuLibelle`).
      miseEnForme: formeDuLibelle(libelle, { blocs: nommees.flatMap((l) => formeDeLaTache(l).blocs) }),
    },
  };
}

/** La forme d'une tâche, rognée comme son texte ; sans forme qui lui corresponde, son texte simple. */
function formeDeLaTache(l: LigneALier): MiseEnForme {
  const dit = nomDeLaTache(l);
  const forme = formeDuLibelle(l.libelle, l.miseEnForme);
  const rognee = forme && rognerLaForme(forme);
  return rognee && texteDeLaForme(rognee) === dit ? rognee : formeSimple(dit);
}

/** Le texte d'une tâche dans le forfait : sa description, ou « Main d'œuvre » pour la ligne de son équipe laissée vide. */
function nomDeLaTache(l: LigneALier): string {
  const dit = l.libelle.trim();
  if (dit !== "") return dit;
  return l.mainDoeuvre ? NOM_DE_LA_MAIN_DOEUVRE : "";
}

/** Le nouvel ordre : le forfait à la place de la première ligne choisie, les autres retirées. */
export function ordreApresLeForfait(idsEnOrdre: readonly string[], liees: readonly string[], forfaitId: string): string[] {
  const choisies = new Set(liees);
  const premiere = idsEnOrdre.findIndex((id) => choisies.has(id));
  return idsEnOrdre.flatMap((id, i) => (i === premiere ? [forfaitId] : choisies.has(id) ? [] : [id]));
}

/** Le nouvel ordre après « Délier » : les lignes rendues à la place du forfait. */
export function ordreApresDelier(idsEnOrdre: readonly string[], forfaitId: string, rendues: readonly string[]): string[] {
  return idsEnOrdre.flatMap((id) => (id === forfaitId ? [...rendues] : [id]));
}

/**
 * UNE LIGNE GARDÉE DANS SON FORFAIT, pour que « Délier » la rende telle
 * qu'elle était (migration 0225, `lignes_prix.lignes_du_forfait`).
 *
 * **Tout ce qui la décrivait, pas seulement son prix** : ses parts de main
 * d'œuvre, ses prix repris, son prix d'achat, sa mise en forme, et les
 * prestations dictées qui lui étaient rattachées. Un forfait lié dans un
 * forfait se garde aussi, et se délie à son tour.
 */
export type LigneDuForfait = {
  libelle: string;
  miseEnForme: unknown;
  quantite: string;
  prixUnitaire: string;
  unite: string | null;
  aChiffrer: boolean;
  tauxTva: string | null;
  prixAncien: string | null;
  prixGrille: string | null;
  mainDoeuvre: boolean;
  partMainDoeuvre: string | null;
  joursMainDoeuvre: string | null;
  partAncienne: string | null;
  partGrille: string | null;
  hommesMainDoeuvre: number | null;
  achatRetenu: string | null;
  /** La référence de l'article (migration 0260). */
  reference: string | null;
  lignesDuForfait: LigneDuForfait[] | null;
  /** Les prestations dictées rattachées à la ligne, dans leur ordre. */
  prestations: string[];
};

/** Une ligne qui porte des lignes lisibles se délie : c'est ce qui montre « Délier » sous elle. */
export function seDelie(lignesDuForfait: unknown): boolean {
  return lireLesLignesDuForfait(lignesDuForfait) !== null;
}

/**
 * Relit ce que la base garde. **Un contenu qui ne se relit pas entier ne se
 * délie pas** : rendre des lignes à moitié lues poserait sur son devis des
 * prix que personne n'a écrits.
 */
export function lireLesLignesDuForfait(brut: unknown): LigneDuForfait[] | null {
  if (!Array.isArray(brut) || brut.length < 2) return null;
  const lues: LigneDuForfait[] = [];
  for (const x of brut) {
    const l = lireUneLigne(x);
    if (!l) return null;
    lues.push(l);
  }
  return lues;
}

function lireUneLigne(x: unknown): LigneDuForfait | null {
  if (typeof x !== "object" || x === null) return null;
  const o = x as Record<string, unknown>;
  const texte = (v: unknown) => typeof v === "string";
  const texteOuNul = (v: unknown) => v === null || typeof v === "string";
  if (!texte(o.libelle) || !texte(o.quantite) || !texte(o.prixUnitaire)) return null;
  for (const c of ["unite", "tauxTva", "prixAncien", "prixGrille", "partMainDoeuvre", "joursMainDoeuvre", "partAncienne", "partGrille", "achatRetenu"]) {
    if (!texteOuNul(o[c])) return null;
  }
  if (typeof o.aChiffrer !== "boolean" || typeof o.mainDoeuvre !== "boolean") return null;
  if (!(o.hommesMainDoeuvre === null || (typeof o.hommesMainDoeuvre === "number" && Number.isInteger(o.hommesMainDoeuvre)))) return null;
  if (!Array.isArray(o.prestations) || !o.prestations.every(texte)) return null;
  let dedans: LigneDuForfait[] | null = null;
  if (o.lignesDuForfait !== null) {
    dedans = lireLesLignesDuForfait(o.lignesDuForfait);
    if (!dedans) return null;
  }
  return {
    libelle: o.libelle as string,
    miseEnForme: o.miseEnForme ?? null,
    quantite: o.quantite as string,
    prixUnitaire: o.prixUnitaire as string,
    unite: o.unite as string | null,
    aChiffrer: o.aChiffrer,
    tauxTva: o.tauxTva as string | null,
    prixAncien: o.prixAncien as string | null,
    prixGrille: o.prixGrille as string | null,
    mainDoeuvre: o.mainDoeuvre,
    partMainDoeuvre: o.partMainDoeuvre as string | null,
    joursMainDoeuvre: o.joursMainDoeuvre as string | null,
    partAncienne: o.partAncienne as string | null,
    partGrille: o.partGrille as string | null,
    hommesMainDoeuvre: o.hommesMainDoeuvre as number | null,
    achatRetenu: o.achatRetenu as string | null,
    // Un forfait lié avant la référence (migration 0260) n'en a pas : sa ligne
    // se rend sans, elle ne se refuse pas.
    reference: typeof o.reference === "string" ? o.reference : null,
    lignesDuForfait: dedans,
    prestations: o.prestations as string[],
  };
}

/**
 * ═══════════════════════════════════════════════════════════════════════════
 * SUR LA FACTURE — sa planche du 11 décembre 2026
 * (`appli/soignee/facture-lier-en-forfait.html`), et son « oui ça me va ».
 *
 * **La même règle, pas une seconde** : `forfaitDesLignes` décide du total, du
 * libellé et du refus des deux TVA, sur la facture comme sur le devis. Seul ce
 * qu'une ligne de facture porte change, et c'est tout ce qui suit : une ligne
 * de facture n'a ni part de main d'œuvre, ni prix d'achat, ni prestation
 * dictée (« dont main d'œuvre » vit sur la facture elle-même, et un forfait ne
 * change pas le total, donc il ne le touche pas).
 */
export type LigneDeFactureDuForfait = {
  libelle: string;
  miseEnForme: unknown;
  quantite: string;
  prixUnitaire: string;
  unite: string | null;
  tauxTva: string | null;
  /** La référence de l'article (migration 0277) : déliée, la ligne la rend. */
  reference: string | null;
  lignesDuForfait: LigneDeFactureDuForfait[] | null;
};

/** Une ligne de facture qui porte des lignes lisibles se délie. */
export function seDelieSurLaFacture(lignesDuForfait: unknown): boolean {
  return lireLesLignesDeFactureDuForfait(lignesDuForfait) !== null;
}

/** Comme sur le devis : un contenu qui ne se relit pas entier ne se délie pas. */
export function lireLesLignesDeFactureDuForfait(brut: unknown): LigneDeFactureDuForfait[] | null {
  if (!Array.isArray(brut) || brut.length < 2) return null;
  const lues: LigneDeFactureDuForfait[] = [];
  for (const x of brut) {
    const l = lireUneLigneDeFacture(x);
    if (!l) return null;
    lues.push(l);
  }
  return lues;
}

function lireUneLigneDeFacture(x: unknown): LigneDeFactureDuForfait | null {
  if (typeof x !== "object" || x === null) return null;
  const o = x as Record<string, unknown>;
  const texteOuNul = (v: unknown) => v === null || typeof v === "string";
  if (typeof o.libelle !== "string" || typeof o.quantite !== "string" || typeof o.prixUnitaire !== "string") return null;
  if (!texteOuNul(o.unite) || !texteOuNul(o.tauxTva)) return null;
  let dedans: LigneDeFactureDuForfait[] | null = null;
  if (o.lignesDuForfait !== null && o.lignesDuForfait !== undefined) {
    dedans = lireLesLignesDeFactureDuForfait(o.lignesDuForfait);
    if (!dedans) return null;
  }
  return {
    libelle: o.libelle,
    miseEnForme: o.miseEnForme ?? null,
    quantite: o.quantite,
    prixUnitaire: o.prixUnitaire,
    unite: o.unite as string | null,
    tauxTva: o.tauxTva as string | null,
    // Un forfait lié avant la référence (migration 0277) n'en a pas : sa ligne
    // se rend sans, elle ne se refuse pas.
    reference: typeof o.reference === "string" ? o.reference : null,
    lignesDuForfait: dedans,
  };
}
