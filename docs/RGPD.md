# Protection des données — registre, sous-traitants, conservation, violations

> Document de conformité RGPD, tenu à jour avec le code. Il décrit ce que
> l'application traite réellement — pas ce qu'elle devrait traiter.
>
> **Il ne remplace pas un avis juridique.** Le contrat de sous-traitance signé
> par les artisans (§3) doit être rédigé ou relu par un juriste. Ce document
> fournit la matière factuelle dont ce juriste aura besoin.
>
> Toute évolution du code qui ajoute une donnée, un destinataire ou une finalité
> doit mettre ce document à jour **dans le même lot**. Un registre faux est pire
> qu'un registre absent : il documente une négligence.

## 1. Qui est responsable de quoi

Deux relations distinctes, qu'il ne faut jamais confondre :

| Relation | Notre rôle | Rôle de l'artisan |
|---|---|---|
| Données **des artisans** (nos abonnés) : compte, entreprise, facturation de l'abonnement | **Responsable de traitement** | Personne concernée |
| Données **des clients des artisans** : nom, adresse, téléphone, chantiers, devis | **Sous-traitant** | **Responsable de traitement** |

Conséquence directe : pour la seconde relation, l'**article 28 du RGPD impose un
contrat de sous-traitance** entre l'artisan et nous. Sans ce contrat, le
manquement existe indépendamment de tout incident.

Ce contrat peut être conclu par voie électronique — l'article 28.9 exige un
écrit, « y compris sous forme électronique », et non une signature manuscrite.
Voir §8 pour les conditions à respecter pour qu'il fasse foi.

## 2. Registre des traitements (article 30)

### 2.1 Gestion des comptes et des entreprises

- **Finalité** : authentifier l'artisan, rattacher ses données à son entreprise.
- **Base légale** : exécution du contrat d'abonnement.
- **Données** : adresse e-mail, empreinte du mot de passe (`users`), raison
  sociale et paramètres (`entreprises`), appartenance (`membres_entreprise`).
- **Personnes concernées** : les artisans abonnés et leurs salariés.
- **Notre rôle** : responsable de traitement.

### 2.2 Gestion des chantiers et des clients de l'artisan

- **Finalité** : permettre à l'artisan de préparer ses devis.
- **Base légale** : intérêt légitime de l'artisan (relation commerciale). Nous
  agissons sur ses instructions.
- **Données** : identité et coordonnées du client (`clients`), adresse et
  description du chantier (`chantiers`), devis et lignes (`devis`,
  `lignes_devis`, `lignes_prix`), photos (`photos`), notes vocales
  (`notes_vocales`), transcriptions, informations structurées
  (`brouillons_informations`), historique des prix (`historique_prix`),
  propositions de l'assistant (`propositions_ia`), documents versés et leurs
  fragments (`documents`, `fragments_documents`).
- **Personnes concernées** : les clients des artisans — des particuliers, le
  plus souvent.
- **Notre rôle** : **sous-traitant**.

> **Point de vigilance.** Une note vocale est dictée librement sur un chantier.
> Elle peut capter, sans que personne l'ait voulu, des propos qui relèvent de
> l'article 9 (santé, situation familiale, difficultés d'un client). Le champ
> est libre : on ne peut pas garantir qu'il ne contiendra jamais de donnée
> sensible. Cela justifie à soi seul une conservation courte (§4) et
> l'interdiction d'exploiter ces contenus à d'autres fins.

### 2.3 Assistance par intelligence artificielle

- **Finalité** : transcrire la dictée, en extraire des informations
  structurées, proposer des lignes de devis.
- **Données transmises** : l'**audio brut** de la note vocale, puis le **texte
  transcrit**. Ces contenus comportent, par construction, l'identité et
  l'adresse du client — l'application est faite pour qu'on les dicte.
- **Destinataires** : voir §3. C'est le point le plus exposé du produit.

### 2.4 Consultation du devis par le client de l'artisan

- **Finalité** : permettre au client de consulter son devis, de l'accepter ou
  de le refuser, et de retenir une date d'intervention.
- **Données** : le devis et son montant, la ou les dates proposées, la réponse
  et son horodatage, ainsi que la **preuve d'acceptation** — empreinte du PDF
  accepté, adresse IP et canal utilisé (aucun code par SMS : sa décision du
  26 décembre 2026, `docs/QUESTIONS.md` §38).
- **Base légale** : exécution du contrat, pour la réponse elle-même ; obligation
  légale et intérêt légitime (preuve) pour la trace d'acceptation.
- **Notre rôle** : sous-traitant.

> La trace d'acceptation vaut **signature électronique** (`AGENT.md` §2.2 ter).
> Elle doit donc être conservée aussi longtemps que le contrat peut être
> contesté — c'est-à-dire nettement plus longtemps que le reste, et c'est
> voulu. Une preuve purgée trop tôt ne prouve plus rien.

