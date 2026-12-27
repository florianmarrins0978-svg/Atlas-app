import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { PDFDocument } from "pdf-lib";
import { nettoyerBase } from "./_test-db";
import { exigerLesOutils } from "./_outil-requis";
import { pool } from "../src/server/db/client";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as photosRepo from "../src/server/repositories/photos";
import * as clientsRepo from "../src/server/repositories/clients";
import { eq, sql } from "drizzle-orm";
import * as devisRepo from "../src/server/repositories/devis";
import { withEntreprise } from "../src/server/db/with-entreprise";
import { fichesSecurite } from "../src/server/db/schema";
import {
  completerLaFicheSignee,
  contexteDuChantier,
  enregistrerLaFiche,
  ficheDuChantier,
  listerLesFichesSignees,
  memoireDeLEntreprise,
  ouvrirLaFiche,
  rouvrirLaFiche,
  signerLaFiche,
} from "../src/server/repositories/fiches-securite";
import { pdfDeLaFicheDeSecurite } from "../src/server/pdf/pdf-de-la-fiche-de-securite";
import { cocher, contenuVide, contexteQueDitLaFiche, ecritureRecue, fichesAMontrer, minimumLegal, type ContenuFiche } from "../src/lib/fiche-securite";
import {
  croquisVide,
  estUnArbre,
  FORME_DES_MARQUES,
  HAUTEUR_DU_CROQUIS,
  LARGEUR_DU_CROQUIS,
  LONGUEUR_MAX_D_UNE_ZONE,
  MARQUES_MAX,
  OUTILS_DU_CROQUIS,
  pointDansLaFeuille,
  POINTS_MAX_DU_CROQUIS,
  POINTS_MAX_PAR_TRAIT,
  type Croquis,
  type Marque,
} from "../src/lib/croquis-securite";
import type { Ctx } from "../src/server/repositories/context";

// LE CROQUIS DE LA FICHE DE SÉCURITÉ, EN BASE ET SUR LE PAPIER — sa demande du
// 26 décembre 2026 : *« des tests en base avec plusieurs chantiers, plusieurs
// croquis dans tous les sens »*.
//
// Sous `atlas_app`, donc sous la RLS. Ce qui se prouve ici : des croquis faits
// au hasard (tirage reproductible, la graine s'affiche) et des croquis aux
// limites passent par la même vérification que le téléphone (`ecritureRecue`),
// s'écrivent EN MÊME TEMPS sur plusieurs chantiers de deux entreprises, et se
// relisent chacun sur son chantier, au repère près ; ce que le serveur refuse,
// il le refuse en entier ; le PDF que sert la route (`pdfDeLaFicheDeSecurite`,
// le même code) s'imprime pour chacun, et ce qui dépasse de la feuille ne
// déborde pas sur le reste de la page : c'est mesuré au pixel.

exigerLesOutils("pdftoppm", "pdftotext");

