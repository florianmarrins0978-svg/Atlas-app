-- LES HEURES DES RAPPELS.
--
-- Sa demande du 16 décembre 2026 : *« je veux bien un réglage heure des
-- rappels dans réglage notification, comme ça eux ils choisiront. Sinon par
-- défaut tu peux laisser 20h 8h »*. Sa planche
-- (`appli/heures-des-rappels.html`), puis sa décision du 20 décembre, *« je
-- veux pas de limite de temps pour les rappels, les utilisateurs choisiront
-- d'eux même »*, et son « tu peux coder » du 21.
--
-- Deux heures par entreprise, de 0 à 23, à l'heure du patron : la tournée des
-- rappels ne sonne qu'entre elles (`heureDePousserLesRappels`,
-- `src/lib/notifications-telephone.ts`). Une fin avant le début franchit
-- minuit ; une fin égale au début, c'est toute la journée : la base n'a donc
-- rien d'autre à refuser qu'une heure hors du cadran.
--
-- **EXPAND SEUL** : deux colonnes à défaut constant, les heures fixes d'avant
-- (8 h et 20 h). PostgreSQL pose ce défaut sur les entreprises existantes en
-- ajoutant la colonne, RLS ou pas, et les CHECK ne voient donc que lui. Aucune
-- ligne n'est lue ni réécrite par une requête : rien d'existant ne peut changer
-- le résultat, et c'est pourquoi aucune épreuve sur base habitée n'est jouée
-- ici (`.claude/rules/migrations.md`, le modèle de 0223). Le code d'avant
-- ignore ces colonnes et garde ses 8 h et 20 h.

ALTER TABLE "entreprises"
  ADD COLUMN IF NOT EXISTS "rappels_heure_debut" smallint NOT NULL DEFAULT 8;
ALTER TABLE "entreprises"
  ADD COLUMN IF NOT EXISTS "rappels_heure_fin" smallint NOT NULL DEFAULT 20;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'entreprises_rappels_heure_debut_du_cadran') THEN
    ALTER TABLE "entreprises" ADD CONSTRAINT "entreprises_rappels_heure_debut_du_cadran"
      CHECK ("rappels_heure_debut" BETWEEN 0 AND 23);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'entreprises_rappels_heure_fin_du_cadran') THEN
    ALTER TABLE "entreprises" ADD CONSTRAINT "entreprises_rappels_heure_fin_du_cadran"
      CHECK ("rappels_heure_fin" BETWEEN 0 AND 23);
  END IF;
END $$;

COMMENT ON COLUMN "entreprises"."rappels_heure_debut" IS
  'L''heure, de 0 à 23, à laquelle la tournée des rappels commence à sonner sur le téléphone. 8 par défaut.';
COMMENT ON COLUMN "entreprises"."rappels_heure_fin" IS
  'L''heure, de 0 à 23, à laquelle elle se tait. Avant le début : elle franchit minuit ; égale au début : toute la journée.';
