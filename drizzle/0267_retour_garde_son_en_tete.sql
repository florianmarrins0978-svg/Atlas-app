-- LE RETOUR D'INTERVENTION ENVOYÉ GARDE SON EN-TÊTE.
--
-- Sa réponse du 27 décembre 2026 (« Ok pour le retour »), à la question de la
-- revue de la fiche de sécurité : envoyé, le retour figeait le nom et la
-- civilité du client (0055, 0185), mais sa page et son PDF relisaient
-- l'entreprise du jour (son nom, son adresse, son SIRET, son téléphone, son
-- e-mail) et le PDF les coordonnées du jour du client. Une entreprise renommée,
-- un client qui déménage, et un retour déjà parti changeait. Le devis et la
-- facture figent le leur ; le retour fige désormais tout ce que son en-tête
-- imprime, au même instant que le nom (`figerPassage`).
--
-- =========================================================================
-- Les retours déjà partis : figés sur ce qu'ils montrent aujourd'hui
-- =========================================================================
--
-- Ce que leur en-tête portait le jour de l'envoi n'est écrit nulle part. Ce
-- qu'ils montrent aujourd'hui, si : leur page lit l'entreprise du jour, leur
-- PDF les coordonnées du jour du client. La migration fige CELA.
--
-- **Un écart à `.claude/rules/migrations.md`, écrit ici** (« une ligne qu'on ne
-- sait pas convertir reçoit « non enregistré », jamais une valeur plausible ») :
-- « non enregistré » s'imprimerait à la place du nom de l'entreprise et de ses
-- coordonnées, que ces retours portent depuis leur envoi. Ce qui est figé n'est
-- pas deviné : c'est ce que le document montre au jour dit. Un retour dont le
-- client a disparu garde des coordonnées de client vides : rien ne s'invente.
--
-- **FORCE RLS** : `passages_entretien` et `clients` sont sous RLS forcée, et
-- `atlas_owner` n'a pas BYPASSRLS. On boucle par entreprise en posant son
-- contexte (modèle : 0037, 0185), et l'on compte.
--
-- **EXPAND SEUL** : sept colonnes neuves, nullables. Le code d'avant les ignore.
-- S'il envoyait un retour pendant la mise en ligne, ce retour n'aurait pas
-- d'en-tête figé, et se lirait sur l'entreprise du jour, comme ce code le
-- lisait (`enTeteDuRetour`). La contrainte « envoyé, donc figé » viendra dans
-- un déploiement ultérieur (`TODO.md`).

ALTER TABLE "passages_entretien" ADD COLUMN IF NOT EXISTS "entreprise_nom" text;
ALTER TABLE "passages_entretien" ADD COLUMN IF NOT EXISTS "entreprise_adresse" text;
ALTER TABLE "passages_entretien" ADD COLUMN IF NOT EXISTS "entreprise_siret" text;
ALTER TABLE "passages_entretien" ADD COLUMN IF NOT EXISTS "entreprise_telephone" text;
ALTER TABLE "passages_entretien" ADD COLUMN IF NOT EXISTS "entreprise_email" text;
ALTER TABLE "passages_entretien" ADD COLUMN IF NOT EXISTS "client_adresse" text;
ALTER TABLE "passages_entretien" ADD COLUMN IF NOT EXISTS "client_telephone" text;

DO $$
DECLARE
  ent record;
  touches integer;
  total integer := 0;
BEGIN
  FOR ent IN SELECT id FROM entreprises LOOP
    PERFORM set_config('app.entreprise_id', ent.id::text, true);

    UPDATE passages_entretien p
    SET entreprise_nom = e.nom,
        entreprise_adresse = e.adresse,
        entreprise_siret = e.siret,
        entreprise_telephone = e.telephone,
        entreprise_email = e.email,
        client_adresse = (SELECT c.adresse FROM clients c WHERE c.id = p.client_id),
        client_telephone = (SELECT c.telephone FROM clients c WHERE c.id = p.client_id)
    FROM entreprises e
    WHERE e.id = p.entreprise_id
      AND p.entreprise_id = ent.id
      AND p.envoye_le IS NOT NULL
      AND p.entreprise_nom IS NULL;

    GET DIAGNOSTICS touches = ROW_COUNT;
    total := total + touches;
  END LOOP;

  PERFORM set_config('app.entreprise_id', '', true);
  RAISE NOTICE 'Retours partis dont l''en-tête est figé : %', total;
END $$;
