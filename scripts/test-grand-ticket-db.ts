import { LIGNES_DU_DEVIS_MAX } from "../src/lib/devis-fournisseur-lu";
import assert from "node:assert/strict";
import http from "node:http";
import { AddressInfo } from "node:net";
import { PDFDocument } from "pdf-lib";
import sharp from "sharp";
import { _reinitialiserEnvPourTests } from "../src/server/env";
import { avisSurLaPhoto, redresser, trouverLeTicket } from "../src/lib/redresser-ticket";
import { numerosLus, photoDuLongTicket } from "./_long-ticket";
import { reponseCoupeeAuPlafond } from "./_modele-qui-ecrit";

// ═════════════════════════════════════════════════════════════════
// UN GRAND TICKET, DE LA PHOTO À LA BASE.
//
// « Si je scanne un grand ticket faut que ça fonctionne aussi » (le patron, le
// 22 décembre 2026). Cette suite joue la chaîne de l'écran : la photo d'un
// téléphone, le ticket trouvé et redressé par la règle du téléphone, puis les
// DEUX actions que Ma TVA appelle (`rangerTicketAction`, `ajouterAchatAction`)
// sous `atlas_app`, donc sous la RLS, et la ligne relue en base puis dans le
// dossier du comptable.
//
// Le fournisseur est un vrai appel OpenAI détourné vers un serveur local, qui
// se comporte comme les modèles : il réduit l'image, lit ce qui y reste lisible
// (`_long-ticket.ts`), et se fait couper par le plafond de la requête. Ce
// qu'elle ne prouve pas : qu'un vrai modèle lise bien de vraies lettres.
// ═════════════════════════════════════════════════════════════════

let echecs = 0;
async function cas(nom: string, f: () => Promise<void>) {
  try {
    await f();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

const article = (n: number) => ({ g: `ARTICLE ${String(n).padStart(3, "0")} TERREAU UNIVERSEL`, d: "12,50 A" });
const ENTETE = { fournisseur: "BRICO JARDIN DU PORT", date_ecrite: "18/12/2026", date: "2026-12-18", total_ttc: 12.5, taux_tva: 20, tva: 2.08, nature: "materiel", autoliquidation: false };

/** Le morceau (compté depuis 0 dans l'ordre d'arrivée) dont la lecture tombe en panne, quoi qu'on réessaie. */
let enPanne: string | null = null;
let appels: { images: string[]; lignes: boolean }[] = [];

const PAGES_DE_FACTURE = 5;
/** Les pages que porte le fichier reçu, comme un modèle les rend : soixante articles chacune, le total sur la dernière. */
async function pageDeFacture(base64: string): Promise<string> {
  const pages = (await PDFDocument.load(Buffer.from(base64, "base64"))).getPages().map((p) => Math.round(p.getWidth()) - 500);
  const article = (p: number, i: number) => ({ designation: `Raccord laiton 20/27 numéro ${p}-${i}`, reference: `R${p}N${i}`, quantite: "1", unite: "U", prix_unitaire_ht: "10,00", remise_pourcent: null });
  const derniere = pages.includes(PAGES_DE_FACTURE);
  const lignes = pages.flatMap((p) => Array.from({ length: 60 }, (_, i) => article(p, i)));
  return JSON.stringify({ fournisseur: null, lignes, total_ht: derniere ? "3000,00" : null, total_ttc: derniere ? "3600,00" : null }, null, 2);
}

async function repondre(recu: string): Promise<{ statut: number; corps: unknown }> {
  const corps = JSON.parse(recu) as { messages: { role: string; content: unknown }[] };
  const parties = corps.messages.flatMap((m) => (Array.isArray(m.content) ? (m.content as Record<string, never>[]) : []));
  const images = [...JSON.stringify(parties).matchAll(/data:([a-z]+\/[a-z]+);base64,([A-Za-z0-9+/=]+)/g)].map((m) => ({ type: m[1]!, base64: m[2]! }));
  const demande = JSON.stringify(corps.messages);
  if (demande.includes("Lis ce devis")) return { statut: 200, corps: reponseCoupeeAuPlafond(await pageDeFacture(images[0]!.base64), recu) };
  if (demande.includes("RECOPIE-LE MOT POUR MOT")) return { statut: 200, corps: reponseCoupeeAuPlafond(await pageDeFacture(images[0]!.base64), recu) };
  const lignes = demande.includes("Recopie ce papier");
  appels.push({ images: images.map((i) => i.base64), lignes });
  if (!lignes) return { statut: 200, corps: reponseCoupeeAuPlafond(JSON.stringify(ENTETE, null, 4), recu) };
  assert.equal(images.length, 1, "un morceau se recopie seul");
  const octets = Buffer.from(images[0]!.base64, "base64");
  if (images[0]!.base64 === enPanne) return { statut: 503, corps: { error: { message: "overloaded" } } };
  if (images[0]!.type === "application/pdf") {
    const pdf = await PDFDocument.load(octets);
    const vues = pdf.getPages().map((p) => ({ g: `PAGE ${Math.round(p.getWidth()) - 500}`, d: "12,50" }));
    return { statut: 200, corps: reponseCoupeeAuPlafond(JSON.stringify({ lignes: vues }), recu) };
  }
  const numeros = await numerosLus(octets);
  const texte = numeros.length ? JSON.stringify({ lignes: numeros.map(article) }, null, 4) : "Je ne peux pas lire ce ticket.";
  return { statut: 200, corps: reponseCoupeeAuPlafond(texte, recu) };
}

const serveur = http.createServer((req, res) => {
  const morceaux: Buffer[] = [];
  req.on("data", (c) => morceaux.push(c));
  req.on("end", () => {
    repondre(Buffer.concat(morceaux).toString("utf8")).then(
      (r) => {
        res.writeHead(r.statut, { "Content-Type": "application/json" });
        res.end(JSON.stringify(r.corps));
      },
      (e) => {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: { message: (e as Error).message } }));
      }
    );
  });
});

