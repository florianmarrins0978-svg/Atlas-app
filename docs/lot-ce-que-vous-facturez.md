# Ce que vous facturez : le réglage, la question de chaque facture, la ligne « Opérations », l'option pour les débits et BT-23

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| Le réglage « Vous facturez » dans Mon entreprise (sa B : rien de coché, la première facture le demande) | **codé** : trois rangées sous « Votre TVA », aucune cochée tant qu'il n'a pas répondu ; sans réponse, « Envoyer » nomme « Ce que vous facturez » dans la liste de ce qui manque, et « Compléter » mène à Mon entreprise | `src/app/reglages/CeQueVousFacturez.tsx`, `src/lib/mentions-manquantes.ts:223`, migration `drizzle/0262_ce_que_vous_facturez.sql` |
| Chez qui répond « Les deux », la carte « Cette facture » (sa A) | **codé** : sous les lignes du brouillon, « Prestations, Vente, Les deux », « Prestations » d'office ; absente d'une facture émise et chez qui n'a pas répondu « les deux » | `src/app/chantiers/[id]/facture/FactureClient.tsx:1123`, `majCategorieDeLaFacture` (`src/server/repositories/factures.ts:2018`) |
| Le papier (« proposé ») | **codé** : « Opérations » dans les références en haut à droite, facture et facture d'acompte ; *« Option pour le paiement de la taxe d'après les débits. »* parmi les mentions, chez qui a pris l'option, seulement si la facture porte de la TVA et des prestations. La plus longue, « Livraisons de biens et prestations de services », passe à la ligne sous « Opérations » sans rien chevaucher (PDF d'une facture « Les deux » rendu et regardé) | `referenceDesOperations` (`src/server/pdf/facture-pdf.ts:106`), `mentionsDeTva` (`src/lib/mention-de-la-facture.ts`) |
| Ce que la pièce partie garde | **codé** : le réglage, l'option et le choix de la facture sont figés à l'émission ; les changer ensuite ne touche ni le papier ni le fichier d'une facture partie | `identiteDeLEmetteur` (`src/server/repositories/factures.ts:382`), `scripts/test-cadre-de-facturation-db.ts` |
| BT-23 dans la Factur-X (BR-FR-08) | **codé** : S1, B1 ou M1 ; sans catégorie, la Factur-X se refuse. Les règles françaises de la FNFE ne refusent plus rien sur les factures types | `cadreDeFacturation` (`src/lib/cadre-de-facturation.ts:64`), `src/lib/facture-x.ts:194` et `:350`, `scripts/test-facture-x.ts` |
| Les mots du devis (« me vas ») | **codé** : le rappel du devis dit la phrase de la facture mot pour mot, sans les 40 € pour un particulier | `phraseDuRetard`, `src/lib/conditions-documents.ts:266` |
| La facture d'un passage d'entretien, partie avec son compte rendu | **corrigé** (le même défaut ailleurs) : elle partait sans regarder ce qui manque ; elle attend désormais dans Terminés | `src/server/repositories/contrats-entretien.ts`, `scripts/test-contrats-entretien-db.ts` |
| L'option pour les débits sur une vente de biens | **corrigé** : elle ne s'imprime plus sur une facture « Vente » ; l'option ne vaut que pour des prestations (CGI, art. 269, 2-c ; 242 nonies A, I-11° bis : « Lorsque le prestataire a opté ») | `mentionsDeTva` (`src/lib/mention-de-la-facture.ts`), `scripts/test-facture-x.ts` (cas des débits) |
| L'avoir | **corrigé** : il écrivait « prestation de services » en dur, quelle que soit sa facture, et ne portait que la mention de la franchise. Il redit la catégorie de sa facture (rien sur une facture d'avant la migration 0262, qui n'en disait rien) et ses mentions de TVA : l'autoliquidation, l'option pour les débits (CGI, art. 289, I-5 : l'avoir porte les mentions de la facture) | `src/server/pdf/avoir-pdf.ts`, `scripts/test-cadre-de-facturation-db.ts` (deux cas, rouges sans la correction) |
| BT-8, le moment où la TVA est due, dans la Factur-X | **pas exigé** : aucune règle française de la FNFE ne le nomme (schématrons v1.4.0 : `BR-FR-Flux2-Schematron-CII.sch` ne contrôle que l'année de BT-7, BR-FR-03) ; la norme européenne interdit seulement BT-7 et BT-8 ensemble (BR-CO-03). Le papier porte la mention | les schématrons de la FNFE, v1.4.0 du 4 septembre 2026 (page « ressources » de la FNFE), `BR-FR-Flux2-Schematron-CII.sch` et `FACTUR-X_EN16931.sch`, lus le 27 décembre 2026 |
| La TVA d'une vente de biens (sa A, second temps) | **codé** : due le mois de sa facture, ou de l'acompte payé avant (CGI, art. 269, 2-a). Qui ne vend que des biens lit dans Mon entreprise une seule ligne cochée, « Le mois de la facture » ; chez qui fait les deux, « Je reverse la TVA de mes prestations ». Le relevé, Ma TVA, TVA collectée, la phrase sous « Envoyer », le FEC et le registre des ventes lisent la même règle, une fois par facture, sur le réglage écrit | `regimeDeCeQuiEstFacture` (`src/lib/exigibilite-tva.ts:61`), `src/app/reglages/ExigibiliteTva.tsx:155`, `assemblerReleve` (`src/server/repositories/factures.ts:3278`), `src/lib/fec-import.ts:181` |
| Une entreprise à l'étranger (sa A, second temps) | **codé** : la case « À l'étranger » sous les numéros d'une entreprise ; cochée, la case SIRET part, la fiche le retient (migration 0263), sa facture part en PDF, sans Factur-X ni plateforme | `casesDuClient`, `recoitLaFactureElectronique` (`src/lib/civilite.ts`), `drizzle/0263_entreprise_a_l_etranger.sql`, `pieceDeLaFacture` |
| Le SIRET caché d'une fiche (trouvailles 4 et 5 de la seconde revue) | **corrigé** : une case cachée ne refuse plus l'enregistrement et garde ce que la fiche portait ; un SIRET caché ne part plus sur un devis, une facture ou une facture d'acompte. Le même défaut valait pour une fiche repassée sur Mr ou Mme, et pour le n° TVA et le code service | `enregistrerSesCoordonneesAction` (`src/app/clients/[id]/coordonnees/actions.ts:91`), `siretDuClient` (`src/lib/civilite.ts:128`) |
| Un particulier n'a pas de SIRET (sa règle, troisième temps) | **corrigé** : une fiche dont la civilité a été retirée (la pastille touchée une seconde fois) laissait partir le SIRET resté en base sur le devis, la facture, leur papier et la Factur-X, sous « Mr. Jean Morel ». La règle lit ce qu'est le client : sa civilité, sinon son nom | `siretDuClient` (`src/lib/civilite.ts:128`), `clientDuBrouillon` (`src/lib/client-du-brouillon.ts:77`), `scripts/test-siret-du-client-db.ts` (11 situations en base) |
| Un client public garde son SIRET | **fait autrement que sa phrase** (« seulement une entreprise ») : une mairie, un collège, un département ont un SIRET, et Chorus Pro le demande | `casesDuClient` (`src/lib/civilite.ts:101`), le cas « un client public » de `scripts/test-siret-du-client-db.ts` |
| La facture d'acompte et ses deux boutons (trouvaille 5 de la troisième revue) | **corrigé** : elle imprimait le nom figé du devis et se jugeait sur la fiche du jour ; renommée en société, elle partait en « Mr. Jean Morel » sous un SIRET. Elle, le bouton « La faire » du planning et celui de la facture se jugent sur le nom qu'elle imprime | `clientDeLaFactureDAcompte` (`src/lib/facture-d-acompte.ts:64`), `factures-d-acompte.ts:84`, `paiements-facture.ts:920` et `:1319` |
| « Mr. » devant une collectivité sans pastille (trouvaille 2 de la troisième revue ; sa réponse, quatrième temps : *« 2 ok, de toute façon il écrira MR si besoin »*) | **corrigé** : « Collège Jules Verne » ou « Département de Loire-Atlantique », nommés sans pastille, s'impriment sans « Mr. » ; son « Mr » touché le pose. Un chantier déjà créé garde son nom | `avecCivilite` (`src/lib/civilite.ts:514`), `scripts/test-civilite.ts`, `scripts/test-siret-du-client-db.ts` (le chantier créé et son devis) |
| Une prestation partie avant « Des ventes de biens » (trouvaille 1 de la seconde revue) | **corrigé** : la règle s'appliquait deux fois, à l'entreprise puis à la facture ; la prestation passait aux débits, un mois déclaré changeait, et le FEC la mettait au 44571 impayée. Elle attend désormais son paiement | `exigibiliteDe` (`src/server/repositories/paiements-facture.ts:144`), `ReleveTva.reglage`, `scripts/test-cadre-de-facturation-db.ts`, `scripts/test-dossiers-comptables-db.ts` |
| Depuis quand le SIRET du client est obligatoire (sa demande, quatrième temps : *« va te renseigner »*) | **renseigné** : le 1er septembre 2026 pour une grande entreprise ou une ETI, le 1er septembre 2027 pour une PME ou une micro-entreprise. Confiance haute (90 %) : la note d'application de l'article n'a pas été lue sur Légifrance (refusée), la date vient de la loi et de Service-Public ; elle changerait si sa comptable ou une source officielle disait l'inverse | CGI, annexe II, art. 242 nonies A, I-1° (rédaction du décret 2024-1195, lue dans le code sur codes.droit.org) ; loi 2023-1322, art. 91 ; Service-Public F31808, vérifiée le 11 août 2026 |
| Le SIRET du client exigé | **codé au 1er septembre 2027** : ce jour-là, la facture d'une entreprise établie en France ou d'un client public attend son SIRET comme l'adresse (« Il manque une mention obligatoire. Le SIRET du client »). Pas d'un particulier, pas d'une entreprise à l'étranger. Avant, rien ne change | `siretDuClientManque` (`src/lib/mentions-manquantes.ts:112`), `JOUR_DU_SIRET_DU_CLIENT` (`:109`), `manquesDeLaFacture` (`:255`), sur la règle du SIRET imprimé (`attendUnSiret`, `src/lib/civilite.ts:142`) |
| La facture d'acompte | **codé** : elle attend le même SIRET, le même jour | `refusDeLaFactureDAcompte` (`src/lib/facture-d-acompte.ts:54`) |
| La question à sa comptable (sa réponse : *« 4 oui pour la comptable »*) | **ajoutée et publiée** : question 16, la date, dès aujourd'hui, et le client public | `appli/soignee/questions-au-comptable.html` (`#q16`) |
| La case SIRET d'une société sans pastille (sa réponse : *« 3 ok »*) | **planche publiée** : A, « Entreprise » allumée d'office ; B, les cases ouvertes sans pastille. Attend son choix | `appli/soignee/societe-sans-pastille.html`, `docs/lot-planche-societe-sans-pastille.md` |

Livré sur la branche `claude/relaxed-noether-61oz7k` seulement. Niveau 3 (« l'argent ») : la batterie et `main` attendent son go.

## La demande

> Vous facture la B
> Les deux la A
> Le papier et client je choisis proposé

> La planche rappel des pénalité me vas

> Écoute, on fait tout avant de jouer une batterie. Donc faisons toutes les corrections et les planches.

> Continue

Le second temps :

> Je vois pas la planche avec à l'étranger

> La À

> Sur la planche précédente la À aussi

Le troisième temps :

> Un client particulier n'a pas de siret seulement une entreprise
> Vérifie qu'il n'y a pas de doublon pas de rustine tout soit corriger à la racine
> Je veux des teste en base réel pour vérifier avec plusieurs situation que tout fonctionne et rien n'ai passer ailleurs
> Corrige à chaque problème et revérifie que ça fonctionne

Le quatrième temps, en réponse à quatre questions (depuis quand le SIRET du client est obligatoire ; retirer le « Mr. » d'une collectivité sans pastille ; dessiner la case SIRET d'une société sans pastille ; la question à sa comptable) :

> 1 je sais pa va te renseigner je te donne accès à tout les site que tu veux
> 2 ok, de toute façon il écrira MR si besoin
> 3 ok
> 4 oui pour la comptable

## Ce qui se passait

La Factur-X de Cause tombait sur BR-FR-08 : aucune trace, dans `src/`, de ce que l'artisan facture (`docs/facture-electronique-plateforme-comprise.md`). Le papier ne disait pas non plus la catégorie des opérations (242 nonies A, I, 8° bis de l'annexe II du CGI), ni l'option pour les débits (11° bis) que Mon entreprise connaît déjà (`ExigibiliteTva.tsx`). Le rappel des pénalités du devis avait sa propre rédaction, et donnait les 40 € à un particulier.

## La correction

**Premier temps.**

- **La règle** : `src/lib/cadre-de-facturation.ts`, les trois réponses (`CE_QUE_L_ON_FACTURE`), la catégorie d'une facture (`categorieDeLaFacture` : rien sans réglage ; le réglage, sauf chez qui fait les deux, où la facture dit la sienne, « Prestations » d'office), les mots du papier (`MOTS_DES_OPERATIONS`), le cadre de facturation (`cadreDeFacturation`).
- **La base** (migration 0262, étendre seulement, sans `UPDATE`) : `entreprises.ce_que_vous_facturez`, et sur la facture `entreprise_ce_que_vous_facturez`, `entreprise_tva_sur_les_debits`, `categorie_operations`, chacune avec sa contrainte. Une entreprise existante n'a pas de réponse : c'est sa B, la première facture la demande.
- **L'émission** fige le réglage et l'option comme le reste de l'émetteur (`identiteDeLEmetteur`) ; le déclencheur `trg_facture_immuable` laisse passer l'écriture de l'arrêt et rien après.
- **Ce qui manque** : `manquesDeLaFacture` prend le réglage ; `refusDeLaFactureDAcompte` aussi, avec sa phrase.
- **Le papier** : `referenceDesOperations`, dans la facture et la facture d'acompte ; les mentions de TVA d'une pièce dans une seule règle, `mentionsDeTva` (l'autoliquidation, sinon la franchise, sinon l'option pour les débits sur des prestations), que `mentionDeLaFacture` pose en notes sans code.
- **L'avoir** : il redit la catégorie de sa facture et prend `mentionsDeTva`, la règle de la facture.
- **L'écran** : `CeQueVousFacturez` dans Mon entreprise, sur `ChoixEnRangees`, le dessin des rangées d'`ExigibiliteTva` mis en commun ; la carte « Cette facture ».
- **Le passage d'entretien** : sa facture demande `manquesDeLaFactureAEmettre` avant d'émettre, comme l'écran et l'envoi à l'Urssaf.

