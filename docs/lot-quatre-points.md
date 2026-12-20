# Tes quatre points, d'une seule batterie

17 décembre 2026. Ta demande : *« Fais les points 2, 4, 1 et 3 avec une seule
batterie si c'est possible. Garde en tête que je veux éliminer toute rustine et
avoir que des corrections à la racine. »*

## Le verdict, point par point

| Point | Verdict | Ce que la correction a supprimé | Où |
|---|---|---|---|
| 1. Deux cents saisies ne disaient pas « c'est enregistré » | **Reproduit, corrigé à la racine, partout** | près de 80 relectures de page qui compensaient | `src/server/declarer-l-ecriture.ts` |
| 2. Le partenaire après la dictée, sans marge ni gars | **Corrigé, avec les pièces de la feuille, aucune copie** | le calcul du partenaire écrit deux fois, à l'écran et au serveur | `src/components/atlas/PartenairesDeLaMainOeuvre.tsx` |
| 3. Ta ligne perdue, rejouée par chaque porte | **Une porte de plus trouvée : l'assistant. Corrigé à la racine** | quatre écritures du même chiffre à l'écran du devis | `src/lib/recaler-sur-la-base.ts` |
| 4. Le téléchargement rouge une fois sur sept | **Rejoué 70 fois, jamais tombé. Aucune correction inventée** | rien : sans rouge qui se rejoue, rien à corriger | `scripts/test-telecharger-document-e2e.ts` |
| Une seule batterie | **Verte pour les quatre points.** Un seul rouge, celui du logo, déjà rouge sur `main` hier : rejoué sur `main` et sur le lot, même sort des deux côtés | rien | voir « La batterie » |

## Point 1 : chaque saisie dit « c'est enregistré »

**Le défaut, mesuré sur l'ancien code.** Un prix changé au catalogue, une autre
page, puis retour : l'écran montrait l'ancien prix, et le geste suivant pouvait
le réécrire. Même chose pour un message au client. Partout où une saisie ne le
disait pas (planning, réglages, catalogue, messages, assistant), le retour du
téléphone te rendait la page d'avant.

**La correction : une seule porte pour toute l'appli.** Chaque saisie appelle
`declarerLEcriture()`, après avoir écrit. La page te revient à jour, et celle
gardée pour le retour est jetée. Un contrôle lit désormais **tous** les
fichiers de saisie : une saisie neuve qui l'oublie fait rougir la batterie,
sauf si sa raison est écrite (elle ne fait que lire, elle te connecte ou te
déconnecte, elle envoie un code, c'est une page publique de ton client).

**Ce qui est parti** : près de quatre-vingts « relis la page » posés après une
saisie. Ils masquaient le défaut sur la page ouverte, jamais sur celle du
retour, et ils faisaient le travail deux fois.

## Point 2 : le partenaire après la dictée

La main d'œuvre d'un partenaire proposée après ta dictée a maintenant **la
case de ta marge et le compteur de tes gars**, comme la feuille du devis. Ce
sont **les mêmes pièces** : le même calcul (« 2 hommes × 2 jours × 450 €, plus
20 % »), la même relecture au serveur. Une troisième porte prendra ces pièces,
pas une copie.

## Point 3 : ta ligne, par chaque porte

J'ai rejoué ton geste (une ligne, puis une TVA à 10 %) par quatre portes, en
vérifiant l'écran **et** la base :

| La porte | Avant | Après |
|---|---|---|
| la fiche du client remplie depuis le devis | vert | vert |
| la même, puis le retour du téléphone | vert | vert |
| **une ligne reprise par l'assistant, devis ouvert** | **rouge : la ligne était en base, absente de l'écran** | vert |
| le devis écrit par ta dictée | vert | vert |

**Pourquoi l'assistant.** L'écran du devis garde ses lignes à lui, pour que tu
tapes sans attendre. Il ne les remettait à jour que sur **tes** gestes. Une
ligne ajoutée par l'assistant pendant que le devis était ouvert n'apparaissait
qu'au rechargement. Et pire : en quittant un champ, l'écran renvoie la ligne
entière telle qu'il la voit, donc une ligne changée ailleurs aurait été
réécrite avec ses anciennes valeurs.

**La correction.** L'écran se remet à jour à chaque fois que le serveur lui
renvoie le devis, **case par case** : une case prend la valeur du serveur
seulement si le serveur l'a changée et que tu n'y as pas touché. Ce que tu es
en train de taper ne bouge jamais.

**Écarté** : tout remplacer par ce que dit le serveur (ce que tu tapes dans la
case suivante disparaîtrait), et recharger la page après l'assistant (une
rustine, qui laissait la réécriture des anciennes valeurs).

