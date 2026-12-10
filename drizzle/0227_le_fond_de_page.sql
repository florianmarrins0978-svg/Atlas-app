-- LE FOND DE PAGE (sa planche du 8 décembre 2026, `appli/logo-a-sa-place.html`,
-- codée sur son « coder cette planche-là » du 9 : lot 2).
--
-- Une image en filigrane, posée sur chaque page à la même place, tournée et
-- pâlie comme il le veut. Par défaut elle porte son logo ; « Changer » lui en
-- donne une à elle, rangée ici. Sa place vit dans `doc_places` (0222), sous la
-- clé `fond`, relue contre une liste fermée (`lirePlaces`).
--
-- | | |
-- |---|---|
-- | `entreprises.fond_storage_key` | l'image propre du fond, ou NULL : il porte alors son logo |
-- | `entreprises.fond_mime` | son format, PNG ou JPEG (les deux que le PDF embarque) |
--
-- **Le texte encadré (lot 3) n'a besoin d'aucune colonne** : ses mots et son
-- style vivent dans `doc_places`, sous la clé `texte`.
--
-- **EXPAND SEUL** : deux colonnes NULL, sans défaut. Aucune ligne n'est lue ni
-- réécrite, donc rien à voir sous FORCE RLS (`.claude/rules/migrations.md`) ;
-- `entreprises` n'en porte d'ailleurs pas. Les droits de la table couvrent les
-- colonnes. L'ancien code les ignore, et une entreprise sans fond sort ses
-- documents exactement comme avant.

ALTER TABLE "entreprises" ADD COLUMN IF NOT EXISTS "fond_storage_key" text;
ALTER TABLE "entreprises" ADD COLUMN IF NOT EXISTS "fond_mime" text;
