<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Devant une panne

- **Un défaut qui ne se reproduit pas ici** : se demander d'abord si sa page a
  survécu à son serveur (depuis quand était-elle ouverte ? un rechargement
  répare-t-il ?). Le détail est en tête de `HANDOVER.md`.
- **Reproduire sa séquence**, pas seulement son geste : il ouvre, regarde,
  réfléchit, puis agit (`scripts/eprouver-page-vieillie.mts`).
- **Lire la ligne exacte que le serveur écrit avant de corriger.** Un défaut
  muet se rend bavard d'abord. Le message d'une exception levée par une action
  serveur ne lui arrive jamais : un refus attendu se rend en valeur de retour,
  une panne imprévue se journalise avant de lever (`HANDOVER.md`, piège 0 ter).
- Ne jamais présenter une commande non vérifiée comme sûre, ni une panne non
  reproduite comme corrigée.

# Les deux documents tenus pour le patron

`docs/QUESTIONS.md` (ses questions et leurs réponses) et `docs/A-FAIRE.md` (ce
qui doit être réglé, et par qui), en langage courant.

- Devant une question de fond, lire `docs/QUESTIONS.md` avant de répondre ; si
  elle y est, citer le passage ; si la réponse a changé, le dire et corriger.
- Proposer d'y ajouter (« Je l'ajoute au document ? », « Je l'ajoute au
  document à faire ? ») et attendre son accord ; jamais d'office, jamais pour
  une question de circonstance.
- Un point de `docs/A-FAIRE.md` dit qui peut le faire ; un point traité se barre
  avec sa date.
- Après une modification : `node scripts/md-en-page.mjs docs/QUESTIONS.md
  docs/questions.html` ou `node scripts/md-en-page.mjs docs/A-FAIRE.md`, et
  vérifier que chaque lien du sommaire vise une ancre existante.
