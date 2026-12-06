import assert from "node:assert/strict";
import { creerSonCompte } from "../src/server/repositories/creation-compte";
import { creerTarif, supprimerTarif } from "../src/server/repositories/tarifs";
import { poserPrixGrille } from "../src/server/repositories/grille-prix";
import { aDejaUnPrix } from "../src/server/repositories/prix-poses";
import { CELLULE_HAIE } from "../src/lib/grille-prix";

/**
 * CE QUI ÉTEINT LA CARTE « VOS PRIX » DE L'ACCUEIL : son oui du 6 décembre 2026
 * (`appli/soignee/vos-prix-a-l-accueil.html`). La carte se montre tant que
 * l'entreprise n'a aucun prix ; un tarif ou une case de grille l'éteint.
 *
 * Jouée sous le rôle de l'appli (RLS comprise) : le prix d'une AUTRE
 * entreprise ne doit jamais éteindre la carte d'un compte neuf.
 *
 * **Elle sait échouer** : sans le filtre sur les tarifs retirés, le troisième
 * cas rougit ; sans la grille, le quatrième.
 */

let echecs = 0;
async function cas(nom: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs += 1;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message.split("\n")[0]}`);
  }
}

async function compteNeuf(nom: string) {
  const r = await creerSonCompte({
    civilite: "mr",
    prenom: "Lucien",
    nom: "Vidal",
    email: `prix-poses-${Date.now()}-${Math.random()}@exemple.fr`,
    motDePasse: "Haie-de-buis-taillee",
    entreprise: nom,
    forme: "EI",
    tva: "franchise",
  });
  assert.ok(r.ok, `le compte n'a pas pu s'ouvrir : ${r.ok ? "" : r.refus}`);
  return { utilisateurId: r.utilisateurId, entrepriseId: r.entrepriseId };
}

async function main() {
  console.log("=== Ce qui éteint la carte « Vos prix » ===\n");

  await cas("un compte neuf n'a aucun prix : la carte se montre", async () => {
    const neuf = await compteNeuf("Jardins sans prix");
    assert.equal(await aDejaUnPrix(neuf), false);
  });

  await cas("le prix d'une autre entreprise ne l'éteint pas", async () => {
    const voisin = await compteNeuf("Jardins du voisin");
    await creerTarif(voisin, { intitule: "Main d'œuvre", prix: "220", unite: "jour/homme" });
    const neuf = await compteNeuf("Jardins sans prix");
    assert.equal(await aDejaUnPrix(voisin), true, "le voisin a bien son prix");
    assert.equal(await aDejaUnPrix(neuf), false, "le tarif du voisin éteint la carte d'un autre");
  });

  await cas("un tarif l'éteint, et le retirer la rallume", async () => {
    const neuf = await compteNeuf("Jardins au tarif");
    const tarif = await creerTarif(neuf, { intitule: "Broyeur", prix: "180", unite: "jour" });
    assert.equal(await aDejaUnPrix(neuf), true);
    await supprimerTarif(neuf, tarif.id);
    assert.equal(await aDejaUnPrix(neuf), false, "un tarif retiré compte encore");
  });

  await cas("une case de grille l'éteint, sans aucun tarif", async () => {
    const neuf = await compteNeuf("Jardins à la grille");
    await poserPrixGrille(neuf, "haie", CELLULE_HAIE, "17.50");
    assert.equal(await aDejaUnPrix(neuf), true);
  });

  console.log(`\nCe qui éteint la carte « Vos prix » : ${echecs} échec(s).`);
  process.exit(echecs > 0 ? 1 : 0);
}

main();
