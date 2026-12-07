-- En franchise, aucune pièce en préparation ne porte de TVA.
--
-- **Sa question du 6 décembre 2026.** Choisir la franchise ne changeait aucun
-- taux : devis, factures et contrats partaient à 20 %, avec « TVA non
-- applicable, art. 293 B du CGI » imprimé dessous. Or une TVA écrite sur une
-- facture est DUE, même en franchise (BOFiP, BOI-TVA-DECLA-40-10-20, § 60 ;
-- `docs/franchise-tva-ce-que-dit-la-loi.md`).
--
-- Le code met désormais à zéro tout ce qui naît en franchise, et fait suivre
-- les brouillons quand le régime change (`suivreLeRegime`,
-- `src/server/repositories/pieces-sans-tva.ts`). Cette migration fait la même
-- chose, une fois, pour ce qui existait AVANT : les pièces en préparation des
-- entreprises déjà en franchise.
--
-- =========================================================================
-- Ce qu'elle touche, et ce qu'elle ne touche pas
-- =========================================================================
--
-- | | |
-- |---|---|
-- | factures en brouillon, hors sous-traitance, qui portent une TVA | taux à zéro, ceux d'avant gardés (`taux_avant_autoliquidation`), comme `poserLesTauxSansTva` |
-- | contrats en brouillon | taux à zéro |
-- | factures émises, contrats partis | **rien** : une pièce partie garde ce qu'elle portait |
-- | devis en brouillon | **rien** : il se refait au régime du jour à chaque ouverture (`getOuCreerDevisBrouillon`) |
-- | entreprises assujetties | **rien** |
--
-- Les taux gardés ont la forme que le code écrit (`tauxSousAutoliquidation`) :
-- `{ "facture": "20.00", "lignes": { "<id>": "10.00" | null } }`. Sortir de la
-- franchise les rendra, une ligne à 10 % redevenant à 10 %.
--
-- =========================================================================
-- La RLS forcée : la leçon de la 0087
-- =========================================================================
--
-- `factures`, `lignes_facture` et `contrats_entretien` sont sous FORCE ROW
-- LEVEL SECURITY, et `atlas_owner` n'a pas BYPASSRLS. Sans contexte, aucune
-- ligne n'est visible et l'UPDATE passe dans le vide, sans un mot. On boucle
-- donc sur les entreprises en franchise en posant le contexte de chacune
-- (modèle : 0037), et la RLS n'est jamais levée. Les lignes touchées se
-- comptent ; `scripts/test-migration-0215-base-habitee.ts` prouve qu'elle les
-- voit, sur des lignes posées sous leur contexte, comme chez lui.

DO $$
DECLARE
  ent record;
  f record;
  n integer;
  factures_touchees integer := 0;
  contrats_touches integer := 0;
BEGIN
  FOR ent IN SELECT id FROM entreprises WHERE regime_tva = 'franchise' LOOP
    PERFORM set_config('app.entreprise_id', ent.id::text, true);

    FOR f IN
      SELECT fa.id, fa.taux_tva
        FROM factures fa
       WHERE fa.entreprise_id = ent.id
         AND fa.statut = 'brouillon'
         AND fa.autoliquidation = false
         AND (
           fa.taux_tva <> 0
           OR EXISTS (
             SELECT 1 FROM lignes_facture l
              WHERE l.facture_id = fa.id AND l.taux_tva IS NOT NULL AND l.taux_tva <> 0
           )
         )
    LOOP
      UPDATE factures
         SET taux_avant_autoliquidation = jsonb_build_object(
               'facture', f.taux_tva::text,
               'lignes', COALESCE(
                 (SELECT jsonb_object_agg(l.id::text, l.taux_tva::text)
                    FROM lignes_facture l WHERE l.facture_id = f.id),
                 '{}'::jsonb
               )
             ),
             taux_tva = 0
       WHERE id = f.id;
      UPDATE lignes_facture SET taux_tva = 0 WHERE facture_id = f.id;
      factures_touchees := factures_touchees + 1;
    END LOOP;

    UPDATE contrats_entretien
       SET taux_tva = 0
     WHERE entreprise_id = ent.id AND statut = 'brouillon' AND taux_tva <> 0;
    GET DIAGNOSTICS n = ROW_COUNT;
    contrats_touches := contrats_touches + n;
  END LOOP;

  PERFORM set_config('app.entreprise_id', '', true);
  RAISE NOTICE 'Franchise : % facture(s) et % contrat(s) en préparation remis sans TVA', factures_touchees, contrats_touches;
END $$;
