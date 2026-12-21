import assert from "node:assert/strict";
import {
  accentLisible,
  ALLURE_PAR_DEFAUT,
  CONTRASTE_ACCENT_MINIMAL,
  couleurNettoyee,
  encreSurFond,
  fondClair,
  estLAllureParDefaut,
  LOGO_HAUTEUR,
  LOGO_LARGEUR_MAX,
  normaliserAllure,
  refusDuLogo,
  taillePourLogo,
  TEINTES_ACCENT,
  TEINTES_FOND,
  TYPOGRAPHIES,
  typographieDe,
} from "../src/lib/allure-documents";
import { contraste, lumiere } from "../src/lib/chartes";
import { couleursDocument } from "../src/lib/design-tokens";

/**
 * L'ALLURE DE SES DOCUMENTS — la règle, sans base ni navigateur.
 *
 * *Sa demande du 23 août 2026 : « un endroit dédié à la modification de son
 * devis — s'il veut rajouter son logo, changer la typographie, changer le fond
 * de page », puis « les réglages actuels doivent être par défaut ».*
 *
 * Ce que cette suite tient fermé, et qui ne se voit pas au typage :
 *
 *   1. **le défaut est exactement le document d'avant** — un réglage neuf ne
 *      doit changer l'allure d'aucun devis tant qu'il n'y a pas touché ;
 *   2. **une couleur aberrante ne casse pas un devis**, elle retombe ;
 *   3. **l'encre suit le fond**, sans quoi un fond sombre donnerait un document
 *      illisible que personne ne verrait avant le client.
 */

let reussis = 0;
function cas(nom: string, verifier: () => void) {
  try {
    verifier();
    reussis++;
    console.log(`  ✓ ${nom}`);
  } catch (e) {
    console.error(`  ✗ ${nom}\n    ${e instanceof Error ? e.message : String(e)}`);
    process.exitCode = 1;
  }
}

console.log("=== L'allure des documents ===");

cas("le défaut est EXACTEMENT les couleurs du document d'aujourd'hui", () => {
  // **On compare aux couleurs du DOCUMENT, pas à deux hexadécimaux retapés.**
  // La première version de ce contrôle affirmait « #ece9e1 » — une teinte lue
  // sur la maquette, que ses devis n'ont jamais portée : il aurait défendu le
  // mensonge au lieu de l'attraper.
  assert.equal(ALLURE_PAR_DEFAUT.fond, couleursDocument.papier.toLowerCase());
  assert.equal(ALLURE_PAR_DEFAUT.accent, couleursDocument.accent.toLowerCase());
  assert.equal(ALLURE_PAR_DEFAUT.typographie, "systeme");
  assert.ok(estLAllureParDefaut({ ...ALLURE_PAR_DEFAUT }));
});

cas("la première typographie n'embarque rien : c'est celle du format", () => {
  assert.equal(TYPOGRAPHIES[0].clef, ALLURE_PAR_DEFAUT.typographie);
  assert.equal(TYPOGRAPHIES[0].fichiers, null);
  assert.equal(TYPOGRAPHIES[0].pileCss, null);
});

