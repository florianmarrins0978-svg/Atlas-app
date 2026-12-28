# La sauvegarde sans aucun audio de dictée

26 décembre 2026.

## Le verdict

| | Verdict | Ce que la correction a supprimé | Fichier |
|---|---|---|---|
| « Télécharger mes données » (tous les clients d'un coup) | **Corrigé** : aucun audio de dictée ne part, transcrite ou non ; ses mots restent dans `donnees.json` (table `notes_vocales`) | l'ajout de chaque audio à l'archive ; le rangement « Notes vocales » de l'archive (`"note-vocale"` dans `rangement-sauvegarde.ts`), devenu sans emploi ; le paragraphe « un enregistrement audio absent est NORMAL » de `fichiers-absents.txt` et son commentaire | `src/server/repositories/export-entreprise.ts`, `src/lib/rangement-sauvegarde.ts`, `src/app/api/mes-donnees/route.ts` |
| Le dossier d'un client | **Rien à changer** : il n'a jamais emporté d'audio, seulement les PDF des devis, factures, fiches et avoirs (`piecesOuvertes`) | rien : aucun audio n'y entrait | `src/app/api/clients/[id]/dossier/route.ts` |
| L'archive de démonstration | 475 831 octets avant, 90 823 après (la suite navigateur les écrit) | | `scripts/test-mes-donnees-e2e.ts` |
| La première version | elle gardait l'audio d'une dictée non transcrite, sa seule trace ; ta réponse : « sans exception ». Retirée | l'exception et son import de `etatTranscription` | `src/server/repositories/export-entreprise.ts` |

## La demande

*« Lorsque lon télécharge toute les données ça sert a rien de prendre les notes vocal, ne les télécharge plus lorsque lon télécharge un client ou tout les clients d'un coup »*

Puis, devant l'exception des dictées non transcrites : *« Toute les audio sans exception »*

## Les inventaires

| Liste | Commande | Nombre |
|---|---|---|
| fichiers du lot | `git diff --name-only origin/main` | 11, ce document et sa page compris |
| archives .zip que l'appli fabrique | `git grep -l "fluxDeLArchive" -- src` | 3 routes (mes données, dossier d'un client, .zip du comptable) et leur bibliothèque |
| appelants de l'export complet | `git grep -n "exporterEntreprise(" -- src` | 1 : `src/app/api/mes-donnees/route.ts:104` |
| ce qui emploie le rangement | `git grep -l "rangement-sauvegarde" -- src scripts` | 5 : `export-entreprise.ts`, `dossier-du-client.ts`, `zip-du-dossier.ts`, `test-rangement-sauvegarde.ts`, `test-facture-d-acompte-db.ts` |
| suites qui emploient l'export | `git grep -l "exporterEntreprise\|mes-donnees" -- scripts` | 17 ; 3 nomment une note vocale : `test-export-entreprise.ts`, deux suites navigateur (une adresse de page) et `prechauffer.mjs` (un commentaire) |
| écrans atteints | `npm run niveau` | 37 écrans par le rangement ; aucun ne change : le lot ne touche ni texte ni composant d'écran |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui l'emploie | Ce qui y a été joué |
|---|---|---|---|
| aucun audio de dictée dans l'archive | `git grep -l "fluxDeLArchive" -- src` : le dossier d'un client et le .zip du comptable ne prennent aucun audio | `git grep -n "exporterEntreprise(" -- src` : la seule route `mes-donnees` | `test-export-entreprise.ts` : 13 sur 13, rouge d'abord sur l'ancien code ; `test-mes-donnees-e2e.ts` : vert, et rouge d'abord sur l'ancien code (« Note vocale 2026-12-26.wav ») |
| `"note-vocale"` retiré du rangement | `git grep -n "\"note-vocale\"" -- src/lib/rangement-sauvegarde.ts src/server/repositories/export-entreprise.ts` : plus rien | `git grep -l "rangement-sauvegarde" -- src scripts` : 5 | `test-rangement-sauvegarde.ts` vert ; `test-facture-d-acompte-db.ts` : 0 échec ; `test-tout-telecharger-client-e2e.ts` : vert ; `npx tsc --noEmit` sans erreur |
| le LISEZ-MOI et `fichiers-absents.txt` | `git grep -n -i "enregistrements et vos PDF\|fichiers-absents" -- "*.md"` : `ARCHITECTURE.md` et `PROJECT_STATE.md` corrigés | `git grep -n "LISEZ_MOI\|fichiers-absents" -- src` : la seule route `mes-donnees` ; aucun écran ne les montre | `test-mes-donnees-e2e.ts` : vert ; `garde-tirets.mjs` vert |

