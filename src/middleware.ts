import NextAuth from "next-auth";
import { authConfig } from "@/auth.config";
import { NextResponse } from "next/server";
import { estBancDEssai } from "@/profil-banc";
import { estCheminPublic } from "@/lib/chemins-publics";
import { pageDeRelance, redemanderDepuisLaPage } from "@/lib/lancement-sans-cookie";
import { FOND_DE_LA_PORTE } from "@/lib/couleur-du-haut";

const { auth } = NextAuth(authConfig);

// Routes publiques : la page de connexion elle-même, la route Auth.js, et les
// pages que le CLIENT de l'artisan atteint par un jeton. Tout le reste exige
// une session valide.
//
// **La liste vit dans `src/lib/chemins-publics.ts`, et pas ici.** Elle était
// tenue en double — le middleware d'un côté, la mise en page de l'autre pour
// décider qui porte la barre de navigation — et les deux ont divergé : la
// facture du client affichait les onglets de l'outil du patron. Une seule
// source, donc, pour que l'invariant tienne par construction (`CLAUDE.md` §3).

// Le chemin courant n'est pas accessible depuis un layout ou une page (seuls
// les paramètres de route le sont). Le middleware le transmet donc en en-tête,
// pour que la garde des documents légaux sache si elle se trouve déjà sur la
// page d'acceptation — sans quoi elle s'y redirigerait en boucle.
// En-tête posé sur la REQUÊTE (jamais sur la réponse) : il n'est lisible que
// côté serveur et ne parvient jamais au navigateur.
const ENTETE_CHEMIN = "x-atlas-pathname";

// Jamais en production, et c'est la SEULE condition.
//
// La version précédente exigeait `ATLAS_BANC_ESSAI=1`, posé dans
// `.devcontainer/docker-compose.yml`. C'est précisément le fichier qui avait
// déjà avalé `CODESPACE_NAME` : une variable déclarée là n'existe pas dans un
// espace de travail créé avant qu'elle n'y soit écrite, et le correctif restait
// alors inerte — sans le moindre message. Deux correctifs de suite ont échoué
// chez le patron pour ce motif.
//
// `NODE_ENV` ne dépend d'aucun fichier du dépôt : `next dev` le pose lui-même.
// **Un banc d'essai reste un banc, même bâti.** Depuis que le banc sert une
// version BÂTIE (pour ne plus compiler chaque écran à l'ouverture),
// `NODE_ENV` y vaut `production` : sans cette seconde condition, l'alignement
// ci-dessous s'éteindrait, et la connexion redeviendrait « Invalid Server
// Actions request. » — le défaut qui a coûté une journée entière.
const HORS_PRODUCTION = process.env.NODE_ENV !== "production" || estBancDEssai();

// Fait voir à Next.js le même hôte que celui annoncé par le navigateur.
//
// Pourquoi : Next.js refuse une action serveur quand l'en-tête `Origin` ne
// correspond pas à l'hôte — c'est sa protection contre le CSRF. Derrière le
// proxy d'un espace de travail distant, les deux diffèrent, et TOUTE action est
// refusée : « Invalid Server Actions request. » à la connexion, sans que rien
// n'indique pourquoi. Le patron a perdu une journée entière là-dessus.
//
// **L'écart va dans le sens qu'on n'attend pas**, et c'est ce qui a coûté trois
// correctifs successifs. Le message du serveur, une fois lu, est sans ambiguïté :
//
//   x-forwarded-host … 'xxx-3000.app.github.dev' does not match
//   origin header with value 'localhost:3000'
//
// C'est l'HÔTE qui porte l'adresse publique, et l'ORIGINE qui vaut
// `localhost:3000`. Les correctifs précédents autorisaient `*.app.github.dev`
// en tant qu'origine et ne s'appliquaient qu'à ce domaine : ils ressortaient
// donc immédiatement, sans effet, quel que soit l'environnement. Ils ont été
// éprouvés contre une panne simulée à l'envers de la vraie.
//
// D'où l'alignement inconditionnel hors production : on ne présume plus de
// quel côté vient l'écart, ni de quel domaine il s'agit. Le seul fait qui
// compte est que le navigateur a annoncé une origine — c'est elle qui fait foi.
//
// Ce que cela n'affaiblit PAS : en production, `NODE_ENV` vaut `production` et
// rien de tout ceci ne s'exécute — la protection CSRF est entière. Hors
// production, il s'agit d'un serveur de développement, dont le mot de passe de
// démonstration est public et l'adresse ouverte : il n'y a rien que cette
// protection défendrait encore.
function alignerHoteSurOrigine(entetes: Headers) {
  if (!HORS_PRODUCTION) return;

  const origine = entetes.get("origin");
  if (!origine) return;

  let hote: string;
  try {
    hote = new URL(origine).host;
  } catch {
    return;
  }
  if (!hote) return;

  entetes.set("x-forwarded-host", hote);
}

