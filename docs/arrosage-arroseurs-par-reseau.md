# Combien d'arroseurs sur un réseau : la règle du fournisseur, vérifiée

*29 novembre 2026. Sa question : un fournisseur compte les arroseurs par le
débit (une Rain Bird 3500 = 400 L/h, donc 4 têtes au plus avec 2 m³/h, et plus
de m³/h permet plus de têtes). Est-ce juste ?*

## Le verdict

**La méthode est la bonne, c'est celle de Rain Bird, et l'appli la fait déjà.**
Trois raccourcis de la phrase sont faux ou incomplets, et l'un des trois change
le nombre de têtes.

| Ce qu'il dit | Verdict | Pourquoi |
|---|---|---|
| on compte par le débit, pas par un nombre fixe | **juste** | Rain Bird fait exactement ça |
| une 3500 = 400 L/h | **vrai pour UNE buse** | la 3504 va de 0,12 à 1,04 m³/h selon la buse et la pression |
| 2 m³/h : 4 têtes au plus | **juste, mais pas par la division** | 2 ÷ 0,4 = 5 ; le 4 vient d'une marge |
| plus de m³/h, plus de têtes | **vrai jusqu'à un plafond** | en Ø25, la perte de charge arrête le compte |

## 1. La méthode : la somme des débits ne dépasse pas le débit disponible

Rain Bird, page grand public : *« In order to determine how many heads you can
use per zone, you need to know your water pressure and flow rate. »* Son
exemple : une 5000 buse 3,0 à 35 psi (2,4 bar) consomme 3,11 GPM ; avec
10 GPM, *« you could place 3 heads per zone »*.

Rain Bird France, extrait de son manuel de conception : *« La valeur 3,18 m³/h
(ou 0,88 l/s) étant supérieure au débit disponible de 2,27 m³/h (ou 0,63 l/s),
il est nécessaire d'utiliser deux vannes. »*

**C'est déjà sa règle, écrite le 22 novembre 2026** (`.claude/rules/arrosage.md`,
« IL N'Y A PAS DE NOMBRE MAXIMUM DE TURBINES PAR RÉSEAU ») : *« Le nombre de
têtes d'un réseau est le débit disponible divisé par le débit d'une tête à sa
pression, et c'est ce que fait déjà le découpage. »* Le fournisseur et l'appli
disent la même chose.

## 2. « Une 3500 = 400 L/h » : vrai pour la buse 2,0, autour de 2,5 à 3 bar

Tableau officiel Rain Bird de la série 3500, en métrique (catalogue, p. 48).
Débit en m³/h ; la portée entre parenthèses, en mètres.

| Buse | 2,0 bar | 2,5 bar | 3,0 bar |
|---|---|---|---|
| 0,75 | 0,13 (4,8) | 0,16 (5,2) | 0,17 (5,2) |
| 1,0 | 0,19 (6,2) | 0,21 (6,4) | 0,24 (6,4) |
| 1,5 | 0,26 (7,0) | 0,30 (7,0) | 0,33 (7,3) |
| 2,0 | 0,34 (8,2) | **0,39** (8,2) | **0,43** (8,2) |
| 3,0 | 0,53 (9,1) | 0,60 (9,4) | 0,67 (9,4) |
| 4,0 | 0,73 (9,7) | 0,83 (10,1) | 0,92 (10,6) |

Les valeurs à 2,5 bar sont **identiques** à celles du catalogue Aqua Plus déjà
relevé dans `appli/arrosage-catalogue.js` : le relevé est juste.

