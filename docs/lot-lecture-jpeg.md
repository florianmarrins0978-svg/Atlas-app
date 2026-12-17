# La lecture du JPEG corrigée dans la bibliothèque des PDF

17 décembre 2026. Ta demande : *« Retirer le pansement assumé de `embarquerImage` en corrigeant le défaut là où il est : dans la bibliothèque des PDF. Pas de doublon, que des corrections à la racine, pas de rustine. Après chaque correction, des vérifications pour voir si ça n'a rien cassé ailleurs. »*

## Le verdict

| | Verdict | Ce que la correction a supprimé | Fichier |
|---|---|---|---|
| Le JPEG lu au mauvais octet | **Corrigé dans la bibliothèque** : `pdf-lib` est désormais sa reprise maintenue, `@cantoo/pdf-lib` 2.11.1, sous le même nom. Aucun `import` touché | la copie de l'image dans `embarquerImage`, et sa ligne de `TODO.md` | `package.json`, `src/server/pdf/image-du-pdf.ts` |
| Les polices en sous-ensemble | **Tombaient avec la reprise, réparé à la racine** : le fontkit de la reprise remplace l'ancien | `@pdf-lib/fontkit` | `package.json`, 11 `import` |
| Les autres lectures au mauvais octet | **Aucune trouvée** dans la reprise ni dans son fontkit. Chaque porte où nous donnons des octets a son cas : l'image, l'ouverture d'un PDF, la page reprise, la police | rien : des cas ajoutés, pas de code | `scripts/test-image-du-pdf.ts` |
| Un PDF coupé en route, déposé | **La reprise l'ouvrait avec ce qui reste**, et une attestation de deux pages passait avec une seule. Refusé désormais par la règle de la porte | rien : l'ancien refus venait du hasard du lecteur, aucune ligne ne le portait | `src/server/pdf/attestation-deposee.ts` |
| Un caractère hors WinAnsi | **La reprise écrit « ? » au lieu de refuser.** L'assainissement en amont reste, et le test dit maintenant pourquoi | rien : la règle était déjà à sa place | `scripts/test-texte-pdf.ts` |
| Tous les PDF, avant et après | **2 416 PDF peints page à page, 5 347 pages.** 1 167 identiques au pixel ; 1 249 ne changent que par des pointillés qui partent d'un autre point ; aucun texte, aucun chiffre, aucune page ne change. 19 % plus lourds en moyenne | rien | voir « Tous les PDF » |
| La batterie | **Pas jouée jusqu'au bout : arrêtée sur ta demande.** Verte tant qu'elle a tourné. Rien n'est poussé sur `main` | | voir « La batterie » |

## Ce qui se passait

La bibliothèque qui fabrique les PDF, dans sa dernière version (1.17.1, mai 2022), lisait un JPEG depuis le début du bloc de mémoire où il est rangé, sans regarder où il commence. Le serveur range les petites images à la suite les unes des autres : un petit logo pouvait manquer à un devis, au hasard. Le lot précédent avait donné à la bibliothèque une copie de l'image : un pansement assumé, parce qu'on ne pouvait pas toucher la bibliothèque. Elle n'est plus maintenue ; sa reprise l'est, et lit l'image à sa place.

## La correction

| | |
|---|---|
| la bibliothèque | `"pdf-lib": "npm:@cantoo/pdf-lib@2.11.1"`, épinglée comme `next` : une bibliothèque qui fabrique des factures ne change pas d'elle-même |
| le fontkit | `@cantoo/fontkit` 2.0.12. Avec l'ancien, la fiche de sécurité, la mise en demeure, les attestations de caisse et fiscale, le plan d'arrosage et les jours travaillés tombaient |
| la porte des images | ne choisit plus que le lecteur du format ; la copie est partie |
| la porte des PDF déposés | refuse un fichier sans `%%EOF` dans son dernier kilo-octet, la marque qu'un PDF est entier (attestation, bilan du comptable, devis d'un fournisseur) |

**Rouge d'abord.** Sur l'ancienne bibliothèque, la copie retirée : `test-image-du-pdf` rouge, 2 cas sur 4 (« SOI not found in JPEG »). Sur la reprise : vert.

## Ce que la reprise change, et ce qu'on en a fait

Son journal des changements n'est pas dans son paquet : les changements ont été relevés sur ses sources, version contre version, pour chaque fonction que nos fichiers emploient.

