-- UNE DATE SE DIT UNE FOIS, AUSSI SOUS LES PRIX DÉJÀ ÉCRITS.
-- Sa demande du 28 décembre 2026 : *« Retire moi les ancien date »*.
--
-- Un document déposé sans nom prend sa date pour nom (« Devis du 27/12/2026 »,
-- `garderLeFichier`). La source de ses prix redisait cette date : « Lu sur le
-- devis « Devis du 27/12/2026 » du 27/12/2026 ». Le code ne l'écrit plus
-- depuis `jourHorsDuNom` (`src/lib/devis-fournisseur-lu.ts`) ; la source est
-- un texte rangé avec chaque prix, et ceux d'avant la gardaient.
--
-- **Ce qu'elle touche** : la seule forme que `sourceDuDevisLu` et
-- `sourceDeLaFactureLue` écrivaient (« Lu sur le devis « N » du J », « Lu sur
-- la facture « N » du J »), et seulement quand N contient J : la règle même de
-- `jourHorsDuNom` (`nom.includes(jour)`). Un nom qui porte une autre date, ou
-- aucune, garde sa phrase ; un prix tapé, augmenté ou d'une étiquette n'a pas
-- cette forme. Les prix retirés aussi : « Annuler » en rend, et une phrase
-- rendue doit être celle d'aujourd'hui. Aucun montant, aucun jour, aucun lien
-- ne bouge : `source` seule. Rejouée, elle ne trouve plus rien.
--
-- **Sous FORCE RLS**, le propriétaire ne voit aucune ligne sans contexte
-- (`.claude/rules/migrations.md`) : la table passe en NO FORCE le temps de la
-- réécriture, et FORCE revient à la fin, dans la même transaction (le lanceur
-- en ouvre une par fichier, `scripts/run-migrations.ts`). Ce qui est réécrit
-- se compte (`GET DIAGNOSTICS`). Éprouvée sur une base habitée :
-- `scripts/test-migration-0275-base-habitee.ts`.
ALTER TABLE "prix_achat" NO FORCE ROW LEVEL SECURITY;

DO $$
DECLARE
  touchees integer;
BEGIN
  UPDATE "prix_achat" p
     SET "source" = lu.m[1]
    FROM (
      SELECT "id", regexp_match("source", '^(Lu sur (?:le devis|la facture) « (.*) ») du ([0-9]{2}/[0-9]{2}/[0-9]{4})$') AS m
        FROM "prix_achat"
    ) lu
   WHERE lu."id" = p."id"
     AND lu.m IS NOT NULL
     AND position(lu.m[3] IN lu.m[2]) > 0;
  GET DIAGNOSTICS touchees = ROW_COUNT;
  RAISE NOTICE 'Sources dont la date redite part : %', touchees;
END $$;

ALTER TABLE "prix_achat" FORCE ROW LEVEL SECURITY;