// Les en-têtes passés ici REMPLACENT ceux de la requête : il faut donc partir
// d'une copie de l'existant, jamais d'un objet vide. Un `new Headers()` nu
// effacerait le cookie de session, et toute l'application se retrouverait
// déconnectée — sans la moindre erreur, ce qui rend la panne difficile à lire.
function suivantAvecChemin(request: { headers: Headers }, pathname: string) {
  const entetes = new Headers(request.headers);
  entetes.set(ENTETE_CHEMIN, pathname);
  alignerHoteSurOrigine(entetes);
  return NextResponse.next({ request: { headers: entetes } });
}

export default auth((request) => {
  const { pathname } = request.nextUrl;
  const estPublic = estCheminPublic(pathname);
  if (estPublic) return suivantAvecChemin(request, pathname);

  if (!request.auth) {
    // **L'iPhone retient le cookie à l'ouverture de l'icône** (iOS 27, 7 décembre
    // 2026) : sans cette page, il était renvoyé à la porte, connecté pourtant, et
    // retapait son mot de passe. La page se redemande une fois, d'elle-même, et
    // la seconde demande porte le cookie. Pourquoi, et ce que cela apprend :
    // `src/lib/lancement-sans-cookie.ts`.
    const entetes = request.headers;
    const ouvertureAFroid = redemanderDepuisLaPage({
      methode: request.method,
      site: entetes.get("sec-fetch-site"),
      mode: entetes.get("sec-fetch-mode"),
      destination: entetes.get("sec-fetch-dest"),
    });
    if (ouvertureAFroid) {
      return new NextResponse(pageDeRelance(FOND_DE_LA_PORTE), {
        headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
      });
    }

    // Redirection strictement interne (pas de callbackUrl construit à partir
    // d'une entrée arbitraire non validée) — protège contre l'open redirect.
    // **Vers la PORTE, et non vers le formulaire — 8 septembre 2026.** Il a
    // choisi la porte en plein air : un visiteur sans compte y arrive d'abord,
    // et choisit lui-même entre créer un compte et se connecter. Envoyer
    // directement au formulaire supposerait qu'il en a déjà un.
    //
    // `/login` reste à son adresse et garde son formulaire : cent quarante
    // navigations de scripts y mènent, et les casser aurait noyé un lot
    // d'apparence dans cent vingt-neuf contrôles réécrits.
    const urlPorte = new URL("/bienvenue", request.nextUrl.origin);
    return NextResponse.redirect(urlPorte);
  }

  return suivantAvecChemin(request, pathname);
});

export const config = {
  // ─── LES FICHIERS DE `public/` NE PASSENT PLUS PAR ICI — 8 septembre 2026 ──
  //
  // **Trouvé en REGARDANT la porte**, et par aucun test vert (`CLAUDE.md` §5) :
  // la photo de l'écran d'accueil ne s'affichait pas. Le middleware renvoyait
  // `/images/porte-foret.jpg` vers `/bienvenue` — un visiteur sans session,
  // c'est justement celui qui regarde cet écran —, et l'optimiseur d'images de
  // Next recevait une redirection au lieu d'un JPEG.
  //
  // **Et ce n'était pas que la photo.** Tout `public/` était dans ce cas :
  // `manifest.json`, les icônes de l'écran d'accueil, et **les deux pages
  // légales que la porte fait accepter** — on demandait d'accepter des
  // conditions qu'on ne pouvait pas lire.
  //
  // **La règle remplace la liste, elle ne s'y ajoute pas.** `favicon.ico` et
  // `robots.txt` (constat F13, 25 août) y étaient nommés un par un ; la
  // quatrième exception aurait été la preuve que la liste est le défaut. Ce qui
  // porte une EXTENSION est un fichier, pas un écran : aucune route de cette
  // application n'en a — vérifié sur `src/app/` —, et un fichier n'a ni session
  // à vérifier ni `x-atlas-pathname` à recevoir.
  //
  // **ET `api/` EST ÉPARGNÉ, parce que la première version ne l'épargnait pas.**
  // Écrite sans cette réserve, la règle emportait `/api/fichiers/<clé>.png` —
  // les clés de stockage portent l'extension du fichier. Le LOGO du patron
  // n'apparaissait donc plus sur ses devis : l'image était dans la page et ne
  // se chargeait pas. Trouvé en réparant les rouges des suites, le 9 septembre,
  // et c'est une régression de ce lot-ci : un fichier SERVI PAR UNE ROUTE n'est
  // pas un fichier de `public/`, il a une session à vérifier comme les autres.
  //
  // **Ce que cela n'ouvre PAS** : les jetons du client (`/devis/<jeton>`) n'ont
  // pas de point, et tout `api/` reste gardé. La garde de session reste entière
  // sur tout ce qui est un écran ou une route.
  //
  // **`api/health` est ancré à la fin d'un segment** — constat de l'audit final,
  // 29 août 2026. Écrit sans ancrage, le préfixe excluait aussi tout chemin qui
  // COMMENCE par ces lettres : `/api/healthXYZ` n'aurait traversé ni la garde de
  // session, ni la pose de `x-atlas-pathname` dont dépend `exigerOuverture`.
  matcher: ["/((?!_next/static|_next/image|api/health(?:/|$)|(?!api/)[^?]*\\.[^/?]+$).*)"],
};
