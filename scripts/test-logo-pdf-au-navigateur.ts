import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { build } from "esbuild";
import { chromium, type Page } from "playwright";
import { PDFDocument, rgb } from "pdf-lib";
import { cheminDuNavigateur } from "./_navigateur.mjs";
import { protegerContreModification } from "../src/server/pdf/proteger-pdf";

/**
 * **SON LOGO EN PDF, PEINT PAR LE TÉLÉPHONE** — sa demande du 8 décembre 2026 :
 * *« pouvoir importer en PDF et pouvoir aller dans Fichiers, même pour le
 * logo »*.
 *
 * `logoPret` (`src/components/atlas/logo-pret.ts`) peint la première page avec
 * pdf.js, puis la recadre sur ce qui est dessiné. Les règles se tiennent sans
 * navigateur (`test-logo-depuis-un-pdf.ts`) ; la PEINTURE, elle, ne se prouve
 * qu'avec une vraie toile et le vrai fil de travail de pdf.js — chargé ici par
 * la même entrée que l'application (`pdfjs-dist/webpack.mjs`).
 *
 * Ni serveur, ni base : la page est servie par le navigateur lui-même.
 *
 *   npx tsx scripts/test-logo-pdf-au-navigateur.ts
 */

const RACINE = path.join(__dirname, "..");
const ORIGINE = "http://logo.essai";

