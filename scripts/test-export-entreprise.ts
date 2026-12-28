import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pool } from "../src/server/db/client";
import { AccesRefuseError } from "../src/server/db/with-entreprise";
import { exporterEntreprise } from "../src/server/repositories/export-entreprise";
import { nettoyerBase } from "./_test-db";
import { insererEntrepriseBrute } from "./_sous-son-contexte";

// Ce que doit prouver cette suite, et rien d'autre :
//
// 1. **Rien ne manque.** Une sauvegarde incomplète est le pire des deux
//    mondes : on croit avoir ses données et on ne s'aperçoit du trou que le
//    jour où on en a besoin. Le contrôle d'exhaustivité ci-dessous interroge la
//    base elle-même — il attrapera donc une table AJOUTÉE DEMAIN et oubliée
//    dans l'export, ce qu'aucune relecture ne ferait.
// 2. **Rien ne fuit.** Un export est l'endroit le plus tentant pour contourner
//    l'isolation, et le seul où une fuite passerait inaperçue : le patron
//    n'ouvrira jamais un fichier de trois mille lignes pour vérifier qu'aucun
//    client d'une autre société n'y figure.

let passed = 0;
let failed = 0;
async function test(nom: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`✅ ${nom}`);
    passed++;
  } catch (err) {
    console.error(`❌ ${nom}`);
    console.error(`   ${err instanceof Error ? err.message : err}`);
    failed++;
  }
}

async function creerEntrepriseComplete(nom: string) {
  const entrepriseId = await insererEntrepriseBrute(pool, { nom: nom });
  const { rows: u } = await pool.query(`INSERT INTO users (email, nom) VALUES ($1,$2) RETURNING id`, [
    `${nom.toLowerCase().replace(/\s/g, "-")}@test.local`,
    nom,
  ]);
  const utilisateurId = u[0].id as string;
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(`SELECT set_config('app.entreprise_id', $1, true)`, [entrepriseId]);
    await client.query(
      `INSERT INTO membres_entreprise (entreprise_id, utilisateur_id, role) VALUES ($1,$2,'proprietaire')`,
      [entrepriseId, utilisateurId]
    );
    await client.query(`INSERT INTO entreprise_compteurs (entreprise_id) VALUES ($1)`, [entrepriseId]);
    await client.query("COMMIT");
  } finally {
    client.release();
  }
  return { entrepriseId, utilisateurId };
}

/** Un chantier garni : client, prestation, photo, note vocale, devis. */
async function garnir(entrepriseId: string, marqueur: string) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(`SELECT set_config('app.entreprise_id', $1, true)`, [entrepriseId]);
    const { rows: c } = await client.query(
      `INSERT INTO clients (entreprise_id, nom, telephone) VALUES ($1,$2,$3) RETURNING id`,
      [entrepriseId, `Client ${marqueur}`, "0600000000"]
    );
    const { rows: ch } = await client.query(
      `INSERT INTO chantiers (entreprise_id, client_id, nom) VALUES ($1,$2,$3) RETURNING id`,
      [entrepriseId, c[0].id, `Chantier ${marqueur}`]
    );
    const chantierId = ch[0].id as string;
    await client.query(
      `INSERT INTO prestations (entreprise_id, chantier_id, libelle) VALUES ($1,$2,$3)`,
      [entrepriseId, chantierId, `Taille de haie ${marqueur}`]
    );
    await client.query(
      `INSERT INTO liaisons_bancaires (entreprise_id, session_id, comptes, banque, accord_jusqu_au)
       VALUES ($1,$2,ARRAY['compte-1'],'Banque ' || $3, now() + interval '90 days')`,
      [entrepriseId, `session-secrete-${marqueur}`, marqueur]
    );
    await client.query(
      `INSERT INTO liaisons_plateformes (entreprise_id, plateforme, identifiant, secret_chiffre)
       VALUES ($1,'pennylane',$2,$3)`,
      [entrepriseId, `identifiant-${marqueur}`, `secret-chiffre-${marqueur}`]
    );
    await client.query(
      `INSERT INTO photos (entreprise_id, chantier_id, storage_key, mime_type, taille_octets, checksum)
       VALUES ($1,$2,$3,'image/jpeg',1024,'abc')`,
      [entrepriseId, chantierId, `photos/${marqueur}-1.jpg`]
    );
    await client.query(
      `INSERT INTO notes_vocales (entreprise_id, chantier_id, storage_key, mime_type, taille_octets, checksum, transcription, transcription_statut)
       VALUES ($1,$2,$3,'audio/webm',2048,'def',$4,'reussie')`,
      [entrepriseId, chantierId, `audios/${marqueur}-1.webm`, `Dictée ${marqueur}`]
    );
    await client.query("COMMIT");
    return { chantierId, clientId: c[0].id as string };
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}

