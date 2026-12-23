# Planche : la comptable corrige une ligne (23 décembre 2026)

Rien dans `src/`.

## La demande

> est-ce que via le compte du comptable, elle peut, rentrer dans les documents PDF, Excel ou FEC? Elle peut cliquer sur les lignes pour modifier les intitulés ou les chiffres. Sans avoir besoin d'importer le dossier chez elle. Et par exemple, si elle décide de modifier un numéro, un chiffre ou un intitulé, qu'elle puisse également le sauvegarder pour que les prochaines fois, le dossier se remplisse avec ces intitulés.

> Oui

(à la proposition de dessiner son écran.)

> Chez vous la À
> Corriger la À ( ça fonctionne comme ça pour chaque ligne pas seulement les ticket ?)

> 2 ok
> Et 3 ok ne joue la la batterie

**Choisi le 23 décembre : A pour « Corriger », A pour « Chez vous ».** Et son accord pour coder l'écran avec les erreurs d'un dossier arrêté, à la suite de « Pas encore payé ». Sans batterie : elle attend son go.

## Ce que la planche propose

`appli/soignee/la-comptable-corrige.html`, sur les vrais écrans figés. Un ticket de garage lu 148,00 € quand sa photo dit 48,00 €, rangé en Matériaux et plants.

| Onglet | Ce qu'on y essaie |
|---|---|
| Corriger, A | chaque valeur du ticket se touche : fournisseur, montant et TVA (la photo juste au-dessus des cases), catégorie, numéro et intitulé du compte |
| Corriger, B | un troisième bouton, « Corriger », et une feuille qui porte tout ; elle cache la photo |
| Les autres lignes | A sur un loyer, un ticket payé par carte, le virement d'un client, son argent perso |
| Chez vous, A | c'est fait, il l'apprend en tête de Mes dossiers ; « Remettre comme avant » |
| Chez vous, B | le montant attend son accord : « Accepter », « Refuser » |
| Ensuite | le ticket suivant du même garage, déjà rangé ; et « Par fournisseur » dans Numéros de compte, où il se retire |
| Fichiers | pas encore téléchargés : les trois se refont ; déjà téléchargés : la correction part dans le dossier suivant |

**Conseillé : A et A.** Corriger un montant demande de lire la photo : B la cache. Chez vous, la photo prouve la correction ; attendre un accord à chaque ticket retiendrait le dossier.

## Sur quelles lignes, et ce qui s'y change

Le même geste partout : ce qui porte un crayon se change. Lu dans `src/app/comptable/[jeton]/lignes-a-verifier.ts` (les pièces d'une ligne) et `src/lib/categories-comptables.ts` (`categorieProposee`, `categorieDeLaLigneComptable`).

| La ligne | Montant | TVA | Catégorie | Numéro et intitulé du compte |
|---|---|---|---|---|
| ticket ou facture d'achat entré seul | oui | oui | oui | oui |
| achat payé par la banque, sa pièce jointe | non, c'est celui de la banque | oui | oui | oui |
| sortie sans pièce : loyer, salaire, impôts | non | sans objet | oui | oui |
| argent d'un client, sa facture ou son acompte | non | non | non, il va toujours au client | oui |
| autre argent reçu : perso, prêt, aide | non | sans objet | oui | oui |
| règlement annulé | non | non | non | non, elle le lit seulement |

- Un ticket mal lu mais payé par la banque : le total LU se corrigera aussi, la ligne gardant le montant de la banque. La planche ne le montre pas.
- « Toujours » vise celui que la ligne nomme (le fournisseur du ticket, ou `contrepartie` à la banque). Une ligne qui ne nomme personne n'offre que « Cette fois ».
- Une facture émise ne se corrige pas ici : par un avoir, depuis son chantier.

## Ce qui a été fait autrement que demandé, et pourquoi

| | |
|---|---|
| elle ne modifie ni le PDF, ni l'Excel, ni le FEC | elle modifie la ligne, et les trois se refont ensemble. Touchés un par un, ils finiraient par se contredire |
| retenir se choisit, « Toujours pour ce fournisseur » ou « Cette fois » | le même fournisseur vend des plants et de l'outillage |
| un montant ne se retient jamais | il vient de sa pièce |
| le numéro et l'intitulé d'un compte valent pour toute la catégorie | c'est le réglage qui existe (`poserNumerosDeCompte`, migration 0200) ; seul le patron peut le changer aujourd'hui |
| facture émise, paiement, ligne de banque : pas de montant à corriger | une facture envoyée se corrige par un avoir, un paiement par le patron, la banque dit ce qu'elle dit |

## Ce que la planche a supprimé

Rien : elle est neuve.

## Ce que le code devra trancher

- **D'abord les trois trous d'un dossier arrêté** (`TODO.md`, 23 décembre ; le troisième, un paiement rejeté puis corrigé, trouvé par la session « Doublons et paiement des tickets ») : tant qu'ils restent, une correction faite ici n'arriverait dans aucun FEC.
- **« Refaire les trois fichiers » change une règle.** La migration 0144 refuse qu'un dossier rangé change, et c'est voulu : deux versions pour une période, et la comptable sur la mauvaise. La règle proposée tient à une condition : que personne n'ait encore pris un fichier. Or seuls les téléchargements de la comptable invitée s'écrivent au journal (`src/server/repositories/acces-comptables.ts`) ; ceux du patron, non. Il faudra les noter tous, et dans le doute répondre « déjà téléchargé ».
- **La TVA déjà déclarée.** Un montant corrigé après la déclaration change la TVA à récupérer : la différence va à la déclaration suivante.
- **Dossier déjà importé** : si elle corrige aussi dans son logiciel, la correction compte deux fois. Proposé : ne pas le supposer, le lui demander sur la ligne, au moment où elle la valide, « Écrire au dossier suivant » ou « Déjà fait dans mon logiciel ». La réponse change d'une comptable à l'autre, et l'appli sert tous les artisans : le code n'attend donc plus la sienne.
- Le dossier en cours s'ouvrira par le même panneau : la planche ne le montre pas.

## Les inventaires

| Liste | Commande | Nombre |
|---|---|---|
| états de la planche | `grep -oE '<div data-planche="[a-z-]*"' appli/soignee/la-comptable-corrige.html \| sort -u \| wc -l` | 17 |
| gestes que la planche fait vivre | `grep -oE 'data-fait="[a-z-]*"' appli/soignee/la-comptable-corrige.html \| sort -u \| wc -l` | 24 |
| endroits qui écrivent un téléchargement au journal | `grep -rn 'quoi: "telechargement"' src/server src/app` : les deux chez la comptable invitée (`acces-comptables.ts:718` et `:789`) | 2 |

## Les contrôles

- Un parcours joué dans Chromium, à 390 et à 1280 points : 31 constats vrais, aucun faux, aucune erreur, aucun bouton muet, 390 points sans débordement.
- Les images regardées : A, B, chez le patron, ensuite, fichiers, au téléphone ; A, B et le patron à l'ordinateur.
- Pas de revue indépendante : aucun code de l'application.

## La mesure

- trouvé par la revue : 0
- trouvé par le patron après livraison : 0

## Ce qui reste ouvert, et qui le tranche

| | Qui |
|---|---|
| Partir de la version de l'autre session, pour une seule batterie, ou attendre qu'elle soit sur `main` | le patron |
| Demander à sa comptable sur la ligne, plutôt que de supposer (ci-dessus) | le patron, à la lecture |
