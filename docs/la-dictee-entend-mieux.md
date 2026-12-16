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

**Une série de 66 phrases du métier, environ 180 mots** : arbres, haies,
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
| **Ajouter des essences au vocabulaire général** tout de suite | il occupe déjà 195 des 223 places : un mot qui entre en pousse un autre dehors. À décider avec la série de 66 phrases |

## Les chiffres

Contrôles joués ici, tous verts, et ceux du lot rouges d'abord :

| | |
|---|---|
| l'ordre des mots et ta grille | `test-vocabulaire-dictee` 6 sur 6 (3 rouges avant) |
| le nom du fichier envoyé | `test-transcription-openai-format` 10 sur 10 (7 rouges avant) |
| le micro du devis | `test-retouches-indice` (rouge avant) |
| le juge des mots | `test-mots-entendus` 7 sur 7 |
| les voisins | dictée du devis, prix dictés, haie par essence, compteur de l'IA, appels aux fournisseurs : verts |
| la batterie entière | **pas jouée** : le lot touche le devis (niveau 3), elle attend ton « oui » |

## Ce qui reste ouvert

| | Qui |
|---|---|
| **Recharger le compte OpenAI** : platform.openai.com, Settings, Billing. Si l'appli emploie la même clé, ta dictée est en panne aussi | toi |
| jouer la série de 66 phrases, corriger les mots mal entendus | Claude, après le crédit |
| comparer le modèle actuel (whisper-1) aux deux plus récents d'OpenAI sur la même série | Claude, après le crédit |
| une dictée de photinia et de bouleau **avec ta vraie voix** | toi |