> **La seule surface publique du produit.** Cette page est accessible sans
> compte, depuis un lien reçu par SMS, e-mail ou WhatsApp. Elle impose : un identifiant
> impossible à deviner, une **expiration**, et un contenu strictement limité au
> devis concerné — jamais la fiche client complète, jamais l'historique des
> prix, jamais les autres chantiers. Un lien qui fuite ne doit exposer qu'un
> seul devis, et pas indéfiniment.

> **Les jours occupés du patron y sont transmis** (`AGENT.md` §2.2 bis), pour
> que le client ne puisse pas retenir une date impossible. Cette transmission
> est délibérée et strictement bornée : **une liste de dates, rien d'autre** —
> aucun intitulé de chantier, aucun nom de client, aucune adresse, aucune durée,
> aucun motif. Ce sont des données de l'entreprise, non des données personnelles
> de ses clients : aucun tiers n'y est identifiable.
>
> La liste ne couvre que la fenêtre de proposition (trois mois par défaut) et
> disparaît avec l'expiration du lien.

### 2.5 Sécurité et exploitation

- **Finalité** : limitation de débit, journalisation, détection d'anomalies.
- **Données** : identifiants de session, adresses IP, identifiants de requête,
  contextes d'erreur.
- **Base légale** : intérêt légitime (sécurité du service).

### 2.6 Une idée pour l'appli (5 novembre 2026)

- **Finalité** : recevoir ce qui manque aux utilisateurs, pour améliorer Atlas, et leur répondre.
- **Base légale** : intérêt légitime (améliorer le service).
- **Données** : le texte de l'idée, le prénom de l'auteur, son rôle, le nom de son entreprise, le jour
  de l'envoi (`idees`, migration 0170). Une idée dictée est transcrite par le fournisseur de
  transcription, puis l'enregistrement est oublié : rien de la voix n'est gardé.
- **Personnes concernées** : les artisans abonnés et leurs salariés.
- **Destinataire** : l'éditeur seul (`withEditeur`, `ARCHITECTURE.md` §558). Le courriel qui le
  prévient ne porte que le nom de l'entreprise, jamais le texte.
- **Durée** : tant que l'entreprise a un compte (effacée avec elle, `ON DELETE CASCADE`).
- **Information** : la phrase « Elle arrive chez Cause, avec votre nom. » sous le micro
  (`src/app/reglages/idee/UneIdee.tsx:255`), et la politique de confidentialité, article 2.4
  (version 0.2, qui remplace `canevas-2` le 28 décembre 2026).
- **Notre rôle** : responsable de traitement.

### 2.7 L'avance immédiate du crédit d'impôt (8 novembre 2026, lot 3)

- **Finalité** : inscrire un client particulier à l'Urssaf et lui faire payer la moitié de ses
  factures de services à la personne, l'Urssaf versant la facture entière à l'artisan
  (`ARCHITECTURE.md` §577).
- **Base légale** : exécution du contrat entre l'artisan et son client, qui accepte lui-même son
  inscription chez l'Urssaf (le dispositif est facultatif).
- **Données transmises à l'Urssaf** : civilité, nom de naissance, prénoms, date et lieu de
  naissance, portable, e-mail, adresse postale, **IBAN, BIC et titulaire du compte** ; puis, pour
  chaque facture, ses montants, ses dates et la date de naissance du client.
- **Données gardées par Atlas** (`inscriptions_urssaf`, `demandes_urssaf`) : l'identifiant que
  l'Urssaf rend, la **date de naissance** (chaque demande de paiement l'exige), l'état de
  l'inscription et celui de chaque demande. **L'IBAN et le BIC ne sont jamais gardés** : la table
  n'a pas de colonne pour eux. Ni les prénoms, ni le lieu de naissance.
- **Les codes de l'artisan** (`liaisons_urssaf`) : chiffrés au repos, jamais rendus à un écran ni
  mis dans la sauvegarde.
- **Durée** : tant que le client a une fiche ; son effacement emporte l'inscription, même quand
  une facture retient la fiche.
