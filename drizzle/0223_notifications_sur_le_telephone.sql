-- LES NOTIFICATIONS SUR LE TÉLÉPHONE.
--
-- Sa planche du 8 décembre 2026 (`appli/soignee/notifications-telephone.html`),
-- puis son « tu peux coder ça » du 9. **Aucun SMS** : sa décision du même jour.
-- Ce qui part est une notification du navigateur (Web Push), gratuite.
--
--   · `abonnements_notifications` : un appareil qui a dit oui, une ligne. Ce
--     que le navigateur rend en s'abonnant : l'adresse de son service
--     (Apple, Google…) et ses deux clés. Unique par entreprise : un même
--     téléphone, abonné deux fois, ne sonne qu'une fois ;
--   · `notifications_poussees` : la mémoire de la tournée des rappels, une
--     ligne par rappel déjà poussé. Sans elle, la tournée qui passe toutes les
--     heures ferait sonner le même devis qui tarde douze fois par jour ;
--   · `entreprises.notifications_telephone` : les types qui sonnent, un nom
--     par ligne de l'écran (`TYPES_TELEPHONE`, `src/lib/notifications-telephone.ts`).
--     Par défaut, les seules réponses de clients.
--
-- **EXPAND SEUL** : deux tables neuves et une colonne à défaut constant. Aucune
-- ligne n'est lue ni réécrite par une requête : PostgreSQL pose le défaut sur
-- les entreprises existantes en ajoutant la colonne, RLS ou pas, et le CHECK
-- ne voit donc que ce défaut. Rien d'existant ne peut changer le résultat, et
-- c'est pourquoi aucune épreuve sur base habitée n'est jouée ici
-- (`.claude/rules/migrations.md`). Le code d'avant ignore tout cela.

CREATE TABLE IF NOT EXISTS "abonnements_notifications" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "entreprise_id" uuid NOT NULL REFERENCES "entreprises"("id") ON DELETE CASCADE,
  -- Qui a dit oui sur cet appareil : son compte parti, l'appareil se tait.
  "utilisateur_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  -- La liste des services reconnus est tenue par le code
  -- (`serviceDeNotificationReconnu`) ; la base ne garde que la borne de taille.
  "endpoint" text NOT NULL CHECK (length("endpoint") BETWEEN 1 AND 2048),
  "cle_p256dh" text NOT NULL CHECK (length("cle_p256dh") BETWEEN 1 AND 200),
  "cle_auth" text NOT NULL CHECK (length("cle_auth") BETWEEN 1 AND 100),
  "cree_le" timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "abonnements_notifications_appareil_unique" UNIQUE ("entreprise_id", "endpoint")
);

ALTER TABLE "abonnements_notifications" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "abonnements_notifications" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "abonnements_notifications_isolation" ON "abonnements_notifications";
CREATE POLICY "abonnements_notifications_isolation" ON "abonnements_notifications"
  USING ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid)
  WITH CHECK ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON "abonnements_notifications" TO atlas_app;

CREATE TABLE IF NOT EXISTS "notifications_poussees" (
  "entreprise_id" uuid NOT NULL REFERENCES "entreprises"("id") ON DELETE CASCADE,
  -- « rappel-devis-sans-reponse-<chantier> », « caduc-<envoi> » : la carte
  -- de l'accueil qu'elle a fait sonner.
  "cle" text NOT NULL CHECK (length("cle") BETWEEN 1 AND 200),
  "poussee_le" timestamp with time zone NOT NULL DEFAULT now(),
  PRIMARY KEY ("entreprise_id", "cle")
);

ALTER TABLE "notifications_poussees" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "notifications_poussees" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "notifications_poussees_isolation" ON "notifications_poussees";
CREATE POLICY "notifications_poussees_isolation" ON "notifications_poussees"
  USING ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid)
  WITH CHECK ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON "notifications_poussees" TO atlas_app;

ALTER TABLE "entreprises"
  ADD COLUMN IF NOT EXISTS "notifications_telephone" text[] NOT NULL DEFAULT ARRAY['reponse-devis']::text[];

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'entreprises_notifications_telephone_connues') THEN
    ALTER TABLE "entreprises" ADD CONSTRAINT "entreprises_notifications_telephone_connues"
      CHECK ("notifications_telephone" <@ ARRAY[
        'chantier-sans-devis', 'devis-sans-reponse', 'chantier-non-facture',
        'facture-impayee', 'reponse-devis', 'devis-caduc'
      ]::text[]);
  END IF;
END $$;

COMMENT ON TABLE "abonnements_notifications" IS
  'Les appareils qui reçoivent les notifications de Cause (Web Push). Aucun SMS : sa décision du 9 décembre 2026.';
COMMENT ON TABLE "notifications_poussees" IS
  'Les rappels déjà poussés sur le téléphone : un rappel sonne une fois quand il apparaît, la facture impayée à son rythme.';
COMMENT ON COLUMN "entreprises"."notifications_telephone" IS
  'Les types qui sonnent sur le téléphone (TYPES_TELEPHONE). Par défaut, les réponses de clients.';
