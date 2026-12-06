# Le verrou de la batterie ne se rouvre plus en pleine mesure

6 décembre 2026. Sa demande : « Corrige le défaut ».

## Le défaut

Pendant une batterie, le dossier se ferme : aucune autre session ne peut y
écrire. Ce verrou cédait au bout de **quarante-cinq minutes sans signe de
vie**, même quand la batterie tournait encore. Or elle dure soixante-cinq
minutes, et ses suites navigateur restent plus de quarante-cinq minutes sans
donner signe. Le dossier se rouvrait donc vers la fin de chaque batterie : vu
à la 64ᵉ minute ce jour-là.

## La correction, à la racine

| | |
|---|---|
| ce qui faisait céder le verrou | un plafond de silence de quarante-cinq minutes |
| à quoi servait ce plafond | ne pas croire vivante une batterie morte dont le numéro de processus aurait été repris par un autre programme |
| ce qui le remplace | la **naissance** du processus, gardée dans le verrou : un numéro repris n'a pas la même naissance |
| ce qui est retiré avec lui | le signe de vie posé entre deux étapes (`signer`), devenu inutile |

Fichiers : `scripts/verrou-batterie.mjs`, `scripts/verifier-avant-livraison.ts`,
`scripts/test-verrou-batterie.ts`, `CLAUDE.md` §5.

## Les preuves

| | |
|---|---|
| test rouge avant la correction | oui : le verrou d'une batterie d'une heure était déclaré mort |
| `test-verrou-batterie.ts` après | 29 réussis, 0 échec |
| contrôle de niveau 2 | 654 suites sur 654 |
| rencontre avec `main` (bandeau de l'iPhone arrivé entre-temps) | données de démonstration, la suite de la porte en plein écran et la connexion derrière un proxy, au vert |
| sur `main` | oui, commit `53ee104b3` |

## Ce qui s'est mal passé en route, noir sur blanc

Le premier contrôle a rendu **236 suites rouges**. Aucune ne venait du code :
la base de test de ce conteneur était éteinte, le conteneur ayant redémarré.
Rallumée, les mêmes suites ont été rejouées seules, toutes vertes.

## Ce qui reste ouvert

Rien sur ce lot. Le verrou reste posé sur un seul fichier à la racine : deux
sessions ne peuvent toujours pas mesurer en même temps, même dans deux ateliers
différents (déjà dans `TODO.md`).
