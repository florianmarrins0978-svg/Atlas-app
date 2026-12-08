import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { eq, sql } from "drizzle-orm";
import pg from "pg";
import { nettoyerBase } from "./_test-db";
import { creerSonCompte } from "../src/server/repositories/creation-compte";
import { creerEntreprise } from "../src/server/repositories/entreprises";
import { creerChantier, listerChantiers } from "../src/server/repositories/chantiers";
import { AccesRefuseError, LectureSeuleError, lireLEcran, withEntreprise } from "../src/server/db/with-entreprise";
import { abonnements } from "../src/server/db/schema";
import { db, fermerPool } from "../src/server/db/client";
import type { Ctx } from "../src/server/repositories/context";

/**
 * UNE SEULE TRANSACTION POUR LES LECTURES D'UN ÉCRAN, contre la base.
 *
 * Sa phrase du 7 décembre 2026 : *« quand je clique pour passer de page en
 * page, il y a presque une demi-seconde à chaque fois »*. `lireLEcran`
 * (`src/server/db/with-entreprise.ts`) fait lire un écran dans une seule
 * transaction. Ce qu'il ne doit JAMAIS faire, et que cette suite tient :
 *
 *   - servir une autre entreprise, ou une autre personne, sans repasser par
 *     la vérification de son adhésion ;
 *   - perdre une écriture, même avalée par celui qui l'a tentée ;
 *   - rendre autre chose que ce que la lecture rendait seule, quand une
 *     voisine échoue ;
 *   - rendre sa connexion au pool pendant qu'une lecture y travaille encore.
 *
 * Sous `atlas_app`, comme l'application : la RLS s'applique.
 */

