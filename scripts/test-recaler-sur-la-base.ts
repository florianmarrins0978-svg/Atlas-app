/**
 * Ce que l'écran garde à lui, recalé sur un rendu neuf du serveur, sans base
 * ni écran (`src/lib/recaler-sur-la-base.ts`).
 *
 * Né le 16 décembre 2026, de son point 3 : une ligne reprise par l'assistant
 * pendant que le devis était ouvert n'apparaissait qu'au rechargement
 * (`test-ligne-perdue-par-chaque-porte-e2e`). Étendu le 17 au client, à
 * l'adresse du chantier et à l'émetteur (`test-devis-ouvert-suit-la-base-e2e`),
 * par la même règle. Ce que la suite tient : ce qui arrive d'ailleurs entre,
 * et ce que le doigt écrit ne s'efface jamais.
 */
import assert from "node:assert/strict";
import { recalerLesLignes, recalerSurLaBase } from "../src/lib/recaler-sur-la-base";

let echecs = 0;
function cas(nom: string, fn: () => void) {
  try {
    fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}\n    ${(e as Error).message.split("\n").join("\n    ")}`);
  }
}

type L = { id: string; libelle: string; prixUnitaire: string; tauxTva?: string | null; reponses?: string[] };
const l = (id: string, libelle: string, prixUnitaire = "", autre: Partial<L> = {}): L => ({ id, libelle, prixUnitaire, ...autre });

console.log("Une ligne écrite ailleurs");
cas("la ligne reprise par l'assistant entre, à sa place chez le serveur", () => {
  const avant = [l("a", "Élagage d'un tilleul", "450")];
  const apres = [l("a", "Élagage d'un tilleul", "450"), l("b", "Broyage des branches sur place", "120")];
  const ecran = [l("a", "Élagage d'un tilleul", "450")];
  assert.deepEqual(
    recalerLesLignes(avant, apres, ecran).map((x) => x.libelle),
    ["Élagage d'un tilleul", "Broyage des branches sur place"]
  );
});
cas("une ligne écrite ailleurs en tête du devis se pose en tête", () => {
  const avant = [l("a", "A")];
  const apres = [l("z", "Z"), l("a", "A")];
  assert.deepEqual(recalerLesLignes(avant, apres, [l("a", "A")]).map((x) => x.id), ["z", "a"]);
});
cas("elle passe devant la ligne ouverte que le serveur ne connaît pas", () => {
  const avant = [l("a", "A")];
  const apres = [l("a", "A"), l("b", "B")];
  const ecran = [l("a", "A"), l("ligne-ouverte", "")];
  assert.deepEqual(recalerLesLignes(avant, apres, ecran).map((x) => x.id), ["a", "b", "ligne-ouverte"]);
});
cas("une ligne changée ailleurs prend sa valeur neuve", () => {
  const r = recalerLesLignes([l("a", "A", "100")], [l("a", "A", "150")], [l("a", "A", "100")]);
  assert.equal(r[0].prixUnitaire, "150");
});
cas("une ligne retirée ailleurs sort de l'écran", () => {
  const r = recalerLesLignes([l("a", "A"), l("b", "B")], [l("a", "A")], [l("a", "A"), l("b", "B")]);
  assert.deepEqual(r.map((x) => x.id), ["a"]);
});

console.log("Ce que l'écran porte lui-même");
cas("ce que le doigt écrit ne s'efface pas sous un rendu neuf", () => {
  // Il a quitté la description (écrite en base), il tape déjà le prix.
  const avant = [l("a", "")];
  const apres = [l("a", "Élagage")];
  const ecran = [l("a", "Élagage", "45")];
  assert.deepEqual(recalerLesLignes(avant, apres, ecran)[0], l("a", "Élagage", "45"));
});
cas("un champ retouché pendant que sa première écriture revient reste celui du doigt", () => {
  const r = recalerLesLignes([l("a", "")], [l("a", "Élagage d'un")], [l("a", "Élagage d'un til")]);
  assert.equal(r[0].libelle, "Élagage d'un til");
});
cas("une ligne que l'écran vient de retirer ne revient pas", () => {
  const r = recalerLesLignes([l("a", "A"), l("b", "B")], [l("a", "A"), l("b", "B")], [l("a", "A")]);
  assert.deepEqual(r.map((x) => x.id), ["a"]);
});
cas("une ligne née sur l'écran garde ses valeurs", () => {
  const r = recalerLesLignes([], [l("n", "", "0")], [l("n", "Haie", "")]);
  assert.deepEqual(r, [l("n", "Haie", "")]);
});
cas("la ligne ouverte écrite en base garde son identifiant d'écran, sans doublon", () => {
  const ecran = [l("ligne-ouverte", "Élagage", "4")];
  const r = recalerLesLignes([], [l("R", "Élagage", "0")], ecran, (id) => (id === "R" ? "ligne-ouverte" : id));
  assert.deepEqual(r, ecran);
});
cas("la ligne ouverte suit un changement fait ailleurs, sous son identifiant d'écran", () => {
  const enEcran = (id: string) => (id === "R" ? "ligne-ouverte" : id);
  const r = recalerLesLignes(
    [l("R", "Élagage", "450", { tauxTva: null })],
    [l("R", "Élagage", "450", { tauxTva: "10.00" })],
    [l("ligne-ouverte", "Élagage", "450", { tauxTva: null })],
    enEcran
  );
  assert.deepEqual(r, [l("ligne-ouverte", "Élagage", "450", { tauxTva: "10.00" })]);
});

console.log("Rien ne bouge quand rien n'a bougé");
cas("un rendu identique rend le même tableau, donc aucun rendu de plus", () => {
  const ecran = [l("a", "A", "1", { reponses: ["oui"] })];
  const r = recalerLesLignes([l("a", "A", "1", { reponses: ["oui"] })], [l("a", "A", "1", { reponses: ["oui"] })], ecran);
  assert.equal(r, ecran);
});
cas("des objets neufs au même contenu ne se lisent pas comme un changement", () => {
  const ecran = [l("a", "A", "1", { reponses: ["oui"] })];
  const r = recalerLesLignes([l("a", "A", "1", { reponses: ["oui"] })], [l("a", "A", "1", { reponses: ["oui"] })], ecran);
  assert.equal(r[0], ecran[0]);
});

console.log("Une valeur seule, un objet : la même règle");
cas("l'adresse du chantier changée ailleurs entre à l'écran", () => {
  assert.equal(recalerSurLaBase("", "12 rue des Tilleuls", ""), "12 rue des Tilleuls");
});
cas("l'adresse qu'il tape reste, même si le serveur en rend une autre", () => {
  assert.equal(recalerSurLaBase("", "12 rue des Tilleuls", "8 avenue"), "8 avenue");
});
cas("sa propre écriture revenue du serveur ne bouge rien", () => {
  assert.equal(recalerSurLaBase("", "8 avenue", "8 avenue"), "8 avenue");
});
cas("le serveur inchangé laisse l'écran tel quel", () => {
  assert.equal(recalerSurLaBase("12 rue", "12 rue", "12 ru"), "12 ru");
});
const fiche = (telephone: string, email: string) => ({ nom: "Zorglub", civilite: null as string | null, telephone, email });
cas("le téléphone corrigé par l'assistant entre, l'e-mail qu'il tape reste", () => {
  const r = recalerSurLaBase(fiche("", ""), fiche("0612345678", ""), fiche("", "en.cours@"));
  assert.deepEqual(r, fiche("0612345678", "en.cours@"));
});
cas("rien de changé au serveur : le même objet, donc aucun rendu de plus", () => {
  const ecran = fiche("06", "a@");
  assert.equal(recalerSurLaBase(fiche("", ""), fiche("", ""), ecran), ecran);
});
cas("un champ que le serveur n'avait pas encore entre aussi", () => {
  const r = recalerSurLaBase<Record<string, string>>({ nom: "A" }, { nom: "A", iban: "FR76" }, { nom: "A" });
  assert.deepEqual(r, { nom: "A", iban: "FR76" });
});
cas("une liste se compare entière : changée au serveur et pas à l'écran, elle entre", () => {
  assert.deepEqual(recalerSurLaBase(["a"], ["a", "b"], ["a"]), ["a", "b"]);
});

if (echecs) {
  console.log(`\n${echecs} cas en échec.`);
  process.exit(1);
}
console.log("\nTous les cas passent.");