**Le même défaut reste à un endroit, et je le dis** : sur le même écran, le
nom du client, l'adresse du chantier et tes coordonnées. L'assistant sait
changer les deux premiers ; l'écran te les montrerait d'avant jusqu'au
rechargement. La règle est prête, c'est noté dans `TODO.md`.

## Point 4 : le téléchargement

Rejoué **70 fois** contre l'appli construite, sans rien changer au test ni à
l'appli :

| Conditions | Passages | Rouges |
|---|---|---|
| au calme, l'un après l'autre | 20 | 0 |
| les quatre cœurs de la machine occupés à 100 % | 20 | 0 |
| trois copies en même temps, dix fois | 30 | 0 |

**Il n'est jamais tombé, donc je ne corrige rien.** Une correction sans rouge
qui se rejoue serait une supposition.

**Mon hypothèse, dite comme telle (confiance moyenne)** : le test lit le
libellé du bouton une seule fois, à l'instant où le fichier part, sans
attendre. Si l'écran met quelques millisecondes de plus à remettre
« Télécharger », le test lit encore « Un instant… ». Toi, tu ne verrais rien :
le libellé revient aussitôt après. Ce qui me ferait changer d'avis : un rouge
qui se rejoue, avec un bouton resté sur « Un instant… » plus d'une seconde.

S'il retombe pendant la batterie, je garde son journal entier et je le rejoue
seul, avant de toucher quoi que ce soit.

## Les tests

| Suite | Ce qu'elle tient | Vue rouge |
|---|---|---|
| `test-retour-apres-ecriture-e2e.ts` (neuve) | au doigt : un prix du catalogue et un message, puis retour ; l'écran au retour | oui, sur l'ancien code |
| `test-ecritures-declarees.ts` (étendue) | toute saisie de l'appli déclare, ou dit pourquoi non | oui, sur chaque fichier d'avant |
| `test-ligne-perdue-par-chaque-porte-e2e.ts` (neuve) | ta ligne et la TVA à 10 %, par quatre portes, écran et base | oui : la porte de l'assistant |
| `test-recaler-sur-la-base.ts` (neuve) | la règle de remise à jour, sans écran : ce qui vient d'ailleurs entre, ce que tu tapes reste | |
| `test-mo-dictee-partenaire-e2e.ts` (4 cas de plus) | marge et gars après la dictée : 2 160 €, 1 500 € à l'heure, une marge illisible refusée | |
| `test-feuille-main-oeuvre.ts`, `test-main-oeuvre-dictee-db.ts` | le même calcul des deux côtés | |

Avant la batterie, 17 suites du devis rejouées au doigt : **17 sur 17 vertes**.

## La batterie

Jouée le 17 décembre 2026, une seule fois pour les quatre points. Une première tentative s'est arrêtée à mi-chemin, sans un rouge : la machine a redémarré. Elle a été relancée telle quelle.

| Étape | Résultat |
|---|---|
| types, style, construction, mémoire du dépôt, fournisseurs d'IA | vertes |
| suites base de données | **725 sur 725** |
| suites navigateur | **251 sur 252** |
| connexion derrière un proxy | verte |

Le téléchargement du point 4 (`test-telecharger-document-e2e`) y est vert, comme les 17 suites du devis.

**Le seul rouge : `test-placer-mon-logo-e2e`**, cas « une photo couchée par son téléphone se range debout ». Il est déjà rouge sur `main` depuis hier, noté dans `TODO.md` (« cause non trouvée ») ; ce lot n'y change que la déclaration d'écriture des actions du logo, et le rouge l'a précédée. Rejoué seul sur la base de `main` puis sur ce lot (`verifier-rouge-prealable.ts`) : **vert des deux côtés**. Verdict du garde-fou : aucune régression nouvelle, la fusion est ouverte.

Ce rouge n'est pas corrigé ici : il sort des quatre points, et sa cause n'est pas trouvée. Je n'ai rien inventé pour le faire taire.

## Ce qui reste ouvert

| | Qui |
|---|---|
| le nom du client, l'adresse et tes coordonnées sur l'écran du devis, après l'assistant (même défaut que le point 3) | moi, au lot suivant, avec un test rouge d'abord |
| le rouge du logo couché, qui ne tombe qu'au milieu de la batterie : cause toujours pas trouvée | moi, sur ton « oui », dans un lot à lui |