- **Destinataire** : l'Urssaf, organisme public, au titre du dispositif de l'État (ce n'est pas un
  sous-traitant d'Atlas). Le lieu de naissance se cherche par son nom et son département au
  découpage administratif de l'État, l'adresse de la fiche à la Base Adresse Nationale (§3).
- **Notre rôle** : sous-traitant.

## 3. Sous-traitants ultérieurs

L'article 28.2 impose que ces destinataires soient **autorisés par le
responsable de traitement** — donc par l'artisan — et **nommément listés**. Tout
ajout ou remplacement doit lui être notifié, avec un délai raisonnable pour s'y
opposer.

Les fournisseurs d'IA sont interchangeables par variable d'environnement. **La
configuration réellement déployée détermine la liste qui fait foi** : ce tableau
doit être réduit aux fournisseurs effectivement activés en production, et le
contrat doit refléter ce choix.

| Rôle | Fournisseurs possibles | Données transmises | À vérifier |
|---|---|---|---|
| **Vision (diagnostic végétal)** | Anthropic, OpenAI (Gemini : écrit mais vide, `providers/llm/gemini.ts`), réglable séparément par `VISION_PROVIDER` | **Photographies de végétaux prises chez le client**, métadonnées EXIF retirées au préalable (`src/lib/exif.ts`) ; tickets, croquis, et les PDF donnés à lire (`application/pdf`, `providers/llm/anthropic.ts`) | Ajouté le 20 août 2026. Mêmes questions que ci-dessous, plus une propre à l'image : que garde le fournisseur de la photo, et combien de temps. **Réglable indépendamment du raisonnement** — on peut couper le diagnostic sans couper la dictée |
| Raisonnement (LLM) | Anthropic, OpenAI (Gemini : écrit mais vide) | Texte dicté, informations du chantier ; par l'assistant, ce que ses outils de lecture rendent (`outilsDisponibles`, `src/server/ai/tools/registre.ts`) : **le nom, le téléphone, l'e-mail et l'adresse d'un client** (`lire-clients.ts`), ses devis et factures (`lire-dossier-client.ts`, `lire-factures.ts`), les chantiers et leurs PDF, le planning, les équipes et le motif d'une absence (`lire-equipes.ts`), les rappels, les tickets et les pièces des fournisseurs, le relevé de la banque reliée (`lire-releve.ts`), les bilans, les papiers des véhicules (`lire-papiers-vehicules.ts`), le catalogue, les tarifs et l'historique des prix (`rechercher-historique-prix.ts`) | Localisation, durée de rétention côté fournisseur, **non-réutilisation pour l'entraînement**, clauses contractuelles types si hors UE |
| Transcription | OpenAI (Deepgram et Google : écrits mais vides, `providers/transcription/`) | **Audio brut** de la note vocale | Idem |
| Stockage de fichiers | Scaleway, compatible S3 (l'hébergeur des conditions générales, `versions.ts:1977`) | Photos, audio, documents | Choisir une région **UE** (`STORAGE_S3_REGION`, `STORAGE_S3_ENDPOINT`) |
| Base de données | Scaleway (`versions.ts:1977`) | L'ensemble des données | Région UE, chiffrement au repos |
| Limitation de débit | La base elle-même en production (`MagasinLimitePostgres`, `src/server/rate-limit/index.ts:30`) ; Redis hors production s'il est posé | Identifiants de session, IP | Région UE |
| Supervision des erreurs | Sentry (optionnel) | Contextes d'erreur — **peuvent contenir des données personnelles** | Filtrer les contextes, ou renoncer à Sentry |
| Le lien envoyé au client | **aucun** : il part du téléphone de l'artisan, par sa messagerie (`lienTransmission`, `src/lib/message-client.ts`) | Le lien de son devis ou de sa facture | Rien : aucun prestataire ne le reçoit |
| Les e-mails de Cause | Brevo (`src/server/courriel/brevo.ts`) | À l'artisan, à son comptable et à l'éditeur : l'adresse, l'objet, le texte, et l'attestation signée du comptable. Jamais une donnée client | Région UE, durée de rétention des messages chez le fournisseur |
| Paiement de l'abonnement | Stripe (`src/server/paiement/stripe.ts`) | L'e-mail de l'artisan, son entreprise (son identifiant) et la formule ; la carte se tape sur la page de Stripe | Localisation, encadrement contractuel |
| Agenda Google, si l'artisan le raccorde | Google Agenda (`src/server/agenda/google.ts`) | Rien des clients : Cause lit ses rendez-vous, intitulés compris (`calendar.events.readonly`), et n'y écrit rien | Localisation, encadrement contractuel |
| Agenda iCloud, si l'artisan le raccorde | Apple, iCloud (`src/server/agenda/apple.ts`) | Cause y pose ses chantiers planifiés : **leur nom, celui du client et leur adresse** (`intituleChantier`, `src/server/repositories/agenda-apple.ts`) | Localisation, encadrement contractuel |
| Virements reçus, si l'artisan relie sa banque | Enable Banking, prestataire agréé (`src/server/banque/enable-banking.ts`) | Les opérations de son compte, de sa banque à Cause ; aucun paiement | Statut au regard du contrat |
| Temps de route et carte du point GPS | Géoplateforme de l'IGN (`src/server/itineraire/geoplateforme.ts`, `src/server/carte/geoplateforme-tuiles.ts`) | Deux paires de coordonnées ; les numéros des tuiles autour d'un chantier. Jamais une adresse ni un nom | Service public français, sans compte ni clé |
| Avance immédiate du crédit d'impôt | Urssaf (`src/server/urssaf/tiers-de-prestation.ts`) | Ce que dit le §2.7 | Organisme public, pas un sous-traitant |
| Facture électronique, si l'installation la branche | Pennylane, plateforme agréée (`ATLAS_PENNYLANE_FLUX_URL`, `src/server/plateformes/catalogue.ts`) | La facture Factur-X : le client, ses lignes, ses montants | Contrat de la plateforme |
| L'itinéraire vers un chantier | **aucun prestataire de Cause** : le téléphone ouvre Plans d'Apple, Google Maps ou Waze (`liensItineraire`, `src/lib/itineraire.ts:54`) | L'adresse du chantier | L'artisan choisit l'application |
| Le plan d'un client | **aucun prestataire de Cause** : le téléphone ouvre Google Maps, sans choix (`src/app/clients/[id]/page.tsx:210`) | L'adresse du client | L'artisan touche l'adresse |
| Les notifications sur le téléphone | Le service de notification du navigateur : Apple, Google, Mozilla, Microsoft (`HOTES_RECONNUS`, `src/lib/notifications-telephone.ts:67`) | Le message **chiffré** pour l'appareil (`chiffrerPourLeNavigateur`) : le service ne lit que l'adresse de l'appareil et l'heure | Branché par `VAPID_PUBLIC_KEY` |
| La connexion, si l'artisan la choisit | Connexion avec Google, connexion avec Apple (`next-auth`, `src/auth.ts:194`) | Rien des clients : le service rend l'identité du compte | Branchée par `AUTH_GOOGLE_ID`, `AUTH_APPLE_ID` |
| Le comptable, si l'artisan lui ouvre un accès | Celui qu'il choisit (`src/server/repositories/acces-comptables.ts`) | Le dossier comptable : factures et pièces, avec les noms des clients | Un destinataire choisi par l'artisan |
| Aide à la saisie d'adresse | Base Adresse Nationale (État français) | **Une adresse, jamais un nom** : la rue en cours de frappe (`src/app/api/adresses/route.ts`) ; l'adresse d'un chantier, pour compter la route (`src/server/planning/appariement.ts:215`) ; celle de l'artisan, pour ses zones de déplacement (`src/server/zones-deplacement.ts:44`) ; le point GPS d'une fiche de sécurité, pour lire son adresse (`src/app/api/carte/adresse/route.ts:23`) ; l'adresse d'une entreprise lue au registre ; **et, à l'inscription d'un client à l'avance immédiate (§2.7), son adresse entière, sans son nom**, pour en tirer le code de sa commune | Service public français, hébergé en France, sans compte ni clé. Éprouvé : `scripts/test-recherche-adresse.ts` vérifie que rien d'autre ne part ; `scripts/test-avance-immediate-faux-serveur.ts` pour l'inscription |
| Commune de naissance (avance immédiate) | Découpage administratif de l'État (geo.api.gouv.fr) | **Un nom de commune et un numéro de département**, jamais le nom du client | Service public français, sans compte ni clé (`src/server/adresses/communes.ts`) |
| Fiche d'une entreprise au registre | Recherche d'entreprises de l'État (recherche-entreprises.api.gouv.fr) | **Le SIRET tapé**, jamais le nom du client : le sien à l'inscription, dans Réglages et à l'envoi d'un devis ou d'une facture (`reconfirmerLeSiret`), celui d'un client sur sa fiche (28 décembre 2026). Puis l'adresse que le registre rend, à la Base Adresse Nationale, pour l'écrire comme elle | Service public français, sans compte ni clé. Rien ne part sans un SIRET tapé et bien formé (`siretBienForme`). Éprouvé contre un faux registre : `scripts/test-registre-entreprises.ts`, `scripts/test-reprise-du-registre.ts`. Ajouté le 28 décembre 2026 : l'inscription et Réglages l'interrogeaient déjà sans figurer ici |
| Vérification d'un n° TVA | VIES, Commission européenne (ec.europa.eu) | **Le n° TVA d'une entreprise cliente**, calculé à partir de son SIREN, jamais son nom ; jamais pour une administration (28 décembre 2026) | Service de la Commission, sans compte ni clé (`src/server/tva-europeenne.ts`). Éprouvé contre un faux VIES : `scripts/test-reprise-du-registre.ts` |
| Téléphone et e-mail d'une administration cliente | Annuaire de l'administration, service-public.fr (api-lannuaire.service-public.fr) | **Le SIRET tapé d'une administration**, jamais son nom ni celui de personne ; jamais pour une entreprise (30 décembre 2026) | Service public français, sans compte ni clé (`src/server/annuaire-administration.ts`). Éprouvé contre un faux annuaire : `scripts/test-reprise-du-registre.ts` |

**L'aide à la saisie d'adresse mérite une note à part**, parce qu'elle a été
choisie *contre* la solution évidente. Le patron voulait la commodité qu'il
connaît sur les sites de commande — celle de Google. Retenir Google aurait fait
de lui un sous-traitant de plus à nommer, à faire relire, à inscrire au contrat
qui bloque déjà tout (`docs/A-FAIRE.md` point 2), et aurait envoyé les adresses
des clients chez un acteur hors UE. La Base Adresse Nationale est un service
public français, sans compte ni clé, et ne reçoit qu'une adresse : ni le nom
du client, ni rien qui permette de la rattacher à quelqu'un.

C'est aussi pourquoi la requête part **du serveur d'Atlas et jamais du
navigateur** : un seul endroit à lire, à limiter et à couper, plutôt qu'autant
de téléphones qu'il y a d'utilisateurs.

Le devis part par **SMS, e-mail ou WhatsApp**, selon ce que le client a choisi
(`AGENT.md` §2.1), et il part **du téléphone de l'artisan** : aucun prestataire
n'en reçoit le lien. Ce tableau se tient au code par
`scripts/test-confidentialite-suit-le-registre.ts`, qui rougit quand un service appelé par
le serveur n'y est pas nommé, ni à l'article 5 de `confidentialite.html`.

**Le mode `dev` ne transmet rien.** Les fournisseurs `dev` sont déterministes
et n'effectuent aucun appel réseau. C'est la configuration à privilégier en
développement et en test : elle supprime la question à la racine.

**Ce qui déclenche le mode `dev`, depuis le 6 août 2026 : l'absence de clé.**
Auparavant, `LLM_PROVIDER` valait `dev` par défaut et rien d'autre ne le
changeait — poser une clé d'API ne branchait rien, ce qui a fait perdre une
journée. Désormais **une clé présente suffit à brancher le fournisseur
correspondant**, et il faut poser `LLM_PROVIDER=dev` explicitement pour couper
l'IA tout en gardant la clé en place.

Cette inversion mérite d'être comprise pour ce qu'elle est : **la protection ne
repose plus sur une valeur par défaut, mais sur l'absence de clé.** Une clé
posée quelque part — secret d'espace de travail, `.env.local`, variable
d'hébergeur — suffit à faire sortir l'audio et le texte dicté. Pour savoir ce
qu'il en est réellement sur une installation donnée : `npm run verifier:ia`, et
l'écran Réglages, qui l'affiche en clair.

> **État actuel : non conforme.** Aucun de ces fournisseurs n'est aujourd'hui
> listé dans un contrat, ni autorisé par un artisan. Cette liste doit être
> annexée au contrat de sous-traitance avant la première utilisation réelle.

### Ce qui a été réglé chez les fournisseurs retenus (3 août 2026)

Le patron a ouvert les deux comptes pour **ses propres essais**, sur ses
chantiers et ses clients. Cela ne rend rien conforme pour un tiers — le contrat
du point 2 reste requis avant qu'Atlas serve un autre artisan — mais les
réglages obtenus sont ceux qu'un juriste demandera, et ils se perdraient s'ils
n'étaient pas notés ici.

| | OpenAI (transcription) | Anthropic (raisonnement) |
|---|---|---|
| Type de compte | Individuel, *usage tier 1* | Individuel |
| **Entraînement sur nos données** | **Refusé.** Les trois réglages de *Data controls → Sharing* sont sur `Disabled` : partage de retours, données d'évaluation/*fine-tuning*, et entrées/sorties | À vérifier et noter |
| **Conservation** | Journalisation des appels **désactivée** côté organisation (*Data retention → API call logging = Disabled*). Ce que le fournisseur garde de son côté pour la surveillance des abus — de l'ordre de 30 jours — **n'est pas réglable ici et reste à confirmer** | À vérifier et noter |
| Plafond de dépense | 10 $/mois, alertes à 80 % et 100 % | — |
| Localisation | Hors UE — **encadrement contractuel requis** | Hors UE — idem |

**Le piège écarté, et il vaut d'être noté.** OpenAI propose un usage quotidien
gratuit conséquent (250 000 jetons/jour) **en échange de l'autorisation
d'entraîner ses modèles sur le trafic partagé**. C'est exactement l'écart décrit
au point 1 de `A-FAIRE.md`, présenté comme une faveur. Refusé. Détail
supplémentaire qui tranchait de toute façon : Whisper ne figure pas parmi les
modèles couverts par cette gratuité — la transcription, celle qui porte la voix
du client, aurait été payante malgré tout.

**Ce qui reste ouvert :** la durée exacte de conservation côté OpenAI, et les
mêmes deux réponses pour Anthropic. Aucune n'a été lue à la source par l'agent
— son mandataire réseau refuse ces pages (voir `TRANSCRIPTION.md` §1).

## 4. Durées de conservation

Le principe : **ce qui n'est pas conservé ne peut pas fuir.** C'est la mesure de
sécurité la moins coûteuse et la plus efficace.

L'article 6 de `confidentialite.html` recopie ces deux tableaux pour le public :
`scripts/test-confidentialite-suit-le-registre.ts` les tient d'accord (chaque
ligne, ses chiffres, son état). Une durée se change ici d'abord, puis là-bas,
puis dans une version nouvelle de `versions.ts`
(`scripts/generer-version-legale.ts confidentialite`) : `test-pages-legales-uniques.ts`
refuse une page qui n'est plus sa dernière version.

> ### ⚠ CE TABLEAU A MENTI, ET IL FAUT DIRE COMMENT
>
> Jusqu'au 29 août 2026, trois lignes portaient le mot « implémenté ». Le
> mécanisme existait bien — mais **rien ne l'appelait**. Ni `vercel.json`, ni
> aucun planificateur : `/api/cron/purge-fichiers` n'était déclenchée par
> personne, et **aucun fichier n'a donc jamais été purgé**.
>
> « Implémenté » voulait dire « le code est écrit ». Un lecteur comprenait « la
> donnée est effacée ». C'est le pire écart possible dans un document de
> conformité : il rassure exactement là où il faudrait alerter.
>
> Le tableau distingue désormais **trois états**, et jamais deux :
>
> | | |
> |---|---|
> | ✅ **appliquée** | le mécanisme existe ET quelque chose le déclenche |
> | ⏳ **en attente du planificateur** | le mécanisme existe, il tourne dès qu'on le branche (`docs/DEPLOIEMENT-PURGE.md`) |
> | ❌ **rien** | aucun code, seulement une intention |

| Donnée | Durée | État réel | Ce qu'il faut retenir |
|---|---|---|---|
| Fichiers orphelins | 24 h | ⏳ **en attente** | `purgerFichiersEnAttente`, lit `RETENTION.fichiersOrphelinsHeures` |
| Audio des notes vocales | **7 jours** après transcription réussie | ⏳ **en attente** | La mise en file, elle, **tourne déjà** : chaque transcription inscrit son audio dans `audios_a_purger`. Il ne manque que le vidage |
| **Photos de diagnostic végétal** | 90 jours sans chantier rattaché | ⏳ **en attente** | Mise en file effective ; vidage en attente. Configurable par `PHOTOS_DIAGNOSTIC_RETENTION_JOURS` |
| Photo de diagnostic **rattachée à un chantier** | **aucune échéance** | ✅ **appliquée** | Et c'est **délibéré** : elle suit le dossier, c'est la suppression du chantier qui l'emporte. Le « on ne purge pas » est réellement effectif |
| Preuves de ré-authentification | 10 min | ✅ **appliquée** | L'expiration est vérifiée **à la lecture** : rien de la sécurité ne dépend du ménage. Celui-ci n'empêche que la table de grossir |
| Tentatives de connexion | 1 h | ✅ **appliquée** | Nettoyée **à chaque écriture**, sans planificateur. Le seul ménage qui tourne vraiment aujourd'hui |
| Lien public d'un devis | 45 jours | ✅ **appliquée** | Vérifié à la lecture. *Absent de ce tableau jusqu'au 29 août alors qu'il était appliqué* |
| Lien public d'une facture | 60 jours | ✅ **appliquée** | Idem |
| Lien d'un compte rendu d'entretien | **aucune** | ❌ **rien** | Les deux autres expirent, celui-ci non. Écart connu, inscrit dans `TODO.md` |
| **Fiche de sécurité** (décret 2021-1833) | **au moins deux ans après la signature** — imposée | ✅ **appliquée** | Aucune purge ne touche `fiches_securite` ; ses photos sont retenues par `supprimerPhoto` (migration 0099). Une fiche disparaît avec son chantier, donc avec l'entreprise |
| **Dossiers d'arrosage** (nom, lien au client, photo du croquis, lecture de l'IA, PDF) | **jusqu'à la suppression du dossier**, ou l'effacement du client | ✅ **appliquée** | Supprimer un dossier, effacer le client ou fermer le compte efface tout ce qui désigne le client, tout de suite (`oublierDesDossiersDans`, 21 novembre 2026). Les fichiers passent par `fichiers_a_purger` |
| **Calcul d'un plan d'arrosage oublié** (paramètres, plan, liste, réserves) | **5 ans** après l'oubli | ⏳ **en attente** | Sans rien qui désigne le client : la trace de ce que Cause a rendu, en cas de litige sur un réseau. Mise en file effective (`dossiers_arrosage_a_purger`), vidage par le cron de purge (`purgerLesDossiersOublies`). **La clause des conditions générales reste à écrire, par lui et son juriste** |
| Transcriptions | illimitée | ❌ **rien** | Aucune constante, aucun code. Intention seule |
| Chantiers, devis, clients | illimitée | ❌ **rien** | Durée de la relation + prescription commerciale — à définir |
| Historique des prix | illimitée | ❌ **rien** | Peut être **anonymisé** : l'intérêt est le prix, pas le client |
| Photos de chantier | illimitée | ❌ **rien** | Durée de la relation |
| Journaux techniques | 180 j *visés* | ❌ **rien dans Atlas**, et c'est normal | Les journaux partent sur la sortie standard : c'est **l'hébergeur** qui les garde et les expire. À poser chez Scaleway |
| Compte fermé | 30 j | ⏳ **la fermeture est livrée, l'effacement attend son planificateur** : il tourne dans `/api/cron/purge-fichiers`, qu'aucun planificateur du dépôt n'appelle (28 décembre 2026) | Réglages, Mes données, « Fermer mon compte ». Lecture seule à la fin de ce qui est payé ; trente jours après, chaque client passe par l'effacement d'un client (`effacerLeResteDesComptesFermes`, purge planifiée). Factures, avoirs, devis et contrats acceptés restent. `src/lib/fermeture-compte.ts` |

