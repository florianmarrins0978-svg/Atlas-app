import type { DbOrTx } from "../db/client";
import { ceQuiSeCorrige, type CeQuiSeCorrige } from "@/lib/corriger-une-ligne";
import { changementsEnMots, cleDeLEntree, corrigeesAuChoix, dernieresMains, dernieresRectifications, type DerniereMain, type EtatEcrit, type Rectification } from "@/lib/rectifications";
import { categoriesRetenuesPar } from "./categories-retenues";
import { ligneAJustifier, type LigneDuReleve } from "./pour-mon-comptable";
import { instantDuDernierArret, lireLesArrets, type DossierArrete } from "./dossiers-comptables";
import { reglagesDuDossier } from "./lignes-comptables";
import { etatsDUnDossier, lireLesRectifications } from "./rectifications";

/**
 * CE QUE SA COMPTABLE LIT ET CORRIGE D'UN DOSSIER ARRÊTÉ, entrée par entrée :
 * son écran (`verification-comptable.ts`) et le geste qui corrige
 * (`src/server/corrections-du-comptable.ts`) partent d'ici, et de rien d'autre.
 */

/** Où une correction s'écrit : dans les fichiers de l'arrêté, dans le dossier suivant, ou nulle part (« Déjà fait dans mon logiciel »). */
export type OuSEcrit = "arrete" | "suivant" | "ailleurs";

export type CorrectionALire = {
  /** Qui l'a faite : sa comptable, ou le patron. */
  par: "comptable" | "patron";
  mots: string[];
  ou: OuSEcrit;
  /** Le dossier suivant n'est pas arrêté : elle choisit encore. */
  auChoix: boolean;
};

export type LigneACorrigerDuDossier = {
  etat: EtatEcrit;
  seCorrige: CeQuiSeCorrige;
  correction: CorrectionALire | null;
  /** Le fournisseur dont les prochains tickets prendront la catégorie que cette correction a posée : la remettre l'oublie aussi. */
  retenuPour: string | null;
};

/** Une entrée que l'arrêté a écrite, et qui n'est plus : un ticket retiré, ou parti dans un autre dossier. */
export type LigneRetiree = { id: string; etat: EtatEcrit; correction: CorrectionALire };

/** Les corrections dont le dossier suivant n'est pas arrêté : elle dit encore où chacune s'écrit. */
export async function corrigeesEncoreAuChoix(tx: DbOrTx, toutes: readonly Rectification[]): Promise<ReturnType<typeof corrigeesAuChoix>> {
  return corrigeesAuChoix(toutes, instantDuDernierArret(await lireLesArrets(tx)));
}

type Traces = { mains: Map<string, DerniereMain>; auChoix: ReturnType<typeof corrigeesAuChoix> };

function correctionALire(cle: string, t: Traces): CorrectionALire | null {
  const main = t.mains.get(cle);
  if (!main) return null;
  const choix = t.auChoix.get(cle);
  return {
    par: main.comptable === null ? "patron" : "comptable",
    mots: changementsEnMots(main.avant, main.apres),
    ou: main.dansLArrete ? "arrete" : choix?.ailleurs ? "ailleurs" : "suivant",
    auChoix: choix !== undefined,
  };
}

/** Ce que chaque entrée du dossier écrit aujourd'hui, ce qui s'y corrige, et ce qui y a été corrigé. */
export async function lireLesLignesACorriger(tx: DbOrTx, dossier: DossierArrete, lignes: readonly LigneDuReleve[]): Promise<{ lignes: Map<string, LigneACorrigerDuDossier>; retirees: LigneRetiree[] }> {
  const toutes = await lireLesRectifications(tx);
  const traces: Traces = { mains: new Map(dernieresMains(toutes).map((m) => [m.cle, m])), auChoix: await corrigeesEncoreAuChoix(tx, toutes) };
  const { franchise } = await reglagesDuDossier(tx, dossier);
  const etats = await etatsDUnDossier(tx, dossier, lignes, toutes);
  const retenue = await categoriesRetenuesPar(tx);
  const cleDe = (id: string) => cleDeLEntree({ dossierId: dossier.id, mouvementId: id, achatId: null });
  const retirees = [...dernieresRectifications(toutes).values()].flatMap((r): LigneRetiree[] => {
    const correction = r.dossierId === dossier.id && r.apres === null && r.avant !== null ? correctionALire(r.cle, traces) : null;
    return correction ? [{ id: r.cle.slice(dossier.id.length + 1), etat: r.avant!, correction }] : [];
  });
  return {
    lignes: new Map(
      lignes.map((l) => {
        const etat = etats.get(l.id);
        if (!etat) throw new Error(`L'entrée ${l.id} du dossier ${dossier.id} n'a pas d'état.`);
        const seCorrige = ceQuiSeCorrige(l, etat, { franchise, aJustifier: ligneAJustifier(l) });
        const main = traces.mains.get(cleDe(l.id));
        const rangee = main !== undefined && main.avant?.cle !== main.apres?.cle;
        const retenuPour = rangee && retenue(seCorrige.toujoursPour, l.sens) === etat.cle ? seCorrige.toujoursPour : null;
        return [l.id, { etat, seCorrige, correction: correctionALire(cleDe(l.id), traces), retenuPour }];
      })
    ),
    retirees,
  };
}
