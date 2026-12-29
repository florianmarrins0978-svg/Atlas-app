-- UNE ENTREPRISE À L'ÉTRANGER — sa réponse du 27 décembre 2026 : *« Je peux
-- avoir des clients d'entreprise à l'étranger, oui. C'est hyper rare, mais ça
-- peut arriver »*, puis « La A » sur la planche
-- `appli/soignee/entreprise-a-l-etranger.html` : une case « À l'étranger » sur
-- la fiche, sous les numéros. Une entreprise établie hors de France n'a pas de
-- SIRET, et sa facture relève de l'e-reporting, pas de la facture
-- électronique (CGI, art. 290, I-1°-d ; BOI-TVA-DECLA-20-30-50-10, § 50).
--
--   · `clients.a_l_etranger` : la case de sa fiche. NUL : jamais dite, donc en
--     France, comme la case décochée ;
--   · `factures.client_a_l_etranger` : reprise de la fiche tant que la facture
--     est un brouillon, figée à l'émission comme le SIRET (0119). NUL sur toute
--     facture d'avant : émise, donc immuable, rien n'y change.
--
-- **ÉTENDRE SEUL** (`.claude/rules/deployment-safety.md`) : deux colonnes
-- nullables, aucun UPDATE, donc aucune question de RLS. Le code d'avant les
-- ignore et ses insertions les laissent nulles.
ALTER TABLE "clients" ADD COLUMN IF NOT EXISTS "a_l_etranger" boolean;
ALTER TABLE "factures" ADD COLUMN IF NOT EXISTS "client_a_l_etranger" boolean;
