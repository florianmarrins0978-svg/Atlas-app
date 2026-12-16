# Prompt : la planche du réglage « heures des rappels »

À coller tel quel dans une nouvelle session. Écrit le 16 décembre 2026.

---

Je veux un réglage « heures des rappels » dans Réglages, Notifications : chaque
artisan choisit les heures où ses rappels sonnent sur son téléphone. Par défaut,
8 h à 20 h, comme aujourd'hui.

**Ne touche pas à `src/`.** Fais d'abord la planche, je choisis, puis on code.

**Ce qui existe, à lire avant de dessiner :**
- `src/lib/notifications-telephone.ts` : `HEURE_DE_DEBUT` (8) et `HEURE_DE_FIN` (20) sont fixes, et `heureDePousserLesRappels` les applique.
- `src/server/repositories/notifications-telephone.ts`, `tourneeDesNotifications` : la tournée horaire (déclencheur CRON en production depuis le 16 décembre) ne pousse rien hors de ces heures.
- **Seuls les rappels se taisent** : une réponse de client sonne à toute heure, et ça ne change pas. Un rappel apparu pendant le silence sonne à la première heure permise, il n'est pas perdu.
- L'écran : `src/app/reglages/notifications/` (`NotificationsClient.tsx`, `SurCeTelephone.tsx`), avec ses paquets « Sur ce téléphone », « Ce que vous réglez », « Ce qui vous est toujours signalé ».
- Le choix des types de rappel vit sur l'entreprise, pas sur l'appareil.

**La planche :**
1. Pose-la **sur le vrai écran** Réglages, Notifications, figé tel que l'appli le peint, avec `scripts/planche-figee/` (`figer.mjs`, `composer.mjs`, `parcourir.mjs`). Modèles : `appli/soignee/planning-sans-fiche.html`, `appli/client-importer-depuis-sa-fiche.html`. Seul le réglage s'ajoute ; aucune ligne existante ne bouge ni ne change de mots.
2. Tu peux allumer Cause dans ton conteneur et amorcer une base de démonstration pour figer l'écran. **Aucune batterie.**
3. Chaque geste de la planche fait quelque chose : changer une heure change ce qui en dépend à l'écran. Toucher chaque bouton dans un navigateur avant de me donner l'adresse.
4. Le réglage n'a de sens que si au moins un rappel sonne sur le téléphone : dis ce que la planche montre quand tous sont éteints.
5. Tranche toi-même, et dis-moi ce que tu as choisi : où le réglage se place dans l'écran, une heure de fin avant l'heure de début (passer minuit), « toute la journée ».
6. Le moins de mots possible. Ni point médian, ni tiret entre deux mots, ni flèche au bout d'un bouton.
7. Le fichier va dans `appli/`, avec un lien dans `appli/essais.html`, poussé sur `main`.

**Ce que tu me rends :** l'adresse **entière** de la planche
(`https://florianmarrins0978-svg.github.io/Atlas-app/<la-planche>.html`),
donnée seulement une fois qu'elle répond 200 et que tu l'as parcourue à la
largeur d'un téléphone. Jamais une capture de la planche. Et en trois lignes,
ce que tu as tranché au point 5.
