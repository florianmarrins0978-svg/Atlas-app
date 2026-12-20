-- LES ACOMPTES NOTÉS AU FIL DU CHANTIER — sa demande du 19 décembre 2026,
-- planche `appli/soignee/acomptes-au-fil-du-chantier.html`, choisie le même
-- jour (« Très bien code ça pas de batterie ») :
--
--   « Si c'est un chantier qui dure sur 6 mois, il faut pouvoir noter tous
--   les acomptes. Il y en aura peut-être 5 ou 6. Il faut les noter au fur et
--   à mesure. »
--
-- Un règlement ne se notait que sur une facture, et la facture ne naît qu'à
-- « Créer la facture », à la fin du chantier. Un chèque reçu au troisième
-- mois n'avait donc nulle part où s'écrire.
--
-- **Un acompte noté EST un règlement**, dans la même table, et pas une note à
-- côté : c'est de l'argent reçu, qui doit entrer au journal inaltérable des
-- paiements (0202) dès qu'il est noté. Une table à part le laisserait
-- s'effacer sans trace jusqu'à la facture, et le recopierait en règlement le
-- jour où elle naît : deux écritures pour un seul chèque.
--
--   paiements_facture.chantier_id : le chantier où il a été noté, avant sa
--     facture. À la naissance de la facture, `facture_id` se pose sur la même
--     ligne (`terminerChantier`) : le journal y écrit « modifie », la ligne ne
--     se recopie pas. NULL : un règlement noté sur une facture.
--   paiements_facture.facture_id : devient facultatif, tant que l'acompte
--     attend sa facture. L'un des deux est toujours là.
--
-- Étendre seulement (`.claude/rules/deployment-safety.md`) : une colonne
-- facultative, des contraintes relâchées, un déclencheur. Le code d'avant
-- écrit toujours une facture ; il continue de marcher sur ce schéma.
--
-- Aucune ligne existante ne change. Les contraintes posées sont plus larges
-- que celles qu'elles remplacent : aucune ligne déjà là ne peut les violer
-- (`scripts/test-migration-0238-base-habitee.ts` le joue sur deux
-- entreprises habitées).

ALTER TABLE "paiements_facture" ADD COLUMN IF NOT EXISTS "chantier_id" uuid;

-- Dans l'entreprise (modèle 0149) : une écriture qui viserait le chantier
-- d'une autre entreprise est refusée par la base. Sans `ON DELETE` : un
-- chantier ne s'efface qu'en douce (`deleted_at`), et l'effacement d'un
-- client garde un chantier qui porte de l'argent reçu (`donnees-client.ts`).
-- La fermeture d'un compte efface l'entreprise, et la cascade emporte les
-- deux dans la même instruction : `NO ACTION` ne se vérifie qu'à sa fin.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'paiements_facture_chantier_meme_entreprise' AND conrelid = '"paiements_facture"'::regclass) THEN
    ALTER TABLE "paiements_facture" ADD CONSTRAINT "paiements_facture_chantier_meme_entreprise"
      FOREIGN KEY ("chantier_id", "entreprise_id") REFERENCES "chantiers" ("id", "entreprise_id");
  END IF;
END $$;

ALTER TABLE "paiements_facture" ALTER COLUMN "facture_id" DROP NOT NULL;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'paiements_facture_sur_une_facture_ou_un_chantier' AND conrelid = '"paiements_facture"'::regclass) THEN
    ALTER TABLE "paiements_facture" ADD CONSTRAINT "paiements_facture_sur_une_facture_ou_un_chantier"
      CHECK ("facture_id" IS NOT NULL OR "chantier_id" IS NOT NULL);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "paiements_facture_chantier_idx"
  ON "paiements_facture" ("entreprise_id", "chantier_id")
  WHERE "chantier_id" IS NOT NULL;

-- Un acompte du devis ne se note qu'une fois sur son chantier, comme il ne se
-- coche qu'une fois sur sa facture (`paiements_facture_acompte_unique`).
CREATE UNIQUE INDEX IF NOT EXISTS "paiements_facture_acompte_du_chantier_unique"
  ON "paiements_facture" ("chantier_id", "acompte_rang")
  WHERE "facture_id" IS NULL AND "acompte_rang" IS NOT NULL;

