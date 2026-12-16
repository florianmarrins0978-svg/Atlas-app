# Le fond, sur quelles pages (16 décembre 2026)

**Sa demande :** *« Pour le fond de page il s'affiche sur toute les pages il faut
pouvoir mettre un bouton on off pour sélectionner si on a envie qu'il s'affiche
seulement sur les pages du devis ou notes et condition ect »*.

**Sa réponse à la planche :** *« Très bien la planche ensuite fais une batterie
de teste avec plusieurs type de logo corrige chaque étape »*.

`ARCHITECTURE.md` §706. Aucune migration.

---

## Ce qui est livré

| Point | Verdict | Où |
|---|---|---|
| Trois interrupteurs sous « En fond de page » : le devis et la facture, les conditions générales, le formulaire de rétractation | fait, allumés par défaut | `PlacerClient.tsx` |
| Le PDF pose le fond selon chaque page, pages de suite des conditions comprises | fait | `document-commun.ts`, `devis-pdf.ts` |
| Aucune page ne porte le fond : rien n'est embarqué | fait, le PDF est identique à l'octet à celui d'un compte sans fond | `document-commun.ts` |
| L'aperçu de « L'allure » | suit « Sur le devis et la facture » (il peint une page de devis) | `pieces.tsx` |
| « Placer mon logo » montre toujours le fond | fait : c'est là qu'il le place | `papierPourPlacerLeLogo` |
| Un compte qui n'a rien choisi | le fond reste partout, comme avant | `pagesDuFond` |

## La batterie de logos qu'il a demandée

Quatorze sortes d'images, chacune posée en logo d'en-tête, en fond, et en fond
« autre image », sur un devis avec conditions longues et formulaire, et sur une
facture de soixante-dix lignes. Le PDF est relu page par page.

| Sorte | Résultat |
|---|---|
| PNG en couleurs, transparent, gris, gris transparent, palette, 16 bits, entrelacé | vert |
| JPEG photo, progressif, gris, CMJN | vert |
| très large (2000 × 100), debout (100 × 1500), minuscule (8 × 8) | vert |
| **photo de téléphone prise debout** | **rouge : elle partait couchée sur le devis**, corrigé |

**Le défaut trouvé.** Un téléphone range une photo prise debout couchée, avec
une étiquette qui dit de la tourner. Le navigateur lit l'étiquette, le PDF ne la
lit pas : l'écran la montrait debout, le devis la posait de côté. Le défaut date
du 27 octobre, quand le nettoyage des photos s'est mis à garder cette étiquette.

**La correction, à l'entrée.** L'écran repeint la photo debout avant de
l'envoyer, et le serveur refuse d'en ranger une couchée. Cela vaut pour le logo,
le fond et le logo des services à la personne.

## Ce qui a été fait autrement, et pourquoi

| | |
|---|---|
| « notes et conditions » | lu comme les pages des conditions générales : le bloc « Notes / conditions » est dans la page du devis, un fond posé par page ne peut pas l'isoler |
| la photo couchée corrigée à l'entrée, et non dans chaque PDF | plusieurs PDF posent ces images (le devis, l'attestation fiscale) ; corriger chacun laissait le suivant refaire le défaut |
| l'écran repeint, le serveur refuse | le serveur n'a aucun outil pour redessiner une image ; en ajouter un, c'est un programme de plus à installer sur chaque espace |

## Ce qui a été refusé

| | Ce qu'il aurait coûté |
|---|---|
| un interrupteur par sorte de pièce (devis, facture, avoir) | il a demandé par pages ; trois réglages de plus pour la même question |
| des numéros de page | leur nombre change avec la longueur du devis |
| retirer l'étiquette d'orientation au nettoyage | la photo se serait montrée couchée à l'écran aussi, et les photos de chantier s'en servent |

## Les preuves

| Contrôle | Ce qu'il tient | Vu rouge |
|---|---|---|
| `test-places-du-papier.ts` | la lecture des trois pages, refusée si elle est à moitié | oui |
| `test-fond-sur-quelles-pages-pdf.ts` | les huit combinaisons, les conditions sur deux pages, la facture identique à l'octet, les quatorze images, la photo couchée | oui, 29 rouges sans le genre de la page |
| `test-exif-diagnostic.ts` | les huit orientations, avant et après nettoyage | oui |
| `test-placer-mon-logo-e2e.ts` | les trois interrupteurs jusqu'à la base, et une vraie photo couchée choisie sur l'écran | oui, « la photo est rangée couchée » sans la correction |

**Batterie complète, le 16 décembre (niveau 3 : le devis et la facture) :**

| Étape | Résultat |
|---|---|
| Types, lint | vert |
| Suites base | 717 sur 717 |
| Suites navigateur | 245 sur 246 |
| Connexion derrière un proxy | vert |
| Mémoire du dépôt | rouge : elle citait ce document, pas encore écrit. Rejouée seule une fois écrit |

**Le seul rouge navigateur**, `test-le-client-s-est-trompe-e2e` (le jour proposé
au client ne s'affiche pas), rougissait déjà sur `main` le 15 décembre, sans ce
lot (`TODO.md`). Rejoué sur la base de `main` de ce lot (`59d5bd88`, `verifier-rouge-prealable.ts`) : rouge de même. Il ne vient pas de ce lot.

## Ce qui reste ouvert

| | Qui tranche |
|---|---|
| **Les logos déjà rangés couchés** (choisis entre le 27 octobre et le 16 décembre) partent encore de côté. Pour un artisan, rechoisir sa photo avec « Changer » suffit. Les redresser tous demande de réécrire des fichiers rangés chez chaque artisan | lui |
| **Les autres photos posées dans un PDF** ignorent aussi l'étiquette : la photo de l'attestation d'assurance, les photos du dossier du comptable, les images des fiches de sécurité. Même racine, hors de ce lot | à coder, sur son accord |
| **Le calcul du niveau de risque** tient les scripts des planches pour inertes alors qu'ils se compilent : c'est ce qui a laissé passer l'import qui a fait rougir les types de `main` le 16 décembre | à coder (outillage) |