Ce que ça change sur 2 m³/h, au débit seul (2 × 0,85 = 1,70 m³/h, la marge de
l'appli), têtes à 2,5 bar :

| Buse | Têtes au plus |
|---|---|
| 0,75 | 10 |
| 1,0 | 8 |
| 1,5 | 5 |
| 2,0 | 4 |
| 3,0 | 2 |
| 4,0 | 2 |

Une règle « 4 Rain Bird 3500 » appliquée à une buse 0,75 en ferait poser 4 là
où 10 tiennent ; appliquée à une buse 4,0, elle en ferait poser 4 là où 2
seulement se lèvent. **C'est le couple buse et pression qui compte, jamais le
corps.**

## 3. Pourquoi 4 et pas 5 : la marge

5 × 400 L/h = 2 000 L/h, soit **100 %** de ce que donne le seau. Personne ne
dimensionne là : le seau se remplit robinet grand ouvert, sans contre-pression ;
quand les arroseurs travaillent à 2 ou 3 bar, la même source donne moins. Le
fournisseur garde donc une marge, environ 80 % (1,6 ÷ 0,4 = 4).

| Qui | La marge | Où elle se prend |
|---|---|---|
| le fournisseur | environ 80 % | sur le débit, par réseau |
| **l'appli** | **85 %** (`MARGE`, `calcul.js`) | sur le seau, par réseau |
| Rain Bird, page grand public | aucune écrite | son exemple charge 9,33 GPM sur 10, soit 93 % |
| Rain Bird, manuel professionnel | en amont | le débit disponible est le plus petit de trois règles (75 % du débit sûr du compteur, 10 % de la pression perdue dans le compteur, vitesse dans le branchement), puis les réseaux vont jusqu'à 100 % de ce chiffre |

**Le calcul de l'appli sur son cas exact** (2 m³/h, 3 bar au compteur, 3504
buse 2,0 imposée, pelouse de 30 × 24) : **4 têtes par réseau**, comme le
fournisseur. Elles reçoivent 2,05 bar après les pertes, donc boivent 0,35 m³/h
chacune (1,40 m³/h par réseau, sous la limite de 1,70).

## 4. « Plus de m³/h, plus de têtes » : vrai jusqu'au plafond du tuyau

Même pelouse, même buse, réseaux en Ø25, le calcul de l'appli joué le
29 novembre 2026 :

| Source | Pression | Têtes par réseau | Réseaux | Ce qui limite |
|---|---|---|---|---|
| 2 m³/h | 3 bar | 4 | 5 | le débit |
| 3 m³/h | 3 bar | 5 | 4 | la pression au bout |
| 4 m³/h | 3 bar | **5** | 4 | la pression au bout |
| 2 m³/h | 2,5 bar | 5 | 6 | le débit, têtes moins gourmandes à basse pression |

**De 3 à 4 m³/h, pas une tête de plus.** La perte de charge croît comme le
débit puissance 1,85 : deux fois plus d'eau dans le même tuyau, c'est 3,6 fois
plus de perte. Passé un certain débit, c'est la pression au dernier arroseur
qui décide, plus la source. Pour aller plus loin, il faut un réseau en Ø32 (son
choix, réseau par réseau) ou plus de pression.

Dernière ligne : **moins de pression peut mettre plus de têtes sur un réseau**
(chacune boit moins), mais elles portent moins loin, donc il en faut plus en
tout (6 réseaux au lieu de 5). La règle du fournisseur ne voit pas ce cas.

## 5. Ce que Rain Bird dit de la vitesse, et l'écart avec l'appli

Manuel de conception Rain Bird, p. 6 : *« The industry has established 5 ft/s
(1,5 m/s) as an acceptable maximum velocity. Velocities less than 5 ft/s
(1,5 m/s) are less likely to cause damaging surge pressures. »* Sa fiche
« water supply » ajoute que ce chiffre convient au tuyau plastique, et ne
tolère 2,3 m/s que pour le branchement métallique.

| | En Ø25 (19 mm de passage) |
|---|---|
| à 1,5 m/s, règle Rain Bird | 1,53 m³/h, soit 4 têtes de buse 2,0 à 0,38 m³/h |
| l'appli depuis le 16 octobre 2026 | jusqu'à 1,92 m³/h (5 têtes à 0,38), soit **1,9 m/s** |

Ce plafond avait été retiré le 16 octobre 2026, sur sa décision (*« je ne veux
pas que tu brides les réseaux »*). **Il est rétabli le 29 novembre 2026, sur sa
réponse « Remet le plafond »** (`ARCHITECTURE.md` §612). C'est lui qui borne
« plus de m³/h, plus de têtes » : en Ø25, un réseau ne passe jamais 1,53 m³/h,
quelle que soit la source.

Avec le plafond, le calcul de l'appli rend, sur la même pelouse de 30 × 24 en
3504 buse 2,0 :

| Source | Pression | Têtes par réseau | Réseaux |
|---|---|---|---|
| 2, 3 ou 4 m³/h | 3 bar | 4 | 5 |
| 4 m³/h | 4 bar | 3 | 7 |
| 4 m³/h | 4 bar, un réseau en Ø32 | 6 sur lui, 3 sur les autres | 6 |

À 4 bar, chaque tête boit plus (0,44 m³/h) : il en tient moins dans 1,53.

