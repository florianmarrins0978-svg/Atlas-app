# Commencer avant la fin du délai : le lot

*9 décembre 2026. Ta demande : « Tu peux coder la planche avant le délai, accord avant le délai. »*

**Où il en est** : codé sur la branche `claude/magical-cerf-2e30xe`, par-dessus le lot « devis sans date ». **Pas sur `main`** : le lot touche à la page publique de ton client, à l'accord du devis et à la base (une migration). Il lui faut la batterie entière, et elle attend ton « oui ». Les deux lots partent ensemble, avec une seule batterie.

La planche : `https://florianmarrins0978-svg.github.io/Atlas-app/soignee/accord-avant-le-delai.html`

## Point par point, ce que la planche montrait

| Écran | Ce qui est codé | Où |
|---|---|---|
| Tu poses, déplaces ou reposes un chantier signé dans les 14 jours de ton client | la feuille « Commencer le jeudi 10 ? », avec « Mme Aubry a 14 jours pour se rétracter, jusqu'au mardi 22 décembre. Pour commencer les travaux avant, il vous faut son accord. » | `FeuillesDeLAccord.tsx`, `PlanningClient.tsx` |
| « Lui demander son accord » | le chantier se pose, puis le SMS (ou l'e-mail) s'ouvre, prêt, avec le lien de sa page | `PlanningClient.tsx`, `message-client.ts` |
| « Ajouter sans son accord » | le chantier se pose ; le jour, l'heure et qui l'a décidé sont notés | `accord-avant-le-delai.ts` (dépôt) |
| « Choisir un autre jour » | la feuille se ferme, rien n'est écrit | `FeuillesDeLAccord.tsx` |
| Le planning, en attendant | « Attend l'accord de Mme Aubry » en rouge sous son nom | `CarteDuJour.tsx` |
| Toucher la ligne rouge | « Mme Aubry peut se rétracter jusqu'au mardi 22 décembre. », « Continuer sans son accord » et « Renvoyer le message » | `FeuillesDeLAccord.tsx` |
| Sa page, la question | « Votre intervention », la case de demande expresse, « Je confirme cette date » ou « Je préfère attendre » ; sans la case, « Cochez la case pour confirmer. » | `VotreIntervention.tsx`, `QuestionDeLAccord.tsx` |
| Sa page, elle a dit oui | « Jeudi 10 décembre. » et « Vous avez demandé que les travaux commencent avant la fin de votre délai. » | `VotreIntervention.tsx` |
| Sa page, elle préfère attendre | « Date à convenir. » et « Votre artisan vous proposera un jour après le mardi 22 décembre. » | `VotreIntervention.tsx` |
| L'accueil | « Date confirmée » (vert) ou « Préfère attendre » (ambre), avec « Voir au planning » et « J'ai vu » | `Notifications.tsx` |
| « Sans date » | un chantier qui attend s'y range avec « après le 22 décembre » | `TiroirDuBas.tsx` |
| Hors délai, client professionnel, ou question déjà réglée | rien ne change | `src/lib/accord-avant-le-delai.ts` |

## Comment la règle tient, sans qu'on puisse la contourner

Le délai se juge à **un seul endroit** : celui qui écrit les jours d'un chantier (`ecrireLesCreneaux`). Tous les gestes qui posent un chantier passent par là : poser, déplacer, reposer une demi-journée, et la dictée. Aucun ne peut donc l'oublier, y compris un geste ajouté plus tard.

Sans ta décision, ce point s'arrête **avant d'écrire quoi que ce soit**. L'écran ouvre la feuille, puis rejoue le même geste avec ta réponse. Ta décision est écrite **en même temps** que le jour posé : l'un ne peut pas exister sans l'autre.

Sa réponse, elle, se rejoue depuis une page publique. Le serveur refuse donc deux cas :

| Le cas refusé | Le message |
|---|---|
| un « oui » sans la case cochée | « Cochez la case pour confirmer. » |
| une réponse à une date que tu as changée ou retirée entre-temps | « Votre artisan a changé la date entre-temps. Rechargez la page. » |

Elle partage la même limite de fréquence que la signature du devis.

## Décidé sans toi

| | |
|---|---|
| **la dictée ne pose pas dans le délai** | dire « mets Aubry jeudi » à l'assistant s'arrête et répond : « Ce jour tombe dans le délai de rétractation de Mme Aubry : posez-le depuis le planning. » Demander son accord ouvre ta messagerie, et « sans son accord » se décide en le voyant écrit : les deux se font au planning |
| **défaire l'acceptation efface la question** | sinon sa page la poserait encore sur un devis qu'elle n'a plus accepté. Sa confirmation reste dans la trace écrite de la signature |
| **le message n'a pas de modèle à lui dans les Réglages** | tes trois messages modifiables sont ceux que tu as choisis le 7 septembre. Un quatrième se décide avec toi |

## Fait autrement que la planche, et pourquoi

| | |
|---|---|
| **la case de sa page est la même que celle de la signature** | la planche la peignait en ambre. La vraie case, celle qu'elle coche quand elle signe une date proche, est écrite une seule fois (`CaseDemarrageAnticipe`) et sert aux deux endroits. Deux dessins de la même phrase légale finissent par dire deux choses |
| **le SMS s'ouvre après la réponse du serveur** | le chantier est d'abord posé, puis ta messagerie s'ouvre. Si ton téléphone bloque l'ouverture, « Renvoyer le message » la rouvre depuis la ligne rouge |
| **une limite de fréquence partagée** | la signature et la réponse à l'accord comptent ensemble, par une seule fonction. Deux limites séparées se contourneraient l'une par l'autre |

## Ce qui n'est PAS prouvé

| | Pourquoi |
|---|---|
| **la suite base** `test-accord-avant-le-delai-db.ts` | écrite (neuf cas : sans décision rien n'est posé, hors délai il pose, demander puis oui par sa page, attendre, date changée refusée, sans accord noté, continuer sans accord, lien inconnu), **jamais jouée** : elle vide la base, donc elle attend ton « oui » |
| `test-actions-gardees-db.ts` | la nouvelle action publique y est déclarée ; pas jouée pour la même raison |
| **les écrans** | aucun regardé dans l'appli : il faut un serveur, et le port fait partie de ce que tu autorises |
| **la batterie** | pas lancée |

## Les chiffres, joués ici (pas la batterie)

| Contrôle | Résultat |
|---|---|
| types, lint | verts (un avertissement déjà là avant le lot, dans `PlanningClient.tsx`) |
| `test-accord-avant-le-delai` (la règle, sans base) | 36 sur 36 |
| `test-message-client` | 29 sur 29 |
| `test-mode-emploi` (fiches d'aide) | 32 sur 32 |
| règles d'écriture : tirets, flèches, couches, pansements, code mort, chartes, nom Cause, chiffres dans les cases, titres de `TODO.md` | toutes vertes |
| niveau calculé | **3** (page publique, accord du devis, migration 0221) |

## Ce qui reste ouvert, et qui peut trancher

| | |
|---|---|
| **la suite base, les écrans, la batterie** | **toi** : un « oui », et je les joue dans cet ordre |
| **la fusion avec la session « nifty-clarke »** | sa branche remplace « planifier » et « reposer » par un seul geste « Poser ». La règle l'arrête quand même, mais sans la décision dans ce geste, l'écran montrerait une erreur au lieu de la feuille. **La session qui arrive la seconde sur `main`** ajoute la décision (`TODO.md`) |
| **la planche des notifications sur le téléphone** | pas codée : seule la carte de l'accueil l'est. Ta décision du 9 décembre est prise sur la planche : un seul interrupteur, « Notification », et **aucun SMS**. **Toi** : la faire coder ou non |
| **un défaut d'avant, vu en route** | au planning, un refus du serveur autre que cette feuille ne s'affiche nulle part quand tu poses un chantier. Pas touché, hors du lot (`TODO.md`) |
