# La visite guidée du site

*20 novembre 2026. Ta demande : une visite de l'application, depuis le site,
sur les vrais écrans, avec des données toutes inventées.*

**La planche :** `appli/visite-guidee.html`. Pas encore branchée sur le site de
vente : on la branche quand tu l'as validée.

**Ta demande du 21 novembre, un meilleur début :** deux propositions, sur ses
quatre premières étapes. Leurs retours : `docs/visite-guidee-le-debut.md` et
`docs/visite-guidee-le-debut-2.md`.

## Ce que fait le visiteur

Une bulle dit quoi regarder, et un doigt doré montre où toucher. S'il touche
ailleurs, la bulle tremble. « Passer » avance sans toucher, « Retour » recule.
Un bouton, à toute étape, demande « Quitter la visite ? » : écrit en toutes lettres sur les deux premières étapes, une croix ensuite (22 novembre).

| | Étapes |
|---|---|
| La fiche d'un client | Vos clients, la fiche de Mme Costa : ses devis, ses factures (ouverte, due), son dernier devis repris, + 10 % sur les prix |
| Le client | l'accueil, Créer un devis, Entreprise, Public, retour à Mr, les champs qui s'écrivent seuls |
| Le devis | le micro, la dictée, « Avant de chiffrer » (25 m de haie), le devis rédigé, le micro en haut à droite pour corriger à la voix, **les boutons à essayer librement** (Remise, Main d'œuvre, Acompte, Ajouter une TVA, Ajouter une ligne : chacun ouvre sa vraie feuille et pose son résultat), l'aperçu PDF, **une nouvelle page avant le tilleul et un espace avant les totaux** (22 novembre), le retour au devis, Choisir la date |
| La date | deux dates proposées, le devis envoyé |
| Chez le client | sa page, la date qu'il choisit, sa signature au doigt |
| Le planning | le 25, la journée, Paul et Kévin ajoutés matin et après-midi, la fiche d'intervention, la fiche de sécurité (sa page s'ouvre sur le décret 2021-1833), les travaux à faire |
| La facture | Terminés, les retours d'intervention (celui de Mme Costa), la facture reprise du devis, **ses boutons à essayer** (Voir le PDF, Modifier la facture, Facture acquittée et son moyen de paiement ; dans Modifier la facture : Ajouter un travail, Main d'œuvre, Ajouter une TVA, Règlement reçu ; l'envoi par SMS reste hors d'atteinte), l'envoi, ce que reçoit le client |
| Le paiement | le virement vu par la banque sur l'accueil, « Oui », la facture payée |
| Ma TVA | toute la page, un achat écrit à la main, le ticket de carburant scanné, les chiffres de gauche (collectée, déductible, par taux) |
| Le comptable | Ma banque, le check up, les lignes justifiées, le relevé du mois, le dossier arrêté, le document du comptable |
| L'assistant | après la fiche client : « Dans le devis chez Costa, il y avait une ligne de claustra. Retrouve-la avec son prix. » Il la retrouve, avec le devis d'où elle vient |
| La fin | Une idée pour l'appli (« Voir la météo de la semaine sur le planning »), puis les fournisseurs et leurs prix d'achat, puis les Réglages libres. **« Quitter la visite » et « Recommencer » restent toujours affichés** |

## Ce qui a été fait autrement que ta liste, et pourquoi

| | Pourquoi |
|---|---|
| **Le client accepte le devis** avant le planning | sans son accord, le chantier n'a pas de date. C'est le vrai chemin |
| **La notification du virement** vient juste après le paiement, avant Ma TVA | c'est elle qui fait entrer la facture dans la TVA |
| **Le check up** est dans Pour mon comptable, pas sur l'accueil | c'est là qu'il vit dans l'appli. Sur l'accueil, le paiement se valide par « Oui » |
| **« Avant de chiffrer »** ajouté après la dictée | c'est ce que l'appli demande quand la longueur de la haie manque |

## Les données, toutes inventées

- Téléphones de la **tranche de fiction de l'ARCEP** (06 39 98…, 02 61 91…), qui n'est attribuée à personne.
- E-mails sur **example.com**, un domaine réservé qui ne mène nulle part.
- Plaques des véhicules en **DE-…-MO** (DE-123-MO, DE-456-MO, DE-789-MO) : la lettre O n'est jamais attribuée sur une plaque française (le système d'immatriculation écarte I, O et U, trop proches de 1, 0 et V). Aucun véhicule réel ne peut porter ces plaques. Les modèles (Renault Master, Peugeot Boxer, Renault Kangoo) ne désignent personne, et les dates de contrôle sont inventées.
- Station du Rond-Point, Pépinière des Saules, Banque Démo, signature : inventées.

## Ce que la planche retouche, et pourquoi

Tout le reste est l'écran tel que l'appli le peint.

| Écran | Retouche | Pourquoi |
|---|---|---|
| Cause IA | « Oui » en vert, au lieu de « Pas encore » | sur ton espace les clés sont posées. Ici, non |
| Le ticket lu | retrait de « La lecture automatique n'est pas disponible ici » | même raison : chez toi, l'IA lit le ticket |
| Les champs vides | l'exemple « 06 12 34 56 78 » devient « 06 39 98 00 00 » | ce numéro peut appartenir à quelqu'un |
| Le micro de la fiche client, pendant l'écoute | rouge, et « J'écoute. Touchez pour arrêter. » dessous, tels que les pose `DicterCoordonnees.tsx` | la visite ne fige pas l'écoute : elle la rejoue sur l'écran figé de la fiche vide (22 novembre) |

## Ta demande du 20 novembre au soir : entrer dans la fiche d'un client