### Conservation IMPOSÉE — à ne jamais purger

Ces durées-là ne sont pas des échéances de suppression : ce sont des refus
d'effacer. Elles gouvernent ce que le droit à l'effacement **ne peut pas**
emporter, et aucune purge automatique ne doit jamais les atteindre.

| Donnée | Durée | Fondement | État |
|---|---|---|---|
| Factures et pièces comptables | **10 ans** | Code de commerce, L123-22 | ✅ appliquée — l'effacement d'un client les conserve et le dit |
| Devis **accepté** | **10 ans** | Engagement contractuel, garantie décennale (C. civ. 1792), décision du 22 octobre 2026 | ✅ appliquée — un devis non accepté, lui, s'efface |

> **L'écart qui reste, et il est d'infrastructure, pas de code.** Tout ce qui est
> marqué ⏳ tourne dès qu'un planificateur appelle la route — c'est un
> déclencheur *cron* à créer chez l'hébergeur, décrit pas à pas dans
> `docs/DEPLOIEMENT-PURGE.md`. Depuis le 29 août 2026, `/api/health/purge`
> répond **503** tant que ce n'est pas fait : l'absence de purge est enfin
> **détectable** au lieu d'être silencieuse.

Deux gestes réduisent l'exposition sans rien coûter en fonctionnalité :
supprimer l'audio après validation de la transcription, et anonymiser
l'historique des prix.

