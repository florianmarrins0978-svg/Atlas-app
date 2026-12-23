-- LA TVA D'UN ACOMPTE, AU MOIS OÙ IL EST REÇU — sa décision du 20 décembre
-- 2026 : « Elle doit rentrer au relevé de tva et son justificatif c'est
-- l'acompte », et son « Oui ça me va » du 22 décembre (`docs/plan-acomptes-vague-2.md`).
--
-- Un acompte noté avant sa facture (sur le chantier, migration 0238, ou coché
-- sur une facture en brouillon, migration 0237) n'entrait au relevé qu'à
-- l'émission de la facture, et sa part de TVA se calculait sur elle. Sa TVA
-- est due le jour où il est reçu (CGI art. 269-2-a et c) : elle se calcule ce
-- jour-là sur le devis qui fait foi, taux par taux, et ne bouge plus.
--
--   paiements_facture.tva_de_l_acompte : { "devis": numéro du devis,
--     "client": son nom, "parts": [{ "taux", "ht", "tva" }] }, écrit par le
--     code quand l'acompte est noté (`partsDeLAcompte`). Le numéro du devis est
--     la pièce que la ligne du relevé nomme : sa ligne reste la même après
--     l'émission de la facture.
--
-- **NULL veut dire « attend sa facture »** : tout règlement d'avant cette
-- migration, tout règlement d'une facture émise, et un acompte noté sans devis
-- envoyé, dont aucun taux n'est connu. Aucune valeur n'est calculée pour une
-- ligne existante : elle entre au relevé à l'émission, comme avant
-- (`.claude/rules/migrations.md`).
--
-- **ÉTENDRE SEUL** : une colonne nullable, aucun UPDATE, donc aucune question
-- de RLS. Le code d'avant l'ignore ; le journal des paiements (0202) ne la
-- lit pas, elle se déduit du montant et du devis, qu'il garde.
ALTER TABLE "paiements_facture" ADD COLUMN IF NOT EXISTS "tva_de_l_acompte" jsonb;

-- Retiré, il garde ce qu'il avait figé : « Remettre » le lui rend tel quel
-- (`remettrePaiement`), sans recalculer une TVA déjà déclarée.
ALTER TABLE "reglements_retires" ADD COLUMN IF NOT EXISTS "tva_de_l_acompte" jsonb;

-- Une annulation d'acompte (`annulerApresLArretDans`) : rangé par un dossier
-- arrêté avant que sa facture le reprenne, il sort du 4191 au dossier suivant.
--   ecritures_correctives.acompte_ht : la base qu'il y avait mise. NULL : un
--     règlement, qui s'annule par le 411 (toutes les lignes existantes).
--   ecritures_correctives.facture_id devient facultatif : un acompte noté sur
--     son chantier n'a pas encore de facture ; facture_numero porte son devis.
-- Étendre seulement : aucune ligne existante ne change.
ALTER TABLE "ecritures_correctives" ADD COLUMN IF NOT EXISTS "acompte_ht" numeric(12, 2);
ALTER TABLE "ecritures_correctives" ALTER COLUMN "facture_id" DROP NOT NULL;
