-- COMMENCER AVANT LA FIN DU DÉLAI.
--
-- Sa planche du 8 décembre 2026 (`appli/soignee/accord-avant-le-delai.html`),
-- puis son « tu peux coder » du 9. Un devis signé sans date, ou sur une date
-- hors du délai, se pose ensuite au planning ; quand le premier jour tombe
-- dans les 14 jours de rétractation du client, une feuille demande au patron
-- ce qu'il fait (`src/lib/accord-avant-le-delai.ts`) :
--
--   · « Lui demander son accord » : `accord_demande_le`, et le jour dont parle
--     le message, `accord_demande_pour`. Sa page de devis pose la question ;
--     sa réponse s'écrit dans `accord_reponse`, avec son instant et sa preuve
--     (`accord_repondu_at`, `accord_adresse_ip`, `accord_agent_utilisateur`),
--     et `demarrage_anticipe` passe à vrai quand elle confirme ;
--   · « Ajouter sans son accord » : `pose_sans_accord_le` et
--     `pose_sans_accord_par`, le jour et l'heure de son geste, et qui l'a fait.
--     Une trace, sans clé étrangère, comme `accord_papier_par` (0122) ;
--   · `accord_vu_par_patron_at` : la carte de sa réponse sur l'accueil, vue.
--
-- **EXPAND SEUL** : des colonnes NULL, aucune ligne lue ni réécrite. Le code
-- d'avant les ignore et tourne tel quel dessus. Le CHECK ne porte que sur une
-- colonne neuve, NULL partout : aucune ligne existante ne peut le violer, et
-- c'est pourquoi aucune épreuve sur base habitée n'est jouée ici
-- (`.claude/rules/migrations.md` : rien d'existant ne peut changer son
-- résultat).
--
-- Les droits de `envois_devis` sont posés sur la table (0015), et ses deux
-- politiques par jeton aussi : elles couvrent ces colonnes, y compris
-- l'écriture de sa réponse depuis sa page.

ALTER TABLE "envois_devis" ADD COLUMN IF NOT EXISTS "accord_demande_le" timestamp with time zone;
ALTER TABLE "envois_devis" ADD COLUMN IF NOT EXISTS "accord_demande_pour" date;
ALTER TABLE "envois_devis" ADD COLUMN IF NOT EXISTS "accord_reponse" text;
ALTER TABLE "envois_devis" ADD COLUMN IF NOT EXISTS "accord_repondu_at" timestamp with time zone;
ALTER TABLE "envois_devis" ADD COLUMN IF NOT EXISTS "accord_adresse_ip" text;
ALTER TABLE "envois_devis" ADD COLUMN IF NOT EXISTS "accord_agent_utilisateur" text;
ALTER TABLE "envois_devis" ADD COLUMN IF NOT EXISTS "accord_vu_par_patron_at" timestamp with time zone;
ALTER TABLE "envois_devis" ADD COLUMN IF NOT EXISTS "pose_sans_accord_le" timestamp with time zone;
ALTER TABLE "envois_devis" ADD COLUMN IF NOT EXISTS "pose_sans_accord_par" uuid;

ALTER TABLE "envois_devis" DROP CONSTRAINT IF EXISTS "envois_devis_accord_reponse_check";
ALTER TABLE "envois_devis"
  ADD CONSTRAINT "envois_devis_accord_reponse_check"
  CHECK ("accord_reponse" IS NULL OR "accord_reponse" IN ('oui', 'attendre'));
