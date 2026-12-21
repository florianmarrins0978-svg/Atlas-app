-- UN RÈGLEMENT RETIRÉ APRÈS L'ARRÊT DU DOSSIER QUI L'A RANGÉ s'annule au
-- dossier suivant, daté du jour du retrait : sa décision du 15 décembre 2026
-- (« on suit ta recommandation »). Jusque-là, le FEC arrêté gardait le
-- règlement et le suivant n'en savait rien : le client restait quitte chez son
-- comptable, l'argent au compte du moyen, et la TVA due.
--
-- Refait le 21 décembre 2026 sur la règle de `main` : le règlement noté est la
-- seule source d'un encaissement, et il entre au compte de son moyen
-- (`cleDuMoyen`, `src/lib/dossier-du-comptable.ts`). Sa première version
-- (0237 du 15 décembre, jamais passée sur `main`) supposait l'ancienne règle,
-- où seule la ligne de la banque écrivait un virement.
--
-- =========================================================================
-- Pourquoi une TABLE d'écritures, et non un calcul au moment de composer
-- =========================================================================
--
-- Un dossier arrêté ne change plus, et ce que le suivant doit corriger est ce
-- que l'ARRÊTÉ a écrit, pas ce que la base dit aujourd'hui. Au moment du
-- retrait, on sait encore ce qui avait été rangé (le règlement, sa ligne de
-- banque, la TVA qu'il rendait due) ; trois gestes plus tard, plus rien ne le
-- dit. L'annulation s'écrit donc au geste, une fois, et le dossier qui la
-- reçoit est celui de sa saisie (`dansLeDossier`), comme toute saisie tardive.
--
-- Aucun UPDATE ni DELETE n'est accordé : une écriture comptable ne se réécrit
-- pas. « Remettre » ne l'efface pas, il fait rentrer le règlement au dossier
-- en cours, où les deux s'annulent.
--
-- **EXPAND SEUL** pour les deux premières parties : une table neuve et une
-- colonne vide. Aucune ligne existante n'est lue ni réécrite, la RLS n'a rien
-- à franchir. Le code d'avant ne les connaît pas et tourne tel quel.

CREATE TABLE IF NOT EXISTS "ecritures_correctives" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "entreprise_id" uuid NOT NULL REFERENCES "entreprises"("id") ON DELETE CASCADE,
  -- Le règlement retiré : sa trace est dans `reglements_retires` sous le même
  -- identifiant tant qu'il n'est pas remis. Sans clé étrangère : remis, il
  -- quitte la trace, et l'annulation reste.
  "reglement_id" uuid NOT NULL,
  "facture_id" uuid NOT NULL,
  -- Le numéro, le client, le moyen tels que l'écriture les imprime : une
  -- trace ne change pas si la fiche du client change.
  "facture_numero" text NOT NULL,
  "client" text NOT NULL,
  "moyen" text CHECK ("moyen" IN ('virement', 'cheque', 'especes', 'carte', 'avance_immediate', 'autre')),
  "numero" text,
  -- Le compte où l'argent se trouve maintenant, et d'où l'annulation le
  -- reprend (`annulationDuReglement`) : celui du moyen, ou le compte d'attente
  -- quand une ligne de banque d'un dossier arrêté l'a apporté.
  "compte" text NOT NULL CHECK ("compte" IN ('banque', 'chequesAEncaisser', 'cartesAEncaisser', 'caisse', 'aClasser')),
  -- Le compte qui reprend l'argent à la place du client : quand seule une
  -- ligne de banque rangée avait écrit le règlement, et n'en avait écrit que
  -- la remise depuis le compte de son moyen. Vide : le client redoit.
  "reprise" text CHECK ("reprise" IN ('banque', 'chequesAEncaisser', 'cartesAEncaisser', 'caisse', 'aClasser')),
  "montant" numeric(12, 2) NOT NULL CHECK ("montant" > 0),
  -- La TVA que le règlement rendait due aux encaissements (`partsDesReglements`),
  -- calculée avant qu'il parte.
  "tva" numeric(12, 2) NOT NULL CHECK ("tva" >= 0),
  -- Le jour du geste, celui du patron : l'écriture en porte la date.
  "jour" date NOT NULL DEFAULT ((now() AT TIME ZONE 'Europe/Paris')::date),
  "saisie_le" timestamptz NOT NULL DEFAULT now(),
  -- Ce que l'arrêté avait rangé : la caisse d'un dossier d'avant en repart.
  "jour_d_origine" date NOT NULL,
  "saisie_d_origine" timestamptz NOT NULL,
  -- Le virement dont la ligne l'avait apporté : un « oui » sur une ligne
  -- figée ne passe que si son argent attend au compte d'attente.
  "virement_id" uuid,
  "faite_par" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  CONSTRAINT "ecritures_correctives_facture_entreprise_fk"
    FOREIGN KEY ("facture_id", "entreprise_id") REFERENCES "factures"("id", "entreprise_id"),
  -- Le compte d'attente ne reprend que l'argent d'une ligne de banque, ou un
  -- règlement dont le moyen n'a pas été dit (il y était entré).
  CONSTRAINT "ecritures_correctives_attente_a_sa_raison"
    CHECK ("compte" <> 'aClasser' OR "virement_id" IS NOT NULL OR "moyen" IS NULL OR "moyen" = 'autre'),
  -- Une remise reprise n'a rendu aucune TVA due, et c'est sa ligne de banque
  -- qui en attend l'argent.
  CONSTRAINT "ecritures_correctives_reprise_d_une_ligne"
    CHECK ("reprise" IS NULL OR ("compte" = 'aClasser' AND "tva" = 0 AND "virement_id" IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS "ecritures_correctives_saisie_idx" ON "ecritures_correctives" ("entreprise_id", "saisie_le");
CREATE INDEX IF NOT EXISTS "ecritures_correctives_virement_idx" ON "ecritures_correctives" ("entreprise_id", "virement_id") WHERE "virement_id" IS NOT NULL;

ALTER TABLE "ecritures_correctives" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ecritures_correctives" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "ecritures_correctives_isolation" ON "ecritures_correctives";
CREATE POLICY "ecritures_correctives_isolation" ON "ecritures_correctives"
  USING ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid)
  WITH CHECK ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid);
GRANT SELECT, INSERT ON "ecritures_correctives" TO atlas_app;

-- Le virement dont la ligne apportait un règlement retiré : « Remettre » le
-- lui rend. Sans clé étrangère : un virement disparu (l'entreprise effacée)
-- laisse la trace intacte, et la remise se fait sans lui.
ALTER TABLE "reglements_retires" ADD COLUMN IF NOT EXISTS "virement_id" uuid;

-- =========================================================================
-- Un règlement qui part rend TOUJOURS son virement (0238 le faisait pour un
-- brouillon et un chantier seulement)
-- =========================================================================
--
-- Sur une facture émise, le virement restait « confirmé » sans règlement : la
-- ligne créditait alors le client de tout son montant (`surplusDeLaLigne`).
-- « Remettre » rendait le règlement sans le lui relier, et la banque comptait
-- deux fois le même argent : le règlement remis au 512, et la ligne encore au
-- 512 pour le client. Le patron qui retire un règlement dit que cet argent ne
-- paie pas cette facture : ce qu'il paie redevient une question, quelle que
-- soit la porte (la croix de Ma TVA, « Annuler » sur un virement, le rond d'un
-- acompte). « Remettre » le relie de nouveau (`remettrePaiement`).
--
-- Une fonction remplacée, aucune ligne lue ni réécrite par la migration. Le
-- code d'avant, sur ce schéma, voit le virement redevenir une question au
-- lieu de rester confirmé sans règlement : la ligne attend sa réponse, rien
-- ne s'écrit deux fois.
CREATE OR REPLACE FUNCTION "reglement_parti_rend_son_virement"() RETURNS trigger
  LANGUAGE plpgsql AS $$
BEGIN
  UPDATE "virements_recus"
     SET "etat" = 'nouveau', "facture_id" = NULL, "paiement_id" = NULL, "rattache" = false, "repondu_at" = NULL
   WHERE "paiement_id" = OLD."id";
  RETURN OLD;
END;
$$;
