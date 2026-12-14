-- L'ACCÈS PERMANENT DU COMPTABLE, lot A — sa demande du 14 décembre 2026,
-- *« Tu peux coder la planche aussi »* (`appli/soignee/comptable-acces.html`,
-- `appli/soignee/comptable-acces-porte.html`).
--
-- Le patron invite son comptable par son e-mail. Elle entre avec un code reçu
-- par e-mail, à chaque connexion, et trouve tous ses clients au même endroit.
-- Elle lit, elle télécharge ; rien ne se modifie. Retirer l'accès coupe tout
-- de suite.
--
-- **Le comptable n'est pas un membre de l'entreprise** et n'a pas de compte
-- `users` : son identité est son adresse. Aucune de ces tables ne passe par
-- `withEntreprise`, qui exige une adhésion. La transaction du comptable pose
-- son contexte pas à pas, comme le lien du dossier (0145) :
--
--   1. `app.session_comptable` = l'empreinte du cookie, qui ouvre SA session ;
--   2. `app.comptable_email` = l'adresse lue sur cette session, qui ouvre SES
--      accès encore valables, et eux seuls ;
--   3. `app.entreprise_id` = l'entreprise lue sur un de ces accès : le reste se
--      lit sous l'isolation ordinaire. Jamais une entreprise venue du navigateur.
--
-- **EXPAND SEUL** : quatre tables neuves, rien d'existant ne change.

-- ─── Les accès, un par comptable et par entreprise ──────────────────────────
CREATE TABLE IF NOT EXISTS "acces_comptables" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "entreprise_id" uuid NOT NULL REFERENCES "entreprises"("id") ON DELETE CASCADE,
  -- En minuscules, toujours : c'est la clé qui relie ses clients entre eux.
  "email" text NOT NULL CHECK ("email" = lower("email") AND length("email") BETWEEN 3 AND 254 AND position('@' IN "email") > 1),
  "nom" text NOT NULL CHECK (length("nom") BETWEEN 1 AND 120),
  "invite_par" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "invite_le" timestamptz NOT NULL DEFAULT now(),
  -- Retirer ne supprime pas : le journal garde qui a téléchargé quoi.
  "retire_le" timestamptz,
  "retire_par" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  CONSTRAINT "acces_comptables_id_entreprise_uk" UNIQUE ("id", "entreprise_id")
);
-- Une adresse n'a qu'un accès vivant par entreprise ; retirée, elle se réinvite.
CREATE UNIQUE INDEX IF NOT EXISTS "acces_comptables_vivant_uk" ON "acces_comptables" ("entreprise_id", "email") WHERE "retire_le" IS NULL;
CREATE INDEX IF NOT EXISTS "acces_comptables_email_idx" ON "acces_comptables" ("email") WHERE "retire_le" IS NULL;

ALTER TABLE "acces_comptables" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "acces_comptables" FORCE ROW LEVEL SECURITY;
CREATE POLICY "acces_comptables_isolation" ON "acces_comptables"
  USING ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid)
  WITH CHECK ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid);
-- Le comptable lit SES accès, et seulement ceux qui n'ont pas été retirés :
-- c'est ce `retire_le IS NULL` qui coupe tout à l'instant du retrait.
CREATE POLICY "acces_comptables_lecture_par_le_comptable" ON "acces_comptables"
  FOR SELECT
  USING ("retire_le" IS NULL AND "email" = NULLIF(current_setting('app.comptable_email', true), ''));
-- Un accès ne se réécrit pas : seul le retrait se pose. Les privilèges par
-- défaut donnent les quatre droits (0081) ; on les reprend, puis on rend
-- l'écriture des deux seules colonnes du retrait.
GRANT SELECT, INSERT ON "acces_comptables" TO atlas_app;
REVOKE UPDATE, DELETE ON "acces_comptables" FROM atlas_app;
GRANT UPDATE ("retire_le", "retire_par") ON "acces_comptables" TO atlas_app;

