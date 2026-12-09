import assert from "node:assert/strict";
import { pool } from "../src/server/db/client";
import { nettoyerBase } from "./_test-db";
import { texteDuPdf } from "./_lecteur-pdf-protege";
import { creerEntreprise } from "../src/server/repositories/entreprises";
import { creerChantier } from "../src/server/repositories/chantiers";
import { creerClient } from "../src/server/repositories/clients";
import { ajouterLignePrix } from "../src/server/repositories/lignes-prix";
import { getOuCreerDevisBrouillon, envoyerDevis, majServicesALaPersonneDevis } from "../src/server/repositories/devis";
import { papierPourPlacerLeLogo } from "../src/server/repositories/factures";
import { poserLogoServicesALaPersonne, reglerServicesALaPersonne } from "../src/server/repositories/services-a-la-personne";
import { saisieServicesALaPersonneLue } from "../src/lib/services-a-la-personne";
import { enregistrerObjet } from "../src/server/storage";

/**
 * « PLACER MON LOGO » SE JOUE SUR SON VRAI DEVIS.
 *
 * Sa demande du 9 décembre 2026 : *« l'endroit où on peut agrandir le logo,
 * c'est pas le vrai devis de mes clients ; quand ils cliquent sur voir
 * l'exemple, ils ne voient pas la même chose »*. La page de l'écran était un
 * devis d'exemple (client inventé, lignes factices) : il réglait son logo sur
 * une feuille que personne ne reçoit.
 *
 * Ce que la suite défend :
 * - avec un devis envoyé, la page est la SIENNE : son client, sa ligne ;
 * - c'est le DERNIER envoyé, pas le premier ;
 * - un brouillon ne compte pas : il n'est jamais parti chez un client ;
 * - sans devis envoyé, l'exemple reste, plutôt qu'un écran vide ;
 * - **une autre entreprise ne prête pas le sien** : la suite tourne sous
 *   `atlas_app`, soumise à la RLS ;
 * - **le logo des services à la personne n'est pas peint dans la page** : il
 *   suit les siens, et l'écran le pose à côté d'eux. Peint, il restait à la
 *   place de son logo, sous lui, et poussait le nom une seconde fois.
 *
 * **Sait échouer** : contre la version d'avant, qui composait toujours
 * l'exemple, les deux cas du devis envoyé rougissent (vu le 9 décembre 2026).
 */

