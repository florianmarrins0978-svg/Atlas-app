-- UN RÈGLEMENT RETIRÉ APRÈS L'ARRÊT DU DOSSIER QUI L'A RANGÉ s'annule au
-- dossier suivant, daté du jour du retrait : sa décision du 15 décembre 2026.
-- Jusque-là, le FEC arrêté gardait le règlement et le suivant n'en savait
-- rien : le client restait quitte chez son comptable, et la TVA due.
--
-- =========================================================================
-- Pourquoi une TABLE d'écritures, et non un calcul au moment de composer
-- =========================================================================
--
-- Un dossier arrêté ne change plus, et ce que le suivant doit corriger est
-- ce que l'ARRÊTÉ a écrit, pas ce que la base dit aujourd'hui. Au moment du
-- retrait, on sait encore ce qui avait été rangé (le règlement, son virement,
-- la TVA qu'il rendait due) ; trois gestes plus tard, plus rien ne le dit. La
-- correction s'écrit donc au geste, une fois, et le dossier qui la reçoit est
-- celui de sa saisie (`dansLeDossier`), comme toute saisie tardive.
--
-- Aucun UPDATE ni DELETE : une écriture comptable ne se réécrit pas. Une
-- erreur se corrige par l'écriture inverse (« Remettre » en pose une).
--
-- **EXPAND SEUL** : une table neuve et une colonne vide. Aucune ligne
-- existante n'est lue ni réécrite, la RLS n'a rien à franchir. Le code d'avant
-- ne les connaît pas et tourne tel quel.

CREATE TABLE IF NOT EXISTS "ecritures_correctives" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "entreprise_id" uuid NOT NULL REFERENCES "entreprises"("id") ON DELETE CASCADE,
  -- `especes-annulees` : la caisse rend des espèces retirées ;
  -- `virement-retire` : un virement quitte la facture qu'il payait, au compte
  -- d'attente ; `virement-note` : il en sort pour la facture qu'il paie.
  "genre" text NOT NULL CHECK ("genre" IN ('especes-annulees', 'virement-retire', 'virement-note')),
  -- Le jour du geste, celui du patron : l'écriture en porte la date.
  "jour" date NOT NULL DEFAULT ((now() AT TIME ZONE 'Europe/Paris')::date),
  "saisie_le" timestamptz NOT NULL DEFAULT now(),
  "facture_id" uuid NOT NULL,
  -- Le numéro et le client tels que l'écriture les imprime : une trace ne
  -- change pas si la fiche du client change.
  "facture_numero" text NOT NULL,
  "client" text NOT NULL,
  "montant" numeric(12, 2) NOT NULL CHECK ("montant" > 0),
  -- La TVA que le règlement rendait due aux encaissements, telle qu'elle
  -- passait au FEC (zéro si elle n'y passait pas).
  "tva" numeric(12, 2) NOT NULL CHECK ("tva" >= 0),
  -- Ce qui avait été rangé : le règlement en espèces, ou la ligne de banque
  -- du virement. La caisse d'un dossier en part.
  "jour_d_origine" date NOT NULL,
  "saisie_d_origine" timestamptz,
  -- La clé du virement : ce qui le rattache à une facture ne vide le compte
  -- d'attente que s'il y a été mis.
  "cle_virement" text,
  "faite_par" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  CONSTRAINT "ecritures_correctives_facture_entreprise_fk"
    FOREIGN KEY ("facture_id", "entreprise_id") REFERENCES "factures"("id", "entreprise_id"),
  CONSTRAINT "ecritures_correctives_virement_a_sa_cle"
    CHECK (("genre" = 'especes-annulees') = ("cle_virement" IS NULL))
);

CREATE INDEX IF NOT EXISTS "ecritures_correctives_saisie_idx" ON "ecritures_correctives" ("entreprise_id", "saisie_le");

ALTER TABLE "ecritures_correctives" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ecritures_correctives" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "ecritures_correctives_isolation" ON "ecritures_correctives";
CREATE POLICY "ecritures_correctives_isolation" ON "ecritures_correctives"
  USING ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid)
  WITH CHECK ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid);
GRANT SELECT, INSERT ON "ecritures_correctives" TO atlas_app;

-- Le virement que payait un règlement retiré : « Remettre » le lui rend. Sans
-- clé étrangère : un virement disparu (l'entreprise effacée) laisse la trace
-- intacte, et la remise se fait sans lui.
ALTER TABLE "reglements_retires" ADD COLUMN IF NOT EXISTS "virement_id" uuid;
