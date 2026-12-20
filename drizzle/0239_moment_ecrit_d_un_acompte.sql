-- ─── LE QUATRIÈME ACOMPTE, ET CEUX D'APRÈS, PORTENT SON MOT ────────────────
--
-- Sa réponse du 20 décembre 2026 sur la planche « Terminés et le quatrième »
-- (`appli/soignee/acomptes-termines-et-quatrieme.html`) : « La B », après
-- « aucune limite d'acompte » (19 décembre). Le rang nommait le moment
-- (1 signature, 2 mi-parcours, 3 avancement) et 0088 arrêtait le rang à 3,
-- faute de mot pour un quatrième. Celui d'après le troisième porte le mot
-- qu'il écrit (« à la pose des fenêtres ») ; son mot le suit quand un acompte
-- d'avant part et qu'il remonte d'un rang (`momentAcompte`).
--
-- Étendre seulement (`.claude/rules/deployment-safety.md`) : une colonne
-- nullable, et un rang qui monte au-delà de 3 à condition d'avoir son mot. Le
-- code d'avant n'écrit jamais plus de trois rangs : il passe ces contraintes.
-- Les lignes en place ont un rang de 1 à 3 et aucun mot : elles les passent
-- aussi (`scripts/test-migration-0239-base-habitee.ts`).

ALTER TABLE "acomptes_devis" ADD COLUMN IF NOT EXISTS "moment" text;

ALTER TABLE "acomptes_devis" DROP CONSTRAINT IF EXISTS "acomptes_devis_rang_connu";
ALTER TABLE "acomptes_devis" ADD CONSTRAINT "acomptes_devis_rang_connu"
  CHECK ("rang" >= 1 AND ("rang" <= 3 OR "moment" IS NOT NULL));

ALTER TABLE "acomptes_devis" DROP CONSTRAINT IF EXISTS "acomptes_devis_moment_ecrit";
ALTER TABLE "acomptes_devis" ADD CONSTRAINT "acomptes_devis_moment_ecrit"
  CHECK ("moment" IS NULL OR ("moment" = btrim("moment") AND char_length("moment") BETWEEN 1 AND 60));

COMMENT ON COLUMN "acomptes_devis"."moment" IS
  'Le moment qu''il a écrit pour un acompte d''après le troisième (« à la pose '
  'des fenêtres »), sa réponse du 20 décembre 2026. Vide, le moment est celui '
  'du rang (src/lib/acomptes-devis.ts, momentAcompte).';
