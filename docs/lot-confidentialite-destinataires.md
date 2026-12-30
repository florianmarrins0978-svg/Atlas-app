# La politique de confidentialité dit vrai

Le 28 décembre 2026, branche `claude/friendly-wright-xn3y45`, après le lot de la fiche du registre sous le SIRET (`docs/lot-registre-sous-le-siret.md`). Pas sur `main` : niveau 3 avec les deux lots d'avant, la batterie attend ton oui. Repris le même jour sur ta question *« Pas de doublon pa de rustine ? Tout corriger à la racine ? »* : la seconde partie (« Puis ta question ») dit ce qu'elle a trouvé, et ce qu'une seconde revue indépendante a trouvé ensuite.

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| le registre des entreprises et VIES nommés | fait | `appli/confidentialite.html`, article 5 |
| les autres destinataires | fait : l'ancienne page en nommait 1 sur 18 | `scripts/test-confidentialite-suit-le-registre.ts`, joué sur l'ancienne page : 17 manques |
| ce que chacun reçoit, lu dans le code | fait | une ligne par service, son fichier dans `docs/RGPD.md` §3 |
| « un prestataire envoie le SMS ou l'e-mail au client » | faux, corrigé : le lien part de ton téléphone (SMS, e-mail ou WhatsApp) | `lienTransmission`, `src/lib/message-client.ts:699` |
| l'éditeur, l'hébergeur, le contact | ceux des conditions générales déjà publiées | `appli/conditions-utilisation.html:170`, `versions.ts:1977`, `src/lib/contact-cause.ts:11` |
| les fournisseurs d'IA | Anthropic et OpenAI ; Gemini, Deepgram et Google ne transmettent rien | `src/server/ai/providers/llm/gemini.ts:4` ; leurs clés ne servent qu'à l'affichage (`src/app/reglages/ia/page.tsx:59`) |
| ce que l'assistant envoie au modèle | tout ce que ses outils de lecture rendent : les clients et leurs coordonnées, leurs devis et factures, les chantiers et leurs documents, le planning, l'équipe et ses absences, les rappels, les tickets et les pièces des fournisseurs, le relevé bancaire, les bilans, les papiers des véhicules, le catalogue et les prix (les sept derniers manquaient jusqu'à la seconde revue) | `outilsDisponibles`, `src/server/ai/tools/registre.ts:37` ; `lire-releve.ts`, `lire-bilans.ts`, `lire-papiers-vehicules.ts` |
| les durées de conservation | celles du registre interne : le devis accepté passe de cinq à dix ans ; la fermeture du compte existe, son effacement attend un planificateur | `docs/RGPD.md` §4 ; `src/app/api/cron/purge-fichiers/route.ts:48`, qu'aucun planificateur du dépôt n'appelle |
| l'effacement d'un client | il existe : « Supprimer ce client » | `SupprimerCeClient.tsx:83`, `effacerClient` (`donnees-client.ts:546`) |
| l'idée pour l'appli, l'avance immédiate | leur traitement ajouté (2.4, 2.5) | `docs/RGPD.md` §2.6 et §2.7 |
| « validation d'un code SMS » | retirée : il n'y en a pas | `git grep -i -E "code.{0,20}sms" -- src` ne rend rien ; ta décision du 26 décembre 2026 (`docs/AGENT.md:380`, `docs/QUESTIONS.md` §38). J'avais d'abord cité `schema.ts:356`, qui parle des notifications du téléphone : corrigé |
| un retour vers l'appli | fait : dans l'en-tête et au pied, `./` mène à l'appli (ou à `/bienvenue` sans session) ; le pied menait à `essais.html`, qui n'est pas servi | `src/middleware.ts:137` |
| la page datée par version | 0.2, en vigueur le 28 décembre 2026, figée dans `versions.ts` à la place de canevas-2 ; la 0.1 reste dans git | `src/server/documents-legaux/versions.ts`, la dernière entrée ; `test-pages-legales-uniques.ts` |
| le nom Cause | 7 « Atlas » devenus Cause | `grep -c -w "Atlas\|ATLAS" appli/confidentialite.html` : 7 avant, 0 après |
| le registre interne (`docs/RGPD.md` §3) | remis au code : il en taisait 11 | le contrôle joué sur l'ancien fichier |
| que ça ne se reproduise pas | `scripts/test-confidentialite-suit-le-registre.ts` (les destinataires et les durées) | rouge sur les deux anciens fichiers, et sur chaque manque fabriqué |
| les copies, tenues à leur source (ta question) | fait : l'éditeur comme `EDITEUR`, le corps des conditions générales égal à leur dernière version, les liens des deux pages, les durées comme le §4, le vieux nom dans les pages servies | `scripts/test-pages-legales-uniques.ts`, `scripts/test-confidentialite-suit-le-registre.ts`, `scripts/test-nom-cause.ts` : chacun rouge sur l'ancienne page, avec le bon coupable |
| la tête, le bandeau et le pied des conditions générales | corrigés sans version nouvelle : ce n'est pas le texte accepté. Le corps reste la version 7 au caractère près | `scripts/generer-version-legale.ts:53` : le texte accepté commence au premier article et s'arrête au pied |
| la seconde « Politique de confidentialité », en vigueur en base | remplacée : canevas-2 disait « Atlas », sans hébergeur ni contact ; la page y est figée en version 0.2 | `versions.ts`, la dernière entrée ; `test-documents-legaux.ts` : la 0.2 est en vigueur, base montée |
| le plan de la fiche d'un client, chez Google Maps | déclaré (article 5, §3), et le contrôle lit désormais ce que le téléphone ouvre | `src/app/clients/[id]/page.tsx:210` ; `PAR_LE_TELEPHONE` |
| l'hébergeur dans le contrôle | Scaleway tenu comme les autres services posés par réglage | `PAR_REGLAGE` : `DATABASE_URL`, `STORAGE_S3_ENDPOINT` |

## Ce qui a été fait

- **L'article 5 refait** : 25 lignes, une par usage, avec ce qui part et qui le reçoit. Les services publics sont dits services de l'État, pas sous-traitants, interrogés depuis le serveur.
- **Le reste de la page remis au code** : éditeur et contact (article 1, article 12), deux traitements de plus (article 2), ce qui sort vers l'IA (article 3), WhatsApp et la preuve sans code SMS (article 4), la table des durées (article 6), le réglage d'entraînement chez Anthropic dit à vérifier (article 7), le chiffrement au repos à vérifier chez Scaleway (article 8), l'effacement d'un client (article 9), le bandeau sans l'éditeur ni l'hébergeur à venir, un retour.
- **Le registre interne** (`docs/RGPD.md`) : son §3 remis au code (envois au client, Brevo, Stripe, Google Agenda, iCloud, Enable Banking, Géoplateforme, Urssaf, Pennylane, l'itinéraire, les notifications, la connexion, le comptable, Scaleway, la limitation dans la base, les coquilles d'IA) ; son §2.4 sans code SMS ; son §4 pour la fermeture du compte.
- **Le contrôle** : chaque adresse `https://` écrite dans `src/server` et `src/app/api` (hors commentaires) a son nom (`DESTINATAIRES`), et chaque service posé par réglage le sien (`PAR_REGLAGE`) ; chaque nom doit se lire aux deux endroits.
- **Un commentaire faux** : `src/server/adresses/base-adresse-nationale.ts:26` disait « jamais le chantier » ; le module envoie aussi l'adresse d'un chantier.

### Puis ta question : « Pas de doublon pa de rustine ? Tout corriger à la racine ? »

Relu en te prenant au mot, le lot avait laissé six choses, que ta question a fait trouver :

1. **Les défauts des conditions générales, laissés avec une raison fausse.** J'avais écrit que la page était le texte accepté et ne changeait que par une version nouvelle, et je l'avais mise dans le prompt. Or le texte accepté n'en est que le corps (`texteDeLaPage`, `scripts/generer-version-legale.ts:53`). La tête disait « ATLAS » et « Version 0.1 » sur le texte de la version 7 ; le bandeau, que l'éditeur n'existait pas ; le pied menait à `essais.html`. Corrigés, avec le même retour que la page de confidentialité ; le corps lu reste égal à la version 7 (vérifié par la conversion même).
2. **L'éditeur recopié à la main** dans chaque page légale, sans lien à `EDITEUR` (`src/lib/attestation-caisse.ts:23`) ni à `COURRIEL_DE_CAUSE`. Tenu : `test-pages-legales-uniques.ts` lit les deux pages et les mentions légales du site de vente.
3. **Les durées recopiées à la main** du §4 du registre : c'est ainsi que la page disait cinq ans pour dix. Tenues : `test-confidentialite-suit-le-registre.ts` (le contrôle renommé : il ne tient plus seulement les destinataires) compare chaque ligne, ses chiffres et son état. La ligne « Photos de diagnostic sans chantier » prend le nom du registre (« végétal »).
4. **Le corps des conditions générales, jamais comparé à la version figée** : le commentaire de `generer-version-cgu.ts` (aujourd'hui `generer-version-legale.ts`) disait que `test-pages-legales-uniques` refusait toute divergence ; il ne comparait que `appli/` et `public/`. Tenu : la page lue par `texteDeLaPage` doit égaler la dernière version de `versions.ts`, et sa tête et son pied porter son numéro. Pour l'importer sans la recopier, le script ne tourne plus que lancé seul (la garde de `scripts/ia-sans-plafond.ts:58`).
5. **Les liens des pages légales, que rien ne suivait** : chaque ancre doit avoir sa cible, chaque fichier être servi des deux côtés.
6. **`test-nom-cause.ts` ne lisait que `src/`** : il lit aussi `public/*.html`, les pages que l'appli sert telles quelles. Sa propre fonction de parcours des dossiers part au passage, comme celle du contrôle neuf.

### Puis la seconde revue indépendante

Jouée sur cette seconde partie, elle a rendu 15 trouvailles (le tableau plus bas). Les plus lourdes :

1. **Une seconde politique de confidentialité, en vigueur en base** : canevas-2 (`versions.ts`), qui disait « Atlas », renvoyait l'hébergeur à plus tard et n'avait ni contact ni destinataire. Aucun écran ne l'affiche, mais c'est elle que la base dit en vigueur, et que les conditions acceptées désignent par « la politique de confidentialité ». La page y est figée en version 0.2, comme les conditions générales : le texte se déduit de la page par la même lecture (`scripts/generer-version-legale.ts confidentialite`, l'ancien `generer-version-cgu.ts`, qui lit maintenant les deux pages et compte les articles de la page plutôt que dix-neuf), et `test-pages-legales-uniques.ts` refuse tout écart entre la page et sa dernière version, numéro **et date** compris (la date des conditions générales était recopiée à la main, sans contrôle).
2. **Ce que le téléphone ouvre lui-même** : le plan de la fiche d'un client part chez Google Maps, et rien ne le disait. Le contrôle lit désormais toute adresse `https://` des écrans, de `src/components` et de `src/lib` : une carte qui reçoit une adresse (`PAR_LE_TELEPHONE`, à nommer aux deux endroits) ou un lien qui n'emporte rien (`SANS_DONNEE`, ceux de la fiche de sécurité).
3. **L'hébergeur**, posé par réglage, manquait à `PAR_REGLAGE` : retirer Scaleway de la page laissait le contrôle vert.
4. **Ce que l'assistant lit** : la page n'en nommait que quatre sortes ; ses 32 outils de lecture lisent aussi le relevé bancaire, les bilans, les papiers des véhicules, les tickets, les rappels, les absences, le catalogue et les prix.
5. **Le registre interne contredisait la page** : son §5 disait l'effacement d'un client « à construire », ses §2.4 et §4 « SMS ou e-mail » sans WhatsApp ; `docs/AGENT.md:234` gardait le code SMS que ta décision du 26 décembre écarte.
6. **Le contrôle coupait les tableaux du registre à sa façon** quand `scripts/_tableau-markdown.mjs` est « une seule façon de les couper » : il s'en sert, et l'en-tête ne se reconnaît plus à son mot « Donnée ».

## Ce que la correction a supprimé

- la ligne « Envoi des SMS et des e-mails, [à choisir] » de la page, et ses deux sœurs du registre : aucun prestataire de Cause n'envoie au client ;
- le paragraphe du registre « Chaque canal ajoute un sous-traitant à autoriser » ;
- « ne reçoit que la rue tapée » (page, registre, commentaire du module) : la Base Adresse Nationale reçoit aussi l'adresse d'un chantier, la tienne, un point GPS, l'adresse lue au registre, celle d'un client de l'avance immédiate ;
- Deepgram, Google et Gemini présentés comme possibles ;
- neuf « [À COMPLÉTER] » ou « [à choisir] » sur seize, dont l'éditeur, l'hébergeur, le contact et les trois fournisseurs d'IA ;
- deux puces du bandeau (l'éditeur qui n'existe pas, l'hébergement pas choisi) ;
- « Devis accepté : 5 ans », « aucun chemin de fermeture n'existe », « l'effacement d'un client n'existe pas », « validation d'un code SMS » ;
- le lien « Retour aux maquettes » vers une page que l'appli ne sert pas ;
- dans le contrôle, sa propre fonction de parcours des dossiers : `readdirSync(…, { recursive: true })` de Node la remplace (la revue y voyait une douzième copie) ; et celle de `test-nom-cause.ts`, pour la même raison ;
- dans les conditions générales, hors du texte accepté : « ATLAS », « Version 0.1, brouillon du 8 septembre 2026 » (deux fois), la puce « l'éditeur n'existe pas encore », le lien « Retour aux maquettes » ;
- la raison fausse « texte accepté, version nouvelle » : dans ce document, `TODO.md` et le prompt donné pour la suite ;
- le seuil du contrôle qui prenait une page plus courte que le registre pour une lecture cassée : il accusait le mauvais coupable ;
- sa découpe des tableaux Markdown, et le cas particulier « | Donnée » (`casesDuTableau`, `debutDeTableau` la remplacent) ;
- dans la conversion, le repère propre aux conditions (`<h2 id="art1"`) et le compte fixe de dix-neuf articles ;
- trois `export` que rien n'importait (`test-pages-legales-uniques.ts`) ;
- « à construire : l'effacement d'un client » (`docs/RGPD.md` §5 et §9), « SMS ou e-mail » sans WhatsApp (§2.4, §4), le code SMS de `docs/AGENT.md:234`, la citation fausse de `schema.ts:356` ;
- la ligne de `TODO.md` sur le bandeau qui disait encore « Atlas » ;
- canevas-2 comme texte en vigueur : il reste dans `versions.ts` (une version publiée ne se modifie jamais), remplacé par la 0.2.

## Ce qui a été fait autrement, et pourquoi

- **Pas de préavis de trente jours pour la version 0.2** (l'article 12 en promet un pour une modification substantielle) : elle ne change aucun traitement, elle dit ceux qui avaient déjà lieu. Retarder une information due serait la faute. Mais la promesse elle-même n'est tenue par rien : le préavis (`prevenirDesNouvellesVersions`, `src/server/repositories/preavis-documents.ts:35`) ne lit que les documents à accepter. C'est à toi et au juriste (`TODO.md`).
- **Je m'étais trompé sur les conditions générales** : je les avais laissées comme « texte accepté ». Corrigé (ci-dessus, point 1).
- **Les douze autres `function fichiers(` des scripts restent** (`git grep -n "^function fichiers(" -- scripts`) : ils sont d'avant ce lot, dans des fichiers qu'il ne touche pas.
- **Les durées de conservation** sont reprises du registre interne (`docs/RGPD.md` §4), qui cite son code, et tenues à lui par le contrôle. Deux sont relues ici dans le code : la fermeture du compte et l'absence de planificateur des purges. Les autres : pas revérifiées dans le code.
- **La région de Scaleway** : écrite « dans l'Union européenne ». Paris ou Amsterdam selon `SCW_REGION` (`docs/lot-deploiement-scaleway.md:86`), les deux dans l'Union. Ce qui est posé chez Scaleway ne se lit pas d'ici.
- **Les transferts de Google, Apple et Sentry** : marqués à vérifier, car leur localisation ne se lit pas dans le code. Pour Stripe, l'entité est celle des conditions générales.
- **Je m'étais trompé une troisième fois** : j'avais laissé canevas-2 « parce qu'il ne parle que des données de l'abonné ». Il était en vigueur, et faux. Remplacé par la 0.2 (ci-dessus).
- **Les liens et l'usage de chaque adresse ne sont pas tous tenus** : `sms:`, `mailto:` et `whatsapp:` n'ont pas d'hôte, et le contrôle ne sait pas quel écran fait quel usage d'une même carte (le plan d'un client et l'itinéraire vont tous deux chez Google Maps). La liste de ce que lit l'assistant n'est tenue par aucun contrôle non plus : la ligne du §3 cite `outilsDisponibles`.
- **`ARCHITECTURE.md:1064`** (« Uniquement la rue en cours de frappe ») reste : ce paragraphe décrit la saisie d'adresse, et pour elle c'est vrai.
- **Je m'étais trompé** : j'avais écrit que la page « s'accepte à l'entrée ». La porte fait accepter les conditions et renvoie à elle (`src/app/bienvenue/page.tsx:92`). Corrigé dans `docs/lot-registre-sous-le-siret.md` et `TODO.md`.

## La demande

> Corrige la page de
> Confidentialité

Après ma ligne : « la page de confidentialité ne cite ni le registre des entreprises ni VIES. La changer, c'est en publier une nouvelle version. »

Puis, après le « fini » et le prompt pour la suite :

> Pas de doublon pa de rustine ? Tout corriger à la racine ?

## Les inventaires

| Liste | Commande | Nombre |
|---|---|---|
| les hôtes que le serveur appelle | `git grep -nE "[\"'\`]https://[a-z0-9.-]+" -- 'src/server/*' 'src/app/api/*'`, hors commentaires (le contrôle) | 15 hôtes, 13 services ; aucun dans `src/app/api` |
| les variables que le serveur lit | `grep -o -E '(optionnel\|requis)\("[A-Z0-9_]+"' src/server/env.ts`, et `git grep -ohE 'process\.env\.[A-Z0-9_]+' -- src/server` (la seconde revue : j'avais écrit « 41 et 1 », la première commande rend 42 et j'oubliais les lectures directes) | 77 en tout, dont `X` d'un commentaire. Branchent un service : celles des adresses déjà tenues (`*_BASE_URL`, `*_BASE`, les clés d'IA, de Brevo, de paiement, de Google Agenda), et sans adresse écrite Pennylane, Sentry, la connexion Google ou Apple, les notifications, la base et le stockage (Scaleway), Redis hors production (§3, « Limitation de débit ») ; les clés de Gemini, Deepgram et Google ne branchent rien |
| les destinataires que le contrôle tient | `npx tsx scripts/test-confidentialite-suit-le-registre.ts` | 22 : 13 par adresse, 6 par réglage (7 variables), 3 cartes ; 18 avant la seconde revue |
| les adresses que le téléphone ouvre | le contrôle : toute adresse `https://` de `src/lib`, `src/components` et `src/app` hors `api`, sans commentaires | 8 hôtes : 3 cartes (Plans d'Apple, Google Maps deux fois, Waze), 5 liens de la fiche de sécurité qui n'emportent rien. La première commande, ci-dessous, ne lisait que `src/lib` et manquait le plan de `src/app/clients/[id]/page.tsx:210` |
| ce que le téléphone ouvre lui-même | `git grep -n "sms:\|mailto:\|whatsapp://\|maps.apple.com\|google.com/maps\|waze.com" -- src/lib` | 11 fichiers ; deux usages portent une donnée de client hors de chez nous : le lien au client (`message-client.ts:728`, `ouvrir-messagerie.ts`) et l'itinéraire (`itineraire.ts:68`). Les autres écrivent à Cause (`contact-cause.ts`), commandent du matériel sans rien du client (`arrosage/postes.ts:609`), ou ne citent `sms:` qu'en commentaire |
| les appels à la Base Adresse Nationale | `git grep -n "chercherAdresses(\|adresseAuPoint(\|adresseDecoupee(" -- src` | 7 hors du module (dont un depuis l'écran, par la route) : la saisie, le chantier, les zones, le point GPS (deux), le registre, l'avance immédiate |
| les outils de l'assistant qui lisent | `grep -o 'from "\./\(lire\|rechercher\)[a-z-]*"' src/server/ai/tools/registre.ts` | 32 : 21 `lire…`, 11 `rechercher…` (j'avais compté 14 sur une partie du fichier) ; la page en nomme désormais chaque sorte |
| les e-mails que Brevo porte | `git grep -n "envoyerCourriel(" -- src \| grep -v "export async"` | 13 appels : l'artisan, son comptable, l'éditeur ; aucun client |
| les traitements du registre interne | `grep -n '^### 2\.' docs/RGPD.md` | 7 ; la page en avait 3, elle en a 5 (2.4 et 2.6 du registre sont aux articles 4 et 3) |
| ce que l'ancienne page taisait | le contrôle joué sur `git show HEAD:appli/confidentialite.html` | 17 sur 18 |
| ce que l'ancien registre taisait | le contrôle joué sur `git show HEAD:docs/RGPD.md` | 11 |
| les cases à compléter de la page | `grep -c "acompleter" appli/confidentialite.html` | 16 avant, 7 après |
| le vieux nom sur la page | `grep -c -w "Atlas\|ATLAS" appli/confidentialite.html` | 7 avant, 0 après |
| ceux qui lisent la page | `grep -rln "confidentialite.html" scripts src` | 4 : `test-confidentialite-suit-le-registre.ts`, `test-pages-legales-uniques.ts`, `test-porte-bienvenue.ts`, `src/app/bienvenue/page.tsx` ; et la conversion, par son argument |
| ceux qui lisent les lignes changées du registre | `git grep -ln "Envoi de SMS\|Envoi d'e-mails\|Les deux lignes sur les envois\|code SMS" -- scripts src` | 0 |
| les fichiers du lot | `git diff --cached --name-only 96293dc` (après `git add -A`) | 19 : les deux pages légales et leurs doubles, `versions.ts`, le registre interne, `docs/AGENT.md`, quatre scripts (le contrôle renommé, `test-pages-legales-uniques.ts`, `test-nom-cause.ts`, la conversion renommée), le commentaire du module d'adresses, `TODO.md`, `CHANGELOG.md`, `ARCHITECTURE.md`, ce document et celui du lot d'avant, avec leurs deux pages |
| les pages qui nomment l'éditeur | `git grep -ln "133 027 037" -- appli public` | 6 : les deux pages légales et leurs doubles, les mentions légales du site de vente, une planche (`soignee/siret-repris-du-registre.html`, où le numéro est un exemple) ; 3 tenues (une par texte) |
| les liens des pages servies | `grep -o 'href="[^"]*"' public/*.html \| grep -v '#' \| sort \| uniq -c` | 31 ancres, 11 liens vers 3 cibles : `./` (4), l'autre page légale (6), la CNIL (1) ; plus aucun vers `essais.html` (j'avais écrit 10) |
| ceux qui lisent les conditions générales | `grep -rln "conditions-utilisation.html" scripts src` | 6 : `test-essai-avec-carte.ts`, `capture-documents-legaux.mts`, `test-pages-legales-uniques.ts`, `test-porte-bienvenue.ts`, `test-nom-cause.ts`, `src/app/bienvenue/page.tsx` ; et la conversion, par son argument (j'avais écrit 5) |
| ceux qui importent la conversion | `git grep -n 'generer-version-legale"' -- scripts src` | 1 : `test-pages-legales-uniques.ts` |
| les documents figés de chaque page | `grep -n 'type: "confidentialite"\|type: "cgu"' src/server/documents-legaux/versions.ts` | 7 conditions, 3 confidentialité (canevas-1, canevas-2, 0.2) ; les deux pages tenues à leur dernière |
| les écrans qui mènent aux pages légales | `git grep -n "conditions-utilisation\|confidentialite.html" -- src/app src/components src/lib` | 2 liens, tous deux sur la porte (`bienvenue/page.tsx:100` et `:104`) ; aucun une fois connecté |
| les durées que le contrôle tient | `npx tsx scripts/test-confidentialite-suit-le-registre.ts` | 20 au §4, 17 lignes à l'article 6 (une ligne y en groupe cinq) |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| `appli/confidentialite.html`, l'article 5 et le reste | `grep -o -w "ATLAS\|Atlas" public/*.html \| sort \| uniq -c` : un seul, `conditions-utilisation.html`, corrigé après ta question | `grep -rln "confidentialite.html" scripts src` : 3, et le contrôle neuf | `test-pages-legales-uniques.ts` : aucun écart entre les deux pages ; `test-confidentialite-suit-le-registre.ts` : vert |
| la page, à la porte | `grep -ln 'essais.html' public/*.html` : `conditions-utilisation.html`, corrigée après ta question ; plus rien | `src/app/bienvenue/page.tsx:92`, le lien vers elle | `test-porte-bienvenue.ts` : 8 sur 8 |
| le lien de retour `./` | `grep -n 'essais.html' public/confidentialite.html` : plus rien | servi par l'appli, `/` sans session ramène à `/bienvenue` (`src/middleware.ts:137`) ; publié, `ls appli/index.html` : présent | pas vérifié dans l'appli servie, la redirection est lue dans le code ; regardé à 390 px, clair et sombre, par Playwright |
| le texte de la page | `test-aucun-tiret.ts` et `test-aucune-fleche.ts` lisent toutes les pages | `grep -rln "confidentialite.html" scripts src` : 3 | `test-aucun-tiret.ts`, `test-aucune-fleche.ts`, `test-nom-cause.ts` : verts |
| la page sur un téléphone | `grep -ln "white-space:nowrap" public/*.html` : cette page seule | `grep -c 'class="defile"' appli/confidentialite.html` : 5 tableaux | regardée par Playwright à 390 px, claire et sombre (`scrollWidth` de chaque `.defile`) : les cinq tableaux défilent sur 460 px pour 346, comme leur largeur minimale le veut (l'ancienne page en portait un à 509). **Trouvé en la regardant, après la revue** : ma première version portait le tableau de l'article 6 à 980 px, une phrase dans sa colonne d'état, qui ne revient pas à la ligne ; la phrase est passée dans la colonne des durées. Le retour du haut, seul sous l'en-tête, prenait le bleu du navigateur : il est monté dans l'en-tête, à sa couleur |
| `docs/RGPD.md` | `git grep -n -E "ne reçoit que la rue\|Uniquement la rue\|jamais le chantier"` : restent `ARCHITECTURE.md:1065` et `CHANGELOG.md:31105`, qui décrivent la saisie d'adresse, et pour elle c'est vrai | `git grep -ln "Envoi de SMS\|Envoi d'e-mails\|Les deux lignes sur les envois\|code SMS" -- scripts src` : 0 ; le contrat de sous-traitance renvoie à son §3 par une note « À compléter par l'annexe réelle » (`versions.ts:2358`) : son texte ne change pas | `test-confidentialite-suit-le-registre.ts` ; `test-documents-legaux.ts`, base montée : 12 sur 12 |
| le commentaire de `base-adresse-nationale.ts` | `git grep -n -E "ne reçoit que la rue\|jamais le chantier" -- src/server/adresses` : plus rien | `git grep -l "base-adresse-nationale" -- src` : 8 ; rien d'exécuté ne change | `test-recherche-adresse.ts` : 0 échec ; `npx tsc --noEmit` : 0 erreur |
| le contrôle neuf | `git grep -n "^function fichiers(" -- scripts` : 13 copies ailleurs, d'avant ce lot, hors de son périmètre ; la sienne est retirée | `scripts/run-all-tests.ts:13` le ramasse seul | lui-même : vert, et rouge sur chaque état dégradé (la mesure) ; `test-pas-de-doublon.ts`, `test-pas-de-pansement.ts`, `test-pas-de-code-mort.ts`, `test-couches.ts`, `test-types-perimes.ts` : verts ; `npx tsc --noEmit` : 0 erreur |
| la tête, le bandeau et le pied des conditions générales | `grep -n 'Version 0.1\|>ATLAS<\|éditeur n’existe' public/*.html` : plus rien | `grep -rln "conditions-utilisation.html" scripts src` : 5 | `test-pages-legales-uniques.ts` (le corps égal à la version 7, l'éditeur, les liens) ; `test-essai-avec-carte.ts` : 0 échec ; `test-porte-bienvenue.ts` : 8 sur 8 ; regardée à 390 px par Playwright |
| la conversion ne tourne plus que lancée seule, lit les deux pages, renommée | `git grep -n "process.argv\[1\] && path.resolve" -- scripts` : la même garde dans deux scripts ; `git grep -n generer-version-cgu -- scripts src` : plus rien (les documents de lot gardent l'ancien nom, chacun suivi du nouveau) | `git grep -n 'generer-version-legale"' -- scripts src` : 1 | `npx tsx scripts/generer-version-legale.ts conditions-utilisation` : 19 articles, 24 847 caractères, comme avant ; `confidentialite` : 12 articles sur 12 |
| la version 0.2 de la politique de confidentialité | `grep -n 'type: "confidentialite"' src/server/documents-legaux/versions.ts` : 3 | `documentsEnVigueur`, `documentsAAccepter` (qui l'écarte : non requise), `prevenirDesNouvellesVersions` (qui l'écarte aussi) ; `scripts/run-migrations.ts:74` la publie | `test-documents-legaux.ts`, base montée : 12 sur 12, « 1 document légal publié » ; `test-acceptation-documents.ts` : vert (elle dit sa date). La base de cet atelier garde le premier jet de la 0.2 (publiée avant l'ajout du catalogue, `ON CONFLICT DO NOTHING`) : elle n'a jamais quitté ce conteneur, la tienne recevra le texte final |
| le contrôle lit le téléphone et l'hébergeur ; il coupe les tableaux par `_tableau-markdown.mjs` | `git grep -ln "_tableau-markdown" -- scripts` : les deux autres lecteurs en usaient déjà | `scripts/run-all-tests.ts:13` | vert ; rouge sur une carte neuve, une carte disparue, Scaleway retiré, un en-tête ou une barre échappée lus pour des lignes ; `test-tableau-markdown.ts` : vert |
| `capture-documents-legaux.mts` | il compte les `<h2>` de la page, que le lot ne change pas | `grep -rln "capture-documents-legaux" scripts package.json` : lancé à la main seulement | pas vérifié : il efface les acceptations du compte de démonstration |
| `test-pages-legales-uniques.ts` étendu | `git grep -ln "EDITEUR\b" -- scripts` : aucun autre contrôle ne lisait l'éditeur des pages | `scripts/run-all-tests.ts:13` le ramasse | `npx tsx scripts/test-pages-legales-uniques.ts` : vert ; sur l'ancienne page des conditions : rouge, « dit que l'éditeur n'existe pas », « le lien essais.html ne mène nulle part », « dit Version 0.1 sur le texte de la version 7 » |
| `test-nom-cause.ts` lit `public/` | `git grep -n "^function fichiers(" -- scripts` : 12 copies restent, hors du lot | `scripts/run-all-tests.ts:13` | vert ; sur l'ancienne page : rouge, `public/conditions-utilisation.html:125` |
| le contrôle renommé, les durées | `git grep -n "test-destinataires-declares" -- ':!docs/*.html'` : plus rien | `scripts/run-all-tests.ts:13` | `npx tsx scripts/test-confidentialite-suit-le-registre.ts` : vert ; sur la page d'origine : rouge, « devis accepté : le registre dit 10 an », « compte fermé : ⏳ contre ❌ », cinq lignes manquantes, une sans source |
| `TODO.md`, `CHANGELOG.md`, `ARCHITECTURE.md` §784 | `grep -n "page publique « Atlas »" TODO.md` : plus aucune | `test-todo-sans-titre-menteur.ts` lit `TODO.md` | `test-todo-sans-titre-menteur.ts`, `test-toujours-un-retour.ts` : verts |

Et partout, sur l'état final : 18 gardes vertes (`test-confidentialite-suit-le-registre`, `test-pages-legales-uniques`, `test-porte-bienvenue`, `test-essai-avec-carte`, `test-aucun-tiret`, `test-aucune-fleche`, `test-nom-cause`, `test-pas-de-doublon`, `test-pas-de-pansement`, `test-pas-de-code-mort`, `test-couches`, `test-todo-sans-titre-menteur`, `test-recherche-adresse`, `test-toujours-un-retour`, `test-types-perimes`, `test-acceptation-documents`, `test-tableau-markdown`, `test-premier-du-mois`), `test-documents-legaux.ts` 12 sur 12 sur la base montée, `npx tsc --noEmit` sans erreur ; avant la seconde revue : 16 gardes ; avant ta question : 14 gardes vertes (`test-confidentialite-suit-le-registre`, `test-pages-legales-uniques`, `test-porte-bienvenue`, `test-aucun-tiret`, `test-aucune-fleche`, `test-nom-cause`, `test-pas-de-doublon`, `test-pas-de-pansement`, `test-pas-de-code-mort`, `test-couches`, `test-todo-sans-titre-menteur`, `test-recherche-adresse`, `test-toujours-un-retour`, `test-types-perimes`), `test-documents-legaux.ts` 12 sur 12, `npx tsc --noEmit` sans erreur. La batterie : pas jouée, elle attend ton oui.

## La revue indépendante

Jouée une fois (skill `revue-des-oublis`) sur la première version du lot, qui ne refaisait que l'article 5. Elle a rendu 23 trouvailles ; chacune a été relue dans le code avant d'être corrigée ou écartée.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| le même défaut sur les pages publiques (`git grep -n -E '133 ?027 ?037\|contact@cause\.fr'`) | 1. l'éditeur, l'hébergeur et le contact, que deux pages publiques nomment déjà | vrai, `sed -n 170,183p appli/conditions-utilisation.html` : repris aux articles 1 et 12, au tableau, au bandeau |
| les appels à la Base Adresse Nationale (`git grep -n -E "chercherAdresses\|adresseAuPoint\|adresseDecoupee" -- src`) | 2. elle reçoit aussi le chantier, ta propre adresse, un point GPS | vrai, `src/server/planning/appariement.ts:215`, `src/server/zones-deplacement.ts:44`, `src/app/api/carte/adresse/route.ts:23` : la ligne, le registre interne et le commentaire du module corrigés |
| les outils de l'assistant (`sed -n 22,35p src/server/ai/tools/registre.ts`) | 3. l'assistant envoie bien plus que `lire-clients` | vrai, 14 outils `lire…` dans `registre.ts`, `lire-factures.ts:97` : articles 3 et 5 |
| les fournisseurs de connexion (`git grep -n "next-auth/providers" -- src`) | 4. la connexion avec Google ou Apple, absente | vrai, `src/auth.ts:194` et `:205` : une ligne, et `PAR_REGLAGE` |
| les durées (`sed -n 309,311p docs/RGPD.md` ; `ls src/app/reglages/donnees/fermer`) | 5. « Devis accepté : 5 ans », « aucun chemin de fermeture » | vrai, `docs/RGPD.md:310` dit dix ans ; la fermeture existe, son effacement ne tourne que dans `purge-fichiers/route.ts:48`, que rien n'appelle : la table de l'article 6 refaite |
| l'effacement d'un client (`git grep -n "supprimerClientAction" -- src/app`) | 6. il existe | vrai, `SupprimerCeClient.tsx:83`, `effacerClient` (`donnees-client.ts:546`) : articles 8 et 9 |
| les traitements du registre interne (`grep -n '^### 2\.' docs/RGPD.md`) | 7. l'idée pour l'appli et l'avance immédiate manquent à l'article 2 | vrai, `docs/RGPD.md` §2.6 et §2.7 : 2.4 et 2.5 ajoutés |
| les liens du pied (`ls public/essais.html`) | 8. le pied mène à `essais.html`, que l'appli ne sert pas | vrai, introuvable : un retour `./` dans l'en-tête et au pied (`src/middleware.ts:137`) |
| les adresses écrites hors du serveur (`git grep -n "liensItineraire\|google.com/maps" -- src`) | 9. l'itinéraire envoie l'adresse du chantier à Google, Apple ou Waze | vrai, `src/lib/itineraire.ts:68` : une ligne |
| les notifications (`git grep -n "HOTES_RECONNUS" -- src`) | 10. les services de notification, absents | vrai, `src/lib/notifications-telephone.ts:67`, chiffrées par `web-push.ts:153` : une ligne, et `PAR_REGLAGE` |
| les réglages des fournisseurs (`sed -n 228,240p docs/RGPD.md`) | 11. « nous exigeons » le refus d'entraînement, non noté chez Anthropic | vrai, `docs/RGPD.md:243` dit « À vérifier et noter » : réglé chez OpenAI, à vérifier chez Anthropic |
| le vieux nom hors de `src/` (`grep -o -w "ATLAS\|Atlas" public/*.html`) | 12. la page des conditions générales a les mêmes défauts | vrai, `grep -n 'ATLAS\|essais.html' appli/conditions-utilisation.html` : lignes 125 et 477. D'abord écarté à tort comme texte accepté ; corrigé après ta question, car le texte accepté n'est que le corps (`scripts/generer-version-legale.ts:48`) |
| les nombres du document, rejoués (`git grep -n "envoyerCourriel(" -- src \| grep -v "export async" \| wc -l`) | 13. « 10 appels » à Brevo | vrai, `git grep -n "envoyerCourriel(" -- src` rend 13 appels hors sa définition : corrigé |
| les fichiers du lot (`git diff --name-only HEAD \| wc -l` ; `ls docs/lot-confidentialite-destinataires.*`) | 14. le nombre de fichiers, la page du document | vrai : recomptés par `git diff --name-only HEAD`, page faite par `node scripts/md-en-page.mjs` |
| la commande des services posés par réglage (`grep -o -E '(optionnel)\("[A-Z0-9_]+"' src/server/env.ts`) | 15. elle ne cherchait que ce qu'elle savait | vrai, `grep -o -E '(optionnel\|requis)\("[A-Z0-9_]+"' src/server/env.ts` rend 41 variables : la liste les lit toutes |
| la mémoire du dépôt (`sed -n 1295p TODO.md`) | 16. `TODO.md:1295` disait encore « Atlas » | vrai, `TODO.md:1295` lue : corrigée |
| les transferts (`grep -n "Stripe Payments Europe" appli/conditions-utilisation.html`) | 17. Stripe déjà nommé par les conditions ; Sentry absent des transferts | vrai, `conditions-utilisation.html:410` : Stripe Payments Europe repris, Sentry ajouté aux transferts à vérifier |
| le préavis (`sed -n 385,388p appli/confidentialite.html`) | 18. pas de préavis de trente jours | écarté pour la 0.2, lue dans l'article 12 : elle ne change aucun traitement, elle dit ceux qui avaient lieu. Mais `preavis-documents.ts:35` ne lit que les documents à accepter : la promesse n'est tenue par rien, laissée à toi et au juriste (`TODO.md`) |
| la politique de sécurité (`sed -n 36p next.config.ts`) | 19. « le navigateur ne joint aucun autre hôte » : Sentry y est | vrai, `next.config.ts:36` : le contrôle et `ARCHITECTURE.md` §784 corrigés |
| les canaux vers le client (`grep -n whatsapp src/lib/message-client.ts`) | 20. WhatsApp manque à l'article 4 | vrai, `src/lib/message-client.ts:728` : ajouté |
| le SIRET de l'artisan (`git grep -n "reconfirmerLeSiret(ctx)" -- src`) | 21. ton SIRET part aussi au registre à l'envoi d'un devis ou d'une facture | vrai, `devis.ts:873`, `factures.ts:2064` : ajouté |
| les doublons (`git grep -n "^function fichiers(" -- scripts`) | 22. le parcours des dossiers recopié une fois de plus | vrai, le contrôle (alors `scripts/test-destinataires-declares.ts:63`) : retiré, Node le fait (`readdirSync`, `recursive`) |
| les titres de l'article 2 (`grep -n "<h3>2\." appli/confidentialite.html`) | 23. « 2.2, » au lieu de « 2.2 : » | vrai, `appli/confidentialite.html:192` lue : corrigé |
| ce qu'elle n'a pas pu vérifier | les suites elles-mêmes ; le code par SMS de l'article 4 ; ce que voit le comptable ; la page en sombre ; ce qui est hors du dépôt | les suites : jouées (ci-dessus). Le code par SMS : `git grep -i -E "code.{0,20}sms" -- src` ne rend rien et ta décision du 26 décembre 2026 l'écarte (`docs/QUESTIONS.md` §38) : la phrase est retirée. Le comptable : `lignes-a-verifier.ts:142` lui montre le nom du client : une ligne ajoutée. La page en sombre : regardée. Hors du dépôt (la région de Sentry, où sont Stripe, Google et Apple) : pas vérifiable ici, marqué à vérifier sur la page |

### La seconde revue

Jouée sur la seconde partie, le lot entier comparé à `96293dc`. Elle a rendu 15 trouvailles ; chacune relue dans le code avant d'être corrigée ou écartée.

| Ce qu'elle a cherché | Ce qu'elle a trouvé | Ce que la session en a fait, et ce qu'elle a lu pour le dire |
|---|---|---|
| la règle « la page égale sa version figée », appliquée au type `confidentialite` (`sed -n 2405,2452p src/server/documents-legaux/versions.ts`) | 1. canevas-2 en vigueur, qui dit « Atlas », sans hébergeur ni contact ; la page jamais comparée à lui ; aucun écran connecté ne mène aux pages | vrai, `documentsEnVigueur` (`src/server/repositories/documents-legaux.ts:46`) prend la plus récente : la page figée en 0.2, tenue par `test-pages-legales-uniques.ts`. L'accès une fois connecté (`git grep -n "confidentialite.html" -- src/app` : la porte seule) : une planche, à toi (`TODO.md`) |
| le §5 du registre (`sed -n 357,361p docs/RGPD.md`) | 2. l'effacement d'un client dit « à construire » | vrai, `effacerClient` (`src/server/repositories/donnees-client.ts:546`) : §5 et §9 corrigés ; l'export d'un client donné reste à construire |
| les cartes hors de `src/lib` (`git grep -n "google.com/maps" -- src`) | 3. le plan de la fiche d'un client part chez Google Maps | vrai, `src/app/clients/[id]/page.tsx:210` : une ligne à l'article 5 et au §3, et `PAR_LE_TELEPHONE` |
| les outils de l'assistant (`sed -n 15,35p src/server/ai/tools/registre.ts`) | 4. le relevé, les bilans, les papiers des véhicules partent au modèle sans être dits | vrai, 32 outils de lecture dans `registre.ts` : chaque sorte nommée aux articles 3 et 5 et au §3 (dont le catalogue et les prix, que la revue ne citait pas) |
| `PAR_REGLAGE` face à `env.ts` (`sed -n 625,627p src/server/env.ts`) | 5. le contrôle coupe les tableaux à sa façon, et reconnaît l'en-tête à « Donnée » | vrai, `scripts/_tableau-markdown.mjs` : `casesDuTableau`, `debutDeTableau`, `estUneRangee` employés ; un essai avec une barre échappée et un paragraphe |
| l'hébergeur (`grep -n Scaleway appli/confidentialite.html docs/RGPD.md`) | 6. Scaleway absent de `PAR_REGLAGE` : le retirer de la page laissait le contrôle vert | vrai : `DATABASE_URL` et `STORAGE_S3_ENDPOINT` ajoutés, et l'essai qui retire Scaleway rougit |
| les nombres rejoués (`grep -o -E '(optionnel\|requis)' src/server/env.ts`) | 7. « 41 et 1 » : la commande rend 42, et les lectures directes manquent | vrai, `git grep -ohE 'process\.env\.[A-Z0-9_]+' -- src/server` : 77 en tout, la ligne réécrite |
| la mémoire du dépôt (`sed -n 1304p TODO.md`) | 8. la ligne du bandeau qui dit « Atlas » | vrai, `grep -n -i -w 'atlas\|constituer' public/*.html` : rien ; la ligne retirée |
| la page du document (`grep -c 'test-destinataires-declares' docs/lot-confidentialite-destinataires.html`) | 9. la page de lecture pas refaite | vrai : refaite par `node scripts/md-en-page.mjs` après ce tableau |
| le registre face à la page (`sed -n 204p docs/RGPD.md`) | 10. « SMS ou e-mail » sans WhatsApp | vrai, `src/lib/message-client.ts:720` : §2.4 et §4 corrigés |
| la phrase retirée ailleurs (`git grep -n -i 'code SMS' -- docs`) | 11. `docs/AGENT.md:234` garde le code SMS | vrai, ta décision (`docs/QUESTIONS.md` §38) : la phrase dit qu'il n'a pas été retenu. Et je citais à tort `schema.ts:356` pour ta décision : corrigé partout |
| la date des conditions (`grep -n 'enVigueurLe' src/server/documents-legaux/versions.ts`) | 12. la date recopiée à la main, sans contrôle | vrai : `ecartsALaVersion` exige « Version N, en vigueur le » suivi de `jourDeLettre(enVigueurLe)` ; une date changée rougit |
| les nombres rejoués (`grep -rln "conditions-utilisation.html" scripts src`) | 13. 11 liens et 7 lecteurs, pas 10 et 5 | vrai, `grep -o 'href="[^"]*"' public/*.html \| grep -v '#'` : 11 liens ; `grep -rln "conditions-utilisation.html" scripts src` : 6 lecteurs écrits en clair, plus la conversion par son argument |
| la mémoire du dépôt (`grep -n 'dix-huit\|douze autres\|sur quinze' CHANGELOG.md TODO.md ARCHITECTURE.md`) | 14. trois nombres pour un même fait | vrai : « un sur dix-huit » partout (`TODO.md:16`, `ARCHITECTURE.md` §784), celui que le contrôle mesurait ce jour-là |
| le code mort (`git grep -n 'ecartsALEditeur\|liensMorts\|ecartsALaVersion' -- scripts`) | 15. trois `export` que rien n'importe | vrai, la commande ne rendait que `scripts/test-pages-legales-uniques.ts` : retirés |
| ce qu'elle n'a pas pu vérifier | les nombres que rend le contrôle ; le regard à 390 px ; la région de Scaleway ; ce que `lireBilans` et `lirePapiersVehicules` envoient | les nombres : rejoués ici (`npx tsx scripts/test-confidentialite-suit-le-registre.ts`, ci-dessus). Le regard : la page des conditions regardée à 390 px, claire et sombre, `.defile` à 346 et 352 pour 346. La région : pas vérifiable ici. `lireBilans` : sa description dit la période des dossiers déposés (`src/server/ai/tools/lire-bilans.ts`), le contenu des bilans n'est pas relu |

## La mesure

- trouvé par la revue : 38 (23 à la première, 15 à la seconde)
- trouvé par le patron après livraison : 6 (sur ta question, sans défaut désigné : les six points de « Puis ta question »)

| Contrôle | Résultat |
|---|---|
| savoir échouer | l'ancienne page : 17 manques nommés ; l'ancien registre : 11 ; un hôte neuf, un hôte disparu, un nom retiré, une variable disparue : chacun rouge, avec son nom |
| le contrôle sur l'état corrigé | `test-confidentialite-suit-le-registre.ts` : 15 hôtes, 7 services posés par réglage et 3 cartes, 22 destinataires nommés aux deux endroits, 5 liens qui n'emportent rien ; 20 durées, chacune à l'article 6 |
| la page et sa version figée | `test-pages-legales-uniques.ts` sur la page poussée en e7294aa : rouge, « le corps n'est pas la version 0.2 de versions.ts, ligne 77 », « dit Version 0.2, brouillon du 28 décembre 2026 pour Version 0.2, en vigueur le 28 décembre 2026 » ; une date changée dans la tête des conditions : rouge |
| les copies tenues, sur les anciennes pages | `test-pages-legales-uniques.ts` : trois défauts nommés sur l'ancienne page des conditions ; `test-nom-cause.ts` : sa ligne 125 ; les durées : huit écarts nommés sur la page d'origine. Chaque fois, la page remise en place et `cmp` d'accord |

## Ce qui reste ouvert

| Point | Qui le tranche |
|---|---|
| ~~la page des conditions générales (« ATLAS », l'éditeur, le lien du pied) : une version nouvelle, acceptée de nouveau~~ : corrigée le 28 décembre 2026 sans version nouvelle, ici (point 1) et dans `docs/lot-conditions-version-7.md`, réunis à la fusion | fait |
| la localisation de Google, Apple et Sentry ; le refus d'entraînement chez Anthropic ; le chiffrement au repos chez Scaleway | toi, puis un juriste ; pas vérifiable ici |
| le planificateur des purges et de l'effacement des comptes fermés (`/api/cron/purge-fichiers`) | déjà dans `TODO.md` ; la page le dit « pas encore » |
| la page entière, toujours un brouillon « non publiable en l'état » | un juriste (`TODO.md`) |
| le contrat de sous-traitance accepté laisse son annexe « à compléter » (`versions.ts:2358`) ; la liste existe maintenant (article 5, `docs/RGPD.md` §3), l'y écrire est une version nouvelle du contrat | un juriste (`TODO.md:1295`) |
| l'article 12 promet trente jours de préavis ; rien ne l'envoie pour ce document | toi et le juriste (`TODO.md`) |
| ~~une fois connecté, aucun écran ne mène aux deux pages légales~~ fait le 28 décembre 2026, sans planche à sa demande : deux liens sous « Se déconnecter » (`docs/lot-pages-legales-dans-reglages.md`) | fait |
| la batterie, puis `main` | ton oui |
