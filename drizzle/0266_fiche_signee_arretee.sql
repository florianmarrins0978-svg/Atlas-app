-- UNE FICHE DE SÉCURITÉ SIGNÉE EST ARRÊTÉE : ce qu'elle dit du chantier aussi.
--
-- Sa règle du 26 décembre 2026 : *« une fiche qui est signée, arrêtée, on ne
-- peut pas modifier les informations »*. Le contenu d'une fiche signée ne se
-- réécrivait déjà plus ; mais son PDF relisait le chantier du jour : déplacé au
-- planning, renommé, réadressé, un nouveau devis, un client renommé, et la
-- fiche signée imprimait une autre date, un autre nom, une autre adresse que
-- ce qui avait été signé.
--
-- `chantier_signe` : les six informations que la fiche imprime du chantier,
-- et `arreteLe`, quand elles ont été lues (`ChantierSigne`,
-- `src/lib/fiche-securite.ts`). Écrites à la signature (`signerLaFiche`),
-- effacées par « Modifier » (`rouvrirLaFiche`), relues de là tant que la fiche
-- est signée, par une seule règle (`ceQueDitLaFiche`).
--
-- `carte_signee` : la carte IGN que la fiche imprime, gardée à sa signature
-- (sa réponse du 27 décembre 2026 : *« il faut [la] garde[r] au moment de la
-- signature »*). Refaite à chaque impression, elle changeait avec le plan de
-- l'IGN, ou manquait le jour où l'IGN ne répondait pas. Une image PNG en base64
-- et son `arreteLe` (`CarteSignee`, `src/lib/carte-du-point.ts`), faite juste
-- après la signature (`signerLaFicheAction`), effacée par « Modifier », lue par
-- la même règle que le chantier (`arretDeLaSignature`). Seule une carte entière
-- se garde : l'IGN muet ou une tuile manquante ce jour-là, l'impression
-- suivante réessaie. Les fiches signées
-- avant elle n'en ont pas : leur carte du jour de la signature n'a été écrite
-- nulle part, et une migration ne peut pas la refaire (il faudrait l'IGN). La
-- première impression qui suit la fait et la garde (`laCarteDeLaFicheSignee`),
-- comme cette migration arrête leur chantier le jour où elle passe.
--
-- =========================================================================
-- Les fiches signées avant elle : arrêtées sur le chantier d'aujourd'hui
-- =========================================================================
--
-- Ce qu'elles disaient le jour de leur signature n'est écrit nulle part : le
-- chantier a pu changer depuis. Ce qu'elles impriment aujourd'hui, si : leur
-- PDF le lit sur le chantier. La migration arrête CELA, et `arreteLe` dit le
-- jour où elle l'a lu, pas celui de la signature : rien n'est donné pour ce que
-- la fiche disait en la signant.
--
-- **Un écart à `.claude/rules/migrations.md`, écrit ici** (« une ligne qu'on ne
-- sait pas convertir reçoit « non enregistré », jamais une valeur plausible ») :
-- « non enregistré » imprimerait ce mot à la place du nom, de l'adresse et de
-- la date que ces fiches impriment depuis leur signature, et que la loi
-- demande de garder deux ans. Ce qui est arrêté n'est pas deviné : c'est ce
-- que le document montre au jour dit.
--
-- Chaque information se lit comme `contexteDuChantier` la lit : le nom et
-- l'adresse du chantier, sa date planifiée, le numéro de son devis de plus
-- haute version, le nom de l'entreprise, celui du client (vide : aucun).
--
-- `fiches_securite`, `chantiers`, `clients` et `devis` portent la RLS en mode
-- FORCÉ : sans `app.entreprise_id`, l'UPDATE ne voit aucune ligne et passe sans
-- un mot. On boucle sur les entreprises en posant le contexte de chacune
-- (modèle : 0037), et l'on compte ce qui a été écrit.
--
-- **EXPAND SEUL** : deux colonnes neuves, nullables. Le code d'avant ne les
-- connaît pas et tourne tel quel pendant le déploiement : son « Modifier » retire la
-- signature sans effacer l'arrêt, et sa signature en pose une nouvelle sans en
-- écrire. Un arrêt sans signature, ou plus ancien qu'elle, n'est donc pas le
-- sien : la fiche se lit sur le chantier du jour, comme ce code l'imprimait
-- (`arretDeLaSignature`), et sa carte se refait, puis se garde. La
-- contrainte « signée, donc arrêtée par sa signature » viendra dans un
-- déploiement ultérieur (`TODO.md`).

ALTER TABLE "fiches_securite" ADD COLUMN IF NOT EXISTS "chantier_signe" jsonb;
ALTER TABLE "fiches_securite" ADD COLUMN IF NOT EXISTS "carte_signee" jsonb;

DO $$
DECLARE
  ent record;
  touches integer;
  total integer := 0;
BEGIN
  FOR ent IN SELECT id FROM entreprises LOOP
    PERFORM set_config('app.entreprise_id', ent.id::text, true);

    UPDATE fiches_securite f
    SET chantier_signe = jsonb_build_object(
      'chantierNom', c.nom,
      'numeroDevis', (
        SELECT d.numero_commercial FROM devis d
        WHERE d.chantier_id = c.id
        ORDER BY d.numero_version DESC
        LIMIT 1
      ),
      'adresse', c.adresse_chantier,
      'datePlanifiee', to_char(c.date_planifiee, 'YYYY-MM-DD'),
      'entrepriseNom', coalesce(e.nom, ''),
      'clientNom', NULLIF(cl.nom, ''),
      'arreteLe', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
    )
    FROM chantiers c
    LEFT JOIN entreprises e ON e.id = ent.id
    LEFT JOIN clients cl ON cl.id = c.client_id
    WHERE c.id = f.chantier_id
      AND f.signee_le IS NOT NULL
      AND f.chantier_signe IS NULL;

    GET DIAGNOSTICS touches = ROW_COUNT;
    total := total + touches;
  END LOOP;

  PERFORM set_config('app.entreprise_id', '', true);
  RAISE NOTICE 'Fiches signées arrêtées sur leur chantier : %', total;
END $$;
