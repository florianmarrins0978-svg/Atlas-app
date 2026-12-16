// CE QUE L'APPLICATION SAIT DE LA PERSONNE, LU EN UNE REQUÊTE (`lirePersonne`).
//
// **7 décembre 2026.** Avant chaque écran, cinq questions sur la personne
// partaient l'une après l'autre (son code e-mail, son compte, ses conditions
// acceptées, la coupure de ses jetons, son entreprise, sa charte), soit quinze
// allers vers la base. Elles partent désormais ensemble. Cette suite tient les
// deux moitiés de ce changement :
//
//   1. **chaque réponse est celle d'avant**, comparée à ce que la base dit
//      vraiment, y compris quand la personne n'existe plus ou qu'une voisine a
//      ses propres lignes (sous `atlas_app`, la RLS s'applique) ;
//   2. **la lecture tient en quatre allers**, et le réglage de la personne ne
//      survit pas à sa transaction : une connexion rendue au pool ne porte
//      jamais l'identité d'une autre.
//
// Les gardes elles-mêmes (`garde-etapes-du-compte.ts`) et `getCurrentCtx`
// lisent ces champs sans rien décider de neuf : leurs décisions sont éprouvées
// par leurs propres suites.
import assert from "node:assert/strict";
import { sql } from "drizzle-orm";
import pg from "pg";
import { db, pool } from "../src/server/db/client";
import { creerEntreprise } from "../src/server/repositories/entreprises";
import { lirePersonne } from "../src/server/repositories/personne";
import { verificationEnAttente } from "../src/server/repositories/verification-email";
import {
  documentsAAccepter,
  documentsEnVigueur,
  resteAAccepter,
  utilisateurExiste,
  versionsEnVigueur,
} from "../src/server/repositories/documents-legaux";
import { coupureDesJetons } from "../src/server/repositories/compte";
import { charteDeLaPersonne } from "../src/server/repositories/charte-personne";
import { nettoyerBase } from "./_test-db";

let reussis = 0;
let rates = 0;

async function essai(nom: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`✅ ${nom}`);
    reussis++;
  } catch (err) {
    console.error(`❌ ${nom}`);
    console.error(`   ${err instanceof Error ? err.message : err}`);
    rates++;
  }
}

/**
 * Les lignes de décor s'écrivent sous le rôle qui traverse la RLS : la suite
 * pose ce que les écrans auraient posé, et ne prouve rien par là. Ce qui est
 * éprouvé se lit, ensuite, sous `atlas_app`.
 */
//
// **L'adresse vient d'`ATLAS_BASE_SUPER`, comme dans les autres suites**
// (`test-credits-ia-db.ts`), et la base de l'atelier est gardée. La version
// d'avant fabriquait `postgres` SANS mot de passe : vert ici, où le
// super-utilisateur entre sans en donner, rouge en CI à chaque poussée depuis
// le 16 décembre 2026 (« client password must be a string »).
function adresseSuperUtilisateur(): string {
  const url = new URL(process.env.ATLAS_BASE_SUPER?.trim() || "postgresql://postgres:postgres_ci_pw@localhost:5432/atlas_test");
  url.pathname = new URL(process.env.DATABASE_URL!).pathname;
  return url.toString();
}

async function sousLeSuperUtilisateur<T>(fn: (c: pg.Client) => Promise<T>): Promise<T> {
  const client = new pg.Client({ connectionString: adresseSuperUtilisateur() });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}

/** Compte les requêtes envoyées par `pg` pendant `fn` (le protocole, pas drizzle). */
async function compterLesAllers(fn: () => Promise<unknown>): Promise<string[]> {
  const vues: string[] = [];
  const query = pg.Client.prototype.query;
  pg.Client.prototype.query = function (this: pg.Client, ...args: unknown[]) {
    const premier = args[0] as string | { text?: string };
    vues.push(typeof premier === "string" ? premier : (premier?.text ?? "?"));
    return (query as (...a: unknown[]) => unknown).apply(this, args);
  } as typeof query;
  try {
    await fn();
  } finally {
    pg.Client.prototype.query = query;
  }
  return vues;
}

