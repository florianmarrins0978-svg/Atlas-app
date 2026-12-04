-- LE LIMITEUR DE DÉBIT VIT DANS POSTGRESQL, EN PRODUCTION (4 décembre 2026).
--
-- ─────────────────────────────────────────────────────────────────────────────
-- **Pourquoi cette table existe.** Redis ne servait qu'à compter les essais
-- (`src/server/rate-limit/`). Le garder pour cela seul, c'était un service de
-- plus à payer, à surveiller et à voir tomber, pour la bêta sur Scaleway. Le
-- compteur en mémoire, lui, est refusé : il repart à zéro à chaque démarrage
-- du conteneur et n'est pas partagé entre deux instances.
--
-- ─────────────────────────────────────────────────────────────────────────────
-- **UNLOGGED, et c'est délibéré.** Un compteur d'essais n'a aucune valeur
-- après une panne de la base : le perdre rouvre au pire une fenêtre de
-- quelques minutes, exactement ce que faisait un redémarrage de Redis. En
-- échange, chaque écriture ne passe pas par le journal de transactions : pas
-- d'attente du disque à chaque essai, et des copies horaires qui ne grossissent
-- pas d'un compteur qui change sans cesse. C'est ce qui permet à PostgreSQL de
-- tenir la charge quand des milliers d'artisans ouvrent la carte en même temps.
-- Conséquence assumée : après un arrêt brutal de la base (ou une bascule vers
-- un réplica), la table repart VIDE. Rien d'autre n'y dépend : le compteur des
-- mots de passe ratés vit dans `tentatives_connexion`, qui est journalisée.
--
-- **fillfactor 70** : on laisse de la place dans chaque page pour que la mise
-- à jour d'un compteur se fasse sur place (mise à jour « HOT »), sans toucher
-- aux index. Le compte change à chaque essai ; l'échéance, seulement quand la
-- fenêtre repart.
--
-- ─────────────────────────────────────────────────────────────────────────────
-- **La clé est une EMPREINTE**, comme pour `tentatives_connexion` (0062) : une
-- clé de limite porte une adresse e-mail, une adresse IP ou un jeton de lien
-- public. Rien de cela n'est écrit en clair.
--
-- **Pourquoi PAS de politique d'isolation par entreprise** : la plupart des
-- seuils se comptent AVANT de savoir qui est en face (connexion, création de
-- compte, réponse à un devis depuis un lien public). Aucune entreprise à
-- poser. La table n'est lue et écrite que par `rate-limit/postgres.ts`, et
-- toujours par empreinte exacte, jamais parcourue (sauf la purge, qui ne rend
-- rien).

CREATE UNLOGGED TABLE IF NOT EXISTS "limites_debit" (
  -- SHA-256 hexadécimal de la clé complète, sans normalisation : les clés
  -- portent des jetons sensibles à la casse.
  "empreinte" text PRIMARY KEY,
  "compte" integer NOT NULL,
  -- La fin de la fenêtre. Elle appartient au PREMIER essai, jamais au dernier.
  "expire_a" timestamptz NOT NULL,
  CONSTRAINT "limites_debit_compte_positif" CHECK ("compte" >= 0)
) WITH (fillfactor = 70);

-- Pour la purge : n'importe qui peut faire naître une ligne en frappant à une
-- porte publique, et rien ne doit laisser cette table grossir sans fin.
CREATE INDEX IF NOT EXISTS "limites_debit_expire_a_idx" ON "limites_debit" ("expire_a");

GRANT SELECT, INSERT, UPDATE, DELETE ON "limites_debit" TO atlas_app;

COMMENT ON TABLE "limites_debit" IS
  'Compteurs du limiteur de débit en production, par empreinte de clé. UNLOGGED : vidée après un arrêt brutal de la base, ce qui ne rouvre qu''une fenêtre de quelques minutes (4 décembre 2026).';
