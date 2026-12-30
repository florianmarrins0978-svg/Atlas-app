-- LE N° TVA « FRNaN… » QUE RÉGLAGES ÉCRIVAIT, RECALCULÉ DE SES PROPRES CHIFFRES.
--
-- Réglages tirait le n° TVA de l'entreprise de son SIREN tel qu'il le montre,
-- espacé (« 384 560 942 », `sirenDepuisSiret`), et le calcul de la clé lisait
-- `Number("384 560 942")` : « FRNaN384 560 942 » s'écrivait dans sa fiche quand
-- il passait sur « Assujettie » la case vide, ou touchait « Reprendre ces
-- informations » sous son SIRET (relevé le 30 décembre 2026,
-- `docs/lot-siret-remplit-tout.md`). L'en-tête de ses pièces l'imprime tel quel
-- (`en-tete-document.ts`). Le calcul lit désormais les chiffres seuls
-- (`numeroTvaFrancais`, `src/lib/autoliquidation.ts`) ; cette migration répare
-- ce qu'il avait déjà écrit.
--
-- **Rien n'est inventé** : la clé se recalcule des neuf chiffres que la ligne
-- porte déjà, par la formule du code, `(12 + 3 × (SIREN mod 97)) mod 97`. Une
-- ligne qui n'a pas neuf chiffres derrière « FRNaN » ne se convertit pas : elle
-- devient vide, « non enregistré », et Réglages la lui redemande
-- (`casesQuiManquent`).
--
-- **Les pièces déjà émises ne bougent pas** : ce qu'elles impriment est figé,
-- comme la loi le veut d'une pièce émise : `devis` et `factures`
-- (`entreprise_numero_tva`), le contrat d'entretien envoyé
-- (`contrats_entretien.en_tete_fige`, 0264), et les factures de Cause à
-- l'artisan (`factures_atlas.acheteur_numero_tva`).
--
-- **Sous FORCE RLS** (0272) : `atlas_owner` lit la liste des entreprises sans
-- contexte (`entreprises_lecture_du_proprietaire`), mais n'y écrit qu'avec ; la
-- boucle pose le contexte de chacune, et lève si une écriture n'a rien touché
-- (`.claude/rules/migrations.md`). Rejouer le fichier ne change rien : plus
-- aucune ligne ne commence par « FRNaN »
-- (`scripts/test-migration-0282-base-habitee.ts`).
DO $$
DECLARE
  ent record;
  chiffres text;
  touches integer;
  total integer := 0;
BEGIN
  FOR ent IN SELECT id, numero_tva FROM entreprises WHERE numero_tva LIKE 'FRNaN%' LOOP
    PERFORM set_config('app.entreprise_id', ent.id::text, true);
    chiffres := regexp_replace(substring(ent.numero_tva FROM 6), '\D', '', 'g');

    UPDATE entreprises
    SET numero_tva = CASE
          WHEN length(chiffres) = 9
            THEN 'FR' || lpad(((12 + 3 * (chiffres::bigint % 97)) % 97)::text, 2, '0') || chiffres
          ELSE NULL
        END,
        updated_at = now()
    WHERE id = ent.id;

    GET DIAGNOSTICS touches = ROW_COUNT;
    IF touches <> 1 THEN
      RAISE EXCEPTION '0282 : l''entreprise % n''a pas été réécrite (% ligne) : la RLS la cache', ent.id, touches;
    END IF;
    total := total + touches;
  END LOOP;

  PERFORM set_config('app.entreprise_id', '', true);
  RAISE NOTICE 'N° TVA « FRNaN » recalculés : %', total;
END $$;
