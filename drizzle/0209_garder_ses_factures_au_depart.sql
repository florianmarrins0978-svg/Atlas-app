-- GARDER SES FACTURES AU DÉPART (ses décisions du 30 novembre et du
-- 1er décembre 2026, planche `appli/soignee/garder-ses-factures.html`).
--
-- L'artisan qui ferme son compte, ou qui résilie, répond à une question : ses
-- factures, avoirs, devis et contrats acceptés restent-ils dix ans dans Cause,
-- ou s'effacent-ils avec le reste, trente jours après la fermeture ? Rien n'est
-- choisi d'avance, et ni la fermeture ni la résiliation ne partent sans
-- réponse. Sans AUCUN geste de sa part (un impayé, une carte expirée), la
-- colonne reste vide, et vide veut dire « on garde » : la règle du 5 novembre
-- (`docs/QUESTIONS.md`, question 33) devient le défaut.
--
-- **Sa réponse est gardée** : laquelle, quand, qui, et la phrase qu'il a lue.
-- Rien de ses clients. C'est la preuve de son instruction (RGPD, article 28,
-- paragraphe 3, g) : effacer des pièces comptables sans pouvoir montrer qu'il
-- l'a demandé serait indéfendable.
--
-- **EXPAND SEUL** (`.claude/rules/deployment-safety.md`) : quatre colonnes
-- nullables sur `entreprises`, qui n'est pas sous RLS, et aucune ligne existante
-- relue ni écrite. Un code d'avant servi sur ce schéma les ignore, et garde
-- tout : c'est le défaut.
ALTER TABLE "entreprises" ADD COLUMN IF NOT EXISTS "factures_au_depart" text;
ALTER TABLE "entreprises" ADD COLUMN IF NOT EXISTS "factures_au_depart_le" timestamptz;
ALTER TABLE "entreprises" ADD COLUMN IF NOT EXISTS "factures_au_depart_par" uuid REFERENCES "users"("id") ON DELETE SET NULL;
ALTER TABLE "entreprises" ADD COLUMN IF NOT EXISTS "factures_au_depart_phrase" text;

ALTER TABLE "entreprises" DROP CONSTRAINT IF EXISTS "entreprises_factures_au_depart_ck";
ALTER TABLE "entreprises" ADD CONSTRAINT "entreprises_factures_au_depart_ck"
  CHECK (factures_au_depart IS NULL OR factures_au_depart IN ('garder', 'effacer'));
-- Une réponse sans sa date et sa phrase ne prouverait rien. Le « qui », lui,
-- peut tomber à NULL si le compte de l'utilisateur disparaît un jour : la
-- réponse reste, datée et lue.
ALTER TABLE "entreprises" DROP CONSTRAINT IF EXISTS "entreprises_factures_au_depart_complete_ck";
ALTER TABLE "entreprises" ADD CONSTRAINT "entreprises_factures_au_depart_complete_ck"
  CHECK ((factures_au_depart IS NULL) = (factures_au_depart_le IS NULL)
     AND (factures_au_depart IS NULL) = (factures_au_depart_phrase IS NULL));

