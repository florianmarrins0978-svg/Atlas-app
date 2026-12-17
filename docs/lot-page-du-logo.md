# La page du logo : une image lue au bon octet, un texte qui ne fait plus tomber le serveur

17 décembre 2026. Le rouge du logo couché qui revenait dans chaque batterie, et un second défaut trouvé en le regardant.

## Le verdict

| | Verdict | Ce que la correction a supprimé | Fichier |
|---|---|---|---|
| Le logo couché, rouge une batterie sur deux | **Cause trouvée, corrigée à la racine** : la bibliothèque du PDF lisait la petite photo au mauvais octet | les neuf choix du lecteur (PNG ou JPEG) écrits à la main dans sept fichiers | `src/server/pdf/image-du-pdf.ts` |
| Un petit logo JPEG sur un devis | **Corrigé, par la même porte** : relu du stockage, il pouvait manquer au hasard | | les quatorze appels passent par elle |
| L'allure et « Placer sur la page », avec un texte posé | **Corrigé à la racine** : le serveur ne rendait pas l'écran, ton téléphone le refaisait seul | deux copies du « le navigateur a-t-il la main », et la paire qui composait le texte, recopiée dans deux écrans | `src/app/reglages/documents/texte-encadre.tsx`, `src/lib/use-sur-le-client.ts` |
| Les refus d'une image du logo | **Rendus bavards** : chacun dit sa cause dans le journal | | `src/app/reglages/documents/actions.ts` |
| La batterie | **Verte, sans un rouge** : 726 sur 726 suites base, 253 sur 253 navigateur, connexion derrière un proxy | | voir « La batterie » |

## Ce qui se passait

**Le logo.** Trois batteries de suite, la photo couchée du fond n'arrivait pas en base, et elle passait seule. Le journal ne disait rien : les refus de l'image étaient muets. Rendus bavards, le premier rouge a donné la cause : « illisible par le lecteur du PDF ». Or la même photo, hors de l'appli, se lit très bien.

La bibliothèque qui fabrique les PDF lit un JPEG depuis le début du bloc de mémoire où il est rangé, sans regarder où il commence. Le serveur range les petites images (moins de 4 Ko) dans un bloc commun, à la suite d'autres choses : l'image y commence n'importe où, et la bibliothèque lit ce qui la précède. D'où le hasard : tout dépend de ce que le serveur a rangé avant elle.

Ce que tu aurais vu : un petit logo JPEG refusé « Cette image ne s'ouvre pas », une fois sur plusieurs. Et, plus grave, ce même logo relu pour un devis, posé ou non selon la mémoire du serveur à ce moment.

**Le texte.** En lisant le journal du serveur pendant la suite du logo : une erreur à chaque ouverture de L'allure et de « Placer sur la page » dès qu'un texte y est posé. La largeur de chaque lettre se mesure dans le navigateur, et le serveur essayait de la mesurer lui aussi. Il renvoyait une page sans l'écran, et ton téléphone le reconstruisait seul : plus lent, et une erreur au journal à chaque fois.

## La correction

| | |
|---|---|
| une seule porte vers le PDF | `embarquerImage` choisit le lecteur du format, et donne au lecteur JPEG une copie qui commence au premier octet. Le logo des devis et des attestations, les pièces importées, la fiche de sécurité, le dossier comptable, le plan d'arrosage, les signatures : quatorze appels, tous par elle |
| le texte composé dans le navigateur | `useTexteALEcran` compose le texte une fois le navigateur aux commandes ; au serveur, l'écran se rend sans lui, et il apparaît au premier rendu du téléphone |
| un seul « le navigateur a la main » | `useSurLeClient`, que l'adresse des liens employait déjà deux fois, recopié |
| les refus bavards | chaque refus d'une image du logo écrit sa cause au journal ; la suite du logo dit, quand elle rougit, ce que l'écran a répondu |

## Ce qui a été fait autrement, et pourquoi

| | |
|---|---|
| **la copie est un pansement assumé** | le défaut est dans la bibliothèque (pdf-lib 1.17.1), pas chez nous. La corriger dans ses fichiers serait effacé au prochain `npm install`, et le dépôt n'a pas de mécanisme pour la rapiécer. La copie vit donc à la seule porte, avec la formule « pansement assumé » et une ligne dans `TODO.md` : elle part quand la bibliothèque lira un JPEG à sa place |
| **corriger les producteurs d'images, écarté** | chaque nouveau chemin qui range une image (stockage, nettoyage, téléchargement) aurait pu retomber dedans |
| **toutes les portes, pas seulement le logo** | le même défaut était dans chacune ; ne corriger que le logo aurait laissé six autres portes au hasard |

## Les tests

| Test | Ce qu'il tient | Vu rouge d'abord |
|---|---|---|
| `test-image-du-pdf.ts` (neuf) | une image au milieu d'un bloc de mémoire entre dans le PDF, par le logo et par une pièce importée ; aucune autre porte dans `src/` | oui, 3 cas sur 4 sur l'ancien code (le PNG, témoin, passait) |
| `test-placer-mon-logo-e2e.ts`, un cas neuf | la page que le serveur rend, texte posé, porte bien L'allure et « Placer sur la page » | oui, « le serveur rend 200, sans l'écran » |
| `test-placer-mon-logo-e2e.ts`, la photo couchée | rejouée seule sur l'ancien code : rouge, « illisible par le lecteur du PDF » ; sur la correction : verte seule, puis verte dans la batterie | |

Avant la batterie, les 39 suites base qui fabriquent un PDF ou touchent ces fichiers : 39 sur 39 vertes.

## La batterie

Jouée le 17 décembre 2026 sur `main` d'alors (`529bf25d8`, le lot du devis compris) plus ce lot. Niveau 3 : la porte des images atteint 112 points d'entrée.

| Étape | Résultat |
|---|---|
| Types, lint, construction, mémoire du dépôt | verts |
| Suites base de données | 726 sur 726 (la neuve, `test-image-du-pdf`, comprise) |
| Suites navigateur | 253 sur 253, le logo couché compris |
| Connexion derrière un proxy | verte |

Le journal du serveur de la batterie : plus aucun « document is not defined », et aucune image du logo refusée.

## Ce qui reste ouvert

| | Qui |
|---|---|
| la copie dans `embarquerImage`, à retirer quand pdf-lib lira un JPEG à sa place | une session, le jour où la bibliothèque change de version |
