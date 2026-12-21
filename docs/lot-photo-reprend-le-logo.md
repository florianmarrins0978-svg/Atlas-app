# La photo reprend le logo, les polices, le SIRET et l'IBAN : compte rendu du lot

16 décembre 2026. Sur sa demande : *« Oui, la planche, je la valide. Tu peux
ajouter les 19 polices qu'on a dans l'appli. Et tu peux corriger le défaut du
SIRET et de l'IBAN. Ne lance pas de batterie. Corrige à la racine, puis
fais-moi des tests. »*

**Où en est le lot** : codé et éprouvé sans batterie, sur la branche
`claude/modest-pascal-0zyb06`. **Pas sur `main`** : le lot touche les devis,
il est de niveau 3, la batterie complète est obligatoire avant, et elle attend
son « oui ». Le détail des décisions : `ARCHITECTURE.md` §746 (§711 avant la fusion). Le banc qui les
a fondées : `docs/essais-photo-reprend-le-logo.md`.

**21 décembre 2026 : fusionné** avec `main` et le lot de la session 8 dans
la branche `claude/hopeful-lovelace-852ypw`, sur sa demande (*« tu vas d'abord
fusionner avec la session 8 et la session 3 […] Et ensuite, tu joues une seule
batterie pour vous trois »*). Le lot de `main` « La photo d'un devis ne pose
plus l'identité d'une autre entreprise » (`docs/lot-photo-d-un-devis.md`), livré
le 20 décembre, corrigeait le même défaut du SIRET et de l'IBAN par ses propres
règles. **Une seule règle reste pour chacun, celle de `main`** :
`piedReprenable` et `moyenAccepteDepuisLecture` sont partis, et ce qu'ils
savaient de plus est entré dans `COORDONNEES` et `DEJA_IMPRIME` (un site,
l'assurance, la banque, le gérant ; le numéro de page, la signature et le
cachet : seuls, ils tombent sans bruit ; mêlés à d'autres mots, ils tombent et
se disent). **Fait autrement** : la validité, le paiement ou les pénalités écrits en
bas de page se reprennent, sa décision du 17 décembre (« La 1 avec la possibilité
de tout modifier ou supprimer ») étant postérieure. Le détail, les contrôles et
la batterie : `docs/lot-fusion-sessions-2-3-8.md`. **Les deux batteries de la
fusion jouées, la seconde toute verte : sur `main` le 21 décembre 2026.**

## Sommaire

