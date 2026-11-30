import { composer } from "../appli/nourrice-3d/composition.js";
import { aCote } from "../appli/nourrice-3d/deux-nourrices.js";
import { griserLesPoses } from "../appli/nourrice-3d/grisees.js";
import { ordreDe, seule, unParModele } from "../appli/nourrice-3d/numeros.js";
import { creerPieces } from "../appli/nourrice-3d/pieces/index.js";
import { CATALOGUE } from "../src/lib/arrosage/catalogue.js";
import { composerLesNourrices, composerNourrice, ordreDesNourrices } from "../src/lib/arrosage/nourrice-eclatee";

/**
 * LES NUMÉROS DE LA NOURRICE EN 3D SONT CEUX DE LA LÉGENDE — son choix du
 * 22 novembre 2026 (« la A noire, à l'éclaté seulement »).
 *
 * Deux listes, deux codes : la légende de l'écran numérote ses pièces par
 * `composerNourrice().ordre` (le dessin d'avant), la 3D par la première pièce
 * de chaque modèle dans l'ordre de sa composition (`vue.numeros`, que
 * `appli/nourrice-3d/reperes.js` pose sur les pièces). Et « Voir » montre sur
 * la 3D les pièces dont la clé est la référence de la ligne touchée.
 *
 * Si les deux divergent, le 4 de la 3D n'est plus le 4 de la liste, et « Voir »
 * voile tout sans rien montrer : le contrôle les confronte, voie par voie,
 * goutte-à-goutte compris.
 *
 * **Et au-delà de six voies, sur les deux nourrices** (sa planche du
 * 23 novembre 2026, « à côté ») : la 3D les pose côte à côte (`aCote`) et
 * numérote sur les deux, la légende prend l'union des deux ordres
 * (`ordreDesNourrices`). Les deux doivent encore tomber d'accord, et la
 * seconde ne doit pas chevaucher la première.
 */
const CAT = CATALOGUE as unknown as { ficheNourrice(n: number, goutte: number): unknown };
type Compo = { pieces: { cle: string; monte: number[]; eclate: number[] }[]; erreurs: string[] };
const compose = composer as unknown as (fiche: unknown, n: number, g: number, pieces: unknown) => Compo;
const cote = aCote as unknown as (c1: Compo, c2: Compo, dessous?: boolean) => Compo;

let echecs = 0, cas = 0;
const dire = (bon: boolean, quoi: string) => { console.log(`${bon ? "  ✓" : "  ✗"} ${quoi}`); if (!bon) echecs++; };

console.log("\n=== Les numéros de la nourrice en 3D ===\n");

const pieces = creerPieces(1);
for (let voies = 1; voies <= 6; voies++) {
  for (let goutte = 0; goutte <= voies; goutte++) {
    const fiche = CAT.ficheNourrice(voies, goutte), legende = composerNourrice(voies, goutte);
    if (!fiche || !legende) { dire(!fiche && !legende, `${voies} voies dont ${goutte} en goutte-à-goutte : ni 3D ni légende, ou les deux`); continue; }
    cas++;
    const compo = compose(fiche, voies, goutte, pieces);
    // Le numéro de la 3D : la première pièce de chaque modèle, dans l'ordre de la composition (vue.numeros).
    const ordre3D: string[] = [];
    compo.pieces.forEach((p) => { if (!ordre3D.includes(p.cle)) ordre3D.push(p.cle); });
    const pareil = ordre3D.join(",") === legende.ordre.join(",");
    dire(pareil && compo.erreurs.length === 0, `${voies} voies dont ${goutte} en goutte-à-goutte : ${ordre3D.length} numéros${pareil ? "" : `\n      3D     : ${ordre3D.join(", ")}\n      légende : ${legende.ordre.join(", ")}`}${compo.erreurs.length ? `\n      ${compo.erreurs.join("\n      ")}` : ""}`);
  }
}
// Un contrôle qui ne confronte rien ne prouve rien.
dire(cas >= 20, `au moins vingt nourrices confrontées (${cas})`);

console.log("\n=== Deux nourrices, côte à côte ===\n");
let deux = 0;
for (let voies = 7; voies <= 12; voies++) {
  for (let goutte = 0; goutte <= voies; goutte++) {
    const parts = composerLesNourrices(voies, goutte);
    if (!parts) continue;
    deux++;
    const [a, b] = parts.map((p) => compose(CAT.ficheNourrice(p.voies, p.goutte), p.voies, p.goutte, pieces));
    const compo = cote(a, b);
    const ordre3D: string[] = [];
    compo.pieces.forEach((p) => { if (!ordre3D.includes(p.cle)) ordre3D.push(p.cle); });
    const legende = ordreDesNourrices(parts);
    const pareil = ordre3D.join(",") === legende.join(",");
    // La seconde à droite de la première, montée comme éclatée : sinon les pièces se mêlent.
    const n = a.pieces.length, x = (cle: "monte" | "eclate", de: number, a2: number) => compo.pieces.slice(de, a2).map((p) => p[cle][0]);
    const separees = (["monte", "eclate"] as const).every((c) => Math.max(...x(c, 0, n)) < Math.min(...x(c, n, compo.pieces.length)));
    dire(pareil && separees && compo.erreurs.length === 0 && compo.pieces.length === a.pieces.length + b.pieces.length,
      `${voies} voies dont ${goutte} en goutte-à-goutte (${parts.map((p) => p.voies).join(" et ")}) : ${ordre3D.length} numéros${pareil ? "" : `\n      3D     : ${ordre3D.join(", ")}\n      légende : ${legende.join(", ")}`}${separees ? "" : "\n      la seconde chevauche la première"}${compo.erreurs.length ? `\n      ${compo.erreurs.join("\n      ")}` : ""}`);
  }
}
dire(deux >= 20, `au moins vingt paires confrontées (${deux})`);

