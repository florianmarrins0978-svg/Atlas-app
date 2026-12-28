-- LA FACTURE EN CASES ET LA RÉFÉRENCE SUR SA LIGNE (ses réponses du
-- 28 décembre 2026 devant `appli/soignee/la-facture-en-cases.html` et
-- `appli/soignee/sa-reference-sur-la-ligne.html` : *« Pour la facture faut
-- mettre à la fois la A et la B »* ; *« la A mais ça c'est seulement si dans
-- son devis il garde la forme tableau et que son tableau comporte une ligne
-- réf »*).
--
-- | | |
-- |---|---|
-- | `factures.doc_forme` | la forme FIGÉE à l'émission, comme l'allure (0074) et la place du logo (0222) : NULL, la forme Cause ; sinon le tableau en cases de la facture (`lireForme(…, "facture")`, `src/lib/tableau-en-cases.ts`) |
-- | `lignes_facture.reference` | la référence de l'article, descendue du devis comme l'unité (0092), ou tapée dans sa case |
--
-- **La forme que la facture règle** (la sienne, ou « comme le devis ») vit
-- dans `allures_documents.reglages`, un jsonb déjà là : rien à y ajouter.
--
-- **EXPAND SEUL** : deux colonnes NULL, sans défaut. Aucune ligne n'est lue ni
-- réécrite, donc rien à voir sous FORCE RLS (`.claude/rules/migrations.md`).
-- NULL dit la vérité de chaque facture émise avant : la forme Cause, aucune
-- référence. Les déclencheurs d'immuabilité des factures émises et de leurs
-- lignes ne regardent que le statut : une colonne ajoutée ne les réveille pas.
-- Les droits des tables couvrent les colonnes. L'ancien code les ignore.

ALTER TABLE "factures" ADD COLUMN IF NOT EXISTS "doc_forme" jsonb;
ALTER TABLE "lignes_facture" ADD COLUMN IF NOT EXISTS "reference" text;

-- Un objet, ou rien. La forme fine se relit dans le code : une contrainte qui
-- la dirait ici serait une seconde écriture de la règle.
ALTER TABLE "factures" DROP CONSTRAINT IF EXISTS "factures_doc_forme_ck";
ALTER TABLE "factures"
  ADD CONSTRAINT "factures_doc_forme_ck"
  CHECK (doc_forme IS NULL OR jsonb_typeof(doc_forme) = 'object');

-- La même borne que la ligne du devis (0260) : la référence y descend telle quelle.
ALTER TABLE "lignes_facture" DROP CONSTRAINT IF EXISTS "lignes_facture_reference_longueur";
ALTER TABLE "lignes_facture" ADD CONSTRAINT "lignes_facture_reference_longueur" CHECK (char_length("reference") <= 80);
