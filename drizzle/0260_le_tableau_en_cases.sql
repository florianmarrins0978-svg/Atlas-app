-- LE TABLEAU EN CASES (sa planche du 27 décembre 2026,
-- `appli/soignee/reprendre-son-devis.html`, validée le jour même : *« Faut
-- pouvoir les supprimer les colonne si on veux ensuite oui tu peux coder
-- ça »*).
--
-- | | |
-- |---|---|
-- | `entreprises.doc_forme` | la forme de son devis validé : NULL, la forme Cause ; sinon ses quatre parties, leurs colonnes et leurs hauteurs (`lireForme`, `src/lib/tableau-en-cases.ts`) |
-- | `lignes_prix.reference` | la référence de l'article, recopiée du prix fournisseur qui a chiffré la ligne (`prix_achat.reference`) |
-- | `lignes_devis.reference` | la même, descendue au devis comme l'unité (0070) |
--
-- **La forme du brouillon et celle de la facture** vivent dans
-- `allures_documents.reglages`, un jsonb déjà là : rien à y ajouter.
--
-- **La référence du fournisseur vit et tombe avec lui** (`achat_retenu`,
-- 0188) : posée au choix d'un prix fournisseur, partie quand le prix est
-- retapé à la main. Celle qu'il tape dans la case « Réf. » de sa ligne, sans
-- fournisseur, reste (sa A du 28 décembre 2026). Rien ne la devine : sans l'un
-- ni l'autre, la case reste vide.
--
-- **EXPAND SEUL** : trois colonnes NULL, sans défaut. Aucune ligne n'est lue ni
-- réécrite, donc rien à voir sous FORCE RLS (`.claude/rules/migrations.md`).
-- Le déclencheur d'immuabilité des lignes d'un devis envoyé compare les lignes
-- entières : la colonne neuve y vaut NULL avant comme après. Les droits des
-- tables couvrent les colonnes. L'ancien code les ignore.

ALTER TABLE "entreprises" ADD COLUMN IF NOT EXISTS "doc_forme" jsonb;
ALTER TABLE "lignes_prix" ADD COLUMN IF NOT EXISTS "reference" text;
ALTER TABLE "lignes_devis" ADD COLUMN IF NOT EXISTS "reference" text;

-- Un objet, ou rien. La forme fine se relit dans le code : une contrainte qui
-- la dirait ici serait une seconde écriture de la règle.
ALTER TABLE "entreprises" DROP CONSTRAINT IF EXISTS "entreprises_doc_forme_ck";
ALTER TABLE "entreprises"
  ADD CONSTRAINT "entreprises_doc_forme_ck"
  CHECK (doc_forme IS NULL OR jsonb_typeof(doc_forme) = 'object');

-- Une référence d'article tient sur une case : au-delà, ce n'est plus une
-- référence, et la case la couperait.
ALTER TABLE "lignes_prix" DROP CONSTRAINT IF EXISTS "lignes_prix_reference_longueur";
ALTER TABLE "lignes_prix" ADD CONSTRAINT "lignes_prix_reference_longueur" CHECK (char_length("reference") <= 80);
ALTER TABLE "lignes_devis" DROP CONSTRAINT IF EXISTS "lignes_devis_reference_longueur";
ALTER TABLE "lignes_devis" ADD CONSTRAINT "lignes_devis_reference_longueur" CHECK (char_length("reference") <= 80);
