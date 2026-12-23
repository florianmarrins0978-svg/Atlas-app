import { getEntreprise } from "./repositories/entreprises";
import { releveTvaCollectee } from "./repositories/factures";
import { tvaDesAchats } from "./repositories/achats-tva";
import { libellePeriode, periodeCourante, PERIODICITE_TVA_PAR_DEFAUT } from "./periode-tva";
import { enCentimes } from "@/lib/dossier-du-comptable";
import type { Ctx } from "./repositories/context";

/**
 * **L'ADDITION DE MA TVA, écrite une fois** : la collectée, la déductible et ce
 * qu'il reste, en centimes. La carte de « Terminés » en tenait une seconde, où
 * la TVA autoliquidée se déduisait sans être due : un achat au sous-traitant y
 * baissait le reste à payer (trouvé le 23 décembre 2026).
 *
 * **Le reste peut être négatif, et c'est un état normal** : un mois où l'on
 * achète une machine sans facturer grand-chose donne un crédit de TVA. Le
 * borner à zéro cacherait le mois où le patron a le plus besoin de savoir.
 */
export async function tvaDeLaPeriode(ctx: Ctx, { debut, fin }: { debut: string; fin: string }) {
  const [releve, achats] = await Promise.all([releveTvaCollectee(ctx, debut, fin), tvaDesAchats(ctx, debut, fin)]);
  const collectee = tvaCollectee(releve, achats);
  return { releve, achats, collectee, reste: collectee - achats.deductible };
}

/** **La TVA autoliquidée est due** : elle entre dans la collectée au jour du paiement du sous-traitant (sa planche du 30 novembre 2026), et dans la déductible du même montant, sauf en franchise. */
export const tvaCollectee = (releve: { totalTva: string }, achats: { autoliquide: { tva: number } }): number => enCentimes(releve.totalTva) + achats.autoliquide.tva;

/**
 * Ce qu'il reste à payer de TVA sur la période en cours — pour l'annoncer
 * ailleurs que sur l'écran du relevé.
 *
 * ───────────────────────────────────────────────────────────────────────────
 * **Le patron, le 23 août 2026 :** *« je trouve que l'outil Ma TVA à déclarer,
 * il est caché, on ne le voit pas trop »* — il vivait tout en bas de
 * « Terminés », après la liste entière. Trois places lui ont été dessinées
 * (`docs/maquettes/86-ou-mettre-ma-tva.html`) ; il a retenu **la B** : une
 * carte, en tête, **portant le montant**.
 *
 * ── CE QUE CETTE LECTURE COÛTE, ET QU'IL FAUT ASSUMER ───────────────────────
 *
 * Trois requêtes de plus sur un écran qu'il ouvre souvent : l'entreprise (pour
 * son rythme), les factures de la période, ses achats. C'est le prix de la
 * proposition B, dit devant la planche avant qu'il ne choisisse.
 *
 * ── ET LA RÉSERVE QUE L'ÉCRAN DOIT PORTER ──────────────────────────────────
 *
 * Ce montant **n'est pas dû le jour où il le lit**. Il dépend du rythme (mois
 * ou trimestre) et du régime (encaissements ou débits), et il n'est exigible
 * qu'à l'échéance de la période. Affiché seul, il se lirait comme « ce que je
 * dois aujourd'hui ». C'est pourquoi la carte nomme sa période et porte
 * « Reste à payer » — et non « À payer ».
 */
export type TvaCourante = {
  /** « Août 2026 », ou « 3ᵉ trimestre 2026 » selon son rythme. */
  periode: string;
  /** En centimes ; négatif, un crédit de TVA. */
  reste: number;
};

export async function tvaDeLaPeriodeCourante(ctx: Ctx): Promise<TvaCourante> {
  const entreprise = await getEntreprise(ctx);
  const periode = periodeCourante(entreprise?.periodiciteTva ?? PERIODICITE_TVA_PAR_DEFAUT);
  return { periode: libellePeriode(periode), reste: (await tvaDeLaPeriode(ctx, periode)).reste };
}
