# Voir le dossier du comptable avant d'avoir tout justifié : verdict du lot

4 décembre 2026. Sa demande : *« j'étais censé pouvoir voir le document que le comptable allait recevoir avant de lui envoyer »*. Planche validée le même soir : `appli/soignee/voir-le-dossier-avant-de-tout-justifier.html`.

## En bref

| | |
|---|---|
| **État** | codé sur la branche `claude/modest-albattani-fw7sim`, **pas sur `main`** |
| **Niveau** | 3 (le dossier comptable touche à l'argent) : la batterie complète est obligatoire avant `main` |
| **Batterie** | **non jouée**, sur sa consigne. Elle attend son « oui » |
| **Joué ici** | `test-dossiers-comptables-db.ts` : rouge avec l'ancien code (2 échecs), puis 18 sur 18 ; `test-dossier-comptable-pdf.ts` : 25 sur 25 ; types, lint et les contrôles de forme |
| **Regardé** | les deux écrans, sur le vrai serveur reconstruit : identiques à la planche |

## Ce qui était faux dans ce que je t'ai dit

L'aperçu existait depuis le 1er décembre, mais il ne s'ouvrait qu'une fois **toutes** les lignes justifiées : son bouton n'apparaissait qu'en touchant « Arrêter mon dossier ici », lui-même grisé tant qu'une ligne attendait. Ce n'était pas une panne de ton espace : le geste était caché derrière la justification.

## Point par point

| Point de la planche | Verdict | Fichier |
|---|---|---|
| « Voir le dossier » sous « Arrêter mon dossier ici » grisé | fait | `src/app/termines/comptable/ArretDuDossier.tsx` |
| L'aperçu s'ouvre même si des lignes attendent | fait : la composition les écarte et les compte (`enAttente`) | `src/server/dossier-comptable.ts` |
| En tête de l'aperçu : « 4 lignes à justifier : elles n'y sont pas encore. » | fait | `src/app/termines/comptable/apercu/ApercuDuDossier.tsx` |
| Le PDF titre « Dossier en cours », sa bande rouge dit combien attendent | fait, **et plus que la planche** : aussi les pages de suite, le pied de chaque page et le titre du document | `src/server/pdf/dossier-comptable-pdf.ts` |
| « Arrêter et ranger » grisé, qui le dit | fait : « Possible une fois les 4 lignes justifiées. », sans appeler le serveur | `ApercuDuDossier.tsx` |
| L'arrêt refuse toujours un dossier incomplet | **tenu au serveur**, pas seulement à l'écran | `arreterLeDossier` |

## Ce que le contrôle a trouvé que la planche ne montrait pas

Le **pied de chaque page** du PDF disait encore « Dossier justifié ». La planche ne montrait que la première page ; le contrôle du PDF a rougi sur la quatrième. Corrigé.

## Ce qu'il faut savoir

- **Les numéros de pièces** (A 1, A 2…) se donnent aux lignes présentes. Sur un aperçu incomplet, ils peuvent changer une fois les lignes manquantes justifiées. L'aperçu le dit en tête ; le dossier rangé, lui, ne change plus.
- **Un dossier rangé reste « Dossier justifié »** : rien ne change pour ce que reçoit le comptable.

## Ce qui reste

| | Qui |
|---|---|
| La batterie complète (environ 50 minutes), puis `main` | toi, ton « oui » |
| La suite navigateur `test-dossiers-comptables-e2e.ts` porte un cas neuf, jamais joué : elle se jouera dans la batterie | la batterie |