**Le plafond borne le débit d'un réseau, quel que soit le modèle.** Une 5000
se pose en Ø25 comme une 3500, en moins d'exemplaires par réseau (5000 Plus
buse 1,0 u+ : 6 ; buse 2,0 u+ : 3 ; buse 3,0 Portée+ : 1, à 2,5 bar).

## 6. Ce que le tableau officiel apprend en plus

- **La loi du débit de l'appli tombe juste.** Elle corrige le débit d'une buse
  par la racine de la pression : 0,39 à 2,5 bar donne 0,35 à 2 bar (tableau :
  0,34) et 0,43 à 3 bar (tableau : 0,43).
- **La portée, elle, est sous-estimée sous 2,5 bar.** Le tableau garde 8,2 m
  pour la buse 2,0 de 1,7 à 3 bar ; l'estimation de l'appli (portée selon la
  racine cubique de la pression) donne environ 7,2 m à 1,7 bar. C'est le sens
  sûr, mais il peut ajouter des têtes. Remplacer l'estimation par le tableau
  officiel suivrait sa règle (« aucune valeur ne se devine ») ; ce n'est pas
  demandé, donc pas fait.

## 7. Ce qui n'a pas pu être lu ici

Le réseau de cet environnement refuse le site de Hunter (son guide de
conception en français), Castorama et les catalogues hébergés chez Shopify. Les
sources lues sont toutes de Rain Bird ; aucune ne contredit le fournisseur sur
la méthode.

**Observé en passant, à vérifier** (confiance faible) : à 4 m³/h et 4 bar, le
calcul a rendu 4 réseaux de 6, 6, 7 et 1 tête pour 20 têtes. Si 7 têtes
tiennent sur un réseau, 3 réseaux de 7, 7 et 6 seraient possibles ; la
géométrie de la pelouse l'interdit peut-être. Rien n'a été modifié.

## 8. À 2 m³/h mesurés à 2,5 bar : le Ø25 et le Ø32 côte à côte

Sa demande du 29 novembre 2026, pour la montrer à son fournisseur
(https://claude.ai/artifact/KtZtHbVFtc12Fb7g3xVEGK). **En Ø25, c'est le tuyau
qui limite** : 1,53 m³/h, sous les 1,70 que la source permet (2 × 0,85). **En
Ø32, c'est la source** : le tuyau passerait 2,87 m³/h, mais la mesure n'en
donne que 2. Il pensait d'abord que le Ø32 portait 2,87 ; corrigé avec lui.

| Buse (2,5 bar) | L/h | Ø25 | Ø32 |
|---|---|---|---|
| 3504 buse 0,75 | 160 | 9 | 10 |
| 3504 buse 1,0 | 210 | 7 | 8 |
| 3504 buse 1,5 | 300 | 5 | 5 |
| 3504 buse 2,0 | 390 | 3 | 4 |
| 3504 buse 3,0 | 600 | 2 | 2 |
| 3504 buse 4,0 | 830 | 1 | 2 |
| 5000 Plus buse 1,0 u+ | 220 | 6 | 7 |
| 5000 Plus buse 1,5 u+ | 280 | 5 | 6 |
| 5000 Plus buse 2,0 u+ | 450 | 3 | 3 |
| 5000 Plus buse 3,0 u+ | 710 | 2 | 2 |
| 5000 Plus buse 1,5 Portée+ | 390 | 3 | 4 |
| 5000 Plus buse 3,0 Portée+ | 920 | 1 | 1 |
| 5000 Plus buse 6,0 Portée+ | 1 360 | 1 | 1 |

Le « 4 Rain Bird 3500 sur 2 m³/h » du fournisseur est la colonne Ø32 : il ne
compte pas les 1,5 m/s du Ø25, ou son tube a une paroi plus fine que le
25 × 3,0 du patron.

## Sources

- Rain Bird, *How many sprinklers can be used per zone or valve?*,
  https://www.rainbird.com/homeowners/how-many-sprinklers-can-be-used-zone-or-valve
- Rain Bird, *Irrigation Design Tip: Determining Water Supply Requirements*,
  https://www.rainbird.com/irrigation-design-tip-water-supply
- Rain Bird France, *Conseil de conception*,
  https://www.rainbird.com/fr/agence/conseil-conception-arrosage-identification-vanne-programmateur
- Rain Bird, *3500 Nozzle Performance*, tableau métrique,
  https://www.rainbird.com/sites/default/files/media/documents/2018-02/chart_3500.pdf
- Rain Bird, *Landscape Irrigation Design Manual* (p. 6, 27 et 28, 55),
  https://www.rainbird.com/media/4214