**Second temps, ses deux A.**

- **« À l'étranger »** : `clients.a_l_etranger` et `factures.client_a_l_etranger` (migration 0263, étendre seulement) ; la case sur la fiche (`SesCoordonnees.tsx`, repère `case-etranger`) ; `casesDuClient` la montre pour une entreprise et cache alors le SIRET ; `recoitLaFactureElectronique` laisse dehors l'entreprise à l'étranger, à l'émission et dans `pieceDeLaFacture` ; le brouillon suit la fiche (`clientDuBrouillon`).
- **La TVA d'une vente** : `regimeDeCeQuiEstFacture(categorie, reglage)`, `dontLaTvaAttend`, `laLoiFixeLeRegime`, `regimesPresents` (`src/lib/exigibilite-tva.ts`). `exigibiliteDe` rend le réglage écrit et ce qu'il facture ; le relevé lit chaque facture sur le réglage, sa ligne porte son régime, et `ReleveTva` porte `reglage` (ce que Mon entreprise coche) et `regime` (ce que l'écran annonce sans ligne). `enAttenteDeReglement` prend le régime de chaque facture. Le FEC et le registre lisent la catégorie de chaque facture, de chaque correction et de chaque avoir. Mon entreprise : une seule ligne cochée chez qui ne vend que des biens, le titre des prestations chez qui fait les deux ; la fiche du mode d'emploi le dit.
- **Les corrections de la seconde revue** : la règle appliquée une fois (trouvaille 1) ; les règlements retirés d'une vente hors de TVA collectée (`reglementsRetiresDeLaPeriode` rend leur catégorie) ; la carte « Factures en attente » montrée chez qui ne vend que des biens si une prestation attend encore ; la phrase du registre tirée de ses lignes ; une case cachée ni lue ni effacée ; `siretDuClient` aux cinq copies du SIRET.

**Troisième temps, sa règle du SIRET.**

- **Ce qui se passait** : chaque lecteur et chaque écrivain du SIRET d'un client relus (`git grep -n 'siretDuClient(\|clients.siret\|clientSiret' -- src`). Les écrivains ne l'écrivent que sous une case montrée (la fiche, la création du chantier, `completerLaFiche`), et une fiche repassée sur Mr ou Mme le garde sans le dire, voulu depuis octobre. Mais `siretDuClient` le laissait passer dès que la civilité était vide (`client.civilite == null ||`), alors que la pièce écrit « Mr. » devant le nom d'une personne : un SIRET sous « Mr. Jean Morel ».
- **La règle** : `siretDuClient` lit la catégorie du client (`categorieDuClient` : sa civilité, sinon son nom), puis `casesDuClient`. Elle reçoit le nom : la fiche dans le devis, la facture sans devis, le passage d'entretien et la facture d'acompte ; dans le brouillon de facture, le nom qu'il porte (`ClientDeLaFacture.clientNom`, que le brouillon ne reprend jamais de la fiche), et la fiche lue par `brouillonALaFiche` porte son nom pour juger le sien.
- **La facture d'acompte** (trouvaille 5 de la revue) : `clientDeLaFactureDAcompte`, le nom figé avec la TVA de l'acompte, sinon celui de la fiche, que la pièce, son refus, son registre et les deux boutons « La faire » lisent.

## Ce que la correction a supprimé

- `ENCORE_REFUSE` (`scripts/_juger-facture-x.ts`) et ses deux emplois : la liste de ce que les règles françaises refusaient encore est vide, elle part.
- La rédaction propre du rappel du devis, en trois cas (`src/lib/conditions-documents.ts`) : il prend `phraseDuRetard`.
- L'export de `PENALITE_PUBLIQUE`, que seul ce rappel importait, et celui de `MENTION_DEBITS`, que rien n'importait.
- « prestation de services » écrit en dur dans l'avoir (`src/server/pdf/avoir-pdf.ts`), et son propre choix de mention (la franchise seule) : il prend la règle de la facture.
- Le choix des mentions de TVA écrit dans `mentionDeLaFacture` : il vit dans `mentionsDeTva`, que l'avoir lit aussi.
- Le choix « taux public ou commercial » écrit deux fois dans `mention-de-la-facture.ts` : `penaliteDe`.
- Le dessin des rangées à cocher d'`ExigibiliteTva.tsx`, passé dans `ChoixEnRangees`.
- Second temps : le régime unique d'`enAttenteDeReglement` (chaque facture porte le sien) ; l'export de `motDuMontant` (`piece-du-releve.ts`, privé) ; le calcul des régimes présents écrit dans l'écran du relevé, passé dans `regimesPresents`, que le registre lit aussi au lieu de son propre `periode.some(…)` ; le choix de la phrase du registre sur le seul réglage (`d.exigibilite === "encaissements"`) ; la variable `reglements` de TVA collectée, remplacée par le filtre de chaque catégorie ; la lecture des cases cachées dans `enregistrerSesCoordonneesAction` ; les quatre copies nues `client?.siret ?? null` et `client.siret`, remplacées par `siretDuClient`.
- Troisième temps : le passage d'une civilité vide dans `siretDuClient` (`client.civilite == null ||`) ; la variable `nomDuClient` de la facture d'acompte et son calcul (`tva.client ?? client.nom`), remplacés par `clientDeLaFactureDAcompte`, que ses deux boutons lisent aussi au lieu de la fiche ; le cas pur « un SIRET de la fiche sans civilité garde celle du brouillon », qui exigeait le défaut, remplacé par deux cas.
- Quatrième temps : le calcul de `siretDuClient`, passé dans `attendUnSiret`, que la facture et la facture d'acompte lisent au lieu d'en écrire un second ; le « Mr. » posé devant une collectivité nommée sans pastille ; la phrase « attend sa réponse » de `docs/facture-electronique-plateforme-comprise.md` ; la ligne du « Mr. » dans `TODO.md`.

## Ce qui a été fait autrement, et pourquoi

- **Le chiffre de BT-23 est toujours 1** (« dépôt d'une facture ») : 2 demande un net à payer nul, 4 des factures d'acompte déposées et citées, et celles de Cause ne passent par aucune plateforme ; 5 et 6 viennent de la commande publique. Confiance moyenne : la norme lue donne les codes, pas leur définition détaillée ; une vraie plateforme le dira (`src/lib/cadre-de-facturation.ts:54`).
- **L'option pour les débits ne s'imprime que si la facture porte de la TVA et des prestations** : en franchise ou en autoliquidation, l'artisan n'en reverse aucune, et la pièce porterait deux mentions qui se contredisent ; sur une vente de biens seule, l'option ne vaut pas (CGI, art. 269, 2-c).
- **Le papier de l'avoir change sans planche** : le texte change, pas la place. La phrase « Rectifie la facture… » portait déjà une catégorie, fausse pour une vente ; les mentions de TVA s'écrivent là où la franchise s'écrivait. Les mots sont ceux de la loi et de la facture.
- **La facture d'acompte de qui fait « les deux » prend « Prestations » d'office**, sans question : rien ne se choisit sur un acompte aujourd'hui. Ouvert ci-dessous.
- **Le SIRET du client exigé au 1er septembre 2027, pas avant** (quatrième temps) : la loi donne deux dates selon la taille de l'entreprise qui facture ; Cause tient ses artisans pour des PME, comme son émission (`pieceDeLaFacture`) : une date, pas un réglage. Un artisan qui serait une ETI verrait la mention exigée un an après la loi : ses factures sans SIRET d'ici là en manqueraient. Celles dont la fiche porte le SIRET l'impriment dès aujourd'hui. Posé à sa comptable.
- **Quatrième temps : le client public aussi.** La règle est celle du SIRET imprimé (`attendUnSiret`) : une mairie a un SIRET, et Chorus Pro le demande.
- **Quatrième temps : l'avoir ne vérifie rien.** Il redit le SIRET figé de sa facture (`avoir-pdf.ts`) ; le lui demander à part ferait deux règles.
- **Quatrième temps : rien de ce qui est parti ne change.** Un chantier créé sous « Mr. Collège Jules Verne » garde son nom : pas de migration, la règle change ce qui s'écrit désormais. `porteDejaSonAppellation` ne bouge pas : il reste tenu mot pour mot contre la migration 0036 (`scripts/test-civilite.ts`).
- **Le réglage écrit ne se réécrit jamais** : qui répond « Des ventes de biens » garde « Le mois où mon client me paie » en base ; l'écran ne le propose plus, et il revient s'il facture un jour des prestations. Une facture se lit sur lui, une vente exceptée.
- **Une facture « Les deux » se compte comme des prestations** : la catégorie est celle de la facture, pas de chaque ligne (sa planche, sous réserve de sa comptable).
- **Les mots du relevé suivent ses lignes** : « Encaissé ou facturé » dans la colonne quand il mêle les deux, « 2 règlements, 1 facture » au compte, « vos règlements et de vos factures émises » au pied ; sans ligne, le régime de ce qu'il facture.
- **Le registre vide annonce ce qu'il facture** : le dossier porte `regime` à côté du réglage, sans quoi un vendeur de biens lirait le 44574 sur un registre où il n'y en a pas.
- **La case « À l'étranger » n'est que sur la fiche** : la création du chantier garde la case SIRET, jamais exigée là. Pas dessinée : ouvert ci-dessous.
- **Troisième temps : un client public garde son SIRET.** Sa phrase dit « seulement une entreprise » ; une mairie en a un, et Chorus Pro ne reçoit pas de facture sans lui. Confiance haute ; à lui de le confirmer.
- **Troisième temps : le « Mr. » d'une collectivité sans pastille n'est pas touché.** La règle du SIRET lit la catégorie que lisent sa liste de clients, la sous-traitance et Chorus Pro ; le « Mr. » lit une autre liste, tenue mot pour mot contre la migration 0036 (`scripts/test-civilite.ts`). Retirer ce « Mr. » change le nom imprimé de clients existants, sur 46 appels : à lui. Tranché au quatrième temps (*« 2 ok »*) : retiré, pour ce qui s'écrit désormais.
- **Troisième temps : la fiche d'une société sans pastille ne montre pas sa case SIRET**, que ses pièces portent. Antérieur (l'ancienne règle portait le SIRET de toute fiche sans civilité), réduit par la correction, pas fermé : l'allumer sans pastille est un écran à dessiner. Une pastille touchée la montre. Dessiné au quatrième temps (*« 3 ok »*) : `appli/soignee/societe-sans-pastille.html`. Rien ne presse avant le 1er septembre 2027 : avant, sa facture ne demande pas ce SIRET.
- **Troisième temps : le drapeau du planning qui montre les factures d'acompte d'un chantier** (`facturesDAcompte`) reste lu sur la fiche : il dit si ce client en veut aujourd'hui ; chaque bouton, lui, se juge sur sa pièce.
- **La règle des manques dans le passage d'entretien est un pansement assumé** : elle vit chez chaque appelant d'`emettreFacture`, pas dans l'émission. La racine (l'émission refuse elle-même) touche les 68 suites qui émettent, souvent sur des entreprises incomplètes : `TODO.md`, « Ce que vous facturez ».

## Les inventaires

Recomptées le 27 décembre 2026, après la fusion de `main` et les corrections de la revue (sa trouvaille 10 : quatre chiffres ne se retrouvaient pas).

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot, au premier temps | `git diff --name-only $(git merge-base origin/main HEAD) HEAD \| wc -l`, après la fusion de `main`, avant le second temps (recompté plus bas) | 76 |
| appelants de `mentionDeLaFacture` dans `src/` | `grep -rn "mentionDeLaFacture(" src \| grep -v "export function"` | 1 (`facture-pdf.ts:95`) |
| appelants de `mentionsDeTva` dans `src/` | `grep -rn "mentionsDeTva(" src \| grep -v "export function"` | 2 (`mentionDeLaFacture`, l'avoir `avoir-pdf.ts:140`) |
| appelants de `phraseDuRetard` | `grep -rn "phraseDuRetard(" src \| grep -v "export function"` | 2 (la facture, le rappel du devis `conditions-documents.ts:266`) |
| appelants de `manquesDeLaFacture` dans `src/` | `grep -rn "manquesDeLaFacture(" src \| grep -v "export function"` | 1 (`manquesDeLaFactureAEmettre`, `factures.ts:2122`) |
| appelants d'`emettreFacture` dans `src/` | `grep -rn "emettreFacture(" src \| grep -v "export async function"` | 3 (l'écran `actions.ts:157`, l'Urssaf `actions.ts:199`, le passage d'entretien `contrats-entretien.ts:580`) ; les trois demandent ce qui manque |
| suites qui appellent `emettreFacture` | `grep -n "emettreFacture(" scripts/*.ts \| cut -d: -f1 \| sort -u \| wc -l` | 68 |
| appelants de `donneesFacture` | `grep -rn "donneesFacture(" src \| grep -v "export function"` | 5 (dont l'avoir, `avoirs.ts:146`, qui redit la catégorie) |
| appelants d'`identiteDeLEmetteur` | `grep -rn "identiteDeLEmetteur(" src \| grep -v "export function"` | 5 (dont le passage d'entretien, `contrats-entretien.ts:462`) |
| appelants de `composerFactureDAcomptePdf` | `grep -rn "composerFactureDAcomptePdf(" src \| grep -v "export async"` | 1 |
| fabriques de la Factur-X | `grep -rn "xmlFactureX(\|fabriquerFactureX(" src \| grep -v export` | 3 (`factures.ts:2822`, `facture-x-pdf.ts:56` et `:94`) ; la facture de Cause y passe par `pieceDeLaFacture` (`factures-atlas.ts:101`) |
| copies restantes du dessin des rangées | ``git grep -ln 'absolute left-\[34px\]' -- src ':!src/components/atlas/reglages/ChoixEnRangees.tsx'`` | 5 (`docs/doublons-et-rustines.md`) |
| suites base visées | `grep -rlE "mention-de-la-facture\|conditions-documents\|pdf/facture-pdf\|facture-x-pdf\|lib/facture-x\"\|facture-d-acompte\|mentions-manquantes\|facture-atlas\|cadre-de-facturation\|_entreprise-en-regle\|_facture-d-acompte\|faireLaFactureDAcompte\|manquesDeLaFactureAEmettre\|reglerExigibilite\|getFacturePourChantier" scripts --include=test-*.ts`, sans les `-e2e` : 72 ; plus celles de l'avoir (`grep -lE "pdf/avoir-pdf\|faireUnAvoir\|pdfDeLAvoir" scripts/test-*.ts`) et `test-rappels-db` | 77 |
| suites navigateur visées | `grep -lE "reglages/identite\|/facture\`\|/facture\"\|/facture'\|telecharger-facture\|ExigibiliteTva\|Je reverse ma TVA" scripts/*-e2e.ts` : 27 ; plus celles qui font une facture d'acompte, un avoir ou une autoliquidation, et la suite neuve | 32 joués : 29 à la première passe, puis 9 après la revue, dont 3 neufs (`test-prix-negatif-partout-e2e`, `test-autoliquidation-e2e`, `test-reglages-e2e`) |
| écrans atteints | `npm run niveau` (« Écrans atteints ») | 88 |

Le second temps, recompté le 27 décembre 2026 au soir après les corrections de la seconde revue (sa trouvaille 9 : les renvois du premier temps avaient glissé, corrigés dans le tableau ci-dessus) :

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du lot entier | `git diff --name-only $(git merge-base origin/main HEAD) \| wc -l` plus `git ls-files --others --exclude-standard \| wc -l` | 114 (113 suivis, 1 neuf : `drizzle/0263_entreprise_a_l_etranger.sql`) |
| fichiers du second temps | `git diff --name-only HEAD \| wc -l`, avant le commit | 57, plus la migration |
| lecteurs de `regimeDeCeQuiEstFacture` | `git grep -n 'regimeDeCeQuiEstFacture(' -- src \| grep -v 'export function'` | 7 (`FactureClient.tsx:1726`, `exigibilite-tva.ts:70`, `fec-import.ts:181`, `dossier-comptable.ts:316`, `dossier-comptable-pdf.ts:1013`, `factures.ts:3278` et `:3346`) |
| appelants d'`exigibiliteDe` | `git grep -n 'exigibiliteDe(' -- src \| grep -v 'export async function'` | 3 (le relevé deux fois, l'écran de la facture) |
| appelants de `dontLaTvaAttend` | `git grep -n 'dontLaTvaAttend(' -- src \| grep -v 'export function'` | 2 (Ma TVA, TVA collectée) |
| appelants de `regimesPresents` | `git grep -n 'regimesPresents(' -- src \| grep -v 'export function'` | 2 (le relevé, le registre) |
| lecteurs de `ReleveTva.regime` | `git grep -n 'releve\.regime' -- src` | 4 (des phrases d'écran, la carte des factures en attente) |
| lecteurs de `ReleveTva.reglage` | `git grep -n 'releve\.reglage\\|retenu\.reglage' -- src` | 3 (Ma TVA, TVA collectée, Mon entreprise) |
| appelants de `facturesEnAttente` | `git grep -n 'facturesEnAttente(' -- src \| grep -v 'export async function'` | 5 |
| copies du SIRET de la fiche sur une pièce | `git grep -n 'siretDuClient(' -- src \| grep -v 'export function'` | 6 (le brouillon deux fois, le devis, la facture d'acompte, la facture deux fois) |
| appelants de `casesDuClient` | `git grep -n 'casesDuClient(' -- src \| grep -v 'export function'` | 5 |
| appelants de `recoitLaFactureElectronique` | `git grep -n 'recoitLaFactureElectronique(' -- src \| grep -v 'export function'` | 2 (l'émission, `pieceDeLaFacture`) |
| suites navigateur des écrans touchés | `grep -lE "termines/tva\|reglages/identite\|Je reverse ma TVA\|TVA collectée\|tva/collectee\|entrera au relevé\|Le mois où mon client me paie\|clients/.*/coordonnees\|SesCoordonnees\|case-etranger" scripts/*-e2e.ts` | 31 (30 et `test-ce-que-vous-facturez-e2e`) |

Le troisième temps, compté le 27 décembre 2026 avant son commit :

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du troisième temps | `git diff --name-only HEAD \| wc -l` et `git ls-files --others --exclude-standard` | 7 de code, 1 suite neuve (`scripts/test-siret-du-client-db.ts`), plus ce document |
| fichiers du lot entier | `git diff --name-only $(git merge-base origin/main HEAD) \| wc -l` plus les neufs | 116 et 1 (sa trouvaille 7 : 114 ne se retrouvait plus depuis la fusion de `main`, qui a déplacé la base) |
| appelants de `siretDuClient` | `git grep -n 'siretDuClient(' -- src \| grep -v 'export function'` | 6 (le brouillon deux fois, le devis, la facture d'acompte, la facture sans devis, le passage d'entretien) |
| appelants de `clientDeLaFactureDAcompte` | `git grep -n 'clientDeLaFactureDAcompte(' -- src \| grep -v 'export function'` | 3 (la pièce, le bouton de la facture, le bouton du planning) |
| appelants de `clientDuBrouillon` et de `brouillonALaFiche` | `git grep -n 'clientDuBrouillon(\|brouillonALaFiche(' -- src \| grep -v 'function'` | 1 et 4 (l'écran, ce qui manque, l'aperçu, l'émission) |
| écrivains du SIRET d'une fiche | `git grep -nE "aEcrire\.siret\|siret: siret ===" -- src` | 2 (la fiche, `completerLaFiche` que la création du chantier appelle), chacun derrière `casesDuClient` |
| lecteurs de `clientSiret` dans `src/` | `git grep -n 'clientSiret' -- src \| wc -l` | 27 |
| la forme retirée, ailleurs | `git grep -n 'civilite == null \|\|' -- src \| wc -l` | 0 |
| appels de la règle du « Mr. » | `git grep -n 'avecCivilite(\|porteDejaSonAppellation(' -- src \| grep -v 'export function' \| wc -l` | 46 (pas touchés) |
| suites qui nomment un SIRET | `git grep -l -i siret -- 'scripts/test-*' \| wc -l` | 68 (63 base et pures, 5 navigateur) |
| suites de la facture d'acompte et de ses boutons | `git grep -l -E "faireLaFactureDAcompte\|offreLaFactureDAcompte\|refusDeLaFactureDAcompte\|lireAcomptesDuChantier\|acomptesDuChantier\|reglementsRecus\|facture-d-acompte\|_facture-d-acompte\|noterAcompteDuChantier" -- 'scripts/test-*.ts' \| grep -v e2e` | 20 |
| situations de la suite neuve | `grep -c '^  await test(' scripts/test-siret-du-client-db.ts` | 11 |
| cas de `test-client-du-brouillon` | `grep -c '^ok(' scripts/test-client-du-brouillon.ts` | 12 |

Le quatrième temps, compté le 27 décembre 2026 avant son commit :

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| fichiers du code du quatrième temps | `git diff --name-only d71f3579b ddeb6653d \| wc -l` | 15 |
| fichiers de la planche | `git diff --name-only ddeb6653d 0c0d355c1 \| wc -l` | 8, publiés sur `main` (`0758a61af`) |
| fichiers du lot entier | `git diff --name-only $(git merge-base origin/main HEAD) HEAD \| wc -l`, après la fusion de `main` | 120 |
| appelants d'`attendUnSiret` | `git grep -n 'attendUnSiret(' -- src \| grep -v 'export function'` | 2 (`civilite.ts:134`, le SIRET imprimé ; `mentions-manquantes.ts:116`, le SIRET exigé) |
| appelants de `siretDuClientManque` | `git grep -n 'siretDuClientManque(' -- src \| grep -v 'export function'` | 2 (la facture, `mentions-manquantes.ts:255` ; la facture d'acompte, `facture-d-acompte.ts:54`) |
| appelants de `manquesDeLaFactureAEmettre` | `git grep -n 'manquesDeLaFactureAEmettre(' -- src \| grep -v 'export async function'` | 3 (l'envoi `actions.ts:154`, l'Urssaf `actions.ts:196`, le passage d'entretien `contrats-entretien.ts:579`), tous à la date du jour |
| appelants de `refusDeLaFactureDAcompte` | `git grep -n 'refusDeLaFactureDAcompte(' -- src \| grep -v 'export function'` | 1 (`factures-d-acompte.ts:89`) |
| appels d'`avecCivilite` | `git grep -n 'avecCivilite(' -- src \| grep -v 'export function' \| wc -l` | 44 |
| ce qui pose une civilité ailleurs | `git grep -n "CIVILITE_PAR_DEFAUT\|CIVILITES\[" -- src \| grep -v '^src/lib/civilite.ts'` | 5 : quatre sur un choix fait (`DevisCompletClient.tsx:1703`, `identite-personne.ts:49`, `import-pieces.ts:640`, le compte), un commentaire (`mise-en-demeure.ts:120`) ; aucune par défaut |
| suites de la règle du SIRET exigé | `git grep -l -E "manquesDeLaFactureAEmettre\|faireLaFactureDAcompte\|refusDeLaFactureDAcompte\|manquesDeLaFacture\b\|siretDuClient\|attendUnSiret\|emettreFactureAction\|envoyerALUrssafAction\|siretDuClientManque\|JOUR_DU_SIRET_DU_CLIENT" -- scripts` | 11 (10 base et pures, 1 navigateur) |
| suites qui nomment une collectivité | `git grep -l -i -E "coll[eè]ge\|lyc[ée]e \|[ée]cole \|h[ôo]pital\|d[ée]partement de\|conseil d[ée]partemental\|m[ée]tropole\|agglom[ée]ration\|pr[ée]fecture\|ccas\|sivom\|office public" -- 'scripts/test-*'` | 14 |
| suites qui lisent la règle du nom | `git grep -l -E "avecCivilite\|nomDuChantier\|estUnClientPublic\|categorieDuClient" -- 'scripts/test-*'` | 16 |
| les trois listes, sans doublon | leur union, `sort -u` | 37 (26 base et pures, 11 navigateur) |
| suites navigateur jouées | les 11, plus les écrans de la facture, de la fiche et de la facture d'acompte (`test-ce-que-vous-facturez-e2e`, `test-facture-x-de-l-ecran-e2e`, `test-entreprises-et-sous-traitance-e2e`, `test-modifier-client-e2e`, `test-facture-d-acompte-e2e`) | 16 |
| situations de la suite neuve | `grep -c '^  await test(' scripts/test-siret-du-client-db.ts` | 14 |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué |
|---|---|---|---|
| Un manque neuf, « Ce que vous facturez » | `grep -rn "emettreFacture(" src \| grep -v "export async function"` : 3 ; le passage d'entretien émettait sans regarder ce qui manque : **corrigé** | `grep -rn "manquesDeLaFactureAEmettre(" src \| grep -v "export async function"` : 3 (l'écran, l'Urssaf, le passage) | `npx tsx scripts/test-cadre-de-facturation-db.ts` (10, dont l'Urssaf par la porte de l'écran), `test-documents-en-regle`, `test-documents-en-regle-db`, `test-contrats-entretien-db` (rouge sans la correction, vert avec) ; `test-ce-que-vous-facturez-e2e` |
| La facture d'acompte se refuse sans réponse | `grep -ln "faireLaFactureDAcompte" scripts/test-*.ts` : 6 ; celles qui font un acompte sur une entreprise neuve : 5 rouges, réglage posé à leur montage | `grep -rn "faireLaFactureDAcompte(" src \| grep -v "export async"` : 2 | `test-facture-d-acompte-db`, `test-acompte-par-la-banque-db`, `test-fermeture-compte-db`, `test-rectifications-db`, verts ; `test-factures-d-acompte-chez-la-comptable-e2e`, vert |
| Trois colonnes figées sur la facture | `grep -rn "donneesFacture(" src \| grep -v "export function"` : 5, dont l'avoir (`avoirs.ts:146`), qui disait « prestation de services » en dur : **corrigé** | `grep -rn "identiteDeLEmetteur(" src \| grep -v "export function"` : 5 | `npx tsx scripts/test-cadre-de-facturation-db.ts` : la pièce partie garde ses mots après un réglage changé ; trois avoirs |
| « Opérations » sur le papier | `grep -rln "composerDocument(" src/server/pdf` : 7 composeurs ; seuls la facture, la facture d'acompte et l'avoir sont des factures, l'avoir redit la catégorie dans sa phrase | `grep -rn "referenceDesOperations(" src \| grep -v "export function"` : 3 | `test-facture-pdf`, `test-papier-facture-db`, `test-facture-sans-devis-db`, `test-facture-mairie-db`, `test-papier-facture-e2e`, verts ; le PDF d'une facture « Les deux » regardé |
| L'option pour les débits imprimée | `grep -rn "mentionsDeTva(\|mentionFranchise(" src/server/pdf` : 4 ; la vente de biens, où l'option ne vaut pas, et l'avoir qui ne la portait pas : **corrigés** ; le devis et le contrat n'impriment que la franchise : ce ne sont pas des factures | `grep -rn "mentionDeLaFacture(\|mentionsDeTva(" src \| grep -v "export function"` : 3 | `npx tsx scripts/test-facture-x.ts` (38 : la phrase, la note, aucune en franchise, en autoliquidation ni sur une vente), `test-cadre-de-facturation-db`, `test-mention-franchise`, `test-papier-franchise` |
| BT-23 dans la Factur-X ; refus sans catégorie | `grep -rn "xmlFactureX(" src \| grep -v export` : 1 ; la facture de Cause (`facture-atlas.ts`) : « prestations », un abonnement est un service | `grep -rn "xmlFactureX(\|fabriquerFactureX(" src \| grep -v export` : 3 | `test-facture-x` (38, dont le témoin sans cadre refusé sur BR-FR-08), `test-facture-atlas`, `test-facture-x-emission-db`, `test-facture-x-de-l-ecran-e2e` (S1 dans le fichier), verts |
| Le rappel du devis prend `phraseDuRetard` | ``git grep -n "taux d’intérêt légal\|taux d'intérêt légal" -- src/lib`` : 4 ; la clause 3 des conditions générales d'origine, une troisième rédaction : écartée, c'est son texte | `git grep -n "lignesConditionsDevis(\|ceQueLeDevisDira(" -- src \| grep -v "export function"` : 5 | `test-conditions-documents`, `test-documents-en-regle`, `test-conditions-sur-le-devis` (adaptée : elle attendait l'ancienne phrase), verts ; regardés : l'aperçu de `/reglages/documents/conditions` et le devis complet d'une entreprise |
| `ChoixEnRangees` | ``git grep -ln 'absolute left-\[34px\]' -- src ':!src/components/atlas/reglages/ChoixEnRangees.tsx'`` : 5 copies restantes, relevées dans `docs/doublons-et-rustines.md` | `grep -rln "ChoixEnRangees" src` : 3 | `npm run voir -- /reglages/identite` ; `test-ce-que-vous-facturez-e2e`, `test-reglages-e2e` |
| Un refus d'enregistrer le réglage ou la catégorie | `grep -rn "catch" src/app/reglages/ExigibiliteTva.tsx src/app/reglages/CeQueVousFacturez.tsx` : 2, le voisin rendait déjà l'ancien choix | `grep -rn "reglerCeQueVousFacturezAction\|majCategorieDeLaFactureAction" src/app \| grep -v "export async"` : 4 | `npx tsx scripts/test-cadre-de-facturation-db.ts` (un choix illisible refusé avec sa phrase) |
| `mettreEnRegle` répond « prestations » | `grep -ln "reglerCeQueVousFacturez" scripts/*.ts` : 7 (les fixtures qui répondent elles-mêmes) | `grep -ln "mettreEnRegle" scripts/*.ts` : 9 | `npx tsx scripts/test-documents-en-regle-db.ts`, `test-contrats-entretien-db`, `test-cadre-de-facturation-db`, verts |
| L'avoir redit sa facture | `grep -rn "prestation de services\." src --include=*.ts` : 0 (l'avoir était le seul) | `grep -rn "genererPdfAvoir(" src \| grep -v "export async"` : 1 | `test-avoirs-db` (9), `test-cadre-de-facturation-db` (deux cas, rouges sans la correction), `test-avoir-et-non-payee-e2e`, `test-devis-facture-a-l-encre-e2e`, `test-prix-negatif-partout-e2e`, verts |

Le second temps :

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué |
|---|---|---|---|
| La règle d'une vente, une fois par facture, sur le réglage écrit | `git grep -n 'regimeDeCeQuiEstFacture(' -- src` : le relevé et le dossier l'appliquaient sur un régime qu'elle avait déjà rendu, **corrigé** ; les règlements retirés de TVA collectée ne la lisaient pas, **corrigé** | `git grep -n 'exigibiliteDe(\|releveTvaCollectee(\|relevesSousLesDeuxRegimes(' -- src` : 6 | `npx tsx scripts/test-cadre-de-facturation-db.ts` (13), `test-dossiers-comptables-db` (42), `test-exigibilite-tva`, `test-fec-acomptes` (9), `test-dossier-comptable-pdf` (33), et 25 autres suites du relevé et du dossier, vertes ; `test-ce-que-vous-facturez-e2e` (9) |
| `ReleveTva.reglage` à côté de `regime` | `git grep -n '\.regime\b' -- src/app src/server/pdf src/components` : chaque lecteur relu, celui qui filtre prend le réglage, celui qui parle prend le régime | `git grep -n 'releve\.regime\|releve\.reglage\|retenu\.reglage' -- src` : 7 | `npm run test:e2e -- --seulement` sur les 31 suites navigateur des écrans touchés |
| La phrase du registre tirée de ses lignes | `git grep -n 'd.exigibilite ===' -- src/server/pdf` : 0 après la correction | `git grep -n 'regimesPresents(' -- src` : 2 | `npx tsx scripts/test-dossier-comptable-pdf.ts` (un cas neuf, rouge sur deux sabotages) |
| La case cachée de la fiche | `git grep -n 'casesDuClient(' -- src` : la création du chantier ne lisait déjà que ses cases (`chantiers/nouveau/actions.ts:160`), la fiche lisait les trois : **corrigé** | `git grep -n 'enregistrerSesCoordonneesAction' -- src` : 2 | `test-entreprises-et-sous-traitance-e2e` (un SIRET entamé puis caché) |
| `siretDuClient` | `git grep -n 'clientSiret: client' -- src` avant : 4 copies nues, **corrigées** ; `plateforme-facture.ts:135` lit le SIRET de la facture, déjà passé par elle | `git grep -n 'siretDuClient(' -- src` : 6 | `npx tsx scripts/test-client-du-brouillon.ts` (11, rouge sans la règle), `test-plateforme-facture-db` (18), `test-facture-x-emission-db`, `test-facture-d-acompte-db`, `test-devis-signe-db`, `test-fiche-client-db` |
| Les fiches du mode d'emploi | `grep -n 'if (regime === \"debits\") return null;' src/lib/fiches-mode-emploi/*.ts` : 2 fiches citaient la ligne changée, **corrigées** (trouvées par `test-mode-emploi`, pas par la revue) | `git grep -n 'EnAttenteDePaiement' -- src/lib/fiches-mode-emploi` : 3 fiches | `npx tsx scripts/test-mode-emploi.ts` (39) |

Le troisième temps :

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué |
|---|---|---|---|
| `siretDuClient` lit la catégorie du client | `git grep -n 'civilite == null \|\|' -- src` : 0 ; `git grep -n 'casesDuClient(' -- src` : les quatre écrans demandent la pastille seule, la fiche d'une société sans pastille ne montre pas sa case (antérieur, réduit, à lui) | `git grep -n 'siretDuClient(' -- src` : 6 | `npx tsx scripts/test-siret-du-client-db.ts` (11) ; les 63 suites base et pures qui nomment un SIRET et 10 voisines (`test-fiche-client-db`, `test-facture-d-acompte-db`, `test-devis-signe-db`, `test-facture-sans-devis-db`, `test-cadre-de-facturation-db`, `test-factures`, `test-nouveau-chantier-action`, `test-rapprochement-client-db`, `test-civilite`, `test-siret-du-client-db`) : 73 vertes |
| `clientNom` dans `ClientDeLaFacture` | `git grep -n 'clientChange(' -- src` : il ne compare pas le nom, que le brouillon ne reprend jamais ; `brouillonALaFiche` le réécrit tel quel | `git grep -n 'clientDuBrouillon(' -- src` : 1 | `npx tsx scripts/test-client-du-brouillon.ts` (12), `test-facture-sans-devis-db`, `test-plateforme-facture-db`, `test-facture-x-emission-db` |
| `clientDeLaFactureDAcompte` | `git grep -n 'offreLaFactureDAcompte(' -- src` : les deux boutons jugeaient sur la fiche, **corrigés** ; `veutSaFactureDAcompte` du chantier (`paiements-facture.ts:1329`) reste sur la fiche, voulu | `git grep -n 'clientDeLaFactureDAcompte(' -- src` : 3 | `npx tsx scripts/test-siret-du-client-db.ts` (le cas renommé, rouge sur chacun des trois sabotages) ; les 20 suites de la facture d'acompte : 22 vertes avec la suite neuve et `test-client-du-brouillon` ; `test-facture-d-acompte-e2e` |

Le quatrième temps :

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué |
|---|---|---|---|
| Le SIRET du client exigé, dans `manquesDeLaFacture` | `git grep -n 'emettreFacture(' -- src \| grep -v 'export async function'` : 3 portes d'émission, chacune demande `manquesDeLaFactureAEmettre` ; la facture d'acompte, qui a sa propre liste : **corrigée** ; l'avoir redit le SIRET figé de sa facture, voulu | `git grep -n 'manquesDeLaFactureAEmettre(' -- src` : 3 | `npx tsx scripts/test-siret-du-client-db.ts` (14 : la veille et le jour, heure de Paris ; chaque catégorie ; la facture d'acompte) ; `test-cadre-de-facturation` (4 cas neufs) ; `test-documents-en-regle` ; les 10 suites base et pures de sa liste, vertes |
| `attendUnSiret`, sorti de `siretDuClient` | `git grep -n 'casesDuClient(' -- src` : la fiche demande toujours la pastille seule, la société sans pastille n'a pas de case (planche publiée) | `git grep -n 'siretDuClient(' -- src` : 6 ; `attendUnSiret(` : 2 | `test-client-du-brouillon` (12), `test-plateforme-facture-db` (18), `test-facture-sans-devis-db` (21), `test-facture-x-emission-db` (5), verts |
| La facture d'acompte attend le SIRET | `git grep -n 'offreLaFactureDAcompte(' -- src` : ses boutons ne regardent ni l'adresse ni le SIRET, le refus le dit au toucher ; le commentaire de `offreLaFactureDAcompte` ne nommait que l'adresse : **corrigé** | `git grep -n 'refusDeLaFactureDAcompte(' -- src` : 1 | `test-facture-d-acompte-db`, `test-acompte-par-la-banque-db`, `test-fermeture-compte-db`, `test-rectifications-db`, `test-roles-capacites-db` ; `test-facture-d-acompte-e2e`, `test-factures-d-acompte-chez-la-comptable-e2e` |
| `avecCivilite` ne pose plus de « Mr. » devant une collectivité | `git grep -n "CIVILITE_PAR_DEFAUT\|CIVILITES\[" -- src` : aucune autre civilité par défaut ; `porteDejaSonAppellation` ne change pas (la parité avec la migration 0036) ; `mise-en-demeure.ts:128` ne le lit que sous un choix fait | 44 appels | `test-civilite` (le cas neuf et la parité), `test-client-public`, `test-nom-chantier`, `test-tri-clients`, `test-import-pieces`, `test-rapport-civilite-pdf`, `test-message-client` (32), `test-siret-du-client-db` (le chantier et son devis) ; `test-choix-civilite-e2e`, `test-nouveau-chantier-e2e` |

## La revue indépendante

Le skill `revue-des-oublis`, sur le diff `46fc050d2` et la fusion `8ef25ccd3`, en lecture seule. Douze trouvailles, chacune relue dans le code avant d'en décider :

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| le même défaut dans les suites : `git grep -n "pénalités au taux\|retard de paiement :" -- 'scripts/*.ts'` | 1. `test-conditions-sur-le-devis` attend l'ancienne phrase du rappel (« pénalités », au pluriel), ses vérifications « interdit » passent à vide ; hors des 70 suites jouées | **corrigé** : jouée, rouge ; elle attend `phraseDuRetard` de son client (la règle, pas le libellé) ; `npx tsx scripts/test-conditions-sur-le-devis.ts` vert |
| les trois fonctions côte à côte : `src/app/reglages/actions.ts`, `CeQueVousFacturez.tsx`, `ExigibiliteTva.tsx:93` | 2. `reglerCeQueVousFacturezAction` lève sur un refus (en lecture seule), l'écran garde le nouveau choix sans rien dire | **corrigé** : l'action journalise et rend sa phrase, `CeQueVousFacturez` et la carte de `FactureClient.tsx` remettent l'ancien choix ; `npx tsc --noEmit` 0, `test-cadre-de-facturation-db` (un choix illisible refusé avec sa phrase) |
| `grep -n -B14 "export async function reglerCeQueVousFacturezAction" src/app/reglages/actions.ts` | 3. trois fonctions neuves posées entre une fonction existante et son commentaire | **corrigé** : chaque commentaire rendu à sa fonction (`factures.ts`, `facture/actions.ts`, `reglages/actions.ts`), relu par le même `grep -B14` ; les autres commentaires empilés de ces fichiers datent de `639edfc1e`, hors du lot |
| `git grep -n "lignesConditionsDevis(\|ceQueLeDevisDira(" -- src` | 4. l'aperçu de `/reglages/documents/conditions` et le devis complet montrent la phrase neuve, sans avoir été regardés | **corrigé** : `npm run voir -- /reglages/documents/conditions --large` et `npm run voir -- /chantiers/<id>/devis-complet --large`, le rappel allumé : la phrase d'un particulier, puis celle d'une entreprise avec les 40 € ; la démonstration rendue |
| la ligne `src/app/reglages/documents/conditions/ConditionsClient.tsx:394` | 5. la description de la mention légale ne cite ni l'option pour les débits ni « Opérations » | **écarté** : relue, elle reste vraie et ne prétend pas tout énumérer ; « Opérations » est une référence en haut à droite, pas une mention du pied (`facture-pdf.ts:206`) |
| ``git grep -n "taux d’intérêt légal" -- src/lib/conditions-generales.ts`` | 6. la clause 3 des conditions générales d'origine, une troisième rédaction, fausse pour une mairie | **écarté, à lui** : `src/lib/conditions-generales.ts:1-30` dit que c'est son texte, retenu tel quel, réécrit par chaque artisan, figé par entreprise ; avant le lot ; une ligne dans `TODO.md` |
| `grep -n "SIRET du client" TODO.md docs/QUESTIONS.md` | 7. le SIRET du client n'est pas exigé, et ses deux questions ne sont pas dans `docs/QUESTIONS.md` | **à lui** : `appli/soignee/entreprise-a-l-etranger.html` attend son A ou B, et la date ; je lui propose de les ajouter à `docs/QUESTIONS.md` (`AGENTS.md` : jamais d'office) |
| ``git show b073ee7c8:TODO.md \| grep -n "vente de biens exigible"`` | 8. la TVA d'une vente de biens, annoncée dans ce lot, ni tranchée ni dessinée ; trois lectures qui ne sont pas des choix à lui : l'option pour les débits sur une vente, la mention de l'avoir, BT-8 | **corrigé** : la planche publiée (`appli/soignee/tva-d-une-vente.html`, 200) ; l'option ne s'imprime plus sur une vente (`mentionsDeTva`, cas de `scripts/test-facture-x.ts`) ; l'avoir redit sa facture (`src/server/pdf/avoir-pdf.ts`, deux cas de `test-cadre-de-facturation-db`, rouges sans la correction) ; BT-8 : `grep -n "DueDateTypeCode" BR-FR-Flux2-Schematron-CII.sch`, aucune règle française |
| `sed -n 4417,4421p TODO.md` | 9. `TODO.md` gardait BT-23 comme reste | **corrigé** : la ligne dit BT-23 codé le 27 décembre, relue par le même `sed` |
| chaque commande de « Les inventaires » rejouée à `46fc050d2` puis à `HEAD` (`git grep … 46fc050d2`) | 10. quatre chiffres ne se retrouvaient pas | **corrigé** : toutes rejouées après la fusion de `main` (« Les inventaires ») |
| `git grep -ln "envoyerALUrssafAction" -- scripts` | 11. aucune suite n'appelle l'envoi à l'Urssaf, que le manque neuf arrête aussi | **corrigé** : un cas par la porte de l'écran, `scripts/test-cadre-de-facturation-db.ts` ; le même `git grep` le trouve |
| `git grep -n "MENTION_DEBITS" -- src scripts` | 12. `MENTION_DEBITS` exporté pour rien ; le contrôle « pas de réponse » écrit deux fois, avec deux phrases | **corrigé** pour l'export (`src/lib/mention-de-la-facture.ts:47`, privé) ; **écarté** pour le double contrôle : il suit l'adresse (`src/lib/facture-d-acompte.ts:49`), la facture d'acompte refuse avec sa propre phrase |
| ce qu'elle n'a pas pu vérifier | la suite du devis jouée ; la plus longue catégorie dans la colonne des références ; `npx tsc --noEmit` ; la démonstration du banc et son réglage ; si les questions du SIRET lui ont été posées | jouée (trouvaille 1) ; le PDF d'une facture « Les deux » rendu par `genererPdfFacturePourApercu` et regardé : la catégorie passe à la ligne sous « Opérations » ; `npx tsc --noEmit` 0 ; `src/server/db/seed.ts` pose « prestations » à la démonstration, que la batterie resème ; les questions du SIRET lui ont été posées le 27 décembre, sans réponse encore |

Le second temps : le skill `revue-des-oublis` sur `git diff HEAD` et la migration 0263, en lecture seule. Onze trouvailles :

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| `sed -n 145,152p src/server/repositories/paiements-facture.ts`, `sed -n 3266,3272p src/server/repositories/factures.ts` | 1. la règle appliquée deux fois : une prestation partie avant « Des ventes de biens » passait aux débits, au relevé et au FEC | **corrigé** : `exigibiliteDe` rend le réglage et ce qu'il facture ; `npx tsx scripts/test-cadre-de-facturation-db.ts` et `test-dossiers-comptables-db`, un cas chacune, rouges en remettant la double application, verts avec |
| `git diff HEAD --stat -- docs/lot-ce-que-vous-facturez.md` | 2. le document de retour pas tenu pour ce temps | **corrigé** : ce document, relu par `node -e` sur `manquesDuDocument` (vide) |
| `grep -rln "ou facturé\|et de vos factures émises\|Celle d'une vente de biens" scripts` | 3. les mots neufs du relevé et du registre ni regardés ni éprouvés | **corrigé** : un cas pur du registre (`test-dossier-comptable-pdf`), un cas navigateur de TVA collectée et Ma TVA (`test-ce-que-vous-facturez-e2e`), rouges sans leur code ; les écrans regardés (« Les tests ») |
| `sed -n 84,92p "src/app/clients/[id]/coordonnees/actions.ts"` | 4. un SIRET entamé puis caché refusait l'enregistrement | **corrigé** : `casesDuClient` dans l'action, le même défaut pour le n° TVA et le code service ; `test-entreprises-et-sous-traitance-e2e` |
| `sed -n 55,66p src/lib/client-du-brouillon.ts` | 5. le SIRET caché partait sur la facture d'une entreprise à l'étranger | **corrigé** : `siretDuClient`, aux cinq copies et sur le brouillon lui-même ; `npx tsx scripts/test-client-du-brouillon.ts`, rouge sans la règle |
| `sed -n 36987p ARCHITECTURE.md ; sed -n 38465p ARCHITECTURE.md` | 6. l'architecture disait encore `estUneEntreprise` et le 44574 pour toute vente | **corrigé** : trois lignes d'`ARCHITECTURE.md`, relues par `grep -n "recoitLaFactureElectronique\|une vente de biens sous les deux" ARCHITECTURE.md` |
| `sed -n 158,168p docs/facture-electronique-plateforme-comprise.md` | 7. le cas de l'étranger dit encore en attente | **corrigé** : la phrase et sa page, `node scripts/md-en-page.mjs` |
| `grep -c 'tranché le 27 décembre' docs/lot-planche-*.html` | 8. les pages des deux planches pas refaites | **corrigé** : `node scripts/md-en-page.mjs` sur les deux |
| les commandes de « Les inventaires » rejouées (`grep -rn "mentionDeLaFacture(" src`, et les autres) | 9. les renvois du premier temps avaient glissé, et 76 ne comptait que le commité | **corrigé** : les renvois rejoués (`facture-pdf.ts:95`, `factures.ts:2122`, `:2822`, `facture-x-pdf.ts:94`), le lot recompté (114) |
| `git grep -n 'regimeDeCeQuiEstFacture(' -- src` | 10. le journal donnait cinq lecteurs sans commande, il y en a sept | **corrigé** : `CHANGELOG.md` renvoie à l'inventaire, qui a sa commande |
| `sed -n 655,668p src/lib/fiches-mode-emploi/facture.ts` | 11. la fiche de Ma TVA promettait les ventes en attente | **corrigé** : trois fiches (`test-mode-emploi` en a trouvé une troisième) |
| ce qu'elle n'a pas pu vérifier | `tsc`, les suites, les écrans, les gardes, la mémoire de l'utilisateur | `npx tsc --noEmit` 0 ; les suites et les écrans : « Les tests » ; les douze gardes vertes ; la mémoire : lue par la session |

Le troisième temps : le skill `revue-des-oublis` sur `git diff HEAD` (la règle du SIRET et la suite neuve, avant la correction de la facture d'acompte), en lecture seule. Huit trouvailles :

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| `grep -n -i "particulier n'a pas de siret" docs/lot-ce-que-vous-facturez.md CHANGELOG.md` | 1. le document de retour, sa page et le journal n'avaient rien du troisième temps | **corrigé** : ce document, sa page, l'entrée du 27 décembre de `CHANGELOG.md` ; `manquesDuDocument` vide |
| `grep -n '"college"\|"departement"' src/lib/civilite.ts` | 2. le commentaire disait la règle « comme pour le « Mr. » », qui lit une autre liste : « Collège Jules Verne » sans pastille s'imprime « Mr. Collège… » avec un SIRET | **corrigé** pour le commentaire (`src/lib/civilite.ts:120`, qui dit les deux listes et l'écart) ; **à lui** pour le « Mr. » : antérieur, voulu dans le code (`MARQUEURS_PUBLICS`, `src/lib/civilite.ts:366`), il change le nom imprimé de clients existants. Vérifié par `npx tsx` sur cinq noms : « Mr. Département de Loire-Atlantique », catégorie publique |
| `git grep -n 'casesDuClient(' -- src` | 3. la fiche demande la pastille seule, la pièce la catégorie : une société sans pastille porte un SIRET que sa fiche ne montre pas | **écarté du lot, à lui** : antérieur (l'ancienne règle le portait pour toute fiche sans civilité), réduit par la correction ; l'allumer sans pastille est un écran à dessiner (`CLAUDE.md` §3 bis) ; dans « Ce qui reste ouvert » et `TODO.md` |
| `grep -n "client public" scripts/test-siret-du-client-db.ts` | 4. le SIRET d'un client public reste, ce que sa phrase ne dit pas | **à lui** : écrit dans « Ce qui a été fait autrement » et dit dans la réponse ; la case d'un client public est voulue (`src/lib/civilite.ts:106`, `civilite === "public"`), Chorus Pro ne reçoit pas de facture sans SIRET |
| `sed -n 103,123p src/server/repositories/factures-d-acompte.ts` | 5. la facture d'acompte imprimait le nom figé et jugeait le SIRET sur la fiche du jour | **corrigé, et le même défaut ailleurs** : `clientDeLaFactureDAcompte`, lu par la pièce et par les deux boutons « La faire », qui jugeaient eux aussi sur la fiche ; `npx tsx scripts/test-siret-du-client-db.ts`, le cas renommé rouge sur l'ancienne pièce (« elle est partie »), sur l'ancien bouton du planning et sur l'ancien bouton de la facture, vert avec |
| `grep -n -i 'passage\|reprendreLeDevis\|terminerChantier' scripts/test-siret-du-client-db.ts` | 6. trois portes non jouées sans civilité : le passage d'entretien, la facture reprise d'un devis parti, la facture d'acompte | **corrigé** pour la reprise (un cas : `terminerChantier`, une entreprise et « Jean Morel », rouge sur l'ancienne règle) et la facture d'acompte (le cas renommé) ; **pas joué** pour le passage d'entretien : même appel (`factures.ts:640`) et même relecture à l'émission (`brouillonALaFiche`) que la facture sans devis, jouée |
| `git diff --name-only $(git merge-base origin/main HEAD) \| wc -l` | 7. 114 fichiers devenus 116, la suite pure à 12 cas, la suite neuve dans aucune liste | **corrigé** : l'inventaire du troisième temps, chaque nombre avec sa commande (`git diff --name-only $(git merge-base origin/main HEAD) \| wc -l` : 116 ; `grep -c '^ok(' scripts/test-client-du-brouillon.ts` : 12) |
| `grep -n "npm run voir" docs/lot-ce-que-vous-facturez.md` | 8. aucune pièce touchée regardée | **corrigé** : les deux devis rendus en image (`pdftoppm`) et regardés, « Mr. Jean Morel » sans SIRET, « SARL Les Tilleuls » avec ; aucun écran ne change (le SIRET d'une pièce ne s'affiche qu'à l'avis du n° TVA de la sous-traitance, `FactureClient.tsx:1204`) |
| ce qu'elle n'a pas pu vérifier | les suites, `tsc`, les écrans, d'où viennent les deux fichiers de plus | « Les tests » ; `npx tsc --noEmit` 0 ; la fusion de `main` (`1bd360877`) a déplacé la base |

## Les tests

Contre une base montée (`source scripts/monter-base-locale.sh`), sans la batterie :

- **Première passe, sur le lot** : 70 suites base et pures, 65 vertes et 5 rouges, toutes du même défaut (leur entreprise neuve n'avait pas répondu au réglage, et la facture d'acompte se refusait) : réglage posé à leur montage, liste attendue mise à jour ; rejouées deux fois, vertes. Navigateur : 29 sur 29 (dont `test-ce-que-vous-facturez-e2e` 6 sur 6, `test-facture-x-de-l-ecran-e2e` 10 sur 10, S1 dans le fichier).
- **Après la fusion de `main`** : 13 suites base, vertes ; navigateur, les deux suites du lot, vertes.
- **Après les corrections de la revue** : 33 suites base et pures, 33 vertes, dont `test-cadre-de-facturation-db` (10 cas), `test-facture-x` (38), `test-avoirs-db` (9), `test-documents-en-regle` (38 vérifications), `test-conditions-sur-le-devis`, `test-contrats-entretien-db`, `test-mention-franchise`, `test-papier-franchise`, `test-dossiers-comptables-db`. Navigateur : 9 sur 9 (`test-ce-que-vous-facturez-e2e` 6, qui choisit maintenant « Les deux », la plus longue ; `test-facture-x-de-l-ecran-e2e` 10 ; `test-avoir-et-non-payee-e2e` ; `test-devis-facture-a-l-encre-e2e` ; `test-prix-negatif-partout-e2e` ; `test-autoliquidation-e2e` 4 ; `test-papier-facture-e2e` ; `test-envoyer-la-facture-e2e` 5 ; `test-reglages-e2e`).
- **Un contrôle sait échouer** : sans la correction du passage d'entretien, `test-contrats-entretien-db` rouge (« la facture est partie sans ses mentions obligatoires ») ; sans celle de l'avoir, `test-cadre-de-facturation-db` 8 sur 10, ses deux cas d'avoir rouges.
- **Les gardes** : `npx tsc --noEmit` 0 ; `test-pas-de-code-mort`, `test-pas-de-doublon`, `test-couches`, `test-chartes-lisibles`, `test-pas-de-pansement`, `test-todo-sans-titre-menteur`, `test-garde-tirets`, `test-nom-cause`, `test-aucune-fleche`, `test-toujours-un-retour`, `test-une-seule-recherche`, `test-chiffre-dans-la-case` : 12 verts ; `garde-tirets` et `garde-doublons` sur chaque fichier touché : rien refusé.
- **Regardés** : `/reglages/identite` (« Vous facturez », trois rangées, aucune cochée sans réponse) ; la carte « Cette facture » d'un brouillon chez qui fait les deux ; l'aperçu de `/reglages/documents/conditions` et le devis complet, le rappel allumé ; le PDF d'une facture « Les deux ».

**Le second temps**, contre une base montée :

- **Suites base et pures** : 35 jouées l'une après l'autre après les corrections de la seconde revue, 35 vertes (code 0) : `test-cadre-de-facturation-db` (13), `test-dossiers-comptables-db` (42), `test-paiements-facture-db` (21), `test-plateforme-facture-db` (18), `test-client-du-brouillon` (11), `test-dossier-comptable-pdf` (33), `test-mode-emploi` (39), `test-dossier-trois-fichiers` (32), `test-acces-comptable` (38), `test-ecritures-correctives` (27), `test-fec-acomptes` (9), `test-fec-au-hasard`, `test-exigibilite-tva`, `test-tva-d-un-acompte-db`, `test-tva-par-taux-db` (7), `test-facture-sans-devis-db` (21), `test-banque-db` (14), `test-pour-mon-comptable-db` (26), `test-dossier-simule-db` (19), `test-dossier-deux-mois-db` (16), `test-dossier-sans-banque-db` (35), `test-sans-banque-la-suite-db` (49), `test-facture-a-payer-db` (17), `test-rectifications-db` (20), `test-acompte-par-la-banque-db`, `test-facture-d-acompte-db`, `test-fermeture-compte-db` (30), `test-factures` (25), `test-facture-x-emission-db` (5), `test-reduction-parcours-db`, `test-documents-en-regle-db` (28), `test-fiche-client-db`, `test-siret-au-registre-db`, `test-devis-signe-db` (8), `test-devis-sans-ligne-vide-db`.
- **Navigateur** : les 31 suites des écrans touchés, `npm run test:e2e -- --seulement`, 31 sur 31 après les corrections (dont `test-ce-que-vous-facturez-e2e` 9 sur 9, `test-entreprises-et-sous-traitance-e2e`, `test-facture-x-de-l-ecran-e2e`, `test-tva-collectee-par-facture-e2e`, `test-tva-au-paiement-e2e`, `test-modifier-client-e2e`) ; `test-ce-que-vous-facturez-e2e` rejouée seule ensuite, 9 sur 9.
- **Un faux rouge, écarté** : deux essais du sabotage de la fiche lancés sans `source scripts/monter-base-locale.sh` sont tombés à la connexion, sabotés ou non (le journal du serveur : « Variable d'environnement obligatoire manquante : AUTH_SECRET ») ; ils n'accusaient pas le bon coupable et ne comptent pas.
- **Un contrôle sait échouer** : la double application remise, `test-cadre-de-facturation-db` et `test-dossiers-comptables-db` rouges ; la phrase du registre sur le seul réglage, `test-dossier-comptable-pdf` rouge (deux sabotages) ; sans `dontLaTvaAttend` dans TVA collectée, puis dans Ma TVA, le cas navigateur rouge chaque fois ; sans la ligne unique et sans la règle de la phrase sous « Envoyer », `test-ce-que-vous-facturez-e2e` 3 sur 8 ; sans `siretDuClient`, `test-client-du-brouillon` rouge ; la fiche relisant la case SIRET cachée, `test-entreprises-et-sous-traitance-e2e` rouge sur son seul cas (« la fiche n'a pas retenu « À l'étranger » »).
- **Regardés** (`npm run voir`) : Mon entreprise d'un vendeur de biens (« Je reverse ma TVA aux impôts », une seule ligne cochée, « Le mois de la facture ») et de qui fait les deux (« Je reverse la TVA de mes prestations », deux lignes) ; la fiche d'une entreprise cochée « À l'étranger » (pas de SIRET, le n° TVA reste) ; TVA collectée et Ma TVA sur un relevé mêlé, une vente émise et une prestation payée (« Encaissé ou facturé », « 1 règlement, 1 facture »). Le signal « 1 Issue » du mode développement est le refus d'`eval()` par la politique de sécurité, le même sur `/planning`, que le lot ne touche pas. Le registre du dossier n'a pas été regardé à l'écran : sa phrase est lue dans le texte du PDF par `test-dossiers-comptables-db`.
- **Les gardes** : `npx tsc --noEmit` 0 ; les douze gardes vertes ; `garde-tirets` sur les lignes ajoutées a refusé un tiret dans un commentaire d'`ExigibiliteTva.tsx`, corrigé ; `garde-doublons` : rien refusé.

**Le troisième temps**, contre une base montée :

- **La suite neuve, rouge d'abord** : `scripts/test-siret-du-client-db.ts` part de la fiche (`enregistrerSesCoordonneesAction`) et de la création du chantier (`creerChantierAction`), sous `atlas_app`, et lit ce qui sort : le devis, la facture en brouillon et son aperçu, la pièce émise, son verrou et sa Factur-X, la facture d'acompte, l'avoir. Onze situations : une entreprise en France ; repassée sur Mr puis Mme, puis revenue sur Entreprise ; un particulier sans facture d'acompte ; la facture d'acompte figée « Jean Morel », la fiche renommée en société ; la civilité retirée sous un nom de personne, puis de société ; la facture reprise d'un devis envoyé ; « À l'étranger » coché puis décoché ; un client public ; un SIRET tapé sous Mr (la fiche et la création du chantier) ; une pièce partie qui garde le SIRET du jour. Sur le code d'avant : 8 sur 9, la civilité retirée rouge (« le devis de « Mr. Jean Morel » porte un SIRET ») ; avec la correction : 11 sur 11.
- **Un contrôle sait échouer** : l'ancienne règle remise, la suite neuve 9 sur 11 (la civilité retirée, la reprise du devis) et `test-client-du-brouillon` rouge ; l'ancienne facture d'acompte remise, le cas renommé rouge (« elle est partie ») ; l'ancien bouton du planning, puis celui de la facture, rouges chacun (« le planning offre « La faire » pour « Mr. Jean Morel » », « la facture offre… »). Chaque fois, le bon cas accuse le bon coupable, et le code corrigé est remis.
- **Suites base et pures** : 73 jouées l'une après l'autre après la règle du SIRET, 73 vertes (code 0) : les 63 qui nomment un SIRET et `test-siret-du-client-db`, `test-fiche-client-db`, `test-facture-d-acompte-db`, `test-devis-signe-db`, `test-facture-sans-devis-db`, `test-cadre-de-facturation-db`, `test-factures`, `test-nouveau-chantier-action`, `test-rapprochement-client-db`, `test-civilite`. Puis, après la facture d'acompte, ses 20 suites, la suite neuve et `test-client-du-brouillon` : 22 vertes.
- **Navigateur** : `npm run test:e2e -- --seulement` sur 13 suites (les cinq qui nomment un SIRET, `test-modifier-client-e2e`, `test-ce-que-vous-facturez-e2e` 9, `test-facture-d-acompte-e2e`, `test-factures-d-acompte-chez-la-comptable-e2e`, `test-fiche-client-un-seul-visage-e2e`, `test-fiche-client-gardee-au-retour-e2e`, `test-nouveau-chantier-e2e`, `test-coordonnees-depuis-accueil-e2e`) : 13 sur 13.
- **Un faux rouge, écarté** : une première passe navigateur a échoué à la construction, sur deux noms pas encore branchés dans `factures-d-acompte.ts` (« Cannot find name 'clientDeLaFactureDAcompte' ») : lancée pendant que la correction s'écrivait. Rejouée sur le code fini : 13 sur 13.
- **Le lecteur du papier** : `_lecteur-pdf-protege` ne lit pas la Factur-X, dont les polices sont embarquées (il rend des numéros de glyphes) ; la suite neuve lit tous les papiers par pdf.js (`texteDuPdf` de `scripts/_simulation-du-dossier.ts`).
- **Regardés** : les deux devis rendus en image, « Mr. Jean Morel » sans SIRET, « SARL Les Tilleuls » avec son SIRET sous l'adresse. Aucun écran de l'appli ne change : la fiche, la création du chantier et la facture lisent ce qu'elles lisaient.
- **Les gardes** : `npx tsc --noEmit` 0 ; les douze gardes vertes ; `garde-tirets` et `garde-doublons` sur chaque ligne ajoutée et sur la suite neuve : rien refusé.

**Le quatrième temps**, contre une base montée :

- **Rouge d'abord** : les cas neufs du SIRET exigé sur l'ancien code, `test-siret-du-client-db` 11 sur 13 (« pas exigé d'une entreprise le 1er septembre 2027 », la facture d'acompte « elle est partie ») ; ceux du « Mr. », `test-civilite` (« Collège Jules Verne reçoit un Mr. ») et `test-siret-du-client-db` (« le chantier s'appelle Mr. Collège Jules Verne »), rouges.
- **Suites base et pures** : les 26 de la liste, jouées l'une après l'autre, 26 vertes (code 0), dont `test-siret-du-client-db` (14), `test-civilite` (« Tous les contrôles de la civilité sont passés », parité avec la migration 0036 comprise), `test-cadre-de-facturation`, `test-documents-en-regle`, `test-message-client` (32) ; puis `test-client-du-brouillon` (12), `test-plateforme-facture-db` (18), `test-facture-sans-devis-db` (21), `test-facture-x-emission-db` (5), qui lisent la règle déplacée.
- **Navigateur** : `npm run test:e2e -- --seulement` sur les 16, 16 sur 16 (« 16/16 suites réussies »).
- **Pas regardé** : l'écran qui dira « Le SIRET du client » sous « Il manque une mention obligatoire » dort jusqu'au 1er septembre 2027 ; sa liste est celle de l'adresse (`ListeDesManques`, la clé `client-siret` et son lien « Compléter » vers la fiche), jouée en base, pas à l'écran.
- **La planche** : `node scripts/planche-figee/parcourir.mjs`, 21 gestes, « gestes sans mot ni réponse : 0 », aucune erreur ; Aujourd'hui, A et B regardés à 390 px (`docs/lot-planche-societe-sans-pastille.md`).
- **Les gardes** : `npx tsc --noEmit` 0 après une erreur de la suite neuve corrigée avant la poussée (une civilité `null` passée à `creerChantierAction`, que `tsc` refusait ; le tuyau masquait son code) ; les douze gardes vertes (`test-pas-de-code-mort`, `test-pas-de-doublon`, `test-couches`, `test-chartes-lisibles`, `test-pas-de-pansement`, `test-todo-sans-titre-menteur`, `test-garde-tirets`, `test-nom-cause`, `test-aucune-fleche`, `test-toujours-un-retour`, `test-une-seule-recherche`, `test-chiffre-dans-la-case`) ; `garde-tirets` et `garde-doublons` sur chaque ligne ajoutée : rien refusé.

## La batterie

Pas jouée. Niveau 3 (`npm run verifier:avant-livraison`) : elle attend son « oui », et `main` aussi.

## La mesure

- trouvé par la revue : MESURE_REVUE
- trouvé par le patron après livraison : 0 (le lot n'est pas livré, il n'est pas sur `main` ; sa phrase du troisième temps redit la règle, et le défaut de la civilité retirée a été trouvé par la relecture qu'elle a demandée)

## Ce qui reste ouvert

| Point | Qui le tranche |
|---|---|
| Le SIRET du client exigé au 1er septembre 2027 : la date, et le client public | sa comptable (question 16), puis lui |
| Une facture « Les deux » comptée comme des prestations | lui, avec sa comptable |
| La case « À l'étranger » à la création du chantier (pas dessinée) | lui, s'il la veut là aussi |
| L'e-reporting d'une entreprise à l'étranger, au 1er septembre 2027 | la session, avec la liaison de la plateforme |
| La clause 3 des conditions générales d'origine, sans le taux d'une mairie | lui : c'est son texte |
| La règle des manques dans l'émission elle-même, et non chez chaque appelant (le pansement assumé du passage d'entretien) | la session, dans son propre lot (`TODO.md`) |
| La facture d'acompte de qui fait « les deux » : « Prestations » d'office | lui, si un acompte de vente se présente |
| Les 5 copies du dessin des rangées | la session, dans leur propre lot : les fondre touche cinq écrans que ce lot n'ouvre pas |
| Un client public garde son SIRET (sa phrase dit « seulement une entreprise ») | lui, pour le confirmer |
| La case SIRET d'une société sans pastille, que ses pièces portent et que sa fiche ne montre pas | lui : A ou B sur la planche publiée, puis la session code |
| La facture d'un passage d'entretien sans civilité, pas jouée en base | la session : même règle et même relecture que la facture sans devis, jouée |
