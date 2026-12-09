-- ═══════════════════════════════════════════════════════════════════════════
-- La dictée qui a déjà fait son devis ne le refait plus
-- ═══════════════════════════════════════════════════════════════════════════
--
-- **Sa demande du 9 décembre 2026** : *« si on supprime les forfaits, qu'on
-- les lie, qu'on les délie et qu'on clique sur aperçu, que ça ne me remette
-- pas les anciennes lignes »*. Elles revenaient. La page du devis refabriquait
-- le devis depuis la dictée dès qu'il n'y avait plus AUCUNE ligne
-- (`src/lib/devis-a-preparer.ts`) : tout lier en un forfait puis retirer ce
-- forfait, ou retirer chaque ligne à la croix, ramenait la dictée entière.
--
-- Le vide ne disait pas assez : il confondait « la chaîne n'a pas tourné » et
-- « il a tout retiré ». Cette colonne range le premier fait, posé par la
-- chaîne quand elle écrit ses lignes, et remis à vide quand une dictée neuve
-- remplace l'ancienne.
--
-- Étendre seulement (`.claude/rules/deployment-safety.md`) : la colonne est
-- annulable, l'ancien code l'ignore.
-- ═══════════════════════════════════════════════════════════════════════════

ALTER TABLE "notes_vocales" ADD COLUMN IF NOT EXISTS "devis_prepare_le" timestamptz;

-- ─── Les notes d'avant : celles dont le devis porte déjà des lignes ─────────
--
-- Sans ce rattrapage, un devis d'avant cette version qu'il viderait demain
-- referait encore sa dictée. Une note dont le chantier a des lignes a fait son
-- devis (ou il l'a écrit lui-même : dans les deux cas, le vider est son choix).
--
-- `notes_vocales` et `lignes_prix` vivent sous FORCE ROW LEVEL SECURITY, et
-- `atlas_owner` n'a pas BYPASSRLS : sans cela, l'UPDATE ne voit AUCUNE ligne,
-- en silence (la panne du 13 septembre 2026, `drizzle/0087_*.sql`). `NO FORCE`
-- rend au propriétaire seul l'accès à ses tables, le temps de la transaction ;
-- `FORCE` revient à la fin.
ALTER TABLE "notes_vocales" NO FORCE ROW LEVEL SECURITY;
ALTER TABLE "lignes_prix" NO FORCE ROW LEVEL SECURITY;

UPDATE "notes_vocales" n
   SET "devis_prepare_le" = now()
 WHERE n."devis_prepare_le" IS NULL
   AND EXISTS (SELECT 1 FROM "lignes_prix" l WHERE l."chantier_id" = n."chantier_id");

-- **La preuve qu'elle a vu les lignes** : il n'en reste aucune à marquer. Une
-- migration aveugle aurait laissé ce compte entier, sans un mot.
DO $$
DECLARE restantes integer;
BEGIN
  SELECT count(*) INTO restantes
    FROM "notes_vocales" n
   WHERE n."devis_prepare_le" IS NULL
     AND EXISTS (SELECT 1 FROM "lignes_prix" l WHERE l."chantier_id" = n."chantier_id");
  IF restantes > 0 THEN
    RAISE EXCEPTION '0226 : % note(s) dont le devis a des lignes restent sans marque', restantes;
  END IF;
END $$;

ALTER TABLE "notes_vocales" FORCE ROW LEVEL SECURITY;
ALTER TABLE "lignes_prix" FORCE ROW LEVEL SECURITY;
