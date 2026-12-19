-- L'ACOMPTE SE COCHE QUAND IL EST REÇU — sa demande du 17 décembre 2026,
-- planche `appli/soignee/facture-acompte-a-cocher.html` (la feuille A,
-- choisie le 19 décembre) :
--
--   « il faudrait que l'acompte soit décoché par défaut ! mais facilement
--   recochable, si il a été payé ou si un virement a été reçu que l'appli
--   capte que c'est sur ce devis une fois que l'utilisateur l'a accepté il se
--   remet automatiquement »
--
-- Un règlement reçu ne disait pas QUEL acompte du devis il était : son nom
-- se déduisait de sa place dans la liste (`nomAcompte`, le premier « Acompte
-- 30 % », le deuxième « Acompte 50 % »). Décocher le premier de deux
-- acomptes aurait donné au second le nom et le rang du premier. Le lien
-- s'écrit donc :
--
--   paiements_facture.acompte_rang : le rang de l'acompte du devis que ce
--     règlement EST (1 à la signature, 2 à mi-parcours, 3 à l'avancement).
--     NULL : un règlement qui n'est pas un acompte du devis (le solde, des
--     arrhes, ce que « Règlement reçu » pose).
--   reglements_retires.acompte_rang : le même, gardé avec la trace d'un
--     règlement retiré, pour que « Remettre » le rende tel qu'il était.
--   virements_recus.acompte_devis_id : l'acompte du devis auquel le patron a
--     dit OUI pour ce virement. Avant que la facture existe, c'est la seule
--     place où ce oui s'écrit ; à la naissance de la facture, il y devient un
--     règlement coché (`terminerChantier`).
--
-- **La reprise (une migration de données, `.claude/rules/migrations.md`).**
-- Les règlements déjà là reçoivent le rang que l'écran et le papier leur
-- donnaient : le i-ème règlement de la facture, dans l'ordre de
-- `lireReglements` (date, puis instant d'écriture), sans libellé écrit et
-- sans être le solde, était nommé d'après le i-ème acompte du devis. Ses
-- noms ne changent donc ni à l'écran ni sur un papier déjà parti. Un
-- règlement à qui il a écrit un nom (« Arrhes ») n'a jamais été nommé
-- d'après le devis : on ne sait pas s'il était l'acompte, il reste à NULL.
-- Les règlements retirés restent à NULL : rien ne les nommait.
--
-- `paiements_facture` est sous FORCE RLS (0045) et `atlas_owner` n'a pas
-- BYPASSRLS : sans contexte, l'UPDATE ne verrait aucune ligne, sans un mot.
-- On boucle par entreprise en posant `app.entreprise_id` (modèle 0037), et
-- on compte. L'UPDATE ne touche que `acompte_rang`, que le déclencheur du
-- journal des paiements (0202) ne suit pas : aucune ligne de journal.

ALTER TABLE "paiements_facture" ADD COLUMN IF NOT EXISTS "acompte_rang" smallint;
ALTER TABLE "reglements_retires" ADD COLUMN IF NOT EXISTS "acompte_rang" smallint;

-- Chaque garde regarde la contrainte DE SA TABLE (`conrelid`) : un nom seul
-- se trouverait dans un autre schéma de la même base, et la contrainte ne
-- serait jamais posée là où la migration tourne.

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'paiements_facture_acompte_rang_connu' AND conrelid = '"paiements_facture"'::regclass) THEN
    ALTER TABLE "paiements_facture" ADD CONSTRAINT "paiements_facture_acompte_rang_connu"
      CHECK ("acompte_rang" IS NULL OR "acompte_rang" BETWEEN 1 AND 3);
  END IF;
END $$;

DO $$
DECLARE
  ent record;
  touches integer;
  total integer := 0;
BEGIN
  FOR ent IN SELECT id FROM entreprises LOOP
    PERFORM set_config('app.entreprise_id', ent.id::text, true);

    WITH places AS (
      SELECT p.id, p.facture_id,
             row_number() OVER (PARTITION BY p.facture_id ORDER BY p.date_paiement, p.created_at) AS place
        FROM paiements_facture p
    ), acomptes AS (
      SELECT f.id AS facture_id, a.rang,
             row_number() OVER (PARTITION BY f.id ORDER BY a.rang) AS place
        FROM factures f
        JOIN acomptes_devis a ON a.devis_id = f.devis_id
    )
    UPDATE paiements_facture p
       SET acompte_rang = ac.rang
      FROM places pl
      JOIN acomptes ac ON ac.facture_id = pl.facture_id AND ac.place = pl.place
     WHERE pl.id = p.id
       AND p.acompte_rang IS NULL
       AND NOT p.solde
       AND NULLIF(btrim(p.libelle), '') IS NULL;

    GET DIAGNOSTICS touches = ROW_COUNT;
    total := total + touches;
  END LOOP;

  PERFORM set_config('app.entreprise_id', '', true);
  RAISE NOTICE 'Règlements reliés à leur acompte du devis : %', total;
