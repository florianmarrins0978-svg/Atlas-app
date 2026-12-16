# Un paiement noté entre partout, une seule fois

16 décembre 2026. Ta planche : `appli/soignee/un-paiement-note-va-partout.html`.
Ta règle : *« on ne peut pas avoir des documents qui ne se remplissent pas si
on en remplit certains à la main, ils doivent tous se suivre »*. Ton ordre :
*« code la correction, joue la batterie »*, puis simuler des achats et des
ventes et relire le PDF, l'Excel et le FEC.

## Ce qui change pour toi

| Où | Avant | Maintenant |
|---|---|---|
| « Il m'a payé », chèque, sans banque reliée | le FEC n'avait que la facture : client débiteur, TVA restée en attente | le chèque entre au FEC au jour reçu, le client est soldé, la TVA passe en « collectée » |
| Le même chèque remis à la banque | la ligne refusée au Check up (« Il ne reste que 0.00 € »), le dossier ne s'arrêtait plus | la ligne se relie seule au chèque noté |
| PDF, « Encaissé » | ne comptait que la banque : 0 € pour des espèces | tout ce qui a été payé pendant le dossier |
| Un acompte noté, puis confirmé depuis la banque | noté deux fois | relié au premier, noté une fois |
| Réglages, comptes | | deux numéros de plus : 5112 (chèques à encaisser) et 5115 (cartes à encaisser) |
| Check up, sa phrase | pouvait dire « Tout est justifié » avec un virement client sans facture | compte ce virement parmi ce qui attend ta réponse |

Rien d'autre ne bouge à l'écran.

## La simulation que tu as demandée

Un mois de novembre d'un artisan, joué par les vraies portes de l'appli (celles
que tu touches), dans une vraie base, puis le dossier composé et ses trois
fichiers relus un par un, chacun contre ce qui a été saisi, et entre eux.

| Ce qui est simulé | |
|---|---|
| neuf ventes | virement lu par la banque, chèque noté puis remis, carte notée puis remise, espèces notées puis déposées, acompte noté avant que la banque le voie, avoir puis solde, facture à deux taux restée impayée, facture d'octobre payée en novembre, avance immédiate |
| six achats | ticket de carburant, facture reçue d'un fournisseur, facture faite hors de Cause, ticket perdu, impôts, sous-traitance autoliquidée |
| et | un apport personnel |

| Ce qui est vérifié (18 contrôles) |
|---|
| chaque écriture du FEC tombe juste, et aucune ligne n'attend sa pièce |
| chaque paiement noté entre au FEC, par le compte de son moyen |
| le compte de chaque client bouge de ce qu'il a facturé moins ce qu'il a payé |
| la banque du FEC est celle du relevé, plus les virements notés qu'elle n'a pas encore lus |
| la TVA collectée du FEC est celle de Ma TVA, au centime ; celle en attente, celle de ce qui n'est pas payé |
| chaque achat porte sa charge hors taxe et sa TVA déductible |
| un compte garde un seul intitulé ; une facture soldée est lettrée, une facture due ne l'est pas |
| Excel : ventes et reste dû, balance égale au FEC, chaque ligne de banque et chaque achat, première feuille |
| PDF : l'encaissé, chaque facture et chaque pièce |
| la remise du chèque et celle de la carte se relient au paiement noté |

**14 rouges sur 18 avec le code d'avant, 18 sur 18 après.** Le fichier :
`scripts/test-dossier-simule-db.ts`. Ses attendus sont calculés à la main,
jamais repris des fonctions qu'il contrôle.

## Point par point

| Point | Verdict | Où |
|---|---|---|
| Le paiement noté est la seule source d'un encaissement | fait | `src/lib/fec-import.ts` |
| Chaque moyen a son compte : virement 512, chèque 5112, carte 5115, espèces 530, moyen non dit 471 | fait, décidé à un seul endroit | `cleDuMoyen`, `src/lib/dossier-du-comptable.ts` |
| La ligne de la banque ne fait que remettre (512 contre 5112) ; un virement, déjà en banque, rien | fait | `compteQueLaLigneCredite` |
| Ce qu'une ligne apporte en trop reste au client | fait | `surplusDeLaLigne` |
| La TVA passe avec le paiement, par la règle de Ma TVA | fait | `partDue` |
| « Encaissé » du PDF | corrigé | `encaisseDuDossier` |
| Le Check up relie la remise d'un chèque ou d'une carte notés | fait | `remisesDesReglements`, `appliquerCheckUp` |
| Le « oui » d'une ligne relie au lieu de noter un second paiement | fait | `confirmerDans`, `src/server/repositories/banque.ts` |
| « Annuler » ne retire pas un paiement que tu as noté toi-même | fait | migration 0236 (`rattache`) |
| Le 44574 avait trois intitulés | corrigé : le taux passe dans le libellé de l'écriture | `src/lib/fec-import.ts` |

