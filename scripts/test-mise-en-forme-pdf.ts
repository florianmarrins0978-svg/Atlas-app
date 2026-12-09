// LA MISE EN FORME D'UNE DESCRIPTION, SUR LE PAPIER — sa variante A du
// 8 décembre 2026 (`src/lib/mise-en-forme.ts`, `description-en-lignes.ts`).
//
// Le devis et la facture partagent `document-commun.ts` : ce qu'il a mis en
// forme à l'écran doit sortir sur le PDF que reçoit son client, et une
// description sans forme doit sortir au point près comme avant (l'empreinte
// de `test-fiche-chantier-pdf.ts` le tient). Il ne lit que la trace du PDF.

import assert from "node:assert/strict";
import { composerDevisPdf, type DevisPdfData } from "../src/server/pdf/devis-pdf";
import { composerFacturePdf, type FacturePdfData } from "../src/server/pdf/facture-pdf";
import type { TraceDocument } from "../src/server/pdf/document-commun";
import { texteDeLaForme, type MiseEnForme } from "../src/lib/mise-en-forme";

type Ligne = FacturePdfData["lignes"][number];

const ligne = (id: string, forme: MiseEnForme | null, libelle = forme ? texteDeLaForme(forme) : ""): Ligne => ({
  id,
  libelle,
  miseEnForme: forme,
  quantite: "1",
  unite: "forfait",
  prixUnitaire: "1250.00",
  montant: "1250.00",
});

/** Identité de démonstration : le dépôt est public. */
function facture(lignes: Ligne[]): FacturePdfData {
  return {
    numeroCommercial: "F2026-000004", statut: "emise", dateEmission: "2026-11-03", dateEcheance: "2026-12-03", numeroDevis: "2026-000072",
    entrepriseNom: "Atelier Démo", entrepriseAdresse: "12 rue des Lilas 78200 Mantes la Jolie", entrepriseSiret: "123 456 789 00012",
    entrepriseTelephone: "06 00 00 00 00", entrepriseEmail: "contact@atelier-demo.fr", entrepriseIban: "FR76 3000 1000 0000 0000 0000 000",
    clientNom: "M. Bernard", clientAdresse: "34 Rue Lecourbe 75015 Paris", clientTelephone: "06 12 34 56 78",
    adresseChantier: "34 Rue Lecourbe 75015 Paris", conditionsPaiement: "Merci de votre confiance.", devise: "EUR", tauxTva: "20.00",
    totalHt: "1250.00", totalTva: "250.00", totalTtc: "1500.00",
    lignes,
  };
}
function devis(lignes: Ligne[]): DevisPdfData {
  return {
    numeroCommercial: "2026-000072", numeroVersion: 1, statut: "brouillon", dateEmission: "2026-11-03", validiteJours: 30,
    entrepriseNom: "Atelier Démo", entrepriseAdresse: "12 rue des Lilas 78200 Mantes la Jolie", entrepriseSiret: "123 456 789 00012",
    entrepriseTelephone: "06 00 00 00 00", entrepriseEmail: "contact@atelier-demo.fr", entrepriseIban: "FR76 3000 1000 0000 0000 0000 000",
    clientCivilite: "mr", clientNom: "Bernard", clientAdresse: "34 Rue Lecourbe 75015 Paris", clientTelephone: "06 12 34 56 78",
    adresseChantier: "34 Rue Lecourbe 75015 Paris", conditionsPaiement: null, devise: "EUR", tauxTva: "20.00",
    titre: "Élagage", totalHt: "1250.00", totalTva: "250.00", totalTtc: "1500.00",
    lignes,
  };
}
const PIECES: [string, (l: Ligne[]) => Promise<{ pdf: Uint8Array; trace: TraceDocument }>][] = [
  ["la facture", (l) => composerFacturePdf(facture(l))],
  ["le devis", (l) => composerDevisPdf(devis(l))],
];

const SAULE: MiseEnForme = {
  blocs: [
    { bouts: [{ texte: "Saule pleureur", gras: true, taille: 14 }, { texte: " côté fossé" }] },
    { bouts: [{ texte: "Taille de " }, { texte: "sélection", souligne: true }, { texte: " interne, " }, { texte: "bois mort", barre: true }] },
    { bouts: [] },
    { liste: "puces", bouts: [{ texte: "Évacuation", surligne: true }, { texte: " des déchets" }] },
    { liste: "puces", bouts: [{ texte: "Nettoyage", italique: true }] },
    { liste: "numeros", bouts: [{ texte: "Premier", couleur: "#6e2433" }] },
    { liste: "numeros", bouts: [{ texte: "Second", police: "carlito" }] },
  ],
};

