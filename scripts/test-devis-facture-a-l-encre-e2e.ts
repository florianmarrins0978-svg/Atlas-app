/**
 * ─── LE DEVIS ET LA FACTURE S'ÉCRIVENT À L'ENCRE, RIEN EN GRIS ─────────────
 *
 * Sa demande du 17 décembre 2026 : *« pour la facture et le devis il faut que
 * tout soit écrit en noir minimum rien en gris si c pas le cas il faut
 * corriger »*.
 *
 * La suite ouvre, sous le compte de démonstration, les écrans où le devis et
 * la facture s'écrivent ou se lisent : le devis à écrire, le devis parti, la
 * facture et ses écrans (la corriger, le paiement, l'avoir, l'impayé), les
 * pages que le client ouvre par son lien (lien périmé compris), l'aperçu du
 * PDF, et la miniature du devis dans les Réglages. Le bandeau de mise en
 * forme, monté hors de l'écran (un portail sur `body`), se lit aussi, ouvert
 * du doigt sur une description.
 *
 * Ce qu'elle lit est ce que le navigateur PEINT (`getComputedStyle`), jamais
 * le code : la couleur de chaque texte, fondue dans son opacité et posée sur
 * son fond réel. Un gris se reconnaît par la règle des documents du
 * comptable (`estGris`, `_couleurs-du-texte-pdf.ts`), la même pour le papier
 * et l'écran : deux règles du gris finiraient par diverger.
 *
 * Ce qui n'est PAS du gris, et ce qu'elle laisse donc passer :
 * - l'accent de l'appli (le vert pin, `colors.rust`) : une couleur, presque
 *   l'encre, que la règle des documents prendrait pour un gris ;
 * - l'or et les couleurs de signal (brouillon, envoyée, à régler) ;
 * - un texte clair posé sur un aplat (un bouton plein) ;
 * - un bouton éteint (`disabled`) : en noir, il aurait l'air d'appuyable ;
 * - la barre du bas, qui n'est pas la pièce : elle est la même partout.
 *
 * Et l'exemple d'une case vide garde son gris, celui qu'il a partout ailleurs
 * dans l'appli : sa réponse du 18 décembre 2026, *« ils doivent rester
 * pâle »*. La suite le mesure en retirant la règle de la pièce : chaque
 * exemple doit se peindre pareil avec et sans elle (`exemplesQuiChangent`).
 *
 * **Sait échouer** : sur le code d'avant, chaque écran rougit en nommant ses
 * textes gris (« Qté », « Prix unitaire HT », « Total HT »…).
 */
import assert from "node:assert/strict";
import { eq } from "drizzle-orm";
import type { Page } from "playwright";
import { lancerNavigateur } from "./e2e-browser";
import { pool, db } from "../src/server/db/client";
import { users, membresEntreprise } from "../src/server/db/schema";
import * as clientsRepo from "../src/server/repositories/clients";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as devisRepo from "../src/server/repositories/devis";
import * as prixRepo from "../src/server/repositories/lignes-prix";
import { ajouterLigneDeFacture, emettreFacture, majLigneDeFacture, terminerChantier } from "../src/server/repositories/factures";
import { creerEnvoi } from "../src/server/repositories/envois-devis";
import { creerEnvoiFacture } from "../src/server/repositories/envois-factures";
import { faireUnAvoir } from "../src/server/repositories/avoirs";
import { versJourIso, ajouterJours } from "../src/lib/disponibilites";
import { colors } from "../src/lib/design-tokens";
import { adresseDeLaVisionneuse, visionneuseDeLaFacture } from "../src/lib/visionneuse-pdf";
import { estGris } from "./_couleurs-du-texte-pdf";
import { ADRESSE } from "./_adresse";