## Ce qui a été fait autrement que sur la planche

**La remise d'un chèque se relie seule seulement quand il n'y a aucun doute** :
même montant au centime, reçu au plus 60 jours avant, un seul paiement noté
possible et une seule ligne, et aucune facture en attente qui attend ce même
montant. Dans le doute, la ligne reste à ta main : relier au hasard mettrait le
mauvais chèque sur la mauvaise facture, et rien ne le dirait.

**Le compte 5115 n'est pas dans le plan comptable officiel.** C'est l'usage
(confiance 70 %). Ton comptable peut le changer dans Réglages, comptes ; le FEC
suit.

## Ce qui a été refusé

**Garder la banque comme source et ne noter que sans banque.** Deux sources
pour un même paiement : elles divergent dès qu'une banque se relie en cours de
mois, et l'on compte deux fois ou zéro fois.

## Comment c'est tenu

| Contrôle | Ce qu'il tient |
|---|---|
| `test-dossier-simule-db.ts` | le mois entier, de la base aux trois fichiers |
| `test-fec-au-hasard.ts` | 1 500 dossiers tirés au hasard, tous les moyens, remis ou non |
| `test-dossier-trois-fichiers.ts` | 8 cas neufs : chèque, remise, carte, virement, moyen non dit, lettrage, encaissé, intitulés |
| `test-pour-mon-comptable.ts` | 6 cas de la remise (unique, deux paiements, deux lignes, facture en attente, délais, centime) |
| `test-banque-db.ts` | le « oui » relie, « Annuler » garde, une seconde remise ne reprend pas un chèque déjà remis |

Chacun a été vu **rouge** en cassant volontairement la règle qu'il tient.
Un trou trouvé ainsi : l'épreuve au hasard relisait la table des comptes
qu'elle devait vérifier, et restait verte avec un chèque envoyé au 512. Elle
porte maintenant sa propre table.

## La batterie

Jouée en entier (niveau 3 : l'argent et une migration), le 16 décembre :

| Étape | Résultat |
|---|---|
| Types, lint, construction | vert |
| Suites base | 713 sur 713 |
| Suites navigateur | 245 sur 246 |
| Connexion derrière un proxy | vert |
| Mémoire du dépôt | rouge : une note que j'avais posée sur `main` la veille citait un fichier resté sur ma branche. Corrigée par une autre session, reprise ici |

`main` avait avancé pendant la mesure : fusionné, puis seule la rencontre
rejouée (types, lint, mémoire, 714 suites base sur 714, 126 suites navigateur
sur 127). Le rouge restant, `test-le-client-s-est-trompe-e2e`, rougit aussi sur
`main` : la suite propose au client un jour à 45 jours, aujourd'hui le
1ᵉʳ février, et son motif attend un chiffre suivi d'une espace. Ce lot n'y
touche pas ; le garde-fou l'a rejoué des deux côtés. Noté dans `TODO.md`.

Écrans regardés : Réglages, comptes, à 390 et 360 pixels (les deux lignes
neuves s'y lisent, « Cartes bancaires à encaisser » passe sur deux lignes à
360 comme ses voisines) ; Pour mon comptable. Sur `main` le 16 décembre.

## Ce qui reste ouvert

| Point | Qui tranche |
|---|---|
| Plusieurs chèques remis en une seule ligne de banque : elle reste à justifier | toi, sur une planche |
| Une remise ambiguë (deux paiements du même montant) d'une facture déjà payée : le choix à la main ne montre que les factures en attente | toi, sur une planche |
| La commission d'une carte (la banque verse 98,50 € pour 100 €) | toi et ton comptable |
| Un paiement noté avant cette version, dans un dossier déjà arrêté : il manque à ce FEC-là | ton comptable (une écriture de rattrapage) |
| Les 60 jours entre un chèque et sa remise | un jugement, à revoir si un chèque remis plus tard reste en attente |

Le détail : `TODO.md`, `ARCHITECTURE.md` §705.
