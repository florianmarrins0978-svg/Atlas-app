-- LE JOUR DE SA RÉPONSE SUR L'ARROSAGE (sa demande du 26 décembre 2026).
--
-- Sa demande, mot pour mot : « lorsque je rédige un devis avec un arrosage
-- automatique et que ce devis est accepté, qu'automatiquement tu enregistres
-- que c'est un client qui a un arrosage automatique et donc potentiellement un
-- hivernage, et que l'application me le propose d'elle-même en temps et en
-- heure. »
--
-- **La pièce est la mémoire, pas la colonne.** Un devis accepté qui écrit
-- « arrosage automatique » dit que le client en a un (`sonArrosage`,
-- `src/lib/hivernage.ts`) : rien ne se recopie sur le client à l'acceptation,
-- qui s'écrit par plusieurs chemins (le lien, le papier) et se défait. Ce qu'il
-- faut savoir en plus, c'est QUAND il a répondu lui-même : un « Non » donné à
-- une facture d'« arrosage de reprise » ne doit pas cacher le réseau qu'un
-- devis posera l'année d'après, et un « Non » donné après le devis doit garder
-- le dernier mot. Une pièce strictement plus tardive que ce jour passe devant.
--
-- **SES RÉPONSES D'AVANT REÇOIVENT UN PLAFOND, PAS UN JOUR SUPPOSÉ.** Elles ont
-- toutes été données au plus tard le jour où cette migration passe : son
-- espace l'applique à l'allumage, avant de servir le code qui date chaque
-- réponse (`saReponseSurLArrosage`). Ce jour est donc vrai comme borne, et la
-- règle ne lui demande rien d'autre : un devis accepté après lui est plus
-- tardif à coup sûr, et l'emporte ; un devis accepté avant ou le même jour
-- laisse le dernier mot à sa réponse, comme quand l'ordre ne se sait pas. Sans
-- ce plafond, un client à qui il a répondu « Non » en novembre ne se verrait
-- jamais proposer l'hivernage du réseau qu'il lui pose ensuite, puisque
-- « Non » ne se redemande pas (sa revue du 26 décembre). Le jour se compte à
-- l'heure de Paris, comme `jourIso`.
--
-- **FORCE RLS sur `clients`** (`.claude/rules/migrations.md`) : le propriétaire
-- n'y voit aucune ligne sans contexte. On boucle donc par entreprise (modèle :
-- `0037_mr_plutot_que_monsieur.sql`) et l'on compte ce qui est touché. Seules
-- les lignes qui portent une réponse (oui ou non) reçoivent un jour ; « jamais
-- demandé » reste sans jour, et `updated_at` ne bouge pas : ce n'est pas lui
-- qui a touché le client. Éprouvée sur une base habitée :
-- `scripts/test-migration-0269-base-habitee.ts`.
--
-- La colonne est nullable (étendre seul, `.claude/rules/deployment-safety.md`) :
-- un code d'avant servi sur ce schéma l'ignore.

ALTER TABLE "clients" ADD COLUMN IF NOT EXISTS "arrosage_repondu_le" date;

DO $$
DECLARE
  ent record;
  touches integer;
  total integer := 0;
  plafond date := (now() AT TIME ZONE 'Europe/Paris')::date;
BEGIN
  FOR ent IN SELECT id FROM entreprises LOOP
    PERFORM set_config('app.entreprise_id', ent.id::text, true);

    UPDATE clients
    SET arrosage_repondu_le = plafond
    WHERE arrosage_automatique IS NOT NULL
      AND arrosage_repondu_le IS NULL;

    GET DIAGNOSTICS touches = ROW_COUNT;
    total := total + touches;
  END LOOP;

  PERFORM set_config('app.entreprise_id', '', true);
  RAISE NOTICE 'Réponses sur l''arrosage plafonnées au % : %', plafond, total;
END $$;