-- LE « OUI » DE LA BANQUE AVANT LA FACTURE. Le virement qu'il accepte pour
-- l'acompte d'un devis dont la facture n'existe pas encore note cet acompte
-- sur son chantier, par la même porte que « Noter un acompte »
-- (`confirmerAcompte`, sa planche du 19 décembre 2026), ou se relie au
-- chèque déjà noté. Il pointe alors vers ce règlement (`paiement_id`) sans
-- facture : un « oui » dit ce que le virement paie, une facture ou un
-- règlement. Plus large que la contrainte de 0140, qu'aucune ligne déjà là ne
-- viole donc.
ALTER TABLE "virements_recus" DROP CONSTRAINT IF EXISTS "virements_recus_oui_a_une_facture";
ALTER TABLE "virements_recus" ADD CONSTRAINT "virements_recus_oui_a_une_facture"
  CHECK ("etat" <> 'confirme' OR "facture_id" IS NOT NULL OR "paiement_id" IS NOT NULL);

-- LE RÈGLEMENT QUI PART SANS TRACE REND SON VIREMENT À LA QUESTION. Sur un
-- brouillon, ou noté sur son chantier, rien n'est encore au relevé : le
-- règlement part sans ligne barrée (`retirerPaiementDans`), et le virement
-- qui l'apportait ne peut pas rester « confirmé » sur rien. La clé
-- (`ON DELETE SET NULL`) le laisserait confirmé sans règlement ; noté sur son
-- chantier, il n'a pas de facture non plus, et la contrainte ci-dessus
-- refuserait (23514). La fermeture d'un compte efface table après table, dans
-- un ordre qui ne s'écrit pas (`fermeture-compte.ts`) : la règle vit donc ici,
-- pour toutes les portes, et pas dans le seul code qui retire un règlement.
--
-- Sur une facture émise, le retrait garde sa trace (la ligne barrée de Ma
-- TVA) : son virement reste celui de cette facture. Une facture qu'on ne voit
-- plus (effacée dans la même instruction) n'a rien déclaré.
CREATE OR REPLACE FUNCTION "reglement_parti_rend_son_virement"() RETURNS trigger
  LANGUAGE plpgsql AS $$
BEGIN
  IF OLD."facture_id" IS NULL
     OR NOT EXISTS (SELECT 1 FROM "factures" WHERE "id" = OLD."facture_id" AND "statut" <> 'brouillon') THEN
    UPDATE "virements_recus"
       SET "etat" = 'nouveau', "facture_id" = NULL, "paiement_id" = NULL, "rattache" = false, "repondu_at" = NULL
     WHERE "paiement_id" = OLD."id";
  END IF;
  RETURN OLD;
END;
$$;
DROP TRIGGER IF EXISTS "reglement_parti_rend_son_virement" ON "paiements_facture";
CREATE TRIGGER "reglement_parti_rend_son_virement"
  BEFORE DELETE ON "paiements_facture"
  FOR EACH ROW EXECUTE FUNCTION "reglement_parti_rend_son_virement"();

-- LE JOURNAL. Il écrivait la facture de chaque paiement, obligatoire ; un
-- acompte noté n'en a pas encore. La colonne devient facultative (le journal
-- ne se modifie pas ligne à ligne, sa forme si).
ALTER TABLE "journal_des_paiements" ALTER COLUMN "facture_id" DROP NOT NULL;

-- L'empreinte écrit une facture absente comme un champ VIDE : `concat_ws`
-- saute un NULL, ce qui décalerait d'un cran tous les champs qui la suivent.
-- Une facture présente donne exactement le texte d'avant : les empreintes déjà
-- écrites restent justes, et `controler_journal_des_paiements` (0204), qui
-- appelle cette même fonction, les relit telles quelles. Le reste est la forme
-- de 0204, à la virgule près.
CREATE OR REPLACE FUNCTION empreinte_du_journal(
  p_avant text, p_entreprise uuid, p_rang bigint, p_geste text, p_paiement uuid, p_facture uuid,
  p_date date, p_montant numeric, p_moyen text, p_numero text, p_libelle text, p_solde boolean,
  p_origine text, p_ecrit_le timestamptz, p_ecrit_par uuid
) RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
  SELECT encode(sha256(convert_to(concat_ws('|',
    p_avant, p_entreprise::text, p_rang::text, p_geste, p_paiement::text, COALESCE(p_facture::text, ''),
    to_char(p_date, 'YYYY-MM-DD'), p_montant::text, COALESCE(p_moyen, ''),
    COALESCE(p_numero, ''), COALESCE(p_libelle, ''), CASE WHEN p_solde THEN '1' ELSE '0' END,
    p_origine, to_char(p_ecrit_le AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
    p_ecrit_par::text), 'UTF8')), 'hex')
$$;
