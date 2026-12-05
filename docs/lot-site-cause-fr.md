# Le site sur cause.fr (5 décembre 2026)

Sa demande : *« tu peux faire tout ce que tu viens de me dire »*, puis *« là c'est juste mettre le site en ligne »*.

## Ce qui est fait

| Point | Verdict | Fichier |
|---|---|---|
| Les boutons d'essai | mènent à `https://app.cause.fr/creer-un-compte` | `appli/vente/cause-2-visite.html` |
| Les étapes dessinées « carte ou IBAN » et « C'est parti » | **retirées** : sur un vrai site, elles feraient croire à un paiement qui n'existe pas. La carte se donne dans l'appli | idem |
| « Ouvrir Cause » (ordinateur) | ouvre l'appli | idem |
| App Store, Google Play | l'appli n'y est pas encore : le bouton dit comment l'installer depuis le navigateur en attendant | idem |
| Le formulaire de contact | ouvre la messagerie du visiteur, message écrit, vers contact@cause.fr | idem |
| Téléphone, adresse | remplis (06 79 98 45 14, 10 rue Denfert Rochereau, 78200 Mantes-la-Jolie) | idem |
| Les polices | servies par le site, plus par Google | `appli/vente/polices/` |
| Les descriptions « Planche : » | réécrites | les trois pages |
| L'hébergement | un conteneur Scaleway à part, `cause-site`, qui ne sert que le site | `docker/site/`, `scripts/assembler-site.mjs`, `.github/workflows/deployer-site.yml` |

## Fait autrement que proposé

- **Le formulaire n'envoie pas depuis un serveur** : il ouvre la messagerie du visiteur. Un envoi par l'appli demanderait une adresse publique qui écrit des e-mails, donc une porte à spam à surveiller. Tant que personne ne vient, ce n'est pas justifié.

## Ce qui reste

| Quoi | Qui |
|---|---|
| Créer le conteneur, brancher www.cause.fr, la redirection de cause.fr, deux variables GitHub : `docs/scaleway-a-transmettre.md`, partie H | lui |
| Le téléphone de Scaleway dans les mentions légales : leur propre page n'en donne aucun, les annuaires en donnent deux différents. Laissé « à compléter » plutôt qu'inventé | lui, ou leur support |
| La formule choisie sur le site n'arrive pas dans l'appli : le visiteur la rechoisit | moi, un lot de l'appli (niveau 3) |
| Non vérifié : qu'OVH redirige `https://cause.fr` en HTTPS | à voir au branchement |

## Éprouvé

`scripts/test-assembler-site.ts` : 9 contrôles verts, et rouge sur l'ancienne page. Le site assemblé ouvert dans Chromium avec la politique de contenu de nginx : les cinq polices chargées, aucune requête extérieure, l'essai mène à la création de compte, les trois autres pages répondent 200. La configuration nginx jouée ici (nginx 1.24) : l'accueil, les redirections de l'ancien chemin `vente/`, les films, les polices, la politique de contenu ; elle a attrapé une **boucle de redirection** sur l'accueil, corrigée avant livraison. **Pas joué ici** : l'image Docker elle-même (aucun démon Docker ne tourne ici) ; elle se construit au premier déploiement.
