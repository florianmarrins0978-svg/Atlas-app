# Le devis : TVA changée plusieurs fois, et la main d'œuvre des partenaires

16 décembre 2026. Ta demande : *« J'ai écrit un devis, j'ai ajouté une TVA à 10
et ma ligne s'est supprimée ! Teste l'entièreté du devis, change plusieurs fois
de TVA ; la main d'œuvre de mes partenaires s'affiche à 0 ; je veux pouvoir
marquer le nombre de gars pour les partenaires comme pour moi. Fais une batterie
de tests pour ça. »*

## Le verdict, point par point

| Ta demande | Verdict | Où |
|---|---|---|
| La ligne supprimée après « Ajouter une TVA » à 10 % | **Pas reproduite.** Rien n'est annoncé comme corrigé | ci-dessous |
| Changer plusieurs fois de TVA | **Un vrai défaut trouvé et corrigé** : une TVA ramenée au taux du devis ne suivait plus le devis | `src/lib/reduction-devis.ts`, `tauxEnBase` |
| La main d'œuvre d'un partenaire à 0 | **Corrigé** : la marge se tape dans la feuille | `src/components/atlas/FeuilleMainDoeuvre.tsx` |
| Le nombre de gars pour un partenaire | **Fait** : le même compteur « Hommes » que ton équipe, à la journée ou à l'heure | `src/lib/feuille-main-oeuvre.ts` |
| Une batterie de tests | **Faite** : une suite au doigt de 18 cas, une suite base de 9 cas, et des cas ajoutés à deux suites | liste plus bas |

## La ligne supprimée : ce qui a été joué

Une dizaine de suites de gestes, au doigt, sur un écran de téléphone :