cas("dix-huit typographies, et les dix-sept familles ont leurs deux fichiers", () => {
  // **« Fais-en une dizaine » (23 août) est TOMBÉ le 7 septembre 2026**, par
  // lui : *« tu peux en enlever ou en changer si tu estimes que certaines sont
  // moches et ne servent à rien »*. Quatre partaient en double emploi — trois
  // linéales neutres indistinctes, une serif très large, une serif à déliés qui
  // disparaissent à l'impression.
  //
  // **Puis le 16 décembre 2026, par lui encore** : *« tu peux ajouter les 19
  // polices qu'on a dans l'appli »*. Les familles viennent désormais de la
  // liste du bandeau des descriptions ; deux en restent dehors (Arvo, Comic
  // Neue), qui ne dessinent pas tout ce qu'un devis écrit
  // (`test-polices-documents.ts` le lit dans leurs fichiers).
  //
  // **Le compte est EXACT, et pas « au moins »** : un minimum laisserait
  // rentrer sans bruit celles qu'il a fait retirer (`CLAUDE.md` §5 bis).
  assert.equal(TYPOGRAPHIES.length, 18, `${TYPOGRAPHIES.length} typographies au lieu de 18`);
  for (const t of TYPOGRAPHIES.slice(1)) {
    assert.ok(t.fichiers, `${t.clef} n'a pas de fichier`);
    assert.ok(t.pileCss, `${t.clef} n'a pas de pile CSS`);
    // **La famille est écrite à part.** L'écran en fait des `@font-face` : sans
    // elle, il retomberait sur Georgia en affichant « Merriweather ».
    assert.ok(t.famille, `${t.clef} n'a pas de famille CSS`);
    assert.ok(
      t.pileCss.startsWith(t.famille) || t.pileCss.startsWith(`"${t.famille}"`),
      `${t.clef} : la pile ne commence pas par sa famille`
    );
    // Le gras doit être un AUTRE fichier : sur une police variable, les deux
    // sont le même, et le gras du devis ne serait pas gras.
    assert.notEqual(t.fichiers.normal, t.fichiers.gras, `${t.clef} : même fichier en 400 et 700`);
    // La ligne grise sous son nom : « Comme Calibri », ou ce qu'elle est.
    // Une famille sans l'une ni l'autre écrirait « Comme undefined ».
    assert.ok(t.dit.length > 3 && !/undefined|null/.test(t.dit), `${t.clef} : ligne grise « ${t.dit} »`);
  }
});

cas("une police déjà choisie reste la sienne : aucune clef d'avant ne se perd", () => {
  // Les cinq familles d'avant le 16 décembre 2026 sont dans des réglages
  // enregistrés. Une clef disparue retomberait sur « Celle d'aujourd'hui »
  // sans un mot, et son devis changerait de police dans son dos.
  for (const clef of ["inter", "lato", "archivo-narrow", "eb-garamond", "merriweather"]) {
    assert.equal(typographieDe(clef).clef, clef, `${clef} ne se retrouve plus`);
  }
  for (const [retiree, devenue] of [["source-sans", "inter"], ["work-sans", "inter"], ["libre-baskerville", "merriweather"], ["playfair", "eb-garamond"]]) {
    assert.equal(typographieDe(retiree).clef, devenue, `${retiree} ne se traduit plus en ${devenue}`);
  }
});

cas("aucune clef en double : un réglage posé désignerait deux polices", () => {
  const clefs = TYPOGRAPHIES.map((t) => t.clef);
  assert.equal(new Set(clefs).size, clefs.length, clefs.join(" "));
});

cas("une typographie inconnue retombe sur celle d'aujourd'hui", () => {
  // Une clef écrite par une version d'avant, ou une famille retirée du dépôt :
  // le devis doit sortir, pas refuser de se composer.
  assert.equal(typographieDe("une-police-retiree").clef, "systeme");
  assert.equal(typographieDe(null).clef, "systeme");
});

cas("une couleur se normalise plutôt que de se refuser", () => {
  // Un nuancier rend « #ECE9E1 » ici et « #ece9e1 » là : refuser l'un des deux
  // ferait un réglage qui marche sur son téléphone et pas sur son ordinateur.
  assert.equal(couleurNettoyee("#ECE9E1"), "#ece9e1");
  assert.equal(couleurNettoyee("  #ffffff  "), "#ffffff");
  assert.equal(couleurNettoyee("#abc"), "#aabbcc");
  assert.equal(couleurNettoyee("rouge"), null);
  assert.equal(couleurNettoyee("#12345"), null);
  assert.equal(couleurNettoyee(undefined), null);
});

cas("une saisie aberrante retombe sur le défaut, elle ne casse rien", () => {
  const a = normaliserAllure({ typographie: "n'existe pas", fond: "bleu", accent: "" });
  assert.deepEqual(a, { ...ALLURE_PAR_DEFAUT });
});

