-- LE LOGO À SA PLACE (sa planche du 8 décembre 2026, `appli/logo-a-sa-place.html`,
-- codée sur son « coder cette planche-là » du 9).
--
-- Le logo d'en-tête se glisse, grandit, tourne et pâlit. Sa place s'écrit en
-- points depuis le haut gauche de la page, relue contre une liste fermée
-- (`lirePlaces`, `src/lib/places-du-papier.ts`) : jamais du HTML, jamais une
-- clé inconnue.
--
-- | | |
-- |---|---|
-- | `entreprises.doc_places` | son réglage vivant, comme l'allure (0063) |
-- | `factures.doc_places` | la place FIGÉE à l'émission, comme l'allure (0074) |
--
-- **NULL veut dire « comme aujourd'hui »**, des deux côtés, et sans
-- ambiguïté : sur `entreprises`, c'est la place du jour écrite vide (comme
-- l'allure par défaut) ; sur une facture, c'est celle que toute facture émise
-- avant ce lot portait, puisque le logo n'avait alors qu'une place. Aucun
-- repli à prévoir, contrairement à 0074.
--
-- Le fond de page et le texte encadré s'y ajouteront, chacun sous sa clé.
--
-- **EXPAND SEUL** : deux colonnes NULL, sans défaut. Aucune ligne n'est lue
-- ni réécrite, donc rien à voir sous FORCE RLS (`.claude/rules/migrations.md`).
-- Le déclencheur d'immuabilité des factures émises compare la ligne entière :
-- la colonne neuve y vaut NULL avant comme après, il ne voit rien changer.
-- Les droits des tables couvrent les colonnes. L'ancien code les ignore.

ALTER TABLE "entreprises" ADD COLUMN IF NOT EXISTS "doc_places" jsonb;
ALTER TABLE "factures" ADD COLUMN IF NOT EXISTS "doc_places" jsonb;

-- Un objet, ou rien. La forme fine se relit dans le code : une contrainte qui
-- la dirait ici serait une seconde écriture de la règle.
ALTER TABLE "entreprises" DROP CONSTRAINT IF EXISTS "entreprises_doc_places_ck";
ALTER TABLE "entreprises"
  ADD CONSTRAINT "entreprises_doc_places_ck"
  CHECK (doc_places IS NULL OR jsonb_typeof(doc_places) = 'object');

ALTER TABLE "factures" DROP CONSTRAINT IF EXISTS "factures_doc_places_ck";
ALTER TABLE "factures"
  ADD CONSTRAINT "factures_doc_places_ck"
  CHECK (doc_places IS NULL OR jsonb_typeof(doc_places) = 'object');
