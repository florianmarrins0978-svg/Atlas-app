-- LES RELANCES DE LA FACTURE CAUSE QUI ATTEND (sa réponse du 28 décembre
-- 2026 : « Je choisis à et à », la A de la planche
-- `appli/soignee/factures-cause.html`) : un e-mail trois jours après le
-- paiement, puis une semaine plus tard, puis le même jour de chaque mois, tant
-- qu'elle attend le SIRET ou l'adresse de l'artisan ; un seul quand le
-- registre répond qu'il ne connaît pas son SIRET (`src/lib/relances-facture-cause.ts`).
--
-- Une ligne par relance partie, pour qu'aucune ne parte deux fois et que
-- l'écran de l'éditeur dise « Relancé le 9, puis le 16 décembre ».
--
-- **Ce que la table refuse, et pourquoi** :
--
--   · (`entreprise_id`, `cle`) unique : la clé dit le palier (« manque »
--     et son jour) ou le SIRET que le registre ne connaît pas ; deux réveils
--     qui se croisent n'envoient qu'un e-mail, le second ne pose pas sa ligne ;
--   · ni UPDATE : une relance partie ne change plus. Une ligne se retire
--     (DELETE) quand son e-mail n'est pas parti, pour que l'heure suivante
--     la refasse ;
--   · `entreprise_id` en CASCADE : ce n'est qu'un journal des e-mails. « Les
--     effacer » le garde avec la file qu'il relance (`TABLES_QUI_RESTENT`,
--     `src/server/repositories/fermeture-compte.ts`) : effacé sans elle, les
--     relances repartiraient du début.
--
-- **Sous RLS** comme le reste : le réveil de chaque heure pose le contexte
-- depuis la liste des entreprises (`lireChaqueEntreprise`).
--
-- **EXPAND SEUL** : une table neuve, aucune ligne existante lue ni écrite.

CREATE TABLE IF NOT EXISTS "relances_factures_atlas" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "entreprise_id" uuid NOT NULL REFERENCES "entreprises"("id") ON DELETE CASCADE,
  "cle" text NOT NULL CHECK (length("cle") BETWEEN 1 AND 80),
  "envoyee_le" date NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT "relances_factures_atlas_cle_uk" UNIQUE ("entreprise_id", "cle")
);

ALTER TABLE "relances_factures_atlas" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "relances_factures_atlas" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "relances_factures_atlas_isolation" ON "relances_factures_atlas";
CREATE POLICY "relances_factures_atlas_isolation" ON "relances_factures_atlas"
  USING ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid)
  WITH CHECK ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid);

-- Les droits par défaut donnent tout à `atlas_app` (0081) : on retire, puis on
-- rend lire, noter une relance, et la retirer quand son e-mail n'est pas parti.
REVOKE ALL ON "relances_factures_atlas" FROM atlas_app;
GRANT SELECT, INSERT, DELETE ON "relances_factures_atlas" TO atlas_app;