-- ─── LA PORTE DE L'EFFACEMENT, ET POURQUOI ELLE A DEUX SERRURES ──────────────
--
-- Les déclencheurs d'immuabilité refusent qu'une facture émise, un avoir, un
-- devis envoyé, leurs lignes, un acompte ou le journal des paiements soient
-- supprimés. C'est ce qui fait qu'ils font foi, et cela doit rester vrai PARTOUT
-- sauf à un seul endroit : la purge d'un compte qui a répondu « Les effacer ».
--
-- Le modèle est celui de 0068 (`atlas.effacement_client`), un réglage posé par
-- la transaction de la purge. **Il ne suffit pas seul ici** : n'importe quelle
-- transaction peut poser un réglage, et ce qu'il ouvre (effacer une facture
-- émise) est bien plus grave qu'un devis envoyé jamais accepté. La seconde
-- serrure est dans la base : le compte de la ligne doit avoir répondu
-- « effacer » ET être fermé. Une injection, un appel égaré, une session volée
-- ne peuvent donc rien effacer d'un compte qui n'a pas demandé à l'être.
--
-- Les trente jours ne sont PAS recopiés ici : ils vivent dans
-- `src/lib/fermeture-compte.ts` (`resteAEffacer`), que la purge lit. Les écrire
-- deux fois, c'est s'assurer qu'un jour ils divergeront (`CLAUDE.md` §3).
CREATE OR REPLACE FUNCTION effacement_du_compte_autorise(p_entreprise uuid) RETURNS boolean
  LANGUAGE sql STABLE AS $$
  SELECT coalesce(current_setting('atlas.effacement_compte', true), '') = 'oui'
     AND EXISTS (
       SELECT 1 FROM entreprises e
        WHERE e.id = p_entreprise
          AND e.factures_au_depart = 'effacer'
          AND e.fermeture_le IS NOT NULL
          AND e.fermeture_le <= now()
     );
$$;

-- Les huit déclencheurs, repris tels que la base les porte aujourd'hui (corps
-- relevés par `pg_get_functiondef`), avec la seule porte ajoutée en tête. Rien
-- d'autre ne change : une modification reste refusée dans tous les cas, et une
-- suppression partout ailleurs.

CREATE OR REPLACE FUNCTION public.empecher_modification_devis_envoye()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  -- La porte de la migration 0209 : l'effacement d'un compte qui a répondu
  -- « Les effacer », et lui seul (voir `effacement_du_compte_autorise`).
  IF TG_OP = 'DELETE' AND effacement_du_compte_autorise(OLD.entreprise_id) THEN
    RETURN OLD;
  END IF;
  IF TG_OP = 'DELETE' THEN
    IF OLD.statut = 'envoye'
       AND coalesce(current_setting('atlas.effacement_client', true), '') <> 'oui' THEN
      RAISE EXCEPTION 'Un devis envoyé ne peut pas être supprimé (id=%)', OLD.id;
    END IF;
    RETURN OLD;
  ELSE
    -- **Aucune exception ici, et c'est le cœur du sujet.** Un devis parti ne se
    -- modifie dans aucun contexte : c'est ce qui fait qu'il fait foi.
    IF OLD.statut = 'envoye' THEN
      RAISE EXCEPTION 'Un devis envoyé est immuable (id=%)', OLD.id;
    END IF;
    RETURN NEW;
  END IF;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.empecher_modification_lignes_devis_envoye()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
  v_statut text;
  v_devis_id uuid;
BEGIN
  -- La porte de la migration 0209 : l'effacement d'un compte qui a répondu
  -- « Les effacer », et lui seul (voir `effacement_du_compte_autorise`).
  IF TG_OP = 'DELETE' AND effacement_du_compte_autorise(OLD.entreprise_id) THEN
    RETURN OLD;
  END IF;
  v_devis_id := COALESCE(NEW.devis_id, OLD.devis_id);
  SELECT statut INTO v_statut FROM devis WHERE id = v_devis_id;
  IF v_statut = 'envoye'
     AND NOT (TG_OP = 'DELETE'
              AND coalesce(current_setting('atlas.effacement_client', true), '') = 'oui') THEN
    RAISE EXCEPTION 'Impossible de modifier les lignes d''un devis envoyé (devis_id=%)', v_devis_id;
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.empecher_modification_facture_emise()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  -- La porte de la migration 0209 : l'effacement d'un compte qui a répondu
  -- « Les effacer », et lui seul (voir `effacement_du_compte_autorise`).
  IF TG_OP = 'DELETE' AND effacement_du_compte_autorise(OLD.entreprise_id) THEN
    RETURN OLD;
  END IF;
  IF TG_OP = 'DELETE' THEN
    IF OLD.statut = 'emise' THEN
      RAISE EXCEPTION 'Une facture émise ne peut pas être supprimée (id=%)', OLD.id;
    END IF;
    RETURN OLD;
  ELSE
    IF OLD.statut = 'emise' THEN
      -- Tout, SAUF ce qu'on a dit au client à propos du compte à créditer.
      IF (to_jsonb(NEW) - 'iban_signale') IS DISTINCT FROM (to_jsonb(OLD) - 'iban_signale') THEN
        RAISE EXCEPTION 'Une facture émise est immuable (id=%)', OLD.id;
      END IF;
    END IF;
    RETURN NEW;
  END IF;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.empecher_modification_lignes_facture_emise()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
  v_statut text;
  v_facture_id uuid;