let echecs = 0;
async function essai(nom: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}`);
    console.log(`    ${(e as Error).message}`);
  }
}

// `GRAINE=26999` rejoue un tirage qui a rougi ; sans elle, chaque passage tire un autre jeu de croquis.
const GRAINE = process.env.GRAINE ? Number(process.env.GRAINE) : Date.now() % 1_000_000;
function tirage(graine: number) {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAEklEQVQIW2NkYGD4z8DAwMAAAAgEAQC6xj9EAAAAAElFTkSuQmCC";
const MOTS = ["", "Chute de branches", "Chute d’arbre, élagueur au-dessus", "Ligne HTA (U ≤ 50 000 V)", "Ruche 🐝 à 3 m", "x".repeat(LONGUEUR_MAX_D_UNE_ZONE)];

/** Un croquis au hasard, tel que le doigt le pose : chaque point passe par `pointDansLaFeuille`, comme dans l'éditeur. */
function croquisAuHasard(hasard: () => number, combien: number): Croquis {
  const doigt = () => pointDansLaFeuille({ x: -300 + hasard() * 1000, y: -300 + hasard() * 900 });
  const marques: Marque[] = [];
  for (let i = 0; i < combien; i++) {
    const outil = OUTILS_DU_CROQUIS[Math.floor(hasard() * OUTILS_DU_CROQUIS.length)];
    const a = doigt();
    if (outil.genre === "crayon") {
      const pts = [a.x, a.y];
      const n = 1 + Math.floor(hasard() * 60);
      for (let k = 0; k < n; k++) {
        const p = doigt();
        pts.push(p.x, p.y);
      }
      marques.push({ t: "crayon", pts });
    } else if (outil.genre === "trait") {
      // Un trait sur deux a sa longueur nulle ou ses coins inversés : un doigt qui lâche où il a appuyé, une limite tirée de bas en haut.
      const b = hasard() < 0.2 ? a : doigt();
      marques.push({ t: outil.t as "acces", x: a.x, y: a.y, x2: b.x, y2: b.y });
    } else if (outil.t === "danger") {
      marques.push({ t: "danger", x: a.x, y: a.y, mot: MOTS[Math.floor(hasard() * MOTS.length)] });
    } else {
      marques.push({ t: outil.t as "maison", x: a.x, y: a.y });
    }
  }
  return { fond: (["blanc", "photo", "import", null] as const)[Math.floor(hasard() * 4)], fondPhotoId: null, marques };
}

/** Les coins et les bords : tous les outils posés là où le dessin s'arrête. */
function croquisDesCoins(): Croquis {
  const W = LARGEUR_DU_CROQUIS, H = HAUTEUR_DU_CROQUIS;
  const coins = [[0, 0], [W, 0], [0, H], [W, H]] as const;
  const marques: Marque[] = [];
  for (const [x, y] of coins) {
    for (const t of ["abattre", "tailler", "maison", "stockage", "reseau", "secours"] as const) marques.push({ t, x, y });
    marques.push({ t: "danger", x, y, mot: "" });
  }
  marques.push({ t: "acces", x: 0, y: 0, x2: W, y2: H }, { t: "voie", x: W, y: 0, x2: 0, y2: H });
  marques.push({ t: "limite", x: W, y: H, x2: 0, y2: 0 }, { t: "ruisseau", x: 0, y: H / 2, x2: W, y2: H / 2 });
  marques.push({ t: "ligne", x: 200, y: 150, x2: 200, y2: 150 }, { t: "ruisseau", x: 10, y: 10, x2: 10, y2: 10 });
  marques.push({ t: "crayon", pts: [0, 0, 0, 0] }, { t: "crayon", pts: [0, 0, W, 0, W, H, 0, H, 0, 0] });
  return { fond: "blanc", fondPhotoId: null, marques };
}

/** Ce que le serveur garde d'un repère : ses chiffres arrondis. Écrit ici, et non repris de `croquisRecu`, pour la juger. */
function arrondi(c: Croquis): Croquis {
  const r = (n: number) => Math.round(n);
  return {
    ...c,
    marques: c.marques.map((m) =>
      m.t === "crayon" ? { t: "crayon", pts: m.pts.map(r) } : "x2" in m ? { ...m, x: r(m.x), y: r(m.y), x2: r(m.x2), y2: r(m.y2) } : { ...m, x: r(m.x), y: r(m.y) }
    ) as Marque[],
  };
}

/** Une fiche qui a tout le minimum légal, sauf ce que le chantier porte (le lieu, les dates). */
function contenuSignable(croquis: Croquis): ContenuFiche {
  let c = contenuVide();
  c = cocher(c, "travaux", "Haubanage");
  c = cocher(c, "elevation", "Nacelle (PEMP)");
  c = cocher(c, "balisage", "Surveillance de l’accès au chantier (intrusion du public)");
  c = cocher(c, "risquesArbres", "Rien à signaler");
  c = cocher(c, "biologique", "Rien à signaler");
  c = cocher(c, "reseaux", "Rien à signaler");
  c = cocher(c, "noyade", "Pas de risque de noyade");
  c = cocher(c, "environnement", "Rien à signaler");
  c = cocher(c, "meteo", "Prévenir le responsable du chantier ou le chef d’entreprise");
  c = cocher(c, "secours", "Trousse de secours (contenu approprié à l’activité)");
  return { ...c, pointDeRencontre: "le portail", lieuTrousse: "le camion", signataire: "Anne", croquis };
}

/** Le chemin du téléphone : ce qu'il envoie se vérifie (`enregistrerLaFicheAction`), puis s'écrit. */
async function envoyer(ctx: Ctx, chantierId: string, contenu: ContenuFiche) {
  const recue = ecritureRecue(JSON.parse(JSON.stringify({ contenu, etapeVue: 3, loiLue: true })));
  if (!recue.ok) throw new Error(`le serveur refuse un croquis que l'éditeur peut produire : ${recue.raison}`);
  const fiche = await enregistrerLaFiche(ctx, chantierId, recue.ecriture);
  if (!fiche) throw new Error("la fiche ne s'est pas écrite");
  return fiche;
}

const refusDuCroquis = (croquis: unknown) => {
  const r = ecritureRecue({ contenu: { ...contenuVide(), croquis }, etapeVue: 3, loiLue: true });
  return r.ok ? null : r.raison;
};

/** Les fichiers des photos, fabriqués : la route lit le stockage, la suite lit ceci. */
const FICHIERS = new Map<string, Uint8Array>();
const lire = async (cle: string) => {
  const o = FICHIERS.get(cle);
  if (!o) throw new Error(`fichier absent : ${cle}`);
  return o;
};
const sansCarte = async () => null;
const BLEU = { r: 20, g: 40, b: 220 };

async function poserUnePhoto(ctx: Ctx, chantierId: string, nom: string, octets: Uint8Array, mime: string) {
  const storageKey = `chantiers/${chantierId}/photos/${nom}`;
  FICHIERS.set(storageKey, octets);
  const ajout = await photosRepo.ajouterPhoto(ctx, chantierId, {
    storageKey,
    mimeType: mime,
    tailleOctets: octets.length,
    nomOriginal: nom,
    checksum: Buffer.from(storageKey).toString("hex").padEnd(64, "0").slice(0, 64),
  });
  assert.ok(ajout.ok, `la photo ${nom} n'a pas été posée`);
  return ajout.photo.id;
}

function texte(pdf: Uint8Array): string {
  const dossier = mkdtempSync(path.join(tmpdir(), "fiche-croquis-"));
  try {
    writeFileSync(path.join(dossier, "f.pdf"), pdf);
    return execFileSync("pdftotext", ["-raw", path.join(dossier, "f.pdf"), "-"], { encoding: "utf8" }).replace(/\s+/g, " ");
  } finally {
    rmSync(dossier, { recursive: true, force: true });
  }
}

/**
 * Le croquis imprimé, mesuré au pixel : la page qui porte la photo bleue, son
 * cadre, ce qui est rouge dedans (les repères, preuve qu'ils sont peints), et
 * ce qui est rouge dans la bande autour du cadre, là où un repère posé au bord
 * déborderait.
 */
