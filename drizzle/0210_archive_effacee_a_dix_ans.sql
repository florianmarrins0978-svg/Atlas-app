-- L'ARCHIVE GARDÉE DIX ANS S'EFFACE À SON TERME (1er décembre 2026, article 13
-- de la version 5 des conditions ; sa règle du 30 novembre : « garder » ou pas
-- de réponse, les pièces restent dix ans, PUIS s'effacent).
--
-- Jusqu'ici rien ne les effaçait : la porte des déclencheurs d'immuabilité
-- (0209, `effacement_du_compte_autorise`) ne s'ouvrait que pour « effacer ».
--
-- **D'UN BLOC, ET QUAND LA DERNIÈRE PIÈCE EST ÉCHUE** (`archiveEchue`,
-- `src/lib/conservation.ts`) : un avoir tient à sa facture, une facture à son
-- devis, et les effacer une à une laisserait des pièces orphelines.
--
-- Trois choses, et rien d'autre :
--
--   · `derniere_echeance_de_l_archive(entreprise)` : le dernier jour où une
--     pièce du compte doit encore être gardée. C'est la règle de
--     `echeanceConservation` (le 31 décembre de l'année de la pièce plus onze),
--     recopiée ici parce qu'une SERRURE de la base ne peut pas lire le code ;
--     `test-fermeture-compte-db.ts` les confronte. Une pièce sans date sûre
--     (facture numérotée jamais émise, devis accepté sans date de réponse) rend
--     NULL : rien n'est échu, on ne conclut pas. Les avoirs et les paiements y
--     entrent avec LEUR date : ils sont postérieurs à leur facture, et l'oublier
--     effacerait un avoir avant son terme. Elle tourne SOUS LA RLS de
--     l'appelant (ni SECURITY DEFINER ni contexte posé ici) : sans le contexte
--     de ce compte, elle ne voit aucune pièce et rend NULL, le côté qui ne
--     détruit rien.
--   · `archive_effacee_le` sur `entreprises` : posée par la purge au moment
--     d'effacer, et REFUSÉE par un déclencheur tant que la dernière échéance
--     n'est pas passée. C'est elle qui ouvre la porte, pas l'échéance relue à
--     chaque ligne : au milieu de l'effacement, les pièces déjà parties ne
--     disent plus rien, et la porte se refermerait sur les dernières tables.
--   · la porte de 0209, élargie : « effacer », OU une archive marquée APRÈS la
--     fermeture en cours. Une marque plus ancienne que la fermeture (un compte
--     rouvert puis refermé) n'ouvre rien : les pièces nées entre-temps ont
--     leurs dix ans à elles.
--
-- **EXPAND SEUL** (`.claude/rules/deployment-safety.md`) : une colonne
-- nullable, aucune ligne existante relue ni écrite ; `entreprises` n'est pas
-- sous RLS. Un code d'avant l'ignore, et la porte ne s'ouvre que si la colonne
-- est posée, ce qu'aucun code d'avant ne fait.

ALTER TABLE "entreprises" ADD COLUMN IF NOT EXISTS "archive_effacee_le" timestamptz;

-- L'échéance d'une pièce : le 31 décembre de son année plus onze. La même
-- arithmétique que `echeanceConservation(depuis, 10)`, en temps universel.
CREATE OR REPLACE FUNCTION echeance_de_conservation(p_depuis timestamptz) RETURNS date
  LANGUAGE sql IMMUTABLE AS $$
  SELECT make_date(extract(year FROM (p_depuis AT TIME ZONE 'UTC'))::int + 11, 12, 31);
$$;

CREATE OR REPLACE FUNCTION derniere_echeance_de_l_archive(p_entreprise uuid) RETURNS date
  LANGUAGE sql STABLE AS $$
  WITH depuis AS (
    SELECT f.emise_le AS d FROM factures f WHERE f.entreprise_id = p_entreprise
    UNION ALL
    SELECT a.date_emission::timestamptz FROM avoirs a WHERE a.entreprise_id = p_entreprise
    UNION ALL
    SELECT p.date_paiement::timestamptz FROM paiements_facture p WHERE p.entreprise_id = p_entreprise
    UNION ALL
    SELECT e.repondu_at FROM envois_devis e WHERE e.entreprise_id = p_entreprise AND e.reponse = 'acceptee'
    UNION ALL
    -- Un contrat accepté : dix ans depuis la fin de ce qui a été promis, ou sa
    -- réponse si elle est plus tardive (la règle de `cequiDoitRester`).
    SELECT greatest((c.debut + make_interval(months => c.duree_mois))::timestamptz, c.repondu_le)
      FROM contrats_entretien c WHERE c.entreprise_id = p_entreprise AND c.statut = 'accepte'
  )
  SELECT CASE
    WHEN count(*) = 0 THEN NULL
    WHEN bool_or(d IS NULL) THEN NULL
    ELSE max(echeance_de_conservation(d))
  END
  FROM depuis;
$$;

CREATE OR REPLACE FUNCTION refuser_archive_effacee_trop_tot() RETURNS trigger
  LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.archive_effacee_le IS NOT NULL AND NEW.archive_effacee_le IS DISTINCT FROM OLD.archive_effacee_le THEN
    IF NEW.fermeture_le IS NULL OR NEW.fermeture_le > now() OR NEW.reste_efface_le IS NULL
       OR NEW.factures_au_depart IS NOT DISTINCT FROM 'effacer' THEN
      RAISE EXCEPTION 'Archive refusée : le compte % n''a pas d''archive gardée', NEW.id;
    END IF;
    IF coalesce(derniere_echeance_de_l_archive(NEW.id) >= current_date, true) THEN
      RAISE EXCEPTION 'Archive refusée : une pièce du compte % est encore dans ses dix ans, ou sans date', NEW.id;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS "entreprises_archive_effacee_a_son_terme" ON "entreprises";
CREATE TRIGGER "entreprises_archive_effacee_a_son_terme"
  BEFORE UPDATE OF "archive_effacee_le" ON "entreprises"
  FOR EACH ROW EXECUTE FUNCTION refuser_archive_effacee_trop_tot();

CREATE OR REPLACE FUNCTION effacement_du_compte_autorise(p_entreprise uuid) RETURNS boolean
  LANGUAGE sql STABLE AS $$
  SELECT coalesce(current_setting('atlas.effacement_compte', true), '') = 'oui'
     AND EXISTS (
       SELECT 1 FROM entreprises e
        WHERE e.id = p_entreprise
          AND e.fermeture_le IS NOT NULL
          AND e.fermeture_le <= now()
          AND (
            e.factures_au_depart = 'effacer'
            OR (e.archive_effacee_le IS NOT NULL
                AND e.archive_effacee_le > e.fermeture_le
                AND e.factures_au_depart IS DISTINCT FROM 'effacer')
          )
     );
$$;
