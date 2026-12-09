import { lancerNavigateur } from "./e2e-browser";
import { fermerLeTiroirDuPlanning, ouvrirLeTiroirDuPlanning } from "./_tiroir-planning-e2e";
import { devices } from "playwright";
import { pool } from "../src/server/db/client";
import { creerPuisFiche } from "./_creer-chantier-e2e";
import { jourDuPatron } from "./_jour-e2e";
import { ADRESSE } from "./_adresse";
import { joursDuBloc } from "../src/lib/disponibilites";
import type { JourIso } from "../src/lib/disponibilites";

// **« Je peux toujours pas poser de date sur les chantiers test. »**
//
// ─────────────────────────────────────────────────────────────────────────────
// Le patron, le 17 août 2026, capture de son planning à l'appui. **« Toujours »
// n'est pas une figure de style :** une autre session l'avait déjà constaté le
// même jour — *« le patron s'est retrouvé bloqué, la pose à la main lui
// échappant »* — et l'avait **contournée** en faisant pré-poser un chantier par
// un script, sans toucher au geste.
//
// ─────────────────────────────────────────────────────────────────────────────
// **CE QUI ÉTAIT CASSÉ, ET POURQUOI AUCUN TEST NE LE VOYAIT.**
//
// Le geste marchait de bout en bout : toucher le chantier, toucher un jour,
// choisir la demi-journée, poser. `test-planning-e2e` le parcourt entièrement et
// il est vert.
//
// Ce qui manquait n'était pas une fonction, c'était le RACCORD. En touchant un
// chantier de « Sans date », l'écran posait bien « À poser » — **et ne bougeait
// pas d'un pixel**. Mesuré sur son écran de 664 px : le calendrier se trouvait
// à **231 px AU-DESSUS** du haut de la fenêtre. Seule sa dernière rangée
// dépassait — les « 31 1 2 3 4 5 6 » de sa capture. Aucune journée ouverte,
// aucune phrase pour dire quoi faire. De cet écran-là, il n'y avait **aucun
// chemin visible** vers une date.
//
// **ET VOICI POURQUOI LA SUITE EXISTANTE ÉTAIT VERTE :** Playwright fait
// défiler un élément jusqu'à lui AVANT de cliquer dessus. Un contrôle qui
// « clique » n'éprouve donc jamais si la cible était ATTEIGNABLE — il éprouve
// qu'elle existe.
//
// ─────────────────────────────────────────────────────────────────────────────
// **CE QUE LE PLANNING REFAIT A CHANGÉ, LE 21 AOÛT 2026** (planche 84, retenue
// par le patron après deux soirées d'essais).
//
// Le raccord n'a plus lieu d'être, parce que le geste ne part plus de là. Deux
// chemins, et le premier ne fait pas remonter l'écran :
//
//   · **depuis la fiche d'un jour** — on touche un jour, et « + Ajouter un
//     chantier » ouvre la liste des sans-date SUR PLACE. Le geste part de là où
//     l'œil est déjà. C'est le chemin principal, et c'est lui qui répond
//     vraiment au défaut du 17 août ;
//   · **depuis « Sans date »** — le bouton de pose s'arme dès qu'un jour est
//     touché, et **la liste DIT quoi faire** tant qu'aucun ne l'est. (Il y
//     avait là trois moments jusqu'au 9 septembre 2026 : ils réécrivaient la
//     durée du devis au lieu de combler un trou — voir `poser`.)
//
// C'est cette dernière phrase qui remplace le raccord mesuré : ce qui l'avait
// bloqué n'était pas une fonction absente, c'était un écran qui n'offrait aucun
// chemin visible. Un écran qui le dit en offre un.
//
// **Le contrôle a donc changé de cible, jamais d'objet** — il défend toujours
// « de cet écran-là, une date se pose » (`CLAUDE.md` §5 bis).

