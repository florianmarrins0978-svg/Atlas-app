-- « NOUVEAU DEPUIS VOTRE PASSAGE », chez la comptable : sa planche du
-- 8 décembre 2026 (`appli/soignee/comptable-acces.html`). Pour dire ce qui a
-- bougé depuis son dernier passage chez un client, il faut savoir quand elle
-- est passée : rien ne le gardait (le journal ne note que ses connexions et
-- ses téléchargements, et c'est ce que le patron lit).
--
-- Deux instants sur son accès à ce client : le dernier passage, et la fin de
-- la séance d'avant (`src/lib/passage-du-comptable.ts` dit pourquoi deux).
--
-- **EXPAND SEUL** : deux colonnes vides, aucune ligne réécrite, aucun
-- contrôle sur l'existant. Le code d'avant ne les lit ni ne les écrit, et
-- tourne tel quel sur ce schéma. `ADD COLUMN IF NOT EXISTS` : rejouer le
-- fichier ne change rien.
ALTER TABLE "acces_comptables" ADD COLUMN IF NOT EXISTS "dernier_passage" timestamp with time zone;
ALTER TABLE "acces_comptables" ADD COLUMN IF NOT EXISTS "passage_precedent" timestamp with time zone;

-- Un accès ne se réécrit pas (0231) : seules ces deux colonnes s'ajoutent à
-- celles du retrait. Elle les écrit dans sa propre transaction, l'entreprise
-- posée par l'accès qu'elle a ouvert (politique `acces_comptables_isolation`) ;
-- aucune autre colonne ne devient inscriptible.
GRANT UPDATE ("dernier_passage", "passage_precedent") ON "acces_comptables" TO atlas_app;
