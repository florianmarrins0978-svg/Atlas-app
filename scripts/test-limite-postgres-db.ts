// LE LIMITEUR DE PRODUCTION, DANS POSTGRESQL (migration 0214, 4 décembre 2026).
//
// ═══════════════════════════════════════════════════════════════════════════
// **CE QUE CETTE SUITE DÉFEND.** Redis quitte la production : tous les seuils
// (connexion, création de compte, réponse à un devis, carte, adresses…) se
// comptent désormais dans `limites_debit`. Un compteur faux ici, c'est soit une
// porte ouverte au martèlement, soit un artisan mis dehors sans raison. Les
// deux sens sont éprouvés.
//
// **Elle tourne sous `atlas_app`**, le rôle de l'application, jamais sous un
// rôle qui traverse tout : un droit oublié dans la migration doit la faire
// rougir ici, pas en production.
//
// **Et elle éprouve la CHARGE**, parce que c'est la question posée par le
// patron le 4 décembre 2026 : *« si un jour il y a 1000 ou 10 000 utilisateurs
// en même temps, faut pas qu'il y ait de problème »*. Mille essais simultanés
// sur une même clé doivent donner mille, pas neuf cent quatre-vingt-dix.
//
// **Elle ne vide jamais la base** : elle ne touche que ses propres clés, et la
// purge ne retire que des lignes échues (`CLAUDE.md` §5).

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { pool } from "../src/server/db/client";
import { _reinitialiserEnvPourTests } from "../src/server/env";
import { fermerLimiteur, rendreLimite, verifierLimite, _reinitialiserMagasinPourTests } from "../src/server/rate-limit";
import { MagasinLimitePostgres, empreinteDeCle, purgerLimitesEchues } from "../src/server/rate-limit/postgres";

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

/** Une clé propre à cette exécution : deux passages ne se marchent jamais dessus. */
const TOUR = `essai-pg-${process.pid}-${Date.now()}`;
const cle = (nom: string) => `${TOUR}:${nom}`;
const clesTouchees = new Set<string>();
function noter(c: string) {
  clesTouchees.add(empreinteDeCle(c));
  return c;
}

async function ligne(c: string) {
  const { rows } = await pool.query<{ compte: number; expire_dans_ms: string }>(
    `SELECT compte, (EXTRACT(EPOCH FROM (expire_a - now())) * 1000)::bigint AS expire_dans_ms
       FROM limites_debit WHERE empreinte = $1`,
    [empreinteDeCle(c)]
  );
  return rows[0] ? { compte: rows[0].compte, expireDansMs: Number(rows[0].expire_dans_ms) } : null;
}

/** Fait expirer la fenêtre d'une clé, sans attendre : on recule son échéance. */
async function faireExpirer(c: string) {
  await pool.query(`UPDATE limites_debit SET expire_a = now() - interval '1 second' WHERE empreinte = $1`, [
    empreinteDeCle(c),
  ]);
}

const magasin = new MagasinLimitePostgres();
const MINUTE = 60_000;

