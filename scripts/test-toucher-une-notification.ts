// Toucher une notification ouvre la page de Cause qu'elle annonce.
//
// **Sa demande du 16 décembre 2026**, le soir où la première notification est
// arrivée sur son iPhone : *« à partir du moment où il va recevoir une
// notification sur son téléphone, il va pouvoir cliquer et ça va l'emmener à
// l'endroit de la notification. J'aimerais que tu ailles me vérifier ça. »*
//
// Le serveur était éprouvé (`test-notifications-telephone-db.ts` : chaque
// message part avec son lien), l'accueil aussi (`test-suivi-devis-e2e.ts` : la
// réponse du client y arrive en carte). Le maillon entre les deux, le service
// worker qui affiche la notification puis réagit au doigt (`public/sw.js`),
// n'avait aucun contrôle.
//
// Deux moitiés, parce qu'aucune ne suffit seule :
//   · le VRAI fichier `public/sw.js`, chargé tel quel, auquel on joue la
//     réception puis le toucher, Cause fermée ou déjà ouverte : c'est le seul
//     moyen de jouer le toucher, qu'aucun navigateur automatisé ne sait faire ;
//   · un vrai Chromium, qui reçoit un message poussé par son protocole de
//     débogage et affiche la notification : ce que le moteur accepte vraiment
//     (le fichier se charge, l'affichage garde son lien, la page ouverte se
//     laisse diriger).
//
// Ce qui ne s'éprouve que sur son téléphone : le toucher sur l'écran
// verrouillé d'un iPhone. WebKit a eu des défauts sur ce chemin (bogues 252544
// et 263687) ; `sw.js` suit la forme qui les contourne, une fenêtre ouverte
// dirigée plutôt qu'une seconde ouverte.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { join, resolve } from "node:path";
import vm from "node:vm";
import { MESSAGE_D_ESSAI, messageDeLaCarte, messageDesRappels, type MessageTelephone } from "../src/lib/notifications-telephone";
import { lancerNavigateur } from "./e2e-browser";

const RACINE = resolve(import.meta.dirname, "..");
const SW = readFileSync(join(RACINE, "public", "sw.js"), "utf8");
const ORIGINE = "https://app.cause.fr";

let echecs = 0;
async function essai(nom: string, fn: () => Promise<void> | void) {
  try {
    await fn();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.log(`  ✗ ${nom}\n    ${(e as Error).message.split("\n").join("\n    ")}`);
  }
}

// ── Le vrai fichier, dans un faux téléphone ─────────────────────────────────

type Fenetre = { url: string; focus: () => Promise<void>; navigate: (url: string) => Promise<void>; miseAuPremierPlan: boolean };

function fenetre(chemin: string, origine = ORIGINE, navigationRefusee = false): Fenetre {
  const f: Fenetre = {
    url: new URL(chemin, origine).href,
    miseAuPremierPlan: false,
    focus: async () => {
      f.miseAuPremierPlan = true;
    },
    navigate: async (url: string) => {
      // Une page ouverte avant le service worker ne se laisse pas diriger :
      // c'est le refus que `sw.js` doit encaisser sans tomber.
      if (navigationRefusee) throw new TypeError("navigate failed");
      f.url = url;
    },
  };
  return f;
}

type Ecouteur = (evenement: unknown) => void;

function telephone(source: string, fenetres: Fenetre[]) {
  const ecouteurs = new Map<string, Ecouteur>();
  const affichees: { titre: string; options: { body?: string; data?: { lien?: string } } }[] = [];
  const ouvertes: string[] = [];
  const self = {
    location: new URL("/sw.js", ORIGINE),
    addEventListener: (type: string, fn: Ecouteur) => ecouteurs.set(type, fn),
    registration: {
      showNotification: async (titre: string, options: { body?: string; data?: { lien?: string } }) => {
        affichees.push({ titre, options });
      },
    },
    clients: {
      matchAll: async () => fenetres,
      openWindow: async (url: string) => {
        ouvertes.push(url);
        return null;
      },
    },
  };
  vm.runInNewContext(source, { self, URL, console: { error: () => {} } });

  async function jouer(type: string, evenement: Record<string, unknown>) {
    const ecouteur = ecouteurs.get(type);
    if (!ecouteur) throw new Error(`sw.js n'écoute pas « ${type} »`);
    const attentes: Promise<unknown>[] = [];
    ecouteur({ ...evenement, waitUntil: (p: Promise<unknown>) => attentes.push(p) });
    await Promise.all(attentes);
  }

  return {
    affichees,
    ouvertes,
    /** Ce que le téléphone affiche pour un message poussé, tel quel ou illisible. */
    async recevoir(donnees: unknown) {
      await jouer("push", {
        data: {
          json: () => {
            if (donnees === "illisible") throw new SyntaxError("Unexpected token");
            return donnees;
          },
        },
      });
      return affichees.at(-1)!;
    },
    /** Le doigt sur la notification affichée en dernier. */
    async toucher() {
      let fermee = false;
      const derniere = affichees.at(-1)!;
      await jouer("notificationclick", { notification: { data: derniere.options.data, close: () => (fermee = true) } });
      return fermee;
    },
  };
}