/** Toutes les tables de la base portant une colonne `entreprise_id`. */
async function tablesScopeesParEntreprise(): Promise<string[]> {
  const { rows } = await pool.query<{ table_name: string }>(
    `SELECT c.table_name
       FROM information_schema.columns c
       JOIN information_schema.tables t
         ON t.table_schema = c.table_schema AND t.table_name = c.table_name
      WHERE c.table_schema = 'public'
        AND c.column_name = 'entreprise_id'
        AND t.table_type = 'BASE TABLE'
      ORDER BY c.table_name`
  );
  return rows.map((r) => r.table_name);
}

// Tables qui portent bien une entreprise mais n'ont RIEN à faire dans une
// sauvegarde téléchargeable. Chaque exclusion est motivée : si l'une d'elles
// disparaît un jour de la base, la suite le dira plutôt que de laisser une
// exception périmée couvrir une vraie omission.
const EXCLUSIONS_MOTIVEES: Record<string, string> = {
  // Ce registre existe pour que chaque exclusion soit écrite, pas décidée en
  // silence dans la requête.
  //
  // Les idées pour l'appli : sa décision du 6 novembre 2026, posée devant la
  // question « je les mets dans le fichier de Mes données ? » : *« Non, on
  // s'en fout. Les idées, les gens, ils s'en foutent de ça. »* Ce sont des
  // messages envoyés à l'éditeur d'Atlas, pas des données du métier.
  idees: "des messages adressés à l'éditeur d'Atlas, hors de Mes données par sa décision du 6 novembre 2026",
  // Les notifications sur le téléphone (9 décembre 2026). Ce qu'il a choisi de
  // faire sonner vit sur l'entreprise (`notifications_telephone`) et part avec
  // elle. Ces deux tables-là ne sont pas son métier :
  abonnements_notifications:
    "l'adresse de réception d'un navigateur et ses deux clés de chiffrement : propres à cet appareil et à " +
    "cette installation de Cause, elles ne se restaurent nulle part ailleurs, et une copie n'en ferait " +
    "qu'un secret de plus en circulation (comme la session qui relit sa banque)",
  notifications_poussees:
    "le registre de ce qui a déjà sonné, pour qu'un rappel ne sonne pas deux fois : un journal de la " +
    "tournée, aucune donnée de son métier",
  // Les relances de la facture Cause qui attend (migration 0280).
  relances_factures_atlas:
    "le registre des relances parties pour une facture Cause qui attend, pour qu'aucune ne parte deux " +
    "fois : un journal du réveil de l'heure, aucune donnée de son métier, comme notifications_poussees",
};

/** Les tables qui portent une entreprise, absentes de l'export, et que rien n'excuse. */
function tablesOubliees(enBase: readonly string[], exportees: ReadonlySet<string>): string[] {
  return enBase.filter((t) => !exportees.has(t) && !(t in EXCLUSIONS_MOTIVEES));
}