BEGIN
  -- La porte de la migration 0209 : l'effacement d'un compte qui a répondu
  -- « Les effacer », et lui seul (voir `effacement_du_compte_autorise`).
  IF TG_OP = 'DELETE' AND effacement_du_compte_autorise(OLD.entreprise_id) THEN
    RETURN OLD;
  END IF;
  v_facture_id := COALESCE(NEW.facture_id, OLD.facture_id);
  SELECT statut INTO v_statut FROM factures WHERE id = v_facture_id;
  IF v_statut = 'emise' THEN
    RAISE EXCEPTION 'Impossible de modifier les lignes d''une facture émise (facture_id=%)', v_facture_id;
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.paiements_facture_au_journal()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  -- La porte de la migration 0209 : l'effacement d'un compte qui a répondu
  -- « Les effacer », et lui seul (voir `effacement_du_compte_autorise`).
  IF TG_OP = 'DELETE' AND effacement_du_compte_autorise(OLD.entreprise_id) THEN
    RETURN NULL;
  END IF;
  IF TG_OP = 'INSERT' THEN
    PERFORM journaliser_paiement('ajoute', NEW);
  ELSIF TG_OP = 'UPDATE' THEN
    -- Une écriture qui ne change rien de ce qui compte ne fait pas de ligne.
    IF (NEW.facture_id, NEW.date_paiement, NEW.montant, NEW.moyen, NEW.numero, NEW.libelle, NEW.solde, NEW.origine)
       IS DISTINCT FROM
       (OLD.facture_id, OLD.date_paiement, OLD.montant, OLD.moyen, OLD.numero, OLD.libelle, OLD.solde, OLD.origine) THEN
      PERFORM journaliser_paiement('modifie', NEW);
    END IF;
  -- Un paiement qui part parce que son ENTREPRISE est effacée n'a rien à
  -- écrire : son journal part avec elle, en cascade. L'écrire ferait échouer
  -- l'effacement (aucun contexte ne le porte), et pour rien.
  ELSIF EXISTS (SELECT 1 FROM entreprises WHERE id = OLD.entreprise_id) THEN
    PERFORM journaliser_paiement('retire', OLD);
  END IF;
  RETURN NULL;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.refuser_acompte_sur_devis_envoye()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
  statut_du_devis text;
BEGIN
  -- La porte de la migration 0209 : l'effacement d'un compte qui a répondu
  -- « Les effacer », et lui seul (voir `effacement_du_compte_autorise`).
  IF TG_OP = 'DELETE' AND effacement_du_compte_autorise(OLD.entreprise_id) THEN
    RETURN OLD;
  END IF;
  SELECT "statut" INTO statut_du_devis FROM "devis"
    WHERE "id" = COALESCE(NEW."devis_id", OLD."devis_id");
  IF statut_du_devis = 'envoye' THEN
    RAISE EXCEPTION 'Les acomptes d''un devis envoyé ne se modifient plus (devis %).',
      COALESCE(NEW."devis_id", OLD."devis_id");
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.empecher_modification_avoir()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  -- La porte de la migration 0209 : l'effacement d'un compte qui a répondu
  -- « Les effacer », et lui seul (voir `effacement_du_compte_autorise`).
  IF TG_OP = 'DELETE' AND effacement_du_compte_autorise(OLD.entreprise_id) THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'Un avoir est immuable : il ne se modifie ni ne se supprime (id=%)', OLD.id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.journal_des_paiements_immuable()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  -- La porte de la migration 0209 : l'effacement d'un compte qui a répondu
  -- « Les effacer », et lui seul (voir `effacement_du_compte_autorise`).
  IF TG_OP = 'DELETE' AND effacement_du_compte_autorise(OLD.entreprise_id) THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'Le journal des paiements ne se modifie pas : une erreur se corrige par un nouveau paiement.';
