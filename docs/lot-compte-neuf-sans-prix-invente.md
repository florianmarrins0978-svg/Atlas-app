# Ton devis sur un compte neuf : verdict du lot

6 décembre 2026. Ta capture : compte tout juste créé, dictée sans aucun prix, « une journée à 3 bonhommes ». Le devis portait 1 100 € sur le cerisier, aucune ligne de main d'œuvre, et le chêne, le charme et le pin sur une seule ligne. Ta question : *« c'est des problèmes qu'on a corrigés, recorrigés ; comment ça se fait qu'on a encore ce problème-là ? »*

## En bref

| | |
|---|---|
| **Le prix de 1 100 €** | **corrigé** : plus aucun prix ne se calcule depuis des coûts que tu n'as pas réglés |
| **La main d'œuvre absente** | **corrigée** : ta journée à trois a sa ligne, « à chiffrer » tant que ton prix du jour par homme n'est pas réglé |
| **Les lignes entassées** | **corrigées** : un arbre par ligne ; broyage et évacuation restent sur le travail principal |
| **Ce que j'attends de toi** | ton prix du jour par homme dans tes tarifs ; et `npm run verifier:chaine-dictee` sur ton espace |
| **Batterie** | **verte**, 6 décembre 2026 : 656/656 suites base, 229/229 suites navigateur, connexion derrière un proxy réussie. Livré sur `main` |

## Pourquoi ça revenait

Ce n'était pas la dictée. Les trois défauts venaient du code, et deux d'entre eux n'avaient jamais été corrigés à la racine.

| Défaut | D'où il venait | Pourquoi les corrections d'avant ne l'ont pas arrêté |
|---|---|---|
| 1 100 € inventés | sans tarif, l'appli calculait un prix avec des coûts que la base pose toute seule à la création d'un compte : 200 € le jour d'un ouvrier, un chef d'équipe à 280 € **ajouté en plus de tes trois hommes**, 35 € de déplacement, 20 % de marge. 1 jour × 3 hommes : 1 098 €, arrondis à 1 100 €. Aucun écran ne permet de régler ces coûts | le 7 août (les 858 €), la correction a fait lire **d'abord** ton tarif au jour. Le calcul est resté en dessous, pour les comptes qui n'en ont pas : c'est-à-dire tous les comptes neufs. Ton compte de tous les jours en a un, donc personne ne le voyait plus |
| main d'œuvre absente | les jours et les hommes dictés n'avaient une ligne que si un prix du jour par homme existait. Sans lui, ils ne servaient qu'au calcul inventé : fondus dans les 1 100 € | même raison : chez toi, le tarif existe |
| lignes entassées, détails mélangés | le découpage réunissait sur une ligne **tous les travaux d'une même sorte** : trois élagages, une ligne. Leurs trois détails s'empilaient au pied de cette ligne, après « Élagage d'un pin » : la cohabitation (le chêne) et la tête de chat (le charme) se lisaient comme des gestes sur le pin. L'IA, elle, les avait bien rangés chacun à son arbre | la règle du 8 août (accessoires sur le travail principal) avait été écrite par sorte de travail, et rien ne l'éprouvait avec deux arbres de la même sorte |

## Point par point

