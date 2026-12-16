# La facture revient telle que tu l'as laissée, et ta ligne perdue est retrouvée

16 décembre 2026. Ta demande : *« Fais le lot 2 et 3 et à la fin j'aurai une
seule batterie pour les 3 lots. Et pareil, tu vérifies, tu fais des tests, tu
corriges et à la racine. »*

## Le verdict, point par point

| Lot | Verdict | Où |
|---|---|---|
| 2. La facture, même défaut que l'aperçu du devis | **Reproduit, et pire que prévu : trois pertes en base. Corrigé à la racine** | `src/app/chantiers/[id]/facture/actions.ts` |
| 2 bis. L'envoi du devis, même cause (trouvé en testant) | **Reproduit, corrigé** | `src/app/chantiers/[id]/export/actions.ts` |
| 3. Ta ligne supprimée après une TVA à 10 % | **Reproduite. C'était le défaut de l'aperçu, déjà corrigé ; un test la tient** | `scripts/test-devis-retour-apres-apercu-e2e.ts` |
| Une seule batterie pour les trois lots | **Jouée : un rouge venu de mon lot 1, corrigé à la racine, puis une 2ᵉ batterie, sans rouge venu de ce lot. Sur `main`** | voir « La batterie » |

## Lot 2 : ce que la facture faisait, mesuré sur l'ancien code

| Ton geste | Avant la correction |
|---|---|
| un titre donné, « Voir le PDF », retour | l'ancien titre affiché, et **le toucher l'effaçait en base** |
| le gras posé sur la feuille des lignes, « Revenir à la facture », retour | la feuille sans le gras, et **retoucher la ligne l'effaçait en base** |
| un prix changé, puis le même retour | l'ancien prix affiché, et **retoucher la ligne remettait l'ancien prix en base** (1350 au lieu de 1480) |
| la facture envoyée, l'accueil, retour | elle se montrait encore « à envoyer » |

Six cas, six rouges sur l'ancien code, six verts avec la correction.

**L'envoi du devis faisait pareil** : le devis envoyé, l'accueil, retour, et il
se montrait encore en brouillon, « à modifier et à envoyer ».

## Lot 3 : ta ligne perdue

Rejouée au doigt sur l'ancien code : un devis neuf, une ligne écrite, l'aperçu,
retour (la flèche ou celui du téléphone), puis « Ajouter une TVA » à 10 %. **La
ligne disparaît de l'écran.** La base, elle, la gardait : un rechargement te
l'aurait rendue.

C'est le défaut du lot de l'aperçu : l'écran revenu était celui d'avant ta
ligne. Avec la correction, la ligne reste, par les deux portes.

**Confiance : moyenne à forte que ce soit ta panne.** Il faut que tu sois passé
par l'aperçu, ou une autre page du chantier, entre la ligne et la TVA. Si ce
n'était pas le cas, dis-le : ce serait une autre cause.

## La correction, à la racine

Un seul endroit, `leChantierAChange()` : chaque saisie du devis, de son aperçu,
de son envoi et de la facture dit maintenant **« le chantier a changé »**, et
plus seulement « le devis a changé ». La facture se remplit sur une page et se
relit sur une autre : dire seulement l'écran qui écrit aurait laissé l'autre
revenir d'avant.

**Treize rattrapages retirés.** L'écran de la facture redemandait la page après
chaque geste, pour compenser ce défaut. Ils faisaient le travail deux fois : la
réponse de la saisie porte déjà la page à jour.

**Quatre gestes de l'envoi ne disent rien, et c'est voulu.** Vérifier un jour
proposé ne fait que lire. Ouvrir la feuille d'envoi recompose le devis depuis
des lignes déjà enregistrées. Et enregistrer le téléphone d'un client se fait
juste avant d'ouvrir ta messagerie, qu'un iPhone refuse quand elle tarde. La
raison de chacun est écrite dans le contrôle.

## Les tests

| Suite | Ce qu'elle tient | Vue rouge |
|---|---|---|
| `test-facture-retour-apres-pdf-e2e.ts` (neuve) | au doigt : titre, gras, prix, envoi, par la flèche et par le retour du téléphone ; l'écran au retour **et** la base après le geste suivant | oui : 6 sur 6 |
| `test-devis-retour-apres-apercu-e2e.ts` (3 cas de plus) | ta ligne et la TVA à 10 %, par les deux portes ; le devis envoyé puis retour | oui : 3 sur 3 |
| `test-chantier-declare-ses-ecritures.ts` (renommée, 4 fichiers lus) | toute nouvelle saisie du devis, de l'aperçu, de l'envoi ou de la facture doit dire « le chantier a changé » | oui, sur l'ancienne facture et l'ancien envoi |