Et partout : `test-couches.ts`, `test-pas-de-pansement.ts`, `test-pas-de-doublon.ts`, `test-pas-de-code-mort.ts` verts.

## La revue indépendante

Jouée deux fois (`revue-des-oublis`), une par poussée. Chaque trouvaille a été relue dans le code.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| sa demande, phrase par phrase (`sed -n 808,817p src/server/repositories/export-entreprise.ts`) | l'exception des dictées sans mots n'était pas dans sa demande | soumise, puis retirée sur sa réponse « sans exception » : `export-entreprise.ts:814` n'ajoute plus aucune note |
| la mémoire du dépôt (`sed -n 877,882p ARCHITECTURE.md`, `sed -n 4257p PROJECT_STATE.md`) | les deux disaient encore l'ancien contenu | vrai, lu à `ARCHITECTURE.md:877` et `PROJECT_STATE.md:4257` : réécrits |
| la mémoire du dépôt (`git diff --stat`) | ni `CHANGELOG.md` ni ce document | vrai, `git diff --stat` ne montrait aucun document : l'entrée du 26 décembre et ce document écrits |
| ce document, à la seconde poussée (`sed -n 1,16p docs/lot-sauvegarde-sans-audio.md`) | sa seconde phrase absente, l'exception encore décrite, deux nombres faux | vrai, lu par `git show HEAD:docs/lot-sauvegarde-sans-audio.md` : réécrit, commandes rejouées |
| le rangement (`git grep -n "rangement-sauvegarde\|OrigineFichier" -- src scripts`) | ses appelants pas déclarés joués | vrai : `test-facture-d-acompte-db.ts`, `test-tout-telecharger-client-e2e.ts` et `tsc` joués, verts |
| la suite navigateur (`git grep -n -i "audio\|vocal" -- scripts/test-mes-donnees-e2e.ts`) | elle ne vérifiait pas l'absence d'audio dans la vraie archive | vrai, `git grep -n -i "audio" -- scripts/test-mes-donnees-e2e.ts` ne rendait rien : elle exige des notes en base et aucun audio dans l'archive, rouge d'abord |
| le ménage du test (`sed -n 237,274p scripts/test-export-entreprise.ts`) | un identifiant vide aurait levé et retenu la connexion | vrai, lu dans `scripts/test-export-entreprise.ts` (`let chantierId = ""` puis `DELETE … WHERE id = $1`) : le ménage ne tourne que sur un chantier créé, et la connexion se rend dans tous les cas |
| l'écran (`sed -n 95,100p src/app/reglages/donnees/page.tsx`) | « Tout ce que Cause garde pour vous » | écarté, lu à `src/app/reglages/donnees/page.tsx:99` et `docs/RGPD.md:272` : l'audio est un brouillon que Cause efface après transcription ; changer cet écran sort du lot (`CLAUDE.md` §0.5) |
| les anciennes entrées (`git grep -n -i "enregistrements" -- HANDOVER.md TODO.md`) | « ses photos, ses enregistrements et ses PDF » | écarté, lu à `HANDOVER.md:11118` et `TODO.md:21638` : entrées datées d'août 2026, de l'histoire, comme `CHANGELOG.md` |
| ce qu'elle n'a pas pu vérifier | les suites (sa consigne les lui interdit) ; le chiffre de l'archive | joué : `test-export-entreprise.ts` 13 sur 13, `test-mes-donnees-e2e.ts` vert, qui écrit 90 823 octets |

## La mesure

- trouvé par la revue : 9
- trouvé par le patron après livraison : 0

## La batterie

Niveau 3 (une route d'API). La batterie commune avec le lot de la session 3 (`docs/lot-sauvegarde-sans-audio.md`), à sa demande (« fusionne avec la 3 et joue une seule batterie pour vous deux »), jouée sur `a1fc02c16` (les deux lots et `main` du 26 décembre) : Types, Lint, Atelier, Construction, Fournisseurs d'IA, Données de démonstration et Connexion derrière un proxy verts ; suites base 781 sur 781 ; suites navigateur 273 sur 273. Une étape rouge, « Mémoire du dépôt » : `TODO.md` renvoyait à `docs/lot-etiquette-du-fournisseur.md`, absent ; la ligne venait de `4c162a398` (la planche d'une autre session, sur `main`), aucun des deux lots ne la touche (`git log -S lot-etiquette-du-fournisseur -- TODO.md`), et `main` l'a corrigée depuis (`ce1ae243f`). Après refusion de `main` (des planches et des documents) : `npx tsx scripts/verifier-ce-qui-a-bouge.ts` au vert, `npm run verifier:memoire` vert (8 fichiers). Jouée et poussée sur `main` par la session 1 (`docs/lot-tva-collectee-par-facture.md`).
