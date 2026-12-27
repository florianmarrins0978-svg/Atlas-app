# Planche : une entreprise à l'étranger, sur la fiche du client

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| Une entreprise établie hors de France relève de l'e-reporting, pas de la facture électronique | **vrai** | BOI-TVA-DECLA-20-30-50-10, version en vigueur du 30/09/2026, § 50 : parmi les données de transaction que l'assujetti établi en France transmet, « les prestations de services, qui sont situées en France en application de l'article 259 du CGI […] et de l'article 259 A du CGI […], réalisées au profit d'un preneur assujetti non établi en France (CGI, art. 290, I-1°-d) » ; l'article 259 A couvre les travaux sur un immeuble |
| Sa date pour une petite entreprise | **1er septembre 2027** | BOI-TVA-DECLA-20-30-50, § 10 : « 1er septembre 2027 pour les petites et moyennes entreprises et les micro-entreprises » |
| La fiche accepte déjà un n° TVA étranger | **vrai** | `src/lib/autoliquidation.ts:89` (`numeroTvaLu` : deux lettres d'un pays, puis 2 à 13 signes) |
| Sur la fiche, rien ne dit qu'une entreprise est à l'étranger | **vrai** | `src/app/clients/[id]/coordonnees/SesCoordonnees.tsx` : la case SIRET suit la seule civilité (`casesDuClient`) ; aucune colonne de pays dans `clients` (`grep -n "pays" src/server/db/schema.ts`) |
| La planche : deux places pour le dire, sur le vrai écran figé | **faite** | `appli/soignee/entreprise-a-l-etranger.html` ; A, une case « À l'étranger » sous les numéros ; B, deux pastilles « En France » et « À l'étranger » sous la civilité. Cochée, la case SIRET part |
| Le défaut que la planche évite | **trouvé** | sur la branche `claude/relaxed-noether-61oz7k`, une facture d'entreprise passe par la plateforme reliée (`src/server/repositories/factures.ts:2775`, `estUneEntreprise`), et l'annuaire la refuse sans SIRET (`adresseDuClientPourLaPlateforme`). Une entreprise belge y serait arrêtée pour un numéro qu'elle n'a pas. Sans effet aujourd'hui : aucune plateforme n'est offerte |

Confiance haute sur la règle (le BOFiP en vigueur, lu le 27 décembre 2026) ; le site impots.gouv.fr était en maintenance, sa FAQ et son arbre de décision n'ont pas pu être relus. Ce qui la ferait changer : une entreprise étrangère qui a un établissement en France (alors elle a un SIRET, et c'est une entreprise française pour la facture).

## La demande

> Je peux avoir des clients d'entreprise à l'étranger, oui. C'est hyper rare, mais ça peut arriver.

En réponse à : *« As-tu des clients entreprises à l'étranger ? Si non, la règle « entreprise sans SIRET » suffit. Si oui, il faudra dire sur la fiche que le client est étranger. »*

## Ce qui est vrai, ce qui est inventé

L'écran est le vrai « Ses coordonnées », figé par `appli/scripts/entreprise-a-l-etranger/figer.mjs`. Seuls s'ajoutent la case (A) ou les pastilles (B), du dessin de l'écran : la case ronde de « Arrosage automatique », les pastilles de la civilité. Domaine Peeters, son téléphone, son adresse et son n° TVA sont inventés (`poser-le-cas.mjs`). Refaire la planche : `bash appli/scripts/entreprise-a-l-etranger/fabriquer.sh <dossier>`.

## Les contrôles

- `node scripts/planche-figee/parcourir.mjs` sur la planche : 7 gestes (A, la case cochée puis décochée, B, « À l'étranger », « En France », Aujourd'hui), « gestes sans mot ni réponse : 0 », aucune erreur ; chaque état regardé à 390 px.
- `npx tsx scripts/test-assembler-site.ts`, `test-pages-servies-reprise`, `test-aucune-fleche`, `test-nom-cause`, `test-garde-tirets`, `test-todo-sans-titre-menteur` : 6 verts.

## Ce que le lot a supprimé

Rien : une planche ajoute une page à regarder, elle ne compense rien dans le code.

## Ce qui reste ouvert, et qui le tranche

| Point | Qui |
|---|---|
| A ou B | **tranché le 27 décembre 2026** : *« La À »* |
| Puis le code, dans le lot du cadre de facturation : la fiche retient « à l'étranger » ; ni case SIRET, ni SIRET exigé, ni passage par la plateforme pour cette entreprise | **codé** sur la branche `claude/relaxed-noether-61oz7k` (`docs/lot-ce-que-vous-facturez.md`) |
| Son e-reporting au 1er septembre 2027 (la facture transmise comme donnée de transaction) | la session, avec la liaison de la plateforme |
| Une vente de biens expédiée à une entreprise d'un autre pays d'Europe (livraison intracommunautaire, exonérée) : pas traitée, aucun cas chez lui | la session, si un artisan le demande |

## La mesure

- trouvé par la revue : 0 (lot de niveau 1, sans revue)
- trouvé par le patron après livraison : 0