END;
$function$
;

-- ─── EFFACER UNE TABLE DU COMPTE, SANS DONNER À L'APPLICATION LE DROIT DE LE FAIRE ─
--
-- Sept tables refusent tout DELETE au rôle de l'application (`atlas_app`) :
-- le journal des paiements, les acceptations défaites, les pièces envoyées au
-- comptable et ses retours, les objectifs de l'année. C'est une défense de
-- plus, et la lui accorder pour cette purge l'ouvrirait à toute session, tous
-- les jours. La suppression passe donc par cette fonction, qui tourne sous le
-- propriétaire des tables, et refuse de rien faire hors des deux serrures :
-- le contexte posé sur CE compte, et `effacement_du_compte_autorise`.
--
-- Le nom de table ne se croit pas : il doit désigner une table de `public` qui
-- porte `entreprise_id`, et jamais `entreprises` elle-même. Ce qui reste (la
-- liste de `TABLES_QUI_RESTENT`, `src/server/repositories/fermeture-compte.ts`)
-- se décide dans le code, qui ne l'appelle pas pour elles.
CREATE OR REPLACE FUNCTION effacer_une_table_du_compte(p_table text, p_entreprise uuid) RETURNS bigint
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_nombre bigint;
BEGIN
  IF p_entreprise IS DISTINCT FROM NULLIF(current_setting('app.entreprise_id', true), '')::uuid THEN
    RAISE EXCEPTION 'Effacement refusé : le contexte n''est pas celui de ce compte';
  END IF;
  IF NOT effacement_du_compte_autorise(p_entreprise) THEN
    RAISE EXCEPTION 'Effacement refusé : ce compte n''a pas demandé à être effacé';
  END IF;
  IF p_table = 'entreprises' OR NOT EXISTS (
    SELECT 1 FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = 'public'
      JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = 'entreprise_id' AND NOT a.attisdropped
     WHERE c.relname = p_table AND c.relkind = 'r'
  ) THEN
    RAISE EXCEPTION 'Effacement refusé : % n''est pas une table d''un compte', p_table;
  END IF;
  EXECUTE format('DELETE FROM %I WHERE entreprise_id = $1', p_table) USING p_entreprise;
  GET DIAGNOSTICS v_nombre = ROW_COUNT;
  RETURN v_nombre;
END;
$$;
REVOKE ALL ON FUNCTION effacer_une_table_du_compte(text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION effacer_une_table_du_compte(text, uuid) TO atlas_app;

-- ─── LE JOURNAL DES PAIEMENTS N'AVAIT AUCUNE RÈGLE POUR S'EFFACER ─────────────
--
-- Sous FORCE RLS, il ne porte que deux règles : lire et ajouter. Sans règle de
-- suppression, un DELETE n'y voit AUCUNE ligne, ne lève rien, et la purge se
-- croirait finie (le piège de `.claude/rules/migrations.md`, vu rouge par
-- `test-fermeture-compte-db.ts` : la ligne « ajoute » restait). La règle neuve
-- ne s'ouvre qu'avec les deux serrures, et le déclencheur d'immuabilité les
-- revérifie : partout ailleurs, le journal reste ce qu'il est, sans retour.
DROP POLICY IF EXISTS "journal_des_paiements_effacement_du_compte" ON "journal_des_paiements";
CREATE POLICY "journal_des_paiements_effacement_du_compte" ON "journal_des_paiements"
  FOR DELETE
  USING (
    entreprise_id = NULLIF(current_setting('app.entreprise_id', true), '')::uuid
    AND effacement_du_compte_autorise(entreprise_id)
  );
