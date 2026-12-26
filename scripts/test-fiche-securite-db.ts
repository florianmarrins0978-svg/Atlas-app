import assert from "node:assert/strict";
import { Client } from "pg";
import { nettoyerBase } from "./_test-db";
import { pool } from "../src/server/db/client";
import * as entreprisesRepo from "../src/server/repositories/entreprises";
import * as chantiersRepo from "../src/server/repositories/chantiers";
import * as photosRepo from "../src/server/repositories/photos";
import {
  attacherPhotoALaFiche,
  completerLaFicheSignee,
  contexteDuChantier,
  detacherPhotoDeLaFiche,
  enregistrerLaFiche,
  ficheDuChantier,
  listerLesFichesSignees,
  marquerTransmise,
  memoireDeLEntreprise,
  ouvrirLaFiche,
  photoTenueParUneFiche,
  rouvrirLaFiche,
} from "../src/server/repositories/fiches-securite";
import { signerEnEssai } from "./_signer-la-fiche";
import { cocher, contenuVide, estCoche } from "../src/lib/fiche-securite";

// LA FICHE DE SÉCURITÉ, EN BASE — sous `atlas_app`, donc sous la RLS.
//
// Ce qui se prouve ici et nulle part ailleurs : une entreprise ne voit jamais
// la fiche d'une autre ; un chantier n'a qu'une fiche ; ce qui est gardé d'une
// fiche à l'autre l'est par ENTREPRISE ; et une photo qu'une fiche montre ne
// part pas en purge quand on l'efface de la pellicule — le piège des retours
// (migration 0080), rejoué pour la fiche (migration 0099).

