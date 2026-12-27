import assert from "node:assert";
import { GARDE_MAX_JOURS, RETARD_MAX_HEURES, verdictDesCopies } from "./guetter-sauvegarde.mjs";

// Le verdict du guetteur de la copie horaire (SCW-21), sur des listes du
// compartiment telles que `aws s3api list-objects-v2` les rend. Règle pure,
// sans réseau : ne pas savoir alerte autant qu'une copie manquante.

let echecs = 0;
function cas(nom: string, verifier: () => void) {
  try {
    verifier();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

const MAINTENANT = new Date("2026-12-27T10:41:00Z");
const copie = (cle: string, quand: string, taille = 4_000_000) => ({ Key: cle, LastModified: quand, Size: taille });

cas("une copie de vingt minutes : rien à dire", () => {
  const v = verdictDesCopies({ Contents: [copie("horaire/atlas-2026-12-27-102000Z.sql.gz", "2026-12-27T10:20:31.000Z")] }, MAINTENANT);
  assert.equal(v.alerte, false);
});

cas("la plus récente compte, pas la première de la liste", () => {
  const v = verdictDesCopies(
    {
      Contents: [copie("horaire/atlas-2026-12-26-102000Z.sql.gz", "2026-12-26T10:20:00Z"), copie("horaire/atlas-2026-12-27-102000Z.sql.gz", "2026-12-27T10:20:00Z")],
    },
    MAINTENANT
  );
  assert.equal(v.alerte, false);
  assert.equal(v.alerte === false && v.derniere, "horaire/atlas-2026-12-27-102000Z.sql.gz");
});

cas(`au-delà de ${RETARD_MAX_HEURES} heures : alerte, avec l'âge et le nom`, () => {
  const v = verdictDesCopies({ Contents: [copie("horaire/atlas-2026-12-27-062000Z.sql.gz", "2026-12-27T06:20:00Z")] }, MAINTENANT);
  assert.equal(v.alerte, true);
  assert.match(String(v.corps), /4 heures.*atlas-2026-12-27-062000Z/);
});

cas("aucune copie : alerte", () => {
  assert.equal(verdictDesCopies({ Contents: [] }, MAINTENANT).alerte, true);
  assert.equal(verdictDesCopies({}, MAINTENANT).alerte, true);
});

cas("une liste illisible : alerte, on ne sait pas n'est pas tout va bien", () => {
  const v = verdictDesCopies({ illisible: true }, MAINTENANT);
  assert.equal(v.alerte, true);
  assert.match(String(v.corps), /pas pu lire/);
});

cas("un fichier minuscule n'est pas une copie", () => {
  assert.equal(verdictDesCopies({ Contents: [copie("horaire/atlas-2026-12-27-102000Z.sql.gz", "2026-12-27T10:20:00Z", 20)] }, MAINTENANT).alerte, true);
});

cas("un fichier qui n'a pas le nom d'une copie ne compte pas", () => {
  const v = verdictDesCopies({ Contents: [copie("horaire/essai.txt", "2026-12-27T10:20:00Z")] }, MAINTENANT);
  assert.equal(v.alerte, true);
});

cas("une date illisible alerte au lieu de passer pour récente", () => {
  assert.equal(verdictDesCopies({ Contents: [copie("horaire/atlas-x.sql.gz", "hier")] }, MAINTENANT).alerte, true);
});

cas(`une copie de plus de ${GARDE_MAX_JOURS} jours : les copies ne s'effacent plus, alerte`, () => {
  const v = verdictDesCopies(
    { Contents: [copie("horaire/atlas-2026-11-20-102000Z.sql.gz", "2026-11-20T10:20:00Z"), copie("horaire/atlas-2026-12-27-102000Z.sql.gz", "2026-12-27T10:20:00Z")] },
    MAINTENANT
  );
  assert.equal(v.alerte, true);
  assert.match(String(v.corps), /37 jours.*ne s'effacent plus/);
  assert.match(String(v.corps), /expirer-copies-horaires/);
});

cas("trente jours de copies : rien à dire, et le poids total se dit", () => {
  const v = verdictDesCopies(
    { Contents: [copie("horaire/atlas-2026-11-27-112000Z.sql.gz", "2026-11-27T11:20:00Z", 100_000), copie("horaire/atlas-2026-12-27-102000Z.sql.gz", "2026-12-27T10:20:00Z", 100_000)] },
    MAINTENANT
  );
  assert.equal(v.alerte, false);
  assert.equal(v.alerte === false && v.octets, 200_000);
});

cas("l'alerte dit où regarder", () => {
  const v = verdictDesCopies({ Contents: [] }, MAINTENANT);
  assert.match(String(v.corps), /cause-sauvegarde[\s\S]*Logs/);
});

if (echecs > 0) {
  console.error(`\n${echecs} échec(s).`);
  process.exit(1);
}
console.log("\nTout est vert.");
