# Un prix dicté fait ce que fait un prix écrit

*15 décembre 2026. Ta demande : « je veux qu'à la dictée ça fonctionne aussi »,
puis le cyprès en démontage à son prix, et « si tu penses à d'autres choses,
teste-les aussi ».*

## Ce qui ne marchait pas

| Ce que tu faisais | Ce qui se passait |
|---|---|
| tu écrivais le prix sur la ligne du devis | le tarif naissait (lot de ce matin) |
| tu **dictais** « pose de pavé, 30 m², 1 500 € » | la ligne disait « 1 × 1 500 € », et **aucun tarif** ne naissait |
| tu dictais « 50 € le mètre carré » | aucun prix : la dictée n'avait pas de case pour un prix au m² |
| tu ajoutais une ligne au micro du devis | aucun tarif non plus |
| tu dictais « démontage d'un cyprès, 45 cm, 1 200 € » | le devis portait 1 200 €, mais **ta case démontage ne s'inscrivait pas** |
| tu dictais le même démontage **sans** prix | la ligne ne prenait même pas le prix de ta grille |

## Ce qui est corrigé

1. **Le prix dicté apprend comme le prix écrit.** Un seul endroit apprend
   d'une ligne du devis, et trois chemins y passent : la ligne tapée, la ligne
   ajoutée au micro, et la ligne dictée qui porte TON prix. Un prix calculé par
   Cause (grille, tarif, main d'œuvre) n'apprend jamais.
   (`src/server/services/apprendre-de-la-ligne.ts`)
2. **La ligne dictée garde sa mesure** : « 30 m², 1 500 € » donne « 30 m² × 50 € ».
   (`src/lib/quantite-commerciale.ts`)
3. **Un prix dit au mètre reste au mètre** : « 50 € le m² » se range à part, et
   c'est Cause qui multiplie, jamais l'IA. Dit sans la surface, rien n'est
   inventé : « à vérifier » te le dit. (`src/lib/prestation-structuree.ts`)
4. **La technique que tu dis compte** : « démontage », « avec rétention »,
   « au pied » désignent ta case, comme si tu avais répondu à la question.
   (`src/lib/grille-prix.ts`)

## Trouvé en route, et corrigé aussi

| | |
|---|---|
| « 45 cm au pied » | se lisait « abattage au pied » : la question de la technique n'était pas posée, et le prix n'était pas trouvé. C'est un diamètre. |
| « 65 cm de diamètre, 1 arbre » | se lisait « diamètre 1 » : ta case ne s'inscrivait pas. (`src/lib/mesures-arbre.ts`) |
| « Engazonnement (12,5 m²) » | laissait « 12,5 m² » dans la désignation du client et le nom du tarif. (`src/lib/libelle-client.ts`) |
| un forfait qui vend 30 m² | le tarif naissait au forfait ; il naît au m². (`src/lib/tarif-depuis-devis.ts`) |

## Les cas éprouvés, un par un

Chaque cas part de la réponse de l'IA et va jusqu'à Mes tarifs et Mes prix,
sous les droits de l'appli. Chacun a d'abord été vu **rouge**.

| Ce que tu dictes | Le devis | Ce qui s'inscrit |
|---|---|---|
| pavé, 30 m², 1 500 € | 30 m² × 50 € | tarif 50 € le m² |
| pavé, 30 m², « 50 € le m² » | 30 m² × 50 € = 1 500 € | tarif 50 € le m² |
| bordures, 12 ml, « 25 € le mètre » | 12 ml × 25 € = 300 € | tarif 25 € le ml |
| terre végétale, 8 m³, « 45 € le m³ » | 8 m³ × 45 € = 360 € | tarif 45 € le m³ |
| engazonnement, 12,5 m², « 8,40 € le m² » | 12,5 m² × 8,40 € = 105 € | tarif 8,40 € le m² |
| « mètres carrés », « m2 », « mètres linéaires », « mètres cubes » | m², m², ml, m³ | tarifs dans la bonne unité |
| 1 m³ de sable, 80 € | 1 m³ × 80 € | tarif 80 € le m³ |
| 5 arbustes, 200 € | 5 × 40 € | tarif 40 € l'unité |
| nettoyage, 150 €, sans quantité | 150 € au forfait | tarif au forfait |
| dalles, 30 m², 1 000 € | 1 000 € (33,333… ne se facture pas) | tarif 33,33 € le m² |
| trois travaux ensemble | trois lignes mesurées | trois tarifs |
| pavé à 50 € alors que **ton** tarif est à 45 € | 50 € | ton tarif reste à 45 € |
| pavé à 50 € sur un tarif né d'un devis à 40 € | 50 € | le tarif passe à 50 € |
| un tarif que tu as retiré | ton prix | le tarif ne revient pas |
| la même dictée rejouée | aucune ligne doublée | aucun tarif doublé |
| haie de photinia, 40 ml, « 15 € du mètre » | 40 ml × 15 € | case photinia et prix général à 15 € |
| démontage d'un cyprès, 45 cm au pied, 1 200 € | 1 200 € | case démontage 40 à 50 cm à 1 200 €, **sans question** |
| la même, avec ta case **à toi** à 800 € | 1 200 € | ta case reste à 800 € |
| la même, sur une case née d'un devis à 900 € | 1 200 € | la case passe à 1 200 € |
| démontage avec rétention d'un chêne de 65 cm, 2 000 € | 2 000 € | case rétention 60 à 70 cm |
| abattage au pied d'un bouleau de 35 cm, 350 € | 350 € | case au pied 30 à 40 cm |
| démontage d'un cyprès, 45 cm, **sans prix**, ta case à 900 € | 900 € | rien (prix calculé) |
| abattage d'un érable de 45 cm au pied | la question « Comment s'abat-il ? » | rien tant qu'il n'a pas répondu |
| 3 tonnes de grumes, 300 € | 300 € | case grumes à 100 € la tonne |
| 2 jours à 2 hommes, et le pavé à 50 € le m² | ligne mesurée | tarif 50 € le m² |
| un travail sans prix, chiffré par ton tarif | ton tarif | aucun tarif de plus |
| un prix dicté et un travail sans prix | les deux lignes | un seul tarif |
| une ligne ajoutée au micro du devis, avec prix | la ligne | son tarif |
| une ligne ajoutée au micro, sans prix | à chiffrer | rien |

**30 cas sur 30 verts.** Les quatre corrections ont été cassées exprès une
fois chacune : les cas concernés sont redevenus rouges, puis la correction a
été remise.

## Les vérifications jouées

| | |
|---|---|
| les suites de la base (`npm test`) | 711 sur 713 ; les deux rouges ne viennent pas de ce lot, voir plus bas |
| les 31 suites qui touchent le prix, la grille, la dictée | toutes vertes, rejouées après les deux dernières corrections |
| types, style, pansements, couches, code mort, tirets, flèches, nom Cause | verts |
| la fiche de l'assistant | « Un prix écrit ou dicté sur un devis devient un tarif », 5 questions ; 32 sur 32 |
| la batterie complète, le 16 décembre, sur ton « seulement tes lots » | 713 sur 713 suites base, 245 sur 246 navigateur, connexion derrière un proxy ; le seul rouge l'est aussi sur `main` sans ce lot (voir plus bas) |
| la voix, avec la clé OpenAI posée sur mon environnement | 12 dictées en voix de synthèse, formats iPhone et Android : tous les prix et toutes les mesures arrivent justes (voir plus bas) |

## Les rouges qui ne viennent pas de ce lot

| Suite | Ce qui se passe |
|---|---|
| fermeture de compte | rouge sur `main` tel quel, sans ce lot, après 23 h (heure UTC) : un règlement de douze ans se date un jour avant sa facture. Noté dans `TODO.md`. |
| documents légaux | rouge seulement sur une base d'essai qui a reçu les CGU d'une autre branche ; verte sur une base propre (12 sur 12). |
| le client choisit sa date (navigateur) | le jour proposé au client ne s'affiche pas ; rejouée sur `main` seul, elle rougit de la même façon. |

## Ta décision du 16 décembre

Un prix que tu as tapé toi-même dans Mes prix ou Mes tarifs ne bouge pas quand tu dictes un autre prix : ton « Non ». Le devis porte le prix dicté, ta case garde le tien. Un prix appris d'un ancien devis, lui, suit le dernier prix dit.

## La voix, essayée pour de bon

| Dit | Écrit |
|---|---|
| mille deux cents euros, deux mille euros, huit euros quarante | 1200 €, 2 000 €, 8,40 € |
| trente mètres carrés, douze mètres linéaires, huit mètres cubes | juste, les douze fois |
| douze mètres carrés cinquante | « 12 m² 50 » : à l'IA de lecture de comprendre 12,5 |
| photinia | **« Fautigna »** |
| bouleau | **« boulot »** |

Les deux essences mal entendues peuvent envoyer le prix dans la mauvaise case. La correction (souffler les essences de ta grille à la transcription) se fera à part. À confirmer avec ta vraie voix.

## Ce qui reste

| Quoi | Qui |
|---|---|
| la chaîne entière en voix, jusqu'à Mes prix, avec ta vraie IA de lecture | toi : poser la clé Anthropic sur l'environnement de l'agent |
| ce que la **vraie** IA fait de « 50 € le mètre carré » : `npm run verifier:chaine-dictee` sur ton espace (ta dictée avec des prix y est la troisième) | toi, une commande ; pas vérifiable ici, il n'y a pas de clé |
| un prix au m² dit **sans** la surface ne crée pas de tarif : il est signalé « à vérifier ». Le faire demande une case de plus en base | à décider plus tard ; noté dans `TODO.md` |

Le détail technique : `ARCHITECTURE.md` §704.
