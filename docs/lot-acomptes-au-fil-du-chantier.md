# Les acomptes au fil du chantier : la planche

**Le 19 décembre 2026.** Un lot de planche : rien n'est codé dans `src/`
(`CLAUDE.md` §3 bis). Niveau 1 (`npm run niveau`, mesuré sur ce seul lot).

**La planche :**
`https://florianmarrins0978-svg.github.io/Atlas-app/soignee/acomptes-au-fil-du-chantier.html`

## La demande

> « Ok, donc ça c'est un problème parce que il faut qu'il soit noté en tant que chèque. Et comment on peut faire pour l'ajouter avant la facture? Si c'est un chantier qui dure sur 6 mois, il faut pouvoir noter tous les acomptes. Il y en aura peut-être 5 ou 6. Il faut les noter au fur et à mesure. »

« ça » : la remise d'un chèque que la banque reconnaît est notée « virement ».

## Ce qui se passe aujourd'hui, lu dans le code

| Point | Ce que fait l'appli | Où |
|---|---|---|
| la remise de chèque | le « Oui » de la carte écrit `moyen: "virement"`, quel que soit le libellé de la banque, sur une facture comme sur un acompte de devis. La carte s'intitule « Virement reçu » même sur « REMISE CHEQUE » (vu sur l'écran figé) | sur `main` : `src/server/repositories/banque.ts:256` (une facture) ; sur `lot/acompte-decoche`, pas encore sur `main` : `banque.ts:277, 559, 600` (l'acompte d'un devis compris) ; le titre : `src/app/Notifications.tsx:594` |
| un chèque déjà noté | sur une FACTURE, la remise du même montant se relie au chèque noté au lieu d'en noter un second | `banque.ts:238-251` (`confirmerDans`, sur `main`), éprouvé par `scripts/test-banque-db.ts:186` |
| noter un acompte avant la facture | impossible : un règlement se note sur une facture, et la facture ne naît qu'à « Créer la facture », qui arrête le chantier (`termineAt`) | `src/server/repositories/factures.ts:784-787` |
| combien d'acomptes | trois au plus sur le devis : à la signature, à mi-parcours, à l'avancement | `src/lib/acomptes-devis.ts:51-54` ; refus `src/server/repositories/devis.ts:623` |
| la TVA d'un acompte | Ma TVA ne lit que les factures **émises** : un acompte reçu en juillet, sur une facture envoyée en décembre, est absent du relevé de juillet jusqu'en décembre, puis y apparaît après coup, **daté de juillet**, dans un mois peut-être déjà déclaré | `src/server/repositories/paiements-facture.ts:162` ; la date reprise par la banque : `banque.ts:599` sur `lot/acompte-decoche` |
| un chantier long, au planning | un chantier dont la date de début est passée bascule en « fini » dès le lendemain, et sa feuille propose « Créer la facture » | `src/lib/onglet-chantier.ts:56`, `src/lib/portes-du-planning.ts:80-88`. Vu sur le planning figé |

## Ce que la planche propose

Quatre états, sur ses vrais écrans figés (`appli/scripts/acomptes-au-fil-du-chantier/figer.mjs`) :

1. **Le chantier.** Au planning, la feuille du chantier porte une ligne de
   plus, « Les acomptes », avec leur total. Un appui la déplie : chaque
   acompte noté (son jour, son moyen avec son dessin, son montant), puis
   « Noter un acompte ». Ce bouton ouvre **la feuille du moyen de l'appli**,
   ses quatre tuiles, avec un montant à taper et « reçu aujourd'hui », qu'un
   appui change en calendrier. Sans montant, une tuile ne note rien. Une
   tuile touchée ajoute l'acompte à la liste, et le total change. **Aucune
   limite de nombre.** Un acompte touché rouvre la même feuille pour le
   corriger, avec « Retirer cet acompte ».
2. **La banque.** La carte de l'accueil s'intitule « Chèque déposé » quand le
   libellé de la banque le dit, et demande « C'est le chèque noté le
   19 décembre sur son chantier ? ». « Oui » : « Relié au chèque noté. Il ne
   compte pas deux fois. »
3. **Chèque pas noté.** La même carte, sur un chèque qu'il avait oublié de
   noter : « C'est l'acompte 30 % du devis de M. Aubert ? ». « Oui » : « Noté
   en chèque le 16 juillet, sur le chantier de M. Aubert. »
4. **À la facture.** La vraie facture, ses cinq acomptes cochés, chacun avec
   son jour et son moyen, et le net à payer qui en tient compte.

## Ce que ça demanderait au code, s'il la choisit

