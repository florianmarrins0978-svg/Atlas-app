# Migrations

Importé par `CLAUDE.md` (invariants 6 et 7).

- Est une migration de données : `UPDATE`, `DELETE`, backfill, contrainte posée
  sur des lignes existantes. Une base vide la rend verte par construction.
  Modèle : `scripts/test-migration-0087-base-habitee.ts`.
- **Sous FORCE RLS, `atlas_owner` ne voit aucune ligne sans contexte** (il n'a
  pas `BYPASSRLS`) : un `UPDATE` touche zéro ligne, sans erreur. Avant d'en
  écrire un : `grep -rn "FORCE ROW LEVEL SECURITY" drizzle/ | grep <la_table>`.
  Si oui, boucler par entreprise avec `set_config('app.entreprise_id', …)`
  (modèle : `drizzle/0037_mr_plutot_que_monsieur.sql`), ou `NO FORCE` puis
  `FORCE` rendu à la fin (modèle : `drizzle/0087_diagnostic_refus_par_cle.sql`) ;
  et compter ce qui a été touché (`GET DIAGNOSTICS`). Jamais
  `DISABLE ROW LEVEL SECURITY`.
- `entreprises` aussi, depuis son verrou (`ARCHITECTURE.md` §779) : `atlas_owner` en lit la liste sans
  contexte (pour boucler), mais n'y écrit qu'avec. Le code parcourt les
  entreprises par `lireChaqueEntreprise` (`src/server/db/chaque-entreprise.ts`).
- Une migration qui n'est jamais passée se corrige dans son propre fichier.
- Une migration ne suppose jamais le contenu d'une base ; une ligne qu'on ne
  sait pas convertir reçoit « non enregistré », jamais une valeur plausible.
