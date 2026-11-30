-- LE JOURNAL DES PAIEMENTS : rien de ce qui a été encaissé ne s'efface sans
-- trace, et l'écran n'en montre rien.
--
-- **Pourquoi.** Un logiciel qui note les paiements de clients particuliers est,
-- pour les impôts, un logiciel de caisse (CGI art. 286, I, 3° bis ;
-- BOI-TVA-DECLA-30-10-30 § 40). Il doit être inaltérable : une erreur se
-- corrige, mais la saisie d'origine et sa correction restent lisibles ; chaque
-- enregistrement est chaîné au précédent ; tout se conserve six ans. Sans cela,
-- l'éditeur ne peut pas signer l'attestation (BOI-LETTRE-000242), et l'artisan
-- à la TVA risque 7 500 € par logiciel (`docs/A-FAIRE.md` §19).
--
-- **Sa remarque du 29 novembre 2026, sur la planche « Rien ne s'efface »** :
-- une erreur de saisie (500 € au lieu de 300 €) doit se corriger simplement,
-- sans historique à l'écran. La trace vit donc ICI, en coulisse, comme
-- proposé et suivi de son « Continu » du 30 novembre : l'écran ne change pas,
-- « Retirer » et « Remettre » marchent comme avant.
--
-- =========================================================================
-- Pourquoi un DÉCLENCHEUR, et non un appel dans chaque fonction du code
-- =========================================================================
--
-- Six chemins écrivent `paiements_facture` (noter, corriger, retirer, remettre,
-- l'interrupteur « acquittée », l'effacement d'une facture en brouillon, en
-- cascade). Un appel ajouté dans chacun finirait par en oublier un, et le
-- journal mentirait sans erreur. Posé sur la table, il voit tout, y compris
-- un chemin écrit demain.
--
-- =========================================================================
-- Pourquoi l'application ne peut QUE LIRE ce journal
-- =========================================================================
--
-- `atlas_app` n'a que SELECT : il ne peut ni écrire une ligne fabriquée, ni en
-- corriger, ni en effacer. Seule la fonction ci-dessous écrit, au nom du
-- propriétaire (SECURITY DEFINER), et seulement depuis le déclencheur. Le
-- propriétaire reste sous FORCE RLS : il écrit dans l'entreprise du contexte,
-- jamais ailleurs. Une modification est refusée par la base elle-même.
--
-- =========================================================================
-- Le chaînage
-- =========================================================================
--
-- Chaque ligne porte l'empreinte (SHA-256) de son contenu ET de l'empreinte de
-- la ligne d'avant, entreprise par entreprise. Changer une ligne ancienne casse
-- toutes celles qui suivent : c'est ce qui rend une retouche visible. Un verrou
-- par entreprise, le temps de la transaction, empêche deux écritures
-- simultanées de se greffer sur la même ligne d'avant.
--
-- =========================================================================
-- Base habitée
-- =========================================================================
--
-- Les paiements déjà là entrent au journal comme « repris », un par un, dans
-- l'ordre où ils ont été notés. `paiements_facture` est sous FORCE RLS : la
-- reprise boucle par entreprise en posant son contexte (modèle 0037), et elle
-- compte ce qu'elle a repris. Ce compte se fait sous le même contexte que la
-- reprise : aveugle, il serait aveugle aussi. C'est l'épreuve
-- `scripts/test-migration-0202-base-habitee.ts` qui prouve qu'elle voit les
-- lignes, et qui rougit si le contexte manque.
--
-- **Qui a fait le geste n'est pas noté** : `withEntreprise` ne pose que
-- l'entreprise. Poser aussi l'utilisateur ouvrirait les tables cloisonnées par
-- personne dans toutes ses transactions : une décision à part (`TODO.md`).

CREATE TABLE "journal_des_paiements" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "entreprise_id" uuid NOT NULL REFERENCES "entreprises"("id") ON DELETE CASCADE,
  -- Le rang dans la chaîne de l'entreprise : 1, 2, 3… sans trou.
  "rang" bigint NOT NULL,
  "geste" text NOT NULL CHECK ("geste" IN ('repris', 'ajoute', 'modifie', 'retire')),
  -- Ni clé étrangère vers le paiement ni vers la facture : le journal survit
  -- à leur effacement, c'est son rôle.
  "paiement_id" uuid NOT NULL,
  "facture_id" uuid NOT NULL,
  -- Le paiement tel qu'il est APRÈS le geste ; pour « retire », tel qu'il était.
  "date_paiement" date NOT NULL,
  "montant" numeric(12, 2) NOT NULL,
  "moyen" text,
  "numero" text,
  "libelle" text,
  "solde" boolean NOT NULL,
  "origine" text NOT NULL,
  "ecrit_le" timestamptz NOT NULL,
  "empreinte_precedente" text NOT NULL,
  "empreinte" text NOT NULL,
  CONSTRAINT "journal_des_paiements_rang_unique" UNIQUE ("entreprise_id", "rang")
);

