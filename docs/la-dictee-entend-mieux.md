# La dictée entend tes mots

*16 décembre 2026. Ta demande : « teste d'autres mots et corrige les mots qu'il
comprend mal ; essaye d'en tester un maximum ». Le point de départ : à l'essai
de la voix, « photinia » sortait « Fautigna » et « bouleau » sortait
« boulot ».*

## Ce qui ne marchait pas

| Ce qui se passait | Pourquoi |
|---|---|
| **tes mots n'étaient pas entendus** dès que ton catalogue grandissait | avant d'écouter, Cause souffle au modèle une liste de mots à attendre. Le modèle n'en garde que **la fin** (223 morceaux de mots) et jette le début. Tes mots étaient écrits **au début** |
| « photinia », « bouleau » mal entendus | les essences de ta grille de prix n'étaient pas dans cette liste |
| le **micro du devis** entendait moins bien que celui du chantier | il écoutait sans tes mots, avec le seul vocabulaire général |
| une dictée depuis **Firefox**, ou un **mp3 / wav** importé, échouait | le fichier partait sous le nom « note.audio », et OpenAI le refusait |

## Ce qui est corrigé

1. **Tes mots s'écrivent à la fin de la liste**, là où le modèle écoute. Ce qui
   tombe quand la liste est trop longue, c'est le vocabulaire général, que le
   modèle connaît déjà. Mesuré avec le découpage réel du modèle : sur douze de
   tes mots, **aucun** n'était gardé avant, **les douze** le sont maintenant.
   (`src/lib/vocabulaire-dictee.ts`)
2. **Les essences de ta grille entrent dans la liste** : une case « Photinia »
   souffle « Photinia ». Un « Fautigna » aurait créé une case de haie en trop.
   (`src/server/ai/indice-dictee.ts`)
3. **Le micro du devis reçoit tes mots**, comme la dictée du chantier.
   (`src/server/ai/services/retouches-devis-service.ts`)
4. **Le fichier part sous le nom de son vrai format** (webm, m4a, ogg, mp3, wav,
   flac), lu dans le son lui-même, jamais dans ce que le téléphone annonce. Un
   fichier qui n'est pas du son ne part pas, et ne te coûte rien.
   (`src/server/ai/providers/transcription/openai.ts`)

## Ce qui est prêt, et pas encore joué

**Une série de 65 phrases du métier, 189 mots** : arbres, haies,
arbustes, sol, gazon, allées, clôtures, eau, arrosage, évacuation, matériel,
nombres, TVA. Une voix de synthèse les dit, l'appli les transcrit, et un juge
dit pour chaque mot : entendu, entendu sans l'accent, ou mal entendu.
(`scripts/verifier-vocabulaire-dictee.mts`, `scripts/_phrases-du-metier.ts`)

**Elle n'a pas pu tourner** : le compte OpenAI répond « plus de crédit »
depuis cet après-midi. Les douze premières dictées étaient passées avant.

## Ce qui a été écarté

| | Pourquoi |
|---|---|
| **Compter les morceaux de mots pour couper au plus juste** | un compteur prudent se trompe d'environ 1,7 fois, et aurait jeté tes mots pour rien. Remettre l'ordre suffit : ce qui reste est toujours la fin |
| **Ajouter des essences au vocabulaire général** tout de suite | il occupe déjà 195 des 223 places : un mot qui entre en pousse un autre dehors. À décider avec la série de 65 phrases |

## Ta question du 21 décembre : doublon, rustine, casse ailleurs

Relu ligne à ligne, et reporté sur `main` à jour (220 changements arrivés
entre-temps). Ce que la relecture a trouvé **dans mon propre travail**, et
corrigé :

| Trouvé | Corrigé |
|---|---|
| **un doublon** : j'avais écrit une fonction qui lit l'essence d'une case (« Photinia » dans « ml\|Photinia »), alors qu'elle existait déjà dans le même fichier | la mienne est retirée, l'ancienne sert (`essenceDeCase`) |
| **du code mort créé par le lot** : le type de fichier annoncé par le téléphone ne servait plus à aucun fournisseur de transcription, mais il était encore passé partout | retiré de toute la chaîne, avec trois `eslint-disable` (des rustines d'avant) qui n'existaient que pour lui |
| un refus d'un fichier qui n'est pas du son aurait été **compté à l'artisan** depuis un changement arrivé sur `main` | nommé comme un appel non traité : il ne se compte pas (test rouge d'abord) |
| un renvoi vers « plus bas » qui n'existait pas, dans un commentaire | corrigé |
| **une suite de ce lot ne marchait que sur ma machine** : elle attendait qu'on lui pose le fournisseur à éprouver, ce que la batterie ne fait pas. Elle y aurait été rouge | elle le pose elle-même, et rougit toujours si le micro du devis oublie tes mots |
| ma ligne « recharger le crédit » répétait deux lignes déjà dans la liste des tâches | elle y renvoie |

**Puis ton « corrige d'abord »** : le dernier doublon, huit lignes de
chargement des clés, était recopié dans **cinq** outils de mesure, pas quatre.
Les réunir a montré pire qu'un doublon :

| Trouvé | Corrigé |
|---|---|
| **aucun des cinq outils ne lisait tes clés de `.env.local`** : le chargement arrivait après que les réglages avaient été lus et gardés. `npm run verifier:ia` sur ton espace pouvait te répondre « aucun prestataire » alors que tes clés marchent | une seule fonction, chargée la première ; essayé avec un faux fichier : les cinq lisent les clés |
| quatre copies cachaient toute panne du chargement | plus aucune : un fichier absent se tait déjà tout seul, une vraie panne se dit |
| j'avais écrit « 66 phrases, environ 180 mots » | c'est **65 phrases et 189 mots** |

Une suite refuse désormais une sixième copie, et un chargement placé trop bas.
La batterie, elle, reste sans clé : elle force le mode sans IA, et le
chargement ne remplace jamais ce qui est déjà posé.

## Les chiffres

Contrôles joués ici, et ceux du lot rouges d'abord :

| | |
|---|---|
| l'ordre des mots et ta grille | `test-vocabulaire-dictee` 6 sur 6 (3 rouges avant) |
| le nom du fichier envoyé | `test-transcription-openai-format` 9 sur 9 (6 rouges avant) |
| le micro du devis | `test-retouches-indice` (rouge avant) |
| le juge des mots | `test-mots-entendus` 7 sur 7 |
| types et style, sur tout le dépôt | verts |
| **ailleurs** : toutes les suites qui touchent la dictée, la transcription, l'indice, le compteur de l'IA ou un fichier changé | **132 suites, toutes vertes** ; au premier passage, 131, et la rouge était la mienne (ci-dessus) |
| les clés des outils de mesure | `test-cles-de-l-espace` 5 sur 5, rouge si l'on remet une copie ou si l'on déplace l'import ; les cinq outils essayés avec un faux `.env.local` |
| la batterie entière | **pas jouée** : le lot touche le devis (niveau 3), elle attend ton « oui ». Les écrans (suites navigateur) ne sont pas regardés sans elle |

## Ce qui reste ouvert

| | Qui |
|---|---|
| **Recharger le compte OpenAI** : platform.openai.com, Settings, Billing. Si l'appli emploie la même clé, ta dictée est en panne aussi | toi |
| jouer la série de 65 phrases, corriger les mots mal entendus | Claude, après le crédit |
| comparer le modèle actuel (whisper-1) aux deux plus récents d'OpenAI sur la même série | Claude, après le crédit |
| une dictée de photinia et de bouleau **avec ta vraie voix** | toi |
