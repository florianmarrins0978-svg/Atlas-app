-- LE VERDICT DU COMPTABLE SUR UN ACHAT ENTRÉ PAR SON TICKET — sa règle du
-- 20 décembre 2026 : « même si j'ai pas de banque reliée, le dossier comptable
-- doit pouvoir se remplir manuellement » (`docs/dossier-sans-banque.md`).
--
-- Depuis la 0245, un ticket entre au dossier par lui-même, sans ligne de
-- banque. Son comptable le valide ou le rejette comme une ligne : le verdict
-- vise alors le ticket (`achat_id`), et plus une ligne (`mouvement_id`).
-- Un verdict vise l'un OU l'autre, jamais les deux, jamais aucun.
--
-- **EXPAND SEUL.** Une colonne nullable, une contrainte NOT NULL relâchée,
-- deux contraintes neuves ; aucune ligne lue ni réécrite, donc aucune question
-- de RLS (`verdicts_comptable` est sous FORCE RLS, 0145). Le code d'avant
-- pose toujours `mouvement_id` et ne connaît pas `achat_id` : ses verdicts
-- tiennent la règle.
--
-- **La règle « l'un ou l'autre » est `NOT VALID`, et c'est sans risque** :
-- jusqu'ici `mouvement_id` était NOT NULL et `achat_id` n'existait pas, donc
-- toute ligne existante la tient par construction, sans qu'on la relise. Une
-- mise à jour ne touche jamais ces deux colonnes (le verdict, sa note, sa
-- date) : la revérification à chaque UPDATE ne peut pas tomber.

ALTER TABLE "verdicts_comptable" ADD COLUMN IF NOT EXISTS "achat_id" uuid;
ALTER TABLE "verdicts_comptable" ALTER COLUMN "mouvement_id" DROP NOT NULL;

DO $$
BEGIN
  -- Le ticket d'une autre entreprise est refusé par la clé double, comme la
  -- ligne (0143 a posé l'unicité (id, entreprise_id) sur `achats_tva`).
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'verdicts_comptable_achat_fk' AND conrelid = '"verdicts_comptable"'::regclass) THEN
    ALTER TABLE "verdicts_comptable"
      ADD CONSTRAINT "verdicts_comptable_achat_fk" FOREIGN KEY ("achat_id", "entreprise_id")
        REFERENCES "achats_tva"("id", "entreprise_id") ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'verdicts_comptable_une_entree' AND conrelid = '"verdicts_comptable"'::regclass) THEN
    ALTER TABLE "verdicts_comptable"
      ADD CONSTRAINT "verdicts_comptable_une_entree"
        CHECK (num_nonnulls("mouvement_id", "achat_id") = 1) NOT VALID;
  END IF;
  -- UN verdict par ticket et par dossier, comme pour une ligne (0145).
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'verdicts_comptable_achat_uk' AND conrelid = '"verdicts_comptable"'::regclass) THEN
    ALTER TABLE "verdicts_comptable"
      ADD CONSTRAINT "verdicts_comptable_achat_uk" UNIQUE ("dossier_id", "achat_id");
  END IF;
END $$;
