/**
 * Les lignes de l'écran du devis, recalées sur un rendu neuf du serveur.
 *
 * **Pourquoi cette règle existe (16 décembre 2026, son point 3).** L'écran du
 * devis garde ses lignes dans un état à lui : c'est ce qui permet de taper
 * sans attendre le serveur. Il ne le recalait que sur SES gestes. Une ligne
 * écrite ailleurs pendant qu'il est ouvert, par l'assistant qui la reprend
 * d'un autre devis, arrivait bien dans le rendu neuf du serveur
 * (`declarerLEcriture`) et l'écran la jetait : elle n'apparaissait qu'au
 * rechargement. Pire, chaque sortie de champ renvoie la ligne ENTIÈRE telle
 * que l'écran la voit : une ligne changée ailleurs y aurait été réécrite avec
 * ses valeurs d'avant.
 *
 * **La règle, champ par champ, à trois termes** : ce que le serveur rendait au
 * rendu précédent (`avant`), ce qu'il rend maintenant (`apres`), ce que
 * l'écran montre (`ecran`). Un champ prend la valeur du serveur quand le
 * serveur l'a changée ET que l'écran ne s'en était pas écarté. Sinon l'écran
 * garde la sienne.
 *
 * Ce qui en découle, et c'est tout ce qu'il faut :
 * - ce que le doigt est en train d'écrire ne s'efface jamais : l'écran s'est
 *   écarté du serveur sur ce champ, il le garde ;
 * - une écriture de l'écran lui-même revient du serveur avec la valeur que
 *   l'écran porte déjà : rien ne bouge ;
 * - une ligne écrite ailleurs entre, à sa place dans l'ordre du serveur ;
 * - une ligne retirée ailleurs sort ; une ligne que l'écran vient de retirer,
 *   et que le serveur porte encore, ne revient pas ;
 * - une ligne que le serveur ne connaît pas encore (la ligne ouverte d'avance,
 *   un ajout en route) reste.
 *
 * **Remplacer toutes les lignes par celles du serveur a été écarté** : chaque
 * écriture de l'écran déclare son changement, donc un rendu neuf arrive après
 * chaque sortie de champ, pendant que le doigt écrit déjà dans le champ
 * suivant. Ce qu'il tape disparaîtrait sous ses yeux.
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
    const recalee = recalerUneLigne(vue, neuve, l);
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

function recalerUneLigne<L extends { id: string }>(vue: L, neuve: L, ecran: L): L {
  let recalee: L | null = null;
  const champs = new Set([...Object.keys(vue), ...Object.keys(neuve)]) as Set<keyof L>;
  for (const champ of champs) {
    if (champ === "id") continue;
    if (memeContenu(neuve[champ], vue[champ])) continue;
    if (!memeContenu(ecran[champ], vue[champ])) continue;
    recalee ??= { ...ecran };
    recalee[champ] = neuve[champ];
  }
  return recalee ?? ecran;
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
