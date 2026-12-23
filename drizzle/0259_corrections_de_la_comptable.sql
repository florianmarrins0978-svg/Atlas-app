-- LA COMPTABLE CORRIGE ELLE-MÊME une ligne d'un dossier arrêté, et Cause
-- retient ce qu'elle a choisi. Sa demande du 23 décembre 2026 : *« est-ce que
-- via le compte du comptable, elle peut […] cliquer sur les lignes pour
-- modifier les intitulés ou les chiffres […] qu'elle puisse également le
-- sauvegarder pour que les prochaines fois, le dossier se remplisse avec ces
-- intitulés »* ; ses choix du même jour sur la planche : « A » et « A ».
--
-- =========================================================================
-- Où une correction s'écrit : dans l'arrêté tant que ses fichiers ne sont pas
-- sortis, au dossier suivant ensuite
-- =========================================================================
--
-- `sorti_le` : le premier instant où quelqu'un a emporté un fichier du dossier
-- (téléchargé, signé, suivi d'un autre arrêt). Avant lui, personne n'a
-- l'ancienne version : les fichiers se refont avec la correction, une seule
-- fois, à leur sortie. Après lui, ils ne bougent plus.
--
-- **Un dossier arrêté avant cette migration est tenu pour sorti** : rien ne dit
-- s'il l'a été, et le croire encore ici ferait diverger deux exemplaires. Le
-- DEFAULT de l'ajout le pose sur les lignes en place sans qu'un UPDATE ait à
-- les voir (FORCE RLS), puis se retire : un dossier neuf naît sans.
--
-- `dossiers_refaits` : la version refaite. L'arrêté, lui, garde ses fichiers
-- d'origine (0144, ni UPDATE ni DELETE) : la table n'en reçoit qu'une par
-- dossier, et ne se réécrit pas non plus.
--
-- **EXPAND SEUL** : deux tables neuves, cinq colonnes. Le code d'avant ne les
-- connaît pas et tourne tel quel.

ALTER TABLE "dossiers_comptables" ADD COLUMN IF NOT EXISTS "sorti_le" timestamptz DEFAULT now();
ALTER TABLE "dossiers_comptables" ALTER COLUMN "sorti_le" DROP DEFAULT;
GRANT UPDATE ("sorti_le") ON "dossiers_comptables" TO atlas_app;

CREATE TABLE IF NOT EXISTS "dossiers_refaits" (
  "dossier_id" uuid PRIMARY KEY,
  "entreprise_id" uuid NOT NULL REFERENCES "entreprises"("id") ON DELETE CASCADE,
  "fichier_cle" text NOT NULL,
  "taille_octets" integer NOT NULL,
  "empreinte" text NOT NULL,
  "excel_cle" text NOT NULL,
  "fec_cle" text NOT NULL,
  -- L'instant pris avant de relire : une correction saisie jusque-là est dans ces fichiers.
  "compose_le" timestamptz NOT NULL,
  CONSTRAINT "dossiers_refaits_dossier_fk"
    FOREIGN KEY ("dossier_id", "entreprise_id") REFERENCES "dossiers_comptables"("id", "entreprise_id") ON DELETE CASCADE
);
ALTER TABLE "dossiers_refaits" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "dossiers_refaits" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "dossiers_refaits_isolation" ON "dossiers_refaits";
CREATE POLICY "dossiers_refaits_isolation" ON "dossiers_refaits"
  USING ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid)
  WITH CHECK ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid);
GRANT SELECT, INSERT ON "dossiers_refaits" TO atlas_app;
REVOKE UPDATE, DELETE ON "dossiers_refaits" FROM atlas_app;

-- L'intitulé d'un compte, par son NUMÉRO : le FEC exige qu'un compte n'en ait
-- qu'un, et deux catégories peuvent partager un numéro.
ALTER TABLE "entreprises" ADD COLUMN IF NOT EXISTS "intitules_comptes" jsonb NOT NULL DEFAULT '{}'::jsonb;

-- La TVA que sa comptable a lue sur la pièce d'une ligne de banque dont aucun
-- achat ne porte les chiffres : une facture jointe sans que Cause en ait lu les
-- totaux. Vide : la pièce parle seule.
ALTER TABLE "mouvements_bancaires" ADD COLUMN IF NOT EXISTS "tva_lue" numeric(12, 2);

-- =========================================================================
-- « Toujours pour ce fournisseur »
-- =========================================================================
--
-- `cle` est le nom qu'on compare (`nomDeFournisseur`), `fournisseur` celui
-- qu'on montre. Une ligne corrigée en retient une (`ligne_id`) ; de deux lignes
-- qui retiennent le même nom, la dernière vaut, et la remettre comme avant rend
-- la main à l'autre. « Ne plus retenir » les efface toutes : ce qui est déjà
-- rangé ne bouge pas.
CREATE TABLE IF NOT EXISTS "categories_retenues" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "entreprise_id" uuid NOT NULL REFERENCES "entreprises"("id") ON DELETE CASCADE,
  "cle" text NOT NULL,
  "fournisseur" text NOT NULL,
  "categorie" text NOT NULL,
  -- Le nom de la comptable qui l'a demandé.
  "retenue_par" text NOT NULL,
  "retenue_le" timestamptz NOT NULL DEFAULT now(),
  -- La ligne de banque ou le ticket dont la correction l'a demandé.
  "ligne_id" uuid NOT NULL,
  CONSTRAINT "categories_retenues_ligne_uk" UNIQUE ("entreprise_id", "ligne_id")
);
CREATE INDEX IF NOT EXISTS "categories_retenues_cle_idx" ON "categories_retenues" ("entreprise_id", "cle");
ALTER TABLE "categories_retenues" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "categories_retenues" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "categories_retenues_isolation" ON "categories_retenues";
CREATE POLICY "categories_retenues_isolation" ON "categories_retenues"
  USING ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid)
  WITH CHECK ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON "categories_retenues" TO atlas_app;

-- La catégorie d'une entrée a été posée par « Toujours », personne ne l'a
-- choisie : elle suit ce que Cause retient tant que son dossier est en cours.
ALTER TABLE "achats_tva" ADD COLUMN IF NOT EXISTS "categorie_retenue" boolean NOT NULL DEFAULT false;
ALTER TABLE "mouvements_bancaires" ADD COLUMN IF NOT EXISTS "categorie_retenue" boolean NOT NULL DEFAULT false;

COMMENT ON TABLE "dossiers_refaits" IS 'La version d''un dossier arrêté refaite avant que personne n''ait emporté l''originale : une seule, jamais réécrite (23 décembre 2026).';
COMMENT ON TABLE "categories_retenues" IS '« Toujours pour ce fournisseur » : la catégorie que prendront ses prochains tickets (23 décembre 2026).';