/** Ce que le téléphone envoie : la photo réduite, et le ticket redressé (`nettoyer-photo.ts`). */
async function prise(n: number): Promise<{ originale: File; nette: File; largeur: number }> {
  const photo = await photoDuLongTicket(n);
  const { data, info } = await sharp(photo).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const img = { data: new Uint8ClampedArray(data), largeur: info.width, hauteur: info.height };
  const trouve = trouverLeTicket(img);
  assert.ok(trouve?.sur, "le téléphone doute de ce ticket : la photo d'essai ne ressemble plus à une vraie");
  const r = redresser(img, trouve.coins);
  assert.equal(avisSurLaPhoto(r), null, `le téléphone refuse un ticket de ${n} lignes pris entier`);
  const brut = { width: r.image.largeur, height: r.image.hauteur, channels: 4 as const };
  const nette = await sharp(Buffer.from(r.image.data), { raw: brut }).removeAlpha().jpeg({ quality: 85 }).toBuffer();
  const petite = await sharp(photo).resize(1600, 1600, { fit: "inside" }).jpeg({ quality: 85 }).toBuffer();
  const fichier = (o: Buffer, nom: string) => new File([new Uint8Array(o)], nom, { type: "image/jpeg" });
  return { originale: fichier(petite, "ticket.jpg"), nette: fichier(nette, "ticket-net.jpg"), largeur: r.largeur };
}