let echecs = 0;
async function cas(nom: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}`);
    console.log(`    ${(e as Error).message}`);
  }
}

/** Un A4 vide, avec un logo (un pavé vert de 150 × 50 points) dans son coin haut gauche. */
async function a4AvecUnLogoDansLeCoin(fondBlanc: boolean): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([595, 842]);
  if (fondBlanc) page.drawRectangle({ x: 0, y: 0, width: 595, height: 842, color: rgb(1, 1, 1) });
  page.drawRectangle({ x: 40, y: 752, width: 150, height: 50, color: rgb(0.2, 0.31, 0.23) });
  return doc.save();
}

/** Le logo d'Atelier Démo, imprimé en PDF par le navigateur, comme un graphiste l'exporterait. */
async function logoDemoEnPdf(page: Page): Promise<Uint8Array> {
  const svg = readFileSync(path.join(RACINE, "appli/scripts/logo-a-sa-place/logo-demo.svg"), "utf8");
  await page.setContent(`<html><body style="margin:0;background:transparent">${svg}</body></html>`);
  return page.pdf({ format: "A4", printBackground: false });
}

type Sortie = { ok: true; type: string; octets: number; largeur: number; hauteur: number; coin: number[]; meme: boolean } | { ok: false; raison: string };

/** `logoPret` joué dans la page, sur un fichier fabriqué ici. */
function jouer(page: Page, octets: Uint8Array, nom: string, type: string): Promise<Sortie> {
  return page.evaluate(
    async ({ donnees, nom, type }) => {
      const fichier = new File([new Uint8Array(donnees)], nom, { type });
      const r = await (window as unknown as { logoPret: (f: File) => Promise<{ ok: true; logo: File } | { ok: false; raison: string }> }).logoPret(fichier);
      if (!r.ok) return { ok: false as const, raison: r.raison };
      const image = await createImageBitmap(r.logo);
      const toile = document.createElement("canvas");
      toile.width = image.width;
      toile.height = image.height;
      const ctx = toile.getContext("2d")!;
      ctx.drawImage(image, 0, 0);
      return {
        ok: true as const,
        type: r.logo.type,
        octets: r.logo.size,
        largeur: image.width,
        hauteur: image.height,
        coin: Array.from(ctx.getImageData(0, 0, 1, 1).data),
        meme: r.logo === fichier,
      };
    },
    { donnees: Array.from(octets), nom, type }
  );
}

async function eprouver() {
  const paquet = await build({
    stdin: {
      // `photoDeTelephone` : une image qui se compresse comme une photo (des
      // dégradés et du grain), et non comme un aplat qui tiendrait en 50 Ko.
      contents: `import { logoPret } from "@/components/atlas/logo-pret"; window.logoPret = logoPret;
        import { preparerLeDocument } from "@/components/atlas/photo-du-devis"; window.preparerLeDocument = preparerLeDocument;
        window.photoDeTelephone = (largeur, hauteur, type) => {
          const toile = document.createElement("canvas");
          toile.width = largeur;
          toile.height = hauteur;
          const ctx = toile.getContext("2d");
          const pixels = ctx.createImageData(largeur, hauteur);
          let graine = 7;
          for (let i = 0; i < pixels.data.length; i += 4) {
            const x = (i / 4) % largeur, y = Math.floor(i / 4 / largeur);
            graine = (graine * 1103515245 + 12345) & 0x7fffffff;
            const grain = (graine % 48) - 24;
            pixels.data[i] = 90 + (x / largeur) * 120 + grain;
            pixels.data[i + 1] = 110 + (y / hauteur) * 90 + grain;
            pixels.data[i + 2] = 70 + grain;
            pixels.data[i + 3] = 255;
          }
          ctx.putImageData(pixels, 0, 0);
          return new Promise((resolve) => toile.toBlob((b) => resolve(new File([b], type === "image/png" ? "logo.png" : "IMG_5485.jpeg", { type })), type, 0.95));
        };`,
      loader: "ts",
      resolveDir: RACINE,
    },
    bundle: true,
    write: false,
    format: "esm",
    tsconfig: path.join(RACINE, "tsconfig.json"),
    define: { "process.env.NODE_ENV": '"development"' },
    logLevel: "silent",
  });
  // Le paquet sert ses morceaux (l'import à l'appui de pdf.js), et le fil de
  // travail se demande à côté du script, comme dans l'application.
  const fil = readFileSync(path.join(RACINE, "node_modules/pdfjs-dist/build/pdf.worker.mjs"));

  const navigateur = await chromium.launch({ executablePath: cheminDuNavigateur() });
  try {
    const contexte = await navigateur.newContext();
    const imprimante = await contexte.newPage();
    const logoDemo = await logoDemoEnPdf(imprimante);

    const page = await contexte.newPage();
    const erreurs: string[] = [];
    page.on("pageerror", (e) => erreurs.push(e.message));
    await page.route(`${ORIGINE}/**`, (route) => {
      const url = new URL(route.request().url());
      if (url.pathname === "/") {
        return route.fulfill({ contentType: "text/html", body: `<!doctype html><script type="module" src="/paquet.js"></script>` });
      }
      if (url.pathname === "/paquet.js") return route.fulfill({ contentType: "text/javascript", body: paquet.outputFiles[0].text });
      if (url.pathname.endsWith("/pdf.worker.mjs")) return route.fulfill({ contentType: "text/javascript", body: fil });
      return route.fulfill({ status: 404, body: "" });
    });
    await page.goto(`${ORIGINE}/`);
    await page.waitForFunction(() => "logoPret" in window, null, { timeout: 15_000 });

    await cas("un logo dans le coin d'un A4 transparent : recadré sur lui, fond transparent", async () => {
      const r = await jouer(page, await a4AvecUnLogoDansLeCoin(false), "Logo.pdf", "application/pdf");
      assert.ok(r.ok, r.ok ? "" : r.raison);
      if (!r.ok) return;
      assert.equal(r.type, "image/png");
      // 150 × 50 points : trois pour un, marge comprise.
      assert.ok(Math.abs(r.largeur / r.hauteur - 3) < 0.15, `recadré de travers : ${r.largeur} × ${r.hauteur}`);
      assert.ok(r.largeur > 500, `trop petit pour un devis net : ${r.largeur} pixels`);
      assert.equal(r.coin[3], 0, "le coin, hors du logo, n'est pas transparent : un rectangle blanc sur un fond crème");
    });

    await cas("un A4 PEINT EN BLANC : recadré quand même sur le logo", async () => {
      const r = await jouer(page, await a4AvecUnLogoDansLeCoin(true), "Logo.pdf", "application/pdf");
      assert.ok(r.ok, r.ok ? "" : r.raison);
      if (!r.ok) return;
      assert.ok(Math.abs(r.largeur / r.hauteur - 3) < 0.15, `la page blanche est restée : ${r.largeur} × ${r.hauteur}`);
    });

    await cas("un vrai logo exporté en PDF garde sa forme, sous 1,5 Mo", async () => {
      const r = await jouer(page, logoDemo, "Atelier Démo.pdf", "application/pdf");
      assert.ok(r.ok, r.ok ? "" : r.raison);
      if (!r.ok) return;
      assert.ok(r.octets <= 1_500_000, `${r.octets} octets : le serveur le refuserait`);
      // Le dessin du logo tient dans 480 × 300 : il est plus large que haut.
      assert.ok(r.largeur > r.hauteur, `recadré de travers : ${r.largeur} × ${r.hauteur}`);
      assert.ok(r.largeur < 2001 && r.hauteur < 2001);
    });

    await cas("un PDF protégé contre la modification se peint quand même", async () => {
      const protege = await protegerContreModification(await a4AvecUnLogoDansLeCoin(false));
      const r = await jouer(page, protege, "Logo.pdf", "application/pdf");
      assert.ok(r.ok, r.ok ? "" : r.raison);
    });

    await cas("un PDF tiré de « Fichiers » SANS type se reconnaît à son nom", async () => {
      const r = await jouer(page, await a4AvecUnLogoDansLeCoin(false), "Logo.pdf", "");
      assert.ok(r.ok, r.ok ? "" : r.raison);
    });

    await cas("une première page vide est refusée en le disant", async () => {
      const doc = await PDFDocument.create();
      doc.addPage();
      const r = await jouer(page, await doc.save(), "vide.pdf", "application/pdf");
      assert.equal(r.ok, false);
      if (!r.ok) assert.match(r.raison, /vide/);
    });

    await cas("un PDF qui ne s'ouvre pas est refusé en le disant", async () => {
      const r = await jouer(page, new TextEncoder().encode("%PDF-1.7 abîmé"), "Logo.pdf", "application/pdf");
      assert.equal(r.ok, false);
      if (!r.ok) assert.match(r.raison, /ne s'ouvre pas/);
    });

    // Seul le fichier refusé par pdf.js est « un PDF qui ne s'ouvre pas » : une
    // peinture ratée sur ce téléphone remonte telle quelle (`PdfQuiNeSOuvrePas`).
    await cas("une page que ce téléphone ne sait pas peindre n'est pas prise pour un PDF abîmé", async () => {
      const octets = await a4AvecUnLogoDansLeCoin(false);
      const r = await page.evaluate(async (donnees) => {
        const proto = CanvasRenderingContext2D.prototype;
        const avant = proto.fill;
        proto.fill = function () {
          throw new Error("peinture impossible");
        };
        try {
          const fichier = new File([new Uint8Array(donnees)], "Logo.pdf", { type: "application/pdf" });
          const sortie = await (window as unknown as { logoPret: (f: File) => Promise<{ ok: true } | { ok: false; raison: string }> }).logoPret(fichier);
          return { leve: null, sortie: sortie.ok ? "pris" : sortie.raison };
        } catch (err) {
          return { leve: err instanceof Error ? err.message : String(err), sortie: null };
        } finally {
          proto.fill = avant;
        }
      }, Array.from(octets));
      assert.equal(r.sortie, null, `une peinture ratée s'est dite « ${r.sortie} »`);
      assert.match(r.leve ?? "", /peinture impossible/);
    });

    /**
     * SA PHOTO EN FOND DE PAGE (14 décembre 2026) : *« j'ai essayé de mettre
     * cette photo et plusieurs photos que j'avais dans mes fichiers en fond de
     * page, et il veut pas »*. Une photo de téléphone pèse deux à cinq Mo ;
     * `logoPret` la laissait partir telle quelle vers `refusDuLogo`, qui la
     * refuse au-delà de 1,5 Mo. Un artisan ne sait pas réduire une photo sur
     * son téléphone : c'est au téléphone de le faire, comme pour un PDF.
     */
    await cas("une photo de téléphone de plus de 1,5 Mo part réduite, en JPEG, sous 1,5 Mo", async () => {
      const r = await page.evaluate(async () => {
        const photo = await (window as unknown as { photoDeTelephone: (l: number, h: number, type: string) => Promise<File> }).photoDeTelephone(4032, 3024, "image/jpeg");
        const sortie = await (window as unknown as { logoPret: (f: File) => Promise<{ ok: true; logo: File } | { ok: false; raison: string }> }).logoPret(photo);
        if (!sortie.ok) return { ok: false as const, raison: sortie.raison, avant: photo.size };
        const image = await createImageBitmap(sortie.logo);
        return { ok: true as const, avant: photo.size, type: sortie.logo.type, octets: sortie.logo.size, largeur: image.width, hauteur: image.height };
      });
      assert.ok(r.avant > 1_500_000, `la photo d'essai pèse ${r.avant} octets : elle ne reproduit pas sa photo`);
      assert.ok(r.ok, r.ok ? "" : r.raison);
      if (!r.ok) return;
      assert.equal(r.type, "image/jpeg", "une photo réencodée en PNG pèserait cinq fois plus");
      assert.ok(r.octets <= 1_500_000, `${r.octets} octets : le serveur la refuserait`);
      assert.ok(Math.abs(r.largeur / r.hauteur - 4 / 3) < 0.01, `déformée : ${r.largeur} × ${r.hauteur}`);
      assert.ok(r.largeur === 2000, `${r.largeur} pixels de large : 2 000, la finesse d'un logo tiré d'un PDF`);
    });

    await cas("un PNG trop lourd part réduit, et reste un PNG (sa transparence)", async () => {
      const r = await page.evaluate(async () => {
        const png = await (window as unknown as { photoDeTelephone: (l: number, h: number, type: string) => Promise<File> }).photoDeTelephone(2400, 2400, "image/png");
        const sortie = await (window as unknown as { logoPret: (f: File) => Promise<{ ok: true; logo: File } | { ok: false; raison: string }> }).logoPret(png);
        if (!sortie.ok) return { ok: false as const, raison: sortie.raison, avant: png.size };
        return { ok: true as const, avant: png.size, type: sortie.logo.type, octets: sortie.logo.size };
      });
      assert.ok(r.avant > 1_500_000, `le PNG d'essai pèse ${r.avant} octets`);
      assert.ok(r.ok, r.ok ? "" : r.raison);
      if (!r.ok) return;
      assert.equal(r.type, "image/png");
      assert.ok(r.octets <= 1_500_000, `${r.octets} octets : le serveur le refuserait`);
    });

    await cas("un PNG part tel quel, et un WebP reste refusé comme avant", async () => {
      const pixel = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
      const png = await jouer(page, pixel, "logo.png", "image/png");
      assert.ok(png.ok && png.meme, "le PNG a été retouché");
      const webp = await jouer(page, pixel, "logo.webp", "image/webp");
      assert.equal(webp.ok, false);
    });

    // La même peinture sert « Photographier mon devis » (`premiere-page.ts`) :
    // un devis en PDF part tel quel, sa première page peinte sur du blanc.
    await cas("un devis en PDF donné à la photo part tel quel, sa page peinte sur du blanc à 1 600 pixels, le logo dedans", async () => {
      const devis = await a4AvecUnLogoDansLeCoin(false);
      const r = await page.evaluate(async (donnees) => {
        const fichier = new File([new Uint8Array(donnees)], "devis.pdf", { type: "application/pdf" });
        const prepare = await (
          window as unknown as {
            preparerLeDocument: (f: File) => Promise<{
              envoi: File;
              page: { data: Uint8ClampedArray; largeur: number; hauteur: number } | null;
              montree: { fichier: File; largeur: number; hauteur: number } | null;
            }>;
          }
        ).preparerLeDocument(fichier);
        const p = prepare.page;
        const m = prepare.montree;
        const montree = m && { type: m.fichier.type, largeur: m.largeur, hauteur: m.hauteur, estLEnvoi: m.fichier === prepare.envoi };
        if (!p) return { meme: prepare.envoi === fichier, largeur: 0, hauteur: 0, coin: [], logo: [], montree };
        // Le logo, de 40 à 190 points en largeur et de 40 à 90 points depuis le haut
        // (pas de fonction nommée ici : la page ne connaît pas l'aide que tsx y glisserait).
        const echelle = p.hauteur / 842;
        const auLogo = (Math.round(65 * echelle) * p.largeur + Math.round(100 * echelle)) * 4;
        const auCoin = (2 * p.largeur + 2) * 4;
        return {
          meme: prepare.envoi === fichier,
          largeur: p.largeur,
          hauteur: p.hauteur,
          coin: Array.from(p.data.slice(auCoin, auCoin + 4)),
          logo: Array.from(p.data.slice(auLogo, auLogo + 4)),
          montree,
        };
      }, Array.from(devis));
      assert.equal(r.meme, true, "le PDF n'est pas parti tel quel");
      assert.equal(r.hauteur, 1600, "le grand côté n'est pas à 1 600 pixels");
      assert.equal(r.largeur, Math.ceil((595 * 1600) / 842));
      assert.deepEqual(r.coin, [255, 255, 255, 255], "le papier n'est pas blanc");
      assert.deepEqual(r.logo.slice(0, 3), [51, 79, 59], "le logo n'est pas peint");
      // L'étape « Lu » montre cette page : en JPEG, à sa taille, à part du PDF qui part.
      assert.deepEqual(r.montree, { type: "image/jpeg", largeur: r.largeur, hauteur: r.hauteur, estLEnvoi: false }, "la page montrée n'est pas celle du PDF");
    });

    await cas("une photo de son devis : la page montrée est celle qui part, à sa taille", async () => {
      const r = await page.evaluate(async () => {
        const w = window as unknown as {
          photoDeTelephone: (l: number, h: number, type: string) => Promise<File>;
          preparerLeDocument: (f: File) => Promise<{ envoi: File; page: { largeur: number; hauteur: number } | null; montree: { fichier: File; largeur: number; hauteur: number } | null }>;
        };
        const prepare = await w.preparerLeDocument(await w.photoDeTelephone(1200, 1600, "image/jpeg"));
        const m = prepare.montree;
        return {
          page: prepare.page && { largeur: prepare.page.largeur, hauteur: prepare.page.hauteur },
          montree: m && { largeur: m.largeur, hauteur: m.hauteur, estLEnvoi: m.fichier === prepare.envoi },
        };
      });
      assert.ok(r.page, "la photo n'a pas été peinte");
      assert.deepEqual(r.montree, { ...r.page, estLEnvoi: true }, "la page montrée n'est pas la photo qui part");
    });

    assert.deepEqual(erreurs, [], `la page a levé : ${erreurs.join(" ; ")}`);
  } finally {
    await navigateur.close();
  }
}

eprouver()
  .then(() => {
    console.log("");
    console.log(`Logo en PDF, au navigateur — ${echecs} échec(s).`);
    process.exit(echecs > 0 ? 1 : 0);
  })
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
