-- LE CONTRAT D'ENTRETIEN ENVOYÉ GARDE SON EN-TÊTE.
--
-- Le même défaut que le retour d'intervention (0267), trouvé en cherchant
-- ailleurs : envoyé, puis signé par le client sur son lien, le contrat figeait
-- ses prestations et sa période (l'empreinte), mais sa page et son PDF
-- relisaient l'entreprise du jour (son nom, sa forme, son SIRET, sa décennale,
-- son médiateur, son IBAN…) et le client du jour (son nom, son adresse, son
-- téléphone). Une entreprise renommée, un client qui déménage, et un contrat
-- signé changeait. Sa règle du 26 décembre 2026 : *« une fiche qui est signée,
-- arrêtée, on ne peut pas modifier les informations »* ; sa réponse du
-- 27 décembre 2026 pour le retour : figer tout l'en-tête, comme le devis et la
-- facture. Le contrat fige désormais à l'envoi l'émetteur tel que la facture le
-- fige (`identiteDeLEmetteur`) et le client tel que son papier l'imprime, dans
-- une seule colonne (`EnTeteDuContrat`) : vingt-six colonnes recopieraient la
-- liste de l'émetteur, qu'une seule fonction tient.
--
-- =========================================================================
-- Les contrats déjà partis : figés sur ce qu'ils montrent aujourd'hui
-- =========================================================================
--
-- Ce que leur en-tête portait le jour de l'envoi n'est écrit nulle part. Ce
-- qu'ils montrent aujourd'hui, si : leur page et leur PDF lisent l'entreprise
-- et le client du jour. La migration fige CELA, avec les clés que le code lit
-- (`identiteDeLEmetteur`, `src/server/repositories/factures.ts`) ; le capital
-- en texte, comme le code le reçoit de la base.
--
-- **Un écart à `.claude/rules/migrations.md`, écrit ici** (« une ligne qu'on ne
-- sait pas convertir reçoit « non enregistré », jamais une valeur plausible ») :
-- « non enregistré » s'imprimerait à la place du nom de l'entreprise, de son
-- SIRET et du nom du client, que ces contrats portent depuis leur envoi. Ce qui
-- est figé n'est pas deviné : c'est ce que le document montre au jour dit. Un
-- contrat dont le client a disparu garde un client vide : rien ne s'invente.
--
-- **FORCE RLS** : `contrats_entretien` et `clients` sont sous RLS forcée, et
-- `atlas_owner` n'a pas BYPASSRLS. On boucle par entreprise en posant son
-- contexte (modèle : 0037, 0267), et l'on compte.
--
-- **EXPAND SEUL** : une colonne neuve, nullable. Le code d'avant l'ignore. S'il
-- envoyait un contrat pendant la mise en ligne, ce contrat n'aurait pas
-- d'en-tête figé, et se lirait sur le jour, comme ce code le lisait
-- (`enTeteDuContrat`). La contrainte « parti, donc figé » viendra dans un
-- déploiement ultérieur (`TODO.md`).

ALTER TABLE "contrats_entretien" ADD COLUMN IF NOT EXISTS "en_tete_fige" jsonb;

DO $$
DECLARE
  ent record;
  touches integer;
  total integer := 0;
BEGIN
  FOR ent IN SELECT id FROM entreprises LOOP
    PERFORM set_config('app.entreprise_id', ent.id::text, true);

    UPDATE contrats_entretien k
    SET en_tete_fige = jsonb_build_object(
          'entrepriseNom', e.nom,
          'entrepriseAdresse', e.adresse,
          'entrepriseSiret', e.siret,
          'entrepriseNumeroRm', e.numero_rm,
          'entrepriseEmail', e.email,
          'entrepriseTelephone', e.telephone,
          'entrepriseIban', e.iban,
          'entrepriseTitulaireCompte', e.titulaire_compte,
          'entrepriseFormeJuridique', e.forme_juridique,
          'entrepriseCapitalSocial', e.capital_social::text,
          'entrepriseVilleRcs', e.ville_rcs,
          'entrepriseAssureurDecennale', e.assureur_decennale,
          'entrepriseAdresseAssureurDecennale', e.adresse_assureur_decennale,
          'entrepriseAttestationDecennaleCle', e.attestation_decennale_cle,
          'entrepriseAttestationDecennaleMime', e.attestation_decennale_mime,
          'entrepriseContratDecennale', e.contrat_decennale,
          'entrepriseCouvertureDecennale', e.couverture_decennale,
          'entrepriseMediateurNom', e.mediateur_nom,
          'entrepriseMediateurCoordonnees', e.mediateur_coordonnees,
          'entrepriseMentionsLegalesPosition', e.mentions_legales_position,
          'entrepriseRegimeTva', e.regime_tva,
          'entrepriseNumeroTva', e.numero_tva,
          'clientNom', (SELECT c.nom FROM clients c WHERE c.id = k.client_id),
          'clientCivilite', (SELECT c.civilite FROM clients c WHERE c.id = k.client_id),
          'clientAdresse', (SELECT c.adresse FROM clients c WHERE c.id = k.client_id),
          'clientTelephone', (SELECT c.telephone FROM clients c WHERE c.id = k.client_id)
        )
    FROM entreprises e
    WHERE e.id = k.entreprise_id
      AND k.entreprise_id = ent.id
      AND k.statut <> 'brouillon'
      AND k.en_tete_fige IS NULL;

    GET DIAGNOSTICS touches = ROW_COUNT;
    total := total + touches;
  END LOOP;

  PERFORM set_config('app.entreprise_id', '', true);
  RAISE NOTICE 'Contrats partis dont l''en-tête est figé : %', total;
END $$;