let echecs = 0;
async function cas(nom: string, verifier: () => Promise<void>) {
  try {
    await verifier();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}`);
    console.log(`    ${(e as Error).message}`);
  }
}

type Ctx = { utilisateurId: string; entrepriseId: string };

async function monterEntreprise(nom: string): Promise<Ctx> {
  const { entreprise, utilisateurId } = await creerEntreprise(
    { nom },
    { email: `pl-${Math.random().toString(36).slice(2)}@essai.local`, nom: "Patron" }
  );
  return { utilisateurId, entrepriseId: entreprise.id };
}

async function devisPour(ctx: Ctx, client: string, prestation: string, envoyer: boolean) {
  const c = await creerClient(ctx, { nom: client });
  const chantier = await creerChantier(ctx, { nom: prestation, clientId: c.id });
  await ajouterLignePrix(ctx, chantier.id, prestation, "480.00");
  const d = await getOuCreerDevisBrouillon(ctx, chantier.id);
  if (envoyer) await envoyerDevis(ctx, d.id);
}

/** Une image PNG de 4 × 2 pixels, que pdf-lib sait lire. */
const PNG_4_SUR_2 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAQAAAACCAIAAADwyuo0AAAAEElEQVR4nGM4IScHRwzIHABvCgghBqXSdgAAAABJRU5ErkJggg==",
  "base64"
);

/** Les images que la page porte : leurs dictionnaires restent en clair, même protégés. */
const imagesDe = (pdf: Uint8Array) => (Buffer.from(pdf).toString("latin1").match(/\/Subtype\s*\/Image/g) ?? []).length;

async function pageLue(ctx: Ctx): Promise<string> {
  const { pdf, enTete } = await papierPourPlacerLeLogo(ctx);
  assert.ok(enTete.trait > 0, "l'en-tête n'a pas été mesuré : l'écran ne saurait pas où couper");
  const texte = texteDuPdf(pdf).replace(/\s+/g, " ");
  assert.ok(texte.length > 0, "la page ne porte aucun texte lisible : rien n'est mesuré");
  return texte;
}

async function main() {
  console.log("=== Placer mon logo, sur son vrai devis ===\n");
  await nettoyerBase();

  const A = await monterEntreprise("Paysages A");
  const B = await monterEntreprise("Paysages B");

  await cas("sans devis envoyé, l'exemple reste", async () => {
    const texte = await pageLue(A);
    assert.doesNotMatch(texte, /Bernadette Valois/);
  });

  await cas("un brouillon ne compte pas : il n'est jamais parti", async () => {
    await devisPour(A, "Mme Bernadette Valois", "Tonte de pelouse", false);
    const texte = await pageLue(A);
    assert.doesNotMatch(texte, /Valois/, "un brouillon sert de page à placer le logo");
  });

  await cas("avec un devis envoyé, la page est la sienne : son client, sa ligne", async () => {
    await devisPour(A, "M. Gaston Lefebvre", "Taille de haie", true);
    const texte = await pageLue(A);
    assert.match(texte, /Lefebvre/, "la page n'est pas son devis : le client manque");
    assert.match(texte, /Taille de haie/, "la page n'est pas son devis : sa ligne manque");
  });

  await cas("c'est le DERNIER envoyé", async () => {
    await devisPour(A, "Mme Odile Garnier", "Élagage du chêne", true);
    const texte = await pageLue(A);
    assert.match(texte, /Garnier/, "la page n'est pas son dernier devis");
    assert.doesNotMatch(texte, /Lefebvre/, "la page est un devis plus ancien");
  });

  await cas("une autre entreprise ne prête pas le sien", async () => {
    const texte = await pageLue(B);
    assert.doesNotMatch(texte, /Garnier|Lefebvre/, "B voit le devis de A");
  });

  await cas("aux services à la personne : leur logo n'est pas peint dans la page, il est rendu à part", async () => {
    const C = await monterEntreprise("Paysages C");
    const lue = saisieServicesALaPersonneLue(
      { declaree: true, numero: "sap 123 456 789", declareeLe: "2024-03-12", activiteACote: false },
      "2026-11-08"
    );
    assert.ok(lue.ok, "la saisie de référence est refusée");
    if (lue.ok) await reglerServicesALaPersonne(C, lue.valeurs);
    const { storageKey } = await enregistrerObjet(`entreprises/${C.entrepriseId}/services`, PNG_4_SUR_2, ".png", "image/png");
    await poserLogoServicesALaPersonne(C, { cle: storageKey, mime: "image/png" });
    const c = await creerClient(C, { nom: "Mme Hélène Roussel", civilite: "mme" });
    const chantier = await creerChantier(C, { nom: "Tonte", clientId: c.id });
    await ajouterLignePrix(C, chantier.id, "Tonte", "480.00");
    const d = await getOuCreerDevisBrouillon(C, chantier.id);
    const coche = await majServicesALaPersonneDevis(C, chantier.id, true);
    assert.ok(coche.ok, "la case des services à la personne ne se coche pas");
    await envoyerDevis(C, d.id);

    const { pdf, services } = await papierPourPlacerLeLogo(C);
    assert.match(texteDuPdf(pdf).replace(/\s+/g, " "), /Roussel/, "la page n'est pas son devis");
    assert.equal(imagesDe(pdf), 0, "le logo des services est peint dans la page : il resterait sous le sien");
    assert.deepEqual(
      services && { largeur: services.largeur, hauteur: services.hauteur },
      { largeur: 4, hauteur: 2 },
      "le logo des services n'est pas rendu à l'écran, qui doit le poser"
    );
    assert.ok(services?.image.startsWith("data:image/png;base64,"), "l'image rendue ne se peint pas");
  });

  console.log(echecs === 0 ? "\nTout est vert." : `\n${echecs} cas en échec.`);
  await pool.end();
  process.exit(echecs === 0 ? 0 : 1);
}

main().catch(async (e) => {
  console.error(e);
  await pool.end();
  process.exit(1);
});
