# La politique de confidentialité dit vrai

Le 28 décembre 2026, branche `claude/friendly-wright-xn3y45`, après le lot de la fiche du registre sous le SIRET (`docs/lot-registre-sous-le-siret.md`). Pas sur `main` : niveau 3 avec les deux lots d'avant, la batterie attend ton oui.

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| le registre des entreprises et VIES nommés | fait | `appli/confidentialite.html`, article 5 |
| les autres destinataires | fait : l'ancienne page en nommait 1 sur 18 | `scripts/test-destinataires-declares.ts`, joué sur l'ancienne page : 17 manques |
| ce que chacun reçoit, lu dans le code | fait | une ligne par service, son fichier dans `docs/RGPD.md` §3 |
| « un prestataire envoie le SMS ou l'e-mail au client » | faux, corrigé : le lien part de ton téléphone (SMS, e-mail ou WhatsApp) | `lienTransmission`, `src/lib/message-client.ts:699` |
| l'éditeur, l'hébergeur, le contact | ceux des conditions générales déjà publiées | `appli/conditions-utilisation.html:170`, `versions.ts:1977`, `src/lib/contact-cause.ts:11` |
| les fournisseurs d'IA | Anthropic et OpenAI ; Gemini, Deepgram et Google ne transmettent rien | `src/server/ai/providers/llm/gemini.ts:4` ; leurs clés ne servent qu'à l'affichage (`src/app/reglages/ia/page.tsx:59`) |
| ce que l'assistant envoie au modèle | ajouté : les clients et leurs coordonnées, leurs devis et factures, le planning, l'équipe | `src/server/ai/tools/registre.ts`, `lire-clients.ts:19`, `lire-factures.ts` |
| les durées de conservation | celles du registre interne : le devis accepté passe de cinq à dix ans ; la fermeture du compte existe, son effacement attend un planificateur | `docs/RGPD.md` §4 ; `src/app/api/cron/purge-fichiers/route.ts:48`, qu'aucun planificateur du dépôt n'appelle |
| l'effacement d'un client | il existe : « Supprimer ce client » | `SupprimerCeClient.tsx:83`, `effacerClient` (`donnees-client.ts:546`) |
| l'idée pour l'appli, l'avance immédiate | leur traitement ajouté (2.4, 2.5) | `docs/RGPD.md` §2.6 et §2.7 |
| « validation d'un code SMS » | retirée : il n'y en a pas | `src/server/db/schema.ts:356` (« Aucun SMS ») |
| un retour vers l'appli | fait : dans l'en-tête et au pied, `./` mène à l'appli (ou à `/bienvenue` sans session) ; le pied menait à `essais.html`, qui n'est pas servi | `src/middleware.ts:137` |
| la page datée par version | 0.2, du 28 décembre 2026 ; la 0.1 reste dans git | l'article 12 |
| le nom Cause | 7 « Atlas » devenus Cause | `grep -c -w "Atlas\|ATLAS" appli/confidentialite.html` : 7 avant, 0 après |
| le registre interne (`docs/RGPD.md` §3) | remis au code : il en taisait 11 | le contrôle joué sur l'ancien fichier |
| que ça ne se reproduise pas | `scripts/test-destinataires-declares.ts` | rouge sur les deux anciens fichiers, et sur chaque manque fabriqué |

## Ce qui a été fait

- **L'article 5 refait** : 25 lignes, une par usage, avec ce qui part et qui le reçoit. Les services publics sont dits services de l'État, pas sous-traitants, interrogés depuis le serveur.
- **Le reste de la page remis au code** : éditeur et contact (article 1, article 12), deux traitements de plus (article 2), ce qui sort vers l'IA (article 3), WhatsApp et la preuve sans code SMS (article 4), la table des durées (article 6), le réglage d'entraînement chez Anthropic dit à vérifier (article 7), le chiffrement au repos à vérifier chez Scaleway (article 8), l'effacement d'un client (article 9), le bandeau sans l'éditeur ni l'hébergeur à venir, un retour.
- **Le registre interne** (`docs/RGPD.md`) : son §3 remis au code (envois au client, Brevo, Stripe, Google Agenda, iCloud, Enable Banking, Géoplateforme, Urssaf, Pennylane, l'itinéraire, les notifications, la connexion, le comptable, Scaleway, la limitation dans la base, les coquilles d'IA) ; son §2.4 sans code SMS ; son §4 pour la fermeture du compte.
- **Le contrôle** : chaque adresse `https://` écrite dans `src/server` et `src/app/api` (hors commentaires) a son nom (`DESTINATAIRES`), et chaque service posé par réglage le sien (`PAR_REGLAGE`) ; chaque nom doit se lire aux deux endroits.
- **Un commentaire faux** : `src/server/adresses/base-adresse-nationale.ts:26` disait « jamais le chantier » ; le module envoie aussi l'adresse d'un chantier.