-- ─── Le code de connexion, un par adresse ───────────────────────────────────
-- Les règles sont celles du code qui prouve une adresse (0091,
-- `src/lib/code-verification.ts`) : six chiffres, un quart d'heure, cinq
-- essais, trois envois par quart d'heure. **Jamais le code en clair** : un
-- HMAC avec le secret de session et l'adresse dans le message.
CREATE TABLE IF NOT EXISTS "codes_comptables" (
  "email" text PRIMARY KEY CHECK ("email" = lower("email")),
  "empreinte" text NOT NULL CHECK (length("empreinte") = 64),
  "expire_le" timestamptz NOT NULL,
  "essais" integer NOT NULL DEFAULT 0,
  "envois" integer NOT NULL DEFAULT 1,
  "dernier_envoi" timestamptz NOT NULL DEFAULT now(),
  "cree_le" timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE "codes_comptables" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "codes_comptables" FORCE ROW LEVEL SECURITY;
CREATE POLICY "codes_comptables_par_adresse" ON "codes_comptables"
  USING ("email" = NULLIF(current_setting('app.comptable_email', true), ''))
  WITH CHECK ("email" = NULLIF(current_setting('app.comptable_email', true), ''));
-- DELETE : le code juste s'efface. Ce n'est pas une preuve, c'est une porte.
GRANT SELECT, INSERT, UPDATE, DELETE ON "codes_comptables" TO atlas_app;

-- ─── Les sessions du comptable ──────────────────────────────────────────────
-- **La base ne garde que l'empreinte du jeton** (SHA-256 de 32 octets tirés au
-- hasard, comme le lien du dossier) : lue par-dessus l'épaule, elle n'ouvre rien.
CREATE TABLE IF NOT EXISTS "sessions_comptables" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "email" text NOT NULL CHECK ("email" = lower("email")),
  "jeton_empreinte" text NOT NULL UNIQUE CHECK (length("jeton_empreinte") = 64),
  "ouverte_le" timestamptz NOT NULL DEFAULT now(),
  -- **Aucune échéance** : sa décision du 14 décembre 2026, « tout le temps,
  -- sans limite ». Une session ne finit qu'à la déconnexion ; le retrait d'un
  -- accès, lui, coupe à l'instant par la politique des accès.
  "fermee_le" timestamptz
);
CREATE INDEX IF NOT EXISTS "sessions_comptables_email_idx" ON "sessions_comptables" ("email");
ALTER TABLE "sessions_comptables" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "sessions_comptables" FORCE ROW LEVEL SECURITY;
-- S'ouvre au code juste, pour l'adresse que le code a prouvée.
CREATE POLICY "sessions_comptables_ouverture" ON "sessions_comptables"
  FOR INSERT
  WITH CHECK ("email" = NULLIF(current_setting('app.comptable_email', true), ''));
-- Se lit et se ferme par l'empreinte EXACTE de son jeton.
CREATE POLICY "sessions_comptables_par_jeton" ON "sessions_comptables"
  FOR SELECT
  USING ("jeton_empreinte" = NULLIF(current_setting('app.session_comptable', true), ''));
CREATE POLICY "sessions_comptables_fermeture" ON "sessions_comptables"
  FOR UPDATE
  USING ("jeton_empreinte" = NULLIF(current_setting('app.session_comptable', true), ''))
  WITH CHECK ("jeton_empreinte" = NULLIF(current_setting('app.session_comptable', true), ''));
-- Le ménage : à chaque connexion, ses sessions finies s'effacent. Une session
-- vivante ne s'efface jamais par cette porte. **Le DELETE a aussi besoin de
-- VOIR la ligne** (un `WHERE` applique la politique de lecture) : sans cette
-- seconde lecture, il ne toucherait aucune ligne, sans une erreur.
CREATE POLICY "sessions_comptables_finies_par_adresse" ON "sessions_comptables"
  FOR SELECT
  USING ("email" = NULLIF(current_setting('app.comptable_email', true), '') AND "fermee_le" IS NOT NULL);
CREATE POLICY "sessions_comptables_menage" ON "sessions_comptables"
  FOR DELETE
  USING ("email" = NULLIF(current_setting('app.comptable_email', true), '') AND "fermee_le" IS NOT NULL);
GRANT SELECT, INSERT, DELETE ON "sessions_comptables" TO atlas_app;
REVOKE UPDATE ON "sessions_comptables" FROM atlas_app;
GRANT UPDATE ("fermee_le") ON "sessions_comptables" TO atlas_app;

-- ─── Le journal : qui, quoi, quand ──────────────────────────────────────────
-- Le patron lit chaque connexion et chaque fichier téléchargé. Il s'écrit sous
-- l'entreprise de l'accès, posée par le code juste avant : l'isolation ordinaire.
CREATE TABLE IF NOT EXISTS "journal_comptable" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "entreprise_id" uuid NOT NULL REFERENCES "entreprises"("id") ON DELETE CASCADE,
  "acces_id" uuid NOT NULL,
  "quoi" text NOT NULL CHECK ("quoi" IN ('connexion', 'telechargement')),
  "fichier" text CHECK ("fichier" IS NULL OR length("fichier") <= 200),
  "le" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT "journal_comptable_acces_fk" FOREIGN KEY ("acces_id", "entreprise_id")
    REFERENCES "acces_comptables"("id", "entreprise_id") ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS "journal_comptable_entreprise_idx" ON "journal_comptable" ("entreprise_id", "le" DESC);
ALTER TABLE "journal_comptable" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "journal_comptable" FORCE ROW LEVEL SECURITY;
CREATE POLICY "journal_comptable_isolation" ON "journal_comptable"
  USING ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid)
  WITH CHECK ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid);
-- Un journal ne se réécrit pas et ne s'efface pas.
GRANT SELECT, INSERT ON "journal_comptable" TO atlas_app;
REVOKE UPDATE, DELETE ON "journal_comptable" FROM atlas_app;

COMMENT ON TABLE "acces_comptables" IS 'Les comptables invités par le patron, par leur e-mail, une ligne par entreprise (14 décembre 2026).';
COMMENT ON TABLE "codes_comptables" IS 'Le code de connexion du comptable, par empreinte HMAC (14 décembre 2026).';
COMMENT ON TABLE "sessions_comptables" IS 'Les sessions du comptable, par empreinte de jeton (14 décembre 2026).';
COMMENT ON TABLE "journal_comptable" IS 'Chaque connexion et chaque fichier téléchargé par le comptable (14 décembre 2026).';