let echecs = 0;
async function essai(nom: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}`);
    console.log(`    ${(e as Error).stack ?? (e as Error).message}`);
  }
}

type Trace = { debut: string; lectureSeule: string; entreprise: string };

/** Ce qui distingue une transaction d'une autre : son instant de départ, son mode, son contexte. */
async function trace(ctx: Ctx): Promise<Trace> {
  return withEntreprise(ctx.utilisateurId, ctx.entrepriseId, async (tx) => {
    const r = await tx.execute(
      sql`SELECT now()::text AS debut, current_setting('transaction_read_only') AS lecture_seule, current_setting('app.entreprise_id') AS entreprise`
    );
    const l = r.rows[0] as { debut: string; lecture_seule: string; entreprise: string };
    return { debut: l.debut, lectureSeule: l.lecture_seule, entreprise: l.entreprise };
  });
}

async function nombreDeChantiers(ctx: Ctx): Promise<number> {
  return (await listerChantiers(ctx)).length;
}

async function main() {
  await nettoyerBase();
  const a = await creerEntreprise({ nom: "Atelier A" }, { email: "a@lecture-ecran.fr", nom: "Patron A" });
  const b = await creerEntreprise({ nom: "Atelier B" }, { email: "b@lecture-ecran.fr", nom: "Patron B" });
  const ctxA: Ctx = { utilisateurId: a.utilisateurId, entrepriseId: a.entreprise.id };
  const ctxB: Ctx = { utilisateurId: b.utilisateurId, entrepriseId: b.entreprise.id };
  // Le patron de A a aussi une seconde entreprise, C : la même personne, deux
  // contextes. C'est le cas où une transaction partagée par erreur lirait C
  // sous le contexte de A.
  const c = await creerEntreprise({ nom: "Atelier C" }, { id: a.utilisateurId });
  const ctxC: Ctx = { utilisateurId: a.utilisateurId, entrepriseId: c.entreprise.id };
  await creerChantier(ctxA, { nom: "Haie de A" });
  await creerChantier(ctxB, { nom: "Haie de B" });
  await creerChantier(ctxB, { nom: "Pelouse de B" });
  for (const nom of ["Mur de C", "Bassin de C", "Allée de C"]) await creerChantier(ctxC, { nom });

  console.log("\n=== 1. Les lectures d'un écran partagent sa transaction ===\n");

  await essai("hors d'un écran, chaque lecture a sa transaction, qui peut écrire", async () => {
    const t1 = await trace(ctxA);
    const t2 = await trace(ctxA);
    assert.equal(t1.lectureSeule, "off");
    assert.notEqual(t1.debut, t2.debut, "deux appels hors écran ont partagé une transaction");
  });

  await essai("dans un écran, deux lectures successives lisent dans la même, en lecture seule", async () => {
    const [t1, t2] = await lireLEcran(ctxA, async () => [await trace(ctxA), await trace(ctxA)]);
    assert.equal(t1.lectureSeule, "on", "la lecture n'est pas passée par la transaction de l'écran");
    assert.equal(t1.debut, t2.debut, "les deux lectures ont chacune ouvert une transaction");
    assert.equal(t1.entreprise, ctxA.entrepriseId);
  });

  await essai("cinq lectures lancées ensemble y lisent toutes, et rendent chacune la sienne", async () => {
    const [traces, chantiers] = await lireLEcran(ctxA, () =>
      Promise.all([Promise.all([trace(ctxA), trace(ctxA), trace(ctxA), trace(ctxA)]), nombreDeChantiers(ctxA)])
    );
    assert.equal(new Set(traces.map((t) => t.debut)).size, 1, "les lectures parallèles ne partagent pas la transaction");
    assert.ok(traces.every((t) => t.lectureSeule === "on"));
    assert.equal(chantiers, 1, "A lit autre chose que son chantier");
  });

  await essai("un écran dans un écran lit dans la première, sans en ouvrir une seconde", async () => {
    const [dehors, dedans] = await lireLEcran(ctxA, async () => [await trace(ctxA), await lireLEcran(ctxA, () => trace(ctxA))]);
    assert.equal(dehors.debut, dedans.debut);
  });

  console.log("\n=== 2. Ce qui n'y entre jamais ===\n");

  await essai("une AUTRE entreprise lit dans sa propre transaction, sous son propre contexte", async () => {
    const [tA, tB, nB, tA2] = await lireLEcran(ctxA, async () => [
      await trace(ctxA),
      await trace(ctxB),
      await nombreDeChantiers(ctxB),
      await trace(ctxA),
    ]);
    assert.equal(tB.entreprise, ctxB.entrepriseId, "B a lu sous le contexte de A");
    assert.equal(tB.lectureSeule, "off", "B a lu dans la transaction de l'écran de A");
    assert.equal(nB, 2, "B ne relit pas ses deux chantiers");
    assert.equal(tA2.debut, tA.debut, "après B, A ne relit plus dans son écran");
  });

  await essai("la MÊME personne, dans son AUTRE entreprise : sa propre transaction, son propre contexte", async () => {
    const [tA, tC, nC, nA] = await lireLEcran(ctxA, async () => [
      await trace(ctxA),
      await trace(ctxC),
      await nombreDeChantiers(ctxC),
      await nombreDeChantiers(ctxA),
    ]);
    assert.equal(tC.entreprise, ctxC.entrepriseId, "C a été lue sous le contexte de A");
    assert.equal(tC.lectureSeule, "off");
    assert.notEqual(tC.debut, tA.debut);
    assert.equal(nC, 3, "C ne relit pas ses trois chantiers");
    assert.equal(nA, 1);
  });

  await essai("une AUTRE personne, dans l'entreprise de l'écran : son adhésion est vérifiée, et refusée", async () => {
    await assert.rejects(
      lireLEcran(ctxA, () => trace({ utilisateurId: ctxB.utilisateurId, entrepriseId: ctxA.entrepriseId })),
      AccesRefuseError,
      "le patron de B a lu chez A par la transaction de l'écran"
    );
  });

  await essai("une option (sortir de l'essai, rouvrir le compte) garde sa transaction", async () => {
    const mode = await lireLEcran(ctxA, () =>
      withEntreprise(
        ctxA.utilisateurId,
        ctxA.entrepriseId,
        async (tx) => ((await tx.execute(sql`SELECT current_setting('transaction_read_only') AS m`)).rows[0] as { m: string }).m,
        { pourSortirDeLEssai: true }
      )
    );
    assert.equal(mode, "off");
  });

  await essai("un écran qui ne s'ouvre pas (pas membre) : chaque lecture rend son propre refus", async () => {
    const etranger = { utilisateurId: ctxB.utilisateurId, entrepriseId: ctxA.entrepriseId };
    await assert.rejects(lireLEcran(etranger, () => nombreDeChantiers(etranger)), AccesRefuseError);
  });

  console.log("\n=== 3. Une écriture n'est jamais perdue ===\n");

  await essai("une écriture dans un écran passe par sa propre transaction, et s'écrit", async () => {
    const avant = await nombreDeChantiers(ctxA);
    const cree = await lireLEcran(ctxA, () => creerChantier(ctxA, { nom: "Écrit depuis un écran" }));
    assert.ok(cree?.id);
    assert.equal(await nombreDeChantiers(ctxA), avant + 1, "l'écriture s'est perdue dans la transaction de l'écran");
  });

  await essai("une écriture dont l'échec est AVALÉ par celui qui la tente est rejouée, et s'écrit", async () => {
    const avant = await nombreDeChantiers(ctxA);
    let erreurs = 0;
    const rendu = await lireLEcran(ctxA, () =>
      withEntreprise(ctxA.utilisateurId, ctxA.entrepriseId, async (tx) => {
        try {
          await tx.execute(
            sql`INSERT INTO chantiers (entreprise_id, nom) VALUES (${ctxA.entrepriseId}, ${"Écrit malgré tout"})`
          );
        } catch (e) {
          erreurs++;
          assert.ok(e instanceof Error);
        }
        return "fini";
      })
    );
    assert.equal(rendu, "fini");
    assert.equal(erreurs, 1, "la tentative dans la transaction de l'écran n'a pas eu lieu : ce contrôle ne mesure rien");
    assert.equal(await nombreDeChantiers(ctxA), avant + 1, "une écriture avalée a été perdue");
  });

  await essai("même quand Postgres n'a pas encore dit que la transaction est abîmée", async () => {
    // L'état « E » arrive dans le message qui suit l'erreur ; s'il arrive dans
    // un autre paquet, la lecture a pu rendre la main avant. On le reproduit
    // en faisant taire l'état : seul le témoin des requêtes peut alors voir
    // l'écriture avalée.
    const prototype = pg.Client.prototype as unknown as { getTransactionStatus: () => unknown };
    const vrai = prototype.getTransactionStatus;
    prototype.getTransactionStatus = () => "T";
    try {
      const avant = await nombreDeChantiers(ctxA);
      await lireLEcran(ctxA, () =>
        withEntreprise(ctxA.utilisateurId, ctxA.entrepriseId, async (tx) => {
          try {
            await tx.execute(sql`INSERT INTO chantiers (entreprise_id, nom) VALUES (${ctxA.entrepriseId}, ${"Écrit sans état"})`);
          } catch (e) {
            assert.ok(e instanceof Error);
          }
          return "fini";
        })
      );
      assert.equal(await nombreDeChantiers(ctxA), avant + 1, "sans l'état de la connexion, l'écriture avalée s'est perdue");
    } finally {
      prototype.getTransactionStatus = vrai;
    }
  });

  await essai("et les lectures d'après, dans le même écran, rendent ce qu'elles rendaient", async () => {
    const [cree, n] = await lireLEcran(ctxA, async () => [
      await creerChantier(ctxA, { nom: "Encore un" }),
      await nombreDeChantiers(ctxA),
    ]);
    assert.ok(cree?.id);
    assert.equal(n, await nombreDeChantiers(ctxA));
  });

  console.log("\n=== 4. Une lecture qui échoue n'emporte pas ses voisines ===\n");

  await essai("l'erreur remonte telle quelle, et la lecture suivante rend la bonne réponse", async () => {
    const attendu = await nombreDeChantiers(ctxA);
    const [rate, n] = await lireLEcran(ctxA, async () => {
      const rate = await withEntreprise(ctxA.utilisateurId, ctxA.entrepriseId, (tx) => tx.execute(sql`SELECT 1 / 0`)).then(
        () => null,
        (e: unknown) => e
      );
      return [rate, await nombreDeChantiers(ctxA)] as const;
    });
    const code = (rate as { cause?: { code?: string } })?.cause?.code ?? (rate as { code?: string })?.code;
    assert.equal(code, "22012", "ce n'est pas la division par zéro qui est remontée");
    assert.equal(n, attendu);
  });

  await essai("lancées ensemble, une échoue et les autres rendent chacune leur réponse", async () => {
    const attenduA = await nombreDeChantiers(ctxA);
    const issues = await lireLEcran(ctxA, () =>
      Promise.allSettled([
        nombreDeChantiers(ctxA),
        withEntreprise(ctxA.utilisateurId, ctxA.entrepriseId, (tx) => tx.execute(sql`SELECT 1 / 0`)),
        nombreDeChantiers(ctxA),
        trace(ctxA),
        nombreDeChantiers(ctxA),
      ])
    );
    assert.equal(issues[1].status, "rejected");
    for (const i of [0, 2, 4]) {
      const r = issues[i];
      assert.equal(r.status, "fulfilled", `la lecture ${i} a échoué à cause de sa voisine`);
      assert.equal((r as PromiseFulfilledResult<number>).value, attenduA);
    }
    assert.equal(issues[3].status, "fulfilled");
  });

  await essai("une erreur qui ne vient pas de la base remonte, et l'écran continue de lire", async () => {
    const [message, t1, t2] = await lireLEcran(ctxA, async () => {
      const message = await withEntreprise(ctxA.utilisateurId, ctxA.entrepriseId, async () => {
        throw new Error("refus métier");
      }).then(
        () => "",
        (e: Error) => e.message
      );
      return [message, await trace(ctxA), await trace(ctxA)] as const;
    });
    assert.equal(message, "refus métier");
    assert.equal(t1.debut, t2.debut, "un refus métier a fermé la transaction de l'écran");
    assert.equal(t1.lectureSeule, "on");
  });

  console.log("\n=== 5. La connexion n'est rendue qu'une fois la dernière lecture finie ===\n");

  await essai("une lecture oubliée par l'écran le retient jusqu'à sa fin", async () => {
    const ordre: string[] = [];
    let oubliee: Promise<Trace> | null = null;
    await lireLEcran(ctxA, async () => {
      oubliee = withEntreprise(ctxA.utilisateurId, ctxA.entrepriseId, async (tx) => {
        await tx.execute(sql`SELECT pg_sleep(0.3)`);
        const r = await tx.execute(
          sql`SELECT now()::text AS debut, current_setting('transaction_read_only') AS lecture_seule, current_setting('app.entreprise_id') AS entreprise`
        );
        ordre.push("lecture");
        const l = r.rows[0] as { debut: string; lecture_seule: string; entreprise: string };
        return { debut: l.debut, lectureSeule: l.lecture_seule, entreprise: l.entreprise };
      });
    });
    ordre.push("écran rendu");
    const t = await oubliee!;
    assert.deepEqual(ordre, ["lecture", "écran rendu"], "l'écran a rendu sa connexion pendant qu'une lecture y travaillait");
    assert.equal(t.entreprise, ctxA.entrepriseId);
  });

  await essai("une lecture qui part après la fin de l'écran ouvre sa propre transaction", async () => {
    let tard: Promise<Trace> | null = null;
    const dedans = await lireLEcran(ctxA, async () => {
      tard = new Promise<void>((r) => setTimeout(r, 50)).then(() => trace(ctxA));
      return trace(ctxA);
    });
    const t = await tard!;
    assert.equal(t.lectureSeule, "off");
    assert.notEqual(t.debut, dedans.debut);
  });

  console.log("\n=== 6. La lecture seule d'un essai terminé tient toujours ===\n");

  await essai("essai fini : l'écran lit, et une écriture rend LectureSeuleError", async () => {
    const r = await creerSonCompte({
      civilite: "mme",
      prenom: "Anne",
      nom: "Amiot",
      email: "anne@lecture-ecran.fr",
      motDePasse: "un mot de passe assez long",
      entreprise: "Amiot Paysage",
      forme: "Micro-entreprise",
      tva: "franchise",
    });
    assert.ok(r.ok);
    const ctxEssai: Ctx = { utilisateurId: r.utilisateurId, entrepriseId: r.entrepriseId };
    await creerChantier(ctxEssai, { nom: "Avant la fin" });
    await db.transaction(async (tx) => {
      await tx.execute(sql`SELECT set_config('app.entreprise_id', ${ctxEssai.entrepriseId}, true)`);
      await tx
        .update(abonnements)
        .set({ periodeFin: new Date(Date.now() - 86_400_000) })
        .where(eq(abonnements.entrepriseId, ctxEssai.entrepriseId));
    });
    const [n, refus] = await lireLEcran(ctxEssai, async () => [
      await nombreDeChantiers(ctxEssai),
      await creerChantier(ctxEssai, { nom: "Après la fin" }).then(
        () => null,
        (e: unknown) => e
      ),
    ]);
    assert.equal(n, 1);
    assert.ok(refus instanceof LectureSeuleError, `l'écriture a rendu ${String(refus)} au lieu de LectureSeuleError`);
    assert.equal(await nombreDeChantiers(ctxEssai), 1);
  });

  console.log("\n=== 7. Ce qui ne passe pas d'une lecture à l'autre ===\n");

  await essai("`app.utilisateur_id` n'est posé que dans un db.transaction que sa fonction ouvre elle-même", async () => {
    // Deux conditions, lues dans le texte : le fichier n'appelle jamais
    // `withEntreprise`, et la ligne est dans un `db.transaction(` ouvert par la
    // fonction où elle se trouve (pas dans une aide qui recevrait la
    // transaction d'un autre). Une déclaration de premier niveau entre les deux
    // voudrait dire qu'on est sorti de la fonction qui l'a ouverte.
    const declaration = /^(export\s+)?(async\s+)?function\s|^(export\s+)?const\s+\w+\s*=/;
    const fautifs: string[] = [];
    const parcourir = (dossier: string) => {
      for (const nom of fs.readdirSync(dossier, { withFileTypes: true })) {
        const chemin = path.join(dossier, nom.name);
        if (nom.isDirectory()) parcourir(chemin);
        else if (/\.tsx?$/.test(nom.name)) {
          const texte = fs.readFileSync(chemin, "utf8");
          const lignes = texte.split("\n");
          const appelleWithEntreprise = /\bwithEntreprise\(/.test(
            lignes.filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join("\n")
          );
          lignes.forEach((ligne, i) => {
            if (!ligne.includes("set_config('app.utilisateur_id'")) return;
            let derniereTransaction = -1;
            let derniereDeclaration = -1;
            for (let j = 0; j < i; j++) {
              if (lignes[j].includes("db.transaction(")) derniereTransaction = j;
              if (declaration.test(lignes[j])) derniereDeclaration = j;
            }
            if (appelleWithEntreprise || derniereTransaction < derniereDeclaration) fautifs.push(`${chemin}:${i + 1}`);
          });
        }
      }
    };
    parcourir(path.join(process.cwd(), "src"));
    assert.deepEqual(
      fautifs,
      [],
      "posé dans une transaction d'entreprise, il vivrait jusqu'à la fin de l'écran et ouvrirait les tables d'une personne aux lectures suivantes"
    );
  });

  await fermerPool();
  if (echecs > 0) {
    console.log(`\n❌ ${echecs} échec(s).`);
    process.exit(1);
  }
  console.log("\n✅ Les lectures d'un écran tiennent dans une transaction, sans rien perdre.");
}

main().catch(async (e) => {
  console.error(e);
  await fermerPool().catch(() => undefined);
  process.exit(1);
});
