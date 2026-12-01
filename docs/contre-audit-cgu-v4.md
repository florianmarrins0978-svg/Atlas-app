# Contre-audit des CGU de Cause (version 4)

## Ce que la version 5 a repris (1er décembre 2026)

| Point | Dans la version 5 |
|---|---|
| Notes de rédaction dans le contrat (N1) | retirées (article 1, 11.2, 14.8) |
| Article 2, acceptation | « par un geste exprès », ce que fait l'écran |
| Article 3 | « fiche de chantier », la plateforme agréée, le diagnostic végétal |
| Article 4 | photos, documents et coordonnées des clients nommés |
| Article 6 | l'export n'est pas une extraction interdite |
| Article 10 | « obligation de moyens », sans « renforcée » |
| 11.2 Plafond | plancher : le prix annuel de la formule souscrite ou essayée |
| 11.5 Délai | un an, responsabilité seule, hors prix de l'abonnement |
| Article 12 | résiliation pour manquement après trente jours, motivée par écrit |
| Article 13 | Data Act ; ses factures au départ : garder dix ans ou effacer, garder sans réponse |
| 14.2 Essai | la fiche de chantier seulement avec l'option Paysage |
| 14.4 | la phrase pour les consommateurs retirée |
| 14.8 Rétractation | réécrite : en ligne, aucune ; hors établissement, quatorze jours |
| Article 15 | acceptation par un geste, refus remboursé, comme le code |
| Article 18 | deux cas, commerçant ou non |

**Restent ouverts** : le contrat de sous-traitance et la politique de confidentialité (juriste), le téléphone de Scaleway, la TVA, l'attestation de caisse, et dans le code la mise en demeure avant coupure et l'e-mail de préavis à trente jours.


Date : 30 novembre 2026. Audit en lecture seule : aucun fichier du dépôt modifié, aucun commit.

## 0. Ce qui a été examiné, et les limites

| | |
|---|---|
| Texte audité | CGU version « 4 », `src/server/documents-legaux/versions.ts` l.841 à 1179, `enVigueurLe: 2027-01-04`. Identique sur `origin/main` (commit `ee39c97`, 24 novembre) |
| Autres documents | contrat de sous-traitance `canevas-1` (seule version), politique de confidentialité `canevas-1` et `canevas-2`, page publique `public/confidentialite.html` (brouillon 0.1), `appli/vente/mentions-legales-cause.html` |
| Code lu | abonnements et Stripe, essai, changement de formule, webhook de paiement, export, fermeture de compte et purges, fournisseurs d'IA, sécurité, rôles, acceptation des documents |
| Sources juridiques | recherches web sur Légifrance, service-public, DGCCRF, justice.gouv.fr, BOFiP et commentaires de cabinets. **Les textes de Légifrance n'ont pas pu être lus en entier depuis ici** : quand une affirmation repose sur ma connaissance d'un texte plutôt que sur une lecture du jour, je le signale |
| Non vérifiable ici | sa base réelle, le titulaire des comptes Stripe, Scaleway, Brevo et du nom de domaine, les contrats signés avec Anthropic et OpenAI, la configuration de relance du tableau de bord Stripe |

**Fait structurant, qui commande tout le reste :** Cause n'est encore hébergé nulle part (`HANDOVER.md` l.158). Aucun artisan réel n'a donc encore accepté la version 4. Tout ce qui suit se règle **avant** la mise en service, sans coût de migration contractuelle. Mais un nouvel inscrit accepte la version 4 **dès que la base est migrée** (`scripts/run-migrations.ts` l.72 à 86) : le jour où l'appli est servie, ce texte engage tel quel.

---

## 1. Les critiques reçues, point par point

### A. Identité juridique de l'éditeur (article 1)

**Critique initiale.** Possible incohérence entre l'entrepreneur individuel des CGU et une personne morale évoquée pour le nom de domaine.

**Constat indépendant.**
- Le dépôt ne contient **aucune trace d'une société constituée**. Il contient l'inverse : un extrait Kbis du 19 novembre 2026 (entrepreneur individuel, RCS Versailles 133 027 037, nom commercial Cause), et une synthèse de dépôt au guichet unique (micro-entrepreneur, micro BIC) relevés dans `TODO.md` l.1381.
- La « société » n'existe que comme **conseil** : `docs/A-FAIRE.md` §4 (« constituer une société »), la politique de confidentialité publique (« la société reste à constituer ») et `TODO.md` l.9613. Le dossier Afnic de cause.fr est en attente de pièces ; rien n'indique au nom de qui il a été déposé.
- L'article 1 v4 est cohérent avec le Kbis : nom, mention « entrepreneur individuel » (exigée près du nom par le Code de commerce depuis la réforme de l'EI de 2022), RCS, SIREN.
- Les factures d'abonnement émises par l'appli prennent l'identité du vendeur dans des variables (`ATLAS_VENDEUR_NOM`, `_SIRET`, `_TVA`…, `src/server/env.ts` l.707 à 712). Elles refusent de partir si un champ manque. Leur valeur réelle n'est pas vérifiable ici.

**Verdict : NUANCER.** Il n'y a pas d'incohérence dans les CGU. Le risque réel se trouve ailleurs que là où la critique le cherche :

1. **le numéro de TVA FR37133027037** figure à l'article 1, et l'article 14 ajoute 20 % de TVA, alors qu'au 29 novembre **l'option pour la TVA n'était pas envoyée** et que VIES dit le numéro non valide (`TODO.md` l.1381). Facturer de la TVA en franchise rend cette TVA exigible quand même, et met un numéro inactif sur des factures B2B. C'est opérationnel, et bloquant pour la première facture ;
2. l'**alignement des titulaires** : contrat Stripe, compte Scaleway, Brevo, nom de domaine, comptes Anthropic et OpenAI doivent tous être au nom de l'EI. Une incohérence ici (par exemple un compte Stripe ouvert « en société ») ferait encaisser par une autre personne que celle qui contracte ;
3. **le reste des documents dit encore « Atlas »** et « éditeur à constituer » : DPA `canevas-1`, confidentialité `canevas-2`, page publique de confidentialité.

**Risque concret.** Faible sur l'article 1 lui-même. Élevé sur la TVA, et immédiat dès la première facture.

**Action.** Conserver l'article 1. Envoyer l'option TVA (article 293 F du CGI) et attendre VIES valide avant la première facture. Vérifier les titulaires des cinq comptes. Si une société est créée plus tard, l'article 19 (cession sur « transfert de son activité ») suffit à transférer les contrats, avec information des clients.

**Une correction de forme dans l'article 1 :** il faut supprimer le paragraphe « Pourquoi ces mentions… Les omettre est puni… ». C'est une note de rédaction, sans place dans un contrat (voir le nouveau risque N1).

---

### B. Contrat de sous-traitance RGPD (articles 2 et 8)

**Critique initiale.** L'absence de DPA finalisé est bloquante.

**Constat indépendant.**
- La seule version, `sous_traitance canevas-1`, porte « Canevas non juridique », le nom « Atlas » et deux rubriques « À rédiger », dont l'annexe des sous-traitants. Pourtant `acceptationRequise: true` : **les comptes acceptent aujourd'hui un canevas**.
- L'article 8 des CGU annonce un contrat « distinct » qui donne la liste des sous-traitants ultérieurs. Cette liste n'existe nulle part.
- Les traitements réels, lus dans le code :