**Un troisième a été fait le 20 août 2026, et il mérite d'être noté ici parce
qu'il ne se voit nulle part ailleurs : les métadonnées EXIF sont retirées de
chaque photo de diagnostic avant qu'elle soit rangée ou envoyée.** Une photo de
jardin prise au téléphone porte, sans que personne l'ait voulu, les
**coordonnées GPS du domicile du client**, l'horodatage exact, le modèle
d'appareil et parfois une vignette ayant survécu à un recadrage. Rien de tout
cela n'aide à reconnaître un champignon. Un fichier qu'on n'a pas su nettoyer
est **refusé** plutôt que rangé : le laisser passer conserverait ces données en
croyant les avoir retirées.

Ce que cela ne fait PAS, et qu'il faut savoir : l'image reste l'image. Une
maison, une plaque d'immatriculation ou un visage au second plan y sont
toujours. C'est la conservation limitée qui répond à cela, pas le nettoyage.

## 5. Droits des personnes

Les clients des artisans exercent leurs droits **auprès de l'artisan**, pas
auprès de nous. Notre obligation (art. 28.3.e) est de lui fournir les moyens d'y
répondre :

| Droit | Ce que l'application doit permettre |
|---|---|
| Accès | Exporter toutes les données d'un client |
| Rectification | Déjà couvert : tous les champs sont éditables |
| Effacement | Supprimer un client et tout ce qui s'y rattache |
| Portabilité | Export dans un format lisible (JSON ou CSV) |
| Opposition | Ne pas soumettre un client donné à l'assistance IA |

