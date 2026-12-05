import assert from "node:assert";
import { verdictCle } from "./rappel-cle-scaleway.mjs";

// Le rappel doit parler à temps, se taire quand c'est loin, et ne JAMAIS se
// taire faute de date : un rappel muet par défaut est exactement l'oubli qu'il
// prétend empêcher.

const le = (j: string) => new Date(`${j}T12:00:00Z`);
let echecs = 0;
function cas(nom: string, f: () => void) {
  try {
    f();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

console.log("Le rappel de la clé de déploiement Scaleway");
cas("loin de l'échéance : silence", () => assert.equal(verdictCle("2027-12-04", le("2026-12-05")).alerte, false));
cas("31 jours avant : silence", () => assert.equal(verdictCle("2027-12-04", le("2027-11-03")).alerte, false));
cas("30 jours avant : alerte", () => {
  const v = verdictCle("2027-12-04", le("2027-11-04"));
  assert.equal(v.alerte, true);
  assert.match((v as { corps: string }).corps, /dans 30 jours/);
});
cas("le jour même : alerte", () => assert.match((verdictCle("2027-12-04", le("2027-12-04")) as { corps: string }).corps, /aujourd'hui/));
cas("expirée : alerte, et dit que les mises à jour ne partent plus", () =>
  assert.match((verdictCle("2027-12-04", le("2027-12-10")) as { corps: string }).corps, /a expiré[\s\S]*ne partent plus/));
cas("date absente : alerte", () => assert.equal(verdictCle(undefined, le("2026-12-05")).alerte, true));
cas("date vide : alerte", () => assert.equal(verdictCle("  ", le("2026-12-05")).alerte, true));
cas("date au format français : alerte, pas silence", () => assert.equal(verdictCle("04/12/2027", le("2026-12-05")).alerte, true));
cas("date impossible : alerte", () => assert.equal(verdictCle("2027-02-30", le("2026-12-05")).alerte, true));
cas("le corps nomme aussi la clé des fichiers", () => assert.match((verdictCle("2027-12-04", le("2027-12-01")) as { corps: string }).corps, /cause-fichiers[\s\S]*STORAGE_S3_SECRET_ACCESS_KEY/));
cas("le corps nomme aussi la clé Brevo", () => assert.match((verdictCle("2027-12-04", le("2027-12-01")) as { corps: string }).corps, /BREVO_API_KEY/));
cas("le corps dit où remettre la date", () => assert.match((verdictCle("2027-12-04", le("2027-12-01")) as { corps: string }).corps, /SCW_CLE_EXPIRE_LE/));

console.log(echecs ? `\n${echecs} échec(s)` : "\nTout est vert");
process.exit(echecs ? 1 : 0);
