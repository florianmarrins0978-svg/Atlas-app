# Sans banque, la suite : tes cinq choix codés

21 décembre 2026. Tes cinq choix sur la planche « Sans banque, la suite »
(`appli/soignee/sans-banque-suite.html`), codés dans le lot « dossier sans
banque ». Niveau 3 (migrations 0247 et 0248, la TVA). Rien n'est sur `main`
avant la batterie unique que tu as demandée.

## Le verdict

| | Verdict | Ce que la correction a supprimé | Fichier |
|---|---|---|---|
| Payé par (A) | **Codé** : sous chaque ticket de Ma TVA qui ne dit pas comment il a été payé, les quatre boutons verts. Un appui, la question part, le dossier écrit le paiement. Jamais sous un ticket qu'une ligne de banque paie, ni sous un ticket d'un dossier arrêté, sauf rejeté (il revient alors « corrigé » à ta comptable) | le dessin de « Payé par » écrit dans la feuille de l'achat : un seul composant pour la feuille et pour le ticket (`PayePar.tsx`) | `src/app/termines/tva/PayeParDuTicket.tsx`, `src/server/repositories/achats-tva.ts` |
| Autre (ma proposition) | **Codé** : sans banque, un ticket entré seul se range d'un appui sur le relevé, comme une ligne de banque ; « Reprendre celle que dit la pièce » le rend au 471. Le FEC écrit le compte choisi | le drapeau `modifiable` qui interdisait de ranger un ticket seul | `drizzle/0247_categorie_d_un_ticket.sql`, `src/app/termines/comptable/[periode]/Releve.tsx` |
| Apport (B) | **Codé** : la ligne d'un achat en espèces plus gros que la caisse dit « dont un apport personnel de … », et l'apport a sa ligne à la page des apports. Sans banque, le PDF ne parle plus de banque | rien n'avait à partir : le PDF ne disait pas l'apport | `src/server/pdf/dossier-comptable-pdf.ts` |
| Fournisseur (B) | **Codé** : une facture déposée sur la fiche d'un fournisseur, ses deux totaux lus, entre aux achats à son dépôt : Ma TVA (« Facture », sa TVA comptée), le dossier de sa date (601 pour un fournisseur, « Autre » pour un partenaire), le relevé. Sa ligne de banque, si elle arrive, la paie sans la recompter | l'ancien chemin qui proposait de joindre la facture à sa ligne quand un achat l'a déjà prise : la ligne paie l'achat | `src/lib/achat-tva.ts`, `src/server/repositories/fournisseurs-partenaires.ts`, `drizzle/0248_facture_d_un_fournisseur.sql` |
| Rejeter (ma proposition) | **Codé** : dans Mes dossiers, un ticket seul rejeté se reprend en photo ou se corrige (sa feuille rouverte sur ce qu'il avait écrit, la raison du rejet au-dessus), et revient « corrigé ». Il ne se propose plus de se relier à lui-même | les gestes d'une ligne de banque sur la carte d'un ticket | `src/app/termines/comptable/CarteARegarder.tsx`, `src/server/repositories/achats-tva.ts` |
| Une facture sans TVA (trouvé en vérifiant) | **Corrigé** : HT égal au TTC, une facture est autoliquidée (sous-traitance du bâtiment) ou d'un fournisseur en franchise, et ses totaux ne disent pas lequel. Elle n'entre plus d'office aux achats (elle se note dans Ma TVA, où l'autoliquidation se choisit) ; payée par la banque, le dossier dit « TVA à lire sur la pièce » au lieu d'une TVA de zéro dite sûre. Même chose pour des totaux qui se contredisent (HT nul ou au-dessus du TTC) | la garde écrite à côté dans `achatDeLaFacture` : la règle `tvaDeLaFacture` la porte seule, pour les deux chemins | `src/lib/achat-tva.ts` |

## La demande

> « Payé par la À
> Autre je choisis ce que tu as proposer
> Apport la B
> Fournisseur la B
> Rejeter je choisis ce que tu as proposé »

> « On jouera une seule batterie à la fin »

## Les inventaires

