# Planche : le SIRET remplit la fiche client

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| « Qu'il remplisse automatiquement les infos qu'il connaît », c'est possible ? | **oui** : le registre public des entreprises (« Recherche d'entreprises », gratuit, sans clé) est déjà branché pour votre propre SIRET, à la création du compte et dans Réglages. La fiche client ne l'appelle pas | `demanderAuRegistre` (`src/server/registre-entreprises.ts`), ses appelants : `src/app/creer-un-compte/actions.ts`, `src/app/reglages/identite/actions.ts:143`, `src/server/repositories/entreprises.ts:677` ; aucun dans `src/app/chantiers/nouveau/` ni `src/app/clients/` (`grep -rn demanderAuRegistre src`) |
| Ce que le registre connaît d'une entreprise | **le nom et l'adresse de l'établissement**, et sa forme juridique quand le code est sûr. Ni téléphone, ni e-mail | `lireLeRegistre` (`src/lib/registre-entreprises.ts`) |
| Le n° TVA | **le registre ne le donne pas** et ne dit pas si l'entreprise est inscrite à la TVA. Le numéro se calcule à partir du SIREN (`numeroTvaFrancais`), mais il serait faux pour une entreprise en franchise : la fiche ne le poserait que confirmé par le registre européen de la TVA (VIES), sinon la case reste « FR » | `src/components/atlas/AvisNumeroTva.tsx` (« un numéro calculé pour une entreprise qui n'est pas inscrite à la TVA serait faux sur la facture ») |
| Et pour Public ? | **oui pour le nom et l'adresse** : une mairie ou un établissement public a un SIRET au même registre (une commune y figure sous la catégorie juridique 7210, marquée administration). **Le code service, non** : il vient de sa commande ou de l'annuaire Chorus Pro, pas du registre | réponse du registre lue le 28 décembre 2026 pour une commune : `nature_juridique` « 7210 », `complements.est_administration` vrai |
| Une mairie tapée sous Entreprise | **le registre la reconnaît** (catégorie juridique publique) : la planche propose que la fiche le dise et que « Reprendre » passe la pastille sur Public | même réponse |
| La planche | **faite** sur la vraie fiche client : « Aujourd'hui », A (la fiche du registre sous le SIRET, comme dans Réglages, rien ne s'écrit sans « Reprendre »), B (les cases vides se remplissent seules, « Annuler » les vide), pour Entreprise et pour Public | `appli/soignee/siret-remplit-la-fiche-client.html` |

## La demande

> Quand je tape le siret de l'entreprise ça serait bien qu'il remplisse automatiquement les infos qu'il connaît c'est possible ?
> Et pour public aussi non ?

## Ce qui a été fait autrement que prévu, et pourquoi

- **Une planche, pas de code** : c'est un geste neuf sur un écran existant, il se dessine d'abord (`CLAUDE.md` §3 bis).
- **La fiche du registre de A est celle de Réglages** (`AuRegistre`, `src/components/atlas/AuRegistre.tsx`), mot pour mot : deux dessins de la même fiche finiraient par dire deux choses.
- **B ne remplace jamais une case déjà tapée**, et garde « Annuler » : votre règle du 24 décembre 2026, « il faut pouvoir faire marche arrière à chaque fois ».
- **Le registre européen de la TVA n'a pas pu être joint d'ici** (le réseau de cette session le refuse) : qu'il réponde depuis votre serveur est à vérifier au moment du code (confiance moyenne, 70 % : le service est public et sans clé ; il est connu pour refuser par moments). Sans sa réponse, la case TVA reste « FR », comme aujourd'hui.

## Ce qui est vrai, ce qui est inventé

La fiche client est la vraie, figée par `appli/scripts/siret-remplit-la-fiche-client/figer.mjs` sur le compte de démonstration, SIRET tapé sous Entreprise puis sous Public. L'entreprise (LEROY ET FILS), la commune (Valcourt), leurs SIRET et leurs adresses sont inventés. Le registre écrit les noms en capitales : la planche les montre ainsi, comme Réglages les reprend. Refaire la planche : `bash appli/scripts/siret-remplit-la-fiche-client/fabriquer.sh <dossier>`.

## Les contrôles

- `node scripts/planche-figee/parcourir.mjs` sur la planche : 14 gestes (chaque variante, chaque « Reprendre ces informations », chaque « Annuler », les deux sujets, « Je rédige à la main »), chaque état attendu atteint, « gestes sans mot ni réponse : 0 », aucune erreur. Chaque état regardé à 390 px.
- Les tirets et les points médians (`fautesDansDuHtml`, `scripts/_tirets.mjs`) : deux trouvés dans la première version (les noms des variantes, la ligne de la forme), corrigés ; 0 ensuite.
- `npm run niveau` : niveau 1, « rien qui s'exécute », aucun contrôle exigé.
- Les gardes qui lisent `appli`, `TODO.md` ou `CHANGELOG.md` (`grep -l "appli\|TODO.md\|CHANGELOG" scripts/test-*.ts | grep -v -E "e2e|-db\.ts"`, 313) : 234 vertes. Les 79 rouges sont des suites base lancées sans `DATABASE_URL` (chacune le dit, vérifié log par log) : elles ne lisent pas une planche, et une suite base ne se joue pas à côté d'une autre (`CLAUDE.md` §5).

## Trouvé en figeant

- **La case SIRET coupe son dernier chiffre** quand il est tapé avec ses espaces, comme son exemple l'écrit : « 812 345 678 0002 » à l'écran pour 812 345 678 00021, en Entreprise comme en Public (la case partage sa rangée avec le n° TVA ou le code service). Tapé sans espaces, comme sur votre capture, il tient. C'est une question d'apparence : elle se tranche avec le choix de la planche, dans le même lot.

## Ce que le lot a supprimé

Rien : une planche ajoute une page à regarder, elle ne compense rien dans le code.

## Ce qui reste ouvert, et qui le tranche

| Point | Qui |
|---|---|
| A ou B | lui |
| La mairie tapée sous Entreprise qui passe sur Public : oui ou non | lui |
| Puis le code : la fiche client de création (`FormulaireNouveauChantier.tsx`) et « Ses coordonnées » (`SesCoordonnees.tsx`), une action serveur bornée par utilisateur comme celle de Réglages (`ficheDuRegistreAction`), la réponse du registre européen pour la TVA, la case SIRET qui coupe son dernier chiffre | la session, une fois son choix fait |

## La mesure

- trouvé par la revue : 0 (une planche ne passe pas la revue de code ; ses gestes sont joués par `parcourir.mjs`)
- trouvé par le patron après livraison : 0
