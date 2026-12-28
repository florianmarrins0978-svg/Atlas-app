# Planche : le SIRET de la facture d'abonnement

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| La facture que Cause adresse à l'artisan lit son SIRET dans Mon entreprise | **vrai** | `src/server/repositories/factures-atlas.ts:194` lit `entreprises.siret` au paiement ; `src/lib/facture-atlas.ts:165` l'imprime (`clientSiret: acheteur.siret`), rien s'il est vide |
| Au 1er septembre 2027, elle doit le porter | **vrai** (même règle que les factures des artisans, CGI ann. II art. 242 nonies A, I-1°) | `docs/lot-ce-que-vous-facturez.md`, la date posée à sa comptable (question 16) |
| Un artisan peut s'abonner sans SIRET | **vrai** | la question « Votre SIRET ? » de la création du compte n'est pas requise (`src/lib/creation-compte.ts:239`, sans `requis`) : « Passer » la laisse vide |
| Aucun geste ne vient le redemander avant le paiement | **vrai** | la carte se pose juste après la création (`src/app/essai`), le prestataire tient l'essai et prélève seul à sa fin (`src/server/repositories/creation-compte.ts:270`, le modèle A) ; la facture naît au crochet `invoice.paid` (`src/app/api/paiement/route.ts:113`), sans écran |
| Ceux qui facturent l'ont déjà | **vrai** | leur propre facture ne part pas sans « Votre SIRET » (`src/lib/mentions-manquantes.ts:245`) : reste l'artisan qui, en quinze jours d'essai, n'a envoyé aucune facture |
| La planche : deux moments pour le demander, sur les vrais écrans figés | **faite** | `appli/soignee/siret-a-l-abonnement.html` ; A, une ligne « Votre SIRET » dans le relevé de « Votre essai. », avec la carte ; B, une ligne sous le ruban de l'essai, à l'accueil, tant qu'il manque, « Compléter » vers Mon entreprise. Il a choisi B (*« La B »*, le 27 décembre 2026), codée au sixième temps de `docs/lot-ce-que-vous-facturez.md` |

## La demande

> Et oui, tu peux me dessiner la facture d'abonnement.

En réponse à : *« Ta facture d'abonnement à un artisan sans SIRET : à partir de septembre 2027, il faudra lui demander son SIRET quand il s'abonne. C'est un écran à dessiner, dis-moi si tu le veux. »* (trouvaille 5 de la quatrième revue du lot « Ce que vous facturez »).

## Ce qui a été fait autrement que prévu, et pourquoi

« Quand il s'abonne » supposait un bouton « S'abonner » au moment du paiement. Il n'existe pas en production : la carte se pose à la création du compte, et le premier prélèvement part seul quinze jours plus tard. Les deux seuls moments où l'artisan est là : la carte (A), et l'appli pendant l'essai (B). Le SIRET s'écrit dans Mon entreprise dans les deux cas, la seule source que la facture lit (sa décision du 5 novembre 2026 : ne pas le redemander au prestataire, `TODO.md`).

## Ce qui est vrai, ce qui est inventé

Chaque état est un vrai écran figé par `appli/scripts/siret-a-l-abonnement/figer.mjs`, sur le compte de démonstration posé par `poser-le-cas.mjs` : Mon entreprise sans SIRET, l'abonnement en essai, carte à poser (« Votre essai. »), puis carte posée trois jours avant le prélèvement (l'accueil). A ajoute au relevé une ligne du même dessin que « Premier prélèvement » ; B pose sous le ruban une ligne du même dessin, au ton calme du ruban (`RubanEssai`). Le serveur tourne avec une clé de paiement factice, pour que « Ajouter ma carte » soit actif comme chez lui : aucun appel ne part. Refaire la planche : `bash appli/scripts/siret-a-l-abonnement/fabriquer.sh <dossier>`.

## Les contrôles

- `node scripts/planche-figee/parcourir.mjs` sur la planche : 12 gestes (« Ajouter ma carte » dans chaque variante, « S'abonner » du ruban, « Compléter », la flèche de Mon entreprise, chaque variante), chaque état attendu atteint, « gestes sans mot ni réponse : 0 », aucune erreur ; Aujourd'hui, A, B, l'accueil de B et Mon entreprise regardés à 390 px.
- Deux voiles de l'assistant, cachés et figés avec l'accueil, ont d'abord compté comme gestes muets : ils disent désormais ce qu'ils font dans l'appli (« referme l'assistant »).

## Les chiffres

`npx tsx scripts/<nom>.ts`, joués le 27 décembre 2026, tous code 0 :

| Contrôle | Résultat |
|---|---|
| `test-assembler-site` | « Le site de cause.fr est complet. » |
| `test-pages-servies-reprise` | 0 échec |
| `test-aucune-fleche` | vert |
| `test-nom-cause` | vert |
| `test-garde-tirets` | vert |
| `test-todo-sans-titre-menteur` | « Aucun titre ne contredit son corps. » |
| `test-toujours-un-retour` | aucun fichier sans retour |
| `test-une-seule-recherche` | 0 échec |

## Ce que le lot a supprimé

Rien : une planche ajoute une page à regarder, elle ne compense rien dans le code.

## Ce qui reste ouvert, et qui le tranche

| Point | Qui |
|---|---|
| ~~A ou B~~ | tranché : *« La B »*, le 27 décembre 2026 |
| Le SIRET encore vide au prélèvement : la facture part sans (elle ne peut pas attendre, l'abonnement est payé), ou elle attend le SIRET | lui, avec sa comptable |
| En septembre 2027, la facture de Cause part aussi par une plateforme agréée, qui trouve l'artisan par son SIREN (`TODO.md`, « septembre 2027 : Atlas, petite entreprise ») : sans lui, elle ne trouve pas son destinataire | la session qui branchera la plateforme de Cause |
| ~~Puis le code de la variante choisie~~ | codé : `phraseDeLaFactureCause` (`src/lib/mentions-manquantes.ts:188`), `RubanFactureCause` (`src/components/atlas/RubanEssai.tsx:43`), `docs/lot-ce-que-vous-facturez.md`, sixième temps ; la ligne demande aussi l'adresse, que la même facture lit ; sur la branche, pas encore sur `main` |

## La mesure

- trouvé par la revue : 0 (une planche ne passe pas la revue de code ; ses gestes sont joués par `parcourir.mjs`)
- trouvé par le patron après livraison : 0
