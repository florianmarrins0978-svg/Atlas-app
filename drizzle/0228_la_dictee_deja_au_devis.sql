-- ═══════════════════════════════════════════════════════════════════════════
-- La dictée qui a déjà fait son devis ne se relance plus sur le devis vidé
-- ═══════════════════════════════════════════════════════════════════════════
--
-- **Sa panne du 9 décembre 2026** : *« j'ai écrit un devis par la dictée,
-- j'ai supprimé des cases [...] lorsque j'ai cliqué sur aperçu puis retour ça
-- m'a remis mes anciennes lignes »*.
--
-- La page du devis relance la dictée quand le devis n'a plus aucune ligne
-- (`src/lib/devis-a-preparer.ts`). Pour savoir si la dictée avait déjà fait
-- son devis, elle se fiait depuis le 10 décembre à un indice : « brouillon
-- confirmé et plus aucune question ouverte ». Or une question passée par
-- « Continuer sans répondre à tout » reste ouverte pour toujours. Vu le
-- 11 décembre : il vide son devis, revient de l'aperçu, et « Avant de
-- chiffrer » se rouvre au-dessus du devis vide ; un « Continuer » remet les
-- six lignes. Les questions se recalculent sur l'état du devis : l'indice
-- bouge avec ce qu'il retire.
--
-- Cette colonne range le fait lui-même : posée par la chaîne quand elle écrit
-- ses lignes, remise à vide quand une dictée neuve remplace l'ancienne.
-- C'était la correction d'une autre session le 9 décembre (sa migration 0226,
-- jamais arrivée sur `main`), écartée à la fusion pour ne pas garder deux
-- règles. Elle revient À LA PLACE de l'indice, qui part.
--
-- Étendre seulement (`.claude/rules/deployment-safety.md`) : la colonne est
-- annulable, et le code d'avant l'ignore.
-- ═══════════════════════════════════════════════════════════════════════════

ALTER TABLE "notes_vocales" ADD COLUMN IF NOT EXISTS "devis_prepare_le" timestamptz;

-- ─── Les notes d'avant : celles dont le devis porte déjà des lignes ─────────
--
-- Sans ce rattrapage, un devis d'avant cette version qu'il viderait demain
-- relancerait sa dictée. Une note dont le chantier a des lignes a fait son
-- devis, ou il l'a écrit lui-même : dans les deux cas, le vider est son choix.
--
-- **Ce qu'elle ne marque pas, et c'est délibéré** : une note dont le devis est
-- DÉJÀ vide. Rien en base ne dit si la chaîne l'a chiffrée puis qu'il l'a
-- vidée, ou si elle s'est arrêtée à ses questions sans rien écrire ; dans le
-- second cas, la marquer cacherait ses questions pour toujours. Une telle note
-- reste à vide, et la page la relance comme avant.
--
-- `notes_vocales` et `lignes_prix` vivent sous FORCE ROW LEVEL SECURITY, et
-- `atlas_owner` n'a pas BYPASSRLS : sans contexte, l'UPDATE ne voit AUCUNE
-- ligne, en silence (la panne du 13 septembre 2026). On boucle donc sur les
-- entreprises en posant le contexte de chacune, et la RLS n'est jamais levée
-- (`drizzle/0037_mr_plutot_que_monsieur.sql`, `CLAUDE.md` §4). `entreprises`
-- n'est pas sous FORCE : la boucle la lit entière.
DO $$
DECLARE
  ent record;
  touchees integer;
  total integer := 0;
BEGIN
  FOR ent IN SELECT id FROM entreprises LOOP
    PERFORM set_config('app.entreprise_id', ent.id::text, true);

    UPDATE notes_vocales n
       SET devis_prepare_le = now()
     WHERE n.devis_prepare_le IS NULL
       AND EXISTS (SELECT 1 FROM lignes_prix l WHERE l.chantier_id = n.chantier_id);

    GET DIAGNOSTICS touchees = ROW_COUNT;
    total := total + touchees;
  END LOOP;

  PERFORM set_config('app.entreprise_id', '', true);
  RAISE NOTICE 'Dictées marquées comme déjà au devis : %', total;
END $$;
