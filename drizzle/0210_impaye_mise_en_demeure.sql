-- L'IMPAYÉ : MISE EN DEMEURE, PUIS QUINZE JOURS (conditions générales,
-- version 5, articles 12 et 14.5 ; contre-audit du 30 novembre 2026,
-- `docs/contre-audit-cgu-v4.md`). Les règles sont dans `src/lib/impaye.ts`.
--
-- Deux dates sur l'abonnement, et rien d'autre :
--
--   · `impaye_depuis` : le premier refus de paiement rapporté par le
--     prestataire. Posée par le crochet quand l'abonnement passe en `impaye`,
--     gardée tant qu'il le reste, effacée par un paiement réussi ;
--   · `mise_en_demeure_le` : le jour où l'e-mail de mise en demeure est
--     RÉELLEMENT parti. Posée seulement sur un envoi réussi par le service
--     d'e-mail ; c'est elle, et elle seule, qui fait courir les quinze jours.
--
-- Le numéro est pris au-dessus de 0209, pris par le lot voisin « garder ses
-- factures au départ » (branche `claude/garder-ses-factures`), qui n'est pas
-- encore sur `main` : un trou ne gêne pas `run-migrations.ts`.
--
-- **EXPAND SEUL** (`.claude/rules/deployment-safety.md`) : deux colonnes
-- nullables, aucune ligne existante relue ni écrite. `abonnements` est sous
-- FORCE RLS, mais rien n'y est mis à jour ici : aucune ligne à voir, donc rien
-- à prouver sur une base habitée. Un code d'avant servi sur ce schéma les
-- ignore : aucune coupure n'a lieu tant que le code qui coupe n'est pas servi.
ALTER TABLE "abonnements" ADD COLUMN IF NOT EXISTS "impaye_depuis" timestamptz;
ALTER TABLE "abonnements" ADD COLUMN IF NOT EXISTS "mise_en_demeure_le" timestamptz;

-- Une mise en demeure suppose un impayé connu : sans lui, elle ne dirait rien.
ALTER TABLE "abonnements" DROP CONSTRAINT IF EXISTS "abonnements_mise_en_demeure_sur_impaye_ck";
ALTER TABLE "abonnements" ADD CONSTRAINT "abonnements_mise_en_demeure_sur_impaye_ck"
  CHECK (mise_en_demeure_le IS NULL OR impaye_depuis IS NOT NULL);