const BASE = ADRESSE;
const ECRAN_DU_PATRON = devices["iPhone 13"];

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
  console.log("=== Poser une date : le calendrier vient sous le doigt ===\n");

  const navigateur = await lancerNavigateur();
  const contexte = await navigateur.newContext({ ...ECRAN_DU_PATRON });
  const page = await contexte.newPage();

  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.fill('input[name="email"]', "demo@atlas.local");
  await page.fill('input[name="password"]', "demo1234");
  await page.click('button[type="submit"]');
  await page.waitForURL(`${BASE}/`, { timeout: 30_000 });

  // Un chantier « sans date » par le vrai chemin : un devis parti, aucune date.
  const NOM = `Poser ${Date.now()}`;
  await page.goto(`${BASE}/chantiers/nouveau`, { waitUntil: "networkidle" });
  await page.fill('input[placeholder="Bernard"]', NOM);
  const idChantier = await creerPuisFiche(page);
  await page.waitForURL(/\/chantiers\/[0-9a-f-]{36}/, { timeout: 30_000 });
  const chantierId = idChantier;
  // **Et une durée connue, une journée** (9 décembre 2026). Créé par son nom
  // seul, le chantier n'en porte aucune : depuis sa planche du 8 décembre il
  // s'écrit alors « Sans durée » et ses cases ne se cochent pas
  // (`dureeConnue`). Ce contrôle défend « sa durée se coche seule », donc il
  // lui en faut une, comme un devis qui la dit.
  const marque = await pool.query(
    `UPDATE chantiers SET devis_envoye_at = now(), duree_demi_journees = 2 WHERE id = $1`,
    [chantierId]
  );
  if (marque.rowCount !== 1) {
    throw new Error(
      "le montage n'a pas pu faire partir le devis — sans cela le chantier n'entre pas " +
        "dans « Sans date », et la suite accuserait l'écran d'un défaut qui serait le sien"
    );
  }

  const ligne = page.locator(`[data-atlas="sans-date"]:has-text("${NOM}")`).first();

  await cas("le chantier attend bien une date, sous « Sans date »", async () => {
    await page.goto(`${BASE}/planning`, { waitUntil: "networkidle" });
    await page.waitForTimeout(700);
    // Depuis le 3 septembre 2026, la liste vit dans le tiroir du bas
    // (`ARCHITECTURE.md` §243) : on rejoue son appui plutôt que d'exiger un
    // écran qui n'existe plus.
    await ouvrirLeTiroirDuPlanning(page);
    if ((await ligne.count()) === 0) {
      const ecran = await page.locator("body").innerText();
      throw new Error(
        "le chantier n'est pas dans « Sans date ».\n      " +
          ecran.split("\n").filter((l) => l.trim()).slice(0, 14).join("\n      ")
      );
    }
  });

  // **L'ÉCRAN DIT CE QU'IL MANQUE, il ne reste pas inerte.** C'est la leçon du
  // 17 août, et elle survit à la refonte : ce qui l'avait bloqué, ce n'était pas
  // une fonction absente — c'était une ligne qui annonçait « À poser » sans
  // offrir aucun chemin. Ici la liste le dit en toutes lettres tant qu'aucun
  // jour n'est touché.
  await cas("tant qu'aucun jour n'est touché, la liste DIT quoi faire", async () => {
    await ouvrirLeTiroirDuPlanning(page);
    await page.locator('[data-atlas="sans-date"]').last().scrollIntoViewIfNeeded();
    const dit = await page.locator('[data-atlas="ou-poser"]').innerText();
    if (!/Touchez d’abord un jour/.test(dit)) {
      throw new Error(`la liste ne dit pas quoi faire — lu : « ${dit} »`);
    }
    if ((await ligne.locator("[data-poser]").count()) !== 0) {
      throw new Error("des boutons de pose s'offrent alors qu'aucun jour n'est choisi");
    }
  });

  // **LE CHEMIN QUI NE FAIT PAS REMONTER L'ÉCRAN** — celui de la planche 84 :
  // on touche un jour, et l'on ajoute DEPUIS SA FICHE. C'est la réponse au
  // défaut du 17 août : le geste part de là où l'œil est déjà.
  await cas("depuis la fiche d'un jour, « Ajouter un chantier » le pose", async () => {
    // **Le tiroir du bas se referme d'abord**, sinon il recouvre le « + » de la
    // journée qu'on va ouvrir — le cas précédent l'a laissé déplié.
    await fermerLeTiroirDuPlanning(page);
    const lireLeMois = () =>
      page.$$eval('[data-atlas="grille-mois"] [data-jour]', (l) =>
        l.map((e) => ({
          jour: e.getAttribute("data-jour"),
          matin: e.querySelector('[data-demi="matin"]')?.getAttribute("data-etat"),
          apres: e.querySelector('[data-demi="apres_midi"]')?.getAttribute("data-etat"),
        }))
      );
    let jours = await lireLeMois();
    // **On vise un jour OUVRABLE, et depuis le 23 août 2026 ce n'est plus
    // parce qu'un samedi refuserait quoi que ce soit** — il offre désormais les
    // mêmes gestes (sa règle : « s'il a des salariés qui font des extras »).
    // C'est simplement le cas ordinaire que ce contrôle décrit ; le samedi a le
    // sien, dans `test-planning-e2e.ts`.
    const ouvrable = (iso: string) => ![0, 6].includes(new Date(`${iso}T12:00:00Z`).getUTCDay());
    // **ET UN JOUR QUI N'EST PAS PASSÉ — depuis le 31 août 2026.**
    //
    // Ce contrôle prenait le PREMIER jour libre du mois affiché : le 31 août,
    // c'est le 3 août, un jour déjà passé. Il marchait tant que le planning
    // offrait « + Ajouter » sur n'importe quelle journée ; depuis que la
    // mémoire du calendrier existe, un jour passé se lit et ne s'écrit plus
    // (`ARCHITECTURE.md` §224), et le bouton n'y est plus.
    //
    // **On adapte le contrôle, on ne rend pas le bouton** (`CLAUDE.md` §5 bis) :
    // ce qu'il défend est *« de cet écran-là, une date se pose »*, et une date
    // se pose sur un jour à venir. Le jour retenu était incident, pas la règle.
    // **« Aujourd'hui » se lit comme l'ÉCRAN le lit, jamais en UTC.**
    //
    // Trouvé le 2 septembre 2026 à 23 h 36 UTC : cette suite cherchait la carte
    // du 2 septembre alors qu'il était déjà le 3 à l'atelier. Le calendrier
    // n'offre plus un jour passé (`ARCHITECTURE.md` §224), la carte n'existait
    // pas, et le contrôle rougissait — sur du code parfaitement juste, DEUX
    // HEURES CHAQUE NUIT.
    //
    // C'est exactement le piège que `_jour-e2e.ts` a été écrit pour fermer, et
    // que `CLAUDE.md` §3 nomme : deux définitions de la même règle finissent
    // toujours par diverger. Celle-ci n'avait jamais été branchée dessus.
    const aujourdHui = jourDuPatron();
    const chercher = (l: typeof jours) =>
      l.find(
        (j) =>
          j.jour && j.jour >= aujourdHui && ouvrable(j.jour) && j.matin === "libre" && j.apres === "libre"
      );
    // **ET L'ON FEUILLETTE, s'il ne reste rien dans le mois affiché.** Le
    // 31 août, le mois courant n'offre qu'un seul jour à venir — lui —, que les
    // suites d'avant ont déjà occupé. Le contrôle rougissait alors sur un
    // calendrier parfaitement sain, et son verdict dépendait du jour du mois où
    // la batterie tourne. Le mois suivant est à un doigt : c'est ce que le
    // patron ferait.
    let libre = chercher(jours);
    for (let i = 0; i < 3 && !libre; i++) {
      await page.click('button[aria-label="Mois suivant"]');
      await page.waitForTimeout(120);
      jours = await lireLeMois();
      libre = chercher(jours);
    }
    if (!libre) throw new Error("aucun jour ouvrable à venir entièrement libre, sur quatre mois");

    await page.click(`[data-atlas="grille-mois"] [data-jour="${libre.jour}"]`);
    await page.waitForSelector('[data-atlas="carte-jour"]', { timeout: 15_000 });

    const carte = page.locator(`[data-atlas="carte-jour"][data-jour="${libre.jour}"]`);
    await carte.locator('[data-atlas="ajouter"]').click();
    // **Depuis le 7 décembre 2026, la liste d'attente est sous la recherche**
    // de l'onglet « Un client », ouvert d'office (`appli/soignee/ajouter-au-jour.html`).
    // **QUI, et sa durée se coche seule** — sa remarque du 9 septembre 2026 :
    // *« si Claudette c'est un chantier 1 journée, deux, ou une demi, ça doit
    // se mettre tout seul »*, puis sa version du 8 décembre : le nom touché se
    // retient, ses cases cochées par sa durée, et « Poser » pose. Rien n'est à
    // ressaisir : une case vide ici ferait redemander la durée.
    await page.waitForSelector(`[data-qui="${chantierId}"]`, { timeout: 10_000 });
    await page.locator(`[data-qui="${chantierId}"]`).click();
    await page.waitForTimeout(400);
    if ((await carte.locator('[data-atlas="quand-poser"][aria-pressed="true"]').count()) === 0) {
      throw new Error("le chantier retenu n'a aucune case cochée : sa durée est à ressaisir");
    }
    const poser = carte.locator('[data-atlas="poser-le-client"]');
    await poser.evaluate((e) => e.scrollIntoView({ block: "center" }));
    await poser.click();
    await page.waitForTimeout(1500);

    const { rows } = await pool.query(
      `SELECT date_planifiee AS jour, creneau_debut AS moment FROM chantiers WHERE id = $1`,
      [chantierId]
    );
    if (!rows[0]?.jour) throw new Error("aucune date en base : la pose n'a rien enregistré");
    const pose = String(rows[0].jour);
    if (pose !== libre.jour) throw new Error(`posé le ${pose} au lieu du ${libre.jour}`);
  });

  await cas("et il quitte « Sans date » — il a sa date", async () => {
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForTimeout(700);
    if ((await ligne.count()) !== 0) {
      throw new Error("le chantier attend toujours une date alors qu'il vient d'en recevoir une");
    }
  });

  // **L'AUTRE CHEMIN, celui de la liste** — il existe aussi, et un jour touché
  // doit y armer le bouton de pose. On le rejoue en retirant le chantier du
  // planning, puis en le reposant depuis « Sans date ».
  //
  // **Et il porte la moitié la plus chère de sa remarque du 9 septembre 2026 :**
  // le chantier est ramené à UNE demi-journée en base avant le geste, et doit
  // en ressortir avec une. Jusqu'à ce jour-là, poser demandait « Matin,
  // Ap.-m. ou Journée » et écrivait la réponse par-dessus la durée du devis :
  // toucher « Journée » sur une demi-journée vendue en réservait deux, et
  // l'après-midi cessait sans un mot d'être vendable.
  await cas("un jour touché arme la pose, qui garde la durée du chantier", async () => {
    // **Le décor retire comme le produit retire** (9 décembre 2026) :
    // `deplanifierChantier` efface les créneaux avec la date. Effacer la date
    // seule laissait au chantier les deux moitiés que le cas d'avant vient de
    // poser, et la pose jour par jour répondait, à raison, « Tout est déjà
    // posé ».
    await pool.query(`DELETE FROM creneaux_chantier WHERE chantier_id = $1`, [chantierId]);
    await pool.query(
      `UPDATE chantiers SET date_planifiee = NULL, duree_demi_journees = 1 WHERE id = $1`,
      [chantierId]
    );
    await page.goto(`${BASE}/planning`, { waitUntil: "networkidle" });
    const jours = await page.$$eval('[data-atlas="grille-mois"] [data-jour]', (l) =>
      l.map((e) => ({
        jour: e.getAttribute("data-jour"),
        matin: e.querySelector('[data-demi="matin"]')?.getAttribute("data-etat"),
      }))
    );
    const ouvrable2 = (iso: string) => ![0, 6].includes(new Date(`${iso}T12:00:00Z`).getUTCDay());
    const libre = jours.find((j) => j.jour && ouvrable2(j.jour) && j.matin === "libre");
    if (!libre) throw new Error("aucun jour ouvrable libre au calendrier");
    await page.click(`[data-atlas="grille-mois"] [data-jour="${libre.jour}"]`);
    await page.waitForTimeout(600);
    // **Le tiroir se rouvre APRÈS avoir touché le jour**, et l'ordre compte :
    // c'est le jour touché qui arme le bouton, donc le lire avant n'éprouverait
    // rien. La liste vit dans le tiroir du bas depuis le 3 septembre 2026
    // (`ARCHITECTURE.md` §243).
    await ouvrirLeTiroirDuPlanning(page);

    const boutons = await ligne.locator("[data-poser]").allInnerTexts();
    if (boutons.length !== 1) {
      throw new Error(`la ligne offre ${boutons.length} bouton(s) : ${JSON.stringify(boutons)}`);
    }
    await ligne.locator("[data-poser]").click();
    await page.waitForTimeout(1500);

    const { rows } = await pool.query(
      `SELECT date_planifiee AS jour, creneau_debut AS moment, duree_demi_journees AS duree
         FROM chantiers WHERE id = $1`,
      [chantierId]
    );
    const pose = String(rows[0].jour);
    if (pose !== libre.jour) throw new Error(`posé le ${pose} au lieu du ${libre.jour}`);
    if (rows[0].moment !== "matin") throw new Error(`posé sur « ${rows[0].moment} » et non le matin`);
    if (rows[0].duree !== 1) {
      throw new Error(
        `la demi-journée du chantier est devenue ${rows[0].duree} demi-journée(s) en le posant`
      );
    }
  });

  // ─── SON GESTE DU 9 SEPTEMBRE 2026, ET CE QU'IL EST DEVENU LE 10 ────────
  //
  // *« Lorsque je clique sur le matin pour Mr. Julien, ça me met d'office toute
  // la journée. »* Son chantier dure deux jours — quatre demi-journées, qui
  // prennent forcément le matin ET l'après-midi.
  //
  // **La pose ne demande plus rien** depuis le soir même : la durée du devis
  // décide seule. Et depuis le 17 septembre, « Déplacer » déplace pour de bon —
  // le jour d'accueil se touche au calendrier, puis le moment.
  //
  // **Ce que ce contrôle défend n'a pas changé pour autant**, et c'est pour ça
  // qu'il reste ici plutôt que d'être jeté : aucun geste du planning ne
  // raccourcit un chantier. « Journée » ne revient pas, et rendre une moitié ne
  // touche pas à ce que le devis a vendu.
  await cas("sur deux jours, aucun geste du planning ne raccourcit le chantier", async () => {
    // **Un jour OUVRABLE, lu au calendrier** — pas un jour calculé à la main :
    // la fiche d'un samedi ne porte pas de carte, et le contrôle accuserait
    // « Déplacer » d'un défaut qu'il vient de fabriquer.
    //
    // **ET LE JOUR D'ACCUEIL DOIT ÊTRE DANS LE MÊME MOIS — 30 novembre 2026.**
    // Ce jour-là était le dernier ouvrable du mois : le chantier en occupait
    // les deux derniers jours ouvrés, le mois affiché n'offrait plus d'accueil,
    // et le contrôle rougissait sur un planning sain. On feuillette donc
    // jusqu'au premier mois qui porte les deux, comme le cas « Sans date »
    // ci-dessus, et l'on revient à ce mois après chaque rechargement.
    const ouvrable4 = (iso: string) => ![0, 6].includes(new Date(`${iso}T12:00:00Z`).getUTCDay());
    const ouvrirLePlanning = async (feuillets: number) => {
      await page.goto(`${BASE}/planning`, { waitUntil: "networkidle" });
      for (let i = 0; i < feuillets; i++) {
        await page.click('button[aria-label="Mois suivant"]');
        await page.waitForTimeout(120);
      }
      return page.$$eval('[data-atlas="grille-mois"] [data-jour]', (l) =>
        l.map((e) => e.getAttribute("data-jour"))
      );
    };
    const accueilHors = (grille: (string | null)[], jour: string) => {
      const occupes = new Set<string>(joursDuBloc(jour as JourIso, 4));
      return grille.find((j): j is string => !!j && ouvrable4(j) && j > jour && !occupes.has(j));
    };
    let feuillets = 0;
    let grille = await ouvrirLePlanning(0);
    const premierJour = (g: (string | null)[]) =>
      g.find((j): j is string => !!j && ouvrable4(j) && j >= jourDuPatron() && !!accueilHors(g, j));
    let trouve = premierJour(grille);
    while (!trouve && feuillets < 3) {
      feuillets += 1;
      grille = await ouvrirLePlanning(feuillets);
      trouve = premierJour(grille);
    }
    if (!trouve) throw new Error("aucun jour ouvrable à venir, suivi d'un jour d'accueil, sur quatre mois");
    const jour: string = trouve;
    // **Le décor pose comme le produit pose.** Depuis la migration 0085, les
    // créneaux disent où le chantier est : écrire `date_planifiee` seule le
    // laisserait à son ancien jour, et l'écran aurait raison contre le décor.
    // Les effacer le rend à son bloc calculé — l'état d'un chantier d'avant.
    await pool.query(`DELETE FROM creneaux_chantier WHERE chantier_id = $1`, [chantierId]);
    await pool.query(
      `UPDATE chantiers
          SET date_planifiee = $2, creneau_debut = 'matin', duree_demi_journees = 4
        WHERE id = $1`,
      [chantierId, jour]
    );
    await ouvrirLePlanning(feuillets);
    await page.click(`[data-atlas="grille-mois"] [data-jour="${jour}"]`);
    await page.waitForTimeout(800);
    const carte = page.locator(`[data-atlas="carte-jour"][data-jour="${jour}"]`);
    // **SON bloc, pas le premier de la carte.** Joué seul, ce jour ne porte que
    // ce chantier et `.first()` tombait juste ; dans la batterie, soixante
    // suites ont déjà posé du monde, et l'on déplaçait le chantier du voisin —
    // celui-ci ne bougeait pas, et le contrôle l'accusait d'avoir tout effacé.
    await carte
      .locator(`[data-atlas="bloc-chantier"][data-chantier="${chantierId}"] [data-atlas="deplacer"]`)
      .click();
    await page.waitForTimeout(500);

    // **Ce jour-là, le chantier occupe la journée entière** : quatre
    // demi-journées sur deux jours prennent forcément matin ET après-midi. Un
    // seul mot doit donc être offert — « Matin » perdrait l'autre moitié.
    const moments = await page.locator('[data-atlas="annuler-deplacer"]').count();
    if (moments === 0) {
      throw new Error("le geste s'est ouvert sans aucune sortie");
    }
    // **UN JOUR D'ACCUEIL QUE LE CHANTIER N'OCCUPE PAS — demandé au produit,
    // pas compté à la main.** Viser un jour qu'il occupe déjà fait refuser le
    // geste À JUSTE TITRE (« Ce chantier occupe déjà ce moment-là. »), et le
    // contrôle accuse alors « Déplacer » de son propre montage.
    //
    // **C'est ce qui est arrivé le 18 septembre 2026, et seulement ce jour-là.**
    // Le montage sautait « trois jours CALENDAIRES ». Parti d'un vendredi, le
    // bloc de quatre demi-journées occupe le vendredi ET le lundi — que ces
    // trois jours désignent exactement. Le contrôle déplaçait donc le chantier
    // sur lui-même. Vert du mardi au jeudi, rouge le vendredi : une batterie
    // sur deux accusait du code juste.
    //
    // `joursDuBloc` est la règle du produit elle-même : le décor n'a plus sa
    // façon de compter les jours ouvrés, donc plus rien à faire diverger
    // (`CLAUDE.md` §3).
    const accueil = accueilHors(grille, jour);
    if (!accueil) throw new Error("aucun jour d'accueil ouvrable au calendrier");
    await page.click(`[data-atlas="grille-mois"] [data-jour="${accueil}"]`);
    await page.waitForTimeout(400);
    // **Le jour touché déplace aussitôt — 1er novembre 2026.** Plus de « Quel
    // moment ? » : ce jour-là le chantier occupe la journée entière, et c'est
    // tout ce que le jour porte qui part, ce que ce cas défend.

    // **ATTENDRE QUE LA BASE LE DISE, JAMAIS UN DÉLAI FIXE.** Ce contrôle
    // patientait 1,5 s puis lisait : joué seul il passait, mais dans la
    // batterie — où plusieurs ateliers se partagent la machine — l'action
    // serveur n'avait pas toujours atterri, et il accusait « Déplacer » d'un
    // défaut qu'il venait de fabriquer.
    const lu = async () => {
      const { rows } = await pool.query(
        `SELECT c.duree_demi_journees AS duree,
                (SELECT count(*) FROM creneaux_chantier k
                  WHERE k.chantier_id = c.id AND k.jour = $2) AS encore,
                (SELECT count(*) FROM creneaux_chantier k
                  WHERE k.chantier_id = c.id) AS total
           FROM chantiers c WHERE c.id = $1`,
        [chantierId, jour]
      );
      return rows[0];
    };
    // **On attend que l'ÉCRITURE arrive, pas que le départ se vide.** Ce
    // chantier n'a aucune ligne au départ — il vaut le bloc que ses colonnes
    // décrivent —, si bien que « plus rien sur le jour de départ » est vrai
    // AVANT même que le geste ait écrit. Mesurer là, c'est lire zéro et
    // accuser le produit d'avoir tout effacé.
    let etat = await lu();
    for (let i = 0; i < 60 && Number(etat.total) !== 4; i++) {
      await page.waitForTimeout(250);
      etat = await lu();
    }
    if (Number(etat.total) !== 4) {
      throw new Error(
        `le chantier occupe ${etat.total} demi-journée(s) au lieu de 4 : le geste n'a pas écrit`
      );
    }
    if (Number(etat.encore) > 0) {
      throw new Error("le jour de départ porte encore le chantier : rien n'a été déplacé");
    }
    // **LE POINT** : la journée a changé de place, la durée vendue ne bouge
    // pas, et AUCUNE demi-journée ne s'est perdue en route — le
    // raccourcissement silencieux qu'il a signalé le 9 septembre ne peut pas
    // revenir par ce chemin-ci.
    if (etat.duree !== 4) {
      throw new Error(`deux jours valent 4 demi-journées, pas ${etat.duree}`);
    }
  });

  await navigateur.close();
  await pool.end();

  console.log(`\n${echecs === 0 ? "✅" : "❌"} Poser une date — ${echecs} échec(s).`);
  process.exit(echecs === 0 ? 0 : 1);
}

main().catch(async (e) => {
  console.error(e);
  await pool.end();
  process.exit(1);
});