END $$;

-- Un acompte du devis ne se coche qu'une fois sur sa facture : deux appuis
-- partis ensemble ne noteront jamais deux fois le même acompte.
CREATE UNIQUE INDEX IF NOT EXISTS "paiements_facture_acompte_unique"
  ON "paiements_facture" ("facture_id", "acompte_rang")
  WHERE "acompte_rang" IS NOT NULL;

-- Le lien du virement vers l'acompte, dans l'entreprise (modèle 0149, 0158) :
-- une écriture qui recevrait l'acompte d'une autre entreprise est refusée par
-- la base. L'acompte effacé (son devis effacé) délie le virement.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'acomptes_devis_id_entreprise_unique' AND conrelid = '"acomptes_devis"'::regclass) THEN
    ALTER TABLE "acomptes_devis" ADD CONSTRAINT "acomptes_devis_id_entreprise_unique" UNIQUE ("id", "entreprise_id");
  END IF;
END $$;

ALTER TABLE "virements_recus" ADD COLUMN IF NOT EXISTS "acompte_devis_id" uuid;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'virements_recus_acompte_devis_id_meme_entreprise' AND conrelid = '"virements_recus"'::regclass) THEN
    ALTER TABLE "virements_recus" ADD CONSTRAINT "virements_recus_acompte_devis_id_meme_entreprise"
      FOREIGN KEY ("acompte_devis_id", "entreprise_id") REFERENCES "acomptes_devis" ("id", "entreprise_id")
      ON DELETE SET NULL ("acompte_devis_id");
  END IF;
END $$;

-- Un « oui » dit ce que le virement paie : une facture, ou l'acompte d'un
-- devis dont la facture n'existe pas encore. La contrainte de 0140 n'admettait
-- que la facture ; elle s'élargit, elle ne s'efface pas. Aucune ligne déjà là
-- ne la viole : elle est plus large que l'ancienne.
ALTER TABLE "virements_recus" DROP CONSTRAINT IF EXISTS "virements_recus_oui_a_une_facture";
ALTER TABLE "virements_recus" ADD CONSTRAINT "virements_recus_oui_a_une_facture"
  CHECK ("etat" <> 'confirme' OR "facture_id" IS NOT NULL OR "acompte_devis_id" IS NOT NULL);

-- Un acompte ne se reçoit qu'une fois par la banque : deux virements acceptés
-- sur deux téléphones ne le paieront jamais deux fois (`confirmerAcompte`
-- verrouille l'acompte, l'index est la dernière défense).
CREATE UNIQUE INDEX IF NOT EXISTS "virements_recus_acompte_unique"
  ON "virements_recus" ("acompte_devis_id")
  WHERE "etat" = 'confirme' AND "acompte_devis_id" IS NOT NULL;

-- L'acompte effacé rend son virement à la question, s'il n'est encore sur
-- aucune facture. Son devis part avec les données d'un client, ou le compte
-- s'efface table après table, `acomptes_devis` avant `virements_recus` : la
-- clé mettrait `acompte_devis_id` à NULL sur un virement confirmé sans
-- facture, la contrainte ci-dessus refuserait (23514), et l'effacement
-- entier s'annulerait. Le virement redevient ce qu'il était avant le « oui ».
CREATE OR REPLACE FUNCTION "acompte_efface_rend_son_virement"() RETURNS trigger
  LANGUAGE plpgsql AS $$
BEGIN
  UPDATE "virements_recus"
     SET "etat" = 'nouveau', "acompte_devis_id" = NULL, "repondu_at" = NULL
   WHERE "acompte_devis_id" = OLD."id" AND "facture_id" IS NULL;
  RETURN OLD;
END;
$$;
DROP TRIGGER IF EXISTS "acompte_efface_rend_son_virement" ON "acomptes_devis";
CREATE TRIGGER "acompte_efface_rend_son_virement"
  BEFORE DELETE ON "acomptes_devis"
  FOR EACH ROW EXECUTE FUNCTION "acompte_efface_rend_son_virement"();
