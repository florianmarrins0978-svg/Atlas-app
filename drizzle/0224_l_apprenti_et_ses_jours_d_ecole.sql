-- L'APPRENTI DANS L'ÉQUIPE (sa planche du 9 décembre 2026, choisie et codée
-- le même soir : `appli/soignee/apprentie-ecole.html`).
--
-- *« J'ai une apprentie, il faudrait pouvoir dans les équipes cocher apprentie
-- quand c'en est un et rentrer ses dates pour que sur le planning elle
-- s'affiche d'une certaine couleur comme les jours fériés. »*
--
-- **Trois choses, et rien d'autre :**
--
--   • `equipes.en_apprentissage` : l'interrupteur de sa ligne dans Équipe ;
--   • `equipes.couleur_ecole` : la couleur de SES jours d'école au planning
--     (« une couleur par apprenti »). Sur le salarié, pas dans les couleurs
--     de l'entreprise : il y en a autant que d'apprentis. NULL : pas encore
--     choisie, et l'écran prend la première libre de la palette ;
--   • une nature d'absence de plus, `ecole`. Ses jours d'école SONT des
--     absences : le retirer des dates proposées, griser sa case dans les
--     salariés du jour, le défaire des chantiers où il ne vient plus aucun
--     jour, tout cela existe déjà pour l'absence et ne se refait pas. Le jour
--     compte TRAVAILLÉ (le temps au CFA est du temps de travail, article
--     L6222-24 du Code du travail), comme Formation (`nature-absence.ts`).
--
-- **EXPAND SEUL** (`.claude/rules/deployment-safety.md`). Deux colonnes, l'une
-- à défaut constant (`false`, sans réécriture de la table depuis PostgreSQL
-- 11), l'autre nullable. La contrainte de nature s'ÉLARGIT : toute ligne qui
-- passait l'ancienne passe la nouvelle, et PostgreSQL la vérifie sur toutes
-- les lignes, RLS ou pas. **Aucune ligne n'est relue ni écrite** : rien à
-- éprouver sur une base habitée, rien à voir sous FORCE RLS
-- (`.claude/rules/migrations.md`). Un code d'avant ignore les deux colonnes ;
-- une absence `ecole` qu'il lirait retombe sur « sans nature » (`natureLue`),
-- donc comptée absente, jamais une erreur.

ALTER TABLE "equipes"
  ADD COLUMN IF NOT EXISTS "en_apprentissage" boolean NOT NULL DEFAULT false;

ALTER TABLE "equipes"
  ADD COLUMN IF NOT EXISTS "couleur_ecole" text;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'equipes_couleur_ecole_ck') THEN
    ALTER TABLE "equipes" ADD CONSTRAINT "equipes_couleur_ecole_ck"
      CHECK ("couleur_ecole" IS NULL OR "couleur_ecole" ~ '^#[0-9a-f]{6}$');
  END IF;
END $$;

ALTER TABLE "absences_equipe" DROP CONSTRAINT IF EXISTS "absences_equipe_nature_ck";
ALTER TABLE "absences_equipe" ADD CONSTRAINT "absences_equipe_nature_ck"
  CHECK ("nature" IS NULL OR "nature" IN ('conge', 'maladie', 'sans_solde', 'deplacement', 'formation', 'autre', 'ecole'));
