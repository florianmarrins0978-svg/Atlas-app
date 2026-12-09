import { lancerNavigateur } from "./e2e-browser";
import assert from "node:assert";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { creerPuisFiche } from "./_creer-chantier-e2e";
import { ADRESSE } from "./_adresse";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MICRO_SIMULE = path.join(__dirname, "fixtures", "fake-mic.wav");
const BASE = ADRESSE;

// **« Il manque la note vocale au milieu. »**
//
// Le patron, le 11 août 2026, devant la fiche d'un chantier qu'il venait de
// créer. L'anneau n'apparaissait qu'une fois la dictée faite, et la dictée
// arrivait en DEUXIÈME action, derrière les photos : sur un chantier neuf —
// c'est-à-dire au moment précis où l'on veut parler — le cœur du produit était
// caché derrière autre chose.
//
// Sa demande, mot pour mot : *« l'anneau qui est en plein milieu et dès qu'on
// arrive sur la page, il y est en fait, qu'on ait cliqué dessus ou non. »*
//
// Ce que cette suite tient :
//
//   1. le geste de dictée est là **dès l'arrivée**, sur un chantier vide, sans
//      qu'on ait touché quoi que ce soit ;
//   2. un appui dicte, l'avion envoie — et la note existe vraiment ;
//   3. l'objet redevient alors le lecteur, au même endroit ;
//   4. **la bulle de l'assistant ne recouvre rien.**
//
// **Le DESSIN a changé le 30 août 2026, la règle non.** Le repos est le disque
// plein qu'il a choisi (repos B) et non plus l'anneau creux ; l'arrêt n'envoie
// plus — l'avion le fait, la poubelle jette. Ce contrôle vise donc les marques
// stables (`data-atlas`) partout où il le peut : une assertion écrite sur une
// classe de dessin réclame demain ce qu'il aura fait retirer (`CLAUDE.md`
// §5 bis). Remonter l'anneau au centre
//      a poussé « ou rédiger le devis à la main » sous la bulle : le lien
//      existait, il était touchable, et il était illisible. Vu en capture, et
//      seulement là — c'est le troisième défaut de cette sorte sur ce dépôt.

let echecs = 0;

async function cas(nom: string, verifier: () => Promise<void>) {
  try {
    await verifier();
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    echecs++;
    console.error(`  ✗ ${nom}\n    ${(e as Error).message}`);
  }
}

