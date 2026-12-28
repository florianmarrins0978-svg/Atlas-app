-- UN DEVIS REÇU RETIRÉ EMPORTE SES PRIX, ET REND CEUX QU'IL AVAIT REMPLACÉS.
-- Sa remarque du 27 décembre 2026 : *« les devis supprimés n'enlèvent pas les
-- lignes de prix ajoutées »*. Un devis déposé par erreur laissait ses prix, et
-- ce sont eux qui chiffrent ses devis.
--
-- Un prix lu sur un devis le nomme déjà (`devis_recu_id`). Ce qui manquait :
-- le prix qu'il a remplacé. `prix_avant` n'en garde que le montant, pour
-- l'écran ; rien ne disait QUELLE ligne rendre. `remplace_id` le dit,
-- posé par `remplacerPrixAchat` dans la transaction du remplacement.
--
-- **EXPAND SEUL** : une colonne vide, aucune ligne réécrite. Un remplacement
-- fait avant cette migration n'a pas de trace : son devis retiré emporte ses
-- prix sans rien rendre. Le deviner par la date ou par le nom pourrait rendre
-- la mauvaise ligne. Rejouer le fichier ne change rien.
--
-- La clé est double, comme les deux autres de `prix_achat` : un prix ne
-- remplace qu'un prix de SON entreprise, même écrit à la main
-- (`test-liens-dans-l-entreprise-db.ts`). Elle demande l'unicité de
-- (id, entreprise_id), vraie pour toute ligne qui existe puisque `id` est la
-- clé : PostgreSQL la vérifie sans regarder la RLS, et n'y trouve rien à
-- refuser (`scripts/test-migration-0273-base-habitee.ts`). À l'effacement du
-- prix remplacé, seule `remplace_id` se vide : `entreprise_id` reste.
-- Les droits de `atlas_app` sont posés sur la table entière (0132) : la colonne
-- en hérite.
ALTER TABLE "prix_achat" ADD COLUMN IF NOT EXISTS "remplace_id" uuid;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = '"prix_achat"'::regclass AND conname = 'prix_achat_id_entreprise_uk') THEN
    ALTER TABLE "prix_achat" ADD CONSTRAINT "prix_achat_id_entreprise_uk" UNIQUE ("id", "entreprise_id");
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = '"prix_achat"'::regclass AND conname = 'prix_achat_remplace_fk') THEN
    ALTER TABLE "prix_achat"
      ADD CONSTRAINT "prix_achat_remplace_fk" FOREIGN KEY ("remplace_id", "entreprise_id")
        REFERENCES "prix_achat"("id", "entreprise_id") ON DELETE SET NULL ("remplace_id");
  END IF;
END $$;
