# Bridge, plateforme agréée, Pennylane : quel agrément pour mettre Cause en ligne ?

*Sa question du 15 décembre 2026 : « Si je passe par Bridge et PDP, est-ce que
je vais avoir besoin de certaines conformités pour pouvoir mettre mon
application en ligne ? Un comptable m'a dit que si je passais par Pennylane,
j'aurais moins de problèmes. » Recherche du même jour, sur les textes de
l'ACPR, des impôts, de Bridge et de Pennylane, lus en entier.*

## Sommaire

1. [Le verdict](#le-verdict)
2. [La banque par Bridge](#la-banque-par-bridge)
3. [La facture par une plateforme agréée](#la-facture-par-une-plateforme-agréée)
4. [Ce que dit le comptable, confronté aux textes](#ce-que-dit-le-comptable-confronté-aux-textes)
5. [Ce qui reste à faire, dans l'ordre](#ce-qui-reste-à-faire-dans-lordre)
6. [Le message prêt pour Bridge](#le-message-prêt-pour-bridge)
7. [Ce que je ne sais pas](#ce-que-je-ne-sais-pas)
8. [Ce qui a été dit et se révèle faux](#ce-qui-a-été-dit-et-se-révèle-faux)
9. [Les sources](#les-sources)

## Le verdict

**Cause n'a besoin d'aucun agrément, ni avec Bridge, ni avec Super PDP.** Les
deux licences sont portées par les prestataires. Cause signe un contrat avec
chacun, et les ajoute à son registre des sous-traitants.

| | qui porte la licence | ce que Cause doit avoir | sûr ? |
|---|---|---|---|
| **lire les virements par Bridge** | Perspecteev (Bridge), établissement de paiement agréé par l'ACPR, n° 16918 | un contrat avec Bridge ; l'artisan accepte les conditions de Bridge dans la fenêtre de Bridge | **80 %** |
| **transmettre les factures par Super PDP** | Super PDP, plateforme agréée | des factures au bon format, et le raccordement à une plateforme : c'est la définition officielle d'une « solution compatible », qui n'est pas immatriculée | **sûr** |
| **passer par Pennylane** | Pennylane pour la facture ; Powens ou Bridge pour la banque, chez Pennylane aussi | rien de moins côté Cause ; chaque artisan paie la formule Essentiel | **sûr** pour la banque, **80 %** pour le prix |

**Le dossier lourd** (ISO 27001, audit, agrément de 3 ans) ne vaut que si Cause
devient **elle-même** plateforme agréée : `docs/faire-agreer-cause.md`. C'est
un choix pour plus tard, jamais une condition pour mettre Cause en ligne.

## La banque par Bridge

### Ce que dit le contrat de Bridge avec l'artisan

Les conditions que l'artisan accepte en reliant sa banque sont signées **entre
lui et Perspecteev**, la société de Bridge. Cause n'y est pas partie ; elle y
porte le nom de « Tiers Utilisateur », désigné par l'artisan :

> « L'Utilisateur souhaite souscrire aux Services aux fins de permettre à un
> prestataire avec qui il est en relation d'affaires d'utiliser lesdits
> services pour faciliter l'exécution des prestations qu'il rend à
> l'Utilisateur. Ce prestataire devient à cet effet « Tiers Utilisateur ».
> L'Utilisateur est informé que les Services sont exclusivement fournis par
> l'Établissement au Tiers Utilisateur que l'Utilisateur aura désigné. »
> (préambule)

Les codes de banque ne passent jamais par Cause :

> « Les Données d'Accès sont transmises directement par l'Utilisateur à
> l'Établissement, sans intervention ou visualisation d'un Tiers
> Utilisateur. » (article 6)

**Nulle part** le contrat ne demande au Tiers Utilisateur un agrément, une
inscription ou un statut d'agent.

### Ce que dit l'ACPR sur le partenaire qui devient « agent »

Un partenaire devient agent quand il fait une partie du service de paiement
**à la place** du prestataire agréé. Les critères, au Forum Fintech de l'ACPR
du 9 octobre 2025 (diapositive 13) :

> « L'encaissement de fonds des utilisateurs pour le compte du PSP ; la
> participation à la fourniture des services de paiement à l'utilisateur pour
> le compte du PSP, ce qui inclut, notamment : le recueil d'un ordre de
> paiement et du consentement à son exécution, la transmission au PSP d'un
> ordre et du consentement à son exécution, l'exécution de l'ordre. »

Avec la fenêtre de Bridge, Cause ne touche ni à l'argent, ni aux codes, ni au
consentement : l'artisan les donne à Bridge. Cause reçoit les opérations pour
faire son travail (proposer « Virement reçu » sur la bonne facture).

**Et même dans le pire cas**, ce n'est pas une licence pour Cause. L'ACPR
(« Agent de PSP et PSP : qui fait quoi ? ») :

> « C'est le prestataire de services de paiement qui prépare et transmet la
> demande d'enregistrement de ses agents à l'ACPR. Il n'y a pas d'échange
> direct entre l'ACPR et les futurs agents. »

> « L'agent d'un EP mandaté pour fournir le service d'information sur les
> comptes (service 8) doit quant à lui être enregistré. Il apparaît donc dans
> « REGAFI ». »

Bankin', l'application grand public de la même société, serait dans ce cas :
inscrite au REGAFI comme agent de Perspecteev, selon un comparateur, non
vérifié au registre. Si Bridge exigeait ce statut de
Cause, ce serait un dossier monté par Bridge, avec une vérification
d'honorabilité de son dirigeant.

### Pourquoi 80 % et pas plus

- le **contrat partenaire** de Bridge (celui que Cause signerait) n'est pas
  public : c'est lui qui dirait s'il impose le statut d'agent ;
- le contrat lu vise « toute personne morale ». Un artisan en entreprise
  individuelle, comme Eden Nature, est une personne physique : une autre
  version existe peut-être pour lui ;
- si Cause faisait un jour **payer une facture par Bridge** (initiation de
  paiement), le critère « recueil d'un ordre de paiement » se rapprocherait.
  La question se reposerait alors.

**Ce qui fait passer à 100 %** : la réponse écrite de Bridge, message prêt
plus bas.

### La vraie question avec Bridge : le prix

L'agrément n'est pas l'obstacle ; le coût l'est. Bridge annoncerait « à partir
de 499 € par mois » (article de 2026, non vérifié) ; Powens a répondu le
14 décembre « quelques centaines d'euros par mois » au démarrage (`TODO.md`).
À 39 € HT l'abonnement Artisan, 499 € par mois demandent treize abonnés
entiers pour payer la seule lecture des virements. « Noter un paiement » marche
sans elle.

## La facture par une plateforme agréée

La fiche officielle des impôts sur les labels (septembre 2025) :

> « Contrairement à la plateforme agréée, la solution compatible n'est pas
> immatriculée par l'administration. Elle ne peut donc ni transmettre les
> factures directement à l'administration fiscale, ni agir en tant
> qu'intermédiaire officiel pour la transmission de données de transaction
> et/ou de paiement. Elle doit obligatoirement être raccordée à une
> plateforme agréée pour pouvoir utiliser ce label. »

Et la fiche 9 (mise à jour d'octobre 2026) :

> « Pour devenir solution compatible, 2 critères cumulatifs doivent
> obligatoirement être respectés : 1, se conformer aux attendus de la réforme
> (en termes de formats, de données…) ; 2, être raccordé à au moins une
> plateforme agréée. »

Cause coche déjà le premier (la Factur-X jugée par les règles EN 16931,
`ARCHITECTURE.md` §555) et prépare le second avec Super PDP
(`ARCHITECTURE.md` §610). Aucune démarche auprès de l'État.

**Super PDP ou Pennylane, c'est la même position pour Cause** : dans les deux
cas, Cause est une solution compatible raccordée à une plateforme agréée.

## Ce que dit le comptable, confronté aux textes

**Ce qui est vrai.** Pennylane fait déjà la facture électronique et la banque
dans un seul outil. Un artisan qui y est abonné n'a rien à relier ailleurs.

**Ce qui est faux.** Pennylane ne porte pas la licence bancaire à la place de
quelqu'un : son centre d'aide écrit que la synchronisation passe par
« des prestataires (Powens/Bridge, Budget Insight, Fintecture) »
(article 18678, 6 novembre 2026). La couche bancaire est donc la même ; elle
est seulement rangée chez Pennylane. Et côté facture, Cause n'a pas plus
d'obligations avec Super PDP qu'avec Pennylane.

**Ce que Pennylane coûterait, déjà relevé** (`TODO.md`, 14 décembre) :
l'accès par API n'existe qu'à partir de la formule Essentiel, environ 24 € par
mois **payés par chaque artisan** en plus de Cause (confiance 80 %). Super PDP
coûte 0,01 € HT par facture, **payé par Cause**. Et sans l'API, Cause ne lit
plus les virements : la carte « Virement reçu » disparaîtrait.

**Ma lecture, confiance moyenne** : il a sans doute pensé au cas où Cause
deviendrait elle-même plateforme agréée, qui demande bien un dossier lourd ;
ou bien il recommande l'outil qu'il connaît. Lui demander sur quel texte il
s'appuie tranchera.

## Ce qui reste à faire, dans l'ordre

| | qui | quoi |
|---|---|---|
| 1 | toi | envoyer le message à Bridge (plus bas) : statut demandé, entreprise individuelle couverte, prix |
| 2 | toi | demander au comptable le texte qui fonde son avis |
| 3 | toi | continuer Super PDP (compte d'essai) : rien d'autre ne l'attend |
| 4 | moi, à ton « go » | ajouter Bridge et Super PDP au registre des sous-traitants (ils voient les noms de tes clients), quand le contrat de chacun est choisi |

**Déjà fait, et qui compte ici** : l'attestation de caisse (paiements notés
inaltérables, volet 1 signé le 30 novembre, `docs/A-FAIRE.md` §19).

## Le message prêt pour Bridge

> Bonjour,
>
> J'édite Cause, un logiciel de gestion par abonnement pour les artisans
> (entreprise individuelle Cause, SIREN 133 027 037). Je souhaite que mes
> utilisateurs relient leur compte bancaire professionnel par Bridge Connect,
> pour rapprocher leurs virements de leurs factures. Lecture seule, aucune
> initiation de paiement.
>
> 1. Dans ce modèle, Cause est le « Tiers Utilisateur » de vos conditions
>    générales. Votre contrat partenaire exige-t-il que Cause soit enregistrée
>    comme votre agent au REGAFI ?
> 2. Mes utilisateurs sont souvent en entreprise individuelle ou
>    micro-entreprise (personnes physiques). Vos conditions de souscription,
>    qui visent « toute personne morale », les couvrent-elles ?
> 3. Quel est votre prix pour démarrer (quelques dizaines de comptes reliés),
>    et y a-t-il un minimum mensuel ?
>
> Merci,
> Florian Martins, Cause, contact@cause.fr, 06 79 98 45 14

## Ce que je ne sais pas

- le contrat partenaire de Bridge et son prix réel : seule leur réponse le
  dira ;
- si Enable Banking, déjà branché pour l'essai, a le même modèle : ses
  conditions lues ne disent rien du statut de ses clients. La même question 1
  se pose à lui ;
- l'avis exact du comptable et ce qui le fonde.

## Ce qui a été dit et se révèle faux

- `docs/QUESTIONS.md` §11 (8 août, complété le 26 septembre) dit encore
  « Pennylane d'abord, chaque artisan branche son propre compte ». Remplacé le
  23 novembre par la plateforme payée par Cause (Super PDP,
  `ARCHITECTURE.md` §610). Le document est à toi : je ne le corrige qu'avec
  ton accord.

## Les sources

| | |
|---|---|
| contrat de Bridge avec l'utilisateur, version de mai 2025 | `https://connect.bridgeapi.io/pdf/cgs_FR.pdf` (préambule, articles 4.1, 6, 7) |
| ACPR, agent de PSP et PSP | `https://acpr.banque-france.fr/fr/professionnels/lacpr-vous-accompagne/parcours-fintech/contenus-pedagogiques/agent-de-psp-et-psp-qui-fait-quoi` |
| ACPR et AMF, Forum Fintech du 9 octobre 2025, atelier paiement | `https://acpr.banque-france.fr/system/files/2025-10/20251017_Forum-Fintech-ACPR-AMF-2025_Atelier_Paiement.pdf` (diapositives 9 et 13) |
| impôts, labels « plateforme agréée » et « solution compatible » | fiche liée depuis `https://www.impots.gouv.fr/je-consulte-la-liste-des-plateformes-agreees` |
| impôts, fiche 9, octobre 2026 | `https://www.impots.gouv.fr/sites/default/files/media/1_metier/2_professionnel/EV/2_gestion/290_facturation_electronique/fiche-9_-tpe-quel-equipement-choisir.pdf` |
| Pennylane, connexions bancaires | `https://help.pennylane.com/fr/articles/18678-tout-comprendre-sur-les-connexions-bancaires-api-ebics-agregation` |
| Bankin' agent de Perspecteev au REGAFI | comparateur tiers (comparonslesbanques.com), non vérifié sur le registre |