1. [Les trois demandes, point par point](#1-les-trois-demandes-point-par-point)
2. [La photo reprend le logo](#2-la-photo-reprend-le-logo)
3. [Les polices : 17 sur 19](#3-les-polices--17-sur-19)
4. [Le SIRET et l'IBAN](#4-le-siret-et-liban)
5. [Ce que les tests ont trouvé, et qui était faux](#5-ce-que-les-tests-ont-trouvé-et-qui-était-faux)
6. [Les chiffres](#6-les-chiffres)
7. [La revue du 20 décembre : rustines, doublons, ce qui cassait ailleurs](#7-la-revue-du-20-décembre--rustines-doublons-ce-qui-cassait-ailleurs)
8. [Ce qui reste ouvert](#8-ce-qui-reste-ouvert)

## 1. Les trois demandes, point par point

| Demande | Verdict | Ce qui le fonde |
|---|---|---|
| la planche : le logo de la photo, sa place, le fond | **fait** | `src/lib/page-photographiee.ts`, `src/lib/logo-de-la-photo.ts`, `src/components/atlas/photo-du-devis.ts`, `prendreLeLogoDeLaPhotoAction` |
| les 19 polices dans « L'allure » | **fait pour 17, refusé pour 2, et dit** | `src/lib/allure-documents.ts`, `src/lib/mise-en-forme.ts` |
| le SIRET et l'IBAN d'un autre sur ses devis | **fait, à la racine** ; depuis la fusion du 21 décembre, par les règles de `main` (voir l'encadré en tête) | `COORDONNEES`, `SANS_CONTENU` (`lire-allure-devis.ts`) et `moyenAccepteLu` (`modalites-paiement.ts`) |

## 2. La photo reprend le logo

**Ce qui se passe quand il appuie sur « Photographier mon devis »** :

1. le téléphone cherche la feuille sur la photo, la remet droite et lui rend
   son blanc (une page prise sous une lampe tire au beige) ;
2. c'est cette page qui part à l'IA, plus la photo brute ; l'IA lit les
   couleurs, la police, les mentions, et dit **où** est le logo ;
3. le téléphone découpe le logo à cet endroit, rend le papier transparent ;
4. sous « Repris », le logo apparaît dans une case, avec « Prendre ce logo »
   et « Garder le mien » ;
5. « Prendre ce logo » pose d'un coup le logo, sa place dans l'en-tête et,
   si la photo le porte aussi en fond de page, le fond.

**Rien ne remplace son logo sans son geste.** Un logo mal découpé se voit et
se refuse d'un doigt.

**Fait autrement que la planche, et pourquoi** : rien. Le texte de la ligne
devient « Le logo, les couleurs, la police et les mentions. Ni les lignes, ni
les prix. » (le texte, pas la place), et la réserve commence par une majuscule.

## 3. Les polices : 17 sur 19

La liste de « L'allure » se tire maintenant de celle du bandeau : une seule
liste pour les deux écrans, le PDF, et ce que l'IA a le droit de nommer.

**Deux familles refusées, décidé sans lui** : il leur manque des signes d'un
devis français, relevés dans leurs fichiers.

| Famille | Ce qui lui manque | Ce que ça ferait sur un devis |
|---|---|---|
| Arvo | €, Œ, œ, Ÿ, l'espace insécable | chaque montant en euros avec un carré à la place du « € » |
| Comic Neue | Ÿ | rare, mais un carré quand il sert |

Elles restent dans le bandeau des descriptions, comme avant. Un contrôle
(`test-polices-documents.ts`) refuse désormais toute famille proposée dans
« L'allure » à qui il manque un de ces signes.

**Ce que ça ne change pas** : sur cent lectures du banc, aucun modèle n'a
jamais nommé une police. La consigne demande maintenant la plus proche dans la
liste (« comme Calibri »), mais **cela n'a pas pu être éprouvé ici** : les
crédits OpenAI de l'agent sont épuisés, et Claude n'a pas de clé ici.

## 4. Le SIRET et l'IBAN

**Le défaut** (trouvé par le banc) : la photo d'un devis d'une autre entreprise
pouvait poser son SIRET, son adresse ou son RCS en bas de ses devis à lui, et
son IBAN dans ses moyens de paiement.

**Corrigé à la racine** : dans la relecture de ce que l'IA rend, pas seulement
dans la consigne, que les modèles débordent.

- un bas de page qui porte un SIRET, un RCS, une adresse, un téléphone, un
  e-mail, un IBAN, ou une mention qu'il a déjà (« TVA non applicable »,
  « Page 1 », « Signature ») n'est pas repris ;
- les moyens de paiement se lisent dans une liste fermée (virement, chèque,
  espèces) : un numéro de compte n'a plus de case où entrer.

| Rejoué sur les 100 réponses réelles gardées du banc | Avant | Après |
|---|---|---|
| bas de page portant l'identité d'une autre entreprise | 8 sur 25 | **0** |
| IBAN dans les moyens de paiement (gpt-5.5) | 5 sur 25 | **0** |
| bas de page gardés | | seulement « Merci de votre commande ! » et « Nous restons à votre disposition » |

## 5. Ce que les tests ont trouvé, et qui était faux

**Un logo en lettres était refusé.** Le nouveau test de découpe a rougi sur un
nom écrit en lettres, six fois et demie plus long que haut : la règle « plus
de huit fois plus long que large, ce n'est pas un logo » se mesurait en
fractions de page, qu'un A4 étire de √2. Le banc ne pouvait pas le voir :
aucun de ses onze logos ne dépasse 1,8. **Corrigé** : la forme se mesure en
pixels. Le banc rejoué après la correction ne bouge pas (11 sur 11, aucun faux
logo).

**Le bord de la table collait au logo.** En portant la découpe dans
l'application, trois photos sur treize perdaient leur logo : le chercheur de
feuille garde parfois deux pixels de table, que la découpe prenait pour de
l'encre. **Corrigé** : les coins de la feuille se rapprochent d'un centième
vers le milieu.

**Une capture d'écran se faisait recadrer sur son en-tête.** Le chercheur de
feuille prenait le bandeau du haut (6 % de l'image) pour le papier.
**Corrigé** : sous le quart de la photo, ce n'est pas la feuille.

**Un PDF que le téléphone ne sait pas peindre aurait fait tomber l'écran.**
Trouvé en relisant : la préparation de la page pouvait lever une erreur, et
avec elle toute la lecture. **Corrigé** : la page préparée sert le logo, elle
ne retient jamais la lecture ; le document part comme avant, et l'écran dit
que le logo n'a pas pu être découpé.

**Un test qui ne savait pas échouer.** Le cas « un quart de page n'est pas un
logo » restait vert même sans sa règle : le papier y était lu rouge. Refait.
Et sans la règle, il faisait mourir le test faute de mémoire au lieu de dire
ce qui ratait : corrigé aussi.

## 6. Les chiffres

| Contrôle | Résultat |
|---|---|
| `test-logo-de-la-photo.ts` (nouveau) | 24 sur 24, **chacun vu rouge** en cassant sa règle (13 règles cassées une à une) |
| `test-lecture-allure-devis.ts` | 0 échec, les 5 cas nouveaux vus rouges |
| `test-polices-documents.ts` | 98 sur 98 |
| `test-polices-embarquees.ts` | 21 sur 21 : les 17 polices s'impriment dans un vrai PDF de facture |
| `test-allure-documents.ts`, `test-mise-en-forme.ts`, `test-redresser-ticket.ts`, `test-modalites-paiement.ts` | verts |
| PDF et logo voisins (`test-allure-pdf`, `test-logo-a-sa-place-pdf`, `test-fond-sur-quelles-pages-pdf`, `test-logo-depuis-un-pdf`, `test-mise-en-forme-pdf`, `test-places-du-papier`, `test-photo-entrante`, `test-document-a-lire`, `test-acces-roles`) | verts |
| garde-fous (couches, code mort, pansement, tirets, flèches, nom Cause, chiffre dans la case, recherche, chartes) | verts |
| types, lint | propres, aussi après la reprise de `main` |
| banc rejoué sur la découpe de l'application | 11 logos sur 11 pour gpt-4o, 4.1, 5.2 et 5.5 ; identique au prototype à 1/255 près sur 44 cas |
| de la photo au logo, de bout en bout | 5 photos sur 5 ; les pages sans logo n'en donnent pas |
| photos difficiles | gpt-4o 3 sur 6, gpt-5.5 5 sur 6 depuis la revue (4 sur 6 avant, voir §7) |

## 7. La revue du 20 décembre : rustines, doublons, ce qui cassait ailleurs

Sur sa question : *« Tout fonctionne ? Pas de rustine ? Pas de doublon ? Rien
n'est cassé ailleurs ? »*. Tout le lot relu ligne à ligne, puis toutes les
suites du dépôt qui tournent sans base ni navigateur rejouées.

**Rustines : aucune.** Les deux endroits qui rattrapent une erreur le
disent : l'action serveur la journalise, et la préparation de la page écrit
dans le journal du navigateur pourquoi le logo n'a pas pu être découpé, puis
laisse partir le document comme avant. Le contrôle des pansements est vert.

**Doublons : cinq, que j'avais recopiés. Retirés.**

| Ce qui existait déjà | Où c'est maintenant, une seule fois |
|---|---|
| trouver les taches d'une image | `etiqueter`, `redresser-ticket.ts` |
| l'aire d'un quadrilatère | `aireDe`, `redresser-ticket.ts` |
| lire une image entre quatre coins (redresser) | `lireEntreLesCoins`, `redresser-ticket.ts` |
| la toile du téléphone | `toile`, `nettoyer-photo.ts` |
| la toile en fichier | `toileEnFichier` (`enImage` avant la fusion), `logo-pret.ts` |

Le ticket de caisse, qui utilisait déjà ces pièces, en sort **identique à
l'octet près** : redressement, netteté, nettoyage et coins trouvés comparés
avant et après.

**Un cas du banc a bougé, et je le dis.** La page photographiée lit
maintenant entre les coins comme le ticket, à un demi-pixel de ce qu'elle
faisait. Rejoué sur les treize photos : une seule change, « tout ensemble »
avec gpt-5.5, qui passe de manqué à entier. Dans le bon sens, mais c'est un
cas limite : le moindre écart le fait basculer.

**Ce que le lot rendait faux ailleurs : trois choses. Corrigées.**

| Où | Le défaut | Corrigé |
|---|---|---|
| la fiche de l'assistant sur « Photographier mon devis » | elle disait que la photo ne reprend « ni le logo » : l'assistant l'aurait répété | elle dit ce qui est repris, et que rien ne remplace son logo sans « Prendre ce logo » |
| la suite navigateur de « L'allure » | elle cherchait la dernière carte de police par son nom (Merriweather) ; avec dix-sept polices, ce n'est plus la dernière | elle prend la dernière carte, quelle qu'elle soit |
| une famille de police sans « comme » | elle se serait affichée « Comme undefined » | le type le refuse, et un contrôle aussi (vu rouge) |

**Rien d'autre cassé, dans ce qui se joue ici.** Les 404 suites du dépôt qui
tournent sans serveur ni navigateur, rejouées sur le lot tel qu'il est :
**401 vertes**. Les 3 autres (`test-porte-aucune-saisie-ne-tombe-db`,
`test-porte-reglages-neufs-db`, `test-prix-poses-db`) ouvrent un compte dans
une base, et il n'y en a pas ici : elles tombent à la première requête, sans
rien toucher de ce lot. Elles se jouent dans la batterie.

**Ce que la revue ne peut pas dire ici** : l'écran lui-même, « Prendre ce
logo » jusqu'à la base, et la suite navigateur corrigée ci-dessus, qui n'a
pas été jouée. Tout cela demande un serveur ou une base, donc son « oui ».

## 8. Ce qui reste ouvert

| Point | Pourquoi | Qui |
|---|---|---|
| ~~la batterie complète~~ jouée le 21 décembre avec la fusion des sessions 2, 3 et 8 ; la seconde, après les corrections de la revue de la fusion, verte (745 sur 745, 264 sur 264) | niveau 3 (devis), obligatoire avant `main` (`docs/lot-fusion-sessions-2-3-8.md`) | ~~**son « oui »** à la seconde~~ : donné ; sur `main` le 21 décembre |
| ~~regarder l'écran « L'allure de mes devis »~~ **regardé le 21 décembre** : les dix-huit cartes, chacune dans sa police, la case du logo entière | `npm run voir -- /reglages/documents/allure --large` | fait |
| ~~« Prendre ce logo » jusqu'à la base, et le geste dans un navigateur~~ **éprouvé le 21 décembre** : `test-logo-de-la-photo-db.ts` (5 sur 5) et `eprouver-photo-du-devis.mts` (25 sur 25), rouges quand on dégrade ; un logo plus haut que sa case y était rogné, corrigé | `docs/lot-fusion-sessions-2-3-8.md` | fait |
| la lecture réelle avec la consigne nouvelle | crédits OpenAI épuisés, pas de clé Claude ici | lui, sur son espace, ou après recharge |
| la feuille photographiée sur une table claire | coins faux, mesuré ; le logo sort alors mal ou pas | à trancher : demander une surface sombre, ou placer les coins à la main |
| l'accent illisible sur le fond (13 à 14 documents sur 25) | hors de ce lot | lot à part |
| `npm run verifier:ia` ne voit pas des crédits épuisés | hors de ce lot | lot à part, niveau 2 |