async function main() {
  await nettoyerBase();

  const a = await creerEntreprise({ nom: "Chez A" }, { email: "a@personne.local", nom: "Anne Amiot" });
  const b = await creerEntreprise({ nom: "Chez B" }, { email: "b@personne.local", nom: "Bruno Berger" });
  const seconde = await creerEntreprise({ nom: "Seconde de A" }, { email: "a2@personne.local", nom: "Autre" });
  const sansEntreprise = await creerEntreprise({ nom: "Éphémère" }, { email: "c@personne.local", nom: "Chloé" });
  const coupure = new Date("2026-11-30T10:15:00.000Z");

  const [cgu] = (await versionsEnVigueur()).filter((d) => d.acceptationRequise);
  assert.ok(cgu, "la base d'essai porte au moins un document à accepter (migrations)");

  await sousLeSuperUtilisateur(async (c) => {
    // A : jetons coupés, charte choisie, une acceptation, et une SECONDE
    // adhésion, plus récente, que la première ne doit pas masquer.
    await c.query(`UPDATE users SET jetons_valides_depuis = $1, charte = 'nuit' WHERE id = $2`, [coupure, a.utilisateurId]);
    await c.query(
      `INSERT INTO membres_entreprise (entreprise_id, utilisateur_id, role, created_at)
       VALUES ($1, $2, 'proprietaire', now() + interval '1 day')`,
      [seconde.entreprise.id, a.utilisateurId]
    );
    await c.query(`INSERT INTO acceptations_documents (utilisateur_id, document_id) VALUES ($1, $2)`, [a.utilisateurId, cgu.id]);
    // B : un code en attente, et rien d'accepté.
    await c.query(
      `INSERT INTO codes_verification_email (utilisateur_id, empreinte, expire_le) VALUES ($1, 'x', now() + interval '1 hour')`,
      [b.utilisateurId]
    );
    // C : un compte sans aucune adhésion (l'anomalie que `getCurrentCtx` refuse).
    await c.query(`DELETE FROM membres_entreprise WHERE utilisateur_id = $1`, [sansEntreprise.utilisateurId]);
  });

  console.log("\n1. Chaque réponse est celle de la base");

  await essai("la personne, ses jetons, sa charte, sa première entreprise et ses acceptations", async () => {
    const p = await lirePersonne(a.utilisateurId);
    assert.equal(p.existe, true);
    assert.ok(p.jetonsValidesDepuis instanceof Date, "la coupure arrive en date, pas en texte");
    assert.equal(p.jetonsValidesDepuis?.toISOString(), coupure.toISOString());
    assert.equal(p.charte, "nuit");
    assert.equal(p.verificationEnAttente, false);
    assert.equal(p.entrepriseId, a.entreprise.id, "la PREMIÈRE adhésion, comme getCurrentCtx l'a toujours prise");
    assert.deepEqual(p.acceptations, [{ documentId: cgu.id, type: cgu.type }]);
  });

  await essai("le code d'une voisine ne se lit pas chez A, ni ses acceptations chez B", async () => {
    const pa = await lirePersonne(a.utilisateurId);
    const pb = await lirePersonne(b.utilisateurId);
    assert.equal(pa.verificationEnAttente, false);
    assert.equal(pb.verificationEnAttente, true);
    assert.deepEqual(pb.acceptations, []);
    assert.equal(pb.entrepriseId, b.entreprise.id);
    assert.equal(pb.jetonsValidesDepuis, null);
    assert.equal(pb.charte, null);
  });

  await essai("un compte sans adhésion existe, sans entreprise", async () => {
    const p = await lirePersonne(sansEntreprise.utilisateurId);
    assert.equal(p.existe, true);
    assert.equal(p.entrepriseId, null);
  });

  await essai("une personne qui n'existe pas rend une fiche vide", async () => {
    const p = await lirePersonne("00000000-0000-4000-8000-000000000000");
    assert.deepEqual(p, {
      existe: false,
      jetonsValidesDepuis: null,
      charte: null,
      verificationEnAttente: false,
      entrepriseId: null,
      acceptations: [],
    });
  });

  console.log("\n2. Les fonctions d'avant lisent la même chose");

  await essai("code, existence, coupure, charte : les mêmes réponses par les deux portes", async () => {
    for (const u of [a.utilisateurId, b.utilisateurId, sansEntreprise.utilisateurId, "00000000-0000-4000-8000-000000000000"]) {
      const p = await lirePersonne(u);
      assert.equal(await verificationEnAttente(u), p.verificationEnAttente);
      assert.equal(await utilisateurExiste(u), p.existe);
      assert.equal((await coupureDesJetons(u))?.toISOString(), p.jetonsValidesDepuis?.toISOString());
      assert.equal(await charteDeLaPersonne(u), p.charte === "nuit" ? "nuit" : null);
    }
  });

  await essai("la garde (versions seules) et l'écran des conditions (textes) gardent les mêmes documents", async () => {
    const versions = await versionsEnVigueur();
    const textes = await documentsEnVigueur();
    assert.deepEqual(
      versions.map((d) => [d.id, d.type, d.version, d.acceptationRequise]),
      textes.map((d) => [d.id, d.type, d.version, d.acceptationRequise])
    );
    for (const u of [a.utilisateurId, b.utilisateurId]) {
      const pourLaGarde = resteAAccepter(versions, await lirePersonne(u), new Date()).map((d) => d.id);
      const pourLEcran = (await documentsAAccepter(u)).map((d) => d.id);
      assert.deepEqual(pourLaGarde, pourLEcran);
    }
    assert.ok(
      !resteAAccepter(versions, await lirePersonne(a.utilisateurId), new Date()).some((d) => d.id === cgu.id),
      "un document accepté ne se redemande pas"
    );
    assert.ok(
      resteAAccepter(versions, await lirePersonne(b.utilisateurId), new Date()).some((d) => d.id === cgu.id),
      "B n'a rien accepté : la garde doit le renvoyer aux conditions"
    );
  });

  console.log("\n3. Quatre allers, et une personne qui ne survit pas à sa transaction");

  await essai("la personne se lit en quatre allers : ouvrir, poser la personne, lire, fermer", async () => {
    const allers = await compterLesAllers(() => lirePersonne(a.utilisateurId));
    assert.equal(allers.length, 4, `allers : ${allers.map((t) => t.slice(0, 40)).join(" | ")}`);
  });

  await essai("aucune connexion rendue ne garde app.utilisateur_id", async () => {
    for (let i = 0; i < 5; i++) {
      await lirePersonne(i % 2 ? a.utilisateurId : b.utilisateurId);
      const r = await db.execute(sql`SELECT coalesce(current_setting('app.utilisateur_id', true), '') AS u`);
      assert.equal((r.rows[0] as { u: string }).u, "");
    }
  });

  await essai("sans la personne posée, la RLS ne laisse rien voir de son code (le contrôle sait échouer)", async () => {
    // Ce que lirait la même requête sans `set_config` : si la politique ne
    // filtrait plus, ce contrôle verrait la ligne de B et rougirait.
    const r = await db.execute(sql`SELECT count(*)::int AS n FROM codes_verification_email`);
    assert.equal((r.rows[0] as { n: number }).n, 0);
  });
}

main()
  .catch((err) => {
    console.error(err);
    rates++;
  })
  .finally(async () => {
    console.log(`\n${reussis} réussis, ${rates} échoués`);
    await pool.end();
    process.exit(rates > 0 ? 1 : 0);
  });
