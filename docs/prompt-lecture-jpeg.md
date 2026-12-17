# Prompt : corriger à la racine la lecture du JPEG dans les PDF

Ce texte vient de la session Claude qui a trouvé le défaut, le 17 décembre 2026 (`docs/lot-page-du-logo.md`). Vérifie chaque affirmation dans le code et sur npm avant d'agir (CLAUDE.md §2 bis) ; ce qui est faux, corrige-le et dis-le.

## Ma demande

Retirer le pansement assumé de `embarquerImage` en corrigeant le défaut là où il est : dans la bibliothèque des PDF. Pas de doublon, que des corrections à la racine, pas de rustine. Après chaque correction, des vérifications pour voir si ça n'a rien cassé ailleurs.

Batterie : tu as mon oui pour la lancer une fois tes vérifications vertes, et pour pousser sur `main` si elle est verte (ma règle du 21 octobre).

## Où on en est

- **Le défaut** (`ARCHITECTURE.md` §721) : pdf-lib 1.17.1 lit un JPEG depuis le début de son bloc de mémoire (`new DataView(imageData.buffer)`, `node_modules/pdf-lib/cjs/core/embedders/JpegEmbedder.js` ligne 40), sans regarder où l'image commence. Une petite image (moins de 4 Ko), rangée par Node dans sa réserve commune, y commence n'importe où : refusée ou absente d'un PDF, au hasard.
- **Ce qui le contourne aujourd'hui** : une seule porte, `embarquerImage` (`src/server/pdf/image-du-pdf.ts`), qui donne au lecteur JPEG une copie (`new Uint8Array(octets)`), marquée « pansement assumé ». Tous les appels qui posent une image dans un PDF passent par elle.
- **Le test qui le tient** : `scripts/test-image-du-pdf.ts` pose l'image au milieu d'un bloc et refuse toute autre porte dans `src/`. Il reste, quoi que tu fasses.
- **L'entrée à fermer** : `TODO.md`, « LA PAGE DU LOGO », ligne « pansement assumé ».

## Ce qui a été vérifié le 17 décembre (à revérifier)

| | |
|---|---|
| pdf-lib | 1.17.1 est la dernière version publiée (`npm view pdf-lib`, modifiée en mai 2022). Aucune version ne corrigera le défaut |
| `@cantoo/pdf-lib` | reprise maintenue de pdf-lib, licence MIT, 2.11.1, modifiée en septembre 2026. Son `JpegEmbedder` lit `new DataView(imageData.buffer, imageData.byteOffset, imageData.byteLength)` : le défaut y est corrigé |
| ses dépendances | `fflate`, `culori`, `node-html-better-parser`, `tslib` (pdf-lib prenait `pako`) |
| chez nous | 45 fichiers de `src/` et `scripts/` importent `pdf-lib` ou `@pdf-lib/fontkit`, dont 19 dans `src/` (`seed.ts` compris) ; 24 adresses rendent un PDF ; aucun écran n'emploie pdf-lib dans le navigateur |
| `@pdf-lib/fontkit` | la reprise dit rester compatible avec lui (son README) |
| ce qui ne bouge pas | les factures émises et les avoirs sont servis depuis le fichier rangé au premier envoi (`pdf_storage_key`) : ils ne changeront pas. Les empreintes du contrat et de l'envoi du devis portent sur leur contenu, pas sur les octets du PDF |

## La racine, dans cet ordre

1. **La reprise maintenue, par un alias** : `"pdf-lib": "npm:@cantoo/pdf-lib@<version>"` dans `package.json`. Les 45 imports ne changent pas. C'est la correction à la racine si rien ne casse.
2. **Si la reprise casse quelque chose qui ne se corrige pas à sa racine** : un correctif de la ligne fautive de pdf-lib 1.17.1 (`patch-package`). Il coûte une dépendance et une étape d'installation de plus, sur mon espace aussi : dis-le avant de le choisir.
3. **Si ni l'un ni l'autre ne tient** : la copie reste, et tu me dis pourquoi, chiffres à l'appui.

## Ce qui peut abîmer l'application : les trois points les plus risqués

