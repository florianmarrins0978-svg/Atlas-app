import assert from "node:assert/strict";
import { eq } from "drizzle-orm";
import { pool } from "../src/server/db/client";
import { entreprises } from "../src/server/db/schema";
import { withEntreprise } from "../src/server/db/with-entreprise";
import { creerEntreprise } from "../src/server/repositories/entreprises";
import { creerChantier } from "../src/server/repositories/chantiers";
import { creerClient } from "../src/server/repositories/clients";
import { ajouterLignePrix } from "../src/server/repositories/lignes-prix";
import { envoyerDevis, genererPdfPourApercu, getOuCreerDevisBrouillon } from "../src/server/repositories/devis";
import { emettreFacture, terminerChantier } from "../src/server/repositories/factures";
import { reglerUnDocument, reprendreLeDevis, sesAllures, sesReglages, validerLesAllures } from "../src/server/repositories/allures-documents";
import { placesGardees, sansCeLogo } from "../src/lib/reglages-du-papier";
import {
  remettreUnTexte,
  STYLE_DU_TEXTE_DU_JOUR,
  supprimerUnTexte,
  TEXTES_AU_PLUS,
  type PlaceDuTexte,
  type PlacesDuPapier,
} from "../src/lib/places-du-papier";
import { nettoyerBase, prouverIdentite } from "./_test-db";
// Lu par pdf.js : ses textes s'écrivent dans leur police embarquée, que le
// lecteur des flux bruts (`_lecteur-pdf-protege`) ne décode pas ; leurs
// lettres sortent une à une, d'où la page lue sans aucune espace (`serre`).
import { serre, texteDuPdf } from "./_simulation-du-dossier";

/**
 * SUPPRIMER UN TEXTE, EN BASE, sous `atlas_app` (sa planche du 27 décembre
 * 2026, `appli/soignee/supprimer-un-texte.html`, « oui ça me va »).
 * `test-places-du-papier.ts` tient la règle ; celle-ci, ce qu'aucune règle pure
 * ne voit : ce que le brouillon garde d'un écran à l'autre, ce que « Valider »
 * imprime, ce qu'une facture émise fige, et la page que son client reçoit.
 * Chaque geste passe par le chemin de « Placer mon logo » : les places
 * envoyées, relues par `placesGardees` (`placerLogoAction`).
 */