« La suite » se mesure depuis `ee9057bfe` (la fusion de `main` qui la précède) ; le lot entier, depuis `origin/main`.

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers de code de la suite (src, scripts, drizzle, appli) | `git diff --name-only ee9057bfe..HEAD -- src scripts drizzle appli \| wc -l` | 43 |
| migrations de la suite | `git diff --name-only ee9057bfe..HEAD -- drizzle/` | 2 (0247, 0248) |
| écrans atteints par le lot entier | `npm run niveau` (la ligne « Écrans atteints ») | 87 |
| modules touchés hors écrans | `git diff --name-only ee9057bfe..HEAD -- src \| grep -v "\.tsx$\|/page\.ts\|route\.ts"` | 16 |
| suites qui lisent un de ces modules (hors schéma) | `m=$(git diff --name-only ee9057bfe..HEAD -- src \| grep -v "\.tsx$\|/page\.ts\|route\.ts\|db/schema" \| sed -E "s#^src/##; s#\.ts$##" \| paste -sd"\|"); grep -lE "src/($m)(\.ts)?\"" scripts/test-*.ts` | 39 (37 base, 2 navigateur) |
| suites navigateur des écrans touchés | `ls scripts/test-*-e2e.ts \| xargs grep -l "termines/comptable\|/comptable/\|termines/tva\|reglages/fournisseurs"` | 30 |
| appelants de `motDuTicket` (le mot « Facture » ou « Ticket ») | `git grep -n "\bmotDuTicket(" -- src \| grep -v "function motDuTicket"` | 6 |
| appelants de `tvaDeLaFacture` | `git grep -n "\btvaDeLaFacture(" -- src \| grep -v "function tvaDeLaFacture"` | 2 (`montantsDeLaLigne`, `achatDeLaFacture`) |
| soustractions TTC moins HT d'une facture écrites ailleurs | `git grep -n -E 'totalTtc\)? ?- ?(Number\()?[a-zA-Z.]*totalHt\|ttc - [a-zA-Z.]*ht\b\|total_ttc - total_ht' -- src` | 1, la règle elle-même |
| appelants de `achatDeLaFacture` | `git grep -n "\bachatDeLaFacture(" -- src \| grep -v "function achatDeLaFacture"` | 2 (le dépôt, la pose des totaux) |
| appelants de `poserTotauxDuDevisRecu` | `git grep -n "\bposerTotauxDuDevisRecu(" -- src \| grep -v "function"` | 1 (le dépôt) |
| lecteurs de `facturesRecuesLibres` | `git grep -n "\bfacturesRecuesLibres(" -- src \| grep -v "function"` | 3 |
| lecteurs de `payeParADemander` | `git grep -n "\bpayeParADemander(" -- src \| grep -v "function"` | 2 (la liste de Ma TVA, le geste) |
| moyens d'effacer une facture déposée ou sa fiche | `git grep -n 'devisRecus' -- src \| grep -i 'delete'` et `git grep -n 'societesAchat' -- src/server \| grep -i 'delete'` | 0 : aucun geste ne retire une facture déposée ; l'achat né d'elle s'efface dans Ma TVA, et la facture redevient alors joignable à sa ligne |

**Les écrans regardés** (`npm run voir`, compte « Atelier Démo » de la base d'essai locale, serveur lancé par la commande que tu as permise) :

| Écran | Ce qu'il montre |
|---|---|
| `/termines/tva` | « Pépinière des Coteaux, 21 décembre. Facture. 1 250,00 € TTC, TVA récupérée 208,33 € », avec « Payé par » ; la Quincaillerie (sans moyen) avec « Payé par » ; Bricoman (payé par carte) sans |
| `/termines/comptable/2026-12` | « Facture Pépinière des Coteaux, Matériaux et plants, 601, Paiement non dit » ; « Ticket Bricoman, À classer, 471, Payé par carte » ; « Ticket Quincaillerie Moreau, 601, Paiement non dit » |
| `/termines/comptable/dossiers` | la carte rouge « Rejetée par votre comptable, Kiloutou, 60,00 €, 14 novembre, « Quel chantier ? » », « Prendre le ticket en photo » (vert) et « Corriger le ticket » |

Pas regardé : la feuille rouverte d'un ticket rejeté et la feuille des catégories d'un ticket seul (la suite navigateur les ouvre et les remplit), le PDF avec l'apport (sa composition est jouée par `test-dossier-comptable-pdf`).

## Les sabotages

Chacun rouge sur le bon test, le fichier rendu ensuite.

| | Ce qui était faussé | Fichier | Rouge |
|---|---|---|---|
| S1 | « Payé par » jamais demandé | `src/lib/achats-par-la-piece.ts` | `test-sans-banque-la-suite-db`, 5 |
| S2 | la catégorie choisie d'un ticket seul non lue | `src/server/repositories/pour-mon-comptable.ts` | 3 |
| S3 | la photo jointe à un ticket rejeté sans sa date de retouche (il ne revient pas « corrigé ») | `src/server/repositories/achats-tva.ts` | 1 |
| S4 | le PDF sans l'apport | `src/server/pdf/dossier-comptable-pdf.ts` | `test-dossier-comptable-pdf`, 1 |
| S5 | aucun achat né de la facture déposée | `src/server/repositories/fournisseurs-partenaires.ts` | la suite s'arrête : « ne mesure rien » |
| S6 | la ligne de banque jointe à la facture ne paie pas son achat | `src/server/repositories/pour-mon-comptable.ts` | 1 |
| S7 | la facture encore proposée à sa ligne | `src/server/repositories/pour-mon-comptable.ts` | 1 |
| S8 | le mot toujours « Ticket » | `src/lib/achat-tva.ts` | 2 |
| S9 | la nature toujours « Autre » | `src/lib/achat-tva.ts` | 2 |
| S10 | une facture sans TVA entrée aux achats (le défaut, avant sa correction) | `src/lib/achat-tva.ts` | `test-sans-banque-la-suite-db`, 1 |
| S11 | une ligne payée sur une facture sans TVA, TVA zéro dite sûre (le défaut, avant sa correction) | `src/lib/achat-tva.ts` | `test-dossier-trois-fichiers`, 1 |

Le premier sabotage de la photo (S3) visait `rendreCorrige` et restait vert : pour un ticket seul, « corrigé » se lit à sa date de retouche, `rendreCorrige` ne touche qu'une ligne de banque. Le contrôle était juste, le sabotage mal placé ; refait sur la date, rouge.

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué |
|---|---|---|---|
| Payé par sous un ticket (A) | `git grep -n -E '<PayePar\b' -- src` : 4 ; deux sont un autre composant du même nom, le choix du moyen d'un règlement de client (`EnAttenteDePaiement.tsx:702`, une liste), d'avant le lot | `payeParADemander` : 2 ; `poserMoyenDuPaiement` : 1 | `test-sans-banque-la-suite-db` 24, `test-achats-par-la-piece` 19, `test-dossier-sans-banque-db` 35 ; Ma TVA regardé ; la suite navigateur l'appuie |
| La catégorie d'un ticket seul (0247) | `git grep -n 'categorieComptable' -- src` : 6 (le schéma deux fois, la pose sur un ticket, la pose sur une ligne, deux lectures), la ligne et le ticket lus par la même règle (`categorieDeLaLigneComptable`) | `poserCategorieAction` : 1 | `test-sans-banque-la-suite-db`, `test-pour-mon-comptable-db` 26, `test-pour-mon-comptable` 65 ; le relevé regardé ; la feuille des catégories, par la suite navigateur |
| L'apport sur le PDF | la part d'apport lue par le FEC, l'Excel et le PDF (`sansLigne.apport`) | `avecLesApports` : 1 | `test-dossier-comptable-pdf` 28 |
| La facture d'un fournisseur (0248), le mot « Facture » | les 6 lecteurs de `motDuTicket` (le relevé, sa carte, l'assistant, le PDF, le titre d'une pièce, la nature dite dans Ma TVA) | `achatDeLaFacture` : 2, `poserTotauxDuDevisRecu` : 1, `facturesRecuesLibres` : 3, `joindreFactureRecue` : 1 | `test-sans-banque-la-suite-db`, `test-fournisseurs-partenaires-rls` 16, `test-devis-prix-achat-db` 8, `test-acces-comptable` 24, `test-pieces-de-l-assistant` 9, `test-ticket-en-pdf` ; Ma TVA et le relevé regardés |
| Le ticket rejeté repris ou corrigé | l'état « corrigé » d'un ticket seul se lit à sa date de retouche ; chaque retouche passe par `rendreCorrige` pour la ligne qui l'aurait écrit | `achatACorrigerAction`, `corrigerAchatAction`, `joindrePhotoAchatAction` : 1 chacun (la carte) | `test-sans-banque-la-suite-db`, `test-verification-comptable-db` 13, `test-retour-comptable-db` 7 ; Mes dossiers regardé |
| Une facture sans TVA, « à lire sur la pièce » | la soustraction TTC moins HT : 1, la règle ; la ligne de banque payée sur une facture (le même défaut, corrigé par la même règle) | `tvaDeLaFacture` : 2 | `test-dossier-trois-fichiers` 30, `test-fec-au-hasard`, `test-sans-banque-la-suite-db`, et les 37 suites base |

Joué en base montée, après la dernière correction : les 37 suites base de la liste, **37 sur 37 en code 0** (`test-sans-banque-la-suite-db` 24, `test-dossier-sans-banque-db` 35, `test-dossier-trois-fichiers` 30, `test-dossier-comptable-pdf` 28, `test-pour-mon-comptable` 65, `test-fec-au-hasard` 1500 dossiers sans écart). `npx tsc --noEmit` : 0. Les gardes (`test-pas-de-doublon`, `test-pas-de-pansement`, `test-pas-de-code-mort`, `test-couches`, `test-aucun-tiret`, `test-aucune-fleche`, `test-chartes-lisibles`, `test-actions-serveur-sans-export-de-type`, `test-nom-cause`, `test-une-seule-recherche`, `test-chiffre-dans-la-case`, `test-todo-sans-titre-menteur`, `verifier-memoire`) : toutes en code 0. Les deux suites navigateur de la liste (`test-sans-banque-la-suite-e2e`, écrite pour ce lot, et `test-acces-comptable-e2e`) et les 30 des écrans touchés : dans la batterie.

## Ce qui a été fait autrement, ou refusé

- **Le dépôt de la facture et sa lecture par l'IA ne se jouent pas dans le navigateur** : la batterie coupe les clés, et sans lecture aucun total, donc aucun achat. La suite base passe par le vrai dépôt (`deposerDevisRecuAction`) avec une lecture scriptée ; la suite navigateur pose la facture par la même fonction que le dépôt appelle, et regarde ce que tu vois.
- **La date de la facture est celle de son dépôt** : la lecture ne lit pas la date imprimée (`DevisLu`, `src/lib/devis-fournisseur-lu.ts:41`). Déposée le jour où elle arrive, c'est la même ; déposée des semaines après, elle entre au dossier du dépôt.
- **Ses deux totaux, ou rien** : avec un seul total lu, ou sans TVA, la facture reste sur la fiche, comme avant, et se joint à sa ligne. Aucun écran ne tape ses totaux à la main.
- **Les factures déposées avant le lot n'entrent pas** : certaines sont déjà payées et écrites par leur ligne de banque ; les faire entrer les compterait deux fois.
- **Un fournisseur va au 601, un partenaire à « Autre »** (le 471, que ta comptable range, et que tu changes d'un appui) : ce que la planche montrait.
- **La facture d'un tableur ne fait pas d'achat** : un tableur n'est pas une pièce qui se montre à ta comptable.
- **Le fichier de la facture est copié parmi les tickets** : partagé, l'effacement de l'un purgerait le fichier de l'autre, et la route d'une pièce ne sert que le dossier des tickets.
- **L'icône de la facture au relevé est l'appareil photo des tickets**, là où la planche dessinait une facture : la ligne est rangée comme un ticket. À changer si tu y tiens.
- **Une facture corrigée après un rejet** change l'achat, pas les totaux gardés sur la fiche : l'achat est la pièce du dossier.

## La revue indépendante

À remplir après la revue.

## La mesure

- trouvé par la revue : à remplir
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert, et qui le tranche

| quoi | qui |
|---|---|
| la même facture déposée sur la fiche ET photographiée dans Ma TVA compte deux fois : rien ne repère un achat en double, ni avant ni après ce lot | toi : un avertissement au dépôt (« déjà dans Ma TVA ? ») se dessine d'abord |
| la date imprimée de la facture, plutôt que celle du dépôt | toi : il faut la faire lire par l'IA |
| une photo remplacée laisse l'ancien fichier dans le stockage | moi, au prochain lot qui touche les photos |
| la batterie, puis `main` | ton « oui », déjà donné pour une seule batterie à la fin |
