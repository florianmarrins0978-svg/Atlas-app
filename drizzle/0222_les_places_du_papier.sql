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
-- **ET PLUSIEURS LOGOS** (sa demande du 9 décembre : *« faut aussi la
-- possibilité d'ajouter plusieurs logo »*). Le sien reste où il vit
-- (`entreprises.logo_storage_key`), le premier ; ceux qu'il ajoute vivent dans
-- `logos_documents`, trois au plus (`LOGOS_AU_PLUS`, tenu par le code). Leur
-- place va dans `doc_places`, sous l'identifiant de leur ligne.
--
-- **EXPAND SEUL** : deux colonnes NULL, sans défaut, et une table neuve. Aucune ligne n'est lue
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

-- ─── LES LOGOS EN PLUS ──────────────────────────────────────────────────────
-- Une ligne par logo ajouté, dans l'ordre où il les a ajoutés (`cree_le`) :
-- c'est l'ordre du rail et des rangs. « Changer » réécrit la clé, la ligne et
-- son identifiant restent (sa place aussi).
--
-- **Isolée par entreprise, sous FORCE RLS, comme les autres** : la route des
-- fichiers sert ces images derrière la session, et un logo d'une entreprise ne
-- doit jamais s'ouvrir depuis une autre. La route filtre en plus sur
-- l'entreprise, en défense en profondeur (comme pour le premier logo).
--
-- À la fermeture d'un compte, la table s'efface avec le reste, et ses
-- fichiers entrent dans la file de purge (`FICHIERS_PAR_TABLE`).
CREATE TABLE IF NOT EXISTS "logos_documents" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "entreprise_id" uuid NOT NULL REFERENCES "entreprises"("id") ON DELETE CASCADE,
  "storage_key" text NOT NULL,
  "mime" text NOT NULL,
  "cree_le" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "logos_documents_entreprise_idx" ON "logos_documents" ("entreprise_id", "cree_le");

ALTER TABLE "logos_documents" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "logos_documents" FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "logos_documents_isolation" ON "logos_documents";
CREATE POLICY "logos_documents_isolation" ON "logos_documents"
  USING ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid)
  WITH CHECK ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON "logos_documents" TO atlas_app;