- une ligne écrite (description, puis prix), puis « Ajouter une TVA » à 10 % ;
- « Ajouter une ligne », puis la TVA ;
- trois TVA (20, 10, 5,5), puis 10 changé en 5,5, puis 5,5 ramené à 20 ;
- une TVA retirée, puis rajoutée ;
- la main d'œuvre d'un partenaire dans la TVA à 10 % ;
- le clavier d'un Android simulé (chaque mot se compose avant d'être validé) ;
- un réseau lent (près d'une seconde par échange).

À chaque pas, ta ligne était **en base et à l'écran**, et **le rechargement**
la montrait encore.

**Ce qui peut tromper l'œil** : après « Ajouter une TVA », l'écran descend
jusqu'à la TVA neuve, dont la première ligne est vide. Ta ligne reste au-dessus,
hors de l'écran. Si tu revois le défaut : recharge la page. Si elle revient,
c'était ça ; sinon, dis-moi tes gestes exacts, dans l'ordre.

## Le défaut trouvé en changeant de TVA

Une TVA ramenée au taux du devis (10 % changé en 20 %, le devis étant à 20 %)
gardait « 20 » écrit sur chacune de ses lignes. Elles avaient l'air rentrées ;
mais dès que tu changeais le taux du devis, elles restaient à 20 % et une
seconde TVA réapparaissait.

La règle était écrite à trois endroits et oubliée au quatrième. Elle est
désormais à un seul endroit, et tous les gestes la lisent.

## La main d'œuvre d'un partenaire à 0

Sans marge enregistrée (ni sur la fiche du partenaire, ni « Ma marge sur la
main d'œuvre » dans Réglages), la feuille écrivait « à donner » **sans case où
la donner** : la ligne arrivait à chiffrer.

| Maintenant | |
|---|---|
| « Votre marge » | une case, comme ton prix du jour par homme |
| déjà remplie | de ta marge enregistrée (la fiche du partenaire d'abord) |
| ce que tu y tapes | vaut pour cette ligne seulement |
| vide | la ligne reste à chiffrer, jamais au prix d'achat |
| 0 | son prix, sans marge |

Le serveur recalcule le prix lui-même, sur le prix du partenaire lu en base :
l'écran n'envoie jamais un montant.

## Les gars d'un partenaire

À la journée ou à l'heure, le compteur « Hommes » apparaît, le même que pour
ton équipe. 2 hommes × 2 jours à 350 €, plus 20 % : la ligne dit **4 jours à
420 €**, soit 1 680 €. Au m² ou au forfait, le nombre de bras ne change pas le
prix : pas de compteur.

## Fait autrement que demandé, et pourquoi

- **Le compteur des gars est posé sans planche.** Tu as dit « comme pour moi » :
  c'est le compteur de ton équipe, à la même place, rien de dessiné en plus.
- **La marge tapée n'est pas enregistrée dans Réglages.** Sinon elle vaudrait
  pour tous tes devis sans que tu l'aies voulu. C'est une question pour toi
  (plus bas).

## Les tests

| Suite | Ce qu'elle tient | Vue rouge |
|---|---|---|
| `test-devis-tva-et-main-d-oeuvre-e2e.ts` (neuve) | le devis au doigt : TVA ajoutée, fusionnée, ramenée, taux du devis changé, TVA retirée, rechargement ; puis la main d'œuvre d'un partenaire sans marge, avec marge, avec ses gars, à 0 %, vide, à l'heure, au m², dans une TVA à 5,5 % | oui, quand le taux s'écrit en dur |
| `test-main-oeuvre-partenaire-db.ts` (neuve) | le serveur relit la marge et les gars, refuse une marge illisible ou des gars impossibles, et ne trouve pas le prix d'une autre entreprise | à jouer avec la batterie |
| `test-tva-multiple-db.ts` | une TVA ramenée au taux du devis le suit ensuite | oui, sur l'ancien code |
| `test-feuille-main-oeuvre.ts` | la marge tapée, les gars, l'heure, le m² | oui, sur l'ancien code |

Suites voisines rejouées au vert ici, sur le code du lot : la feuille de main
d'œuvre, les TVA multiples, une TVA seule, la main d'œuvre dictée d'un
partenaire, les feuilles du devis, acomptes et remise, la facture (ajouts, sans
devis, papier), glisser une ligne, la ligne ouverte (devis et facture), la barre
et la main d'œuvre sur une ligne.

**Pas encore joué : la batterie complète.** Le lot touche le devis, donc
l'argent : niveau 3. Elle attend ton « oui » ; rien ne part sur `main` avant.

## Ton cas, à tes chiffres (16 décembre au soir)

Ta demande : *« quand je fais 2 jours, 2 hommes avec le prix de mes
partenaires, ça doit s'afficher. 350, 2 fois, et ensuite le résultat fois 2.
Et si j'ajoute une journée, un homme de ma main d'œuvre, il faut aussi
l'ajouter. »*

| Ton geste | Ce que l'appli fait |
|---|---|
| un partenaire à 350 € la journée, 2 hommes, 2 jours, sans marge | la feuille dit « 2 hommes × 2 jours × 350 €, sans marge », puis **1 400,00 € HT** ; la ligne posée : 4 jours à 350 €, 1 400 € |
| puis ton équipe : 1 homme, 1 journée, à 300 € | une **seconde ligne** s'ajoute (1 jour/homme à 300 €) ; celle du partenaire reste ; le total HT monte de 1 700 € en tout |
| la page rechargée | les deux lignes sont là, et le total HT les compte |

**Le calcul était juste, mais tu ne l'aurais pas vu.** Sur un écran de
téléphone, la feuille d'un partenaire (sa carte, tes gars, la durée, la marge)
est plus haute que l'écran, et le bouton « Ajouter la main d'œuvre » recouvrait
le calcul et le total. Le cadré reste désormais collé au-dessus du bouton
quand la feuille défile, et ne bouge pas quand tout tient.

**Éprouvé :** le contrôle regarde ce qui est peint à ton écran, pas seulement
ce que la page contient (il était rouge : « caché sous Ajouter la main
d'œuvre »). Deux pièges vus rouges : des gars qu'on oublierait de compter
(840 € au lieu de 1 680 €), et ta ligne qui remplacerait celle du partenaire.
Les sept suites qui ouvrent cette feuille, devis et facture, sont vertes.

**Sur le devis**, la ligne du partenaire se lit « 4 jour × 350 € » : les
2 hommes y sont comptés dans les jours, comme ta ligne à toi se lit en
jours/homme.

## Ce qui reste ouvert

| | Qui tranche |
|---|---|
| La marge tapée dans la feuille devient-elle ta marge de main d'œuvre quand tu n'en as aucune ? | toi |
| ~~Sur un iPhone, avec un partenaire au temps, le total passe sous le bouton~~ : **corrigé le 16 décembre au soir**, voir « Ton cas, à tes chiffres » | fait |
| La main d'œuvre d'un partenaire proposée après une dictée n'a ni la case de marge ni le compteur : sans marge enregistrée, elle arrive encore à chiffrer | à faire, avec ton accord |
| La ligne supprimée : tes gestes exacts si elle revient | toi |
