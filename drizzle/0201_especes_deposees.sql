-- LES ESPÈCES DÉPOSÉES : une réponse de plus à « pourquoi cet argent est
-- entré ? » sur une ligne de la banque.
--
-- Sa planche « Le FEC, deux cas » (`appli/soignee/fec-deux-cas.html`),
-- validée le 29 novembre 2026 : les espèces reçues d'un client entrent en
-- caisse (530) ; leur dépôt à la banque les fait sortir de la caisse par le
-- compte des virements internes (58). La ligne de la banque le dit d'une
-- réponse, `especes`, et le dossier écrit les deux moitiés.
--
-- **EXPAND SEUL** : la contrainte s'élargit d'une valeur. Les lignes déjà là
-- portent une des neuf réponses d'avant (0150 les tenait), donc aucune ne peut
-- la violer ; le code d'avant ne l'écrit jamais et tourne tel quel. Rien ne se
-- lit ni ne se réécrit : pas de question de RLS.
ALTER TABLE "mouvements_bancaires"
  DROP CONSTRAINT IF EXISTS "mouvements_bancaires_motif_check",
  ADD CONSTRAINT "mouvements_bancaires_motif_check"
    CHECK ("motif" IS NULL OR "motif" IN (
      'fournisseur', 'salaire', 'loyer', 'impots', 'pret', 'perso',
      'remboursement', 'aide', 'entre_comptes', 'especes'
    ));