| Données des clients de l'artisan | Où elles partent |
|---|---|
| audio des dictées | OpenAI Whisper (US) |
| texte dicté, chantier, et via l'assistant **nom, téléphone, e-mail, adresse** du client (`ai/tools/lire-clients.ts` l.19 à 44) | Anthropic ou OpenAI (US) |
| photos de chantier (EXIF retirés), PDF, tickets, croquis | fournisseur de vision, même fournisseur que le modèle de langue |
| e-mails transactionnels | Brevo |
| mouvements bancaires (noms des payeurs) | Enable Banking |
| événements de chantier, intitulé et lieu | iCloud CalDAV, Google Agenda, si l'artisan les relie |
| erreurs | Sentry, en option |
| factures électroniques | plateforme agréée, Pennylane |

- Aucun réglage de conservation chez les fournisseurs d'IA n'est posé dans le code : pas de rétention nulle, pas de `store:false`. Aucune pseudonymisation. `docs/RGPD.md` §3 est périmé : Brevo, Stripe, Enable Banking et les agendas n'y figurent pas, et Deepgram et Google y sont présentés comme possibles alors que ce sont des stubs.

**Verdict : CONFIRMER le blocage, NUANCER la forme.**

L'article 28 §3 du RGPD exige « un contrat ou un autre acte juridique », **écrit, y compris sous forme électronique** (art. 28 §9). Rien n'impose un document séparé : une annexe intégrée aux CGU, acceptée en même temps, suffit si elle contient les mentions obligatoires de l'art. 28 §3 :
- objet, durée, nature, finalité ;
- types de données et catégories de personnes ;
- instructions documentées ;
- confidentialité du personnel ;
- mesures de l'art. 32 ;
- sous-traitants ultérieurs et conditions de leur ajout ;
- assistance aux droits des personnes et aux art. 32 à 36 ;
- suppression ou restitution en fin de contrat ;
- éléments d'audit.

Le choix entre annexe et document séparé est donc une affaire de maintenance. **Ma recommandation : un document séparé, versionné comme aujourd'hui.** Changer de fournisseur d'IA modifie l'annexe sans imposer une nouvelle acceptation des CGU entières, et le mécanisme `sous_traitance` existe déjà.

**Ce que le DPA doit dire, et que la critique n'a pas vu :**
1. **les transferts hors EEE** : Anthropic et OpenAI sont des sociétés américaines. Le transfert repose sur le Data Privacy Framework (si les deux sont certifiés : **à vérifier sur la liste officielle**) ou sur les clauses contractuelles types. Ce sont leurs DPA à eux qui le portent : il faut les accepter dans les consoles et les référencer ;
2. **la conservation chez les fournisseurs d'IA** : les conditions API de ces fournisseurs excluent par défaut l'entraînement et prévoient une conservation courte contre les abus (de mémoire, environ 30 jours ; à confirmer dans les contrats signés). Le DPA doit dire ce qui est vrai, pas « aucune conservation » ;
3. **le délai d'alerte en cas de violation** : « sans délai » est bien, mais un chiffre (48 h) se tient et se prouve mieux. Aujourd'hui, aucune procédure n'est en place : `docs/INCIDENT_RESPONSE.md` laisse l'escalade « [À COMPLÉTER] ;
4. **la fin de contrat** : c'est le point le plus délicat, traité au nouveau risque N4. Garder dix ans les factures de l'artisan n'est pas une obligation du sous-traitant ;
5. **les connecteurs que l'artisan active lui-même** (iCloud, Google, sa banque, sa plateforme agréée) : ce sont plutôt ses propres prestataires. Il faut le dire pour ne pas les faire entrer dans la liste des sous-traitants ultérieurs de Cause.

**Risque concret.** Le défaut de DPA conforme expose surtout l'artisan, qui est responsable de traitement, et Cause par ricochet (art. 28 et 83 §4 du RGPD). La probabilité d'un contrôle CNIL sur un éditeur débutant est faible. Le coût réel est commercial : un artisan sérieux ou son comptable le demandera, et une fuite sans DPA met Cause en tort sur tous les plans.

**Action.** Faire rédiger le DPA (juriste), avec l'annexe des sous-traitants tirée du code et non de `docs/RGPD.md`. D'ici là, **ne pas mettre en service**. Remplacer dans l'article 2 « document distinct, à faire rédiger » par le titre réel du document.