async function main() {
  console.log("=== Le limiteur de production, dans PostgreSQL ===\n");

  await essai("la suite tourne sous atlas_app, le rôle de l'application", async () => {
    const { rows } = await pool.query<{ u: string }>("SELECT current_user AS u");
    assert.equal(rows[0].u, "atlas_app", "cette suite doit tourner sous atlas_app : sous un autre rôle, un droit oublié passerait");
  });

  await essai("la table est UNLOGGED : ses écritures n'attendent pas le disque", async () => {
    const { rows } = await pool.query<{ p: string }>(
      "SELECT relpersistence AS p FROM pg_class WHERE relname = 'limites_debit' AND relkind = 'r'"
    );
    assert.equal(rows.length, 1, "la table limites_debit n'existe pas : la migration 0214 n'est pas passée");
    assert.equal(rows[0].p, "u", "limites_debit est journalisée : chaque essai attendrait le disque");
  });

  // ─── Le seuil ──────────────────────────────────────────────────────────────

  await essai("max essais passent, le suivant est refusé avec une attente positive", async () => {
    const c = noter(cle("seuil"));
    for (let i = 1; i <= 5; i++) {
      const r = await magasin.verifierEtIncrementer(c, 5, 15 * MINUTE);
      assert.equal(r.autorise, true, `l'essai ${i} sur 5 est refusé`);
    }
    const refus = await magasin.verifierEtIncrementer(c, 5, 15 * MINUTE);
    assert.equal(refus.autorise, false, "le sixième essai passe : le seuil ne tient pas");
    if (refus.autorise) return;
    assert.ok(refus.retryAfterMs > 0, `attente nulle ou négative : ${refus.retryAfterMs}`);
    assert.ok(refus.retryAfterMs <= 15 * MINUTE, `attente plus longue que la fenêtre : ${refus.retryAfterMs}`);
  });

  await essai("la fenêtre appartient au PREMIER essai : les suivants ne la repoussent pas", async () => {
    const c = noter(cle("echeance"));
    await magasin.verifierEtIncrementer(c, 10, MINUTE);
    await pool.query(`UPDATE limites_debit SET expire_a = now() + interval '5 seconds' WHERE empreinte = $1`, [
      empreinteDeCle(c),
    ]);
    await magasin.verifierEtIncrementer(c, 10, MINUTE);
    const l = await ligne(c);
    assert.ok(l && l.expireDansMs <= 5000, `l'échéance a été repoussée par le second essai : ${l?.expireDansMs} ms`);
  });

  await essai("un martèlement ne fait pas grossir le compte au delà de max + 1", async () => {
    const c = noter(cle("plafond"));
    for (let i = 0; i < 20; i++) await magasin.verifierEtIncrementer(c, 3, MINUTE);
    assert.equal((await ligne(c))?.compte, 4);
  });

  await essai("une fenêtre expirée repart à 1, avec une nouvelle échéance", async () => {
    const c = noter(cle("expiree"));
    for (let i = 0; i < 4; i++) await magasin.verifierEtIncrementer(c, 3, MINUTE);
    await faireExpirer(c);
    const r = await magasin.verifierEtIncrementer(c, 3, MINUTE);
    assert.equal(r.autorise, true, "la fenêtre expirée refuse encore : la porte resterait fermée pour toujours");
    const l = await ligne(c);
    assert.equal(l?.compte, 1);
    assert.ok(l && l.expireDansMs > 50_000, `nouvelle échéance trop courte : ${l?.expireDansMs} ms`);
  });

  // ─── Rendre ────────────────────────────────────────────────────────────────

  await essai("rendre redescend d'un, et jamais sous zéro", async () => {
    const c = noter(cle("rendre"));
    await magasin.verifierEtIncrementer(c, 5, MINUTE);
    await magasin.rendre(c);
    assert.equal((await ligne(c))?.compte, 0);
    await magasin.rendre(c);
    await magasin.rendre(c);
    assert.equal((await ligne(c))?.compte, 0, "le compte est passé sous zéro");
  });

  await essai("rendre ne rouvre jamais une fenêtre expirée", async () => {
    const c = noter(cle("rendre-expiree"));
    await magasin.verifierEtIncrementer(c, 5, MINUTE);
    await magasin.verifierEtIncrementer(c, 5, MINUTE);
    await faireExpirer(c);
    await magasin.rendre(c);
    assert.equal((await ligne(c))?.compte, 2, "rendre a touché une ligne échue");
  });

  await essai("rendre sur une clé inconnue ne crée rien", async () => {
    const c = noter(cle("jamais-vue"));
    await magasin.rendre(c);
    assert.equal(await ligne(c), null);
  });

  await essai("cinq connexions réussies n'empêchent pas la sixième (le défaut du 17 septembre)", async () => {
    const c = noter(cle("reussites"));
    for (let i = 0; i < 6; i++) {
      const r = await magasin.verifierEtIncrementer(c, 5, 15 * MINUTE);
      assert.equal(r.autorise, true, `la connexion ${i + 1} est refusée alors que les précédentes ont réussi`);
      await magasin.rendre(c);
    }
  });

  // ─── Ce qui est écrit en base ──────────────────────────────────────────────

  await essai("la clé n'est jamais écrite en clair, seulement son empreinte SHA-256", async () => {
    const c = noter(cle("connexion:jean.dupont@exemple.fr:203.0.113.7"));
    await magasin.verifierEtIncrementer(c, 5, MINUTE);
    const attendue = createHash("sha256").update(c).digest("hex");
    const { rows } = await pool.query<{ empreinte: string }>("SELECT empreinte FROM limites_debit WHERE empreinte = $1", [attendue]);
    assert.equal(rows.length, 1, "la ligne n'est pas rangée sous l'empreinte SHA-256 de la clé");
    const { rows: fuites } = await pool.query(
      "SELECT 1 FROM limites_debit WHERE empreinte LIKE '%exemple.fr%' OR empreinte LIKE '%203.0.113%'"
    );
    assert.equal(fuites.length, 0, "une adresse e-mail ou IP est écrite en clair");
  });

  await essai("deux jetons qui ne diffèrent que par la casse ont deux compteurs", async () => {
    const a = noter(cle("jeton:AbCdEf"));
    const b = noter(cle("jeton:abcdef"));
    await magasin.verifierEtIncrementer(a, 1, MINUTE);
    const r = await magasin.verifierEtIncrementer(b, 1, MINUTE);
    assert.equal(r.autorise, true, "deux jetons distincts partagent un compteur : l'un bloquerait l'autre");
  });

  // ─── La charge ─────────────────────────────────────────────────────────────

  await essai("1 000 essais SIMULTANÉS sur une même clé sont comptés 1 000 fois, sans en perdre", async () => {
    const c = noter(cle("simultanes"));
    // **La ligne existe AVANT la rafale**, sinon on n'éprouve que la création.
    // Payé en écrivant cette suite : une version « lire puis écrire » passait
    // au vert tant que la clé était neuve, et perdait des centaines d'essais
    // dès qu'elle ne l'était plus.
    const premier = await magasin.verifierEtIncrementer(c, 600, MINUTE);
    const debut = performance.now();
    const resultats = await Promise.all(
      Array.from({ length: 999 }, () => magasin.verifierEtIncrementer(c, 600, MINUTE))
    );
    const ms = performance.now() - debut;
    const autorises = [premier, ...resultats].filter((r) => r.autorise).length;
    assert.equal(autorises, 600, `${autorises} essais autorisés pour un seuil de 600 : le compteur perd des écritures`);
    assert.equal((await ligne(c))?.compte, 601);
    console.log(`    (1 000 essais sur UNE clé : ${Math.round(ms)} ms, ${Math.round(1000 / (ms / 1000))} par seconde)`);
  });

  await essai("5 000 essais simultanés sur 5 000 clés différentes : chacune compte 1", async () => {
    const cles = Array.from({ length: 5000 }, (_, i) => noter(cle(`dispersee-${i}`)));
    const debut = performance.now();
    const resultats = await Promise.all(cles.map((c) => magasin.verifierEtIncrementer(c, 5, MINUTE)));
    const ms = performance.now() - debut;
    assert.ok(resultats.every((r) => r.autorise), "un premier essai a été refusé");
    const { rows } = await pool.query<{ n: string }>(
      "SELECT count(*) AS n FROM limites_debit WHERE empreinte = ANY($1) AND compte = 1",
      [cles.map(empreinteDeCle)]
    );
    assert.equal(Number(rows[0].n), 5000);
    console.log(`    (5 000 clés : ${Math.round(ms)} ms, ${Math.round(5000 / (ms / 1000))} par seconde)`);
  });

  // ─── La purge ──────────────────────────────────────────────────────────────

  await essai("la purge retire les lignes échues, par paquets, et garde les vivantes", async () => {
    const vivante = noter(cle("vivante"));
    await magasin.verifierEtIncrementer(vivante, 5, MINUTE);
    // 12 000 lignes échues : plus de deux paquets de purge.
    await pool.query(
      `INSERT INTO limites_debit (empreinte, compte, expire_a)
       SELECT encode(sha256(($1 || ':echue-' || g)::bytea), 'hex'), 1, now() - interval '1 minute'
         FROM generate_series(1, 12000) g`,
      [TOUR]
    );
    const purgees = await purgerLimitesEchues();
    assert.ok(purgees >= 12000, `${purgees} lignes purgées sur 12 000 échues : la purge s'arrête au premier paquet`);
    const { rows } = await pool.query("SELECT 1 FROM limites_debit WHERE expire_a <= now()");
    assert.equal(rows.length, 0, "des lignes échues survivent à la purge");
    assert.notEqual(await ligne(vivante), null, "la purge a emporté un compteur encore valable");
  });

  // ─── Le chemin réel : verifierLimite, en production ────────────────────────

  /**
   * **En production, PostgreSQL TOUJOURS, même si REDIS_URL est posée.** C'est
   * ce qui garantit que son espace (de profil banc, en production, avec un
   * Redis) éprouve le chemin exact de Scaleway, et non un autre.
   */
  for (const redis of ["avec REDIS_URL posée", "sans REDIS_URL"] as const) {
    await essai(`en production, ${redis}, verifierLimite compte dans PostgreSQL`, async () => {
      const sauvegarde = { ...process.env };
      Object.assign(process.env, {
        NODE_ENV: "production",
        ATLAS_PROFIL: "banc",
        AUTH_SECRET: process.env.AUTH_SECRET ?? "secret-de-banc-non-utilise-en-production-000",
        CRON_SECRET: process.env.CRON_SECRET ?? "secret-de-tache-planifiee-de-banc",
      });
      if (redis === "avec REDIS_URL posée") process.env.REDIS_URL = "redis://127.0.0.1:6379";
      else delete process.env.REDIS_URL;
      _reinitialiserEnvPourTests();
      _reinitialiserMagasinPourTests();
      try {
        const c = noter(cle(`production-${redis}`));
        const r = await verifierLimite(c, { max: 2, fenetreMs: MINUTE });
        assert.equal(r.autorise, true);
        assert.equal((await ligne(c))?.compte, 1, "rien n'est écrit dans limites_debit : la production compte ailleurs");
        await rendreLimite(c);
        assert.equal((await ligne(c))?.compte, 0, "rendreLimite n'a pas redescendu le compteur PostgreSQL");
      } finally {
        await fermerLimiteur();
        for (const k of Object.keys(process.env)) if (!(k in sauvegarde)) delete process.env[k];
        Object.assign(process.env, sauvegarde);
        _reinitialiserEnvPourTests();
      }
    });
  }

  // Ménage : seulement nos clés.
  await pool.query("DELETE FROM limites_debit WHERE empreinte = ANY($1)", [[...clesTouchees]]);
  await fermerLimiteur();
  await pool.end();

  if (echecs > 0) {
    console.log(`\n${echecs} test(s) en échec.`);
    process.exit(1);
  }
  console.log("\nTous les tests réussis.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