## Ce que j'ai fait autrement, et ce que ça coûte

**Ce que ça coûte** : chaque saisie renvoie la page à jour, environ 0,2 seconde
de plus (mesuré au lot de l'aperçu). Elle part en arrière-plan : tu ne l'attends
pas en tapant.

**Un risque, dit franchement** : sur la facture, « Enregistrer et ouvrir »
(quand tu tapes le numéro d'un client qui n'en avait pas) attend maintenant ce
rendu avant d'ouvrir ta messagerie. Un iPhone peut refuser d'ouvrir une
messagerie qui tarde après le geste. Pas mesuré sur un iPhone ; si ça arrive,
l'écran de secours qui existe déjà te propose de l'ouvrir d'un geste.

## La batterie

Jouée le 16 décembre, sur les trois lots ensemble (niveau 3 : devis, facture,
argent).

| Étape | Résultat |
|---|---|
| Types, lint, mémoire du dépôt, construction | vertes |
| Suites base | **719 sur 720** |
| Suites navigateur | **248 sur 249** |
| Connexion derrière un proxy | verte |

**Les deux rouges :**

| Suite | D'où | Ce qui a été fait |
|---|---|---|
| `test-montant-de-ligne` | **mon lot 1** | Le compteur de gars d'un partenaire refaisait chez lui « hommes × temps », que la ligne de ton équipe calculait déjà. Deux écritures d'une règle que le client paie finissent par arrondir différemment. Une seule fonction désormais (`tempsDesHommes`, `src/lib/feuille-main-oeuvre.ts`), pour ton équipe comme pour un partenaire. Rien ne change sur le devis : 2 hommes × 2 jours font toujours 4 jours |
| `test-le-client-s-est-trompe-e2e` | `main`, pas ce lot | Un défaut de date du test (il refusait « 1er »). Corrigé sur `main` par une autre session le même soir, et fusionné ici |

**Pourquoi une 2ᵉ batterie, et pas un simple rejeu.** La correction touche une
règle de prix du devis : c'est le niveau 3, et l'outil qui rejoue seulement ce
qui a bougé refuse de s'en contenter (`verifier-ce-qui-a-bouge.ts` : « ce que
le lot a changé atteint le niveau 3 »). Les suites du domaine sont vertes
(`test-montant-de-ligne`, `test-feuille-main-oeuvre`, les deux suites base de
la main d'œuvre), mais ce n'est pas la batterie. Les trois lots ne partent sur
`main` qu'après elle.

**La 2ᵉ batterie**, jouée le 16 décembre au soir, avec en plus le calcul de la
main d'œuvre gardé au-dessus du bouton (ton cas : 350 € × 2 jours × 2 hommes) :

| Étape | Résultat |
|---|---|
| Types, lint, mémoire du dépôt, construction | vertes |
| Suites base | **721 sur 721** |
| Suites navigateur | **248 sur 249** |
| Connexion derrière un proxy | verte |

Le seul rouge, `test-placer-mon-logo-e2e` (une photo couchée posée en fond de
page), ne vient pas de ce lot : rejoué seul, il passe sur `main` comme sur le
lot. Une autre session l'a vu tomber de la même façon le même soir : il ne
tombe qu'après les suites base, et sa cause est notée dans `TODO.md`. Les trois
lots sont partis sur `main` après elle.

## Ce qui reste ouvert

| | Qui tranche |
|---|---|
| Le même défaut ailleurs : l'appli a 397 saisies, 151 sont dans des fichiers qui ne disent jamais « ça a changé » (planning, réglages, catalogue…), et l'assistant non plus. Un retour vers une page déjà vue peut la montrer d'avant. À traiter écran par écran, avec un test au doigt pour chacun | moi, sur ton accord, écran par écran |
| Ta ligne : étais-tu passé par l'aperçu entre la ligne et la TVA ? | toi |
| « Enregistrer et ouvrir » de la facture sur ton iPhone : la messagerie s'ouvre-t-elle toujours d'un geste ? | toi, au prochain envoi |
| `test-telecharger-document-e2e` rouge une fois sur sept aujourd'hui, vert six fois ensuite : pas reproduit, donc pas touché | moi, s'il revient |