> **L'effacement d'un client existe** : sa fiche, « Supprimer ce client »
> (`effacerClient`, `src/server/repositories/donnees-client.ts:546`), sauf ce
> que la loi retient. **À construire : l'export d'un client donné.**

## 6. Sécurité — ce qui est déjà en place

À porter au dossier : ces mesures existent et sont vérifiables dans le code.

- **Cloisonnement par entreprise appliqué en base** (RLS PostgreSQL), pas
  seulement dans le code applicatif. Les rôles applicatifs sont `NOBYPASSRLS`
  et la CI échoue si l'un d'eux devient trop privilégié.
- **Mots de passe** stockés sous forme d'empreinte (bcrypt).
- **En-têtes de sécurité** stricts : CSP, HSTS, anti-clickjacking,
  `Permissions-Policy` limitant caméra et micro.
- **Limitation de débit** adossée à Redis, jamais à la mémoire en production.
- **Purge planifiée** protégée par un secret, comparaison en temps constant.
- **Injection de consigne** : le texte dicté est explicitement présenté au
  modèle comme une donnée à analyser, jamais comme une instruction.
- **Sauvegarde et restauration** documentées et testées
  (`PRODUCTION_BACKUP_RESTORE.md`).

### Ce qui manque

- Chiffrement au repos de la base — dépend de l'hébergeur retenu.
- Journal des accès aux données clients (qui a consulté quoi, et quand).
- Filtrage des données personnelles avant envoi à Sentry.
- Politique de conservation (§4).
- Export et effacement d'un client (§5).

