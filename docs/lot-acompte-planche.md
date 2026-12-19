# L'acompte se coche quand il est reçu : la planche

**Le 19 décembre 2026.** Un lot de planche : rien n'est codé dans `src/`
(`CLAUDE.md` §3 bis). Niveau 1 (`npm run niveau` : « rien qui s'exécute »).

**La planche :**
`https://florianmarrins0978-svg.github.io/Atlas-app/soignee/facture-acompte-a-cocher.html`

## La demande

> « Ensuite il faudrais que l'acompte soit décocher par défaut ! mais facilement recochable, si il a été payer ou si un virement a été reçu que lappli capte que c'est sur ce devis une fois que l'utilisateur la accepter il ce remet automatiquement »

Avec sa capture de l'écran « Facture » : « Règlements reçus », une ligne
« Acompte 30 %, 17/12/2026, chèque, 450,00 € », et le net à payer réduit
d'autant.

Puis, devant la première planche, le 19 décembre :

> « Fait qlqc de plus jolie pour choisir le mode de règlement »

## Ce qui se passe aujourd'hui, lu dans le code

| Point | Ce que fait l'appli | Où |
|---|---|---|
| d'où vient la ligne de sa capture | « Règlement reçu » pose l'acompte du devis **comme reçu dès l'appui** : daté du jour, en chèque, au montant d'office du devis. Rien ne la pose à la création de la facture | `src/app/chantiers/[id]/facture/ReglementsRecus.tsx:129-137` ; les seules écritures de `paiements_facture` : `src/server/repositories/paiements-facture.ts:303, 412, 599, 711` |
| où elle se lit | l'écran « Facture » montre les règlements sans pouvoir les toucher ; ils se corrigent sur « Modifier la facture » | `FactureClient.tsx:1308` (`fige`), `TravauxSupplementairesClient.tsx:1368` (`fige={false}`) |
| la banque | un virement n'est rapproché que d'une **facture partie** qui attend un reste : jamais d'un acompte de devis, ni d'une facture en brouillon | `src/server/banque/questions.ts:18-26`, `src/lib/rapprochement-bancaire.ts:1-30` |

## Ce que la planche propose

Quatre états, sur ses vrais écrans figés (`appli/scripts/facture-acompte-a-cocher/figer.mjs`) :

1. **La facture.** Chaque acompte du devis arrive dans « Règlements reçus »,
   **décoché** : un rond vide, « à la signature » sous son nom, rien dans la
   colonne du moyen, et le net à payer reste entier. Un appui sur le rond
   demande le moyen ; un moyen touché se remplit, le coche, le date du jour,
   et le net baisse. Un second appui le décoche. Le moyen se choisit sur
   quatre tuiles, chacune avec son dessin (chèque, banque, billet, carte), en
   deux formes à comparer :
   - **A, la feuille** : elle monte du bas, la coquille de `BottomSheet.tsx:19-28`
     (voile, coins arrondis, poignée « Refermer »), avec « Acompte 30 % » en
     titre, « 573,12 €, reçu aujourd'hui » dessous, quatre grandes tuiles en
     carré et « Annuler ». Défaut : elle cache la ligne qu'elle coche.
   - **B, sous la ligne** : quatre tuiles en rangée s'ouvrent sous l'acompte,
     à sa place ; un second appui sur le rond la referme. Défaut : des tuiles
     plus petites.
2. **Un virement arrive.** La vraie carte « Virement reçu » de l'accueil
   demande : « C'est l'acompte 30 % du devis n° 2026-000035 ? ». « Oui » la
   remplace par sa réponse, avec « Annuler ». « Non » range la carte.
3. **Après « Oui ».** Sur la facture, l'acompte est coché tout seul : virement,
   le jour du virement, le net à payer baissé.

## Ce que la correction a supprimé

Dans `src/`, rien : c'est une planche. Ce qu'un lot codé supprimerait, s'il
la choisit : l'acompte posé comme reçu par « Règlement reçu »
(`ReglementsRecus.tsx:132-136`).

Dans la planche, pour sa seconde demande : le choix du moyen copié des
pastilles de « Facture acquittée » (`ReglementsRecus.tsx:410-428`), son
figeage (l'étape « moyen » de `figer.mjs`, sur une facture partie) et sa
donnée `moyen.json`. Les tuiles le remplacent.

## Fait autrement, ou refusé

| | Pourquoi |
|---|---|
| un seul dessin pour la case, deux pour le moyen | son mot est « décoché » et « recochable » : une case à cocher. Le rond reprend celui de « Lier en un forfait » (`appli/scripts/devis-lier-en-forfait/composer.mjs`). Le moyen, lui, a deux places possibles (par dessus, ou sur place), d'où A et B |
| le chèque et le billet dessinés dans la planche | `IconeTrait.tsx` a `banque` et `carte`, ni chèque ni billet. Les deux neufs suivent son trait (24 de côté, 1,75, bouts ronds) ; ils iraient dans `IconeTrait.tsx` si la planche est choisie |
| la tuile choisie se remplit un quart de seconde avant que la ligne se coche | le temps de voir son choix pris. Dans la planche seulement ; le code le ferait par la transition, sans minuterie (`CLAUDE.md` §4 quater) |
| la carte de l'accueil vient du premier figeage | rejoué après le premier « Oui », le figeage n'a plus fait de carte pour le second virement d'essai (960 € sur une facture partie de 960 €, aucun règlement) : la cause n'est pas vérifiée. Les deux images de l'accueil sont celles du premier passage, sur le même code et la même base |
| l'accrochage du défilement coupé sur l'accueil de la planche | la tête de la planche donne au fil de l'accueil un cadre de 584 px au lieu de 281 : l'accrochage y recalait la carte sous « Créer un devis » (mesuré : 184 px, même remis à 0). Coupé dans cette planche seulement, commentaire dans son `composer.mjs` |

## Les contrôles

| Contrôle | Résultat |
|---|---|
| `npm run niveau` | niveau 1, aucun contrôle exigé |
| `node scripts/planche-figee/parcourir.mjs …` : 37 gestes (A : le rond, la poignée, « Annuler », chacune des quatre tuiles puis décocher ; B : le rond qui ouvre et referme, chacune des quatre tuiles puis décocher ; l'accueil : « Oui », « Annuler », « Non » ; après « Oui » : décocher, recocher) | chaque geste répond, 0 erreur ; 1 bouton sans mot : le voile de l'accueil, invisible et `aria-hidden` |
| un script à part (scratchpad, `voile.mjs`) : un appui sur le voile, un appui dans la feuille hors des tuiles, Échap sur A et sur B | le voile referme sans cocher ; l'appui dans la feuille la laisse ouverte ; Échap referme A et B |
| les images regardées | la feuille ouverte, la rangée ouverte, la ligne cochée en chèque (net 1 337,28 €) : rien de coupé à 390 px |
| `npx tsx scripts/test-aucun-tiret.ts`, `test-aucune-fleche.ts`, `test-nom-cause.ts` | verts |
| la revue indépendante | pas jouée : elle se fait par lot de code (`CLAUDE.md`, la première règle, point 5) ; elle viendra avec le lot qui code son choix |

## Ce qui reste ouvert, et qui le tranche

| Question | Qui |
|---|---|
| ce dessin lui va-t-il ? | lui |
| le moyen : A (la feuille) ou B (sous la ligne) ? | lui |
| le moyen : le demander à chaque coche (la planche), ou cocher en virement d'office ? | lui |
| un acompte payé **avant** que la facture existe : le noter sur le devis, pour qu'il arrive coché sur la facture. C'est une colonne neuve (deux temps, `.claude/rules/deployment-safety.md`) | lot codé, après son choix |
| la banque relie aujourd'hui un virement à une facture partie seulement : la relier à l'acompte d'un devis signé est une règle neuve de `rapprochement-bancaire.ts` | lot codé, après son choix |
| « Règlement reçu » reste pour ce qui n'est pas un acompte du devis (le solde, des arrhes) : il ne proposerait plus le montant d'un acompte | lot codé |
