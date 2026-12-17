/**
 * Ce que l'écran garde à lui, recalé sur un rendu neuf du serveur.
 *
 * **Pourquoi cette règle existe (16 décembre 2026, son point 3).** Un écran
 * qui laisse taper sans attendre le serveur garde ses valeurs dans un état à
 * lui. L'écran du devis ne le recalait que sur SES gestes. Une écriture faite
 * ailleurs pendant qu'il est ouvert (l'assistant qui reprend une ligne ou
 * corrige le téléphone du client, un autre appareil qui change l'adresse du
 * chantier) arrivait bien dans le rendu neuf du serveur (`declarerLEcriture`),
 * et l'écran la jetait : elle n'apparaissait qu'au rechargement. Pire, chaque
 * case renvoie sa valeur en la quittant : touchée, elle réécrivait l'ancienne
 * par-dessus la neuve (vu rouge le 17 décembre 2026,
 * `test-devis-ouvert-suit-la-base-e2e`).
 *
 * **La règle, à trois termes** : ce que le serveur rendait au rendu précédent
 * (`avant`), ce qu'il rend maintenant (`apres`), ce que l'écran montre
 * (`ecran`). Une valeur prend celle du serveur quand le serveur l'a changée ET
 * que l'écran ne s'en était pas écarté. Sinon l'écran garde la sienne. Un
 * objet se recale champ par champ ; une liste de lignes, ligne par ligne
 * (`recalerLesLignes`), puis champ par champ.
 *
 * Ce qui en découle, et c'est tout ce qu'il faut :
 * - ce que le doigt est en train d'écrire ne s'efface jamais : l'écran s'est
 *   écarté du serveur sur ce champ, il le garde ;
 * - une écriture de l'écran lui-même revient du serveur avec la valeur que
 *   l'écran porte déjà : rien ne bouge ;
 * - une valeur écrite ailleurs entre à l'écran.
 *
 * **Remplacer l'écran par le rendu du serveur a été écarté** : chaque
 * écriture de l'écran déclare son changement, donc un rendu neuf arrive après
 * chaque sortie de case, pendant que le doigt écrit déjà dans la suivante. Ce
 * qu'il tape disparaîtrait sous ses yeux.
 *
 * **Une seule règle pour tout l'écran** : le crochet `useSuitLeServeur` la
 * porte pour chaque état semé par le serveur. Une seconde copie, case par
 * case, finirait par ne plus recaler de la même façon.
 */
export function recalerSurLaBase<T>(avant: T, apres: T, ecran: T): T {
  if (estUnObjet(avant) && estUnObjet(apres) && estUnObjet(ecran)) return recalerChampParChamp(avant, apres, ecran);
  if (memeContenu(apres, avant)) return ecran;
  return memeContenu(ecran, avant) ? apres : ecran;
}

/**
 * Les lignes, ligne par ligne :
 * - une ligne écrite ailleurs entre, à sa place dans l'ordre du serveur ;
 * - une ligne retirée ailleurs sort ; une ligne que l'écran vient de retirer,
 *   et que le serveur porte encore, ne revient pas ;
 * - une ligne que le serveur ne connaît pas encore (la ligne ouverte d'avance,
 *   un ajout en route) reste ;
 * - une ligne que les deux connaissent se recale champ par champ.
 *
 * `idALEcran` traduit l'identifiant en base en celui de l'écran : la ligne
 * ouverte d'avance garde le sien pour toujours (`DevisCompletClient`, « l'identifiant
 * de la ligne ne change jamais à l'écran »).
 */
export function recalerLesLignes<L extends { id: string }>(
  avant: readonly L[],
  apres: readonly L[],
  ecran: readonly L[],
  idALEcran: (idEnBase: string) => string = (id) => id
): L[] {
  const vues = new Map(avant.map((l) => [idALEcran(l.id), l]));
  const neuves = new Map(apres.map((l) => [idALEcran(l.id), l]));
  let change = false;

  const gardees: L[] = [];
  for (const l of ecran) {
    const vue = vues.get(l.id);
    const neuve = neuves.get(l.id);
    if (!neuve) {
      // Le serveur la portait et ne la porte plus : retirée ailleurs.
      if (vue) {
        change = true;
        continue;
      }
      gardees.push(l);
      continue;
    }
    // Née sur cet écran : ses valeurs sont celles qu'il vient d'écrire.
    if (!vue) {
      gardees.push(l);
      continue;
    }
    const recalee = recalerSurLaBase(vue, neuve, l);
    if (recalee !== l) change = true;
    gardees.push(recalee);
  }

  const resultat = [...gardees];
  const aLEcran = new Set(resultat.map((l) => l.id));
  apres.forEach((neuve, rang) => {
    const id = idALEcran(neuve.id);
    // Connue de l'écran, ou que l'écran vient de retirer : rien à ajouter.
    if (aLEcran.has(id) || vues.has(id)) return;
    change = true;
    const ligne = id === neuve.id ? neuve : { ...neuve, id };
    // À sa place : sous la ligne qui la précède chez le serveur, et en tête
    // si aucune ne la précède.
    let place = 0;
    for (let r = rang - 1; r >= 0; r--) {
      const i = resultat.findIndex((l) => l.id === idALEcran(apres[r].id));
      if (i >= 0) {
        place = i + 1;
        break;
      }
    }
    resultat.splice(place, 0, ligne);
    aLEcran.add(id);
  });

  return change ? resultat : (ecran as L[]);
}

type Objet = Record<string, unknown>;

/** Un objet simple, pas une liste : les listes se comparent entières. */
function estUnObjet(v: unknown): v is Objet {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function recalerChampParChamp<O extends Objet>(avant: O, apres: O, ecran: O): O {
  let recale: O | null = null;
  const champs = new Set([...Object.keys(avant), ...Object.keys(apres)]) as Set<keyof O>;
  for (const champ of champs) {
    if (memeContenu(apres[champ], avant[champ])) continue;
    if (!memeContenu(ecran[champ], avant[champ])) continue;
    recale ??= { ...ecran };
    recale[champ] = apres[champ];
  }
  return recale ?? ecran;
}

/**
 * Deux valeurs d'un champ, comparées par leur contenu : chaque rendu du
 * serveur bâtit des objets neufs (une mise en forme, des réponses à la
 * grille), et l'identité les dirait tous changés.
 */
function memeContenu(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  return JSON.stringify(a) === JSON.stringify(b);
}