console.log("\n=== Les poses grisées : celles que la liste supprime, et elles seules ===\n");
{
  // Sa réponse du 24 novembre 2026, « grise-la », puis sa planche du 29 : sur deux nourrices, « 2 en moins »
  // grise les deux premières électrovannes, sur la première, et rien d'autre.
  const parts = composerLesNourrices(7, 0)!;
  const [a, b] = parts.map((p) => compose(CAT.ficheNourrice(p.voies, p.goutte), p.voies, p.goutte, pieces));
  const compo = cote(a, b);
  const griser = griserLesPoses as unknown as (c: Compo, n: Record<string, number>) => { pieces: { cle: string; grisee?: boolean; indice: number }[] };
  const g = griser(compo, { "electrovanne-100dv": 2 }).pieces.filter((p) => p.grisee);
  dire(g.length === 2 && g.every((p) => p.cle === "electrovanne-100dv" && p.indice < a.pieces.length), `deux électrovannes en moins : ${g.length} grisée(s), sur la première nourrice`);
  const toutes = griser(compo, { union: Infinity }).pieces;
  dire(toutes.filter((p) => p.grisee).length === toutes.filter((p) => p.cle === "union").length, "le numéro entier : toutes ses poses, sur les deux nourrices");
  dire(griser(compo, {}).pieces.every((p) => !p.grisee), "rien de supprimé : rien de grisé");
}

console.log("\n=== Un numéro par pièce, une nourrice à la fois une fois éclatée ===\n");
{
  // Ses réponses du 29 novembre 2026 sur la planche des numéros à douze voies : « c'est une à la fois »,
  // puis « B un par pièces ». Le numéro d'un modèle se pose une fois, sur sa première pose qui n'est pas
  // grisée ; la seconde nourrice, seule, garde les numéros de la liste des deux.
  type Pose = { cle: string; indice: number; grisee?: boolean };
  const ordreDeC = ordreDe as unknown as (c: { pieces: Pose[] }) => string[];
  const unPar = unParModele as unknown as (e: Pose[], o: string[], g: (i: number) => boolean) => (Pose & { numero: number })[];
  const seuleC = seule as unknown as (t: { pieces: Pose[] }, c: Compo, d: number) => { pieces: Pose[] };
  const griser = griserLesPoses as unknown as (c: Compo, n: Record<string, number>) => { pieces: Pose[] };
  let faux = 0, paires = 0;
  for (let voies = 1; voies <= 12; voies++) {
    const parts = composerLesNourrices(voies, Math.min(2, voies));
    if (!parts) continue;
    const cs = parts.map((p) => compose(CAT.ficheNourrice(p.voies, p.goutte), p.voies, p.goutte, pieces));
    const tout = griser(cs.length > 1 ? cote(cs[0], cs[1]) : cs[0], { "electrovanne-100dv": 1 });
    const ordre = ordreDeC(tout);
    if (ordre.join(",") !== ordreDesNourrices(parts).join(",")) { faux++; console.log(`      ${voies} voies : l'ordre n'est pas celui de la liste`); }
    const nums = unPar(tout.pieces, ordre, (i) => !!tout.pieces[i].grisee);
    // Un numéro par modèle, de 1 au dernier, et celui des électrovannes sur une électrovanne restée.
    const ev = nums.find((n) => n.cle === "electrovanne-100dv");
    if (nums.length !== ordre.length || nums.some((n, i) => n.numero !== i + 1) || (ev && tout.pieces[ev.indice].grisee && tout.pieces.some((p) => p.cle === "electrovanne-100dv" && !p.grisee))) { faux++; console.log(`      ${voies} voies : ${nums.length} numéros pour ${ordre.length} modèles`); }
    if (cs.length > 1) {
      paires++;
      const deuxieme = seuleC(tout, cs[1], cs[0].pieces.length);
      const n2 = unPar(deuxieme.pieces, ordre, (i) => !!deuxieme.pieces[i].grisee);
      // Seule, la seconde porte les numéros de la liste des deux, pas les siens recomptés depuis 1.
      if (n2.some((n) => n.numero !== ordre.indexOf(n.cle) + 1) || n2.length !== new Set(cs[1].pieces.map((p) => p.cle)).size) { faux++; console.log(`      ${voies} voies : la seconde, seule, ne garde pas les numéros de la liste`); }
      if (deuxieme.pieces.some((p, i) => !!p.grisee !== !!tout.pieces[cs[0].pieces.length + i].grisee)) { faux++; console.log(`      ${voies} voies : la seconde, seule, perd ses poses grisées`); }
    }
  }
  dire(faux === 0 && paires === 6, `de 1 à 12 voies : un numéro par pièce, aux numéros de la liste, sur chaque nourrice seule (${paires} paires)`);
}

console.log(echecs ? `\n✗ ${echecs} écart(s).\n` : "\n✓ La 3D numérote comme la légende.\n");
process.exit(echecs ? 1 : 0);