| | Avant | Après | Ce qui le tient |
|---|---|---|---|
| un caractère hors WinAnsi (police standard) | refus, le devis ne partait pas | « ? » à sa place, sans un mot | `texteDuPapier` avant d'écrire ou de mesurer ; `test-texte-pdf` |
| un PDF coupé en route | refusé 8 fois sur 12 coupures, par hasard du lecteur | accepté 11 fois sur 12 | la porte refuse sans `%%EOF` ; `test-attestation-deposee`, 12 coupures |
| une page reprise dont le cadre ne part pas de zéro | décalée et rognée : le titre d'une facture d'essai disparaissait | posée entière | une pièce importée du dossier du comptable s'y lit mieux |
| un trait pointillé (le cadre de signature d'un devis, les zones du plan de la fiche de sécurité) | ses tirets partent d'un point du trait | d'un autre point : mêmes tirets, décalés le long du trait | rien à tenir : voir « Tous les PDF » |
| le poids d'un PDF | les pages rangées dans la partie compressée | les pages écrites en clair, et une compression un peu moins serrée | 19 % de plus en moyenne, même rendu : voir « Tous les PDF » |

**Ce qui ne change pas, vérifié** : le refus d'un PDF à mot de passe (même message) ; la protection de nos PDF (la reprise ne chiffre ni ne déchiffre que si on le lui demande, jamais ici) ; les dates et les métadonnées ; la longueur des polices (`/Length1`), toujours posée par nous.

## Les quatre points à risque

| | Ce qui a été vérifié | Résultat |
|---|---|---|
| **1. La protection** | `test-devis-non-modifiable` : AES-128, ouverture sans mot de passe, impression oui et retouche non, pages vraiment chiffrées, deux protections du même devis identiques à l'octet. `pdfinfo` sur les jours travaillés : « change:no » | vert |
| **2. Les six portes qui ouvrent un PDF** | voir le tableau suivant | chaque refus tient |
| **3. Factur-X** | 14 factures Factur-X, avant et après (`test-facture-x`, l'émission, les factures de Cause, la plateforme) : le XML `factur-x.xml` identique à l'octet ; le catalogue, les métadonnées PDF/A-3 (mêmes une fois les dates ôtées), l'intention de sortie sRGB, les deux pièces jointes et leurs relations (`Alternative`, `Supplement`) identiques. L'attestation jointe change de poids dans les essais seulement : l'essai la fabrique avec la bibliothèque, alors qu'en vrai c'est le fichier déposé, joint à l'octet (`attestationLue`) | identique |
| **4. Les PDF qui partent ou se figent** | la facture émise (9 PDF), l'avoir et sa facture (12), la facture d'abonnement à Cause (4), la facture envoyée à la plateforme (20) : peints avant et après. Protection inchangée (AES, retouche interdite), polices embarquées les mêmes | identiques au pixel |

| La porte | Son cas | Résultat |
|---|---|---|
| l'attestation déposée (`attestation-deposee.ts`) | pas un PDF ; mot de passe ; trop de pages ; coupé en route (neuf) ; au milieu d'un bloc (neuf) | refus justes |
| l'attestation jointe au devis (`document-commun.ts`) | « un PDF joint ajoute ses pages » | vert |
| la protection (`proteger-pdf.ts`) | les six cas du point 1 | vert |
| Factur-X (`facture-x-pdf.ts`) | `test-facture-x`, `test-facture-x-emission-db` | vert |
| le dossier du comptable, deux fois (`dossier-comptable-pdf.ts`) | une pièce illisible n'empêche pas le dossier de sortir ; la page reprise au milieu d'un bloc (neuf) | vert |

## Tous les PDF

Chaque PDF que les suites base fabriquent a été gardé deux fois : avec l'ancienne bibliothèque, puis avec la reprise. Chacun est peint page à page et comparé au pixel.

| | PDF |
|---|---|
| identiques au pixel | 1 167 |
| seul change le cadre pointillé de signature d'un devis | 1 242 |
| le même cadre, et le nom horodaté que l'essai donne à un contrat d'entretien | 6 |
| seuls changent les pointillés de deux zones du plan de la fiche de sécurité | 1 |
| **total** | **2 416**, soit 5 347 pages, sur 113 suites |

Aucun échec de rendu. Aucun texte, aucun montant, aucun nombre de pages ne change. Six PDF de plus après : ceux des cas ajoutés.

**Les suites base, jouées deux fois pour cette mesure : 723 sur 726, avant comme après.** Avant, trois rouges sans rapport avec les PDF : l'ouverture et la préparation des sessions, et la notification touchée. Après, les deux premiers, et le veilleur pendant une relance, vert quand on le rejoue seul, avec l'ancienne bibliothèque comme avec la nouvelle.

**Le seul changement d'allure : les pointillés.** Le cadre de signature d'un devis, et le cercle et le rectangle pointillés du plan de la fiche de sécurité, ont les mêmes tirets, au même endroit, qui partent d'un autre point du trait. Il faut agrandir pour le voir.

**Les deux fabricants qu'aucune suite base n'appelle**, la mise en demeure et les jours travaillés, ont été composés à part avec les deux bibliothèques : identiques au pixel (3 PDF).

**Le poids.** 19 % de plus en moyenne sur 2 403 paires (41,1 Mo avant, 49,1 Mo après), de 2 % de moins à 176 % de plus. Deux causes :

| | |
|---|---|
| les pages | la reprise écrit chaque page en clair, hors de la partie compressée. Or chaque texte écrit ajoute à sa page un renvoi à sa police : des centaines par page. C'était déjà là, mais compressé. Un document d'essai de 5 pages passe de 46 à 93 Ko |
| la compression | un autre outil, un peu moins serré : les polices du Factur-X, identiques une fois décompressées, pèsent 2 % de plus |

Aucune limite de poids ne s'applique à un PDF qui part. Le plus lourd des essais, le plan d'arrosage, passe de 658 à 736 Ko.

## Comment les listes ont été tirées

Chaque liste vérifiée ici sort du code par une commande, pas de mémoire.

| La liste | La commande | Le résultat |
|---|---|---|
| les portes qui ouvrent un PDF existant | `grep -rnE "PDFDocument\.load\(\|\.embedPdf\(" src/` | 6 : Factur-X, la protection, l'attestation déposée, l'attestation jointe, le dossier du comptable deux fois |
| les portes d'une image ou d'une police | `grep -rnE "\.embedJpg\(\|\.embedPng\(\|\.embedFont\(" src/` | les images par `embarquerImage` seule ; les polices dans 8 fichiers, toutes chargées par le fontkit de la reprise |
| les fabricants de PDF | `grep -rl 'from "pdf-lib"' src/ \| xargs grep -l "\.save("` | 13 fichiers ; 11 fabriquent pendant les suites base, les 2 autres (mise en demeure, jours travaillés) ont été composés à part |
| les PDF comparés | un crochet sur l'enregistrement de chaque PDF, pendant `npm test`, avant puis après | 2 416 PDF, 113 suites |

## Ce que le prompt disait de faux

| Ce qu'il disait | Ce qui est vrai |
|---|---|
| « la reprise dit rester compatible avec `@pdf-lib/fontkit` » | **faux pour une police en sous-ensemble** : six fabricants tombaient (« Cannot read properties of undefined (reading 'pos') ») |
| ses dépendances : `fflate`, `culori`, `node-html-better-parser`, `tslib` | il en manque une : `html-entities`, qu'elle demande sans l'installer elle-même (npm l'installe) |
| « son espace lance `npm ci` » | **seulement quand la mise à jour apporte du code neuf** (`demarrer.sh`, `MISE_A_JOUR = faite`). Une poussée sur `main` en apporte : rien d'autre à faire de ton côté |
| « lis le journal des changements de la reprise » | il n'est pas dans son paquet npm : relevé sur ses sources |

**Et une erreur à moi, corrigée avant livraison.** Mon premier cas pour l'ouverture d'un PDF au milieu d'un bloc restait vert quand je sabotais la lecture : le lecteur de PDF garde le dernier objet de chaque numéro, et le vrai fichier écrasait le leurre posé devant lui. Le leurre est maintenant posé des deux côtés, et les cinq cas sensibles rougissent sous sabotage.

## Ce qui reste ouvert

| | Qui peut le trancher |
|---|---|
| **Préexistant** : la phrase sous la signature (« Signé en ligne par … ») est mesurée avant d'être assainie. Avec l'ancienne bibliothèque, un nom de signataire comme « Wąs » faisait tomber le PDF du devis signé ; avec la reprise, il sort, centré à la largeur d'un « ? » près | un lot à part, sur ton accord |
| **Préexistant** : un PDF déposé qui s'ouvre sans aucune page fait lever la porte au lieu d'être refusé, avec l'ancienne bibliothèque comme avec la nouvelle | un lot à part, sur ton accord |
| **Révélé par la reprise** : chaque texte écrit ajoute à sa page un renvoi à sa police, et la page ne se compresse plus. Poser la police une fois par page dans nos fabricants rendrait le poids d'avant, ou moins | un lot à part, si le poids gêne un jour ; rien ne le demande aujourd'hui |
| La reprise sait fabriquer elle-même un Factur-X (`embedFacturX`) : pas adopté, notre porte (`enPdfA3`) reste | personne : écarté, rien ne le demande |

## La batterie

Lancée sur ton « oui » du prompt, puis **arrêtée sur ton message « Ne lance pas de batterie »**, avec tous ses processus. Ce qu'elle avait mesuré avant l'arrêt, sur le lot fusionné avec `main` :

| | |
|---|---|
| types, lint, construction, mémoire du dépôt | verts |
| suites base | 726 sur 726 |
| suites navigateur | coupées en route, aucun rouge jusque-là |
| connexion derrière un proxy | pas jouée |

Le lot attend, commité, sur sa branche. **Rien n'est sur `main`**, et ton espace sert toujours l'ancienne bibliothèque. Pour livrer, il faut la batterie entière (niveau 3 : `package.json` est un plancher, la porte des attestations atteint 114 points d'entrée), à ton « oui ».