1. **La protection des PDF** (`src/server/pdf/proteger-pdf.ts`) chiffre elle-même le document avec les pièces internes de pdf-lib. La reprise sait chiffrer et déchiffrer : elle pourrait chiffrer une seconde fois, ou casser le fichier à l'enregistrement. Un PDF protégé doit toujours s'ouvrir sans mot de passe, refuser la modification, et rester identique d'un enregistrement à l'autre.
2. **Les six portes qui ouvrent un PDF existant** : `facture-x-pdf.ts`, `proteger-pdf.ts`, `attestation-deposee.ts`, `document-commun.ts` (l'attestation jointe au devis), `dossier-comptable-pdf.ts` (deux fois). La reprise déchiffre ce que pdf-lib refusait : un PDF à mot de passe déposé par l'artisan, ou une facture protégée glissée dans le dossier comptable, peuvent changer de sort. Chaque refus doit rester juste, et chacune de ces portes a son cas.
3. **La facture électronique** (`facture-x-pdf.ts`) : métadonnées PDF/A-3, fichier joint, catalogue. Une différence ici rend la facture non conforme sans que rien ne se voie à l'écran.

Et le texte : si la reprise mesure une lettre autrement, une ligne peut passer à la ligne et pousser une page. C'est ce que la comparaison en images attrape.

## Comment faire

1. Un lot isolé, parti de `origin/main` propre (CLAUDE.md §6), dans son propre dossier.
2. **Lis le journal des changements de `@cantoo/pdf-lib` depuis 1.17.1**, et dresse la liste de chaque fonction de pdf-lib que nos 45 fichiers emploient et qui a changé. Regarde en particulier : `@pdf-lib/fontkit` et `registerFontkit`, `embedFont` avec `subset`, `embedPdf`, `PDFDocument.load`, les signatures, la protection des PDF (`src/server/pdf/proteger-pdf.ts`), la facture électronique (`test-facture-x`).
3. **Rouge d'abord** : retire la copie de `embarquerImage`. `test-image-du-pdf` doit rougir sur pdf-lib 1.17.1. S'il reste vert, il ne prouve rien : arrête et dis-le.
4. **Change la dépendance**, sans remettre la copie : `test-image-du-pdf` doit passer au vert. Retire alors le commentaire « pansement assumé », la ligne de `TODO.md`, et mets à jour §721 (ce que la correction a supprimé : la copie).
5. **Cherche les autres lectures au mauvais octet**, dans la nouvelle bibliothèque et dans `@pdf-lib/fontkit` : toute lecture de `.buffer` sans `byteOffset`. Pour chaque porte où nous donnons des octets (`PDFDocument.load`, `embedPdf`, `embedFont`), un cas qui les pose au milieu d'un bloc. Le même helper que `test-image-du-pdf` (`auMilieuDUnBloc`), jamais une seconde copie.
6. **Les vérifications, après chaque correction :**
   - les suites base de chaque fichier PDF touché (`grep -rlE "pdf-lib|document-commun|image-du-pdf" scripts/*.ts`), **sous le rôle `atlas_app`**. Sous le rôle `postgres`, les contrôles d'isolation rougissent à tort (payé le 17 décembre) ;
   - les suites navigateur des écrans qui sortent un PDF ;
   - **regarder TOUS les PDF** avant et après. La liste se tire du code, pas de ce prompt : `find src/app -path "*pdf*" -name route.ts` (24 adresses le 17 décembre) et `grep -rl "from \"pdf-lib\"" src`. Ce jour-là : devis (le sien et la page publique), facture (et sa page publique, et l'exemple des réglages), avoir (les deux adresses), facture électronique, contrat d'entretien (les deux adresses), feuille et fiche de chantier, fiche de sécurité, plan d'arrosage, mise en demeure, attestation fiscale, attestation comptable (aperçu, attestations, page du comptable), attestation de caisse, attestation déposée, dossier comptable, jours travaillés, ticket de TVA, pièces importées, devis fournisseur, document de véhicule, attestation des données (`reglages/donnees`). Peins chaque page en image, avant et après, et compare. Un PDF qui change d'aspect, même juste, se dit ;
   - `npm ci` depuis zéro dans le dossier du lot : mon espace le joue à chaque allumage (`.devcontainer/demarrer.sh`).
7. `npm run niveau` : `package.json` est un plancher, donc niveau 3 et la batterie complète. Lance-la en tâche suivie, sortie vers un fichier (CLAUDE.md §5).
8. **Mon espace** joue `npm ci` à chaque allumage (`.devcontainer/demarrer.sh`, vu le 17 décembre) : revérifie-le, et dis-moi s'il faut faire quoi que ce soit de plus avant de pousser.
9. Le document de retour, `docs/lot-lecture-jpeg.md`, sa page, et envoie-le moi (CLAUDE.md §2 bis) : un verdict par point, ce que la correction a supprimé, les chiffres exacts de la batterie.

## Ce que j'ai appris en le trouvant

- Le défaut ne se rejoue pas au hasard : il dépend de ce que le serveur a rangé avant l'image. Pose l'image au milieu d'un bloc, de façon sûre (`test-image-du-pdf`).
- Une suite navigateur reconstruit l'application : ne lance rien d'autre pendant qu'elle tourne.
- Un refus muet se rend bavard d'abord : c'est le journal qui a donné la cause, pas une hypothèse.