let echecs = 0;
async function essai(nom: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}`);
    console.log(`    ${(e as Error).message}`);
  }
}

const admin = new Client({ connectionString: process.env.DATABASE_ADMIN_URL });
const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAEklEQVQIW2NkYGD4z8DAwMAAAAgEAQC6xj9EAAAAAElFTkSuQmCC";

async function main() {
  console.log("=== La fiche de sécurité, en base ===\n");
  await admin.connect();
  await nettoyerBase();
  const A = await entreprisesRepo.creerEntreprise({ nom: "Paysages A", telephone: "06 11 11 11 11" }, { email: `securite-a-${Date.now()}@test.local`, nom: "Anne" });
  const B = await entreprisesRepo.creerEntreprise({ nom: "Paysages B" }, { email: `securite-b-${Date.now()}@test.local`, nom: "Bruno" });
  const ctxA = { utilisateurId: A.utilisateurId, entrepriseId: A.entreprise.id };
  const ctxB = { utilisateurId: B.utilisateurId, entrepriseId: B.entreprise.id };
  const chantierA = await chantiersRepo.creerChantier(ctxA, { nom: "Chêne Rialland" });
  const autreA = await chantiersRepo.creerChantier(ctxA, { nom: "Tilleuls Bernard" });
  const chantierB = await chantiersRepo.creerChantier(ctxB, { nom: "Platane Durand" });

  await essai("un chantier sans fiche n'en a pas ; l'ouvrir en crée UNE, vide, et la rouvrir rend la même", async () => {
    assert.equal(await ficheDuChantier(ctxA, chantierA.id), null);
    const f1 = await ouvrirLaFiche(ctxA, chantierA.id);
    assert.equal(f1.chantierId, chantierA.id);
    assert.equal(f1.signeeLe, null);
    assert.equal(f1.etapeVue, 0);
    assert.equal(Object.keys(f1.contenu.coches).length, 0, "rien n'est coché sur une fiche neuve");
    const f2 = await ouvrirLaFiche(ctxA, chantierA.id);
    assert.equal(f2.id, f1.id, "une fiche par chantier, pas une par ouverture");
  });

  await essai("ce qu'Atlas sait du chantier arrive sans ressaisie : l'entreprise, son téléphone, le patron", async () => {
    const c = await contexteDuChantier(ctxA, chantierA.id);
    assert.ok(c);
    assert.equal(c.chantierNom, "Chêne Rialland");
    assert.equal(c.entreprise.nom, "Paysages A");
    assert.equal(c.entreprise.telephone, "06 11 11 11 11");
    assert.equal(c.patron.nom, "Anne");
    assert.equal(c.numeroDevis, null, "pas de devis : rien d'inventé");
    assert.equal(await contexteDuChantier(ctxB, chantierA.id), null, "le chantier de A n'existe pas pour B");
  });

  await essai("l'entreprise B ne voit pas la fiche de A, ni ne peut l'écrire", async () => {
    assert.equal(await ficheDuChantier(ctxB, chantierA.id), null);
    const ecrit = await enregistrerLaFiche(ctxB, chantierA.id, { contenu: cocher(contenuVide(), "travaux", "Haubanage"), etapeVue: 2, loiLue: true });
    assert.equal(ecrit, null, "l'UPDATE de B ne touche aucune ligne de A");
    const deA = await ficheDuChantier(ctxA, chantierA.id);
    assert.ok(deA && !estCoche(deA.contenu, "travaux", "Haubanage"));
  });

  await essai("enregistrer garde le contenu et l'étape ; ce qui est coché revient sur la fiche SUIVANTE de la même entreprise, pas chez B", async () => {
    let contenu = cocher(contenuVide(), "travaux", "Élagage d’entretien");
    contenu = { ...contenu, mainDOeuvre: "3 personnes en CDI", lieuTrousse: "camion", pointDeRencontre: "portail", gps: "48, 1" };
    const f = await enregistrerLaFiche(ctxA, chantierA.id, { contenu, etapeVue: 3, loiLue: true });
    assert.ok(f);
    assert.equal(f.etapeVue, 3);
    assert.equal(f.loiLue, true);
    const memoire = await memoireDeLEntreprise(ctxA);
    assert.equal(memoire.mainDOeuvre, "3 personnes en CDI");
    assert.deepEqual(memoire.coches.travaux, ["Élagage d’entretien"]);
    const suivante = await ouvrirLaFiche(ctxA, autreA.id);
    assert.ok(estCoche(suivante.contenu, "travaux", "Élagage d’entretien"), "*« tout ce qui se coche reste enregistré pour les fiches suivantes »*");
    assert.equal(suivante.contenu.lieuTrousse, "camion");
    assert.equal(suivante.contenu.pointDeRencontre, "", "le point de rencontre est propre au chantier");
    assert.equal(suivante.contenu.gps, "");
    const deB = await ouvrirLaFiche(ctxB, chantierB.id);
    assert.equal(deB.contenu.mainDOeuvre, "", "la mémoire de A n'est pas celle de B");
    assert.equal(Object.keys(deB.contenu.coches).length, 0);
  });

  await essai("signer pose la date, le nom, le trait ; transmettre pose sa date ; rouvrir efface tout ça", async () => {
    const signee = await signerEnEssai(ctxA, chantierA.id, { signaturePng: PNG, signataire: "  Anne Rialland " });
    assert.ok(signee?.signeeLe);
    assert.equal(signee.signataire, "Anne Rialland");
    assert.equal(signee.signaturePng, PNG);
    assert.equal(signee.transmiseLe, null);
    const transmise = await marquerTransmise(ctxA, chantierA.id);
    assert.ok(transmise?.transmiseLe);
    assert.equal(await marquerTransmise(ctxA, chantierA.id), null, "transmettre deux fois ne réécrit pas la date");
    assert.equal(await signerEnEssai(ctxB, chantierA.id, { signaturePng: PNG, signataire: "Bruno" }), null, "B ne signe pas la fiche de A");
    const rouverte = await rouvrirLaFiche(ctxA, chantierA.id, { memeTransmise: true });
    assert.ok(rouverte);
    assert.equal(rouverte.signeeLe, null);
    assert.equal(rouverte.signaturePng, null);
    assert.equal(rouverte.transmiseLe, null);
    assert.ok(estCoche(rouverte.contenu, "travaux", "Élagage d’entretien"), "rouvrir garde le contenu : on re-signe, on ne recommence pas");
  });

  await essai("la liste de Paysage : les fiches SIGNÉES, de A seulement", async () => {
    await signerEnEssai(ctxA, chantierA.id, { signaturePng: PNG, signataire: "Anne" });
    await ouvrirLaFiche(ctxB, chantierB.id);
    await signerEnEssai(ctxB, chantierB.id, { signaturePng: PNG, signataire: "Bruno" });
    const deA = await listerLesFichesSignees(ctxA);
    assert.deepEqual(deA.map((f) => f.chantierNom), ["Chêne Rialland"], "la fiche non signée de « Tilleuls Bernard » n'y est pas, ni celle de B");
    assert.equal(deA[0].client, "Sans client");
    assert.equal(deA[0].signataire, "Anne");
  });

  // ─── SIGNÉE N'EST PAS ENREGISTRÉE — sa règle du 14 octobre 2026 : *« si un
  // des gars n'a pas signé, le document ne doit pas pouvoir être enregistré »*.
  // Une fiche qui a une équipe n'entre dans Paysage qu'une fois enregistrée ;
  // la lecture s'ajoute à une fiche signée sans la rouvrir, et rouvrir l'efface.
  await essai("une fiche avec une équipe n'entre dans Paysage qu'enregistrée ; rouvrir efface lectures et enregistrement", async () => {
    const pin = await chantiersRepo.creerChantier(ctxA, { nom: "Pin Lebrun" });
    await ouvrirLaFiche(ctxA, pin.id);
    const avecEquipe = { ...contenuVide(), equipe: [{ nom: "Anne", present: true, formations: [], sst: "", gsa: "" }, { nom: "Paul", present: true, formations: [], sst: "", gsa: "" }] };
    await enregistrerLaFiche(ctxA, pin.id, { contenu: avecEquipe, etapeVue: 6, loiLue: true });
    await signerEnEssai(ctxA, pin.id, { signaturePng: PNG, signataire: "Anne" });
    const noms = async () => (await listerLesFichesSignees(ctxA)).map((x) => x.chantierNom);
    assert.ok(!(await noms()).includes("Pin Lebrun"), "une fiche signée mais pas enregistrée est dans Paysage");

    assert.equal(await completerLaFicheSignee(ctxB, pin.id, (c) => ({ ...c, finaliseeLe: new Date().toISOString() })), null, "B a complété la fiche de A");
    const lue = await completerLaFicheSignee(ctxA, pin.id, (c) => ({ ...c, lectures: [{ nom: "Paul", png: PNG, le: new Date().toISOString() }] }));
    assert.equal(lue?.contenu.lectures.length, 1, "la lecture de Paul n'est pas écrite");
    const finalisee = await completerLaFicheSignee(ctxA, pin.id, (c) => ({ ...c, finaliseeLe: new Date().toISOString() }));
    assert.ok(finalisee?.contenu.finaliseeLe, "l'enregistrement n'est pas écrit");
    assert.ok((await noms()).includes("Pin Lebrun"), "la fiche enregistrée n'est pas dans Paysage");
    assert.equal(await completerLaFicheSignee(ctxA, pin.id, (c) => ({ ...c, lectures: [] })), null, "une fiche enregistrée a été modifiée sans la rouvrir");

    const rouverte = await rouvrirLaFiche(ctxA, pin.id, { memeTransmise: true });
    assert.equal(rouverte?.contenu.lectures.length, 0, "rouvrir garde des lectures d'une version qui n'existe plus");
    assert.equal(rouverte?.contenu.finaliseeLe, null, "rouvrir garde l'enregistrement");
    assert.equal(await completerLaFicheSignee(ctxA, pin.id, (c) => c), null, "une fiche non signée a reçu une lecture");
  });

  // ─── SIGNÉE, ELLE EST FIGÉE ; TRANSMISE, SEUL LE PATRON LA ROUVRE ─────────
  //
  // Sa règle du 13 octobre 2026 : *« s'il se trompe, il faut qu'il puisse
  // supprimer une photo ; s'il a mal fait sa signature, la supprimer pour la
  // refaire. Une fois le document envoyé, il ne faut plus qu'il puisse ni
  // modifier sa signature, ni retirer une photo. »* La campagne de sécurité de
  // l'établi QA avait trouvé la porte : « Modifier » rouvrait une fiche déjà
  // transmise, pour n'importe quel rôle, et l'enregistrement réécrivait une fiche
  // signée sans passer par « Modifier ».
  await essai("une fiche signée est figée : ni réécrite, ni re-signée, ni augmentée d'une photo sans « Modifier »", async () => {
    const saule = await chantiersRepo.creerChantier(ctxA, { nom: "Saule Martin" });
    await ouvrirLaFiche(ctxA, saule.id);
    await enregistrerLaFiche(ctxA, saule.id, { contenu: cocher(contenuVide(), "travaux", "Abattage"), etapeVue: 6, loiLue: true });
    await signerEnEssai(ctxA, saule.id, { signaturePng: PNG, signataire: "Anne" });

    const reecrite = await enregistrerLaFiche(ctxA, saule.id, { contenu: cocher(contenuVide(), "travaux", "Haubanage"), etapeVue: 6, loiLue: true });
    assert.equal(reecrite, null, "le contenu d'une fiche signée a été réécrit sans la rouvrir");
    const apres = await ficheDuChantier(ctxA, saule.id);
    assert.ok(apres && estCoche(apres.contenu, "travaux", "Abattage") && !estCoche(apres.contenu, "travaux", "Haubanage"));

    assert.equal(await signerEnEssai(ctxA, saule.id, { signaturePng: PNG, signataire: "Quelqu'un d'autre" }), null, "une fiche signée a été re-signée par-dessus");
    assert.equal((await ficheDuChantier(ctxA, saule.id))?.signataire, "Anne");

    const ajout = await photosRepo.ajouterPhoto(ctxA, saule.id, {
      storageKey: `chantiers/${saule.id}/photos/apres-coup.jpg`,
      mimeType: "image/jpeg",
      tailleOctets: 10,
      nomOriginal: "apres-coup.jpg",
      checksum: "c".repeat(64),
    });
    assert.ok(ajout.ok);
    assert.equal(await attacherPhotoALaFiche(ctxA, saule.id, ajout.photo.id), false, "une photo a été ajoutée à une fiche signée");
    assert.equal(await photoTenueParUneFiche(ctxA, ajout.photo.id), false);
  });

  await essai("signée mais pas transmise, elle se rouvre pour refaire la signature ; transmise, seul celui qui en a le droit la rouvre", async () => {
    const frene = await chantiersRepo.creerChantier(ctxA, { nom: "Frêne Lucas" });
    await ouvrirLaFiche(ctxA, frene.id);
    await signerEnEssai(ctxA, frene.id, { signaturePng: PNG, signataire: "Anne" });
    const pourResigner = await rouvrirLaFiche(ctxA, frene.id, { memeTransmise: false });
    assert.ok(pourResigner, "une fiche pas encore transmise ne s'est pas rouverte : il ne pourrait plus refaire sa signature");
    assert.equal(pourResigner.signeeLe, null);

    await signerEnEssai(ctxA, frene.id, { signaturePng: PNG, signataire: "Anne" });
    await marquerTransmise(ctxA, frene.id);
    assert.equal(await rouvrirLaFiche(ctxA, frene.id, { memeTransmise: false }), null, "une fiche transmise s'est rouverte sans le droit de le faire");
    const intacte = await ficheDuChantier(ctxA, frene.id);
    assert.ok(intacte?.signeeLe && intacte.transmiseLe, "la fiche transmise a perdu sa signature ou sa date d'envoi");

    const parLePatron = await rouvrirLaFiche(ctxA, frene.id, { memeTransmise: true });
    assert.ok(parLePatron && parLePatron.signeeLe === null && parLePatron.transmiseLe === null);
  });

  // La campagne de sécurité du 13 octobre 2026 a trouvé que cette protection
  // ne protégeait rien : le fichier restait, mais la photo, effacée de la
  // pellicule, disparaissait du PDF, qui ne lit que les photos vivantes. Et le
  // geste existait pour n'importe quelle photo de l'entreprise. Une photo de la
  // fiche ne part donc plus que par la fiche, tant qu'elle n'est pas signée.
  await essai("une photo qu'une fiche montre ne s'efface pas par la pellicule", async () => {
    const ajout = await photosRepo.ajouterPhoto(ctxA, chantierA.id, {
      storageKey: `chantiers/${chantierA.id}/photos/fiche-securite-essai.jpg`,
      mimeType: "image/jpeg",
      tailleOctets: 10,
      nomOriginal: "fiche.jpg",
      checksum: "a".repeat(64),
    });
    assert.ok(ajout.ok);
    const photoId = ajout.photo.id;
    // La fiche de A est signée par un cas précédent : on la rouvre, comme
    // « Modifier » à l'écran, sans quoi elle ne s'écrit plus.
    const fiche = await rouvrirLaFiche(ctxA, chantierA.id, { memeTransmise: true });
    assert.ok(fiche);
    await enregistrerLaFiche(ctxA, chantierA.id, { contenu: { ...fiche.contenu, photoIds: [photoId] }, etapeVue: 6, loiLue: true });
    assert.equal(await photoTenueParUneFiche(ctxA, photoId), true);
    const enPurgeAvant = Number((await admin.query<{ n: number }>("SELECT count(*)::int AS n FROM fichiers_a_purger")).rows[0].n);
    const refus = await photosRepo.supprimerPhoto(ctxA, photoId);
    assert.equal(refus.ok, false, "la photo de la fiche s'est effacée par la pellicule");
    const enPurgeApres = Number((await admin.query<{ n: number }>("SELECT count(*)::int AS n FROM fichiers_a_purger")).rows[0].n);
    assert.equal(enPurgeApres, enPurgeAvant, "le fichier de la fiche a été mis en purge");
    assert.ok((await photosRepo.listerPhotos(ctxA, chantierA.id)).some((p) => p.id === photoId), "la photo a disparu, donc du PDF aussi");
  });

  await essai("retirer de la fiche une photo qui n'y est pas est refusé : la photo d'un autre chantier reste", async () => {
    const orme = await chantiersRepo.creerChantier(ctxA, { nom: "Orme Petit" });
    await ouvrirLaFiche(ctxA, orme.id);
    const charme = await chantiersRepo.creerChantier(ctxA, { nom: "Charme Roux" });
    const ailleurs = await photosRepo.ajouterPhoto(ctxA, charme.id, {
      storageKey: `chantiers/${charme.id}/photos/du-client.jpg`,
      mimeType: "image/jpeg",
      tailleOctets: 10,
      nomOriginal: "du-client.jpg",
      checksum: "d".repeat(64),
    });
    assert.ok(ailleurs.ok);
    const r = await detacherPhotoDeLaFiche(ctxA, orme.id, ailleurs.photo.id);
    assert.equal(r.ok, false, "une photo étrangère à la fiche a été « retirée », donc ouverte à l'effacement");
    assert.ok((await photosRepo.listerPhotos(ctxA, charme.id)).some((p) => p.id === ailleurs.photo.id));
  });

  // ─── CHACUNE CHEZ SOI — sa règle du 22 septembre 2026 ─────────────────────
  //
  // *« Les photos dans la fiche de sécurité restent à l'intérieur de la fiche,
  // et les photos de la fiche client restent à l'intérieur de la feuille
  // travaux à faire. »* Les deux vivent dans la même table : ce qui les sépare
  // est la liaison `fiches_securite_photos`, et elle se pose DÈS l'ajout.
  await essai("une photo posée sur la fiche sort des photos du chantier ; celle du client y reste", async () => {
    const duClient = await photosRepo.ajouterPhoto(ctxA, autreA.id, {
      storageKey: `chantiers/${autreA.id}/photos/pellicule.jpg`,
      mimeType: "image/jpeg",
      tailleOctets: 10,
      nomOriginal: "pellicule.jpg",
      checksum: "b".repeat(64),
    });
    const deLaFiche = await photosRepo.ajouterPhoto(ctxA, autreA.id, {
      storageKey: `chantiers/${autreA.id}/photos/croquis.jpg`,
      mimeType: "image/jpeg",
      tailleOctets: 10,
      nomOriginal: "croquis.jpg",
      checksum: "c".repeat(64),
    });
    assert.ok(duClient.ok && deLaFiche.ok);
    await ouvrirLaFiche(ctxA, autreA.id);

    const avant = await photosRepo.listerPhotosHorsFicheDeSecurite(ctxA, autreA.id);
    assert.equal(avant.length, 2, "les deux photos du chantier devraient être là avant l'attache");

    // **Sans le moindre enregistrement de la fiche** : c'est tout le point —
    // entre la photo posée et le prochain « Suivant », elle ne doit pas
    // apparaître dans « Travaux à faire ».
    assert.equal(await attacherPhotoALaFiche(ctxA, autreA.id, deLaFiche.photo.id), true);
    const apres = await photosRepo.listerPhotosHorsFicheDeSecurite(ctxA, autreA.id);
    assert.deepEqual(
      apres.map((p) => p.id),
      [duClient.photo.id],
      "la photo de la fiche se voit encore dans les photos du chantier"
    );
    assert.equal(
      (await photosRepo.listerPhotos(ctxA, autreA.id)).length,
      2,
      "les photos du chantier ne sont pas toutes là : l'attache en a perdu une"
    );

    // Et la fiche, elle, la porte — sinon la photo ne serait visible nulle part.
    const fiche = await ficheDuChantier(ctxA, autreA.id);
    assert.deepEqual(fiche?.contenu.photoIds, [deLaFiche.photo.id]);
  });

  await essai("la retirer de la fiche la rend au chantier ; une fiche SIGNÉE garde les siennes", async () => {
    const fiche = await ficheDuChantier(ctxA, autreA.id);
    assert.ok(fiche);
    const photoId = fiche.contenu.photoIds[0];
    assert.ok(photoId, "le cas précédent n'a rien attaché : rien à retirer");

    const retiree = await detacherPhotoDeLaFiche(ctxA, autreA.id, photoId);
    assert.equal(retiree.ok, true);
    const rendues = await photosRepo.listerPhotosHorsFicheDeSecurite(ctxA, autreA.id);
    assert.equal(rendues.length, 2, "la photo détachée ne revient pas dans les photos du chantier");
    assert.equal(await photoTenueParUneFiche(ctxA, photoId), false);

    // Rattachée, puis signée : elle ne se retire plus — la fiche fait foi.
    await attacherPhotoALaFiche(ctxA, autreA.id, photoId);
    await signerEnEssai(ctxA, autreA.id, { signaturePng: PNG, signataire: "Anne" });
    const refus = await detacherPhotoDeLaFiche(ctxA, autreA.id, photoId);
    assert.equal(refus.ok, false, "une fiche signée a laissé retirer sa photo");
    assert.equal(await photoTenueParUneFiche(ctxA, photoId), true);
  });

  await essai("sans contexte d'entreprise, la table ne rend rien (FORCE ROW LEVEL SECURITY)", async () => {
    const { rows } = await admin.query("SELECT count(*)::int AS n FROM fiches_securite");
    assert.equal(Number(rows[0].n), 0, "le propriétaire voit des fiches sans contexte : la RLS n'est pas forcée");
  });

  await admin.end();
  await pool.end();
  console.log(echecs === 0 ? "\n✅ La fiche de sécurité tient en base." : `\n❌ ${echecs} cas en échec.`);
  process.exit(echecs === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
