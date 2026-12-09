-- LA MISE EN FORME D'UNE DESCRIPTION, COMME DANS WORD (sa variante A du
-- 8 décembre 2026 : « Parfait, code ça, pas besoin d'autres boutons ! »).
--
-- La description reste du texte simple, `libelle` : la Factur-X, l'IA, la
-- recherche, les leçons de prix et le planning la lisent telle quelle. La
-- forme (gras, italique, souligné, barré, surligné, couleur, police, taille,
-- puces, numéros) vit À CÔTÉ, dans `mise_en_forme` : une liste de morceaux de
-- texte et de drapeaux, jamais du HTML, relue contre une liste fermée
-- (`lireMiseEnForme`, `src/lib/mise-en-forme.ts`).
--
-- Elle suit la description là où elle est recopiée :
--
-- | | |
-- |---|---|
-- | `lignes_prix` | ce que l'écran du devis édite |
-- | `lignes_devis` | la photographie de chaque version (`devis.ts`) |
-- | `lignes_facture` | la facture tirée du devis, et ses travaux supplémentaires |
--
-- L'avoir garde ses lignes dans son propre jsonb (`src/lib/avoir.ts`) : la
-- forme y entre avec elles, sans colonne.
--
-- **Le texte gagne** : une forme dont le texte ne redonne plus `libelle` (l'IA
-- ou la dictée l'ont réécrit) ne s'applique pas, et la ligne se montre en
-- texte simple (`formeDuLibelle`). Aucune contrainte ne l'impose ici : la
-- réécriture d'un libellé ne doit pas échouer à cause de sa forme.
--
-- **EXPAND SEUL** : trois colonnes NULL, sans défaut. Aucune ligne n'est lue
-- ni réécrite, donc rien à voir sous FORCE RLS (`.claude/rules/migrations.md`),
-- et les déclencheurs d'immuabilité des devis envoyés et des factures émises
-- ne sont pas touchés. Les droits des tables couvrent les colonnes. L'ancien
-- code les ignore.

ALTER TABLE "lignes_prix" ADD COLUMN IF NOT EXISTS "mise_en_forme" jsonb;
ALTER TABLE "lignes_devis" ADD COLUMN IF NOT EXISTS "mise_en_forme" jsonb;
ALTER TABLE "lignes_facture" ADD COLUMN IF NOT EXISTS "mise_en_forme" jsonb;