Fait. Mme Costa a maintenant une histoire, jouée pour de vrai avant la visite : un devis signé, un chantier passé le 10 novembre, un retour d'intervention, une facture envoyée et ouverte, encore due.

**Ce que l'appli ne fait pas, et que la visite ne montre donc pas :** les retours d'intervention ne sont pas sur la fiche du client. Ils vivent dans Terminés, « Retours d'intervention », rangés client par client. La visite les montre là. Les mettre aussi sur la fiche demanderait un changement de l'appli, à décider.

**Corrigé en route, dans la base d'essai seulement :** le jeu de démonstration écrivait la civilité dans le nom (« Mme Costa »), et le devis repris imprimait « Mme Mme Costa ». Un client créé dans l'appli garde sa civilité à part (vérifié sur M. Lefèvre). Un client dont le nom porterait déjà « Mme » ou « M. », importé par exemple, aurait le même doublon : pas vérifié chez toi.

## Tes remarques du 20 novembre au soir

| Remarque | Ce qui a été fait |
|---|---|
| La bulle cachait les champs qui s'écrivent | elle se retire pendant l'écriture, et revient une fois tout écrit |
| Un carré autour de la note vocale, qui est ronde | le doigt prend la forme du bouton : rond pour un rond |
| Les boutons du devis à essayer | Remise, Main d'œuvre, Acompte, Ajouter une TVA, Ajouter une ligne : chacun ouvre sa vraie feuille, et son bouton pose sur le devis ce que l'appli y pose. « Retour » revient au devis |
| Montrer la note vocale en haut à droite | une étape la montre, puis l'écoute |
| Le PDF flou | **corrigé à la racine** : la page se peignait à la densité d'un vieil écran. Elle est figée à la densité d'un téléphone récent (trois fois plus de points) |
| Après l'aperçu : retour, puis Choisir la date | fait dans cet ordre |
| Le doigt restait en l'air quand on faisait défiler | il suit son bouton à chaque instant, page ou feuille |
| Après la signature : l'accueil et sa notification, puis le planning | fait : « Devis accepté », puis Planning |

Dans une feuille, les autres choix (5 %, 10 %…) ne changent pas le montant : la visite le dit, et c'est le bouton du bas qui pose.

**L'assistant, honnêtement :** la recherche de la ligne est la vraie, dans la vraie base. La phrase de sa réponse vient du modèle d'essai de ce poste, sans clé d'IA ; chez toi, la réponse sera formulée par la vraie IA.

## Le 21 au soir : le guide revu sur toute la visite

Le début revu a été retenu, puis porté sur les 75 étapes (l'étape des
factures se regarde, puis « Touchez Dernier devis. »). Le guide dit le geste
en grand, se replie en une ligne dès qu'on fait défiler, se met en haut sur
les feuilles, et la page garde de la place sous son contenu : il ne cache plus
rien pour de bon. Le détail, les phrases raccourcies et les informations
cachées trouvées en route : `docs/visite-guidee-le-guide.md`.

**Retouches de la planche ajoutées ce soir-là :** la liste de l'accueil des
deux étapes du virement ne part plus figée défilée (elle cachait le haut de la
carte), ses crans sont coupés sur ce que la visite montre, et le trait d'or
sous l'onglet de la fiche client est replacé par la règle de l'appli.

## Ce qui reste ouvert, et c'est à toi de trancher

1. **La longueur** : 92 étapes depuis le 28 décembre 2026 (la hausse des prix et le scan d'une étiquette chez un fournisseur, puis l'aperçu du dossier du comptable avant de le ranger), une dizaine de minutes. On peut en retirer.
2. **Les retours d'intervention sur la fiche du client** : aujourd'hui ils sont dans Terminés seulement.
3. ~~**Le bouton sur le site**~~ : posé sur le vrai site le 23 novembre (`appli/vente/cause-2-visite.html`), à trois places : sous l'ouverture, la bande avant les prix, et sous l'option des outils.
4. **Dans l'appli elle-même**, neuf écrans montrent « 06 12 34 56 78 » comme exemple (`git grep -l "06 12 34 56 78" -- 'src/app/**/*.tsx'` : l'envoi du devis, sa transmission, la facture et sa transmission, le nouveau chantier, les coordonnées du client, l'import d'un tableau, et deux pages de la planche de style). Ce numéro peut appartenir à quelqu'un. Le passer en 06 39 98 00 00 serait plus sûr. C'est un changement de `src/`, il attend ton « oui ».

## Pour la refaire quand un écran change

`appli/scripts/visite-guidee/histoire.mjs` refige TOUTE la visite d'une
commande (depuis le 28 décembre 2026) : il rejoue l'histoire de Mme Costa et de
M. Lefèvre dans l'appli bâtie, du 2 au 27 novembre, la base et l'appli vivant au
jour de chaque scène, puis pose les écrans et retire ceux que l'appli n'a plus.
Il ne touche que la base de démonstration locale, qu'il réensemence. Son mode
d'emploi : `appli/scripts/visite-guidee/LISEZ-MOI.md`.

Les scripts d'origine (20 au 22 novembre, `scripts/planche-figee/visite-guidee/`)
sont restés sur la branche d'une autre session, jamais arrivés sur `main` : de
là venait une visite qui montrait encore « Travaux en plus », l'ancien devis et
des rubriques des Réglages d'avant.

**Vérifié ici, le 28 décembre 2026 :** la visite rejouée entière par `histoire.mjs` (131 écrans, 92 étapes), puis touchée doigt par doigt par `parcourir.mjs` à 320, 390, 1024 et 1280 px : 41 portes des Réglages ouvertes, 374 boutons d'essai touchés, aucun défaut.
