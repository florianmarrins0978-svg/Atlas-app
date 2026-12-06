# La page anglaise « This page couldn't load » : verdict du lot

6 décembre 2026. Ta capture : sur ton iPhone, depuis l'icône de Cause, la page anglaise « This page couldn't load. Reload to try again, or go back. », et recharger ne changeait rien. Ta demande : *« corrige-moi ce problème »*.

## En bref

| | |
|---|---|
| **Ta panne** | **pas encore réparée** : elle ne se reproduit pas ici. Ce lot permet de la lire |
| **Ce qui change pour toi** | à la place de la page anglaise, l'écran d'erreur de Cause, en français, avec un bloc « Détail » qui écrit ce qui a échoué |
| **Ce que j'attends de toi** | ouvrir https://app.cause.fr, et m'envoyer la capture de cet écran |
| **Batterie** | complète, au vert : 228 suites navigateur sur 228, la connexion derrière un proxy réussie |

## Ce que j'ai cherché avant de corriger

| Essai | Résultat |
|---|---|
| Ton parcours sur https://app.cause.fr, avec un vrai compte d'essai (edennature.contact+essai@gmail.com) : création, code reçu dans ta boîte, conditions, double vérification, accueil, déconnexion, reconnexion avec code | **aucune erreur**, dans Chrome à la taille d'un iPhone |
| Le même parcours en vraie production sur ce poste | **aucune erreur** |
| La boucle de redirections du premier soir | corrigée le 5 décembre, et bien servie par app.cause.fr |
| Le même parcours avec le moteur de Safari (WebKit), en se présentant comme un iPhone, sur un second compte d'essai (edennature.contact+essai2@gmail.com, double vérification active) | **aucune erreur** |
| Ton essai : Safari directement, puis une fenêtre de navigation privée | **la même page anglaise**, les deux fois |
| Une panne posée exprès dans le cadre de l'appli | **exactement ta page anglaise**, mot pour mot, boutons « Reload » et « Back » compris |

L'avant-dernière ligne dit d'où vient ta page : une erreur levée **dans ton téléphone**, dans une pièce qui entoure tous les écrans (le cadre, la barre du bas, l'assistant). Next.js affiche alors sa page de secours, qui ne dit rien de l'erreur. Comme elle ne se produit que chez toi, il fallait d'abord pouvoir la lire.

**Une erreur de ma part, corrigée ici.** Je t'ai écrit que la panne venait de l'état de ton compte, puisqu'un compte neuf passait. C'était faux : en navigation privée, aucun compte n'est connecté, et la page anglaise revient quand même. La panne touche donc Safari sur ton iPhone dès la page d'accueil, et ni l'icône ni ton compte n'y sont pour rien. Ce qui la distingue des essais faits ici reste à lire sur l'écran de ce lot (version d'iOS probable, sans certitude).

## Point par point

| Point | Verdict | Fichier |
|---|---|---|
| La page anglaise remplacée par l'écran de Cause | fait | `src/app/global-error.tsx` |
| L'erreur écrite sur l'écran (nom, message, cinq appels) | fait, sur cet écran seulement | `src/lib/reprise-erreur.ts` (`detailDeLErreur`) |
| Une seule façon de dessiner l'écran d'erreur | les deux écrans d'erreur partagent le même dessin | `src/components/atlas/EcranErreur.tsx` |
| Une version périmée de l'appli | recharge toujours la page toute seule, une fois | `src/components/atlas/CorpsErreur.tsx` |
| L'écran ne se fait pas traduire par Safari | `lang="fr"` | `global-error.tsx` |

## Ce qui a été fait autrement, et pourquoi

- **Le détail n'est écrit que sur cet écran.** Les autres écrans d'erreur le gardent pour le développement, comme avant. Les ouvrir aussi est une décision à part.
- **Écrire l'erreur en production ne dévoile rien du serveur** : pour une erreur serveur, Next.js n'envoie déjà qu'une phrase générique et une référence.
- **Les adresses sont raccourcies au nom du fichier** : sur la première capture, chaque ligne du détail passait sur trois lignes.

## Comment c'est éprouvé

| Contrôle | Ce qu'il prouve |
|---|---|
| `scripts/test-ecran-erreur-global.ts` | la mise en mots (Safari, Chrome, une chaîne ou un objet levé, une erreur enveloppée) et l'écran en production ; vu rouge avant le code |
| `scripts/test-ecran-erreur-global-e2e.ts` | dans un vrai navigateur, une panne du cadre donne l'écran de Cause, en français, avec la cause, et plus la page anglaise ; même panne vue rouge sur l'ancienne version |

## Ce qui reste

| | Qui |
|---|---|
| La capture de l'écran « Une erreur », dans Safari ou depuis l'icône | toi |
| Corriger la vraie cause, test rouge d'abord | moi, dès la capture |

## Depuis : tu es entré, et l'IBAN

| | |
|---|---|
| **6 décembre, vers 11 h** | tu es entré par l'icône (double vérification, puis l'accueil) : la page anglaise n'est pas revenue. Rien n'a été corrigé pour cela et la cause reste inconnue ; si elle revient, l'écran « Une erreur » l'écrira |
| **« Facultatif. » sous « Votre IBAN ? »** | en ligne, vu sur app.cause.fr. Batterie complète au vert (654 suites de la base, 228 suites navigateur). `src/lib/creation-compte.ts`, tenu par `scripts/test-creation-compte.ts`, vu rouge avant |
| **Le bandeau « Essai gratuit » flou** | c'est l'iPhone qui floute la bande sous l'heure. Ta décision : la session qui travaille sur cette bande le prend. Noté dans `TODO.md` |
| **Le bouton de la double vérification** | tu as écrit que rien ne s'ouvrait. Noté dans `TODO.md`, à vérifier sur ton iPhone avant de corriger |

