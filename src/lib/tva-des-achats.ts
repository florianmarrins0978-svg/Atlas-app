import type { NatureAchat } from "./achat-tva";
import { enCentimes } from "./dossier-du-comptable";
import { jourEtMois } from "./jour";
import { jourDeSaTva, type Arret } from "./pour-mon-comptable";
import { cleDeLEntree, type EtatEcrit, type Rectification, type SaisiDeLEntree } from "./rectifications";

/**
 * CE QU'UN ACHAT COMPTE DANS MA TVA, MOIS PAR MOIS : au mois du dossier qui
 * l'écrit, pour que la déclaration et le FEC disent la même chose.
 *
 * Un achat d'un dossier arrêté se corrige depuis le 23 décembre 2026 (migration
 * 0258), et Ma TVA relisait la valeur du jour : la TVA d'un mois déjà déclaré
 * changeait, et la différence ne se déclarait nulle part. **L'arrêté garde ce
 * qu'il a écrit ; la différence se compte au jour du geste**, comme au dossier
 * suivant (`rectificationsDuDossier`). Tant que ses fichiers ne sont pas
 * sortis, la correction est dans l'arrêté, et dans son mois. Un ticket ajouté
 * après l'arrêt de son mois entre au dossier de ce jour-là, et sa TVA aussi.
 *
 * Tous les montants sont en centimes.
 */

type ChiffresDeLaTva = NonNullable<SaisiDeLEntree["ticket"]>;

/** Un achat tel que la base le garde. */
export type AchatEnBase = ChiffresDeLaTva & { id: string; dateAchat: string; nature: NatureAchat | null; autoliquidation: boolean; entreLe: Date; deletedAt: Date | null };

/** Ce qu'une pièce met dans la TVA sous un taux. */
type PartDeTva = { taux: string | null; montant: number | null; deductible: number; autoliquidee: number };

/**
 * Un achat compté dans la période, avec les chiffres qu'elle a comptés.
 * `ensuite` : le jour où il a changé, dans une autre période, qui porte la
 * différence.
 */
export type AchatCompte<A> = A & { ensuite: { jour: string; retire: boolean } | null };

/** Ce qu'une correction de la période change à un achat compté dans une autre. */
export type CorrectionDeTva = { achatId: string; fournisseur: string; dateAchat: string; jour: string; retire: boolean; parts: PartDeTva[] };

export type TvaDesAchats<A> = {
  achats: AchatCompte<A>[];
  corrections: CorrectionDeTva[];
  deductible: number;
  autoliquide: { tva: number; base: number; parTaux: { taux: number; tva: number }[] };
};

/** Ce que l'achat compte à partir de ce jour-là ; `null` : plus rien. `date` : celle de sa pièce. */
type Etape = { jour: string; date: string; chiffres: ChiffresDeLaTva | null };

const partDe = (c: ChiffresDeLaTva): PartDeTva => ({
  taux: c.tauxTva,
  montant: c.totalTtc === null ? null : enCentimes(c.totalTtc),
  deductible: enCentimes(c.tvaDeductible),
  autoliquidee: enCentimes(c.tvaAutoliquidee),
});

/** Les corrections qui s'écrivent hors de leur arrêté. */
const horsDeLArrete = (toutes: readonly Rectification[]) => toutes.filter((r) => !r.dansLArrete).sort((a, b) => a.saisieLe.getTime() - b.saisieLe.getTime());

/** Les achats qu'elles touchent : leur ligne d'aujourd'hui ne dit plus ce que leur mois a compté. */
export function achatsCorriges(toutes: readonly Rectification[]): string[] {
  return [...new Set(horsDeLArrete(toutes).flatMap((r) => [r.avant?.achat?.id, r.apres?.achat?.id]).filter((id) => id !== undefined))];
}

/** Tout ce qu'un achat corrigé a compté, du jour de sa pièce à aujourd'hui. */
function etapesDe(a: AchatEnBase, corrections: readonly Rectification[], arrets: readonly Arret[]): Etape[] {
  const lu = (e: EtatEcrit | null) => (e?.achat?.id === a.id && e.saisi.ticket ? { jour: e.achat.jour, date: e.pieceDate ?? e.achat.jour, chiffres: e.saisi.ticket } : null);
  const etapes: Etape[] = [];
  // Relié à une ligne arrêtée, un achat quitte une entrée pour une autre dans
  // le même geste : il compte tant que l'une des deux le porte.
  const portePar = new Map<string, Etape>();
  const vues = new Set<string>();
  for (const r of corrections) {
    const [cle, avant, apres] = [cleDeLEntree(r), lu(r.avant), lu(r.apres)];
    if (avant && !vues.has(cle)) etapes.unshift(avant);
    vues.add(cle);
    if (!avant && !apres) continue;
    if (apres) portePar.set(cle, apres);
    else portePar.delete(cle);
    const porte = [...portePar.values()].at(-1);
    etapes.push({ jour: r.jour, date: porte?.date ?? a.dateAchat, chiffres: porte?.chiffres ?? null });
  }
  return portePar.size > 0 ? etapes : [...etapes, ...dAujourdHui(a, arrets)];
}