## 7. Violation de données — que faire, et en combien de temps

**La contrainte de temps est le point critique.** En tant que sous-traitant,
nous devons alerter l'artisan **sans délai** (art. 33.2). C'est *lui* qui
dispose ensuite de **72 heures** pour notifier la CNIL. Une alerte tardive de
notre part lui fait manquer son propre délai — et engage notre responsabilité.

```
T+0     Détection ou soupçon.
        → Ouvrir un incident (voir INCIDENT_RESPONSE.md).
        → Ne rien détruire : les journaux sont la preuve.

T+ qques heures
        → Établir : quelles données, combien de personnes,
          quelles entreprises concernées.
        → ALERTER LES ARTISANS CONCERNÉS. Sans attendre
          d'avoir tout compris — une alerte partielle vaut
          mieux qu'une alerte tardive.

T+72 h  → L'artisan notifie la CNIL. Nous lui fournissons
          les éléments techniques.

Ensuite → Si risque élevé : l'artisan informe ses clients (art. 34).
        → Consigner l'incident au registre des violations,
          y compris ceux qui n'ont pas été notifiés.
```

Le registre interne des violations est **obligatoire** (art. 33.5), même pour
les incidents jugés sans risque.

À préparer d'avance, à froid : le modèle de message d'alerte aux artisans. On ne
le rédige pas correctement dans l'urgence.

