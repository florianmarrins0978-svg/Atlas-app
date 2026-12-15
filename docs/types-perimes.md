# Ton espace ne se rebâtissait plus depuis le 6 décembre

*15 décembre 2026. Trouvé en livrant la recherche de la comptable.*

## Ce qui se passait

Ta fiche du 10 décembre disait deux choses :

| | |
|---|---|
| Code récupéré | `f6d4488`, du 10 décembre |
| Code **servi** | `ccfbdd5`, du **4 décembre** |
| et | « LA CONSTRUCTION A ÉCHOUÉ : le banc reste en mode développement » |

Ton espace récupérait bien les corrections, mais ne savait plus les bâtir. Il
te servait donc la version du 4 décembre, en mode lent.

**La cause** : quand un écran est supprimé ou déplacé, la version rapide déjà
bâtie garde une liste des écrans d'avant. À la construction suivante, Cause
relisait cette vieille liste, cherchait un écran qui n'existe plus, et
s'arrêtait. La construction ratée laissait la vieille liste en place : l'échec
se répétait à chaque allumage, pour toujours. Un écran a été supprimé le
6 décembre.

**Mon niveau de confiance : environ 85 %.** La fin de ton journal est
exactement celle de l'échec reproduit ici ; le journal entier ne se lit que
chez toi.

## Ce qui est fait

| | |
|---|---|
| le correctif | avant chaque construction et chaque contrôle, une liste d'écrans qui nomme un fichier disparu est écartée (`scripts/_types-perimes.ts`) |
| ce qu'il ne touche pas | la liste d'une construction à jour ; rien de ce que Cause sert ; aucune donnée |
| rouge d'abord | le contrôle de types tombait sur du code intact ; il passe avec le correctif |
| la vraie construction | jouée comme ton banc la joue, avec une vieille liste en place : elle passe |
| la garde | `scripts/test-types-perimes.ts`, 6 cas |
| la batterie entière | 710 sur 710 suites base, 244 sur 244 navigateur, la construction, la connexion derrière un proxy : au vert. Un rouge de documentation (deux chemins cités comme des fichiers) corrigé et rejoué seul |

## Ce que tu as à faire

**Rallumer ton espace.** C'est le geste sûr : il ne touche à aucune donnée.
Le premier allumage récupère le correctif et rebâtit ; la construction prend
plusieurs minutes, pendant lesquelles Cause reste en mode lent.

**Comment savoir que ça a marché** : dans Réglages, la version servie doit
porter la date du 15 décembre ou plus tard.

## Ce qui a été écarté

| | pourquoi |
|---|---|
| ne plus vérifier ces listes du tout | la construction ne vérifierait plus que chaque écran est bien formé, sans le dire |
| effacer toutes les vieilles listes | une construction lancée en même temps perdrait la sienne en pleine mesure |

## Ce qui reste ouvert

Rien qui dépende de toi, à part l'allumage. Si la construction échoue encore
ensuite, la fin de ton journal dira pourquoi, et ce ne sera pas (ou pas
seulement) cette panne.
