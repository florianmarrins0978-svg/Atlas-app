-- LE VERROU DE LA TABLE DES ENTREPRISES, SECOND TEMPS : SES POLITIQUES, ET SA
-- RLS ALLUMÉE — sa réponse du 27 décembre 2026 : « Et pour la 4, non, tu vas le
-- faire toi. »
--
-- ════════════════════════════════════════════════════════════════════════════
-- Le premier temps (0271) a posé `identifiants_des_entreprises()` et le code
-- qui marche dans les deux états. Celle-ci n'est partie qu'une fois ce code
-- servi (`CLAUDE.md`, invariant 9 ; `docs/lot-verrou-des-entreprises-second-temps.md`) :
-- le 27 décembre 2026 à 22 h 07 (UTC), le conteneur `cause` de Scaleway servait
-- `34c26ea5a`, ses migrations 0269 à 0271 jouées, l'adresse publique vérifiée
-- par le déploiement. Le déploiement joue les migrations AVANT de basculer
-- l'image, et son retour arrière les garde : c'est donc ce code-là qui tourne
-- quand celle-ci s'applique, et lui qui revient si la bascule échoue. Son
-- espace prend `main` à l'allumage, migre, puis lance le serveur : il reçoit
-- les deux temps ensemble. Par le bouton de Réglages, qui tire `main` puis
-- migre pendant que le serveur tourne, l'ancien code ne sert après celle-ci que
-- le temps que le veilleur coupe et reconstruit le serveur
-- (`src/lib/issue-mise-a-jour.ts`) ; sans veilleur, jusqu'à ce qu'il rouvre
-- l'espace, comme l'écran le lui dit. Les politiques et la RLS partent
-- ensemble : une politique sur une table dont la RLS est éteinte ne protège
-- rien.
--
-- **ELLE CONTRACTE LA BASE** : un code d'avant 0271 n'y tourne plus (il crée
-- les comptes sans contexte, et ses tournées de nuit n'y voient aucun compte).
-- La ligne qui suit l'écrit pour le retour arrière manuel de Scaleway, qui
-- refuse un commit qui ne l'a pas (`scripts/plancher-du-retour.mjs`).
-- Plancher du code : 0271_verrou_des_entreprises.sql
--
-- **DEUX POLITIQUES, ET RIEN D'AUTRE.**
--
--   1. `tenant_isolation` : sa propre ligne, sous son contexte, la même forme
--      que les autres tables d'entreprise ; la clé de cette table est `id`, et
--      non `entreprise_id`. Le `WITH CHECK` vaut pour la création : une
--      entreprise ne naît que sous son propre contexte, posé avant l'insertion
--      (`poserLEntrepriseNeuve`, `src/server/repositories/entreprises.ts`).
--
--   2. `entreprises_lecture_du_proprietaire` : `atlas_owner` LIT la liste sans
--      contexte, et n'écrit qu'avec. Trois lecteurs en ont besoin, et aucun
--      n'est l'appli : les migrations, qui bouclent sur les entreprises pour
--      poser le contexte de chacune (le modèle de 0037, `.claude/rules/
--      migrations.md`) ; `etat_de_l_essai_du_siren` (0195), qui regarde si
--      l'entreprise d'un SIREN déjà essayé existe encore ; et
--      `identifiants_des_entreprises()` (0271). L'appli ne se connecte jamais
--      sous ce rôle (`DATABASE_ADMIN_URL` n'apparaît nulle part dans `src/`).
--
-- `FORCE` : sans lui, le propriétaire de la table (les migrations) passerait
-- outre et écrirait sans contexte.
--
-- AUCUNE LIGNE N'EST TOUCHÉE.
-- ════════════════════════════════════════════════════════════════════════════

DROP POLICY IF EXISTS tenant_isolation ON public.entreprises;
CREATE POLICY tenant_isolation ON public.entreprises
  USING (id = NULLIF(current_setting('app.entreprise_id', true), '')::uuid)
  WITH CHECK (id = NULLIF(current_setting('app.entreprise_id', true), '')::uuid);

DROP POLICY IF EXISTS entreprises_lecture_du_proprietaire ON public.entreprises;
CREATE POLICY entreprises_lecture_du_proprietaire ON public.entreprises
  FOR SELECT TO atlas_owner
  USING (true);

ALTER TABLE public.entreprises ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.entreprises FORCE ROW LEVEL SECURITY;