| | |
|---|---|
| un acompte noté sans facture | une table neuve, rattachée au chantier (étendre d'abord, `.claude/rules/deployment-safety.md`) ; à « Créer la facture », chacun devient un règlement coché, comme le font les acomptes reçus par la banque sur `lot/acompte-decoche` (`porterLesAcomptesRecus`, `banque.ts:588`) |
| la TVA | **Ma TVA doit les compter le mois où ils sont reçus**, facture ou non : la TVA d'un acompte sur une prestation de services est due à l'encaissement (CGI art. 269-2-c, déjà cité dans `src/lib/exigibilite-tva.ts:14-17`). C'est la racine du défaut de la ligne « la TVA d'un acompte » ci-dessus, qui touche aussi les acomptes reçus par la banque du lot de l'acompte à cocher, pas encore sur `main` |
| la remise de chèque | le moyen lu dans le libellé de la banque quand il le dit (« REMISE CHEQUE », « REM CHQ », « VERSEMENT ESPECES », « REMISE CB », « VIR ») ; sinon la feuille des quatre tuiles au « Oui ». La remise se relie à un acompte noté du même montant, comme elle se relie déjà à un chèque noté sur une facture |
| ce qui partirait | le `moyen: "virement"` écrit d'office : `banque.ts:256` sur `main`, et ses deux sœurs du lot de l'acompte à cocher (`banque.ts:559, 600` sur `lot/acompte-decoche`) |

## Ce que la correction a supprimé

Dans `src/`, rien : c'est une planche. Ce qu'un lot codé supprimerait est
dans le tableau ci-dessus (le moyen écrit d'office).

## Fait autrement, ou refusé

| | Pourquoi |
|---|---|
| une ligne, pas un bouton plein | la feuille d'un chantier commencé porte déjà « Créer la facture » en bouton plein, et la règle en veut un seul (`src/app/planning/PortesDuChantier.tsx:84-87`) |
| au planning, pas sur le devis | c'est là qu'est le chantier pendant six mois, à deux appuis ; le devis est une pièce, et la facture n'existe pas encore |
| le montant vide, jamais deviné | un champ sans source reste vide (`CLAUDE.md` §4). Dans l'appli, le prochain acompte de l'échéancier du devis, s'il en reste un, serait une source |
| les trois échéances du devis restaient trois, dans la planche | l'échéancier est ce que le devis promet ; les acomptes notés sont ce qui est arrivé, sans limite. Sa réponse du 19 décembre lève aussi la limite du devis (ci-dessous) |
| le moyen de la banque lu dans son libellé, sans tuile | « Le moyen se touche, il ne se suppose pas » vaut quand rien ne le dit ; ici le relevé de la banque le dit. Taper « Chèque » à chaque remise serait un appui pour rien |
| une facture sans échéancier dans l'écran figé | un devis envoyé est immuable (trigger `empecher_modification_devis_envoye`) : la facture figée est celle d'un devis sans acompte prévu, ses acomptes nommés « Acompte » |
| la feuille du moyen figée sur le lot de l'acompte à cocher | ses quatre tuiles sont codées sur `lot/acompte-decoche` (pas encore sur `main`, il attend sa batterie) ; c'est elle que la planche reprend, sans la redessiner |
| le calendrier de la date en anglais sur l'image d'essai | le navigateur d'essai parle anglais ; sur son téléphone, le calendrier est le sien |

## Ses réponses du 19 décembre, après la planche

| Il a écrit | Ce que ça décide |
|---|---|
| « Oui aucune limite d'acompte sur un devis ou sur une facture » | le lot codé retire la limite de trois sur le devis (`ACOMPTES_MAX`, `src/lib/acomptes-devis.ts:54`, et son refus, `src/server/repositories/devis.ts:623`). Les trois moments nommés (`MOMENTS_ACOMPTE`, `acomptes-devis.ts:51`) ne nomment pas un quatrième : leur suite se dessine avec le reste |
| « lorsque je note un acompte et qu'après je veux créer la facture, l'acompte que j'ai noté n'apparaît pas » | vrai dans la planche : sa facture est l'écran figé, ses cinq règlements écrits en dur, et la liste du chantier ne la repeint pas. Son espace est arrêté depuis le 10 décembre (fiche n° 47, dernière écriture 2026-12-10T19:22Z) : c'est bien la planche qu'il jouait |
| « Si c'est juste une erreur sur la planche pas besoin de la corriger ! », puis « Tant que ça fonctionnera dans lappli » | la planche reste telle quelle. Le lot codé porte une suite navigateur qui part de son geste : noter un acompte au planning, puis « Créer la facture », et lire l'acompte coché sur la facture et le net à payer baissé d'autant |
| « Montre moi juste comment j'arrive sur cette rubrique », puis, devant les quatre captures du chemin, « Très bien code ça pas de batterie » | le dessin est choisi ; le lot se code, sans batterie |

## Les contrôles

| Contrôle | Résultat |
|---|---|
| `npm run niveau` | niveau 1, aucun contrôle exigé |
| un parcours joué comme lui (scratchpad, `jouer-acomptes.mjs`) : 26 appuis et 35 vérifications : déplier, noter sans montant (refusé), taper, changer le jour, noter en chèque, un sixième en virement, « Annuler », corriger le deuxième, retirer le sixième, la poignée, les portes, « Créer la facture », chaque carte avec « Oui », « Annuler », « Non », la facture | vert, 0 erreur, 390 px de large ; 2 boutons sans mot : le voile invisible de l'accueil, `aria-hidden` |
| `test-aucun-tiret`, `test-aucune-fleche`, `test-nom-cause`, `test-garde-tirets`, `test-planche-figee-barre`, `test-assembler-site`, `test-pages-legales-uniques` | verts |

## Ce qui reste ouvert, et qui le tranche

| | Qui |
|---|---|
| ~~ce dessin : la ligne « Les acomptes » au planning, et la banque qui lit son libellé~~ | choisi le 19 décembre : « Très bien code ça » |
| ~~six échéances imprimées sur le devis, ou trois comme aujourd'hui~~ | tranché le 19 décembre : aucune limite, sur le devis comme sur la facture |
| au régime des débits (une option demandée à l'impôt), la TVA d'un acompte reçu avant la facture : à l'encaissement aussi, d'après ma lecture (confiance moyenne) | son comptable |
| un chantier de six mois bascule en « fini » le lendemain de son début (`onglet-chantier.ts:56`) : où le retrouve-t-il au troisième mois ? Lu dans le code, pas regardé à l'écran | à regarder avant de coder |
| une remise de plusieurs chèques d'un coup (un seul montant pour deux clients) | à dessiner si ça lui arrive |