async function rougesAutourDuCroquis(pdf: Uint8Array) {
  const dossier = mkdtempSync(path.join(tmpdir(), "fiche-croquis-"));
  try {
    writeFileSync(path.join(dossier, "f.pdf"), pdf);
    execFileSync("pdftoppm", ["-r", "110", "-png", path.join(dossier, "f.pdf"), path.join(dossier, "page")]);
    for (const nom of readdirSync(dossier).filter((n) => n.endsWith(".png")).sort()) {
      const { data, info } = await sharp(path.join(dossier, nom)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      const px = (x: number, y: number) => {
        const i = (y * info.width + x) * 3;
        return { r: data[i], g: data[i + 1], b: data[i + 2] };
      };
      let x0 = Infinity, x1 = -1, y0 = Infinity, y1 = -1, bleus = 0;
      for (let y = 0; y < info.height; y++) {
        for (let x = 0; x < info.width; x++) {
          const p = px(x, y);
          if (p.b > 150 && p.r < 80 && p.g < 80) {
            bleus++;
            x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
          }
        }
      }
      if (bleus < 5000) continue;
      const rouge = (p: { r: number; g: number; b: number }) => p.r > 110 && p.r - p.g > 50 && p.r - p.b > 50;
      const bande = Math.ceil(((FORME_DES_MARQUES.danger.rayon + FORME_DES_MARQUES.danger.bord + 1) / LARGEUR_DU_CROQUIS) * (x1 - x0)) + 4;
      let dedans = 0, autour = 0;
      for (let y = Math.max(0, y0 - bande); y <= Math.min(info.height - 1, y1 + bande); y++) {
        for (let x = Math.max(0, x0 - bande); x <= Math.min(info.width - 1, x1 + bande); x++) {
          if (!rouge(px(x, y))) continue;
          const dansLeCadre = x >= x0 - 2 && x <= x1 + 2 && y >= y0 - 2 && y <= y1 + 2;
          if (dansLeCadre) dedans++;
          else autour++;
        }
      }
      return { page: nom, cadre: { x0, x1, y0, y1 }, dedans, autour };
    }
    return null;
  } finally {
    rmSync(dossier, { recursive: true, force: true });
  }
}

async function main() {
  console.log(`=== Le croquis de la fiche de sécurité, en base et sur le papier (graine ${GRAINE}) ===\n`);
  const hasard = tirage(GRAINE);
  await nettoyerBase();
  const A = await entreprisesRepo.creerEntreprise({ nom: "Élagage A" }, { email: `croquis-a-${Date.now()}@test.local`, nom: "Anne" });
  const B = await entreprisesRepo.creerEntreprise({ nom: "Élagage B" }, { email: `croquis-b-${Date.now()}@test.local`, nom: "Bruno" });
  const ctxA: Ctx = { utilisateurId: A.utilisateurId, entrepriseId: A.entreprise.id };
  const ctxB: Ctx = { utilisateurId: B.utilisateurId, entrepriseId: B.entreprise.id };

  // Huit chantiers chez A, deux chez B : avec ou sans adresse, avec ou sans date.
  const chantiers: { ctx: Ctx; id: string; nom: string }[] = [];
  for (let i = 0; i < 10; i++) {
    const ctx = i < 8 ? ctxA : ctxB;
    const nom = `${i < 8 ? "A" : "B"} chantier ${i + 1}`;
    const c = await chantiersRepo.creerChantier(ctx, { nom, adresseChantier: i % 2 ? `${i} rue des Chênes, Mantes` : undefined });
    if (i % 3 !== 2) await chantiersRepo.planifierChantier(ctx, c.id, `2027-02-${String(10 + i).padStart(2, "0")}`);
    await ouvrirLaFiche(ctx, c.id);
    chantiers.push({ ctx, id: c.id, nom });
  }

  await essai("dix chantiers, deux entreprises, quatre tours écrits en même temps : chacun relit SON croquis, au repère près", async () => {
    for (let tour = 0; tour < 4; tour++) {
      const attendus = chantiers.map(() => croquisAuHasard(hasard, 1 + Math.floor(hasard() * 120)));
      await Promise.all(chantiers.map((c, i) => envoyer(c.ctx, c.id, { ...contenuVide(), croquis: attendus[i] })));
      for (const [i, c] of chantiers.entries()) {
        const lue = await ficheDuChantier(c.ctx, c.id);
        assert.ok(lue, `la fiche de ${c.nom} a disparu`);
        assert.deepEqual(lue.contenu.croquis, arrondi(attendus[i]), `tour ${tour + 1} : le croquis de ${c.nom} n'est pas celui envoyé`);
        for (const m of lue.contenu.croquis.marques) {
          const xs = m.t === "crayon" ? m.pts.filter((_, k) => k % 2 === 0) : "x2" in m ? [m.x, m.x2] : [m.x];
          const ys = m.t === "crayon" ? m.pts.filter((_, k) => k % 2 === 1) : "x2" in m ? [m.y, m.y2] : [m.y];
          assert.ok(xs.every((x) => x >= 0 && x <= LARGEUR_DU_CROQUIS) && ys.every((y) => y >= 0 && y <= HAUTEUR_DU_CROQUIS), `un repère de ${c.nom} est hors de la feuille : ${JSON.stringify(m)}`);
        }
      }
    }
  });

  await essai("une entreprise ne lit ni n'écrit le croquis de l'autre", async () => {
    const deA = chantiers[0], deB = chantiers[8];
    assert.equal(await ficheDuChantier(ctxB, deA.id), null, "B lit la fiche de A");
    assert.equal(await ficheDuChantier(ctxA, deB.id), null, "A lit la fiche de B");
    const avant = (await ficheDuChantier(ctxA, deA.id))!.contenu.croquis;
    assert.equal(await enregistrerLaFiche(ctxB, deA.id, { contenu: { ...contenuVide(), croquis: croquisDesCoins() }, etapeVue: 3, loiLue: true }), null, "B a écrit sur la fiche de A");
    assert.deepEqual((await ficheDuChantier(ctxA, deA.id))!.contenu.croquis, avant, "le croquis de A a changé sous B");
  });

  await essai("les coins et les bords : tous les outils posés où le dessin s'arrête, traits de longueur nulle, limite tirée à l'envers", async () => {
    const coins = croquisDesCoins();
    const f = await envoyer(ctxA, chantiers[1].id, { ...contenuVide(), croquis: coins });
    assert.deepEqual(f.contenu.croquis, coins);
  });

  await essai("le croquis ne passe pas d'une fiche à la suivante : la mémoire de l'entreprise ne le porte pas", async () => {
    const neuf = await chantiersRepo.creerChantier(ctxA, { nom: "A chantier neuf" });
    const f = await ouvrirLaFiche(ctxA, neuf.id);
    assert.deepEqual(f.contenu.croquis, croquisVide(), "le croquis d'un autre chantier est arrivé sur une fiche neuve");
    assert.ok(!("croquis" in (await memoireDeLEntreprise(ctxA))), "la mémoire de l'entreprise garde un croquis");
  });

  await essai("chaque point du doigt, où qu'il touche, est ramené dans la feuille et passe la vérification du serveur", async () => {
    const marques: Marque[] = [];
    for (let i = 0; i < MARQUES_MAX; i++) {
      const p = pointDansLaFeuille({ x: -2000 + hasard() * 4400, y: -2000 + hasard() * 4300 });
      assert.ok(p.x >= 0 && p.x <= LARGEUR_DU_CROQUIS && p.y >= 0 && p.y <= HAUTEUR_DU_CROQUIS && Number.isInteger(p.x) && Number.isInteger(p.y), `point hors de la feuille : ${JSON.stringify(p)}`);
      marques.push({ t: "abattre", x: p.x, y: p.y });
    }
    assert.equal(refusDuCroquis({ fond: "blanc", fondPhotoId: null, marques }), null);
  });

  await essai("aux bornes : ce qui tient passe, un cran de plus est refusé, et le refus vise le croquis", async () => {
    const vide = { fond: "blanc", fondPhotoId: null };
    const repere = (x: number, y: number) => ({ t: "maison", x, y });
    const crayon = (n: number) => ({ t: "crayon", pts: Array.from({ length: n }, (_, k) => (k % 2 ? 150 : 200)) });
    assert.equal(refusDuCroquis({ ...vide, marques: Array.from({ length: MARQUES_MAX }, () => repere(1, 1)) }), null, `${MARQUES_MAX} repères refusés`);
    assert.ok(refusDuCroquis({ ...vide, marques: Array.from({ length: MARQUES_MAX + 1 }, () => repere(1, 1)) }), `${MARQUES_MAX + 1} repères acceptés`);
    assert.equal(refusDuCroquis({ ...vide, marques: [crayon(POINTS_MAX_PAR_TRAIT)] }), null);
    assert.ok(refusDuCroquis({ ...vide, marques: [crayon(POINTS_MAX_PAR_TRAIT + 2)] }));
    const plein = Array.from({ length: POINTS_MAX_DU_CROQUIS / POINTS_MAX_PAR_TRAIT }, () => crayon(POINTS_MAX_PAR_TRAIT));
    assert.equal(refusDuCroquis({ ...vide, marques: plein }), null, "le croquis le plus chargé permis est refusé");
    assert.match(refusDuCroquis({ ...vide, marques: [...plein, crayon(4)] }) ?? "", /trop chargé/, "au-delà, la phrase ne dit pas quoi faire");
    for (const [quoi, marque] of [
      ["un nombre impair de chiffres", { t: "crayon", pts: [1, 2, 3, 4, 5] }],
      ["un seul point", { t: "crayon", pts: [1, 2] }],
      ["un chiffre qui n'en est pas", { t: "crayon", pts: [1, 2, Number.NaN, 4] }],
      ["l'infini", { t: "maison", x: Number.POSITIVE_INFINITY, y: 3 }],
      ["un texte au lieu d'un chiffre", { t: "maison", x: "10", y: 3 }],
      ["un outil qui n'existe pas", { t: "piscine", x: 1, y: 1 }],
      ["un trait sans arrivée", { t: "voie", x: 1, y: 1 }],
      ["une zone au mot trop long", { t: "danger", x: 1, y: 1, mot: "x".repeat(LONGUEUR_MAX_D_UNE_ZONE + 1) }],
      ["un repère loin de la feuille", repere(-51, 10)],
      ["un repère loin sous la feuille", repere(10, HAUTEUR_DU_CROQUIS + 51)],
    ] as const) {
      assert.ok(refusDuCroquis({ ...vide, marques: [marque] }), `${quoi} est accepté`);
    }
    assert.equal(refusDuCroquis({ ...vide, marques: [{ t: "danger", x: 1, y: 1, mot: "x".repeat(LONGUEUR_MAX_D_UNE_ZONE) }] }), null);
    assert.ok(refusDuCroquis({ fond: "plan", fondPhotoId: null, marques: [] }), "un fond inconnu est accepté");
    assert.ok(refusDuCroquis({ fond: "photo", fondPhotoId: "../../etc/passwd", marques: [] }), "un identifiant de photo faux est accepté");
    assert.ok(refusDuCroquis([]), "une liste au lieu d'un croquis est acceptée");
  });

  await essai("un croquis d'avant le 26 décembre 2026, un repère gardé dans la bande hors feuille, revient au bord : relu, reçu, réenregistré", async () => {
    const ancien: Croquis = { fond: "blanc", fondPhotoId: null, marques: [{ t: "abattre", x: 200, y: -50 }, { t: "maison", x: LARGEUR_DU_CROQUIS + 50, y: 10 }, { t: "danger", x: 10.4, y: -12.6, mot: "" }, { t: "voie", x: -20, y: 150, x2: 420, y2: 310 }, { t: "crayon", pts: [-10, -10, 410, 320] }] };
    const auBord: Croquis = { ...ancien, marques: [{ t: "abattre", x: 200, y: 0 }, { t: "maison", x: LARGEUR_DU_CROQUIS, y: 10 }, { t: "danger", x: 10, y: 0, mot: "" }, { t: "voie", x: 0, y: 150, x2: LARGEUR_DU_CROQUIS, y2: HAUTEUR_DU_CROQUIS }, { t: "crayon", pts: [0, 0, LARGEUR_DU_CROQUIS, HAUTEUR_DU_CROQUIS] }] };
    // Tel qu'il a été gardé avant la correction : le dépôt écrit ce qu'on lui donne, sans le vérifier.
    await enregistrerLaFiche(ctxA, chantiers[2].id, { contenu: { ...contenuVide(), croquis: ancien }, etapeVue: 3, loiLue: true });
    assert.deepEqual((await ficheDuChantier(ctxA, chantiers[2].id))!.contenu.croquis, auBord, "relu, l'ancien croquis garde un repère hors de la feuille : rogné à l'aperçu et au PDF, hors de portée du doigt");
    const recu = await envoyer(ctxA, chantiers[2].id, { ...contenuVide(), croquis: ancien });
    assert.deepEqual(recu.contenu.croquis, auBord, "reçu, l'ancien croquis n'est pas ramené dans la feuille");
    const relue = await envoyer(ctxA, chantiers[2].id, recu.contenu);
    assert.deepEqual(relue.contenu.croquis, auBord, "réenregistrée telle quelle, elle a changé");
  });

  await essai("signer exige le croquis et les dates du chantier ; signée, elle ne se réécrit plus ; rouverte, elle garde son croquis", async () => {
    const sansDate = chantiers[2]; // i % 3 === 2 : jamais posé au planning
    const contexte = await contexteDuChantier(sansDate.ctx, sansDate.id);
    assert.ok(contexte && contexte.datePlanifiee === null, "le chantier sans date a une date : le cas ne mesure rien");
    const sansCroquis = contenuSignable(croquisVide());
    assert.deepEqual(minimumLegal(sansCroquis, contexte).map((m) => m.quoi).sort(), ["Le croquis", "Le lieu", "Les dates"].sort());

    const cible = chantiers[0]; // posé au planning, sans adresse
    const ctxCible = await contexteDuChantier(cible.ctx, cible.id);
    assert.ok(ctxCible?.datePlanifiee, "le chantier n'a pas sa date");
    const croquis = croquisDesCoins();
    const c = { ...contenuSignable(croquis), gps: "48.99, 1.71" };
    assert.deepEqual(minimumLegal(c, ctxCible), [], "la fiche complète manque encore de quelque chose");
    await envoyer(cible.ctx, cible.id, c);
    const signee = await signerLaFiche(cible.ctx, cible.id, { signaturePng: PNG, signataire: "Anne" });
    assert.ok(signee?.signeeLe);
    assert.equal(await enregistrerLaFiche(cible.ctx, cible.id, { contenu: { ...c, croquis: croquisVide() }, etapeVue: 3, loiLue: true }), null, "une fiche signée a vu son croquis effacé");
    assert.deepEqual((await ficheDuChantier(cible.ctx, cible.id))!.contenu.croquis, croquis);
    const rouverte = await rouvrirLaFiche(cible.ctx, cible.id, { memeTransmise: true });
    assert.deepEqual(rouverte?.contenu.croquis, croquis, "rouvrir a perdu le croquis");
  });

  // Sa liste dit : « Gardée deux ans après la signature, même si le chantier est
  // supprimé. » Le PDF répondait 404 dès la suppression (26 décembre 2026).
  await essai("signée puis chantier supprimé : la fiche reste dans la liste ET son PDF s'imprime ; l'autre entreprise n'a rien", async () => {
    const c = chantiers[3];
    await envoyer(c.ctx, c.id, { ...contenuSignable(croquisAuHasard(hasard, 40)), gps: "48.9, 1.7" });
    await signerLaFiche(c.ctx, c.id, { signaturePng: PNG, signataire: "Anne" });
    await chantiersRepo.supprimerChantier(c.ctx, c.id);
    assert.equal(await contexteDuChantier(c.ctx, c.id), null, "un chantier supprimé se lit encore partout");
    assert.ok(await contexteDuChantier(c.ctx, c.id, { memeSupprime: true }), "la fiche d'un chantier supprimé n'a plus de chantier");
    assert.ok((await listerLesFichesSignees(ctxA)).some((f) => f.chantierNom === c.nom), "la fiche a quitté la liste");
    const pdf = await pdfDeLaFicheDeSecurite(c.ctx, c.id, { lire, carte: sansCarte });
    assert.ok(pdf && Buffer.from(pdf.slice(0, 5)).toString() === "%PDF-", "la fiche d'un chantier supprimé ne s'imprime pas");
    assert.equal(await pdfDeLaFicheDeSecurite(ctxB, c.id, { lire, carte: sansCarte }), null, "B imprime la fiche de A");
  });

  await essai("chaque fiche s'imprime : photo en largeur, photo debout, image illisible, croquis le plus chargé permis", async () => {
    const enLargeur = new Uint8Array(await sharp({ create: { width: 800, height: 600, channels: 3, background: { r: 90, g: 140, b: 70 } } }).jpeg().toBuffer());
    const debout = new Uint8Array(await sharp({ create: { width: 600, height: 900, channels: 3, background: { r: 140, g: 110, b: 80 } } }).png().toBuffer());
    const illisible = new Uint8Array(Buffer.from("ceci n'est pas une image"));
    const fonds = [
      { nom: "largeur.jpg", octets: enLargeur, mime: "image/jpeg", fond: "photo" as const },
      { nom: "debout.png", octets: debout, mime: "image/png", fond: "import" as const },
      { nom: "illisible.jpg", octets: illisible, mime: "image/jpeg", fond: "photo" as const },
    ];
    const vivants = chantiers.filter((_, i) => i !== 0 && i !== 3);
    const notes = new Set<boolean>();
    for (const [i, c] of vivants.entries()) {
      const fiche = (await ficheDuChantier(c.ctx, c.id))!;
      const choisi = fonds[i % fonds.length];
      const fondId = await poserUnePhoto(c.ctx, c.id, `fond-${i}-${choisi.nom}`, choisi.octets, choisi.mime);
      const balisage = await poserUnePhoto(c.ctx, c.id, `balisage-${i}.jpg`, enLargeur, "image/jpeg");
      const croquis = i === vivants.length - 1
        ? { fond: choisi.fond, fondPhotoId: fondId, marques: [...Array.from({ length: 10 }, () => ({ t: "crayon" as const, pts: Array.from({ length: POINTS_MAX_PAR_TRAIT }, () => Math.round(hasard() * 300)) })), ...croquisAuHasard(hasard, MARQUES_MAX - 10).marques.filter((m) => m.t !== "crayon")] }
        : { ...fiche.contenu.croquis, fond: choisi.fond, fondPhotoId: fondId, marques: fiche.contenu.croquis.marques.filter((m) => i !== 0 || !estUnArbre(m)) };
      await envoyer(c.ctx, c.id, { ...fiche.contenu, arbresDangereux: "oui", arbres: [{ groupe: false, intervention: "Abattage", dangers: [], consignes: [], autres: "" }], photoIds: [fondId, balisage], croquis });
      const debut = Date.now();
      const pdf = await pdfDeLaFicheDeSecurite(c.ctx, c.id, { lire, carte: sansCarte });
      assert.ok(pdf, `${c.nom} : pas de PDF`);
      const doc = await PDFDocument.load(pdf);
      assert.ok(doc.getPageCount() >= 2, `${c.nom} : ${doc.getPageCount()} page`);
      assert.ok(Date.now() - debut < 20_000, `${c.nom} : ${Date.now() - debut} ms pour imprimer`);
      const t = texte(pdf);
      if (choisi.octets === illisible) assert.match(t, /La photo sous le croquis n’a pas pu être imprimée/, `${c.nom} : le fond illisible n'est pas signalé`);
      const arbres = croquis.marques.some(estUnArbre);
      assert.equal(t.includes("Les numéros des arbres sont ceux des arbres dangereux."), arbres, `${c.nom} : la note des numéros d'arbres ${arbres ? "manque" : "est imprimée sans arbre au croquis"}`);
      notes.add(arbres);
    }
    assert.equal(notes.size, 2, "la note des numéros n'a été lue que dans un des deux cas : le contrôle ne mesure qu'un sens");
  });

  // Sa règle du 26 décembre 2026 : « une fiche qui est signée, arrêtée, on ne
  // peut pas modifier les informations ». Le PDF relisait le chantier du jour.
  await essai("signée, la fiche est arrêtée : chantier renommé, réadressé, déplacé, client et entreprise renommés, premier devis, son PDF et la liste disent ce qui a été signé ; « Modifier » la rend au chantier du jour", async () => {
    const client = await clientsRepo.creerClient(ctxB, { nom: "Mme Pagnol" });
    const c = await chantiersRepo.creerChantier(ctxB, { nom: "Taille de la haie Pagnol", adresseChantier: "2 route de Vertou, Vertou", clientId: client.id });
    await chantiersRepo.planifierChantier(ctxB, c.id, "2027-03-02");
    await ouvrirLaFiche(ctxB, c.id);
    // Le client comme donneur d'ordre : c'est ainsi que son nom s'imprime.
    await envoyer(ctxB, c.id, { ...contenuSignable(croquisAuHasard(hasard, 12)), gps: "47.1, -1.5", donneur: "client" });
    const avant = await contexteDuChantier(ctxB, c.id);
    assert.ok(avant && avant.numeroDevis === null, "le chantier a déjà un devis : son premier devis ne mesurerait rien");
    await signerLaFiche(ctxB, c.id, { signaturePng: PNG, signataire: "Bruno" });
    const signee = (await ficheDuChantier(ctxB, c.id))!;
    assert.deepEqual(signee.chantierSigne, { chantierNom: "Taille de la haie Pagnol", numeroDevis: null, adresse: "2 route de Vertou, Vertou", datePlanifiee: "2027-03-02", entrepriseNom: "Élagage B", clientNom: "Mme Pagnol", arreteLe: signee.signeeLe!.toISOString() });

    await withEntreprise(ctxB.utilisateurId, ctxB.entrepriseId, (tx) => tx.execute(sql`UPDATE chantiers SET nom = 'Haie Pagnol (refait)', adresse_chantier = '9 rue Neuve, Clisson' WHERE id = ${c.id}`));
    await chantiersRepo.planifierChantier(ctxB, c.id, "2027-04-15");
    await clientsRepo.mettreAJourClient(ctxB, client.id, { nom: "M. Pagnol-Ricard" });
    await entreprisesRepo.mettreAJourEntreprise(ctxB, { nom: "Bocage Services" });
    await devisRepo.getOuCreerDevisBrouillon(ctxB, c.id);
    const apres = (await contexteDuChantier(ctxB, c.id))!;
    assert.deepEqual([apres.chantierNom, apres.adresse, apres.datePlanifiee, apres.client?.nom, apres.entreprise.nom], ["Haie Pagnol (refait)", "9 rue Neuve, Clisson", "2027-04-15", "M. Pagnol-Ricard", "Bocage Services"], "le chantier n'a pas changé : le cas ne mesure rien");
    assert.ok(apres.numeroDevis, "le chantier n'a toujours pas de devis : le cas ne mesure rien");

    const papier = texte((await pdfDeLaFicheDeSecurite(ctxB, c.id, { lire, carte: sansCarte }))!);
    for (const signe of ["Taille de la haie Pagnol", "2 route de Vertou, Vertou", "2 mars 2027", "Mme Pagnol", "Élagage B"]) assert.ok(papier.includes(signe), `la fiche signée n'imprime plus « ${signe} »`);
    for (const nouveau of ["Haie Pagnol (refait)", "9 rue Neuve", "15 avril 2027", "Pagnol-Ricard", "Bocage Services", apres.numeroDevis!]) assert.ok(!papier.includes(nouveau), `la fiche signée imprime « ${nouveau} », venu du chantier après sa signature`);
    const enListe = (await listerLesFichesSignees(ctxB)).find((f) => f.chantierId === c.id)!;
    assert.deepEqual([enListe.chantierNom, enListe.client], ["Taille de la haie Pagnol", "Mme Pagnol"], "la liste de Paysage montre le chantier d'aujourd'hui");
    // Sa recherche par nom la trouve sous les deux noms du client.
    for (const tape of ["pagnol", "ricard", "refait"]) assert.ok(fichesAMontrer([enListe], { periode: "2027-03", saisie: tape }).length === 1, `cherchée « ${tape} », la fiche signée ne sort pas`);
    const montre = contexteQueDitLaFiche(apres, (await ouvrirLaFiche(ctxB, c.id)));
    assert.deepEqual([montre.chantierNom, montre.datePlanifiee, montre.adresse], ["Taille de la haie Pagnol", "2027-03-02", "2 route de Vertou, Vertou"], "l'écran de la fiche signée montre le chantier d'aujourd'hui");

    const rouverte = await rouvrirLaFiche(ctxB, c.id, { memeTransmise: true });
    assert.equal(rouverte?.chantierSigne, null, "rouverte, elle garde le chantier de la signature d'avant");
    assert.ok(texte((await pdfDeLaFicheDeSecurite(ctxB, c.id, { lire, carte: sansCarte }))!).includes("Haie Pagnol (refait)"), "rouverte, elle ne suit pas le chantier du jour");
    await signerLaFiche(ctxB, c.id, { signaturePng: PNG, signataire: "Bruno" });
    assert.equal((await ficheDuChantier(ctxB, c.id))!.chantierSigne?.datePlanifiee, "2027-04-15", "re-signée, elle n'arrête pas le chantier du jour");

    // Supprimé, le chantier ne se signe plus : ni à l'écran, ni par le dépôt.
    const supprime = await chantiersRepo.creerChantier(ctxB, { nom: "Chantier supprimé avant sa signature" });
    await ouvrirLaFiche(ctxB, supprime.id);
    await chantiersRepo.supprimerChantier(ctxB, supprime.id);
    assert.equal(await signerLaFiche(ctxB, supprime.id, { signaturePng: PNG, signataire: "Bruno" }), null, "la fiche d'un chantier supprimé se signe");
    await entreprisesRepo.mettreAJourEntreprise(ctxB, { nom: "Élagage B" });
  });

  // La 0261 s'applique avant que le code d'avant cesse de servir : il « Modifie »
  // et re-signe sans toucher à ce que la signature a arrêté.
  await essai("pendant le déploiement, le code d'avant « Modifie » puis re-signe sans effacer l'arrêt : la fiche suit le chantier du jour, et un arrêt plus ancien que sa signature ne la fige pas", async () => {
    const c = await chantiersRepo.creerChantier(ctxB, { nom: "Tonte Vallée", adresseChantier: "1 chemin du Moulin, Gétigné" });
    await chantiersRepo.planifierChantier(ctxB, c.id, "2027-05-03");
    await ouvrirLaFiche(ctxB, c.id);
    await envoyer(ctxB, c.id, { ...contenuSignable(croquisAuHasard(hasard, 8)), gps: "47.0, -1.2" });
    await signerLaFiche(ctxB, c.id, { signaturePng: PNG, signataire: "Bruno" });
    const commeLeCodeDAvant = (quoi: ReturnType<typeof sql>) => withEntreprise(ctxB.utilisateurId, ctxB.entrepriseId, (tx) => tx.execute(quoi));
    await commeLeCodeDAvant(sql`UPDATE chantiers SET nom = 'Tonte Vallée (déplacée)' WHERE id = ${c.id}`);
    // Son « Modifier » : la signature part, l'arrêt reste.
    await commeLeCodeDAvant(sql`UPDATE fiches_securite SET signature_png = NULL, signataire = NULL, signee_par = NULL, signee_le = NULL WHERE chantier_id = ${c.id}`);
    assert.ok((await ficheDuChantier(ctxB, c.id))!.chantierSigne, "le cas ne mesure rien : l'arrêt est parti");
    assert.ok(texte((await pdfDeLaFicheDeSecurite(ctxB, c.id, { lire, carte: sansCarte }))!).includes("Tonte Vallée (déplacée)"), "rouverte par le code d'avant, elle imprime le chantier d'une signature retirée");
    // Sa signature : une date, et l'arrêt d'avant pas touché.
    await commeLeCodeDAvant(sql`UPDATE fiches_securite SET signature_png = ${PNG}, signataire = 'Bruno', signee_le = now() + interval '1 second' WHERE chantier_id = ${c.id}`);
    const resignee = (await ficheDuChantier(ctxB, c.id))!;
    assert.ok(resignee.signeeLe && resignee.chantierSigne && new Date(resignee.chantierSigne.arreteLe) < resignee.signeeLe, "le cas ne mesure rien : l'arrêt n'est pas plus ancien que la signature");
    assert.ok(texte((await pdfDeLaFicheDeSecurite(ctxB, c.id, { lire, carte: sansCarte }))!).includes("Tonte Vallée (déplacée)"), "re-signée par le code d'avant, elle imprime le chantier d'une autre signature");
    const enListe = (await listerLesFichesSignees(ctxB)).find((f) => f.chantierId === c.id);
    assert.equal(enListe?.chantierNom, "Tonte Vallée (déplacée)", "re-signée par le code d'avant, la liste montre le chantier d'une autre signature");
  });

  await essai("signée, son croquis gardé ne se réécrit pas : une lecture signée le laisse tel qu'il a été signé, même un repère d'avant hors de la feuille", async () => {
    const c = await chantiersRepo.creerChantier(ctxB, { nom: "Abattage du chêne" });
    await ouvrirLaFiche(ctxB, c.id);
    const signe: Croquis = { fond: "blanc", fondPhotoId: null, marques: [{ t: "abattre", x: 200, y: -40 }, { t: "acces", x: 0, y: 150, x2: 400, y2: 150 }, { t: "voie", x: 0, y: 200, x2: 400, y2: 200 }] };
    // Gardé ainsi avant le 26 décembre 2026 : le dépôt écrit ce qu'on lui donne.
    await enregistrerLaFiche(ctxB, c.id, { contenu: { ...contenuSignable(croquisVide()), croquis: signe }, etapeVue: 6, loiLue: true });
    await signerLaFiche(ctxB, c.id, { signaturePng: PNG, signataire: "Bruno" });
    const garde = async () => (await withEntreprise(ctxB.utilisateurId, ctxB.entrepriseId, (tx) => tx.select({ contenu: fichesSecurite.contenu }).from(fichesSecurite).where(eq(fichesSecurite.chantierId, c.id))))[0]!.contenu as ContenuFiche;
    const lue = await completerLaFicheSignee(ctxB, c.id, (contenu) => ({ ...contenu, lectures: [{ nom: "Kévin", png: PNG, le: new Date().toISOString() }] }));
    assert.ok(lue, "la lecture signée n'a pas été écrite");
    assert.deepEqual((await garde()).croquis, signe, "une lecture signée a réécrit le croquis de la fiche signée");
    assert.deepEqual((await garde()).lectures.map((l) => l.nom), ["Kévin"]);
    assert.deepEqual((await ficheDuChantier(ctxB, c.id))!.contenu.croquis.marques[0], { t: "abattre", x: 200, y: 0 }, "montré, le repère d'avant reste hors de la feuille, rogné à l'aperçu et au PDF");
  });

  await essai("une tuile de carte illisible ne laisse pas un trou muet : le crédit dit la carte incomplète", async () => {
    const c = chantiers[7];
    const fiche = (await ficheDuChantier(c.ctx, c.id))!;
    await envoyer(c.ctx, c.id, { ...fiche.contenu, gps: "48.99, 1.71" });
    const tuile = new Uint8Array(await sharp({ create: { width: 256, height: 256, channels: 3, background: { r: 200, g: 210, b: 190 } } }).png().toBuffer());
    const carte = (illisible: boolean) => async () => ({ largeur: 640, hauteur: 250, tuiles: [{ gauche: 0, haut: 0, octets: tuile, mime: "image/png" }, { gauche: 256, haut: 0, octets: illisible ? new Uint8Array([1, 2, 3]) : tuile, mime: "image/png" }] });
    const entiere = texte((await pdfDeLaFicheDeSecurite(c.ctx, c.id, { lire, carte: carte(false) }))!);
    assert.ok(entiere.includes("Carte IGN") && !entiere.includes("Carte IGN incomplète"), "la carte entière n'a pas son crédit, ou se dit incomplète");
    assert.ok(texte((await pdfDeLaFicheDeSecurite(c.ctx, c.id, { lire, carte: carte(true) }))!).includes("Carte IGN incomplète"), "une tuile manque sans que la feuille le dise");
  });

  await essai("imprimé, ce qui est posé au bord de la feuille est rogné à son cadre : rien de rouge autour, du rouge dedans", async () => {
    const c = chantiers[5];
    const bleu = new Uint8Array(await sharp({ create: { width: 400, height: 300, channels: 3, background: BLEU } }).png().toBuffer());
    const fondId = await poserUnePhoto(c.ctx, c.id, "bleu.png", bleu, "image/png");
    const W = LARGEUR_DU_CROQUIS, H = HAUTEUR_DU_CROQUIS;
    const marques: Marque[] = [];
    for (const [x, y] of [[0, 0], [W, 0], [0, H], [W, H], [W / 2, 0], [W / 2, H], [0, H / 2], [W, H / 2]] as const) {
      marques.push({ t: "danger", x, y, mot: "Bord" }, { t: "abattre", x, y });
    }
    marques.push({ t: "ligne", x: 0, y: 0, x2: W, y2: 0 }, { t: "ligne", x: 0, y: H, x2: W, y2: H });
    await envoyer(c.ctx, c.id, { ...contenuVide(), photoIds: [fondId], croquis: { fond: "photo", fondPhotoId: fondId, marques } });
    const pdf = await pdfDeLaFicheDeSecurite(c.ctx, c.id, { lire, carte: sansCarte });
    assert.ok(pdf);
    const mesure = await rougesAutourDuCroquis(pdf);
    assert.ok(mesure, "aucune page ne porte la photo bleue sous le croquis : le contrôle ne mesure rien");
    assert.ok(mesure.cadre.x1 - mesure.cadre.x0 > 150, `le croquis mesure ${mesure.cadre.x1 - mesure.cadre.x0} px : le contrôle ne mesure rien`);
    assert.ok(mesure.dedans > 200, `${mesure.dedans} pixels rouges dans le croquis : les repères ne sont pas peints`);
    assert.equal(mesure.autour, 0, `${mesure.autour} pixels rouges hors du cadre du croquis (${mesure.page})`);
  });

  await pool.end();
  console.log(echecs === 0 ? "\n✅ Le croquis tient en base et sur le papier." : `\n❌ ${echecs} cas en échec (graine ${GRAINE}).`);
  process.exit(echecs === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
