-- LE VERROU DE LA TABLE DES ENTREPRISES, PREMIER TEMPS — sa réponse du
-- 27 décembre 2026 : « Et pour la 4, non, tu vas le faire toi. »
--
-- ════════════════════════════════════════════════════════════════════════════
-- **LA SEULE TABLE D'ARTISAN SANS RLS.** Son nom, son SIRET, son IBAN, ses
-- adresses, la clé de son logo : sous le contexte de A, la ligne de B se lit et
-- s'écrit (audit d'octobre 2026, `docs/audit-2026-10-etape-2.md` ; la fuite du
-- logo du 29 août, `src/app/api/fichiers/[...key]`). Seul le `where id = …` de
-- chaque requête du dépôt la protège. Il reste : le verrou s'ajoute derrière
-- lui, comme sur les photos et les logos.
--
-- **EN DEUX TEMPS** (`CLAUDE.md`, invariant 9). La RLS allumée, l'ancien code
-- ne tourne plus : la création d'un compte posait son entreprise sans contexte,
-- et les tâches planifiées lisaient la table sans contexte. Or le déploiement
-- de Scaleway applique les migrations AVANT de basculer l'image, et son retour
-- arrière garde les migrations. Donc :
--   1. CETTE migration, avec le code qui marche dans les deux états : la seule
--      fonction dont ce code a besoin. Aucune ligne n'est touchée, aucune
--      lecture ne change ;
--   2. une migration ultérieure, une fois ce code servi partout, pose les deux
--      politiques ET allume la RLS, d'un seul geste
--      (`docs/lot-verrou-des-entreprises-second-temps.md`). Une politique posée sur
--      une table dont la RLS est éteinte ne protège rien et laisse croire le
--      contraire : `test-isolation-contexte-vide-db.ts` la dénonce.
--
-- **`identifiants_des_entreprises()`** : les tâches planifiées (impayés,
-- fermetures, préavis, notifications) parcourent toutes les entreprises. Elles
-- reçoivent les IDENTIFIANTS, et rien d'autre ; chaque ligne se lit ensuite sous
-- le contexte de son entreprise (`lireChaqueEntreprise`,
-- `src/server/db/chaque-entreprise.ts`). SECURITY DEFINER : sous la RLS allumée,
-- elle lira la liste par la politique de lecture du propriétaire, que le second
-- temps pose.
--
-- **Ce qui a été écarté, et pourquoi.**
--   `NO FORCE` au second temps (le propriétaire passerait outre) : il écrirait
--     aussi sans contexte, et une migration mal bouclée toucherait toutes les
--     lignes ;
--   un réglage « planificateur » qui ouvrirait la table (le modèle de
--     `app.lecteur_des_idees`, 0170) : l'appli peut le poser, et il ouvrirait
--     TOUTES les colonnes de toutes les entreprises, IBAN compris ;
--   une lecture par les membres (`app.utilisateur_id`) : aucun chemin du dépôt
--     ne lit une entreprise sous ce seul contexte (vérifié le 27 décembre 2026,
--     `grep -rln "set_config('app.utilisateur_id'" src`). Elle s'ajoutera le
--     jour où un écran en aura besoin, pas avant.
-- ════════════════════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION public.identifiants_des_entreprises()
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT id FROM public.entreprises ORDER BY created_at, id
$$;

-- `REVOKE … FROM PUBLIC` d'abord : PostgreSQL accorde `EXECUTE` à `PUBLIC` sur
-- toute fonction neuve (le même ordre que 0195).
REVOKE ALL ON FUNCTION public.identifiants_des_entreprises() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.identifiants_des_entreprises() TO atlas_app;
