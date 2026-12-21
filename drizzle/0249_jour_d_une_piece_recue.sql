-- LE JOUR D'UNE PIÈCE REÇUE EST CELUI DU PATRON — la base suit l'écran, comme
-- l'échéance de conservation (0241).
--
-- `devis_recus.recu_le` et `prix_achat.releve_le` prenaient `now()` réduit à
-- sa date dans le fuseau de la session : une facture déposée le 1er janvier à
-- 0 h 30, heure de Paris, était reçue le 31 décembre en UTC. Depuis 0248, son
-- achat prend ce jour (`entrerLaFactureAuxAchats`) : il changeait de mois, et
-- d'exercice. Trouvé par la revue du 21 décembre 2026.
--
-- Le fuseau est celui de l'écran (`FUSEAU_DU_PATRON`, `src/lib/jour.ts`), écrit
-- ici comme 0241 l'écrit. Seul le défaut des lignes à venir change : **aucune
-- ligne n'est lue ni réécrite** (une date déjà reçue ne se devine pas), donc
-- aucune question de RLS, et le fichier se rejoue sans rien changer.

ALTER TABLE "devis_recus" ALTER COLUMN "recu_le" SET DEFAULT ((now() AT TIME ZONE 'Europe/Paris')::date);
ALTER TABLE "prix_achat" ALTER COLUMN "releve_le" SET DEFAULT ((now() AT TIME ZONE 'Europe/Paris')::date);
