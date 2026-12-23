-- UNE LIGNE D'UN DOSSIER ARRÊTÉ, CORRIGÉE DEPUIS, s'écrit au dossier suivant :
-- ce que l'arrêté avait écrit, ce qu'elle dit maintenant, et la différence.
-- Son go du 23 décembre 2026 (« Et 3 ok »), sur sa plainte : *« j'ai pu rentrer
-- 2 fois le même ticket »*.
--
-- Jusque-là, une ligne que son comptable rejetait se corrigeait à l'écran et
-- dans Ma TVA, et dans aucun FEC : 100 € restaient 100 € chez son comptable
-- quand le ticket en disait 10. Deux copies d'un ticket, toutes deux
-- arrêtées, y restaient deux dépenses pour toujours.
--
-- =========================================================================
-- Pourquoi une TABLE écrite au geste
-- =========================================================================
--
-- La même raison que `ecritures_correctives` (0252, les règlements retirés) :
-- un dossier arrêté se RELIT dans les données d'aujourd'hui. Une fois le
-- ticket corrigé, plus rien ne dit ce que l'arrêté avait écrit. L'avant et
-- l'après se gardent donc au geste, une fois, et le dossier qui en écrit la
-- différence est celui de sa saisie (`dansLeDossier`).
--
-- `avant` et `apres` sont l'état de la ligne tel que le FEC l'écrit
-- (`EtatEcrit`, `src/lib/rectifications.ts`) : son montant, sa TVA, sa
-- catégorie, et ce qu'elle met sur chaque compte. `apres` vide : la ligne a
-- quitté le dossier (un ticket en double, retiré).
--
-- Une trace ne se réécrit pas : l'application n'a ni DELETE, ni UPDATE, sauf sur
-- `ailleurs_le`, la réponse de son comptable « Déjà fait dans mon logiciel ».
-- « Remettre comme avant » est une correction de plus.
--
-- **EXPAND SEUL** : une table neuve et trois colonnes vides. Aucune ligne
-- existante n'est lue ni réécrite, la RLS n'a rien à franchir ; le code d'avant
-- ne les connaît pas et tourne tel quel.

CREATE TABLE IF NOT EXISTS "rectifications" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "entreprise_id" uuid NOT NULL REFERENCES "entreprises"("id") ON DELETE CASCADE,
  -- Le dossier arrêté dont une entrée change.
  "dossier_id" uuid NOT NULL,
  -- L'entrée : une ligne de banque ou un ticket entré seul, comme un verdict (0246).
  "mouvement_id" uuid,
  "achat_id" uuid,
  "avant" jsonb,
  "apres" jsonb,
  -- Le nom de son comptable quand c'est lui qui corrige ; vide : le patron.
  "comptable" text,
  -- « Déjà fait dans mon logiciel » : le dossier suivant ne l'écrit pas.
  "ailleurs_le" timestamptz,
  -- Le jour du geste, celui du patron : l'écriture en porte la date.
  "jour" date NOT NULL DEFAULT ((now() AT TIME ZONE 'Europe/Paris')::date),
  -- L'horloge, pas le début de la transaction : deux corrections d'une même
  -- ligne se suivent, et la dernière fait foi.
  "saisie_le" timestamptz NOT NULL DEFAULT clock_timestamp(),
  "faite_par" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  CONSTRAINT "rectifications_dossier_fk"
    FOREIGN KEY ("dossier_id", "entreprise_id") REFERENCES "dossiers_comptables"("id", "entreprise_id"),
  CONSTRAINT "rectifications_mouvement_fk"
    FOREIGN KEY ("mouvement_id", "entreprise_id") REFERENCES "mouvements_bancaires"("id", "entreprise_id"),
  CONSTRAINT "rectifications_achat_fk"
    FOREIGN KEY ("achat_id", "entreprise_id") REFERENCES "achats_tva"("id", "entreprise_id"),
  CONSTRAINT "rectifications_une_entree" CHECK (num_nonnulls("mouvement_id", "achat_id") = 1),
  CONSTRAINT "rectifications_un_etat" CHECK ("avant" IS NOT NULL OR "apres" IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS "rectifications_saisie_idx" ON "rectifications" ("entreprise_id", "saisie_le");

ALTER TABLE "rectifications" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "rectifications" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "rectifications_isolation" ON "rectifications";
CREATE POLICY "rectifications_isolation" ON "rectifications"
  USING ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid)
  WITH CHECK ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid);
GRANT SELECT, INSERT ON "rectifications" TO atlas_app;
REVOKE UPDATE, DELETE ON "rectifications" FROM atlas_app;
GRANT UPDATE ("ailleurs_le") ON "rectifications" TO atlas_app;

-- Ce qu'un dossier arrêté ne dit nulle part ailleurs qu'en ses fichiers : les
-- numéros de compte et le régime du jour (une ligne corrigée quitte le compte
-- où l'arrêté l'a écrite, pas celui que Réglages donne depuis), et le numéro
-- donné à chaque pièce, qu'un ticket retiré ne doit pas libérer. NULL : arrêté
-- avant ces colonnes ; les réglages et l'ordre d'aujourd'hui sont ce qu'on en sait.
ALTER TABLE "dossiers_comptables" ADD COLUMN IF NOT EXISTS "reglages" jsonb;
ALTER TABLE "dossiers_comptables" ADD COLUMN IF NOT EXISTS "pieces" jsonb;

-- Un ticket que sa ligne de banque a écrit dans un dossier arrêté, et qu'une
-- correction en détache : l'arrêté ne le porte plus, il entre au dossier de ce
-- jour-là, comme s'il venait d'être saisi. NULL : jamais détaché ainsi.
ALTER TABLE "achats_tva" ADD COLUMN IF NOT EXISTS "libere_le" timestamptz;
