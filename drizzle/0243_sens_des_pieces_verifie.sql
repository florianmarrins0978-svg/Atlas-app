-- LE SENS D'UNE PIÈCE IMPORTÉE EN PHOTO, vérifié une fois. Sa demande du
-- 21 décembre 2026 : *« Code le redressement »*. Du 7 au 21 décembre,
-- `photoEnPdf` rangeait la photo d'un téléphone telle que rangée, sans suivre
-- son étiquette : une photo prise debout restait couchée dans son PDF.
--
-- Chaque pièce se vérifie une fois, à l'ouverture de l'accueil
-- (`redresserLesPiecesCouchees`) : une photo couchée se réécrit debout, et
-- cette date dit qu'elle l'a été, redressée ou non, pour qu'elle ne se relise
-- pas à chaque visite. Un PDF importé tel quel se note sans être lu.
--
-- **EXPAND SEUL** (`.claude/rules/deployment-safety.md`) : une colonne vide
-- ajoutée, aucune ligne réécrite, donc rien à prouver sous FORCE RLS. L'ancien
-- code l'ignore.

ALTER TABLE "pieces_importees" ADD COLUMN IF NOT EXISTS "sens_verifie_le" timestamptz;