## Ce que la correction a supprimé

- la ligne « Envoi des SMS et des e-mails, [à choisir] » de la page, et ses deux sœurs du registre : aucun prestataire de Cause n'envoie au client ;
- le paragraphe du registre « Chaque canal ajoute un sous-traitant à autoriser » ;
- « ne reçoit que la rue tapée » (page, registre, commentaire du module) : la Base Adresse Nationale reçoit aussi l'adresse d'un chantier, la tienne, un point GPS, l'adresse lue au registre, celle d'un client de l'avance immédiate ;
- Deepgram, Google et Gemini présentés comme possibles ;
- neuf « [À COMPLÉTER] » ou « [à choisir] » sur seize, dont l'éditeur, l'hébergeur, le contact et les trois fournisseurs d'IA ;
- deux puces du bandeau (l'éditeur qui n'existe pas, l'hébergement pas choisi) ;
- « Devis accepté : 5 ans », « aucun chemin de fermeture n'existe », « l'effacement d'un client n'existe pas », « validation d'un code SMS » ;
- le lien « Retour aux maquettes » vers une page que l'appli ne sert pas ;
- dans le contrôle, sa propre fonction de parcours des dossiers : `readdirSync(…, { recursive: true })` de Node la remplace (la revue y voyait une douzième copie).

## Ce qui a été fait autrement, et pourquoi

- **Pas de préavis de trente jours pour la version 0.2** (l'article 12 en promet un pour une modification substantielle) : elle ne change aucun traitement, elle dit ceux qui avaient déjà lieu. Retarder une information due serait la faute.
- **La page sœur des conditions générales n'est pas touchée** : elle dit encore « ATLAS » en tête, que l'éditeur n'existe pas, et renvoie à `essais.html`. C'est le texte qu'on accepte à la porte : il ne change que par une version nouvelle, acceptée de nouveau par chacun (`TODO.md`). À toi. **Corrigé le 28 décembre 2026 (`docs/lot-conditions-version-7.md`) : je me trompais encore, ces trois lignes sont dans l'en-tête, le bandeau et le pied, que `texteDeLaPage` retire du texte accepté ; elles se corrigent sans version nouvelle.**
- **Les durées de conservation** sont reprises du registre interne (`docs/RGPD.md` §4), qui cite son code. Deux sont relues ici dans le code : la fermeture du compte et l'absence de planificateur des purges. Les autres : pas revérifiées.
- **La région de Scaleway** : écrite « dans l'Union européenne ». Paris ou Amsterdam selon `SCW_REGION` (`docs/lot-deploiement-scaleway.md:86`), les deux dans l'Union. Ce qui est posé chez Scaleway ne se lit pas d'ici.
- **Les transferts de Google, Apple et Sentry** : marqués à vérifier, car leur localisation ne se lit pas dans le code. Pour Stripe, l'entité est celle des conditions générales.
- **Le canevas `confidentialite` de `versions.ts` n'est pas touché** : il ne parle que des données de l'abonné et n'a pas de liste de destinataires.
- **`ARCHITECTURE.md:1064`** (« Uniquement la rue en cours de frappe ») reste : ce paragraphe décrit la saisie d'adresse, et pour elle c'est vrai.
- **Je m'étais trompé** : j'avais écrit que la page « s'accepte à l'entrée ». La porte fait accepter les conditions et renvoie à elle (`src/app/bienvenue/page.tsx:92`). Corrigé dans `docs/lot-registre-sous-le-siret.md` et `TODO.md`.

## La demande

> Corrige la page de
> Confidentialité

Après ma ligne : « la page de confidentialité ne cite ni le registre des entreprises ni VIES. La changer, c'est en publier une nouvelle version. »

## Les inventaires

| Liste | Commande | Nombre |
|---|---|---|
| les hôtes que le serveur appelle | `git grep -nE "[\"'\`]https://[a-z0-9.-]+" -- 'src/server/*' 'src/app/api/*'`, hors commentaires (le contrôle) | 15 hôtes, 13 services ; aucun dans `src/app/api` |
| les variables que le serveur lit | `grep -o -E '(optionnel\|requis)\("[A-Z0-9_]+"' src/server/env.ts \| sed -E 's/.*\("//; s/"//' \| sort -u`, et `process.env.SENTRY_DSN` (`src/server/logger.ts:117`) | 41 et 1 ; 12 branchent un service, chacun a sa ligne ; les clés de Gemini, Deepgram et Google ne branchent rien |
| les destinataires que le contrôle tient | `npx tsx scripts/test-destinataires-declares.ts` | 18 (13 par adresse, 5 par réglage) |
| ce que le téléphone ouvre lui-même | `git grep -n "sms:\|mailto:\|whatsapp://\|maps.apple.com\|google.com/maps\|waze.com" -- src/lib` | 11 fichiers ; deux usages portent une donnée de client hors de chez nous : le lien au client (`message-client.ts:728`, `ouvrir-messagerie.ts`) et l'itinéraire (`itineraire.ts:68`). Les autres écrivent à Cause (`contact-cause.ts`), commandent du matériel sans rien du client (`arrosage/postes.ts:609`), ou ne citent `sms:` qu'en commentaire |
| les appels à la Base Adresse Nationale | `git grep -n "chercherAdresses(\|adresseAuPoint(\|adresseDecoupee(" -- src` | 7 hors du module (dont un depuis l'écran, par la route) : la saisie, le chantier, les zones, le point GPS (deux), le registre, l'avance immédiate |
| les outils de l'assistant qui lisent | `sed -n 15,40p src/server/ai/tools/registre.ts` | 14 `lire…` |
| les e-mails que Brevo porte | `git grep -n "envoyerCourriel(" -- src \| grep -v "export async"` | 13 appels : l'artisan, son comptable, l'éditeur ; aucun client |
| les traitements du registre interne | `grep -n '^### 2\.' docs/RGPD.md` | 7 ; la page en avait 3, elle en a 5 (2.4 et 2.6 du registre sont aux articles 4 et 3) |
| ce que l'ancienne page taisait | le contrôle joué sur `git show HEAD:appli/confidentialite.html` | 17 sur 18 |
| ce que l'ancien registre taisait | le contrôle joué sur `git show HEAD:docs/RGPD.md` | 11 |
| les cases à compléter de la page | `grep -c "acompleter" appli/confidentialite.html` | 16 avant, 7 après |
| le vieux nom sur la page | `grep -c -w "Atlas\|ATLAS" appli/confidentialite.html` | 7 avant, 0 après |
| ceux qui lisent la page | `grep -rln "confidentialite.html" scripts src` | 3 : `test-pages-legales-uniques.ts`, `test-porte-bienvenue.ts`, `src/app/bienvenue/page.tsx` ; et le contrôle neuf |
| ceux qui lisent les lignes changées du registre | `git grep -ln "Envoi de SMS\|Envoi d'e-mails\|Les deux lignes sur les envois\|code SMS" -- scripts src` | 0 |
| les fichiers du lot | `git diff --name-only HEAD` (après `git add -N .`) | 12 : la page et son double, le registre interne, le contrôle neuf, le commentaire du module d'adresses, `TODO.md`, `CHANGELOG.md`, `ARCHITECTURE.md`, ce document et celui du lot d'avant, avec leurs deux pages |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| `appli/confidentialite.html`, l'article 5 et le reste | `grep -o -w "ATLAS\|Atlas" public/*.html \| sort \| uniq -c` : un seul, `conditions-utilisation.html`, texte accepté, laissé (`TODO.md`) | `grep -rln "confidentialite.html" scripts src` : 3, et le contrôle neuf | `test-pages-legales-uniques.ts` : aucun écart entre les deux pages ; `test-destinataires-declares.ts` : vert |
| la page, à la porte | `grep -ln 'essais.html' public/*.html` : `conditions-utilisation.html` seule, laissée pour la même raison | `src/app/bienvenue/page.tsx:92`, le lien vers elle | `test-porte-bienvenue.ts` : 8 sur 8 |
| le lien de retour `./` | `grep -n 'essais.html' public/confidentialite.html` : plus rien | servi par l'appli, `/` sans session ramène à `/bienvenue` (`src/middleware.ts:137`) ; publié, `ls appli/index.html` : présent | pas vérifié dans l'appli servie, la redirection est lue dans le code ; regardé à 390 px, clair et sombre, par Playwright |
| le texte de la page | `test-aucun-tiret.ts` et `test-aucune-fleche.ts` lisent toutes les pages | `grep -rln "confidentialite.html" scripts src` : 3 | `test-aucun-tiret.ts`, `test-aucune-fleche.ts`, `test-nom-cause.ts` : verts |
| la page sur un téléphone | `grep -ln "white-space:nowrap" public/*.html` : cette page seule | `grep -c 'class="defile"' appli/confidentialite.html` : 5 tableaux | regardée par Playwright à 390 px, claire et sombre (`scrollWidth` de chaque `.defile`) : les cinq tableaux défilent sur 460 px pour 346, comme leur largeur minimale le veut (l'ancienne page en portait un à 509). **Trouvé en la regardant, après la revue** : ma première version portait le tableau de l'article 6 à 980 px, une phrase dans sa colonne d'état, qui ne revient pas à la ligne ; la phrase est passée dans la colonne des durées. Le retour du haut, seul sous l'en-tête, prenait le bleu du navigateur : il est monté dans l'en-tête, à sa couleur |
| `docs/RGPD.md` | `git grep -n -E "ne reçoit que la rue\|Uniquement la rue\|jamais le chantier"` : restent `ARCHITECTURE.md:1065` et `CHANGELOG.md:31105`, qui décrivent la saisie d'adresse, et pour elle c'est vrai | `git grep -ln "Envoi de SMS\|Envoi d'e-mails\|Les deux lignes sur les envois\|code SMS" -- scripts src` : 0 ; le contrat de sous-traitance renvoie à son §3 par une note « À compléter par l'annexe réelle » (`versions.ts:2358`) : son texte ne change pas | `test-destinataires-declares.ts` ; `test-documents-legaux.ts`, base montée : 12 sur 12 |
| le commentaire de `base-adresse-nationale.ts` | `git grep -n -E "ne reçoit que la rue\|jamais le chantier" -- src/server/adresses` : plus rien | `git grep -l "base-adresse-nationale" -- src` : 8 ; rien d'exécuté ne change | `test-recherche-adresse.ts` : 0 échec ; `npx tsc --noEmit` : 0 erreur |
| le contrôle neuf | `git grep -n "^function fichiers(" -- scripts` : 13 copies ailleurs, d'avant ce lot, hors de son périmètre ; la sienne est retirée | `scripts/run-all-tests.ts:13` le ramasse seul | lui-même : vert, et rouge sur chaque état dégradé (la mesure) ; `test-pas-de-doublon.ts`, `test-pas-de-pansement.ts`, `test-pas-de-code-mort.ts`, `test-couches.ts`, `test-types-perimes.ts` : verts ; `npx tsc --noEmit` : 0 erreur |
| `TODO.md`, `CHANGELOG.md`, `ARCHITECTURE.md` §784 | `grep -n "page publique « Atlas »" TODO.md` : plus aucune | `test-todo-sans-titre-menteur.ts` lit `TODO.md` | `test-todo-sans-titre-menteur.ts`, `test-toujours-un-retour.ts` : verts |

Et partout, sur l'état final : 14 gardes vertes (`test-destinataires-declares`, `test-pages-legales-uniques`, `test-porte-bienvenue`, `test-aucun-tiret`, `test-aucune-fleche`, `test-nom-cause`, `test-pas-de-doublon`, `test-pas-de-pansement`, `test-pas-de-code-mort`, `test-couches`, `test-todo-sans-titre-menteur`, `test-recherche-adresse`, `test-toujours-un-retour`, `test-types-perimes`), `test-documents-legaux.ts` 12 sur 12, `npx tsc --noEmit` sans erreur. La batterie : pas jouée, elle attend ton oui.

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
| le vieux nom hors de `src/` (`grep -o -w "ATLAS\|Atlas" public/*.html`) | 12. la page des conditions générales a les mêmes défauts | vrai, `grep -n 'ATLAS\|essais.html' appli/conditions-utilisation.html` : lignes 125 et 477 ; écarté, c'est un texte accepté (`CLAUDE.md` §3), noté dans `TODO.md` |
| les nombres du document, rejoués (`git grep -n "envoyerCourriel(" -- src \| grep -v "export async" \| wc -l`) | 13. « 10 appels » à Brevo | vrai, `git grep -n "envoyerCourriel(" -- src` rend 13 appels hors sa définition : corrigé |
| les fichiers du lot (`git diff --name-only HEAD \| wc -l` ; `ls docs/lot-confidentialite-destinataires.*`) | 14. le nombre de fichiers, la page du document | vrai : recomptés par `git diff --name-only HEAD`, page faite par `node scripts/md-en-page.mjs` |
| la commande des services posés par réglage (`grep -o -E '(optionnel)\("[A-Z0-9_]+"' src/server/env.ts`) | 15. elle ne cherchait que ce qu'elle savait | vrai, `grep -o -E '(optionnel\|requis)\("[A-Z0-9_]+"' src/server/env.ts` rend 41 variables : la liste les lit toutes |
| la mémoire du dépôt (`sed -n 1295p TODO.md`) | 16. `TODO.md:1295` disait encore « Atlas » | vrai, `TODO.md:1295` lue : corrigée |
| les transferts (`grep -n "Stripe Payments Europe" appli/conditions-utilisation.html`) | 17. Stripe déjà nommé par les conditions ; Sentry absent des transferts | vrai, `conditions-utilisation.html:410` : Stripe Payments Europe repris, Sentry ajouté aux transferts à vérifier |
| le préavis (`sed -n 385,388p appli/confidentialite.html`) | 18. pas de préavis de trente jours | écarté, lu dans l'article 12 et dans `preavis-documents.ts`, qui ne couvre que `versions.ts` : la version 0.2 ne change aucun traitement, elle dit ceux qui avaient lieu |
| la politique de sécurité (`sed -n 36p next.config.ts`) | 19. « le navigateur ne joint aucun autre hôte » : Sentry y est | vrai, `next.config.ts:36` : le contrôle et `ARCHITECTURE.md` §784 corrigés |
| les canaux vers le client (`grep -n whatsapp src/lib/message-client.ts`) | 20. WhatsApp manque à l'article 4 | vrai, `src/lib/message-client.ts:728` : ajouté |
| le SIRET de l'artisan (`git grep -n "reconfirmerLeSiret(ctx)" -- src`) | 21. ton SIRET part aussi au registre à l'envoi d'un devis ou d'une facture | vrai, `devis.ts:873`, `factures.ts:2064` : ajouté |
| les doublons (`git grep -n "^function fichiers(" -- scripts`) | 22. le parcours des dossiers recopié une fois de plus | vrai, `scripts/test-destinataires-declares.ts:63` : retiré, Node le fait (`readdirSync`, `recursive`) |
| les titres de l'article 2 (`grep -n "<h3>2\." appli/confidentialite.html`) | 23. « 2.2, » au lieu de « 2.2 : » | vrai, `appli/confidentialite.html:192` lue : corrigé |
| ce qu'elle n'a pas pu vérifier | les suites elles-mêmes ; le code par SMS de l'article 4 ; ce que voit le comptable ; la page en sombre ; ce qui est hors du dépôt | les suites : jouées (ci-dessus). Le code par SMS : `git grep -i -E "code.{0,20}sms" -- src` ne rend rien et `schema.ts:356` dit « Aucun SMS » : la phrase est retirée. Le comptable : `lignes-a-verifier.ts:142` lui montre le nom du client : une ligne ajoutée. La page en sombre : regardée. Hors du dépôt (la région de Sentry, où sont Stripe, Google et Apple) : pas vérifiable ici, marqué à vérifier sur la page |

## La mesure

- trouvé par la revue : 23
- trouvé par le patron après livraison : 0

| Contrôle | Résultat |
|---|---|
| savoir échouer | l'ancienne page : 17 manques nommés ; l'ancien registre : 11 ; un hôte neuf, un hôte disparu, un nom retiré, une variable disparue : chacun rouge, avec son nom |
| le contrôle sur l'état corrigé | `test-destinataires-declares.ts` : 15 hôtes et 5 services posés par réglage, 18 destinataires, nommés aux deux endroits |

## Ce qui reste ouvert

| Point | Qui le tranche |
|---|---|
| ~~la page des conditions générales (« ATLAS », l'éditeur, le lien du pied) : une version nouvelle, acceptée de nouveau~~ : corrigée le 28 décembre 2026 sans version nouvelle (`docs/lot-conditions-version-7.md`) | fait |
| la localisation de Google, Apple et Sentry ; le refus d'entraînement chez Anthropic ; le chiffrement au repos chez Scaleway | toi, puis un juriste ; pas vérifiable ici |
| le planificateur des purges et de l'effacement des comptes fermés (`/api/cron/purge-fichiers`) | déjà dans `TODO.md` ; la page le dit « pas encore » |
| la page entière, toujours un brouillon « non publiable en l'état » | un juriste (`TODO.md`) |
| le contrat de sous-traitance accepté laisse son annexe « à compléter » (`versions.ts:2358`) ; la liste existe maintenant (article 5, `docs/RGPD.md` §3), l'y écrire est une version nouvelle du contrat | un juriste (`TODO.md:1295`) |
| la batterie, puis `main` | ton oui |
