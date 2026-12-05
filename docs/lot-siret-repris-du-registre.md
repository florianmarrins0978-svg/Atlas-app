# Le SIRET qui reprend l'entreprise du registre, et le numéro de TVA : verdict du lot

5 décembre 2026. Ta demande : *« quand je tape mon numéro de SIRET, il ne me propose pas mon entreprise »*, puis *« et pareil pour le numéro de TVA intracommunautaire »*. Planche validée : `appli/soignee/siret-repris-du-registre.html`.

## En bref

| | |
|---|---|
| **État** | **sur `main`** le 5 décembre 2026 |
| **Batterie** | une seule pour les deux lots, le 5 décembre : 875 suites sur 876 ; le rouge venait du test (il ne savait pas toucher un bouton grisé), corrigé et rejoué vert |
| **Joué ici** | `test-registre-entreprises.ts` (0 échec, cas neufs : la forme, l'entreprise non publiée, l'adresse de la BAN) ; types, lint, et les contrôles de forme (tirets, flèches, code mort, couches, pansements, chartes) |
| **Pas regardé** | l'écran lui-même : aucun serveur lancé ici. À regarder avant `main` |

## Point par point

| Point | Verdict | Fichier |
|---|---|---|
| La fiche du registre sous le SIRET, dans Réglages | fait, la même carte qu'à l'inscription | `src/components/atlas/AuRegistre.tsx` |
| « Reprendre ces informations » remplit nom, forme, adresse | fait, jamais sans ton geste, tout reste modifiable | `src/app/reglages/identite/IdentiteClient.tsx` |
| Le nom en capitales (« CAUSE ») | gardé tel que le registre l'écrit : tu l'effaces et tu écris « Cause » | idem |
| L'adresse | écrite comme la Base Adresse Nationale **seulement si elle y correspond exactement** ; sinon celle du registre | `src/lib/registre-entreprises.ts` |
| Une entreprise non publiée | la carte dit « Tapez-les vous-même. » | `IdentiteClient.tsx` |
| Le numéro de TVA | **calculé sur le SIREN**, pas lu au registre ; écrit seulement si tu factures la TVA et que la case est vide, avec « Tiré de votre SIRET. » | `src/lib/autoliquidation.ts` |

## Ce qui a été fait autrement que la planche

- **Le numéro de TVA n'était pas dans la planche.** Codé directement sur ta demande ; la planche n'a pas été refaite.
- **La forme juridique** ne se remplit que pour les codes connus (EI, SARL, EURL, SAS, SASU, SNC, SCI). Une autre forme n'est pas devinée.

## Ce qui reste

| | Qui |
|---|---|
| Regarder l'écran sur un serveur, avec un vrai SIRET | moi, sur ton « oui » pour lancer un serveur |
| Une suite navigateur : elle demande un faux registre pour le serveur de la batterie | à prévoir |