let echecs = 0;
async function essai(nom: string, fn: () => Promise<void>) {
  try {
    await nettoyerBase();
    await fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

async function monter(nom: string) {
  const { entreprise, utilisateurId } = await creerEntreprise(
    { nom },
    { email: `st-${Math.random().toString(36).slice(2)}@essai.local`, nom: "Patron" }
  );
  return { utilisateurId, entrepriseId: entreprise.id, sessionId: await prouverIdentite(utilisateurId) };
}
type Ctx = Awaited<ReturnType<typeof monter>>;

const texte = (valeur: string, r: Partial<PlaceDuTexte> = {}): PlaceDuTexte => ({
  ...STYLE_DU_TEXTE_DU_JOUR,
  valeur,
  x: 60,
  t: 150,
  a: 0,
  visible: true,
  ...r,
});
const EN_TETE = texte("Jardins et terrasses");
const VERTE = texte("Le jardin qui pousse", { couleur: "#1f7a3a", t: 700 });
const ETEINT = texte("Devis gratuit sous 48 heures", { visible: false, t: 200 });

/** Ce que « Placer mon logo » envoie, par son chemin. */
const placer = (ctx: Ctx, document: "devis" | "facture", places: PlacesDuPapier | null) =>
  reglerUnDocument(ctx, document, (r) => ({ ...r, places: placesGardees(places, r) }));
const ses = async (ctx: Ctx, document: "devis" | "facture" = "devis") => (await sesReglages(ctx, document)).places;

/** Les trois textes, validés : le papier d'aujourd'hui de cette entreprise. */
async function troisTextesValides(ctx: Ctx) {
  await placer(ctx, "devis", { textes: [EN_TETE, VERTE, ETEINT] });
  await validerLesAllures(ctx);
}

/** Un devis envoyé, et le texte de la page que son client reçoit. */
async function unDevis(ctx: Ctx) {
  const client = await creerClient(ctx, { nom: "Valois", civilite: "mme", email: "b@exemple.fr" });
  const chantier = await creerChantier(ctx, { nom: "Taille", adresseChantier: "5 rue des Lilas", clientId: client.id });
  await ajouterLignePrix(ctx, chantier.id, "Taille de haie", "300.00");
  const devis = await getOuCreerDevisBrouillon(ctx, chantier.id);
  return { chantier, devis };
}
const pageDuDevis = async (ctx: Ctx, id: string) => serre(await texteDuPdf(await genererPdfPourApercu(ctx, id)));

async function main() {
  console.log("=== Supprimer un texte, en base ===\n");

  await essai("supprimé, il quitte le brouillon, la page validée le porte encore jusqu'à « Valider »", async () => {
    const ctx = await monter("Avant valider");
    await troisTextesValides(ctx);
    const { devis } = await unDevis(ctx);
    const apres = supprimerUnTexte({ textes: [EN_TETE, VERTE, ETEINT], supprimes: [] }, 1);
    const c = await placer(ctx, "devis", apres);
    assert.deepEqual(c?.allures.aValider, ["devis"], "supprimer n'attend pas « Valider »");
    const brouillon = await ses(ctx);
    assert.deepEqual(brouillon?.textes?.map((t) => t.valeur), [EN_TETE.valeur, ETEINT.valeur]);
    assert.deepEqual(brouillon?.supprimes, [{ rang: 1, texte: VERTE }], "le brouillon a perdu son « Remettre »");
    assert.match(await pageDuDevis(ctx, devis.id), /Lejardinquipousse/, "la page a changé avant « Valider »");
  });

  await essai("« Remettre » survit à l'écran fermé, puis rend le papier validé tel quel : rien n'attend plus", async () => {
    const ctx = await monter("Remettre");
    await troisTextesValides(ctx);
    await placer(ctx, "devis", supprimerUnTexte({ textes: [EN_TETE, VERTE, ETEINT], supprimes: [] }, 1));
    // L'écran se rouvre : il lit le brouillon, et la ligne barrée y est.
    const rouvert = await ses(ctx);
    const remis = remettreUnTexte({ textes: rouvert?.textes ?? [], supprimes: rouvert?.supprimes ?? [] }, 0);
    assert.ok(remis, "« Remettre » refusé à un écran rouvert");
    const c = await placer(ctx, "devis", { textes: remis.textes, supprimes: remis.supprimes });
    assert.deepEqual(c?.allures.aValider, [], "remis, le brouillon diffère encore du papier validé");
    assert.deepEqual((await ses(ctx))?.textes, [EN_TETE, VERTE, ETEINT], "il n'est pas revenu tel qu'il était, à sa place");
  });

  await essai("« Valider » : il part pour de bon, de la page de son client comme de la base", async () => {
    const ctx = await monter("Valider");
    await troisTextesValides(ctx);
    const { devis } = await unDevis(ctx);
    await placer(ctx, "devis", supprimerUnTexte({ textes: [EN_TETE, VERTE, ETEINT], supprimes: [] }, 1));
    await validerLesAllures(ctx);
    assert.deepEqual(await ses(ctx), { textes: [EN_TETE, ETEINT] }, "un papier validé garde un supprimé");
    // Lue sous son entreprise : `entreprises` est sous RLS (migration 0272).
    const [{ docPlaces }] = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, (tx) =>
      tx.select({ docPlaces: entreprises.docPlaces }).from(entreprises).where(eq(entreprises.id, ctx.entrepriseId))
    );
    assert.ok(docPlaces, "la colonne du devis ne se lit pas");
    assert.equal((docPlaces as { supprimes?: unknown }).supprimes, undefined, "la colonne du devis garde un supprimé");
    const page = await pageDuDevis(ctx, devis.id);
    assert.doesNotMatch(page, /Lejardinquipousse/, "le texte supprimé est encore sur la page");
    assert.match(page, /Jardinsetterrasses/, "un texte gardé a disparu de la page");
  });

  await essai("éteint, il se supprime aussi : il libère sa place parmi les six", async () => {
    const ctx = await monter("Éteint");
    const six = [EN_TETE, VERTE, ETEINT, texte("Quatre"), texte("Cinq"), texte("Six", { visible: false })];
    assert.equal(six.length, TEXTES_AU_PLUS);
    await placer(ctx, "devis", { textes: six });
    await validerLesAllures(ctx);
    await placer(ctx, "devis", supprimerUnTexte({ textes: six, supprimes: [] }, 2));
    const brouillon = await ses(ctx);
    assert.equal(brouillon?.textes?.length, TEXTES_AU_PLUS - 1);
    assert.deepEqual(brouillon?.supprimes, [{ rang: 2, texte: ETEINT }]);
    // La place libérée : un septième s'écrit, et le supprimé attend sans la reprendre.
    await placer(ctx, "devis", { textes: [...(brouillon?.textes ?? []), texte("Un neuf")], supprimes: brouillon?.supprimes });
    const plein = await ses(ctx);
    assert.equal(plein?.textes?.length, TEXTES_AU_PLUS);
    assert.equal(plein?.supprimes?.length, 1);
    assert.equal(remettreUnTexte({ textes: plein?.textes ?? [], supprimes: plein?.supprimes ?? [] }, 0), null, "un septième texte serait revenu");
  });

  await essai("un texte ajouté puis supprimé avant tout « Valider » ne touche jamais au papier validé", async () => {
    const ctx = await monter("Brouillon seul");
    await troisTextesValides(ctx);
    const neuf = texte("Ajouté par erreur");
    await placer(ctx, "devis", { textes: [EN_TETE, VERTE, ETEINT, neuf] });
    const c = await placer(ctx, "devis", supprimerUnTexte({ textes: [EN_TETE, VERTE, ETEINT, neuf], supprimes: [] }, 3));
    assert.deepEqual(c?.allures.aValider, ["devis"], "le « Remettre » d'un texte neuf attend « Valider »");
    await validerLesAllures(ctx);
    assert.deepEqual(await ses(ctx), { textes: [EN_TETE, VERTE, ETEINT] });
  });

  await essai("un texte sans aucun mot part sans laisser de ligne à remettre", async () => {
    const ctx = await monter("Vide");
    const vide = texte("   ");
    await placer(ctx, "devis", { textes: [EN_TETE, vide] });
    await placer(ctx, "devis", supprimerUnTexte({ textes: [EN_TETE, vide], supprimes: [] }, 1));
    assert.deepEqual(await ses(ctx), { textes: [EN_TETE] });
  });

  await essai("« La même chose pour la facture » reprend le « Remettre » ; « Valider » le jette des deux", async () => {
    const ctx = await monter("Facture");
    await troisTextesValides(ctx);
    await placer(ctx, "devis", supprimerUnTexte({ textes: [EN_TETE, VERTE, ETEINT], supprimes: [] }, 0));
    await reprendreLeDevis(ctx);
    assert.deepEqual((await ses(ctx, "facture"))?.supprimes, [{ rang: 0, texte: EN_TETE }]);
    assert.deepEqual((await sesAllures(ctx)).aValider, ["devis", "facture"]);
    await validerLesAllures(ctx);
    assert.deepEqual(await ses(ctx, "facture"), { textes: [VERTE, ETEINT] });
    assert.deepEqual((await sesAllures(ctx)).aValider, []);
  });

  await essai("une facture émise après « Valider » fige le papier sans le supprimé", async () => {
    const ctx = await monter("Émise");
    await troisTextesValides(ctx);
    const { chantier, devis } = await unDevis(ctx);
    await envoyerDevis(ctx, devis.id);
    await placer(ctx, "facture", supprimerUnTexte({ textes: [EN_TETE, VERTE, ETEINT], supprimes: [] }, 1));
    await validerLesAllures(ctx);
    const MAINTENANT = new Date("2026-12-27T09:00:00Z");
    const facture = await terminerChantier(ctx, chantier.id, MAINTENANT);
    await emettreFacture(ctx, facture.id, MAINTENANT);
    const figee = await withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) =>
      (await tx.query.factures.findFirst({ where: (f, { eq }) => eq(f.id, facture.id) }))!
    );
    assert.deepEqual(figee.docPlaces, { textes: [EN_TETE, ETEINT] }, "la facture émise ne fige pas le papier validé");
  });

  await essai("son logo retiré, ses textes et leur « Remettre » restent", async () => {
    const ctx = await monter("Logo retiré");
    await reglerUnDocument(ctx, "devis", (r) => ({ ...r, logos: [{ id: null, cle: "entreprises/essai/sien.png", mime: "image/png" }] }));
    await troisTextesValides(ctx);
    await placer(ctx, "devis", supprimerUnTexte({ textes: [EN_TETE, VERTE, ETEINT], supprimes: [] }, 1));
    // Le chemin de « Retirer » (`retirerLogoAction`).
    const c = await reglerUnDocument(ctx, "devis", (r) => sansCeLogo(r, null));
    assert.ok(c, "le retrait est refusé");
    const apres = await ses(ctx);
    assert.deepEqual(apres?.textes, [EN_TETE, ETEINT]);
    assert.deepEqual(apres?.supprimes, [{ rang: 1, texte: VERTE }], "son logo retiré a emporté le « Remettre »");
  });

  await essai("« Remettre le logo comme aujourd'hui » éteint ses textes et garde ce qu'il a supprimé", async () => {
    const ctx = await monter("Comme aujourd'hui");
    await troisTextesValides(ctx);
    const apres = supprimerUnTexte({ textes: [EN_TETE, VERTE, ETEINT], supprimes: [] }, 0);
    // Ce que l'écran envoie après ce bouton : ses textes éteints, ses supprimés tels quels.
    await placer(ctx, "devis", { textes: apres.textes.map((t) => ({ ...t, visible: false })), supprimes: apres.supprimes });
    const lu = await ses(ctx);
    assert.ok(lu?.textes?.every((t) => !t.visible), "un texte est resté allumé");
    assert.deepEqual(lu?.supprimes, [{ rang: 0, texte: EN_TETE }], "« comme aujourd'hui » a perdu son « Remettre »");
  });

  await essai("un autre patron ne voit ni ne remet le texte supprimé d'un autre", async () => {
    const a = await monter("Paysages A");
    const b = await monter("Paysages B");
    await troisTextesValides(a);
    await placer(a, "devis", supprimerUnTexte({ textes: [EN_TETE, VERTE, ETEINT], supprimes: [] }, 1));
    assert.equal(await ses(b), null);
    assert.deepEqual((await sesAllures(b)).aValider, []);
    assert.deepEqual((await ses(a))?.supprimes, [{ rang: 1, texte: VERTE }]);
  });

  console.log(`\n${echecs === 0 ? "✅" : "❌"} ${echecs} échec(s).`);
  await pool.end();
  process.exit(echecs === 0 ? 0 : 1);
}

main().catch(async (e) => {
  console.error(e);
  await pool.end().catch(() => {});
  process.exit(1);
});
