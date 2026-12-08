# Un devis part sans date : le lot

*8 décembre 2026. Ta demande : « Problème pour le choix des dates à proposer au client, il faut pouvoir envoyer un devis sans proposer de dates. » Puis, devant la planche : « Très bien, tu peux coder ça et ne lance pas de batterie. »*

**Où il en est** : codé sur la branche `claude/magical-cerf-2e30xe`. **Pas sur `main`** : le lot touche au devis et à la base (une migration), donc il lui faut la batterie entière, et elle attend ton « oui ».

La planche : `https://florianmarrins0978-svg.github.io/Atlas-app/soignee/devis-sans-date.html`

## Point par point, ce que la planche montrait

| Écran | Ce qui est codé | Où |
|---|---|---|
| Feuille d'envoi, aucun jour touché | le bouton dit « Envoyer sans date » ; à la place de « Il manque un jour… », « Aucun jour, le devis part sans date. » | `EnvoiAuClient.tsx` |
| L'interrupteur | « Votre client peut proposer une date » ; éteint, « Il signera sans date. » ; avec des dates, rien ne change | `EnvoiAuClient.tsx` |
| Le SMS, allumé | « Vous pouvez le consulter et choisir votre date d'intervention. Tout se fait sur cette page », sans « si aucune des dates proposées » | `message-client.ts` |
| Le SMS, éteint | « Vous pouvez le consulter et l'accepter. Tout se fait sur cette page » | `message-client.ts` |
| Écran du devis parti, éteint | « Envoyé sans date. Le chantier attend sa réponse. » | `etat-envoi.ts`, `ExportClient.tsx` |
| Tiroir du planning, éteint | « Envoyé sans date » au lieu de « Il choisit sa date » | `etat-envoi.ts`, `TiroirDuBas.tsx` |
| Page du client, allumé | « Quelle date vous arrange ? » et « Je propose une date », seul, qui ouvre ses jours libres | `formulaire.tsx` |
| Page du client, éteint | « Votre intervention », « Date à convenir. » | `formulaire.tsx` |
| Après la signature | le chantier arrive dans « Sans date », « en attente d'un jour » ; rien n'est posé au planning | `envois-devis.ts` |

Tout cela a été **joué dans un vrai navigateur ici**, avec la base de démonstration : devis créé, jour décoché, envoyé éteint puis allumé, SMS lu, page du client ouverte, signée sans date, tiroir ouvert. Chaque écran a été regardé.

## Décidé sans toi, et dit dès la planche

| | |
|---|---|
| allumé, ton client peut aussi signer sans choisir de date | l'obliger à proposer un jour pour signer aurait mis chez lui le blocage que tu signalais |
| sans date, la case « délai de rétractation » ne se montre pas | elle se juge sur la date d'intervention ; sans date, il n'y a rien à juger |

## Fait autrement que prévu, et pourquoi

| | |
|---|---|
| **une migration (0219)** | l'entrée de `TODO.md` disait « pas de migration ». **C'était faux** : une règle de la base refusait tout accord sans date. 0219 la desserre pour un devis parti sans date, et seulement lui. Elle ne réécrit aucune ligne ; éprouvée sur une base qui a déjà des devis, sous la sécurité qui cloisonne les entreprises |
| **ton message de SMS n'a pas de repère neuf** | la phrase « et choisir votre date d'intervention. » est remplacée mot pour mot par « et l'accepter. » quand ton client n'a rien à choisir. Ton écran des Réglages ne change pas, et si tu as réécrit ton message à ta façon, il reste le tien |
| **deux phrases de plus changent de mots** | « La date est retenue » (écran du devis accepté) et la carte de la cloche auraient menti sur un devis signé sans date : elles disent « Le client a accepté. La date reste à poser au planning. » Même place, autres mots |
| **une fiche d'aide ajoutée** | « Envoyer un devis sans proposer de date » : l'assistant sait maintenant répondre à cette question |

## Deux défauts du lot, trouvés en regardant ton accueil (8 décembre, le soir)

En figeant ton accueil pour la planche « Commencer avant la fin du délai », deux phrases fausses sont apparues sur un devis signé sans date. Aucun test ne les voyait.

| | Ce qui était faux | Corrigé |
|---|---|---|
| **la liste « En cours »** | le chantier signé restait « Devis envoyé, sans réponse ». Pire : glissé hors de la liste pendant l'attente, il ne revenait pas à la signature | « Devis accepté, sans date » (`getStatutAffiche` ne savait pas qu'un devis accepté peut n'avoir aucun jour) |
| **la carte de l'accueil et l'écran du devis** | « La date reste à poser au planning », même une fois le chantier posé | « La date est posée au planning » dès que le chantier a son jour (`accepteSansDate` lit le jour du chantier) |

Chacun a son test, vu rouge avant la correction, et les deux se voient sur l'écran réel (`npm run voir -- /`).

## Ce qui protège toujours

Un devis qui **proposait des dates** ne peut toujours pas être signé sans en choisir une, et c'est le serveur qui le refuse : la page de ton client est publique, un formulaire se rejoue. Un devis parti sans date avec l'interrupteur éteint refuse une date envoyée à la main. Trois dates restent refusées.

## Les chiffres, joués ici (pas la batterie)

| Contrôle | Résultat |
|---|---|
| types, lint | verts (aucune erreur) |
| `test-devis-sans-date` (nouvelle, vue rouge d'abord) | 17 sur 17 |
| `test-ligne-etat-chantier` (un cas neuf, vu rouge) | 10 sur 10 |
| `test-envois-devis` (base, quatre cas neufs) | 43 sur 43 |
| `test-migration-0219-base-habitee` (le cas « avant elle » vu rouge) | 6 sur 6 |
| `test-etat-envoi`, `test-jours-du-client-db`, `test-liste-chantiers-repo` | 25 sur 25, 8 sur 8, 4 sur 4 |
| `test-mode-emploi` (fiches d'aide) | 32 sur 32 |
| message, lien, jours, dates, règles d'écriture (tirets, flèches, couches, pansements, code mort, chartes) | toutes vertes |
| navigateur, envoi **avec** date et page du client | `test-message-sans-autre-date-e2e`, `test-message-du-premier-envoi-e2e`, `test-devis-client-e2e` (17 sur 17) : vertes |
| niveau calculé | **3** (devis, migration, une règle que 165 points d'entrée atteignent) |

**La batterie entière n'a pas tourné**, comme tu l'as demandé. Elle est obligatoire avant `main`.

## Ce qui reste ouvert, et qui peut trancher

| | |
|---|---|
| **la rétractation quand la date vient après** | signé sans date, ton client n'a pas eu à demander de commencer avant 14 jours. Si tu poses ensuite le chantier dans les 14 jours qui suivent sa signature, rien ne le lui demande. Le même trou existe déjà quand tu rapproches un chantier accepté. **Toi**, sur une planche |
| **la batterie** | **toi** : ton « oui », et elle tourne |