CREATE INDEX "journal_des_paiements_paiement_idx" ON "journal_des_paiements" ("entreprise_id", "paiement_id");

ALTER TABLE "journal_des_paiements" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "journal_des_paiements" FORCE ROW LEVEL SECURITY;
CREATE POLICY "journal_des_paiements_lecture" ON "journal_des_paiements" FOR SELECT
  USING ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid);
CREATE POLICY "journal_des_paiements_ecriture" ON "journal_des_paiements" FOR INSERT
  WITH CHECK ("entreprise_id" = NULLIF(current_setting('app.entreprise_id', true), '')::uuid);
-- Aucune politique pour UPDATE ni DELETE : même accordés, ils ne verraient
-- aucune ligne. Et les privilèges par défaut en donnent quatre : on les rend.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON "journal_des_paiements" FROM atlas_app;
GRANT SELECT ON "journal_des_paiements" TO atlas_app;

-- Une ligne écrite ne se réécrit pas, quel que soit le rôle.
CREATE FUNCTION journal_des_paiements_immuable() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Le journal des paiements ne se modifie pas : une erreur se corrige par un nouveau paiement.';
END;
$$;
CREATE TRIGGER journal_des_paiements_immuable
  BEFORE UPDATE ON "journal_des_paiements"
  FOR EACH ROW EXECUTE FUNCTION journal_des_paiements_immuable();

-- Le contenu chaîné. L'ordre et la forme de chaque champ sont FIXES : changer
-- une virgule ici rendrait fausses toutes les empreintes déjà écrites.
CREATE FUNCTION journaliser_paiement(p_geste text, p paiements_facture) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_rang bigint;
  v_avant text;
  v_quand timestamptz := clock_timestamp();
  v_contenu text;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('journal_des_paiements:' || p.entreprise_id::text, 0));
  SELECT j.rang, j.empreinte INTO v_rang, v_avant
    FROM journal_des_paiements j
   WHERE j.entreprise_id = p.entreprise_id
   ORDER BY j.rang DESC
   LIMIT 1;
  v_rang := COALESCE(v_rang, 0) + 1;
  v_avant := COALESCE(v_avant, repeat('0', 64));
  v_contenu := concat_ws('|',
    v_avant, p.entreprise_id::text, v_rang::text, p_geste, p.id::text, p.facture_id::text,
    to_char(p.date_paiement, 'YYYY-MM-DD'), p.montant::text, COALESCE(p.moyen, ''),
    COALESCE(p.numero, ''), COALESCE(p.libelle, ''), CASE WHEN p.solde THEN '1' ELSE '0' END,
    p.origine, to_char(v_quand AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'));
  INSERT INTO journal_des_paiements (
    entreprise_id, rang, geste, paiement_id, facture_id, date_paiement, montant, moyen, numero,
    libelle, solde, origine, ecrit_le, empreinte_precedente, empreinte
  ) VALUES (
    p.entreprise_id, v_rang, p_geste, p.id, p.facture_id, p.date_paiement, p.montant, p.moyen, p.numero,
    p.libelle, p.solde, p.origine, v_quand, v_avant,
    encode(sha256(convert_to(v_contenu, 'UTF8')), 'hex')
  );
END;
$$;
REVOKE ALL ON FUNCTION journaliser_paiement(text, paiements_facture) FROM PUBLIC;

CREATE FUNCTION paiements_facture_au_journal() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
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
$$;

CREATE TRIGGER paiements_facture_au_journal
  AFTER INSERT OR UPDATE OR DELETE ON "paiements_facture"
  FOR EACH ROW EXECUTE FUNCTION paiements_facture_au_journal();

-- La reprise des paiements déjà là, entreprise par entreprise, et comptée.
DO $$
DECLARE
  ent record;
  p paiements_facture;
  attendus bigint;
  repris bigint;
BEGIN
  FOR ent IN SELECT id FROM entreprises LOOP
    PERFORM set_config('app.entreprise_id', ent.id::text, true);
    SELECT count(*) INTO attendus FROM paiements_facture WHERE entreprise_id = ent.id;
    FOR p IN SELECT * FROM paiements_facture WHERE entreprise_id = ent.id ORDER BY created_at, id LOOP
      PERFORM journaliser_paiement('repris', p);
    END LOOP;
    SELECT count(*) INTO repris FROM journal_des_paiements WHERE entreprise_id = ent.id AND geste = 'repris';
    IF repris <> attendus THEN
      RAISE EXCEPTION 'Reprise du journal incomplète pour %: % paiement(s), % repris', ent.id, attendus, repris;
    END IF;
  END LOOP;
  PERFORM set_config('app.entreprise_id', '', true);
END;
$$;