| Point | Verdict | Le fichier |
|---|---|---|
| Plus de prix calculé depuis les coûts par défaut | fait : sans tarif ni grille, aucun prix ; le devis s'écrit « à chiffrer » | `src/server/chiffrage/proposition-prix.ts` |
| La main d'œuvre dictée sans prix du jour | fait : une ligne « Main d'œuvre », 3 jours/homme, à chiffrer, avec ses trois hommes (la feuille Main d'œuvre se rouvre dessus) | `src/server/chiffrage/proposition-prix.ts`, `src/server/services/devis-depuis-dictee.ts` |
| Un arbre par ligne, chacun avec SON détail | fait : chaque travail a sa ligne et son détail dessous (« Élagage d'un chêne / Taille de cohabitation… », « Taille d'un charme / Taille en tête de chat », « Taille d'un pin / Suppression du bois mort et des nids de chenilles ») ; broyage et évacuation rejoignent le premier abattage ; un même travail dicté deux fois reste une ligne | `src/lib/lignes-vendables.ts` |
| Le message du devis sans prix | corrigé : il disait « la dictée ne dit ni la durée ni l'équipe », faux dans ton cas. Il dit désormais « Aucun de vos prix ne correspond, ni celui du jour par homme. » | `src/server/services/devis-depuis-dictee.ts` |

## Ta seconde lecture : le pin et le camion

Ce que tu as vu sur le devis rejoué : *« l'élagage du pin et l'échenillage, c'était la même chose »* et *« on avait dit que le camion ne devait jamais apparaître sur le devis »*.

| Point | Verdict | Le fichier |
|---|---|---|
| Le camion sur le devis | **corrigé** : le camion dicté ne prend plus de ligne. Le broyeur garde la sienne (tu l'as laissé, et ta règle du 21 octobre le chiffre) | `src/lib/camion-hors-du-devis.ts`, `src/server/chiffrage/proposition-prix.ts` |
| Le pin sur deux lignes | **corrigé dans la consigne de l'IA** : ce qu'on enlève d'un arbre pendant qu'on le taille (bois mort, nids de chenilles, lierre, gui) va sous sa taille, sur la même ligne. Et elle recopie tes mots : plus de « processionnaires » que tu n'avais pas dit | `src/server/ai/services/extraction-service.ts` |

**Pourquoi le camion revenait.** Ta règle du 5 août le sortait du devis. Le 19 octobre, tout le matériel dicté a pris sa ligne « à chiffrer » (*« les 3 sacs de ciment »*) : le camion est passé avec, et personne ne l'a vu, parce que rien n'éprouvait ta règle du 5 août.

**Ce que j'ai décidé.** Un matériel qui nomme le camion ET un autre engin (« un camion à broyeur ») garde sa ligne : caché à tort, c'est un broyeur que tu ne ferais pas payer ; montré à tort, tu le vois et tu le retires.

**Une erreur de ma part, corrigée ici.** Je t'ai montré ce devis rejoué avec le pin sur deux lignes et le camion dessus, sans te les signaler. C'est toi qui les as vus.

**Ce qui ne se prouve pas ici.** Le pin dépend de ce que l'IA répond, et ce poste n'a pas de clé. Ta dictée est entrée dans le contrôle qui l'appelle pour de bon : sur ton espace, `npm run verifier:chaine-dictee`. Ici, j'ai prouvé que ce contrôle refuse ta capture et accepte la ligne unique.

| Qui tranche | |
|---|---|
| **toi** | si tu poses un prix « Camion » dans tes tarifs, il ne se compte plus nulle part. Tu disais le 5 août *« ça change le prix »* : faut-il l'ajouter à la main d'œuvre, ou le laisser hors du devis ? |

## Ce que j'ai trouvé en route, et corrigé dans le même lot

| | |
|---|---|
| **Le détail sous chaque arbre** | il ne restait sous le nom que si un prix existait. Sans le prix inventé, il aurait disparu de ton devis. Il reste désormais, prix ou pas |
| **Une phrase fausse** | un camion dicté sans prix faisait annoncer « ces montants viennent de vos prix d'achat » au-dessus d'un devis sans aucun montant |
| **« Calculé depuis vos paramètres »** | l'étiquette de l'écran Prix ne pouvait plus paraître : retirée du code. Rien ne change à l'écran (pas regardé ici : un serveur demande ton « oui ») |

**Une erreur de ma part, corrigée ici.** Ma première version de ce document, et le test de ton cas, mettaient « Taille de cohabitation avec la maison » sous le pin : j'avais lu ta capture comme elle s'affichait, c'est-à-dire de travers. Ce détail est celui du chêne ; le test porte désormais les trois détails, chacun à son arbre.

## Ce que j'ai trouvé, et pas touché

| | Qui tranche |
|---|---|
| **L'assistant calcule encore un prix avec les mêmes coûts par défaut** (son outil de chiffrage). Même défaut, autre chemin | toi : le retirer, ou le faire refuser tant que tes coûts ne sont pas réglés |
| **« Élagage » avec un É majuscule n'est pas reconnu** quand l'IA ne donne pas la sorte de travail | à corriger dans un lot à part, test rouge d'abord |
| **Le panneau sans prix propose « Compléter la durée et l'équipe »** même quand tu les as dictées ; ce qui manque, c'est ton prix du jour | toi, sur une maquette |

## Les tests

| | |
|---|---|
| **Vus rouges puis verts** | `test-lignes-vendables.ts` : ta dictée donne quatre lignes (cerisier avec l'évacuation, chêne, charme, pin), deux démontages donnent deux lignes, et chaque détail reste sous son arbre. Sur l'ancien code, ce dernier cas rend mot pour mot la ligne de ta capture |
| **Réécrit** | `test-proposition-prix.ts` exigeait le prix inventé (1 670 €) : il exige désormais l'inverse, et la ligne de main d'œuvre |
| **Ajouté** | `test-main-oeuvre-dictee-db.ts`, « compte neuf, une journée à trois hommes » : ta dictée entière, jusqu'au devis écrit |
| **Joués ici, au vert** | types, style, `test-lignes-vendables`, les contrôles de forme (tirets, flèches, pansements, couches, code mort, nom Cause) |
| **La batterie** | **verte**, 6 décembre 2026 : 656/656 suites base, 229/229 suites navigateur, connexion derrière un proxy réussie. Les suites ci-dessus y sont toutes, avec `test-camion-hors-du-devis` et `test-chaine-dictee-attendue` |
| **Pas vérifiable ici** | que l'IA elle-même tienne le pin sur une ligne : il faut une clé, donc ton espace |

## Ce qui reste

1. `npm run verifier:chaine-dictee` sur ton espace : c'est le seul contrôle qui dit si l'IA respecte la règle du pin.
2. Ton prix du jour par homme, dans **Réglages, Tarifs** : dès qu'il existe, ta journée à trois se chiffre toute seule.
