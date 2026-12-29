-- LA TVA D'UN PRIX D'ACHAT, À CÔTÉ DE SON HORS TAXES.
-- Sa question du 28 décembre 2026, devant un devis de sapins : *« je me
-- demande si on peux pas noter aussi la tva que je vais payer qlq part ? »*,
-- puis *« il faut noter prendre le prix ttc lappli prend le prix ht »*. Un
-- prix d'achat ne gardait que son hors taxes ; le taux imprimé sur la ligne
-- du devis se perdait à la lecture. En franchise de TVA, c'est pourtant le
-- TTC qu'il paie et ne récupère pas (`coutDAchat`, `src/lib/prix-achat.ts`).
--
-- Le taux, en pour cent, comme les autres colonnes `taux_tva` du schéma :
-- « 20.00 », « 5.50 », « 0.00 » pour un prix sans TVA. **NULL : la TVA n'est
-- pas connue**, et l'écran dit « TVA à donner ». Elle ne se devine pas :
-- une plante n'est pas toujours à 10 % (`CLAUDE.md` §4).
--
-- **EXPAND SEUL** : une colonne vide, aucune ligne réécrite. Ses prix
-- d'avant n'ont pas de taux, et aucun n'est inventé : en franchise, une ligne
-- de devis qui en dépend reste « à chiffrer » jusqu'à ce qu'il le donne (sa
-- réponse « La À » du 28 décembre 2026). Rejouer le fichier ne change rien.
-- Les droits de `atlas_app` sont posés sur la table entière (0132) : la
-- colonne en hérite.
ALTER TABLE "prix_achat" ADD COLUMN IF NOT EXISTS "taux_tva" numeric(5, 2);

-- Les bornes des autres taux (0073) : un taux lu de travers ne fabrique pas
-- une TVA de 200 %. Posée sur une colonne vide, elle ne refuse aucune ligne.
ALTER TABLE "prix_achat" DROP CONSTRAINT IF EXISTS "prix_achat_taux_tva_ck";
ALTER TABLE "prix_achat"
  ADD CONSTRAINT "prix_achat_taux_tva_ck"
  CHECK ("taux_tva" IS NULL OR ("taux_tva" >= 0 AND "taux_tva" <= 100));