const BASE = ADRESSE;
let echecs = 0;
async function cas(nom: string, verifier: () => Promise<void>) {
  try {
    await verifier();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

/** « var(--atlas-rust, #2f3b2f) » → « #2f3b2f » : la valeur peinte sans charte posée. */
const repli = (jeton: string) => (jeton.match(/#[0-9a-f]{6}/i)?.[0] ?? jeton).toLowerCase();
/** L'accent de l'appli : une couleur, pas un gris (voir l'en-tête). */
const ACCENTS = [repli(colors.rust), repli(colors.rustDeep)];

type Texte = { texte: string; couleur: string; italique: boolean; exemple: boolean };

/**
 * Chaque texte visible de la page (ou du seul `portee`), avec la couleur que
 * l'œil reçoit : la teinte du texte fondue dans son opacité, sur le premier
 * fond opaque derrière lui. Les exemples des cases vides et les valeurs des
 * cases remplies en font partie.
 *
 * **Écrit en chaîne, jamais en fonction** : `tsx` nomme les fonctions avec
 * un auxiliaire `__name` qui n'existe pas dans la page, et l'évaluation y
 * tomberait sur « __name is not defined » (`e2e-browser.ts`, même raison).
 */
const RELEVE_DANS_LA_PAGE = `(function (portee) {
  var racine = portee ? document.querySelector(portee) : document.body;
  if (!racine) return [];
  // Une couleur se lit en la peignant sur une toile d'un pixel : le
  // navigateur rend aussi \`oklab(…)\` et \`color-mix(…)\` (l'exemple d'une
  // case sans règle à elle, \`preflight.css\` de Tailwind), que la lecture
  // de ses seuls chiffres prenait pour du noir. Une couleur que la toile
  // refuse fait tomber la mesure plutôt que de passer pour du noir.
  var toile = document.createElement("canvas");
  toile.width = 1; toile.height = 1;
  var pinceau = toile.getContext("2d", { willReadFrequently: true });
  function rgba(s) {
    pinceau.clearRect(0, 0, 1, 1);
    pinceau.fillStyle = "#010203";
    pinceau.fillStyle = s;
    if (pinceau.fillStyle === "#010203" && !/^#010203$/i.test(s)) throw new Error("couleur illisible : " + s);
    pinceau.fillRect(0, 0, 1, 1);
    var d = pinceau.getImageData(0, 0, 1, 1).data;
    return { r: d[0], g: d[1], b: d[2], a: d[3] / 255 };
  }
  function lum(v) { v = v / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
  function L(c) { return 0.2126 * lum(c.r) + 0.7152 * lum(c.g) + 0.0722 * lum(c.b); }
  function hexa(c) { return "#" + [c.r, c.g, c.b].map(function (v) { return Math.round(v).toString(16).padStart(2, "0"); }).join(""); }
  function opacite(el) { var op = 1; for (var e = el; e; e = e.parentElement) op *= Number(getComputedStyle(e).opacity); return op; }
  function fondDe(el) {
    for (var e = el; e; e = e.parentElement) { var f = rgba(getComputedStyle(e).backgroundColor); if (f.a > 0.5) return f; }
    return { r: 255, g: 255, b: 255, a: 1 };
  }
  function ecarte(el) {
    return !!el.closest(".atlas-nav-basse") || !!el.closest("svg") || !!el.closest(":disabled, [aria-disabled='true']");
  }
  // Un texte plus clair que son fond est posé sur un aplat : ce n'est pas
  // un gris sur la page, c'est l'écriture d'un bouton plein.
  function peint(el, couleur, enPlus) {
    var c = rgba(couleur); var fond = fondDe(el); var a = c.a * opacite(el) * enPlus;
    var vu = { r: c.r * a + fond.r * (1 - a), g: c.g * a + fond.g * (1 - a), b: c.b * a + fond.b * (1 - a) };
    return L(vu) > L(fond) ? null : hexa(vu);
  }
  var sortie = []; var vus = new Set();
  var marche = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT);
  for (var n = marche.nextNode(); n; n = marche.nextNode()) {
    var texte = (n.textContent || "").replace(/\\s+/g, " ").trim();
    var el = n.parentElement;
    if (!texte || !el || vus.has(el) || ecarte(el)) continue;
    vus.add(el);
    var cs = getComputedStyle(el); var boite = el.getBoundingClientRect();
    if (cs.visibility === "hidden" || boite.width === 0 || boite.height === 0 || opacite(el) === 0) continue;
    var couleur = peint(el, cs.color, 1);
    // L'exemple de la description n'est pas un \`::placeholder\` : la case
    // est mise en forme, et son exemple est un texte posé dessus.
    var exemple = !!el.closest('[data-atlas="exemple-de-la-description"]');
    if (couleur) sortie.push({ texte: texte.slice(0, 60), couleur: couleur, italique: cs.fontStyle === "italic", exemple: exemple });
  }
  racine.querySelectorAll("input, textarea, select").forEach(function (champ) {
    if (["checkbox", "radio", "hidden", "file", "range", "color"].indexOf(champ.type) >= 0 || ecarte(champ)) return;
    var boite = champ.getBoundingClientRect();
    if (boite.width === 0 || boite.height === 0 || opacite(champ) === 0) return;
    if (champ.value) {
      var c1 = peint(champ, getComputedStyle(champ).color, 1);
      if (c1) sortie.push({ texte: String(champ.value).slice(0, 60), couleur: c1, italique: false, exemple: false });
    } else if (champ.placeholder) {
      var ph = getComputedStyle(champ, "::placeholder");
      var c2 = peint(champ, ph.color, Number(ph.opacity || 1));
      if (c2) sortie.push({ texte: champ.placeholder.slice(0, 60), couleur: c2, italique: ph.fontStyle === "italic", exemple: true });
    }
  });
  return sortie;
})`;

async function textesPeints(page: Page, portee: string | null = null): Promise<Texte[]> {
  return (await page.evaluate(`${RELEVE_DANS_LA_PAGE}(${JSON.stringify(portee)})`)) as Texte[];
}

/**
 * Les textes gris d'un relevé, en une ligne chacun ; vide quand tout est à
 * l'encre. L'exemple d'une case vide n'en est pas : il garde son gris, et
 * c'est `exemplesQuiChangent` qui le tient.
 */
function gris(releve: Texte[]): string[] {
  return releve
    .filter((t) => !t.exemple && estGris(t.couleur) && !ACCENTS.includes(t.couleur))
    .map((t) => `« ${t.texte} » en ${t.couleur}`);
}

/**
 * Les exemples des cases vides qui ne se peignent pas, sur la pièce, comme
 * hors d'elle. La mesure relève les exemples, retire la règle de la pièce
 * (`.atlas-a-l-encre`, posée par `PieceALEncre`), les relève de nouveau, puis
 * la remet. Hors de la pièce, l'exemple a le gris de sa case, celui qu'il
 * avait avant la règle : c'est ce gris qu'il demande, et deux couleurs écrites
 * ici à la main auraient vieilli avec la charte.
 */
async function exemplesQuiChangent(page: Page, portee: string | null = null): Promise<{ lus: number; ecarts: string[] }> {
  const dedans = (await textesPeints(page, portee)).filter((t) => t.exemple);
  await page.evaluate(
    `document.querySelectorAll(".atlas-a-l-encre").forEach(function (e) { e.classList.remove("atlas-a-l-encre"); e.setAttribute("data-piece-retiree", ""); })`
  );
  const dehors = (await textesPeints(page, portee)).filter((t) => t.exemple);
  await page.evaluate(
    `document.querySelectorAll("[data-piece-retiree]").forEach(function (e) { e.classList.add("atlas-a-l-encre"); e.removeAttribute("data-piece-retiree"); })`
  );
  assert.deepEqual(
    dedans.map((t) => t.texte),
    dehors.map((t) => t.texte),
    "les exemples relevés avec et sans la règle de la pièce ne sont pas les mêmes : la mesure ne compare rien"
  );
  const ecarts = dedans
    .map((t, i) => [t, dehors[i]] as const)
    .filter(([d, h]) => d.couleur !== h.couleur || d.italique !== h.italique)
    .map(([d, h]) => `« ${d.texte} » en ${d.couleur}${d.italique ? " italique" : ""} sur la pièce, en ${h.couleur}${h.italique ? " italique" : ""} ailleurs`);
  return { lus: dedans.length, ecarts };
}

/** Un relevé vide ne prouve rien : il faut du texte, et de l'encre parmi lui. */
function relevePlein(releve: Texte[], minimum: number) {
  assert.ok(releve.length >= minimum, `seulement ${releve.length} textes relevés : l'écran n'était pas posé`);
  assert.ok(
    releve.some((t) => t.couleur === repli(colors.ink)),
    "aucun texte à l'encre relevé : la mesure ne lit pas ce qu'elle croit"
  );
}

async function ouvrir(page: Page, chemin: string) {
  await page.goto(`${BASE}${chemin}`, { waitUntil: "networkidle" });
  await page.waitForFunction(() => !document.body.innerText.includes("CHARGEMENT"), null, { timeout: 20_000 }).catch(() => {});
  await page.waitForTimeout(400);
}

async function main() {
  const [demo] = await db.select().from(users).where(eq(users.email, "demo@atlas.local")).limit(1);
  if (!demo) throw new Error("le compte de démonstration est absent : la base n'est pas amorcée");
  const [m] = await db
    .select({ e: membresEntreprise.entrepriseId })
    .from(membresEntreprise)
    .where(eq(membresEntreprise.utilisateurId, demo.id))
    .limit(1);
  const ctx = { utilisateurId: demo.id, entrepriseId: m!.e };
  const suffixe = Date.now();

  // Un devis à écrire : deux lignes, sans prix pour l'une (l'exemple « 0,00 »).
  const clientA = await clientsRepo.creerClient(ctx, { nom: `Encre devis ${suffixe}`, telephone: "06 79 98 45 14" });
  const chantierA = await chantiersRepo.creerChantier(ctx, { nom: `Encre devis ${suffixe}`, clientId: clientA.id, adresseChantier: "10 rue des Lilas, Nantes" });
  await prixRepo.ajouterLignePrix(ctx, chantierA.id, "Taille de la haie", "450.00");
  await prixRepo.ajouterLignePrix(ctx, chantierA.id, "Évacuation des déchets verts", "250.00");
  // Une ligne sans description : sa case montre son exemple.
  await prixRepo.ajouterLignePrix(ctx, chantierA.id, "", "90.00");
  await devisRepo.getOuCreerDevisBrouillon(ctx, chantierA.id);

  // Une facture d'un devis parti, en brouillon, avec un travail en plus ; et
  // le lien que le client du devis ouvre.
  const clientB = await clientsRepo.creerClient(ctx, { nom: `Encre facture ${suffixe}`, telephone: "06 79 98 45 14" });
  const chantierB = await chantiersRepo.creerChantier(ctx, { nom: `Encre facture ${suffixe}`, clientId: clientB.id, adresseChantier: "10 rue des Lilas, Nantes" });
  await prixRepo.ajouterLignePrix(ctx, chantierB.id, "Tonte de la pelouse", "300.00");
  await prixRepo.ajouterLignePrix(ctx, chantierB.id, "Taille de la haie", "450.00");
  const devisB = await devisRepo.getOuCreerDevisBrouillon(ctx, chantierB.id);
  await devisRepo.envoyerDevis(ctx, devisB.id);
  const maintenant = new Date();
  const envoiDevis = await creerEnvoi(
    ctx,
    {
      chantierId: chantierB.id,
      devisId: devisB.id,
      canal: "sms",
      datesProposees: [5, 9].map((n) => versJourIso(ajouterJours(maintenant, n))),
      contenuDevis: `devis-encre-${suffixe}`,
    },
    maintenant
  );
  // Un chantier posé dans la fenêtre du devis B (une équipe) : le calendrier
  // du client barre ce jour, et écrit sa phrase sous la grille.
  const clientF = await clientsRepo.creerClient(ctx, { nom: `Encre posé ${suffixe}`, telephone: "06 79 98 45 14" });
  const chantierF = await chantiersRepo.creerChantier(ctx, { nom: `Encre posé ${suffixe}`, clientId: clientF.id, adresseChantier: "10 rue des Lilas, Nantes" });
  await chantiersRepo.planifierChantier(ctx, chantierF.id, versJourIso(ajouterJours(maintenant, 7)));
  const factureB = await terminerChantier(ctx, chantierB.id);
  const enPlus = await ajouterLigneDeFacture(ctx, factureB.id, null);
  if (!enPlus.ok) throw new Error(`Montage : le travail en plus est refusé (${enPlus.raison}).`);
  await majLigneDeFacture(ctx, factureB.id, enPlus.ligne.id, { libelle: "Dessouchage", quantite: "1", prixUnitaire: "120" });
  // Un travail en plus encore vide : la facture à corriger montre l'exemple
  // de sa description, que le montage ne faisait voir que sur le devis.
  const enPlusVide = await ajouterLigneDeFacture(ctx, factureB.id, null);
  if (!enPlusVide.ok) throw new Error(`Montage : le travail en plus vide est refusé (${enPlusVide.raison}).`);

  // Une facture émise, et le lien que son client ouvre.
  const clientC = await clientsRepo.creerClient(ctx, { nom: `Encre émise ${suffixe}`, telephone: "06 79 98 45 14" });
  const chantierC = await chantiersRepo.creerChantier(ctx, { nom: `Encre émise ${suffixe}`, clientId: clientC.id, adresseChantier: "10 rue des Lilas, Nantes" });
  await prixRepo.ajouterLignePrix(ctx, chantierC.id, "Élagage du tilleul", "800.00");
  const devisC = await devisRepo.getOuCreerDevisBrouillon(ctx, chantierC.id);
  await devisRepo.envoyerDevis(ctx, devisC.id);
  const factureC = await terminerChantier(ctx, chantierC.id);
  await emettreFacture(ctx, factureC.id);
  const envoiFacture = await creerEnvoiFacture(ctx, factureC.id, "sms", new Date());
  const avoirC = await faireUnAvoir(ctx, factureC.id, { portee: null, montantTtc: "40", motif: "Geste commercial" });
  if (!avoirC.ok) throw new Error(`Montage : l'avoir est refusé (${avoirC.refus}).`);

  // Vingt lignes : le devis tient sur deux pages, et l'aperçu peut dire
  // « Déjà en haut d'une page » devant la première ligne de la seconde
  // (`choisiEnHaut`, `VisionneusePdf.tsx`).
  const clientE = await clientsRepo.creerClient(ctx, { nom: `Encre aperçu ${suffixe}`, telephone: "06 79 98 45 14" });
  const chantierE = await chantiersRepo.creerChantier(ctx, { nom: `Encre aperçu ${suffixe}`, clientId: clientE.id, adresseChantier: "10 rue des Lilas, Nantes" });
  for (let i = 0; i < 20; i++) {
    await prixRepo.ajouterLignePrix(ctx, chantierE.id, `Taille de la haie, tronçon ${i + 1}`, "120.00", { quantite: "1", prixUnitaire: "120.00" });
  }
  const devisE = await devisRepo.getOuCreerDevisBrouillon(ctx, chantierE.id);

  // Un devis parti, chantier en cours : l'écran « Devis » où il attend sa
  // réponse.
  const clientD = await clientsRepo.creerClient(ctx, { nom: `Encre parti ${suffixe}`, telephone: "06 79 98 45 14" });
  const chantierD = await chantiersRepo.creerChantier(ctx, { nom: `Encre parti ${suffixe}`, clientId: clientD.id, adresseChantier: "10 rue des Lilas, Nantes" });
  await prixRepo.ajouterLignePrix(ctx, chantierD.id, "Plantation de la haie", "640.00");
  const devisD = await devisRepo.getOuCreerDevisBrouillon(ctx, chantierD.id);
  await devisRepo.envoyerDevis(ctx, devisD.id);
  await creerEnvoi(
    ctx,
    {
      chantierId: chantierD.id,
      devisId: devisD.id,
      canal: "sms",
      datesProposees: [6, 11].map((n) => versJourIso(ajouterJours(maintenant, n))),
      contenuDevis: `devis-encre-parti-${suffixe}`,
    },
    maintenant
  );

  const navigateur = await lancerNavigateur();
  const contexte = await navigateur.newContext({ viewport: { width: 390, height: 900 }, hasTouch: true });
  const page = await contexte.newPage();
  try {
    await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
    await page.fill('input[name="email"]', "demo@atlas.local");
    await page.fill('input[name="password"]', "demo1234");
    await page.click('button[type="submit"]');
    await page.waitForURL(`${BASE}/`, { timeout: 30_000 });

    const ecrans: [string, string, number][] = [
      ["le devis à écrire", `/chantiers/${chantierA.id}/devis-complet`, 40],
      ["les prix du devis", `/chantiers/${chantierA.id}/prix`, 8],
      ["la facture", `/chantiers/${chantierB.id}/facture`, 25],
      ["la facture à corriger", `/chantiers/${chantierB.id}/facture/travaux-supplementaires`, 25],
      ["la facture émise", `/chantiers/${chantierC.id}/facture`, 15],
      ["le devis chez le client", `/devis/${envoiDevis.jeton}`, 10],
      ["la facture chez le client", `/factures/${envoiFacture.jeton}`, 10],
      ["le devis parti", `/chantiers/${chantierD.id}/export`, 8],
      ["le paiement de la facture", `/chantiers/${chantierC.id}/facture/paiement`, 6],
      ["l'avoir de la facture", `/chantiers/${chantierC.id}/facture/avoir`, 6],
      ["un avoir fait", `/chantiers/${chantierC.id}/facture/avoir/${avoirC.avoir.id}`, 4],
      ["l'impayé de la facture", `/chantiers/${chantierC.id}/facture/impaye`, 4],
      ["la facture qui ne sera pas payée", `/chantiers/${chantierC.id}/facture/non-payee`, 4],
      ["la mise en demeure", `/chantiers/${chantierC.id}/facture/mise-en-demeure`, 6],
      ["le lien périmé du devis", `/devis/perime-${suffixe}`, 2],
      ["le lien périmé de la facture", `/factures/perime-${suffixe}`, 2],
      ["l'aperçu de la facture", visionneuseDeLaFacture({ id: factureC.id, numeroCommercial: "Émise" }), 2],
    ];
    for (const [nom, chemin, minimum] of ecrans) {
      await cas(`${nom} : rien n'est écrit en gris, sauf l'exemple d'une case vide`, async () => {
        await ouvrir(page, chemin);
        // Un écran qui renvoie ailleurs (la facture, quand l'état ne lui va
        // pas) ferait relever les textes d'un autre : la mesure ne dirait
        // rien de celui-ci.
        assert.equal(new URL(page.url()).pathname, new URL(chemin, BASE).pathname, `${chemin} a renvoyé ailleurs`);
        const releve = await textesPeints(page);
        relevePlein(releve, minimum);
        const enGris = gris(releve);
        assert.equal(enGris.length, 0, `${enGris.length} textes en gris sur ${chemin} : ${enGris.join(", ")}`);
        const { ecarts } = await exemplesQuiChangent(page);
        assert.equal(ecarts.length, 0, `des exemples de cases vides ne gardent pas leur gris sur ${chemin} : ${ecarts.join(", ")}`);
      });
    }

    // La miniature du devis dans les Réglages : elle dit ce que le papier
    // portera, donc pas de gris là où le papier écrit à l'encre
    // (`teintesDe`, `document-commun.ts`). Son encre est celle de l'allure
    // (`encreSurFond`), pas celle de l'appli : le relevé ne l'exige pas.
    await cas("la miniature du devis dans les Réglages : rien n'est écrit en gris", async () => {
      await ouvrir(page, "/reglages/documents/allure");
      const releve = await textesPeints(page, '[data-atlas="allure-feuille"]');
      assert.ok(releve.length >= 5, `seulement ${releve.length} textes relevés dans la miniature`);
      assert.ok(releve.some((t) => t.texte.includes("SIRET")), "la miniature ne montre pas ses coordonnées : la mesure ne lit pas ce qu'elle croit");
      const enGris = gris(releve);
      assert.equal(enGris.length, 0, `${enGris.length} textes en gris dans la miniature : ${enGris.join(", ")}`);
    });

    // L'aperçu du PDF met le devis en page : la barre qui s'ouvre sous une
    // ligne touchée écrit sa phrase (« Déjà en haut d'une page. ») sur le
    // devis, donc à l'encre.
    await cas("l'aperçu du devis, une ligne touchée en haut de sa page : rien n'est écrit en gris", async () => {
      const reponse = await page.request.get(`${BASE}/api/devis/${devisE.id}/mise-en-page`);
      assert.ok(reponse.ok(), `la mise en page du devis ne répond pas (${reponse.status()})`);
      const { elements } = (await reponse.json()) as { elements: { cle: string; page: number; suite?: boolean }[] };
      const enHaut = elements.find((e) => e.page === 2 && !e.suite);
      assert.ok(enHaut, "le devis de vingt lignes ne passe pas en page 2 : la mesure ne lit pas ce qu'elle croit");
      await ouvrir(page, adresseDeLaVisionneuse(`/api/devis/${devisE.id}/pdf`, { surtitre: "Devis", titre: "Brouillon" }, { couper: true }));
      const zone = page.locator(`[data-atlas="ligne-a-couper"][data-cle="${enHaut.cle}"]`);
      await zone.waitFor({ state: "attached", timeout: 60_000 });
      await zone.scrollIntoViewIfNeeded();
      await zone.click();
      await page.locator('[data-atlas="action-saut-de-page"]').waitFor({ state: "visible", timeout: 10_000 });
      const releve = await textesPeints(page, '[data-atlas="action-saut-de-page"]');
      assert.ok(releve.some((t) => t.texte.startsWith("Déjà en haut")), `la barre ne dit pas « Déjà en haut d'une page » : ${releve.map((t) => t.texte).join(", ")}`);
      const enGris = gris(releve);
      assert.equal(enGris.length, 0, `la barre de la mise en page écrit en gris : ${enGris.join(", ")}`);
    });

    // Sa réponse du 18 décembre 2026 : « ils doivent rester pâle ». Le
    // relevé des écrans compare chaque exemple à lui-même hors de la pièce ;
    // ici, l'écran où il en voit le plus, et ce qu'il voit : du gris. Droit ou
    // penché, c'est sa case qui le dit : le titre du devis est en italique,
    // dedans comme dehors (`DevisCompletClient.tsx`, `titre-devis`), et la
    // comparaison refuse un italique que la pièce ajouterait.
    for (const [nom, chemin, description, minimum] of [
      ["le devis", `/chantiers/${chantierA.id}/devis-complet`, "Ex : Élagage", 3],
      ["la facture à corriger", `/chantiers/${chantierB.id}/facture/travaux-supplementaires`, "Ex : dessouchage", 1],
    ] as const) {
      await cas(`l'exemple d'une case vide reste pâle sur ${nom}, comme ailleurs dans l'appli`, async () => {
        await ouvrir(page, chemin);
        const exemples = (await textesPeints(page)).filter((t) => t.exemple);
        assert.ok(exemples.length >= minimum, `seulement ${exemples.length} cases vides relevées sur ${nom}`);
        assert.ok(
          exemples.some((t) => t.texte.startsWith(description)),
          `l'exemple de la description vide n'est pas relevé sur ${nom} : la mesure ne lit pas la case mise en forme`
        );
        const fonces = exemples.filter((t) => !estGris(t.couleur)).map((t) => `« ${t.texte} » en ${t.couleur}`);
        assert.equal(fonces.length, 0, `des exemples de cases vides sont à l'encre : ${fonces.join(", ")}`);
        const { lus, ecarts } = await exemplesQuiChangent(page);
        assert.ok(lus >= minimum, `seulement ${lus} exemples comparés hors de la pièce`);
        assert.equal(ecarts.length, 0, `des exemples ne gardent pas leur gris : ${ecarts.join(", ")}`);
      });
    }

    // Le calendrier que le client ouvre pour proposer une autre date : ses
    // initiales et la phrase des jours barrés s'écrivaient en gris par
    // opacité, hors des teintes que la règle reprend.
    await cas("le calendrier du devis chez le client : rien n'est écrit en gris", async () => {
      await ouvrir(page, `/devis/${envoiDevis.jeton}`);
      await page.locator('input[name="choixDate"][value="autre"]').first().check({ force: true });
      const jour = page.locator("button[data-jour]").first();
      await jour.waitFor({ state: "visible", timeout: 10_000 });
      const releve = await textesPeints(page);
      assert.ok(
        releve.some((t) => t.texte.includes("ne peuvent pas accueillir")),
        "aucune phrase des jours barrés : le montage ne barre aucun jour, la mesure ne dit rien"
      );
      assert.ok(releve.filter((t) => /^[LMJVSD]$/.test(t.texte)).length >= 5, "les initiales des jours ne sont pas relevées");
      const enGris = gris(releve);
      assert.equal(enGris.length, 0, `${enGris.length} textes en gris dans le calendrier : ${enGris.join(", ")}`);
    });

    for (const [nom, chemin] of [
      ["le devis", `/chantiers/${chantierA.id}/devis-complet`],
      ["la facture", `/chantiers/${chantierB.id}/facture/travaux-supplementaires`],
    ] as const) {
      await cas(`le bandeau de mise en forme, ouvert sur ${nom}, n'écrit rien en gris`, async () => {
        await ouvrir(page, chemin);
        const zone = page.locator("[data-fs-zone]").first();
        assert.ok((await zone.count()) > 0, "aucune description à mettre en forme sur l'écran");
        await zone.scrollIntoViewIfNeeded();
        await zone.tap();
        await page.locator("[data-fs-bandeau]").first().waitFor({ state: "visible", timeout: 10_000 });
        // La liste des polices s'ouvre aussi : « comme Arial » y est écrit
        // sous chaque nom, et c'est là que le bandeau avait son gris.
        await page.locator('[data-fs-bandeau] button[aria-label="Police"]').first().tap();
        await page.locator('[data-fs-bandeau] [role="group"][aria-label="Police"]').first().waitFor({ state: "visible", timeout: 10_000 });
        const releve = await textesPeints(page, "[data-fs-bandeau]");
        assert.ok(releve.length >= 6, `seulement ${releve.length} textes relevés dans le bandeau`);
        assert.ok(releve.some((t) => t.texte.startsWith("comme ")), "la liste des polices ne montre aucun « comme … » : la mesure ne lit pas la liste");
        const enGris = gris(releve);
        assert.equal(enGris.length, 0, `des textes du bandeau sont en gris : ${enGris.join(", ")}`);
      });
    }
  } finally {
    await navigateur.close();
    await pool.end();
  }

  if (echecs > 0) {
    console.error(`\n${echecs} cas en échec.`);
    process.exit(1);
  }
  console.log("\nLe devis et la facture s'écrivent à l'encre.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