const textes = (t: TraceDocument) => t.textes.filter((x) => x.page === 1);
const un = (t: TraceDocument, contenu: string) => {
  const trouves = textes(t).filter((x) => x.contenu === contenu);
  assert.equal(trouves.length, 1, `« ${contenu} » écrit ${trouves.length} fois`);
  return trouves[0];
};
/** Les noms des polices embarquées, lus dans le PDF lui-même. */
const policesDuPdf = (pdf: Uint8Array) => new Set([...Buffer.from(pdf).toString("latin1").matchAll(/\/BaseFont\s*\/([A-Za-z0-9+_-]+)/g)].map((m) => m[1]));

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

async function main() {
  console.log("=== La mise en forme d'une description, sur le papier ===\n");

  await cas("chaque morceau sort avec sa forme : gras, taille, couleur, police", async () => {
    for (const [piece, composer] of PIECES) {
      const { trace } = await composer([ligne("l", SAULE)]);
      const titre = un(trace, "Saule");
      assert.equal(titre.taille, 14, `${piece} : « Saule » n'est pas en 14 points`);
      assert.ok(titre.gras, `${piece} : « Saule » n'est pas en gras`);
      assert.equal(un(trace, "côté").gras, false, `${piece} : le gras déborde sur la suite`);
      assert.equal(un(trace, "Premier").couleur, "#6e2433", `${piece} : la couleur se perd`);
      assert.equal(un(trace, "Second").taille, 9);
    }
  });

  await cas("les mots d'une même forme se suivent sur la ligne, sans se chevaucher", async () => {
    const { trace } = await composerFacturePdf(facture([ligne("l", SAULE)]));
    const premiere = textes(trace).filter((x) => Math.abs(x.y - un(trace, "Saule").y) < 0.01 && x.x < 300).sort((a, b) => a.x - b.x);
    assert.deepEqual(premiere.map((x) => x.contenu).join(""), "Saule pleureur côté fossé");
    for (let i = 1; i < premiere.length; i++) assert.ok(premiere[i].x > premiere[i - 1].x, "deux morceaux au même endroit");
  });

  await cas("le souligné et le barré tirent un trait sous leur seul mot ; le surligné pose un fond", async () => {
    const { trace } = await composerFacturePdf(facture([ligne("l", SAULE)]));
    const selection = un(trace, "sélection");
    const sous = trace.traits.filter((t) => t.page === 1 && t.y < selection.y && t.y > selection.y - 3);
    assert.equal(sous.length, 1, "le souligné de « sélection » manque, ou il y en a plusieurs");
    assert.ok(Math.abs(sous[0].de - selection.x) < 0.01, "le souligné ne commence pas sous le mot");
    const mort = un(trace, "mort");
    assert.ok(trace.traits.some((t) => t.y > mort.y && t.y < mort.y + 5 && t.a > mort.x), "le barré de « bois mort » manque");
    const evacuation = un(trace, "Évacuation");
    assert.equal(trace.surlignes.length, 1, "un seul mot est surligné");
    const fond = trace.surlignes[0];
    assert.ok(fond.x <= evacuation.x + 0.01 && fond.y < evacuation.y && fond.y + fond.hauteur > evacuation.y, "le surligné n'est pas sous « Évacuation »");
  });

  await cas("les listes portent leurs puces et leurs numéros, et leur texte se retire", async () => {
    const { trace } = await composerFacturePdf(facture([ligne("l", SAULE)]));
    const puces = textes(trace).filter((x) => x.contenu === "•");
    assert.equal(puces.length, 2, "deux puces attendues");
    assert.deepEqual(textes(trace).filter((x) => /^\d\.$/.test(x.contenu)).map((x) => x.contenu), ["1.", "2."]);
    assert.ok(un(trace, "Évacuation").x > puces[0].x + 8, "le texte d'une puce n'est pas en retrait");
    assert.ok(un(trace, "Taille").x < puces[0].x + 2, "une ligne hors liste a pris le retrait");
  });

  await cas("une première ligne en grand fait descendre les montants avec elle, en face de son premier mot", async () => {
    const { trace } = await composerFacturePdf(facture([ligne("l", SAULE)]));
    const saule = un(trace, "Saule");
    const prix = textes(trace).filter((x) => x.contenu.replace(/\s/g, "").startsWith("1250,00") && Math.abs(x.y - saule.y) < 0.01);
    assert.equal(prix.length, 2, "le prix unitaire et le total ne sont pas sur la ligne de base de « Saule »");
  });

  await cas("le PDF n'embarque que la police qu'une description emploie", async () => {
    const avec = policesDuPdf((await composerFacturePdf(facture([ligne("l", SAULE)]))).pdf);
    const sans = policesDuPdf((await composerFacturePdf(facture([ligne("l", null, "Taille de haie")]))).pdf);
    assert.ok([...avec].some((p) => /Carlito/i.test(p)), `Carlito n'est pas embarquée : ${[...avec].join(", ")}`);
    assert.ok(![...avec].some((p) => /Tinos|Arvo|Lora/i.test(p)), "une police que personne n'emploie est embarquée");
    assert.ok(![...sans].some((p) => /Carlito/i.test(p)), "une description sans forme embarque Carlito");
  });

  await cas("un signe que la police n'a pas s'écrit dans celle du document, jamais en carré vide", async () => {
    const forme: MiseEnForme = { blocs: [{ bouts: [{ texte: "Forfait 250 € et cœur", police: "arvo" }] }] };
    const { trace } = await composerFacturePdf(facture([ligne("l", forme)]));
    const y = un(trace, "Forfait").y;
    const siens = textes(trace).filter((x) => x.x < 300 && Math.abs(x.y - y) < 0.01).sort((a, b) => a.x - b.x);
    assert.equal(siens.map((x) => x.contenu).join(""), "Forfait 250 € et cœur", "la phrase ne se relit pas entière");
    // Arvo n'a ni l'euro ni l'œ : ils sortent de son morceau, dans la police du document.
    for (const signe of ["€", "œ"]) assert.ok(siens.some((x) => x.contenu === signe), `« ${signe} » n'a pas été écrit à part`);
  });

  await cas("le texte gagne : une forme dont le texte n'est plus le libellé ne s'applique pas", async () => {
    const { trace } = await composerFacturePdf(facture([ligne("l", SAULE, "Élagage du saule pleureur, rédigé par l'IA")]));
    assert.ok(textes(trace).some((x) => x.contenu === "Élagage du saule pleureur, rédigé par l'IA" && x.taille === 9 && !x.gras));
    assert.ok(!textes(trace).some((x) => x.contenu === "Saule"), "la forme d'avant s'est appliquée au texte d'après");
  });

  await cas("une forme forgée (HTML, police inconnue, taille hors liste) se relit sans faire tomber le document", async () => {
    const forgee = { blocs: [{ bouts: [{ texte: "<script>alert(1)</script>", police: "../../etc/passwd", taille: 999, couleur: "url(x)", gras: true }] }] };
    const { trace } = await composerFacturePdf(facture([{ ...ligne("l", null, "<script>alert(1)</script>"), miseEnForme: forgee }]));
    const lu = textes(trace).filter((x) => x.x < 300 && /script|alert/.test(x.contenu));
    assert.ok(lu.length > 0 && lu.every((x) => x.taille === 9 && x.gras), "la forme forgée n'a pas été ramenée à la liste fermée");
  });

  await cas("une description mise en forme plus haute qu'une page continue sur la suivante, sans rien perdre", async () => {
    const mots = Array.from({ length: 900 }, (_, i) => `branche${i}`);
    const forme: MiseEnForme = {
      blocs: [{ bouts: mots.map((m, i) => ({ texte: (i ? " " : "") + m, ...(i % 7 === 0 ? { gras: true as const } : {}), ...(i % 11 === 0 ? { taille: 14 } : {}) })) }],
    };
    const { trace } = await composerFacturePdf(facture([ligne("l", forme)]));
    const siens = trace.textes.filter((x) => /branche\d+/.test(x.contenu));
    assert.ok(new Set(siens.map((x) => x.page)).size > 1, "le décor ne prouve rien : tout tient sur une page");
    assert.equal(siens.map((x) => x.contenu.trim()).join(" ").split(/\s+/).join(" "), mots.join(" "), "la description relue n'est pas entière");
    assert.ok(siens.every((x) => x.y > 45), "un morceau sort du bas de la feuille");
  });

  console.log(`\nLa mise en forme sur le papier : ${echecs} échec(s).`);
  process.exit(echecs > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