async function main() {
  await nettoyerBase();

  const A = await creerEntrepriseComplete("Export A");
  const B = await creerEntrepriseComplete("Export B");
  await garnir(A.entrepriseId, "A");
  await garnir(B.entrepriseId, "B");

  await test("l'export rend les données de l'entreprise", async () => {
    const e = await exporterEntreprise(A);
    assert.equal(e.compte.entreprises, 1);
    assert.equal(e.compte.clients, 1);
    assert.equal(e.compte.chantiers, 1);
    assert.equal(e.compte.prestations, 1);
    assert.equal(e.tables.clients?.[0]?.nom, "Client A");
    assert.equal(e.entrepriseId, A.entrepriseId);
    assert.equal(e.versionFormat, 1);
  });

  // ─── L'ARCHIVE EMPORTE LE LOGO ET LES TICKETS ────────────────────────────
  //
  // **Ils manquaient, et c'était connu depuis le lot Sauvegarde.** Les lignes
  // `achats_tva` partaient bien, mais pas la photo du ticket qu'elles nomment —
  // or c'est le papier qui vaut preuve devant l'administration. Une archive
  // « toutes mes données » qui rend « Total Access, 62,40 € » sans le
  // justificatif est incomplète au sens qui compte. Corrigé le 29 août 2026.
  await test("l'archive DÉCLARE le logo et les tickets de caisse", async () => {
    const source = readFileSync("src/server/repositories/export-entreprise.ts", "utf8");
    // On vise la COLLECTE, pas un compte de fichiers : une entreprise d'essai
    // peut n'avoir ni logo ni ticket, et un contrôle qui ne mesure rien passe
    // au vert sans rien prouver (`CLAUDE.md` §5).
    // La facture d'un fournisseur entrée aux achats (migration 0248) se range
    // parmi les factures reçues, « Facture », jamais en « Ticket » de caisse.
    assert.match(
      source,
      /ajouter\(a\.photoCle,\s*a\.factureRecueId\s*\?\s*"facture-recue"\s*:\s*"ticket-tva"/,
      "les photos de tickets de caisse ne sont pas jointes à l'archive, ou une facture y part en ticket"
    );
    assert.match(
      source,
      /ajouter\(ent\.logoStorageKey[^)]*"logo"\)/,
      "le logo de l'entreprise n'est pas joint à l'archive"
    );
  });

  await test("aucune donnée d'une autre entreprise n'y figure", async () => {
    const e = await exporterEntreprise(A);
    // Le contrôle porte sur le fichier ENTIER, pas sur une table choisie :
    // c'est le fichier que le patron enverra, et une fuite dans n'importe
    // laquelle de ses vingt-trois tables serait une fuite.
    const rendu = JSON.stringify(e);
    assert.doesNotMatch(rendu, /Client B/, "un client de l'autre société est dans l'export");
    assert.doesNotMatch(rendu, /Chantier B/, "un chantier de l'autre société est dans l'export");
    assert.doesNotMatch(rendu, /Export B/, "l'autre société est nommée dans l'export");
    assert.ok(!rendu.includes(B.entrepriseId), "l'identifiant de l'autre société est dans l'export");
  });

  await test("un utilisateur étranger à l'entreprise n'obtient rien", async () => {
    await assert.rejects(
      () => exporterEntreprise({ utilisateurId: B.utilisateurId, entrepriseId: A.entrepriseId }),
      AccesRefuseError
    );
  });

  await test("les fichiers rattachés sont listés, sans doublon", async () => {
    const e = await exporterEntreprise(A);
    const cles = e.fichiers.map((f) => f.storageKey);
    assert.ok(cles.includes("photos/A-1.jpg"), "la photo manque");
    // Sa demande du 26 décembre 2026 : aucun audio de dictée dans l'archive.
    assert.ok(!cles.includes("audios/A-1.webm"), "l'audio d'une dictée transcrite part encore");
    assert.equal(new Set(cles).size, cles.length, "une clé est listée deux fois");
    assert.equal(e.fichiers.find((f) => f.storageKey === "photos/A-1.jpg")?.origine, "photo");
  });

  await test("les fichiers se rangent sous le nom du client, jamais sous un identifiant", async () => {
    // Sa capture du 26 septembre 2026 : l'app Fichiers lui montrait trente
    // dossiers « 0b2034d5-11bb-4…a9c-bfab46c53450 ». L'archive recopiait la clé
    // de stockage ; c'est le chemin rendu ici qui part dans le zip.
    const e = await exporterEntreprise(A);
    const photo = e.fichiers.find((f) => f.storageKey === "photos/A-1.jpg");
    assert.match(photo?.chemin ?? "", /^fichiers\/Client A\/Chantier A\/Photos\/Photo \d{4}-\d{2}-\d{2}\.jpg$/);
    const uuid = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
    for (const f of e.fichiers) assert.doesNotMatch(f.chemin, uuid, `un identifiant dans « ${f.chemin} »`);
  });

  await test("aucun audio de dictée ne part, transcrite ou non ; ses mots restent", async () => {
    const e = await exporterEntreprise(A);
    const notes = e.tables.notes_vocales as { transcription: string | null }[];
    assert.equal(notes[0]?.transcription, "Dictée A", "les mots de la dictée manquent");

    // Sa décision du 26 décembre 2026 : sans exception, même sans transcription.
    const client = await pool.connect();
    let chantierId = "";
    try {
      await client.query("BEGIN");
      await client.query(`SELECT set_config('app.entreprise_id', $1, true)`, [A.entrepriseId]);
      const { rows } = await client.query(
        `INSERT INTO chantiers (entreprise_id, nom) VALUES ($1,'Sans mots') RETURNING id`,
        [A.entrepriseId]
      );
      chantierId = rows[0].id as string;
      await client.query(
        `INSERT INTO notes_vocales (entreprise_id, chantier_id, storage_key, mime_type, taille_octets, checksum, transcription_statut)
         VALUES ($1,$2,'audios/A-2.webm','audio/webm',2048,'ghi','echouee')`,
        [A.entrepriseId, chantierId]
      );
      await client.query("COMMIT");
      const avec = await exporterEntreprise(A);
      assert.ok(
        !avec.fichiers.some((f) => f.storageKey === "audios/A-2.webm"),
        "l'audio d'une dictée non transcrite part encore"
      );
    } finally {
      // Une insertion tombée laisse la transaction en échec : on la referme
      // avant le ménage (sans transaction ouverte, ROLLBACK ne fait rien).
      await client.query("ROLLBACK");
      try {
        if (chantierId) {
          await client.query("BEGIN");
          await client.query(`SELECT set_config('app.entreprise_id', $1, true)`, [A.entrepriseId]);
          await client.query(`DELETE FROM chantiers WHERE id = $1`, [chantierId]);
          await client.query("COMMIT");
        }
      } finally {
        client.release();
      }
    }
  });

  await test("AUCUNE table portant une entreprise n'est oubliée", async () => {
    // Le contrôle qui compte. Il interroge la base, jamais une liste écrite à
    // la main : une table ajoutée demain et oubliée dans l'export fera échouer
    // cette ligne, au lieu de disparaître silencieusement des sauvegardes.
    const enBase = await tablesScopeesParEntreprise();
    const e = await exporterEntreprise(A);
    const exportees = new Set(Object.keys(e.tables));
    const oubliees = tablesOubliees(enBase, exportees);
    assert.deepEqual(
      oubliees,
      [],
      `Ces tables portent un entreprise_id et ne sont PAS dans l'export : ${oubliees.join(", ")}. ` +
        "Les ajouter à src/server/repositories/export-entreprise.ts, ou les inscrire dans " +
        "EXCLUSIONS_MOTIVEES avec la raison."
    );

    // L'inverse : une exclusion qui ne correspond plus à aucune table est une
    // dispense périmée, et une dispense périmée couvre la prochaine omission.
    const perimees = Object.keys(EXCLUSIONS_MOTIVEES).filter((t) => !enBase.includes(t));
    assert.deepEqual(perimees, [], `Exclusions sans table correspondante : ${perimees.join(", ")}`);
  });

  await test("le contrôle d'exhaustivité sait échouer", async () => {
    // Un contrôle jamais vu rouge ne prouve rien (AGENTS.md). On lui présente
    // ici l'état dégradé qu'il prétend détecter : une table scopée absente de
    // l'export.
    const enBase = await tablesScopeesParEntreprise();
    const exportees = new Set(Object.keys((await exporterEntreprise(A)).tables));
    exportees.delete("clients");
    // La MÊME règle que le contrôle qu'il éprouve : recopiée sans les
    // exclusions, elle a rougi le jour où la première s'est écrite (les idées,
    // 6 novembre 2026), sur un contrôle qui marchait.
    assert.deepEqual(tablesOubliees(enBase, exportees), ["clients"], "le contrôle n'a pas vu la table retirée");
  });

  await test("sa banque reliée part dans la sauvegarde, jamais la session qui la relit", async () => {
    const e = await exporterEntreprise(A);
    const [liaison] = (e.tables.liaisons_bancaires ?? []) as Record<string, unknown>[];
    assert.equal(liaison?.banque, "Banque A");
    assert.ok(!("sessionId" in liaison) && !JSON.stringify(e).includes("session-secrete"), "la session du prestataire voyage dans l'archive");
  });

  await test("sa plateforme de facture électronique part dans la sauvegarde, jamais son secret", async () => {
    const e = await exporterEntreprise(A);
    const [liaison] = (e.tables.liaisons_plateformes ?? []) as Record<string, unknown>[];
    assert.equal(liaison?.plateforme, "pennylane");
    // Chiffré ou non, le secret ouvre son compte chez la plateforme : une
    // archive téléchargée voyage, et la clé de l'espace peut voyager avec.
    assert.ok(!("secretChiffre" in liaison) && !JSON.stringify(e).includes("secret-chiffre"), "le secret de la plateforme voyage dans l'archive");
  });

  await test("les tables partagées restent hors de l'export", async () => {
    const e = await exporterEntreprise(A);
    for (const table of ["users", "accounts", "catalogue_prestations", "documents_legaux"]) {
      assert.ok(!(table in e.tables), `${table} n'a rien à faire dans une sauvegarde d'entreprise`);
    }
  });

  await test("une entreprise vide s'exporte quand même", async () => {
    const C = await creerEntrepriseComplete("Export C");
    const e = await exporterEntreprise(C);
    assert.equal(e.compte.clients, 0);
    assert.equal(e.compte.entreprises, 1, "la fiche de l'entreprise doit y être");
    assert.equal(e.fichiers.length, 0);
  });

  
console.log(`\n${passed} réussis, ${failed} échoués.`);
  await pool.end();
  process.exit(failed > 0 ? 1 : 0);
}

void main();