cas("l'encre suit le fond — clair sur sombre, sombre sur clair", () => {
  // **C'est la règle qui empêche un devis illisible.** Il peut mettre
  // n'importe quelle couleur ; lui laisser choisir l'encre en plus ne ferait
  // que déplacer le piège, et il ne le verrait qu'à l'impression, chez le client.
  const surCreme = encreSurFond("#ece9e1");
  const surNuit = encreSurFond("#1c2b1c");
  assert.ok(surCreme.encre < surNuit.encre, "l'encre ne s'inverse pas sur un fond sombre");
  const lisible = (fond: string, encre: string) => {
    const l = (c: string) => {
      const [r, v, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
      return 0.299 * r + 0.587 * v + 0.114 * b;
    };
    return Math.abs(l(fond) - l(encre)) > 90;
  };
  for (const fond of ["#ffffff", "#ece9e1", "#1c2b1c", "#000000", "#6e2433", "#f0e2c8"]) {
    const { encre, encreDouce } = encreSurFond(fond);
    assert.ok(lisible(fond, encre), `encre illisible sur ${fond}`);
    assert.ok(lisible(fond, encreDouce), `encre douce illisible sur ${fond}`);
  }
});

cas("l'encre choisie est toujours la plus lisible des deux, mesurée comme tout contraste de Cause", () => {
  // **Une seule mesure du « clair »** : le contraste des chartes (`contraste`).
  // L'ancienne règle pesait les couleurs à sa façon, et donnait l'encre claire
  // sur un vert vif (#00ee00, contraste 1,2) ou sur un gris moyen : un devis
  // dont il ne lirait que la moitié. Le papier d'une photo s'en sert aussi
  // (`lire-allure-devis.ts`), comme le sens où l'accent se corrige.
  const encres = [encreSurFond("#ffffff").encre, encreSurFond("#000000").encre];
  for (const fond of ["#ffffff", "#faf9f5", "#ece9e1", "#e8e8e6", "#f2ece0", "#1c2b1c", "#000000",
    "#6e2433", "#00ee00", "#20e020", "#808080", "#ff0000", "#ffcc00", "#4a90d9", "#767676"]) {
    const { encre } = encreSurFond(fond);
    const autre = encres.find((e) => e !== encre)!;
    assert.ok(contraste(encre, fond) >= contraste(autre, fond),
      `sur ${fond}, l'encre ${encre} (${contraste(encre, fond).toFixed(2)}) se lit moins que ${autre} (${contraste(autre, fond).toFixed(2)})`);
    assert.equal(fondClair(fond), encre === encreSurFond("#ffffff").encre, `${fond} : « clair » et l'encre ne s'accordent pas`);
  }
  for (const fond of ["#ffffff", "#faf9f5", "#ece9e1", "#e8e8e6", "#f2ece0"]) assert.equal(fondClair(fond), true, `${fond} devrait être clair`);
  for (const fond of ["#1c2b1c", "#000000", "#6e2433"]) assert.equal(fondClair(fond), false, `${fond} devrait être sombre`);
});

cas("les paires que Cause propose ne bougent jamais, et une paire plus pâle se corrige", () => {
  // **Le seuil ne se choisit pas** : c'est le plus faible contraste des paires
  // que l'écran offre (le doré sur le gris clair, 2,5). Un seuil plus haut
  // foncerait le doré qu'il a gardé ; plus bas, il laisserait passer pire que
  // tout ce qu'il voit.
  for (const f of TEINTES_FOND) {
    for (const a of TEINTES_ACCENT) {
      assert.equal(accentLisible(a.teinte, f.teinte), a.teinte, `${a.nom} sur ${f.nom} a bougé`);
    }
  }
  const dore = TEINTES_ACCENT[0]!.teinte;
  assert.ok(contraste(dore, ALLURE_PAR_DEFAUT.fond) < 3, "le doré de tous ses devis passerait sous un seuil de 3");
  const plusPale = "#d4b27a";
  assert.ok(contraste(plusPale, "#e8e8e6") < CONTRASTE_ACCENT_MINIMAL, "l'essai doit partir d'une paire plus pâle que les proposées");
  assert.notEqual(accentLisible(plusPale, "#e8e8e6"), plusPale, "une paire plus pâle que toutes les proposées n'est pas corrigée");
});

cas("tout accent se lit sur tout fond, même du blanc sur du blanc", () => {
  // **La règle qui décale les signaux s'arrêtait au premier pas** quand la
  // couleur de départ était déjà au bout (blanc, noir) : un accent blanc lu sur
  // une photo restait blanc sur sa page, sans un mot (`detacher`, `chartes.ts`).
  const fonds = ["#ffffff", "#faf9f5", "#ece9e1", "#1c2b1c", "#000000", "#00ee00", "#20e020", "#808080", "#ff0000", "#ffcc00", "#4a90d9"];
  const accents = ["#ffffff", "#000000", "#fefefe", "#010101", "#c9a45c", "#f2dc9a", "#b98b47", "#2f3b2f", "#6e2433", "#1c1c1a", "#00ee00", "#ff0000"];
  for (const f of fonds) {
    for (const a of accents) {
      const lu = accentLisible(a, f);
      assert.ok(contraste(lu, f) >= CONTRASTE_ACCENT_MINIMAL,
        `${a} sur ${f} rend ${lu}, contraste ${contraste(lu, f).toFixed(2)}`);
    }
  }
});

cas("un accent illisible se fonce sur un fond clair, s'éclaircit sur un sombre, et garde sa teinte", () => {
  // 13 à 14 accents sur 25 documents lus se perdaient sur leur fond
  // (`docs/essais-photo-reprend-le-logo.md` §5) : l'accent écrit « CLIENT »
  // et « LIEU DES TRAVAUX » (`document-commun.ts`), qui disparaissaient du devis.
  const pale = "#f2dc9a";
  const fonce = accentLisible(pale, "#ffffff");
  assert.notEqual(fonce, pale);
  assert.ok(contraste(fonce, "#ffffff") >= CONTRASTE_ACCENT_MINIMAL, `${fonce} reste illisible`);
  assert.ok(lumiere(fonce) < lumiere(pale), `${fonce} n'est pas plus foncé que ${pale}`);
  const [r, v, b] = [1, 3, 5].map((i) => parseInt(fonce.slice(i, i + 2), 16));
  assert.ok(r > v && v > b, `${fonce} a perdu sa teinte dorée`);

  const sombre = "#2f3b2f";
  const eclairci = accentLisible(sombre, "#1c2b1c");
  assert.ok(contraste(eclairci, "#1c2b1c") >= CONTRASTE_ACCENT_MINIMAL, `${eclairci} reste illisible`);
  assert.ok(lumiere(eclairci) > lumiere(sombre), `${eclairci} n'est pas plus clair que ${sombre}`);
});

cas("un logo dans un format que le PDF ne sait pas embarquer est refusé", () => {
  // Un HEIC de téléphone ou un SVG se choisiraient sans un mot, et c'est le
  // devis parti chez le client qui n'aurait pas de logo.
  assert.equal(refusDuLogo("image/png", 40_000), null);
  assert.equal(refusDuLogo("image/jpeg", 40_000), null);
  assert.ok(refusDuLogo("image/svg+xml", 4_000));
  assert.ok(refusDuLogo("image/heic", 4_000));
  assert.ok(refusDuLogo("image/webp", 4_000));
  assert.ok(refusDuLogo("image/png", 9_000_000), "une photo de téléphone doit être refusée");
  assert.ok(refusDuLogo("image/png", 0), "une image vide doit être refusée");
});

cas("le logo garde ses proportions, et n'est jamais agrandi hors de sa place", () => {
  // Un logo en bandeau et un logo carré n'ont rien à voir : une boîte carrée
  // écraserait le premier.
  const carre = taillePourLogo(200, 200);
  assert.ok(Math.abs(carre.largeur - carre.hauteur) < 0.01, "un carré est sorti rectangle");
  assert.ok(carre.hauteur <= LOGO_HAUTEUR + 0.01);

  const bandeau = taillePourLogo(1200, 100);
  assert.ok(bandeau.largeur <= LOGO_LARGEUR_MAX + 0.01, `${bandeau.largeur} > ${LOGO_LARGEUR_MAX}`);
  assert.ok(
    Math.abs(bandeau.largeur / bandeau.hauteur - 12) < 0.01,
    "les proportions du bandeau ont bougé"
  );

  // Une image sans dimension ne doit rien dessiner plutôt qu'un infini.
  assert.deepEqual(taillePourLogo(0, 0), { largeur: 0, hauteur: 0 });
});

console.log(`\n${reussis} test(s) réussi(s)`);