async function main() {
  await new Promise<void>((resolve) => serveur.listen(0, "127.0.0.1", resolve));
  Object.assign(process.env, { OPENAI_API_KEY: "cle-openai-de-test", OPENAI_BASE_URL: `http://127.0.0.1:${(serveur.address() as AddressInfo).port}`, LLM_PROVIDER: "openai" });
  _reinitialiserEnvPourTests();

  // Importés APRÈS l'environnement : la configuration se lit au premier appel.
  const { ajouterAchatAction, rangerTicketAction } = await import("../src/app/termines/tva/actions");
  const { accepterLignesDuDevisAction, deposerDevisRecuAction } = await import("../src/app/reglages/fournisseurs/actions");
  const { regarderPhotoAction } = await import("../src/app/assistant/actions");
  const { creerSociete, prixDeLaSociete } = await import("../src/server/repositories/fournisseurs-partenaires");
  const { morceauxALire } = await import("../src/server/morceaux-a-lire");
  const { composerLeDossier } = await import("../src/server/dossier-comptable");
  const { texteDuPdf } = await import("./_simulation-du-dossier");
  const { creerEntreprise } = await import("../src/server/repositories/entreprises");
  const { withEntreprise } = await import("../src/server/db/with-entreprise");
  const { achatsTva } = await import("../src/server/db/schema");
  const { pool } = await import("../src/server/db/client");
  const { nettoyerBase } = await import("./_test-db");

  await nettoyerBase();
  const { entreprise, utilisateurId } = await creerEntreprise({ nom: "Jardins du Port" }, { email: "grand-ticket@essai.local", nom: "Patron" });
  const ctx = { utilisateurId, entrepriseId: entreprise.id };
  process.env.AUTH_TEST_UTILISATEUR_ID = utilisateurId;

  const scanner = async (ticket: File, ticketNet: File | null) => {
    appels = [];
    const fd = new FormData();
    fd.set("ticket", ticket);
    if (ticketNet) fd.set("ticketNet", ticketNet);
    const r = await rangerTicketAction(fd);
    assert.ok(r.ok, r.ok ? "" : r.raison);
    return r;
  };

  for (const n of [20, 80, 160]) {
    await cas(`un ticket de ${n} lignes entre en base avec ses ${n} lignes, et le dossier du comptable les porte`, async () => {
      const photo = await prise(n);
      const r = await scanner(photo.originale, photo.nette);
      assert.ok(r.lu, r.lecture ?? "rien n'a été lu");
      assert.equal(r.lecture, null, "un ticket entièrement lu n'a rien à signaler");
      assert.deepEqual([r.lu.fournisseur, r.lu.date, r.lu.totalTtc, r.lu.tvaDeductible], ["BRICO JARDIN DU PORT", "2026-12-18", 12.5, 2.08]);

      const fd = new FormData();
      // Un jour à chacun : trois tickets du même jour au même montant se demanderaient « En double ? ».
      const jour = { 20: "2026-12-16", 80: "2026-12-17", 160: "2026-12-18" }[n]!;
      const champs = { fournisseur: `${r.lu.fournisseur} ${n}`, dateAchat: jour, totalTtc: "12,50", tauxTva: "20", tvaTicket: "2,08", nature: "materiel", saisie: "scan", moyen: "carte", photoCle: r.cle, photoNetteCle: r.cleNette!, lignes: JSON.stringify(r.lu.lignes) };
      for (const [k, v] of Object.entries(champs)) fd.set(k, v);
      const ajout = await ajouterAchatAction(fd);
      assert.ok(ajout.ok, JSON.stringify(ajout));

      const attendues = Array.from({ length: n }, (_, i) => ({ gauche: article(i).g, droite: article(i).d }));
      const enBase = await withEntreprise(utilisateurId, entreprise.id, (tx) => tx.select().from(achatsTva));
      assert.deepEqual(enBase.find((a) => a.id === ajout.id)?.lignesImprimees, attendues, "la base n'a pas le ticket entier");

      const compose = await composerLeDossier(ctx, { du: "2026-12-01", au: "2026-12-31", maintenant: new Date("2026-12-31T12:00:00Z") });
      assert.ok(compose.ok, compose.ok ? "" : compose.raison);
      const imprime = await texteDuPdf(compose.dossier.pdf);
      const absentes = attendues.filter((l) => !new RegExp(l.gauche.slice(0, 11), "i").test(imprime));
      assert.deepEqual(absentes, [], "le PDF du comptable n'a pas le ticket entier");
    });
  }

  await cas("160 lignes ne retardent plus le total : il se demande à part, sur le ticket entier", async () => {
    const photo = await prise(160);
    await scanner(photo.originale, photo.nette);
    const entetes = appels.filter((a) => !a.lignes);
    const copies = appels.filter((a) => a.lignes);
    assert.equal(entetes.length, 1);
    assert.ok(copies.length > 3, `${copies.length} morceau(x) : ce ticket n'est pas coupé`);
    assert.deepEqual([...entetes[0]!.images].sort(), copies.map((c) => c.images[0]!).sort(), "le total se lit sur tous les morceaux");
  });

  await cas("un morceau en panne garde le total, et n'enregistre pas un ticket à moitié recopié", async () => {
    const photo = await prise(80);
    await scanner(photo.originale, photo.nette);
    enPanne = appels.find((a) => a.lignes)!.images[0]!;
    const r = await scanner(photo.originale, photo.nette);
    enPanne = null;
    assert.equal(r.lu?.totalTtc, 12.5);
    assert.equal(r.lu?.lignes, null);
    assert.match(r.lecture ?? "", /lignes/);
  });

  // « Garder la photo entière » : l'IA rendait 173,78 € pour 4 039,51 €.
  await cas("un ticket illisible sur la photo entière ne propose aucun montant, et la photo est gardée", async () => {
    const photo = await prise(160);
    const r = await scanner(photo.originale, null);
    assert.equal(r.lu, null, "un total sans aucune ligne lisible n'a pas de source");
    assert.match(r.lecture ?? "", /ne se lit pas avec certitude/);
    assert.ok(r.cle);
  });

  await cas("une facture PDF de trois pages se lit page par page, dans l'ordre", async () => {
    const pdf = await PDFDocument.create();
    for (const p of [1, 2, 3]) pdf.addPage([500 + p, 700]);
    const r = await scanner(new File([new Uint8Array(await pdf.save())], "facture.pdf", { type: "application/pdf" }), null);
    assert.deepEqual(r.lu?.lignes?.map((l) => l.gauche), ["PAGE 1", "PAGE 2", "PAGE 3"]);
    assert.equal(appels.filter((a) => a.lignes).length, 3);
  });

  await cas("un PDF de vingt-trois pages part en vingt morceaux au plus, sans perdre une page ni l'ordre", async () => {
    const pdf = await PDFDocument.create();
    for (let p = 1; p <= 23; p++) pdf.addPage([500 + p, 700]);
    const morceaux = await morceauxALire({ octets: Buffer.from(await pdf.save()), mimeType: "application/pdf", redressee: false });
    const pages = await Promise.all(morceaux.map(async (m) => (await PDFDocument.load(Buffer.from(m.base64, "base64"))).getPages().map((p) => Math.round(p.getWidth()) - 500)));
    assert.equal(morceaux.length, 12);
    assert.deepEqual(pages.flat(), Array.from({ length: 23 }, (_, i) => i + 1));
  });

  // Une facture de négoce de cinq pages, déposée sur la fiche du fournisseur.
  // Lue d'un bloc, elle dépassait la place de la réponse : ni prix, ni total,
  // et rien dans Ma TVA. Et au-delà de deux cents prix cochés, la fin se perdait.
  await cas("une facture fournisseur de 300 lignes donne ses 300 prix, ses totaux, et entre dans Ma TVA", async () => {
    const pdf = await PDFDocument.create();
    for (let p = 1; p <= PAGES_DE_FACTURE; p++) pdf.addPage([500 + p, 700]);
    const societe = await creerSociete(ctx, "fournisseur", "Négoce du Port");
    const fd = new FormData();
    for (const [k, v] of Object.entries({ societeId: societe.id, genre: "facture", nom: "Arrosage" })) fd.set(k, v);
    fd.set("fichier", new File([new Uint8Array(await pdf.save())], "facture.pdf", { type: "application/pdf" }));
    const r = await deposerDevisRecuAction(fd);
    assert.ok(r.ok, r.ok ? "" : r.raison);
    assert.ok("lecture" in r, "la facture a été prise pour une étiquette");
    assert.ok(r.lecture.ok, r.lecture.ok ? "" : `la facture n'a pas été lue : ${r.lecture.raison}`);
    const lu = r.lecture.devis;
    assert.deepEqual([lu.lignes.length, lu.totalHt, lu.totalTtc], [300, "3000.00", "3600.00"]);
    const pris = await accepterLignesDuDevisAction(r.devisId, lu.lignes);
    assert.deepEqual(pris, { ok: true, ajoutes: 300, refuses: 0 });
    const prix = await prixDeLaSociete(ctx, societe.id);
    assert.deepEqual(new Set(prix.map((p) => p.reference)), new Set(lu.lignes.map((l) => l.reference)), "des prix acceptés manquent en base");
    // Un tarif démesuré se refuse en le disant, au lieu de perdre sa fin.
    const trop = Array.from({ length: LIGNES_DU_DEVIS_MAX + 1 }, (_, i) => ({ designation: `Article ${i}`, unite: "pièce", prixHt: "1.00" }));
    const refus = await accepterLignesDuDevisAction(r.devisId, trop);
    assert.ok(!refus.ok && /plusieurs fois/.test(refus.raison), JSON.stringify(refus));
    assert.equal((await prixDeLaSociete(ctx, societe.id)).length, 300, "un refus a laissé des prix derrière lui");
    const achats = await withEntreprise(utilisateurId, entreprise.id, (tx) => tx.select().from(achatsTva));
    assert.ok(achats.some((a) => a.totalTtc === "3600.00"), "la facture n'est pas entrée aux achats");
  });

  // Lu d'un bloc, il s'arrêtait en route, et l'assistant répondait sur sa première page.
  await cas("la même facture, montrée à l'assistant, lui arrive jusqu'à sa dernière ligne", async () => {
    const pdf = await PDFDocument.create();
    for (let p = 1; p <= PAGES_DE_FACTURE; p++) pdf.addPage([500 + p, 700]);
    const fd = new FormData();
    fd.set("photo", new File([new Uint8Array(await pdf.save())], "facture.pdf", { type: "application/pdf" }));
    const r = await regarderPhotoAction(fd);
    assert.ok(r.ok, r.ok ? "" : r.raison);
    const references = [...r.lecture.matchAll(/R\dN\d+/g)].map((m) => m[0]);
    assert.deepEqual([references.length, references[0], references.at(-1)], [300, "R1N0", `R${PAGES_DE_FACTURE}N59`]);
    assert.match(r.lecture, /3600,00/);
    assert.doesNotMatch(r.lecture, /pas été lue|pas pu être lue/);
  });

  await pool.end();
  serveur.close();
  console.log(`\n${echecs === 0 ? "✅" : "❌"} Grand ticket, de la photo à la base : ${echecs} échec(s).`);
  process.exit(echecs === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