async function main() {
  const navigateur = await lancerNavigateur({
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
      `--use-file-for-fake-audio-capture=${MICRO_SIMULE}`,
    ],
  });
  // L'écran du patron vient de `e2e-browser` — c'est ce défaut-ci qui l'y a
  // fait poser, et le détail de l'histoire est écrit là-bas.
  const contexte = await navigateur.newContext({ permissions: ["microphone"] });
  const page = await contexte.newPage();

  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`, { timeout: 20_000 });

  // Un chantier NEUF : ni photo, ni dictée — exactement le sien.
  await page.goto(`${BASE}/chantiers/nouveau`, { waitUntil: "networkidle" });
  const nomDuClient = `Anneau e2e ${Date.now()}`;
  await page.fill('input[placeholder="Bernard"]', nomDuClient);
  const chantierId = await creerPuisFiche(page);
  // **L'ANNEAU VIT SUR LA FICHE CLIENT** — 4 septembre 2026. Il était au milieu
  // de la fiche du chantier depuis sa demande du 11 août ; cette fiche est
  // retirée (`ARCHITECTURE.md` §254) parce qu'elle montrait une seconde fois ce
  // que la fiche client porte déjà — la pellicule et l'anneau.
  //
  // **Sa demande, elle, n'a pas bougé d'un mot** : *« l'anneau qui est en plein
  // milieu et dès qu'on arrive sur la page, il y est »*. C'est cette page-ci,
  // désormais.
  const fiche = `${BASE}/chantiers/${chantierId}/coordonnees`;
  // **On attend que la PAGE soit arrivée, pas plus.** `waitForURL` rend la main
  // dès que l'adresse change, avant que quoi que ce soit soit rendu : sans
  // cela, le premier contrôle mesurait un écran encore vide et accusait
  // l'anneau d'être absent alors qu'il n'était pas encore né. Attendre
  // l'anneau lui-même, en revanche, viderait ce contrôle de son objet.
  // On ouvre la fiche explicitement : `waitForURL` rend la main dès que
  // l'adresse change, avant que rien soit rendu, et le premier contrôle
  // mesurait alors un écran encore vide. Attendre l'anneau lui-même viderait ce
  // contrôle de son objet — c'est justement sa présence qu'on éprouve.
  await page.goto(fiche, { waitUntil: "networkidle" });

  const anneau = page.locator('[data-atlas="anneau-note-vocale"]');
  const bouton = anneau.locator(".atlas-micro");
  const consigne = page.locator(".atlas-indice").first();

  await cas("l'anneau est là dès l'arrivée, sur un chantier vide", async () => {
    assert.equal(await anneau.count(), 1, "aucun anneau sur la fiche d'un chantier neuf");
    assert.ok(await bouton.isVisible(), "l'anneau existe mais ne se voit pas");
    assert.match(
      (await consigne.textContent())?.trim() ?? "",
      /Appuyez/,
      "la consigne ne dit pas qu'on peut parler"
    );
  });

  // ─── UN CAS A ÉTÉ RETIRÉ ICI, ET IL FAUT SAVOIR LEQUEL ─────────────────────
  //
  // « le corps ne porte que l'anneau, et le tiroir garde tout le reste »
  // défendait la maquette du 11 août 2026 : ni bouton ni lien dans le corps de
  // la fiche du chantier, l'étape suivante et la rédaction à la main
  // recueillies dans son tiroir. **Cet écran est retiré le 4 septembre** —
  // corps, tiroir et tout (`ARCHITECTURE.md` §254).
  //
  // Le réécrire sur la fiche client aurait été lui prêter une promesse qu'il
  // n'a jamais faite sur cet écran-là : celui-ci porte un formulaire, et c'est
  // sa raison d'être. Écrire un contrôle qui réclame ce que le patron a fait
  // retirer, c'est rendre son écran impossible à changer (`CLAUDE.md` §5 bis).
  //
  // Ce que ce cas défendait de vivant — la rédaction à la main reste
  // atteignable — est tenu sur son écran à lui, `test-devis-a-la-main-e2e.ts`.

  // ─── LA DICTÉE B — son choix du 1er novembre 2026 ──────────────────────────
  //
  // Planche `appli/soignee/chantier.html`, « Dictée B, l'anneau qui écoute » :
  // le disque du micro reste à sa place et l'avion y remplace le micro ; Jeter
  // et Envoyer s'écrivent sous leur geste. Ce qui le rend sûr, et qu'aucune
  // planche ne montre : l'avion tombe EXACTEMENT sous le doigt qui vient de
  // lancer la dictée, donc un double appui enverrait une note d'une demi-seconde.
  await cas("l'avion prend la place exacte du micro, chaque geste porte son mot, et un double appui n'envoie rien", async () => {
    // **Les boîtes se lisent DANS LA PAGE, pas dans la fenêtre** (5 novembre
    // 2026). `boundingBox()` est relatif à ce qu'on voit : la fiche fait 709 px
    // pour une fenêtre de 664, et quand Playwright réessaie un appui sur un
    // bouton qui s'anime encore (une CI lente), il fait défiler la page pour
    // le retrouver. La CI de `main` a ainsi lu « 44 px du micro » sur un disque
    // resté à sa place : le doigt du patron, lui, ne fait rien défiler. On
    // ajoute donc le défilement à chaque mesure.
    const dansLaPage = async (boite: { x: number; y: number; width: number; height: number } | null) => {
      const defile = await page.evaluate(() => ({ x: window.scrollX, y: window.scrollY }));
      return boite && { ...boite, x: boite.x + defile.x, y: boite.y + defile.y };
    };
    const avant = await dansLaPage(await bouton.boundingBox());
    await bouton.click();
    const envoyer = page.locator('[data-atlas="dictee-envoyer"]');
    await envoyer.waitFor({ state: "visible", timeout: 10_000 });
    // La dictée est JETÉE quoi qu'il arrive : une assertion qui casse ne doit
    // pas laisser le micro ouvert, et faire tomber les cas suivants avec elle.
    try {
      // **Le second appui tombe où le doigt vient d'appuyer : au centre du
      // micro** (8 décembre 2026). `envoyer.click()` visait le centre du
      // BOUTON, son mot « Envoyer » compris, donc sous le disque. Sur un écran
      // de 664 px, ce point passait à 2 px au-dessus de la barre du bas ; la
      // barre du 7 décembre, de 51 px, le recouvre d'un pixel. Playwright
      // faisait alors défiler et réessayait, et son appui arrivait après la
      // première seconde : la note partait, et le contrôle mesurait Playwright.
      // Le doigt, lui, ne fait rien défiler, et le disque est sous lui.
      const defile = await page.evaluate(() => ({ x: window.scrollX, y: window.scrollY }));
      assert.ok(avant, "le micro n'a pas de boîte : rien à mesurer");
      await page.touchscreen.tap(
        avant.x + avant.width / 2 - defile.x,
        avant.y + avant.height / 2 - defile.y
      );
      await page.waitForTimeout(400);
      assert.ok(
        await envoyer.isVisible(),
        "un second appui dans la première seconde a envoyé la note : le double appui part chez Atlas"
      );

      const disque = await dansLaPage(
        await page.locator('[data-atlas="dictee-envoyer"] .atlas-disque-envoi').boundingBox()
      );
      assert.ok(avant && disque, "le micro ou le disque d'envoi n'a pas de boîte : rien à mesurer");
      // Une boîte de zéro pixel n'est pas une mesure (`CLAUDE.md` §5).
      assert.ok(disque.width >= 76, `le disque d'envoi fait ${disque.width} px : ce n'est plus le disque du micro`);
      const ecart = Math.hypot(
        avant.x + avant.width / 2 - (disque.x + disque.width / 2),
        avant.y + avant.height / 2 - (disque.y + disque.height / 2)
      );
      // **Le rouge dit ce qu'il a vu** (5 novembre 2026) : la CI de `main` a
      // mesuré 44 px d'écart quand ce poste mesure zéro, dans le même ordre de
      // suites. Sans les deux boîtes ni le texte de l'anneau, rien ne dit ce
      // qui a poussé le disque, et l'on ne peut que deviner.
      if (ecart > 2) {
        const texte = (await anneau.innerText()).replace(/\s+/g, " ").trim();
        assert.fail(
          `l'avion est à ${ecart.toFixed(1)} px du micro : le doigt ne le trouve plus où il était. ` +
            `Micro ${JSON.stringify(avant)}, disque ${JSON.stringify(disque)}, anneau : « ${texte} »`
        );
      }

      for (const mot of ["Jeter", "Envoyer"]) {
        assert.ok(
          await anneau.getByText(mot, { exact: true }).isVisible(),
          `« ${mot} » ne s'écrit pas sous son geste : un dessin sans mot ne se devine pas`
        );
      }
    } finally {
      // Jeter ramène au micro : le cas suivant redicte depuis le repos.
      const jeter = page.locator('[data-atlas="dictee-jeter"]');
      if (await jeter.isVisible()) await jeter.click();
      await bouton.waitFor({ state: "visible", timeout: 5_000 });
    }
  });

  await cas("un appui dicte, l'avion envoie — et la note existe", async () => {
    await bouton.click();
    await page.waitForTimeout(700);
    // **Ce qui distingue une dictée en cours d'un bouton inerte a changé de
    // forme, pas de fonction.** L'indice ne dit plus « arrêter » — il
    // disparaît, et ce sont la poubelle, l'avion et le compteur qui naissent.
    // Trois signes valent mieux qu'une phrase, et il n'a plus à la lire.
    for (const [quoi, sel] of [
      ["la poubelle", '[data-atlas="dictee-jeter"]'],
      ["l'avion", '[data-atlas="dictee-envoyer"]'],
      ["le compteur", ".atlas-compteur"],
    ] as const) {
      assert.ok(
        await page.locator(sel).isVisible(),
        `${quoi} ne paraît pas pendant la dictée : rien ne la distingue d'un bouton inerte`
      );
    }

    await page.waitForTimeout(2200);
    // **L'avion, et non plus le second appui sur l'objet** : celui-ci met en
    // pause désormais. C'est sa demande du 30 août — arrêter ne doit plus
    // envoyer.
    await page.locator('[data-atlas="dictee-envoyer"]').click();

    // **LA PAGE NE RESTE PLUS SOUS SES YEUX, ET C'EST SA DEMANDE DU 30 AOÛT.**
    //
    // Sur la fiche du chantier, l'écran se rafraîchissait sur place et l'anneau
    // devenait le lecteur. Sur la fiche client — où l'anneau vit depuis que la
    // fiche du chantier est retirée (`ARCHITECTURE.md` §254) —, l'avion fait
    // tout : *« envoyer de suite la transcription et arriver sur la page du
    // devis »*. La chaîne part seule et emmène le patron.
    //
    // On attend donc l'un OU l'autre : la chaîne s'annonce, ou elle a déjà
    // emmené. Exiger le lecteur ici réclamerait un écran qu'il a fait quitter.
    // **`any` et non `race` :** l'une des deux attentes n'aboutira JAMAIS —
    // selon que la chaîne s'annonce ou qu'elle a déjà emmené. `race` échoue
    // sur la première qui expire, `any` réussit sur la première qui aboutit.
    //
    // **Et quand aucune n'aboutit, on dit où l'écran en était** (6 novembre
    // 2026). La CI de `main` a rendu « All promises were rejected » une fois
    // sur quatre, et rien d'autre : ni l'adresse, ni ce que montrait l'anneau,
    // ni le refus éventuel. Sans cela, on ne pourrait que deviner pourquoi la
    // chaîne n'est pas partie.
    const preparation = page.locator('[data-atlas="preparation-automatique"]');
    await Promise.any([
      preparation.waitFor({ timeout: 60_000 }),
      page.waitForURL(/\/devis-complet$/, { timeout: 60_000 }),
    ]).catch(async () => {
      const anneauVu = (await anneau.count()) > 0 ? (await anneau.innerText()).replace(/\s+/g, " ").trim() : "absent";
      throw new Error(
        `60 s après l'avion, ni la préparation ne s'annonce ni le devis ne s'ouvre. ` +
          `Adresse : ${page.url()}, anneau : « ${anneauVu} »`
      );
    });
  });

  await cas("après la dictée, le micro reste pour redicter, et rien ne la jette", async () => {
    /**
     * **Sa décision du 16 novembre 2026 :** *« à partir du moment où on a
     * envoyé la dictée, c'est qu'on n'a plus envie de la jeter »*. La case
     * « Votre dictée » et son glissement (13 septembre) sont partis ; pour
     * refaire, il redicte, et la nouvelle note remplace la première
     * (`enregistrerNoteVocale`).
     *
     * Ce cas tenait le lecteur, puis la case qui jetait : il tient
     * maintenant ce qui reste, le micro, et ce qu'il a fait retirer.
     */
    await page.goto(fiche, { waitUntil: "networkidle" });
    assert.equal(await anneau.count(), 1, "le micro a disparu après la dictée : il ne peut plus redicter");
    assert.equal(
      await page.getByText("Votre dictée", { exact: true }).count(),
      0,
      "« Votre dictée » est revenue sur la fiche client : il l'a fait retirer le 16 novembre"
    );
    // **Sa règle du même jour : la dictée ne touche pas au client.** *« Si je
    // supprime la dictée qui est censée remplir le devis, ça va me supprimer
    // aussi le nom, le prénom, le numéro de téléphone et l'adresse mail du
    // client. Ça, il faut pas. »* La dictée remplit le devis ; le client vit
    // sur sa fiche, et rien de la dictée ne doit le récrire ni l'effacer.
    assert.equal(
      await page.locator('input[placeholder="Bernard"]').inputValue(),
      nomDuClient,
      "le nom du client a changé après la dictée : elle ne doit toucher qu'au devis"
    );
  });

  await navigateur.close();

  console.log(`\n${echecs === 0 ? "✅" : "❌"} L'anneau au centre de la fiche — ${echecs} échec(s).`);
  process.exit(echecs === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
