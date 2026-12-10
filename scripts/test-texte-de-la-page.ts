import assert from "node:assert/strict";
import { composerLeTexte, enChemin, surLaPage, type FormeDuTexte } from "../src/lib/texte-de-la-page";

/**
 * LE TEXTE ENCADRÉ, COMPOSÉ — sans base ni navigateur.
 *
 * L'écran et le PDF recopient la même composition ; ce contrôle tient la
 * composition elle-même : l'interligne, l'alignement, l'arc vers le haut et
 * vers le bas, le souligné et le surligné qui le suivent, et la boîte qui
 * contient tout ce qui se peint. Une chasse fixe d'un demi-cadratin remplace
 * la police : ce qui est éprouvé ici, c'est où vont les lettres.
 */

let reussis = 0;
const echecs: string[] = [];
function cas(nom: string, f: () => void) {
  try {
    f();
    reussis += 1;
    console.log(`  ✓ ${nom}`);
  } catch (err) {
    echecs.push(nom);
    console.log(`  ✗ ${nom}\n    ${err instanceof Error ? err.message.split("\n").join("\n    ") : String(err)}`);
  }
}
const proche = (a: number, b: number, quoi: string, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${quoi} : ${a} au lieu de ${b}`);

const DEMI = () => 0.5;
const droit: FormeDuTexte = { aligne: "gauche", arc: 0, souligne: false, surligne: false };

console.log("Le texte droit");

cas("les lettres se suivent sur la ligne de base, et les lignes de 1,2 en 1,2", () => {
  const { lignes } = composerLeTexte("abc\nde", droit, DEMI);
  assert.deepEqual(
    lignes[0].lettres.map((l) => [l.c, l.x, l.y, l.angle]),
    [
      ["a", 0, 0, 0],
      ["b", 0.5, 0, 0],
      ["c", 1, 0, 0],
    ]
  );
  proche(lignes[1].lettres[0].y, 1.2, "deuxième ligne");
});

cas("centré et à droite, chaque ligne se cale sur la plus longue", () => {
  const c = composerLeTexte("abcd\nab", { ...droit, aligne: "centre" }, DEMI);
  proche(c.lignes[1].lettres[0].x, 0.5, "centré");
  const d = composerLeTexte("abcd\nab", { ...droit, aligne: "droite" }, DEMI);
  proche(d.lignes[1].lettres[0].x, 1, "à droite");
});

cas("la boîte contient les cellules des lettres, avec un peu d'air", () => {
  const { mesure } = composerLeTexte("abcd", droit, DEMI);
  proche(mesure.x0, -0.04, "x0");
  proche(mesure.w, 2 + 0.08, "w");
  proche(mesure.y0, -0.84 - 0.04, "y0");
  proche(mesure.h, 0.84 + 0.24 + 0.08, "h");
});

cas("souligné et surligné : seulement sous une ligne écrite", () => {
  const { lignes, mesure } = composerLeTexte("ab\n  ", { ...droit, souligne: true, surligne: true }, DEMI);
  assert.ok(lignes[0].sous && lignes[0].fond);
  assert.equal(lignes[1].sous, null);
  assert.equal(lignes[1].fond, null);
  // Le surligné déborde de la ligne : la boîte le contient.
  assert.ok(mesure.x0 <= -0.08 - 0.04 + 1e-9);
});

cas("rien d'écrit : une boîte quand même, pour qu'on puisse la prendre", () => {
  const { mesure } = composerLeTexte("", droit, DEMI);
  assert.ok(mesure.w > 0 && mesure.h > 0);
});

console.log("Le texte arqué");

const arc = (texte: string, valeur: number, forme: Partial<FormeDuTexte> = {}) =>
  composerLeTexte(texte, { ...droit, aligne: "centre", arc: valeur, ...forme }, DEMI);

cas("vers le haut, les lettres montent puis descendent, tournées de gauche à droite", () => {
  const { lignes } = arc("abcdef", 60);
  const l = lignes[0].lettres;
  assert.ok(l[0].angle < 0 && l[5].angle > 0, "penchées vers l'extérieur");
  proche(l[0].angle, -l[5].angle, "symétriques une fois centrées");
  assert.ok(l[2].y < l[0].y, "le milieu plus haut que les bords");
});

cas("vers le bas, un sourire : le milieu plus bas, les angles inversés", () => {
  const { lignes } = arc("abcdef", -60);
  const l = lignes[0].lettres;
  assert.ok(l[0].angle > 0 && l[5].angle < 0);
  assert.ok(l[2].y > l[0].y);
});

cas("chaque lettre tient sur son cercle : le milieu de sa chasse y est", () => {
  const { lignes } = arc("abcdefgh", 80);
  const l = lignes[0].lettres;
  // Le centre du cercle est sous le texte, sur l'axe : on le retrouve par
  // deux milieux de lettres symétriques.
  const milieu = (k: number) => ({ x: l[k].x + (Math.cos(l[k].angle) * 0.5) / 2, y: l[k].y + (Math.sin(l[k].angle) * 0.5) / 2 });
  const a = milieu(0);
  const b = milieu(3);
  // Le rayon vers un milieu est perpendiculaire à la lettre : le centre est
  // à l'intersection des deux normales. On vérifie qu'il est le même depuis
  // une troisième lettre.
  const normale = (k: number) => ({ x: -Math.sin(l[k].angle), y: Math.cos(l[k].angle) });
  const na = normale(0);
  const nb = normale(3);
  const det = na.x * -nb.y - -nb.x * na.y;
  const s = ((b.x - a.x) * -nb.y - -nb.x * (b.y - a.y)) / det;
  const centre = { x: a.x + na.x * s, y: a.y + na.y * s };
  const r = (k: number) => Math.hypot(milieu(k).x - centre.x, milieu(k).y - centre.y);
  proche(r(6), r(0), "même rayon", 1e-6);
});

cas("le souligné et le surligné suivent l'arc", () => {
  const { lignes } = arc("abcdef", 70, { souligne: true, surligne: true });
  const sous = lignes[0].sous!;
  assert.ok(sous.length > 3, "plusieurs points");
  assert.ok(sous[Math.floor(sous.length / 2)].y < sous[0].y, "courbé vers le haut");
  assert.ok(lignes[0].fond!.length > 6, "un contour en deux arcs");
});

cas("au bout du curseur, aucune ligne ne fait le tour", () => {
  const { lignes } = arc("abcdefghijklmnop\nabc", 100);
  const l = lignes[0].lettres;
  assert.ok(l[l.length - 1].angle - l[0].angle < 2 * Math.PI);
});

cas("un arc d'un demi pour cent reste droit", () => {
  const { lignes } = arc("abc", 0.4);
  assert.ok(lignes[0].lettres.every((l) => l.angle === 0));
});

console.log("Sur la page");

cas("droit, le coin de la boîte tombe sur sa place, à sa taille", () => {
  const { mesure } = composerLeTexte("abcd", droit, DEMI);
  const p = surLaPage({ x: 100, t: 40, a: 0, taille: 10 }, mesure, { x: mesure.x0, y: mesure.y0 });
  proche(p.x, 100, "x");
  proche(p.y, 40, "t");
  const q = surLaPage({ x: 100, t: 40, a: 0, taille: 10 }, mesure, { x: 0, y: 0 });
  proche(q.x, 100 + 0.4, "la ligne de base, x");
  proche(q.y, 40 + 8.8, "la ligne de base, y");
});

cas("tournée, la boîte pivote autour de son centre", () => {
  const { mesure } = composerLeTexte("abcd", droit, DEMI);
  const r = { x: 100, t: 40, a: 90, taille: 10 };
  const centre = { x: mesure.x0 + mesure.w / 2, y: mesure.y0 + mesure.h / 2 };
  const c = surLaPage(r, mesure, centre);
  proche(c.x, 100 + (mesure.w * 10) / 2, "centre x");
  proche(c.y, 40 + (mesure.h * 10) / 2, "centre y");
  const droite = surLaPage(r, mesure, { x: centre.x + 1, y: centre.y });
  proche(droite.x, c.x, "un pas à droite tombe dessous, x", 1e-9);
  proche(droite.y, c.y + 10, "un pas à droite tombe dessous, y", 1e-9);
});

cas("un chemin SVG, ouvert ou fermé", () => {
  assert.equal(enChemin([{ x: 0, y: 0 }, { x: 1.123456, y: 2 }], false), "M0 0 L1.1235 2");
  assert.equal(enChemin([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }], true), "M0 0 L1 0 L1 1 Z");
});

console.log(`\n${reussis} cas vérifiés${echecs.length ? `, ${echecs.length} en échec` : ""}.`);
if (echecs.length) process.exit(1);
