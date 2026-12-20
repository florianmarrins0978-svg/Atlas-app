# Les acomptes : Terminés et le quatrième, la planche

**Le 20 décembre 2026.** Un lot de planche : rien n'est codé dans `src/`
(`CLAUDE.md` §3 bis). Niveau 1 (`npm run niveau` : « rien qui s'exécute »).

**La planche :**
`https://florianmarrins0978-svg.github.io/Atlas-app/soignee/acomptes-termines-et-quatrieme.html`

## La demande

> « Le 4eme accompte pq il est pas fait ?
>
> Pq tu la bloque ? Elle doit rentrer au relevé de tva et son justificatif c'est l'acompte
>
> Non pour la batterie
>
> 2 oui met les 4 tuiles ici aussi
>
> 3 oui dessine
> 4 et pourquoi le justificatif ne peux pas être laccompte du devis numéro machin »

Cette planche répond au « 3 oui dessine » (où vit « Les acomptes » d'un
chantier déjà rangé dans Terminés) et au « Le 4eme accompte pq il est pas
fait ? ». Le « 2 » est codé (`docs/lot-acquittee-brouillon.md`) ; la TVA et
le justificatif sont la vague 2 (`TODO.md`).

## Ce qui se passe aujourd'hui, lu dans le code

| Point | Ce que fait l'appli | Où |
|---|---|---|
| un chantier dans Terminés | sa ligne mène à sa facture, tant qu'elle n'est pas émise ; avant « Créer la facture », la page ne montre que ce bouton | `src/app/termines/ListeTermines.tsx:823` (sur `main` et sur `lot/acomptes-notes`) ; vu sur l'écran figé |
| « Les acomptes » d'un chantier | dans la feuille du chantier, au planning, et nulle part ailleurs | `src/app/planning/AcomptesDuChantier.tsx`, monté par `PortesDuChantier.tsx` (sur `lot/acomptes-notes`, pas encore sur `main`) |
| le quatrième acompte du devis | refusé : chaque acompte porte le nom de son moment, et il n'y en a que trois ; « Ajouter un acompte » disparaît au troisième | `MOMENTS_ACOMPTE` et `ACOMPTES_MAX`, `src/lib/acomptes-devis.ts:51` et `:54` ; `acompteSuivantPropose`, `:259` ; la base : `CHECK ("rang" BETWEEN 1 AND 3)`, `drizzle/0088_acomptes_devis.sql:48` |
| la phrase imprimée sous les notes | « Mode de règlement : 30 % à la signature, … », puis un « Montant à régler » par moment | `phrasesAcomptes`, `src/lib/acomptes-devis.ts:193` ; lue sur l'écran figé |

## Ce que la planche propose

Cinq étapes, sur ses vrais écrans figés (`appli/scripts/acomptes-termines-et-quatrieme/figer.mjs`, joué sur le code de `lot/acomptes-notes`) :

1. **Terminés.** Le chantier passé, « À facturer ». Un appui ouvre sa facture.
2. **Sa facture.** Avant « Créer la facture », la même pièce qu'au planning :
   « Les acomptes » et leur total, chaque acompte noté, « Noter un acompte »
   avec la vraie feuille du moyen (montant, jour, quatre tuiles). Sans
   montant, une tuile ne note rien. « Créer la facture » ouvre la vraie
   facture née, ses acomptes notés cochés, le net à payer qui en tient compte.
3. **4e acompte A, le même mot.** Le quatrième reprend « à l'avancement » ; le
   taux les distingue. La phrase imprimée : « 75 % puis 90 % à
   l'avancement », et « Montant à régler à l'avancement, 90 % ».
4. **B, son mot à lui.** La feuille « Un acompte » demande « Versé » et une
   case (« à la pose des fenêtres »). Vide, elle refuse. La phrase imprimée
   reprend son mot.
5. **C, une date.** La même case, en calendrier : « Acompte au 15 mars ».

Dans les trois, « Ajouter un acompte » reste offert après trois, la croix
retire le quatrième, et le reste à régler suit (199,08 € après 90 %).

## Ce que ça demanderait au code, selon son choix

| | |
|---|---|
| Terminés | monter `AcomptesDuChantier` sur la page de la facture tant qu'elle n'est pas créée ; aucune donnée neuve, les acomptes notés existent déjà sur `lot/acomptes-notes` |
| A | lever `ACOMPTES_MAX` et le `CHECK` de la migration 0088 (une migration neuve qui le remplace) ; le nom d'un acompte au delà du troisième reprend le dernier moment, et la phrase imprimée regroupe les taux d'un même moment |
| B ou C | la même levée, plus une colonne neuve sur `acomptes_devis` (son mot, ou sa date), nullable, en deux temps (`.claude/rules/deployment-safety.md`) ; un acompte sans mot garde son moment |
| les trois | le PDF du devis, la page publique du client et la facture qui reprend l'échéancier lisent le même nom (`phrasesAcomptes`) : une seule fonction à changer |

## Ce que la correction a supprimé

Dans `src/`, rien : c'est une planche, qui ne remplace rien.

## Fait autrement, ou refusé

| | Pourquoi |
|---|---|
| les noms de l'amorce (« Reprise de toiture », M. Faucher) | renommer le chantier dans la base ne suivait pas : la facture reprend le client du devis envoyé, la planche aurait changé de nom en route |
| deux acomptes de 600 € et 400 € | un premier essai à 1 500 € et 1 500 € dépassait le total du devis (1 990,80 €) : la facture née s'affichait acquittée, net à payer 0 €. Ce que ça révèle est dans « Ce qui reste ouvert » |
| un quatrième à 90 % | c'est le taux cumulé que la case propose après 75 % ; un autre se tape |
| la ligne longue de B passe sous la croix | c'est ce que fait la vraie ligne avec un mot long (`LigneAcompte.tsx`, une rangée qui passe à la ligne) ; la planche ne l'embellit pas |
| le calendrier de C en anglais sur l'image d'essai | le navigateur d'essai parle anglais ; sur son téléphone, le calendrier est le sien |

## Les contrôles

| Contrôle | Résultat |
|---|---|
| `node appli/scripts/acomptes-termines-et-quatrieme/parcourir.mjs`, à 390 px | chaque geste répond : la ligne de Terminés, replier et déplier « Les acomptes », un acompte noté touché, « Noter un acompte », une tuile sans montant (refusée), 800 € en espèces au 18/12 (ajouté, total 1 800,00 €), Annuler, Refermer, Échap, « Créer la facture » ; pour A, B, C : ajouter, valider vide (B et C refusent), valider, la croix, Annuler. Erreurs de la page : aucune. Gestes sans mot : 0 |
| `npx tsx scripts/test-aucun-tiret.ts` | vert |
| `npx tsx scripts/test-aucune-fleche.ts` | vert |
| `npx tsx scripts/test-nom-cause.ts` | vert |
| `npx tsx scripts/test-une-seule-recherche.ts` | vert |

## Ce qui reste ouvert

| | Qui tranche |
|---|---|
| A, B ou C pour le quatrième acompte | lui |
| « Les acomptes » sur la facture à créer, dans Terminés | lui |
| **des acomptes notés au chantier peuvent dépasser le devis** : la saisie ne compare à rien (`noterSurLeChantier`, `src/server/repositories/paiements-facture.ts:930`, sur `lot/acomptes-notes`), la facture née s'affiche « Facture acquittée », net à payer 0 €, et seul l'envoi refuse (`src/server/repositories/factures.ts:2702`). Vu en figeant la planche | lui : refuser au delà du devis accepté, ou prévenir sans refuser (une facture peut dépasser son devis) |
| la TVA d'un acompte reçu, et son justificatif « l'acompte du devis n° … » | sa décision est prise ; pour un client professionnel, la loi demande une facture d'acompte (CGI art. 289) : à lui de dire s'il en a |