/** Où le doigt mène, pour un message donné et les fenêtres de Cause déjà ouvertes. */
async function destination(source: string, message: unknown, fenetres: Fenetre[]) {
  const t = telephone(source, fenetres);
  await t.recevoir(message);
  await t.toucher();
  const dirigee = fenetres.find((f) => f.miseAuPremierPlan);
  return dirigee ? dirigee.url : t.ouvertes[0];
}

const REPONSE_DU_CLIENT = messageDeLaCarte({ titre: "Correction demandée", chantierNom: "Reprise de toiture" }, "M. Faucher");
const RAPPELS = messageDesRappels([
  messageDeLaCarte({ titre: "Devis en attente depuis 4 jours", chantierNom: "Haie de thuyas" }, "Mme Durand"),
  messageDeLaCarte({ titre: "Devis en attente depuis 6 jours", chantierNom: "Terrasse" }, null),
])!;

async function main() {
  console.log("Toucher une notification ouvre la bonne page\n");
  console.log("Le vrai sw.js, joué hors navigateur :");

  await essai("la réponse d'un client s'affiche avec ses mots, et garde où elle mène", async () => {
    const t = telephone(SW, []);
    const n = await t.recevoir(REPONSE_DU_CLIENT);
    assert.equal(n.titre, "Correction demandée");
    assert.equal(n.options.body, "Reprise de toiture, M. Faucher.");
    // Né dans le bac à sable, l'objet n'a pas le prototype d'ici : on compare son contenu.
    assert.deepEqual(JSON.parse(JSON.stringify(n.options.data)), { lien: "/" });
  });

  const CAS: [string, MessageTelephone, Fenetre[], string][] = [
    ["Cause fermée : la réponse d'un client ouvre l'accueil", REPONSE_DU_CLIENT, [], `${ORIGINE}/`],
    ["Cause ouverte sur un chantier : la fenêtre passe devant et va à l'accueil", REPONSE_DU_CLIENT, [fenetre("/chantiers/42")], `${ORIGINE}/`],
    ["plusieurs rappels d'un coup : une notification, qui ouvre l'accueil", RAPPELS, [fenetre("/planning")], `${ORIGINE}/`],
    ["l'essai ouvre Réglages, Notifications, d'où il est parti", MESSAGE_D_ESSAI, [fenetre("/planning")], `${ORIGINE}/reglages/notifications`],
    ["Cause fermée : l'essai ouvre Réglages, Notifications", MESSAGE_D_ESSAI, [], `${ORIGINE}/reglages/notifications`],
  ];
  for (const [nom, message, fenetres, attendu] of CAS) {
    await essai(nom, async () => {
      assert.equal(await destination(SW, message, fenetres), attendu);
    });
  }

  await essai("une fenêtre d'un autre site ouverte n'est pas prise pour Cause", async () => {
    const ailleurs = fenetre("/", "https://ailleurs.example");
    const t = telephone(SW, [ailleurs]);
    await t.recevoir(REPONSE_DU_CLIENT);
    await t.toucher();
    assert.equal(ailleurs.miseAuPremierPlan, false);
    assert.deepEqual(t.ouvertes, [`${ORIGINE}/`]);
  });

  await essai("une page qui refuse d'être dirigée passe quand même devant, sans erreur", async () => {
    const vieille = fenetre("/planning", ORIGINE, true);
    const t = telephone(SW, [vieille]);
    await t.recevoir(REPONSE_DU_CLIENT);
    await t.toucher();
    assert.equal(vieille.miseAuPremierPlan, true);
  });

  await essai("la notification touchée se ferme", async () => {
    const t = telephone(SW, []);
    await t.recevoir(REPONSE_DU_CLIENT);
    assert.equal(await t.toucher(), true);
  });

  await essai("un lien hors de Cause ne s'ouvre jamais : l'accueil à la place", async () => {
    for (const lien of ["//ailleurs.example/piege", "https://ailleurs.example/", "javascript:alert(1)", "chantiers"]) {
      assert.equal(await destination(SW, { titre: "x", corps: "y", lien }, []), `${ORIGINE}/`, `lien « ${lien} »`);
    }
  });

  await essai("un message illisible s'affiche quand même, et ouvre l'accueil", async () => {
    const t = telephone(SW, []);
    const n = await t.recevoir("illisible");
    assert.equal(n.titre, "Cause");
    await t.toucher();
    assert.deepEqual(t.ouvertes, [`${ORIGINE}/`]);
  });

  await essai("il sait rougir : un sw.js qui oublie le lien est pris en faute", async () => {
    const oublieux = SW.replace("ouverte.navigate(lien)", 'ouverte.navigate(self.location.origin + "/")');
    assert.notEqual(oublieux, SW, "la ligne visée n'existe plus dans sw.js : ce cas ne prouve plus rien, à réécrire");
    assert.notEqual(await destination(oublieux, MESSAGE_D_ESSAI, [fenetre("/planning")]), `${ORIGINE}/reglages/notifications`);
  });

  // ── Un vrai Chromium ────────────────────────────────────────────────────────

  console.log("\nUn vrai Chromium :");

  const PAGES: Record<string, string> = {
    "/": "Accueil",
    "/planning": "Planning",
    "/reglages/notifications": "Notifications",
  };
  const serveur = http.createServer((req, res) => {
    const chemin = new URL(req.url ?? "/", "http://x").pathname;
    if (chemin === "/sw.js") {
      res.writeHead(200, { "content-type": "text/javascript; charset=utf-8" });
      res.end(SW);
    } else if (chemin.startsWith("/icones/")) {
      res.writeHead(200, { "content-type": "image/png" });
      res.end(readFileSync(join(RACINE, "public", chemin)));
    } else if (PAGES[chemin]) {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end(`<!doctype html><title>${PAGES[chemin]}</title><h1>${PAGES[chemin]}</h1>`);
    } else {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((ok) => serveur.listen(0, "127.0.0.1", ok));
  // `localhost` est une origine sûre : le service worker y est admis sans HTTPS.
  const ici = `http://localhost:${(serveur.address() as AddressInfo).port}`;
  const navigateur = await lancerNavigateur();

  try {
    const contexte = await navigateur.newContext();
    await contexte.grantPermissions(["notifications"], { origin: ici });
    const page = await contexte.newPage();
    await page.goto(`${ici}/planning`);
    await page.evaluate(async () => {
      await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
    });
    // Une page s'ouvre sous le service worker au chargement suivant, comme chez
    // lui le lendemain de l'avoir allumé.
    await page.reload();
    const sousLeServiceWorker = await page.evaluate(() => navigator.serviceWorker.controller !== null);

    await essai("la page de Cause est sous le service worker, donc il peut la diriger", () => {
      assert.equal(sousLeServiceWorker, true);
    });

    const cdp = await contexte.newCDPSession(page);
    const inscription = new Promise<string>((ok) => {
      cdp.on("ServiceWorker.workerRegistrationUpdated", ({ registrations }) => {
        const nous = registrations.find((r) => r.scopeURL.startsWith(ici) && !r.isDeleted);
        if (nous) ok(nous.registrationId);
      });
    });
    await cdp.send("ServiceWorker.enable");
    const registrationId = await inscription;

    async function pousser(message: MessageTelephone) {
      await cdp.send("ServiceWorker.deliverPushMessage", { origin: ici, registrationId, data: JSON.stringify(message) });
      // L'affichage suit la réception de quelques instants : on le guette, et
      // une absence au bout de quinze secondes se dit telle quelle.
      for (const limite = Date.now() + 15_000; Date.now() < limite; await page.waitForTimeout(200)) {
        const vue = await page.evaluate(async (titre) => {
          const affichees = await (await navigator.serviceWorker.ready).getNotifications();
          const n = affichees.find((x) => x.title === titre);
          return n ? { titre: n.title, corps: n.body, lien: n.data?.lien } : null;
        }, message.titre);
        if (vue) return vue;
      }
      return null;
    }

    await essai("un message poussé s'affiche, avec ses mots et où il mène", async () => {
      assert.deepEqual(await pousser(REPONSE_DU_CLIENT), { titre: "Correction demandée", corps: "Reprise de toiture, M. Faucher.", lien: "/" });
    });

    await essai("l'essai s'affiche, et mène à Réglages, Notifications", async () => {
      assert.deepEqual(await pousser(MESSAGE_D_ESSAI), MESSAGE_D_ESSAI);
    });

    // Le geste que `sw.js` fait au toucher sur une Cause déjà ouverte : la
    // fenêtre trouvée, dirigée vers le lien. Le toucher lui-même ne se joue pas
    // dans un navigateur automatisé ; ce qui se joue, c'est que le moteur laisse
    // le service worker emmener la page.
    await essai("le service worker emmène une page ouverte de Planning à l'accueil", async () => {
      const travailleur = contexte.serviceWorkers().find((w) => w.url().startsWith(ici));
      assert.ok(travailleur, "aucun service worker vu par le navigateur");
      await travailleur.evaluate(async (lien) => {
        const fenetres = await (self as unknown as { clients: { matchAll: (o: object) => Promise<{ url: string; navigate: (u: string) => Promise<unknown> }[]> } }).clients.matchAll({ type: "window" });
        const ouverte = fenetres.find((f) => new URL(f.url).pathname === "/planning");
        if (!ouverte) throw new Error(`aucune fenêtre de Planning parmi ${fenetres.map((f) => f.url).join(", ")}`);
        await ouverte.navigate(new URL(lien, (self as unknown as { location: Location }).location.origin).href);
      }, REPONSE_DU_CLIENT.lien);
      await page.waitForURL(`${ici}/`, { timeout: 10_000 });
      assert.equal(await page.title(), "Accueil");
    });
  } finally {
    await navigateur.close();
    serveur.close();
  }

  if (echecs > 0) {
    console.log(`\n${echecs} échec(s).`);
    process.exit(1);
  }
  console.log("\nTout est vert.");
}

main().catch((erreur) => {
  console.error(erreur);
  process.exit(1);
});
