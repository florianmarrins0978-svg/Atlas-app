# Planche : la TVA d'une vente de biens, dans Mon entreprise

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| La TVA d'une vente de biens est due à la livraison, ou à l'encaissement d'un acompte s'il vient avant | **vrai** | CGI, art. 269, 1-a et 2-a. Les acomptes sur une vente de biens rendent la TVA exigible depuis le 1er janvier 2023 (loi de finances pour 2022, art. 30 ; BOI-TVA-BASE-20-10). Confiance haute sur la règle ; le paragraphe exact du BOFiP a été lu dans les résultats de recherche, pas sur la page entière |
| L'option pour les débits ne vaut que pour des prestations | **vrai** | CGI, art. 269, 2-c ; ann. II, art. 242 nonies A, I-11° bis, mot pour mot : « Lorsque le prestataire a opté pour le paiement de la taxe d'après les débits » ; BOI-TVA-BASE-20-50-10 |
| Chez qui répond « Des ventes de biens », Mon entreprise propose encore « Le mois où mon client me paie » | **vrai** | `src/app/reglages/ExigibiliteTva.tsx`, `OPTIONS` : les deux lignes pour tous ; le composant ne lit pas « Vous facturez » (`grep -n "ceQueVousFacturez" src/app/reglages/ExigibiliteTva.tsx` : rien) |
| Le relevé compte toutes les factures sur un seul régime | **vrai** | `exigibiliteDe` (`src/server/repositories/paiements-facture.ts`) rend le réglage de l'entreprise, lu par le relevé (`grep -n "exigibiliteDe(ctx)" src/server/repositories/factures.ts` : 2 lectures) ; le dossier comptable lit la même colonne (`src/server/dossier-comptable.ts`, `tvaExigibilite`) |
| La planche : deux façons de le dire, sur le vrai écran figé | **faite** | `appli/soignee/tva-d-une-vente.html` |

## La demande

> Écoute, on fait tout avant de jouer une batterie. Donc faisons toutes les corrections et les planches.

La trouvaille 8 de la revue indépendante du lot « Ce que vous facturez » (`docs/lot-ce-que-vous-facturez.md`, sur la branche `claude/relaxed-noether-61oz7k`) : un artisan qui répond « Des ventes de biens » garde un choix que la loi a déjà tranché pour lui, et son relevé compterait la TVA d'une vente au paiement.

## Ce qui est vrai, ce qui est inventé

L'écran est le vrai « Mon entreprise » du compte de démonstration, figé par `appli/scripts/tva-d-une-vente/figer.mjs` sur le code du lot « Ce que vous facturez » : sa carte « Vous facturez » est codée sur la branche, **pas encore dans son appli**. « Vous facturez » y est touché à l'écran (« Des ventes de biens », puis « Les deux »), puis rendu à « Des prestations ». Rien d'inventé : ni nom ni montant ajouté. Seuls changent :

- **A** : « Je reverse ma TVA aux impôts » garde une seule ligne, cochée, qui ne se change pas : « Le mois de la facture », et dessous « Ou celui de l'acompte, s'il est payé avant ». La plage dorée qui compare les deux régimes et la phrase du comptable partent : il n'y a plus de choix ;
- **B** : la question part entière ;
- **Les deux** : les mêmes lignes, le titre devient « Je reverse la TVA de mes prestations ».

Refaire la planche : `bash appli/scripts/tva-d-une-vente/fabriquer.sh <dossier>`, le serveur sur le code du lot.

## Ce que le choix changera dans le code

Pour la session qui codera, une fois son choix fait :

- une règle pure dans `src/lib/` : le mois où la TVA d'une facture est due suit sa catégorie, figée à l'émission (`categorieOperations`, migration 0262 du lot) : une vente de biens, le mois de la facture ou de l'acompte encaissé avant ; des prestations ou les deux, le réglage ;
- le relevé, la plage dorée et le dossier comptable la lisent, au lieu du seul réglage ;
- l'écran : A, `ExigibiliteTva` reçoit la réponse de « Vous facturez » et ne montre qu'une ligne ; B, il n'est pas monté ; « Les deux », son titre.

## Les contrôles

- `node scripts/planche-figee/parcourir.mjs` sur la planche : 12 gestes (les trois variantes de « Des ventes de biens », les deux de « Les deux », chaque rangée de « Vous facturez » et de « Je reverse ma TVA » touchée, les deux étapes), « gestes sans mot ni réponse : 0 », aucune erreur ; chaque état regardé à 390 px. La ligne fixe de A dit sa phrase (vérifié à part : « Une vente : la loi ne laisse pas le choix. »).

## Les chiffres

- `npx tsx scripts/test-assembler-site.ts`, `test-pages-servies-reprise`, `test-aucune-fleche`, `test-nom-cause`, `test-garde-tirets`, `test-todo-sans-titre-menteur` : 6 verts sur 6.
- `scripts/garde-tirets.mjs` sur chaque fichier écrit (ce document, `appli/essais.html`, `TODO.md`, `CHANGELOG.md`, `composer.mjs`) : rien refusé.

## Ce que le lot a supprimé

Rien : une planche ajoute une page à regarder, elle ne compense rien dans le code.

## Ce qui reste ouvert, et qui le tranche

| Point | Qui |
|---|---|
| A ou B ; le titre de « Les deux ». A recommandée : il lit quand sa TVA est due, sans choix à faire | **tranché le 27 décembre 2026** : *« Sur la planche précédente la À aussi »* ; codé sur la branche `claude/relaxed-noether-61oz7k` (`docs/lot-ce-que-vous-facturez.md`) |
| Une facture « Les deux » porte une vente et des prestations : la catégorie est celle de la facture, pas de chaque ligne, et la planche la compte sur le réglage, comme des prestations. Si ses ventes comptent, une ligne par nature : à voir avec sa comptable | lui, avec sa comptable |
| Un acompte de vente encaissé sans facture d'acompte : le relevé le compterait au mois de la facture finale | **vérifié, il ne le fait pas** : un acompte reçu avant sa facture fige sa TVA et entre au relevé le jour reçu, sous les deux régimes (`entreeDeLAcompte`, migration 0255) ; le cas « une vente aux encaissements entre au relevé le mois de sa facture, l'acompte reçu avant le sien » de `scripts/test-exigibilite-tva.ts` |

## La mesure

- trouvé par la revue : 0 (lot de niveau 1, sans revue)
- trouvé par le patron après livraison : 0