## 8. Faire accepter le contrat de sous-traitance

L'article 28.9 exige un écrit « y compris sous forme électronique ». Une
acceptation en ligne est donc valable — c'est ce que font tous les services de
ce type. Trois conditions pour qu'elle fasse foi :

1. **Un document distinct**, annexé aux conditions générales et non dilué dans
   leur corps. L'article 28.3 impose un contenu précis : objet, durée, nature et
   finalité, types de données, catégories de personnes, et huit obligations à la
   charge du sous-traitant. Un texte séparé est vérifiable et versionnable.
2. **Une acceptation explicite** : case à cocher **non pré-cochée**, distincte
   de celle des conditions générales, avec le texte accessible **avant**
   l'acceptation — pas derrière un lien qu'on découvre après.
3. **Une preuve conservée** : qui, quand, quelle version. Sans cette trace,
   l'acceptation est invérifiable le jour où elle compte.

> **À construire** : une table d'acceptations (utilisateur, version du document,
> horodatage, adresse IP) et la conservation de chaque version publiée. C'est
> peu de travail, et c'est ce qui transforme une case cochée en preuve.

Le changement de sous-traitants ultérieurs (§3) impose une **information
préalable** et une possibilité d'opposition : prévoir un canal pour cela, une
adresse e-mail suffit au départ.

## 9. Ce qui reste à faire

Par ordre d'urgence.

**Avant toute utilisation réelle avec des données de vrais clients :**

1. Faire rédiger le contrat de sous-traitance par un juriste, avec la liste des
   sous-traitants ultérieurs en annexe.
2. Arrêter la liste des fournisseurs d'IA réellement utilisés, et vérifier pour
   chacun : localisation, rétention, non-réutilisation pour l'entraînement.
3. Choisir un hébergement en **Union européenne**, base et stockage compris.
4. Mettre en place l'acceptation en ligne et sa trace (§8).

**Rapidement ensuite :**

5. Politique de conservation : suppression de l'audio après validation,
   anonymisation de l'historique des prix.
6. Export d'un client donné (l'effacement existe : « Supprimer ce client »).
7. Filtrage des données personnelles avant envoi à Sentry.
8. Modèle d'alerte aux artisans, préparé à froid.

**Hors code, mais déterminant :**

9. Constituer une société — le patrimoine personnel n'est pas engagé de la même
   façon selon la forme juridique.
10. Souscrire une assurance cyber / responsabilité civile professionnelle.
