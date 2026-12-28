# Planche : le prix d'achat et sa TVA

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| « Noter aussi la TVA que je vais payer quelque part » : c'est possible ? | **oui, mais rien ne la garde aujourd'hui** : un prix d'achat n'a qu'un prix hors taxes en base, et la lecture d'un devis ne demande que lui | `src/server/db/schema.ts:5108` (`prix_ht`, seule colonne de prix de `prix_achat`) ; `src/server/ai/services/lire-devis-fournisseur.ts:34` (« prix_unitaire_ht : le prix unitaire HORS TAXES imprimé ») |
| « L'appli prend le prix HT » | **vrai** : le devis dicté, le devis complet et la main d'œuvre d'un partenaire partent du hors taxes, multiplié par la marge | `prixDepuisAchat`, `src/lib/prix-achat.ts:369` (`new Decimal(c.prixHt).times(quantite)`) ; eux deux tiennent tout le chiffrage depuis un achat : `grep -rln "prixDepuisAchat\|prixDUneLigneDictee" src`, 9 fichiers |
| « Il faut prendre le prix TTC » | **vrai en franchise de TVA, faux pour une entreprise qui la récupère.** En franchise, la TVA payée au fournisseur ne se déduit pas : elle fait partie de ce que l'achat coûte. Une entreprise soumise à la TVA la récupère : son coût est le hors taxes. L'appli connaît ce réglage (« Votre TVA », Mon entreprise) et ne s'en sert pas ici | `regimeTva`, `src/server/db/schema.ts:222` ; non renseigné, il vaut « soumise » (`src/app/reglages/identite/page.tsx:97`) |
| Le taux de chaque ligne | **imprimé sur son devis** (20 % sur les bûches, 5,5 % sur les sapins) : il se lit avec la ligne, comme le prix. Une étiquette n'en imprime aucun, un prix tapé non plus : ils le demandent | sa photo du devis du 28 décembre 2026 (gardée hors du dépôt, qui est public) |
| La planche | **faite** sur la vraie fiche d'un fournisseur et la vraie liste : « Ses prix » (aujourd'hui, et le hors taxes puis le TTC), « Donner sa TVA » (la feuille d'un prix touché, et l'étiquette lue), « Une étiquette depuis la liste » (aujourd'hui, et le choix du fournisseur puis le prix) | `appli/soignee/tva-du-prix-d-achat.html` |

## La demande

> D'ailleurs j'ai envoyer ça ça a marcher mais je me demande si on peux pas noter aussi la tva que je vais payer qlq part ?
> On peut marquer le prix ht puis le prix avec la tva que je vais payer
> Et quand on la note dans le devis on note le prix ttc direct
> Et d'ailleurs il faut noter prendre le prix ttc lappli prend le prix ht

Et, le même jour, sur la photo de l'étiquette du photinia : *« Peux importe par quelle porte je passe il doit pouvoir reconnaître et enregistrer un devis une étiquette »*.

## Ce qui a été fait autrement que prévu, et pourquoi

- **Une planche, pas de code** pour l'affichage et le geste : c'est une demande d'apparence sur un écran existant, elle se dessine d'abord (`CLAUDE.md` §3 bis).
- **Le prix du devis client en franchise n'est pas dessiné** : il ne change pas l'écran du devis, seulement le montant et la phrase sous la ligne (« Acheté 18,99 € TTC chez… »). La question qu'il pose (un prix sans TVA connue) se tranche ci-dessous.
- **« Sans TVA » à côté de 5,5, 10 et 20 %** : un fournisseur en franchise, ou une sous-traitance autoliquidée, facture sans TVA. Le TTC est alors le hors taxes.
- **Le taux n'est jamais deviné** : une plante n'est pas toujours à 10 %, et le dépôt n'invente pas une donnée (`CLAUDE.md` §4). Sans taux, la ligne dit « TVA à donner ».

## Ce qui est vrai, ce qui est inventé

La fiche, ses feuilles et la liste sont les vraies, figées par `appli/scripts/tva-du-prix-d-achat/figer.mjs` sur le compte de démonstration, lecture par un faux modèle (`scripts/eprouver-etiquette-importee.mts` dit pourquoi). Les fournisseurs (Ferme des Coteaux, Pépinière du Val), le devis « Sapins de Noël » et les prix sont inventés ; les taux sont ceux de son devis. Refaire la planche : `DATABASE_URL=… npx tsx appli/scripts/tva-du-prix-d-achat/figer.mjs <dossier>`, puis `node appli/scripts/tva-du-prix-d-achat/composer.mjs <dossier> appli/soignee/tva-du-prix-d-achat.html`.

## Les contrôles

- `node scripts/planche-figee/parcourir.mjs` sur la planche : 15 gestes (chaque sujet, chaque variante, une ligne touchée, un taux choisi, « Enregistrer », « Annuler », les deux boutons de l'étiquette, « Un nouveau fournisseur », un fournisseur choisi), chaque état attendu atteint, « gestes sans mot ni réponse : 0 », aucune erreur. Chaque état regardé à 390 px.
- Tout touché, bouton par bouton, dans chacun des 7 états (`toucherTout`, `appli/scripts/_toucher-tout.mjs`) : 68 boutons touchés, et les 4 taux de chacune des 3 feuilles (12), qui changent la ligne sous la case (24 € : 25,32, 26,40, 28,80 € TTC, puis 24,00 € sans TVA). Trois passages : 0 muet, 0 erreur. Les boutons couverts (la liste sous la fiche, la fiche sous une feuille) ne se touchent pas chez lui non plus.
- Trouvé en touchant, corrigé avant publication : « Fermer » passait sous la phrase de l'étiquette ; « Retirer » plantait, la ligne portant la même marque que les boutons de taux (`data-taux`) ; la planche avait sa propre bulle en double de celle du cadre commun, et ses deux minuteries rendaient muet un bouton au hasard. Elle passe désormais par celle du cadre ; une ligne « sans TVA » le disait deux fois, le mot en trop est parti.
- `npm run niveau` : niveau 1, « rien qui s'exécute », aucun contrôle exigé.

## Ce que le lot a supprimé

Rien : une planche ajoute une page à regarder, elle ne compense rien dans le code.

## Ce qui reste ouvert, et qui le tranche

| Point | Qui |
|---|---|
| Le hors taxes puis le TTC sur chaque prix, et la feuille qui donne sa TVA : oui, ou autrement | lui |
| L'étiquette déposée depuis la liste : chez qui, puis son prix | lui |
| En franchise, un prix dont la TVA n'est pas connue (ses prix d'avant, une étiquette, un prix tapé) : A, la ligne de son devis reste « à chiffrer » jusqu'à ce qu'il la donne ; B, elle se chiffre au hors taxes et le dit | lui |
| Son réglage « Votre TVA » : franchise ou non. Le TTC ne devient son coût que s'il est en franchise | lui (Mon entreprise) |
| Puis le code : la colonne du taux (migration, nullable), la lecture du taux sur chaque ligne d'un devis, la règle du coût selon le réglage (`prixDepuisAchat`, le plan d'arrosage), les écrans | la session, une fois ses choix faits |

## La mesure

- trouvé par la revue : 0 (une planche ne passe pas la revue de code ; ses gestes sont joués par `parcourir.mjs`)
- trouvé par le patron après livraison : 0