**Effets secondaires.** Toute addition de fournisseur (un nouveau modèle d'IA) imposera une notification préalable avec droit d'opposition. C'est une contrainte d'exploitation réelle, à prévoir dans la façon de changer de fournisseur.

---

### C. Fonctionnalités et options (articles 3 et 14)

**Critique initiale.** Incohérence possible entre fiche d'entretien, fiche de chantier, option paysage et essai.

**Constat indépendant (code).**

| CGU | Code | Écart |
|---|---|---|
| art. 3 : « fiches d'entretien » ; art. 14.1 : « fiche de chantier » | **une seule fonction** `fiche-chantier`, dont les écrans disent « fiche d'entretien » (`paysage/fiche/actions.ts` l.53 à 151) | **rédactionnel** : deux noms pour une chose |
| 14.1 : outils de paysage (arrosage, diagnostic, fiche) en option à 6 €, « aucune formule ne les comprend » | conforme (`src/lib/abonnements.ts` l.~275) | aucun |
| 14.1 : un plan et un diagnostic offerts « une seule fois par entreprise » | compté par `entreprise_id`, pas par SIREN | mineur, la CGU dit « par entreprise » et reste juste à la lettre |
| 14.2 : l'essai ouvre « les outils de la formule choisie, **ainsi que la fiche de chantier** » | **faux dans le chemin avec carte** : pendant l'essai Stripe, le statut est « actif », et la règle `OUVERTES_PENDANT_L_ESSAI` ne joue que pour le statut « essai » (`abonnements.ts` l.308, l.343) | **promesse non tenue** |
| 14.2 : « un seul essai par entreprise, reconnue à son SIREN » | tenu à l'inscription. **Trou** : un SIREN déjà essayé, saisi après la pose de la carte, n'arrête pas l'essai | promesse partiellement tenue |
| 14.2 : l'essai « commence quand vous enregistrez un moyen de paiement » ET « au terme d'un essai ouvert sans moyen de paiement, lecture seule » | les deux chemins existent ; le second seulement si Stripe n'est pas configuré (`creer-un-compte/actions.ts` l.56) | contradiction interne apparente |
| `fonctionOuverte` renvoie vrai sans ligne d'abonnement | les entreprises anciennes ont tout | sans effet contractuel, à connaître |

**Verdict : CONFIRMER, mais l'écart principal n'est pas celui que la critique visait.** Le mot « entretien » ou « chantier » se corrige en un mot. La vraie faute est que **l'article 14.2 promet la fiche de chantier pendant l'essai et que le code ne la donne pas**.

**Le choix est commercial, et il lui revient**, pas à moi :
- **soit** la fiche de chantier est ouverte pendant l'essai : alors le code se corrige, et la CGU reste ;
- **soit** elle ne l'est pas : alors on retire « ainsi que la fiche de chantier » de 14.2.

**Le chemin « sans carte »** : si la production exige toujours la carte, la phrase finale de 14.2 décrit un chemin qui ne doit jamais servir, et elle trouble la lecture. Je la garderais tout de même, réécrite en cas résiduel. Elle est vraie dès que Stripe tombe en configuration, et une CGU qui tait un chemin réel est pire qu'une phrase en trop.

**Rédaction proposée (art. 3, une seule correction) :** « … et outils de métier (plan d'arrosage, diagnostic végétal, fiche de chantier), selon la formule souscrite (article 14). »

**Rédaction proposée (art. 14.2), si la fiche n'est PAS ouverte pendant l'essai :**

> L'abonnement est précédé d'un essai gratuit de quinze jours, un seul par entreprise, reconnue à son numéro SIREN. L'essai commence quand vous enregistrez un moyen de paiement sur la page sécurisée du prestataire de paiement (article 14.3) ; rien n'est prélevé pendant l'essai. Les outils de la formule et des options choisies sont ouverts ; le plan d'arrosage et le diagnostic végétal sont offerts une fois, comme le prévoit l'article 14.1. La date et le montant du premier prélèvement vous sont indiqués avant l'enregistrement du moyen de paiement.
>
> Vous pouvez résilier à tout moment pendant l'essai, sans frais, depuis Réglages, Abonnement : rien ne vous est alors prélevé, et vous gardez l'accès jusqu'au terme de l'essai. Sans résiliation, l'abonnement commence au terme de l'essai, avec le premier prélèvement.
>
> Si un essai a été ouvert sans moyen de paiement, rien n'est prélevé et aucun abonnement ne commence : à son terme, le service passe en lecture seule, vos données restant consultables et exportables.

**Effets secondaires.** Aucun sur les prix. Le trou du SIREN saisi après coup doit se corriger dans le code, sinon la phrase « un seul par entreprise » reste une promesse à moitié tenue.

---

### D. Plafond de responsabilité (article 11.2) et « obligation de moyens renforcée » (article 10)

**Critique initiale.** Compléter le plancher, à valider avec un juriste et l'assureur.

**Constat indépendant.**
- La formule actuelle est « le plus élevé » de (a) les sommes versées sur douze mois et (b) un plancher vide. Le texte accepté contient donc littéralement « [À COMPLÉTER, un montant plancher, en euros] » et une note qui explique pourquoi il n'est pas rempli.
- **Droit applicable** (confiance haute sur les textes, moyenne sur leur portée exacte en jurisprudence) :
  - art. **1170 C. civ.** : la clause qui prive de sa substance l'obligation essentielle est réputée non écrite. C'est la codification de la ligne Chronopost (1996) et Faurecia (Cass. com., 29 juin 2010) : un plafond n'est écarté que s'il est dérisoire au point de vider l'obligation essentielle ;
  - art. **1171 C. civ.** (déséquilibre significatif, contrats d'adhésion), et **L.442-1 C. com.** entre partenaires commerciaux. Leur articulation fait l'objet d'une jurisprudence récente (à faire confirmer par le juriste) ;
  - **faute lourde et dol** écartent la clause (art. 1231-3, déjà rappelé en 11.3).
- **Ce que paie réellement un client** : de 39 € HT par mois (Artisan) à 159 € HT (Illimité), plus 6 € pour le paysage. Pendant l'essai et le premier mois, les sommes versées valent **0 €**. Le plafond « sommes versées » est donc nul pour un client en essai, presque nul pour un client du premier mois : c'est exactement le cas où le juge l'écarterait. On reviendrait alors à une responsabilité **non plafonnée**.

**Verdict : CONFIRMER le problème, REJETER la méthode « un montant fixe à trouver avec l'assureur ».** Un montant fixe en euros n'a pas de fondement. Trop bas, il est écarté ; trop haut (par exemple 10 000 €), il expose un éditeur seul à 260 fois ce que paie un client Artisan.

**Le critère non arbitraire** : rattacher le plancher au **prix annuel de la formule souscrite ou essayée**, options comprises. Il est connu dès l'essai (la formule est choisie avant la carte), proportionné à ce que le client achète, et jamais nul.

**Rédaction proposée (11.2) :**

> En tout état de cause, et pour l'ensemble des dommages confondus survenus au cours d'une même année contractuelle, la responsabilité de l'éditeur est plafonnée au plus élevé des deux montants suivants : le total des sommes que vous avez effectivement versées au titre de l'abonnement au cours des douze mois précédant le fait générateur ; le prix annuel hors taxes, en vigueur à cette date, de la formule et des options souscrites ou, pendant l'essai, choisies.

**Ce qu'il reste à valider dehors** : l'assureur RC professionnelle ou cyber. Le plafond n'a de sens que si l'assurance couvre au moins ce montant. Et, s'il existe, un plafond de garantie de l'assureur ne se reporte pas dans la CGU, il la borne.

**« Obligation de moyens renforcée » (art. 10) : REJETER le maintien.** En droit français, « renforcée » signifie que la faute est **présumée** : c'est à l'éditeur de prouver qu'il n'en a pas commis. C'est une charge que Cause s'impose sans contrepartie. Et elle contredit l'article 9 (« obligation de moyens »). Elle est d'autant plus risquée que l'article 10 affirme des « procédures de sauvegarde et de restauration documentées » qui **ne tournent pas** (point I, sauvegardes). Rédaction : « Il s'agit d'une obligation de moyens. »

**Effets secondaires.** Le plancher fait monter le plafond d'un client récent de 0 à environ 470 € (Artisan) ou 1 900 € (Illimité). C'est le prix de sa validité.

---

### E. Mentions légales (article 1)

**Critique initiale.** Compléter le téléphone de l'hébergeur et vérifier les références SREN.

**Constat indépendant.**
- La loi SREN (loi 2024-449 du 21 mai 2024) a bien inséré les **articles 1-1 et 1-2** dans la loi pour la confiance dans l'économie numérique (LCEN). L'article 1-1 vise l'éditeur d'un service de communication au public en ligne. L'article 1-2 punit le manquement d'**un an d'emprisonnement et 75 000 € d'amende**. Les références du texte sont donc exactes (confirmé par les textes publiés, lecture intégrale de Légifrance non faite ici).
- Le **téléphone de l'hébergeur** faisait partie des mentions de l'ancien article 6-III (nom, adresse, téléphone du prestataire d'hébergement), et le nouveau texte en reprend le contenu. Il est donc **obligatoire**, sous réserve d'une relecture du texte consolidé.
- **Où ces mentions doivent vivre** : sur le **site et l'appli** (page de mentions légales accessible), pas nécessairement dans le contrat. Le contrat, lui, doit identifier le cocontractant (identité, adresse, RCS, TVA, contact) ; c'est aussi ce qu'exige l'art. 19 de la LCEN pour le commerce électronique.
- **Aucune page `/mentions-legales` n'existe dans `src/app`.** Seule la page du site de vente (`appli/vente/mentions-legales-cause.html`) les porte.

**Verdict : CONFIRMER le téléphone, NUANCER le reste.**
- Ajouter le téléphone de Scaleway, relevé sur une source officielle de Scaleway et non sur un annuaire (le dépôt note que deux annuaires en donnent deux différents).
- Retirer de l'article 1 le paragraphe « Pourquoi ces mentions… puni d'un an… ». C'est une note interne, et menacer ses propres clients d'une sanction pénale dans son contrat n'a aucun sens.
- **Nouveau** : ajouter une page de mentions légales accessible depuis l'appli elle-même, puisque l'appli est aussi un service en ligne.

**Facultatif et à ne pas ajouter** : capital social (une EI n'en a pas), délégué à la protection des données (non obligatoire ici).

---

### F. Responsabilité (articles 11.1, 11.4, 11.5)

**11.1, dommages indirects. Verdict : REJETER la refonte.** L'art. 1231-4 C. civ. ne répare déjà que la « suite immédiate et directe » de l'inexécution. Telle qu'écrite (« dès lors que ces préjudices ne sont pas la suite immédiate et directe »), la clause n'exclut **que ce que la loi exclut déjà**. Elle est donc valide, peu contestable, et d'une utilité modeste : elle sert surtout de liste pédagogique. La durcir (exclure la perte d'exploitation même directe) ouvrirait un débat au regard des articles 1170 et 1171. La laisser telle quelle est le bon équilibre.

Une seule réserve, à garder pour le juriste : « toute action dirigée contre vous par un tiers ». Après une fuite imputable à Cause, les clients de l'artisan peuvent agir contre lui. L'art. 82 §5 du RGPD lui donne alors un recours contre le sous-traitant pour sa part de responsabilité. Une clause qui l'écarte d'office risque d'être inefficace sur ce point. L'article 11.3 protège les **personnes concernées**, pas ce recours. Je ne réécris pas, je signale.

**11.4, garantie du client. Verdict : CONSERVER.** Bornée à un usage « contraire aux présentes conditions ou à la loi », elle est proportionnée et courante. Elle ne vise pas l'usage normal du service.

**11.5, délai de douze mois. Verdict : CONFIRMER (à réécrire).** Deux défauts réels :
1. l'**art. 2254 al. 3 C. civ.** interdit d'aménager la prescription des actions en paiement ou en répétition de « tout ce qui est payable par années ou à des termes périodiques plus courts ». Un abonnement mensuel ou annuel en relève. La clause ne peut donc s'appliquer **ni à la réclamation d'un abonnement impayé, ni au remboursement d'un abonnement trop perçu**. Écrite pour « toute action », elle est en partie non écrite ;
2. « **à peine de forclusion** » : l'art. 2254 aménage une **prescription**, pas un délai de forclusion. Le mot est impropre et pourrait se lire comme une tentative d'échapper aux causes de suspension et d'interruption.

**Rédaction proposée (11.5) :**

> Conformément à l'article 2254 du Code civil, toute action en responsabilité fondée sur les présentes se prescrit par un an à compter du jour où son titulaire a connu ou aurait dû connaître les faits lui permettant de l'exercer. Ce délai ne s'applique pas aux actions en paiement ou en remboursement du prix de l'abonnement.

**Effets secondaires.** Le délai devient réciproque et limité à la responsabilité. C'est moins large, mais tenable.

---

### G. Droit de rétractation (article 14.8)

**Critique initiale.** La formulation sur L.221-3 doit être revue.

**Constat indépendant.**
- **L.221-3 C. consom.** étend certaines protections (information, contrats hors établissement, rétractation) aux contrats conclus entre professionnels **hors établissement**, à trois conditions cumulatives : l'objet du contrat n'entre pas dans le champ de l'activité principale du professionnel sollicité, et celui-ci emploie **cinq salariés au plus** (source : fiche DGCCRF ; Cass. 1re civ. 31 août 2022 rappelle ces conditions). La preuve du hors établissement pèse sur celui qui invoque le texte.
- **La souscription de Cause est en ligne.** C'est un contrat **à distance**, pas hors établissement : **L.221-3 ne s'applique pas** au parcours normal.
- **Le texte actuel est faux, et dangereux par son a contrario** : il dit que la rétractation « ne s'applique pas » au-delà de cinq salariés OU dans l'activité principale. Lu à rebours, il **l'accorde à presque tous les clients de Cause** (un paysagiste de cinq salariés au plus, dont l'activité principale n'est pas le logiciel), et cela **même en ligne**. S'y ajoute la note acceptée telle quelle : « Le doute doit se trancher en faveur de l'accorder ».
- **Le seul cas réel** : un abonnement conclu physiquement chez l'artisan, sur un chantier ou sur un salon, lors d'une démonstration. Là, L.221-3 joue, et une rétractation non annoncée se prolonge de douze mois.
- **L'essai de quinze jours, résiliable sans frais, couvre déjà en pratique plus que les quatorze jours.** Sauf dans le cas d'un SIREN déjà essayé, qui est débité immédiatement.

**Verdict : CONFIRMER, avec une conclusion plus nette que la critique.**

**Rédaction proposée (14.8) :**

> Cause est souscrit en ligne, entre professionnels : ce contrat à distance n'ouvre pas le droit de rétractation prévu par le Code de la consommation. L'essai gratuit de l'article 14.2 permet de renoncer sans frais pendant quinze jours.
>
> Si votre abonnement est conclu hors établissement au sens de l'article L.221-1 du Code de la consommation (par exemple lors d'une démonstration chez vous), que votre entreprise emploie cinq salariés au plus et que Cause n'entre pas dans le champ de votre activité principale, vous disposez d'un délai de quatorze jours pour vous rétracter, conformément aux articles L.221-3 et L.221-18 du même code, en le notifiant à l'adresse de l'article 1.

**Effets secondaires.** Si Florian vend un jour en démonstration, il devra remettre le formulaire type de rétractation et l'information précontractuelle. Tant qu'il ne vend qu'en ligne, rien ne change.

---

### H. Tribunal compétent (article 18)

**Critique initiale.** Ajouter « dans les limites permises par la loi ».

**Constat indépendant.**
- **Art. 48 CPC** : une clause qui déroge à la compétence territoriale est **réputée non écrite** sauf entre personnes ayant toutes contracté **en qualité de commerçant**, et si elle est spécifiée de façon très apparente.
- **Les clients de Cause sont majoritairement NON commerçants.** Un artisan inscrit au registre des métiers n'est pas commerçant. Et les entreprises de jardins, d'espaces verts et d'élagage relèvent en grande partie du **régime agricole** (MSA). Sur ce dernier point, confiance moyenne : c'est le cas courant, pas une règle universelle.
- **La clause est donc sans effet contre la plupart des clients** : ils pourront assigner ou être assignés selon le droit commun, et pour un non-commerçant devant le **tribunal judiciaire**, pas le tribunal de commerce.
- **Versailles fait partie des douze tribunaux de commerce devenus « tribunal des activités économiques »** (expérimentation 2025 à 2028, arrêté du 5 juillet 2024). L'appellation « tribunal de commerce » est donc inexacte pendant l'expérimentation.

**Verdict : NUANCER.** La réserve générique proposée n'apporte rien : la clause resterait trompeuse pour l'artisan non commerçant, qui croirait devoir plaider à Versailles. Mieux vaut **distinguer les deux cas**.

**Rédaction proposée (art. 18, second alinéa) :**

> En cas de différend, les parties s'efforcent d'abord de trouver une solution amiable. À défaut d'accord dans un délai de trente jours à compter de la première réclamation écrite : si vous avez la qualité de commerçant, le litige est porté devant la juridiction consulaire du ressort du siège de l'éditeur (tribunal de commerce ou tribunal des activités économiques de Versailles), y compris en cas de pluralité de défendeurs ou d'appel en garantie ; dans les autres cas, la juridiction compétente est déterminée selon les règles de droit commun.

Les mots « y compris en procédure d'urgence » sont retirés : le juge des référés reste compétent selon ses propres règles, et la clause ne peut guère les écarter. Le juriste tranchera.

---

### I. Les autres recommandations

| Point | Constat (code) | Nature | Verdict |
|---|---|---|---|
| **Preuve de l'acceptation** | table `acceptations_documents` : utilisateur, version et empreinte SHA-256 du texte, date, IP, agent utilisateur, phrase affichée. Acceptation par un bouton bloquant après l'inscription | bonne pratique, bien tenue | **CONSERVER**. Seule correction : l'art. 2 dit « vous les acceptez en créant un compte », alors que c'est un bouton « Accepter » distinct. Écrire : « Vous les acceptez par un geste exprès lors de la création de votre compte. » |
| **Données transmises à l'IA** (art. 4) | partent aussi les **photos, PDF, tickets** et, via l'assistant, **nom, téléphone, e-mail, adresse** des clients | obligation de transparence (art. 13 RGPD, et loyauté du contrat) | **CONFIRMER**. L'art. 4 sous-décrit : il ne parle que des dictées et du chantier. Rédaction : « …le contenu de vos dictées, les informations de vos chantiers et de vos clients que vous consultez avec l'assistant, et les images et documents que vous lui faites lire sont transmis aux fournisseurs listés dans [le contrat de sous-traitance]. » Le renvoi doit viser un document qui contient vraiment la liste (voir N2) |
| **Limites d'usage** (art. 6, « volumes disproportionnés ») | « sans limitation de nombre » en 14.1 | choix commercial | **CONSERVER**. La tension n'est qu'apparente : c'est un garde-fou d'usage loyal. Préciser en art. 6 « procéder à une extraction massive ou automatisée, hors la fonction d'export » pour ne pas entraver le droit d'export |
| **Licence sur les contenus** (art. 7) | aucun entraînement ni analytics dans le code | conforme | **CONSERVER**. Exception à dire : les « idées » envoient le prénom, le rôle et l'entreprise à l'éditeur (déjà dans la confidentialité `canevas-2`) |
| **Disponibilité et assistance** (art. 9, 14.1) | aucune convention de service ; « l'assistance » est incluse sans canal défini | choix commercial | **CONSERVER l'art. 9**. Préciser en une phrase le canal d'assistance (e-mail de l'art. 1) et l'absence de délai garanti, sinon « assistance » reste un engagement sans contour |
| **Sauvegardes** (art. 10) | **aucune sauvegarde de production n'existe** ; la procédure est écrite (`docs/PRODUCTION_BACKUP_RESTORE.md`, fournisseur « [À COMPLÉTER] »), restauration éprouvée seulement sur une base de développement | engagement contractuel non tenu | **CONFIRMER, bloquant** : mettre en place les sauvegardes Scaleway et faire **une restauration réelle** avant la mise en service. Sinon la phrase « procédures de sauvegarde et de restauration documentées » est fausse le premier jour |
| **Suspension et résiliation** (art. 12, 14.5) | `invoice.payment_failed` **non traité** ; impayé = bandeau sans restriction ; seule l'annulation Stripe met en lecture seule, **à la date que fixent les réglages de relance Stripe**. Aucune mise en demeure ni délai de 15 jours codé | promesse contractuelle | **CONFIRMER**. Soit régler Stripe (relances, annulation au plus tôt à J+15 après un message de mise en demeure), soit réécrire. Le code est plus souple que la CGU, sauf si Stripe annule avant 15 jours : alors Cause coupe en violation de son propre contrat. Le titre « résiliation par l'éditeur » ne décrit d'ailleurs qu'une suspension : ajouter la résiliation pour manquement grave non réparé dans les trente jours |
| **Export** (art. 10, 13) | archive ZIP : `donnees.json` (environ 80 tables), fichiers natifs, LISEZ-MOI. Propriétaire seul, ré-authentification. Exclus : idées, comptes, acceptations | conforme pour l'essentiel | **CONSERVER**. « S'ouvre sans Cause » est vrai (JSON et fichiers), mais peu pratique pour un artisan. Un CSV des clients et des factures serait une amélioration, pas une obligation |
| **Parcours d'essai** | voir C | | voir C |
| **Changement de formule** (14.6) | **conforme au code** (`changement-de-formule.ts`, Stripe `proration_behavior none`, `subscription_schedules`) | | **CONSERVER**. Une précision honnête : en descente, « les accès en surnombre sont supprimés », et le code efface aussi leurs **photos** de profil. Rien à changer dans la CGU |
| **Modification des CGU** (art. 15) et **hausse de prix** (14.7) | **aucune notification à 30 jours n'est codée** : l'utilisateur découvre la nouvelle version le jour où elle est exigée. Le code fait mieux sur un point : refuser déclenche une résiliation avec remboursement au prorata | promesse contractuelle | **CONFIRMER**. L'e-mail existe (Brevo) : il faut envoyer, à la publication d'une version et de toute hausse, un message « moyen durable » trente jours avant. Remplacer « la poursuite de l'utilisation vaut acceptation » par ce que fait le code : « La nouvelle version vous est présentée à votre connexion ; si vous la refusez, l'abonnement est résilié et la part non utilisée vous est remboursée. » |

---

## 2. Ce que la critique initiale n'a pas vu

### N1. Le contrat accepté contient des notes de rédaction. NOUVEAU RISQUE, élevé

On y lit :
- « Pourquoi ces mentions… Les omettre est puni d'un an… » (art. 1) ;
- « [À COMPLÉTER, un montant plancher] » et « se décide avec le juriste et l'assureur, pas ici » (11.2) ;
- « [À COMPLÉTER, à faire confirmer : … Le doute doit se trancher en faveur de l'accorder.] » (14.8) ;
- « [À COMPLÉTER : document distinct, à faire rédiger] » (art. 2).

**Risque.** Une clause à trou est inopposable, et une note qui dit « le doute doit se trancher en faveur de l'accorder » sera lue par un juge comme l'intention de l'éditeur (art. 1190 C. civ. : dans le doute, le contrat d'adhésion s'interprète contre celui qui l'a proposé). **Le texte n'est pas présentable à un client** en l'état.

**Action.** Une **version 5** sans aucune note, à publier avant la mise en service. Puisque personne n'a encore accepté la 4 en production, le coût est nul.

### N2. Les CGU renvoient à des documents vides. NOUVEAU RISQUE, élevé

L'art. 4 renvoie à la politique de confidentialité pour **la liste des fournisseurs d'IA**. L'art. 10 y renvoie pour **les durées de conservation**. Or :
- `confidentialite canevas-2` : « À compléter une fois l'hébergement choisi », sans aucun fournisseur ;
- la page publique est un brouillon 0.1 qui dit « Atlas » et « la société reste à constituer ».

Le contrat promet une information qui n'existe pas. C'est aussi un manquement direct à l'art. 13 du RGPD pour les données de l'abonné lui-même.

**Action.** Rédiger la politique de confidentialité réelle, à partir du **code** (le relevé du point B), pas de `docs/RGPD.md`, qui est périmé.

### N3. Le Data Act s'applique à Cause depuis le 12 septembre 2025. NOUVEAU RISQUE, moyen

Le règlement (UE) 2023/2854, chapitre VI, vise les fournisseurs de « services de traitement de données », **SaaS compris**, pour leurs clients établis dans l'Union. Je n'ai trouvé **aucune exemption PME** pour ce chapitre (confiance moyenne : à confirmer par le juriste). Son art. 25 impose au contrat des clauses précises :
- droit de changer de fournisseur ou de récupérer ses données sur demande, avec un **préavis au plus de deux mois** ;
- une période de transition, en principe **trente jours au plus**, pendant laquelle le service continue ;
- la **liste exhaustive** des données exportables ;
- une période de récupération d'**au moins trente jours** ;
- la **garantie d'effacement complet** ensuite ;
- la fin du contrat à l'issue.

L'art. 29 interdit en outre tout **frais de changement à partir du 12 janvier 2027**. Avant cette date, seuls des frais réduits au coût réel sont admis.

**Ce que Cause tient déjà** : un export complet, structuré et lisible par machine (JSON), gratuit, à tout moment, et trente jours de lecture seule après la fin. **Ce qui manque** : la rédaction elle-même ; la liste des données exportées ; la garantie d'effacement (voir N4) ; et la phrase de l'art. 13 « reprise, conversion… devis distinct », qui pourrait se lire comme un frais de changement.

**Rédaction proposée (ajout à l'art. 13) :**

> Vous pouvez à tout moment demander à récupérer vos données ou à passer chez un autre fournisseur. Le préavis est celui de la résiliation (article 12), et ne dépasse jamais deux mois. L'export comprend l'ensemble des données de votre entreprise listées dans le fichier LISEZ-MOI de l'archive, dans un format structuré, couramment utilisé et lisible par machine. Il reste disponible au moins trente jours après la fin du contrat, sans frais. Passé ce délai, vos données sont effacées, sous les seules réserves de l'alinéa précédent, et l'effacement vous est confirmé.

Il faut retirer « Aucune prestation de reprise… devis distinct », ou la limiter à un service sans rapport avec le changement de fournisseur.

### N4. La conservation « dix ans » : décision déjà prise, mal écrite, et sans fin dans le code. NOUVEAU RISQUE, moyen

**Correction de ce rapport, noir sur blanc.** Ma première version proposait de tout effacer à trente jours. C'était ignorer une décision déjà prise, consignée dans `docs/QUESTIONS.md` question 33 (5 novembre 2026). Les factures, avoirs, devis acceptés et contrats acceptés, avec leurs PDF, restent dix ans, en lecture seule. Tout le reste s'efface à trente jours, y compris les devis jamais acceptés. Puis l'archive s'efface au bout de dix ans. Cette décision est juridiquement défendable : l'art. 28 §3 g du RGPD laisse au responsable de traitement le choix entre effacer et restituer, et l'artisan exprime ce choix en acceptant le contrat. **Je la maintiens.** Ce qui suit porte sur sa rédaction et sur son exécution, pas sur le choix.

Ce qui ne va pas aujourd'hui :

L'art. 13 garde après la fin du contrat « les pièces comptables, conservées dix ans en application de l'article L.123-22 du Code de commerce ». Mais :
- **L.123-22 oblige le commerçant, c'est-à-dire l'artisan**, à garder ses pièces. Il n'oblige pas son prestataire. En fin de contrat, le sous-traitant doit **supprimer ou restituer** (art. 28 §3 g RGPD), sauf si une loi **lui** impose de conserver. Ce n'est pas le cas ;
- dans le code, aucune purge à dix ans n'existe : factures, devis acceptés et contrats restent **sans limite**, nominatifs. La ligne `users` n'est jamais supprimée ;
- la purge des trente jours est écrite, mais **aucun planificateur ne l'appelle** (`docs/DEPLOIEMENT-PURGE.md`).

**Ce qu'il faut corriger pour tenir sa décision :**
1. **l'article 13** doit fonder la conservation sur **l'instruction de l'artisan**, et non sur L.123-22. Il doit aussi dire ce qui reste, l'accès en lecture seule, et l'effacement au bout de dix ans. Rédaction proposée :

> À compter de la fin du contrat, vos données restent consultables et exportables pendant trente jours. Passé ce délai, elles sont effacées, à l'exception de vos factures, avoirs, devis et contrats acceptés, de leurs documents, ainsi que des fiches des clients et chantiers qui les portent. Ces éléments restent conservés pendant dix ans à compter de leur date, sur votre instruction donnée par l'acceptation des présentes, et consultables en lecture seule. Au terme de ces dix ans, ils sont effacés. Vous pouvez demander leur effacement anticipé ; vous restez seul tenu de vos propres obligations de conservation.

2. **le code** doit effacer l'archive au bout de dix ans : aujourd'hui rien ne l'efface. Il doit aussi brancher la purge des trente jours, et décider du sort de la ligne `users`, jamais effacée ;
3. **le contrat de sous-traitance** doit reprendre cette instruction et cette durée.

À part de tout cela, Cause garde dix ans ses propres factures d'abonnement adressées à l'artisan, pour son propre compte. Pour celles-là, L.123-22 s'applique bien à Cause.

### N5. Le statut du logiciel de caisse. NOUVEAU RISQUE, moyen, déjà connu du dépôt

Cause enregistre des encaissements de particuliers (« J'ai reçu le paiement »). C'est le périmètre de l'art. 286, I, 3° bis du CGI. L'artisan assujetti à la TVA doit détenir l'attestation de l'éditeur, de nouveau admise depuis le 21 février 2026 (loi de finances 2026, art. 125), ou un certificat. Sinon, l'amende est de **7 500 €** par logiciel, à **sa** charge. `docs/A-FAIRE.md` §19 le suit, et l'attestation n'est pas encore signable.

**Les CGU n'en disent rien.** Il ne faut pas les compléter avant que ce soit vrai. Mais avant la mise en service, de deux choses l'une :
- l'attestation est prête, et l'art. 3 dit où la trouver ;
- ou l'art. 3 dit noir sur blanc que le suivi des encaissements n'est pas encore couvert par une attestation.

Se taire, c'est laisser un artisan s'exposer sans le savoir.

### N6. La facture électronique. À CORRIGER, échéance 2027

Depuis le **1er septembre 2026**, toute entreprise doit pouvoir **recevoir** des factures électroniques, et ce via une plateforme agréée. Au **1er septembre 2027**, les micro-entreprises et les PME devront les **émettre** et faire leur e-reporting (service-public, economie.gouv.fr).

Deux conséquences :
1. **pour les artisans** : Cause n'est pas une plateforme agréée ; il se relie à une plateforme (Pennylane). L'art. 3 doit le dire : « Cause n'est pas une plateforme agréée de facturation électronique ; la transmission de vos factures passe par la plateforme que vous y reliez » ;
2. **pour Cause lui-même** : ses factures d'abonnement sont B2B. Envoyées en PDF Factur-X par e-mail, elles ne seront plus conformes au 1er septembre 2027. Cause doit choisir sa propre plateforme d'ici là. Ce n'est pas un sujet de CGU, mais une échéance.

### N7. Le diagnostic végétal et les traitements. À VÉRIFIER

Les fiches phytosanitaires affichent des champs `traitement`, `gestion` et `conduite recommandée`, issus de sources citées (`src/server/diagnostic/moteur.ts` l.215 à 239). Le conseil à l'utilisation de produits phytopharmaceutiques est une activité réglementée et soumise à agrément (Code rural, L.254-1 et suivants, séparation du conseil et de la vente). Je ne peux pas dire, sans juriste, si un affichage de fiches sourcées en relève. Confiance faible sur la qualification.

**Action** : ajouter à l'art. 3 une phrase propre au diagnostic : « Le diagnostic végétal est une aide à l'identification fondée sur des fiches publiques citées ; il ne constitue pas un conseil à l'utilisation de produits phytopharmaceutiques. » **Et** faire valider que l'écran ne recommande aucun produit nommé.

### N8. Le règlement sur les services numériques (DSA). À AMÉLIORER

Un SaaS qui stocke les contenus de ses utilisateurs est un « service d'hébergement » au sens du règlement (UE) 2022/2065. Les obligations des articles 11 à 17 ne connaissent pas d'exemption pour les micro-entreprises, contrairement à celles des plateformes :
- point de contact ;
- information sur les restrictions de contenu dans les conditions ;
- mécanisme de signalement ;
- motivation d'une suspension.

Confiance moyenne sur l'application à un SaaS B2B fermé. Le risque d'un contrôle est faible. **Coût minime** : une phrase en art. 6 (« tout contenu illicite peut être signalé à l'adresse de l'article 1 ») et une motivation écrite des suspensions de l'art. 12.

### N9. Petites incohérences internes. À AMÉLIORER

- **14.4** cite L.215-1 pour les consommateurs, alors que l'art. 2 dit que Cause n'est pas destiné aux consommateurs. Inoffensif, mais à supprimer pour la lisibilité.
- **14.3** : la facture est dite « mise à disposition dans Réglages, Abonnement ». En réalité, le bouton ouvre le **portail Stripe** (factures Stripe), tandis que la facture Factur-X de Cause part par e-mail et n'apparaît que dans l'export. Il y a donc deux factures possibles pour un même paiement. C'est **à vérifier** : si Stripe émet aussi sa facture, une seule doit faire foi.
- **19, Intégralité** : il faut lister les documents par leur titre réel une fois qu'ils existent.

---

## 3. Priorisation

### 1. Bloquant avant lancement

1. **Version 5 des CGU sans aucune note ni case vide** (N1), qui intègre les corrections ci-dessous.
2. **Le DPA réel**, avec l'annexe des sous-traitants tirée du code et le transfert vers les États-Unis encadré (B).
3. **La politique de confidentialité réelle**, qui contient ce que les art. 4 et 10 lui font promettre (N2).
4. **Les sauvegardes de production en place, et une restauration réellement faite** (I, art. 10).
5. **La TVA** : l'option envoyée et le numéro valide dans VIES avant la première facture, ou les prix sans TVA (A).
6. **Le plafond 11.2** rattaché au prix annuel de la formule (D).
7. **14.8 réécrit** : l'a contrario actuel accorde la rétractation à presque tous les clients (G).

### 2. À corriger avant lancement si possible

1. **14.2 aligné sur le code** : la fiche de chantier pendant l'essai (sa décision), et le trou du SIREN saisi après la carte (C).
2. **12 et 14.5 alignés sur Stripe** : mise en demeure, puis 15 jours avant toute coupure, réglés dans Stripe ou réécrits (I).
3. **Notification à 30 jours** des nouvelles CGU et des hausses de prix, par e-mail (I).
4. **Purge des 30 jours branchée**, et décision sur la conservation des factures de l'artisan (N4).
5. **Clauses de changement de fournisseur du Data Act** en art. 13 (N3).
6. **11.5 réécrit** (F), **art. 18 réécrit** (H).
7. **Art. 4 complété** (photos, documents, coordonnées des clients) (I).
8. **« Obligation de moyens renforcée » retirée** (D).
9. **Attestation de caisse** : prête, ou dite non couverte (N5).
10. **Téléphone de Scaleway**, et une page de mentions légales dans l'appli (E).

### 3. À améliorer ultérieurement

- Mention plateforme agréée (N6), et facture électronique de Cause avant septembre 2027.
- Phrase sur le diagnostic végétal (N7), une fois la qualification validée.
- Point de contact et signalement (N8).
- Canal d'assistance défini, export en CSV, art. 6 « hors la fonction d'export ».
- Les petites incohérences (N9) et le mot « fiche d'entretien » (C).

### 4. À ne pas modifier

| Recommandation | Pourquoi je la rejette |
|---|---|
| Refondre 11.1 (dommages indirects) | elle n'exclut que ce que la loi exclut déjà (art. 1231-4) ; la durcir créerait un risque au regard de 1170 et 1171 |
| Supprimer ou affaiblir 11.4 (garantie du client) | elle est bornée à l'usage illicite ou contraire au contrat ; elle est proportionnée |
| Ajouter une réserve générique « dans les limites de la loi » à l'art. 18 | elle laisserait la clause trompeuse pour les non-commerçants ; la distinction en deux cas fait mieux |
| Fixer un plancher en euros « avec l'assureur » | il n'a pas de fondement et peut exposer à 260 fois ce que paie le client ; le prix annuel de la formule est le critère |
| Faire du DPA un document distinct par principe | ce n'est pas exigé ; je le recommande séparé pour la maintenance, pas pour la loi |
| Ajouter capital social ou délégué à la protection des données | une EI n'a pas de capital ; aucun délégué n'est obligatoire ici |
| Toucher à 14.6 (changement de formule) | conforme au code et clair |
| Toucher à 17 (preuve) | adossé à une trace réelle (empreinte, IP, date) |

---

## 4. Tableau récapitulatif

| Clause | Risque | Certitude | Décision | Action | Juriste |
|---|---|---|---|---|---|
| 1 Identité | faible (CGU), élevé (TVA) | haute | NUANCER | retirer la note ; TVA ; titulaires des comptes | non |
| 1 Mentions, téléphone hébergeur | faible | moyenne à haute | CONFIRMER | ajouter ; page dans l'appli | non |
| 2 et 8, DPA | élevé | haute | CONFIRMER, forme nuancée | rédiger, annexe tirée du code | **oui** |
| 3 et 14.1, nom de la fiche | faible | haute | CONFIRMER | un mot | non |
| 14.2 Essai | moyen | haute | CONFIRMER | aligner code ou texte (sa décision) | non |
| 4 IA | moyen | haute | CONFIRMER | compléter la liste des données | non |
| 10 « renforcée » | moyen | haute | REJETER son maintien | retirer | non |
| 10 Sauvegardes | élevé | haute | CONFIRMER | mettre en place et restaurer pour de vrai | non |
| 11.1 Indirects | faible | moyenne | REJETER la refonte | conserver ; signaler l'art. 82 §5 | oui, en relecture |
| 11.2 Plafond | élevé | moyenne | NUANCER | prix annuel de la formule | **oui**, et l'assureur |
| 11.4 Garantie | faible | moyenne | REJETER | conserver | non |
| 11.5 Délai | moyen | haute | CONFIRMER | réécrire (2254 al. 3) | oui, en relecture |
| 12 et 14.5 Impayé | moyen | moyenne à haute | CONFIRMER | Stripe ou texte | non |
| 13 Fin de contrat | moyen | haute | NOUVEAU RISQUE | purge, conservation, Data Act | **oui** |
| 14.8 Rétractation | élevé | haute | CONFIRMER | réécrire | oui, en relecture |
| 15 et 14.7 Notification | moyen | haute | CONFIRMER | e-mail à 30 jours | non |
| 18 Tribunal | moyen | haute (art. 48) ; moyenne (qualité des clients) | NUANCER | deux cas | oui, en relecture |
| Notes dans le texte | élevé | haute | NOUVEAU RISQUE | version 5 propre | non |
| Confidentialité vide | élevé | haute | NOUVEAU RISQUE | rédiger | **oui** |
| Data Act | moyen | moyenne | NOUVEAU RISQUE | clauses art. 25 | **oui** |
| Caisse (286 CGI) | moyen | haute | NOUVEAU RISQUE | attestation ou mention | non |
| Facture électronique | faible maintenant | haute | À AMÉLIORER | mention ; plateforme pour 2027 | non |
| Diagnostic et phyto | incertain | faible | À VÉRIFIER | phrase et vérification de l'écran | **oui** |
| DSA | faible | moyenne | À AMÉLIORER | contact et signalement | non |

---

## 5. Ma conclusion : ce que je ferais si je lançais Cause

**Je ne lancerais pas avec la version 4.** Ses défauts sont surtout dans ce qui l'entoure :
- le contrat accepté contient des cases vides et des notes ;
- il renvoie à une politique de confidentialité et à un contrat de sous-traitance qui n'existent pas ;
- il promet des sauvegardes qui ne tournent pas.

Ce sont trois engagements faux dès le premier jour. Aucune clause bien tournée ne les rattrape.

**Ce que je ferais, dans l'ordre :**
1. faire écrire par un juriste le DPA et la politique de confidentialité, à partir d'un relevé tiré du code (celui de ce rapport), et non de `docs/RGPD.md` ;
2. publier une **version 5** des CGU qui reprend les rédactions proposées ici pour 2, 3, 4, 10, 11.2, 11.5, 13, 14.2, 14.8, 15 et 18, sans une seule note ;
3. mettre les sauvegardes en place, faire une restauration réelle, et brancher le planificateur des purges ;
4. régler Stripe (relance et coupure au plus tôt à J+15 après mise en demeure) et l'e-mail de préavis à trente jours ;
5. régler la TVA avant la première facture.

**Ce que je refuserais :**
- un plancher en euros tiré d'un chiffre rond ;
- toute réécriture de 11.1 et 11.4, qui sont valides et proportionnées ;
- la réserve générique à l'article 18 ;
- l'ajout de mentions « de modèle » sans obligation.

**Ce qui lui revient à lui, et à personne d'autre :**
- la fiche de chantier pendant l'essai (ouvrir dans le code, ou retirer du texte) ;
- le sort des factures de ses clients après la fin : **déjà tranché le 5 novembre 2026** (dix ans en lecture seule, `docs/QUESTIONS.md` question 33), à écrire dans l'article 13 et à tenir dans le code ;
- la fiche de chantier pendant l'essai : **tranché le 30 novembre 2026**, elle n'est ouverte que si l'option Paysage est prise avec l'essai. Il faut retirer la promesse de 14.2 et fermer la fiche dans le chemin sans carte ;
- le choix d'un juriste et de l'assureur.

**Niveau de confiance global.** Haute sur les écarts entre le texte et le code : ils sont lus ligne à ligne. Haute sur L.221-3, l'art. 48 CPC, l'art. 2254 et la LCEN, avec une réserve : je n'ai pas lu leur version intégrale sur Légifrance aujourd'hui. Moyenne sur le Data Act appliqué à un SaaS de cette taille et sur le DSA. Faible sur la qualification du diagnostic végétal. Ce qui ferait changer mes conclusions : un texte consolidé différent de ce qu'en disent les sources secondaires, un contrat fournisseur d'IA qui exclut la conservation, ou une décision de sa part sur l'essai et la conservation.

---

### Sources consultées

- [Loi SREN, Légifrance](https://www.legifrance.gouv.fr/jorf/article_jo/JORFARTI000049563632) ; [texte adopté, Sénat](https://www.senat.fr/leg/pjl23-470.pdf)
- [DGCCRF, petits professionnels et contrats hors établissement](https://www.economie.gouv.fr/dgccrf/les-fiches-pratiques-et-les-faq/petits-professionnels-vous-avez-14-jours-pour-vous-retracter) ; [Dalloz actualité, champ d'application](https://www.dalloz-actualite.fr/flash/precision-sur-champ-d-application-des-contrats-conclus-hors-etablissement)
- [Clause attributive de compétence, Squire Patton Boggs](https://larevue.squirepattonboggs.com/la-clause-attributive-de-juridiction_a771.html) ; [Cass. 2e civ. 30 janv. 2013](https://www.dalloz-actualite.fr/document/civ-2e-30-janv-2013-f-pbi-n-11-24723)
- [Ministère de la Justice, tribunal des activités économiques](https://www.justice.gouv.fr/actualites/actualite/lancement-lexperimentation-du-tribunal-activites-economiques) ; [service-public](https://entreprendre.service-public.gouv.fr/actualites/A17504)
- [Aménagement conventionnel de la prescription](https://www.simonnetavocat.fr/?p=270485) ; [DGCCRF, délais de prescription](https://www.economie.gouv.fr/dgccrf/les-fiches-pratiques-et-les-faq/delais-de-prescription)
- [DLA Piper, Data Act et changement de fournisseur](https://www.dlapiper.com/en-lu/insights/publications/2025/07/understanding-switching-termination-rights-under-the-data-act) ; [Mishcon](https://www.mishcon.com/news/eu-data-act-what-cloud-service-vendors-need-to-know-about-new-switching-rights) ; [BCLP](https://www.bclplaw.com/print/v2/content/1563856/key-implications-for-cloud-service-providers.pdf)
- [economie.gouv.fr, facturation électronique](https://www.economie.gouv.fr/tout-savoir-sur-la-facturation-%C3%A9lectronique-pour-les-entreprises) ; [service-public, calendrier](https://entreprendre.service-public.gouv.fr/actualites/A18953?lang=fr)
- [BOFiP, logiciels de caisse](https://bofip.impots.gouv.fr/bofip/10691-PGP.html) ; [economie.gouv.fr, certification](https://www.economie.gouv.fr/entreprises/certification-logiciel-caisse)