const dAujourdHui = (a: AchatEnBase, arrets: readonly Arret[]): Etape[] => (a.deletedAt === null ? [{ jour: jourDeSaTva(a, arrets), date: a.dateAchat, chiffres: a }] : []);

/**
 * La TVA des achats de la période. `enBase` : ceux qui peuvent y compter, et
 * tous ceux que `achatsCorriges` nomme, retirés compris.
 */
export function tvaDeLaPeriodeDAchats<A extends AchatEnBase>(enBase: readonly A[], toutes: readonly Rectification[], arrets: readonly Arret[], periode: { debut: string; fin: string }): TvaDesAchats<A> {
  const dedans = (e: Etape) => e.jour >= periode.debut && e.jour <= periode.fin;
  const [corriges, corrections] = [new Set(achatsCorriges(toutes)), horsDeLArrete(toutes)];
  const comptes: AchatCompte<A>[] = [];
  const corrigees: CorrectionDeTva[] = [];
  for (const a of enBase) {
    const etapes = corriges.has(a.id) ? etapesDe(a, corrections, arrets) : dAujourdHui(a, arrets);
    const ici = etapes.findLastIndex(dedans);
    if (ici < 0) continue;
    const [premiere, derniere, finale] = [etapes[0]!, etapes[ici]!, etapes.at(-1)!];
    if (!dedans(premiere)) {
      const parts = differences(etapes, dedans);
      const nomme = derniere.chiffres ?? premiere.chiffres ?? a;
      if (parts.length > 0) corrigees.push({ achatId: a.id, fournisseur: nomme.fournisseur, dateAchat: premiere.date, jour: derniere.jour, retire: derniere.chiffres === null, parts });
    } else if (derniere.chiffres !== null) {
      const change = derniere !== finale && (finale.chiffres === null || differences([derniere, finale], (e) => e === finale).length > 0);
      // Les chiffres du mois arrêté, sans la nature d'aujourd'hui : elle n'explique que ceux d'aujourd'hui.
      const { fournisseur, totalTtc, tauxTva, tvaTicket, tvaDeductible, tvaAutoliquidee } = derniere.chiffres;
      const compte = { fournisseur, totalTtc, tauxTva, tvaTicket, tvaDeductible, tvaAutoliquidee, dateAchat: derniere.date, nature: null, autoliquidation: tvaAutoliquidee !== null };
      comptes.push(change ? { ...a, ...compte, ensuite: { jour: finale.jour, retire: finale.chiffres === null } } : { ...a, ensuite: null });
    }
  }
  const parts = [...comptes.map(partDe), ...corrigees.flatMap((c) => c.parts)];
  const autoliquidees = parts.filter((p) => p.autoliquidee !== 0);
  const somme = (de: readonly PartDeTva[], f: (p: PartDeTva) => number) => de.reduce((s, p) => s + f(p), 0);
  return {
    achats: comptes.sort((x, y) => y.dateAchat.localeCompare(x.dateAchat)),
    corrections: corrigees.sort((x, y) => y.jour.localeCompare(x.jour)),
    deductible: somme(parts, (p) => p.deductible),
    autoliquide: {
      tva: somme(autoliquidees, (p) => p.autoliquidee),
      base: somme(autoliquidees, (p) => p.montant ?? 0),
      parTaux: [...new Set(autoliquidees.map((p) => Number(p.taux)))].map((taux) => ({ taux, tva: somme(autoliquidees.filter((p) => Number(p.taux) === taux), (p) => p.autoliquidee) })),
    },
  };
}

/** Ce que ces étapes ajoutent à la TVA et lui retirent, taux par taux ; ce qui ne change pas n'y est pas. */
function differences(etapes: readonly Etape[], comptee: (e: Etape) => boolean): PartDeTva[] {
  const parTaux = new Map<string, PartDeTva>();
  const compter = (c: ChiffresDeLaTva | null | undefined, sens: 1 | -1) => {
    if (!c) return;
    const p = partDe(c);
    const deja = parTaux.get(String(p.taux)) ?? { taux: p.taux, montant: 0, deductible: 0, autoliquidee: 0 };
    parTaux.set(String(p.taux), {
      taux: p.taux,
      montant: p.montant === null || deja.montant === null ? null : deja.montant + sens * p.montant,
      deductible: deja.deductible + sens * p.deductible,
      autoliquidee: deja.autoliquidee + sens * p.autoliquidee,
    });
  };
  etapes.forEach((e, i) => {
    if (!comptee(e)) return;
    compter(etapes[i - 1]?.chiffres, -1);
    compter(e.chiffres, 1);
  });
  return [...parTaux.values()].filter((p) => p.deductible !== 0 || p.autoliquidee !== 0);
}

/** « Corrigé le 23 décembre. » : ce qui est arrivé à un achat après son mois. */
export const finDeLAchat = (e: { jour: string; retire: boolean } | null): string => (e ? `${e.retire ? "Retiré" : "Corrigé"} le ${jourEtMois(e.jour)}.` : "");
