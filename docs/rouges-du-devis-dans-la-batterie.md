# Les deux rouges du devis dans la batterie

11 décembre 2026. Ta demande : *« Rejoue, vérifie bien ! Faut 0 erreur ! »*

Deux suites du devis tombaient dans les batteries et redevenaient vertes
jouées seules. Les deux causes sont trouvées et corrigées à la racine.
**Aucune des deux n'était un défaut du devis** : rien ne se perdait chez toi.

## 1. `test-devis-complet-e2e` : la ligne « pas enregistrée »

| | |
|---|---|
| Ce qu'elle disait | « La ligne n'a pas été enregistrée. 0 !== 1 », alors que l'écran montrait déjà 750,00 |
| Ce qui se passait | Le devis enregistre les cases d'une ligne **l'une après l'autre** (la ligne, puis la quantité, puis le prix). Le total, lui, s'affiche à l'instant. La suite lisait la base 900 ms après le prix, une seule fois |
| La preuve | Chaque envoi au serveur ralenti de 800 ms : la ligne arrive **entière en 3,5 s**, aucune case perdue. La suite d'origine tombe dans ces conditions, et dès le SIRET, une case plus haut : elle avait trois lectures trop précoces, pas une |
| La correction | La suite attend en base tout ce qu'elle affirme : l'en-tête (IBAN, SIRET et son drapeau), la ligne entière, les conditions avant de recharger la page. Plus aucune attente d'une durée fixe |
| Elle sait encore rougir | L'envoi du prix supprimé exprès : elle tombe, et nomme le coupable (« Prix unitaire : 0.00 ») |

## 2. `test-main-oeuvre-sur-une-ligne-e2e` : la carte qui ne vient pas

| | |
|---|---|
| Ce qu'elle disait | Soixante secondes à attendre la carte « main d'œuvre », dans chaque batterie |
| Ce qui se passait | Ta règle : après trois fois le même choix, la question ne se pose plus. Les suites d'avant répondent toutes « Répartis » sur le même compte de démonstration. À la troisième, la carte ne s'ouvrait plus |
| La preuve | Trois fois la suite « barre » (trois « Répartis »), puis celle-ci : **rouge**, exactement comme dans la batterie |
| La correction | Toute suite qui a besoin de la carte efface d'abord le choix retenu par le compte de démonstration. Une seule fonction pour les trois suites concernées (`scripts/_main-oeuvre-e2e.ts`) ; celle qui le faisait déjà à la main l'appelle aussi |
| Ta règle | inchangée : elle est juste, c'était la suite qui ne savait pas qu'elle existait |

## Ce qui a été vérifié

| | |
|---|---|
| Le devis, au calme | 5 passages sur 5 |
| Le devis, processeur saturé | 5 passages sur 5 |
| Le devis, envois ralentis | 5 sur 5 à 800 ms, 3 sur 3 à 1,5 s |
| La main d'œuvre, mémoire pleine | « barre » 4 sur 4, « sur une ligne » et « partenaires » verts |
| La batterie complète | **699 suites base sur 699, 242 navigateur sur 242**, types, lint, construction et connexion verts. Zéro erreur. Après la fusion de `main` (le forfait sur la facture), le rejeu de la rencontre : 700 sur 700, vert |

## Ce qui reste

Rien sur ces deux suites, sur `main` depuis le 11 décembre. Le produit n'a pas changé : rien à essayer chez toi.
