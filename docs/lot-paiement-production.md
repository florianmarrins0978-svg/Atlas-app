# Le paiement de l'abonnement en production

21 décembre 2026. Ta question : *« Mon essai gratuit est terminé, comment je fais pour continuer sachant que les abonnements ne fonctionnent pas encore »*, puis : *« Vas-y, ajoute-les à la liste de production »*.

## Le verdict

| | Verdict | Ce que la correction a supprimé | Fichier |
|---|---|---|---|
| Ton essai fini | **Réglé par toi** : clé Stripe de TEST posée dans Scaleway, abonnement Entreprise pris avec Apple Pay dans l'environnement de test, prochain paiement le 21 janvier 2027 (tes captures) | rien dans le code : la panne était un réglage absent | |
| La liste de production | **Corrigée** : elle nomme `ATLAS_PAIEMENT_CLE`, `ATLAS_PAIEMENT_SECRET_CROCHET` et les cinq `ATLAS_VENDEUR_…`, avec ce que chacun éteint | la liste qui ne les nommait pas, d'où un conteneur parti sans eux | `docs/scaleway-a-transmettre.md`, étape 7 |
| Les autres réglages manquants | **Relevés sur tes captures de la console** : 11 secrets et 10 variables. Manquent, outre le webhook et le vendeur : l'adresse de l'éditeur, Google et Apple à la connexion, l'agenda Google, Pennylane, Sentry. J'avais dit Google et Apple posés parce que leurs boutons s'affichent : faux, ils se dessinent toujours (`src/lib/fournisseurs-connexion.ts`) | | `docs/scaleway-a-transmettre.md`, étape 7 |
| La production muette sur ce qui lui manque | **Ouvert** : c'est la racine, et c'est du code | | `TODO.md` |

## Ce qui se passait

Ton téléphone ouvre `app.cause.fr`, la production chez Scaleway. Ton espace GitHub est un banc d'essai, avec sa propre base : ton compte `contact@cause.fr` n'y existe pas. La clé Stripe posée dans `.env.local` de l'espace ne pouvait donc rien changer à ton téléphone. J'ai cherché dans l'espace pendant des heures, et trois hypothèses étaient fausses (la clé non relue, l'adresse publique absente, deux espaces pour deux appareils), avant de lire la production elle-même : elle répondait, servait le code du jour, et la liste de ses secrets ne contenait pas la clé.

## Ce qui a été fait autrement, ou refusé

- **La correction de l'essai** (l'essai fini ne ferme rien tant que le paiement n'est pas branché) : proposée, écartée par toi au profit de la clé de test, plus rapide.
- **Ce que la clé de test ouvre** : n'importe qui peut s'abonner gratuitement avec la carte 4242 tant qu'elle est en place. C'est écrit dans la liste, à côté de la clé.

## Les contrôles

- `npm run niveau` : niveau 1, « rien qui s'exécute », aucun contrôle exigé.
- `node scripts/garde-tirets.mjs` : code 0.
- Revue indépendante : pas faite, ce lot ne touche aucun code (`CLAUDE.md`, première règle, point 5 : une par lot de code).

## Ce qui reste ouvert, et qui le tranche

| | Qui |
|---|---|
| `ATLAS_PAIEMENT_CLE` en `sk_live_`, le webhook et son secret, les cinq `ATLAS_VENDEUR_…`, avant d'ouvrir les ventes | toi, dans Stripe et Scaleway |
| Poser ou non l'adresse de l'éditeur, Google et Apple, l'agenda Google, Pennylane | toi |
| La production qui nomme elle-même les réglages absents | une session, sur ton go |
