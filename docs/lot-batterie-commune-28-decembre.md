# La batterie commune des trois lots : le devis repris, ce que vous facturez, la dictée coupée

Le 28 décembre 2026, sur la branche `claude/pensive-noether-enq6ik`. Trois lots
réunis avec `main` pour une seule batterie, à ta demande : le mien (« Reprendre
son devis », lots 1 à 4 : `docs/lot-forme-cause-toutes-les-phrases.md`,
`docs/lot-supprimer-un-texte.md`, `docs/lot-tableau-en-cases.md`,
`docs/lot-ce-qui-manquait.md`, `docs/lot-la-facture-en-cases.md`), celui de la
session 7 (« Ce que vous facturez », les factures Cause :
`docs/lot-ce-que-vous-facturez.md`) et celui de la session 8 (la dictée coupée
par la veille, le prix sous la ligne qui dit l'article :
`docs/lot-dictee-coupee-et-prix-sous-la-bonne-ligne.md`). Ce document dit ce
que la rencontre a demandé, ce que la revue a trouvé, ce qui a été trouvé en
fusionnant, et la batterie.

## Le verdict

| Point | Verdict | Ce qui le fonde |
|---|---|---|
| prendre la session 7 | fait : `69995f9dc`, sa dernière poussée, est dans la branche ; la session a répondu que rien d'autre n'était à prendre | `git log HEAD..origin/claude/relaxed-noether-61oz7k --oneline` : 0 commit |
| prendre la session 8 | fait : `985bd5cfa` est dans la branche ; même réponse | `git log HEAD..origin/claude/tender-gauss-3kcubx --oneline` : 0 commit |
| prendre `main` | fait : `e810d1848` | `git log HEAD..origin/main --oneline` : 0 commit |
| les numéros de migration | les miennes deviennent 0277 et 0278 (`main` avait pris 0273 ; 0260 la suit pour rester devant elle) ; celles de la session 7, 0279 et 0280 (une branche active tenait 0275 avant elle) | `scripts/test-numeros-migrations.ts` ; `drizzle/0277_le_tableau_en_cases.sql` à `drizzle/0280_relances_factures_atlas.sql` |
| les paragraphes d'`ARCHITECTURE.md` | `main` garde §780 à §782 ; la session 7 §783, la session 8 §784, les miens §785 à §787 ; chaque renvoi relu | `grep -n '^## §78' ARCHITECTURE.md` |
| deux règles pour borner une référence d'article | une seule : `referenceDuPrix` de `main` (60 signes, coupe) ; la mienne (`referenceAdmise`, 80, refusait) fondue dedans, la base bornée à 60 | `src/lib/prix-achat.ts` ; `git grep -n -w referenceAdmise` : 0 |
| la facture en cases perdait « Opérations » | une case de la facture, obligatoire dès qu'elle dit ce qu'elle facture, dans le tableau de l'appli, rangée par la photo | `src/lib/tableau-en-cases.ts` ; `test-facture-en-cases-db`, `test-tableau-en-cases` |
| la revue indépendante : 11 trouvailles | 11 vraies : 10 corrigées, 1 (le document de la rencontre) tenue par ce document | la section « La revue indépendante » |
| la batterie | À REMPLIR | `npm run verifier:avant-livraison` |

## Ce que la correction a supprimé

- `referenceAdmise` (`src/lib/prix-achat.ts`), la seconde règle de la longueur
  d'une référence, et sa borne à 80 dans 0277 et 0278 : `referenceDuPrix` et
  `REFERENCE_AU_PLUS` les remplacent.
- La liste des références écrite à la main pour la facture d'acompte
  (`composerFactureDAcomptePdf`) : elle lit maintenant la liste de la facture,
  moins l'échéance et la date des travaux.
- Le bloc client d'avant dans `document-commun.ts` : la fusion n'en garde
  qu'un, `lignesDuClient`, qui prend « Lieu des travaux » de la session 7.
- Les deux anciens noms de fichier que lisaient `test-migration-0277` et
  `test-migration-0278`.

## Ce qui a été fait autrement, et pourquoi

- **Les migrations 0262 et 0263 de la session 7 gardent leur numéro**, sous les
  0264 à 0273 de `main`. Sur ta base, elles passeront après 0273 ; sur une base
  neuve, avant. Elles ne font qu'ajouter des colonnes vides (`ADD COLUMN IF NOT
  EXISTS`, `grep -vE '^\s*--' drizzle/0262_*.sql drizzle/0263_*.sql`) et
  qu'aucune migration de `main` ne lit : l'ordre n'y change rien. Les
  renuméroter aurait touché 34 fichiers pour rien.
- **§783 est aussi pris par une branche active** (`festive-fermi`, « La facture
  d'acompte pour tous »), qui n'a pas de migration en conflit. La règle des
  paragraphes renumérote à la fusion : c'est elle qui prendra le suivant, et
  `verifier-memoire` le lui dira.
- **Une case qui s'impose sans place** prend la case vide la plus large, puis la
  plus large de celles qui ne s'imposent pas. Le second cas ne se voit que sur
  une photo de facture à six cases toutes remplies : la plus large cède, ce
  qu'il peut changer dans « Votre tableau ».

## La demande

> Prend la 7 et la 8 avec toi et joue une batterie pour vous 3
> Vérifie qu'il n'y a pas de doublon pas de rustine tout soit corriger à la racine
> Je veux des teste en base réel pour vérifier avec plusieurs situation que tout fonctionne et rien n'ai passer ailleurs
> Corrige à chaque problème et revérifie que ça fonctionne

## Les inventaires

| Liste | Commande qui l'a tirée du code | Nombre |
|---|---|---|
| À REMPLIR | | |

## Ce que chaque modification peut casser ailleurs

| Modification | Le même défaut ailleurs | Qui emploie ce qui a été touché | Ce qui y a été joué (la suite, ou « pas vérifié ») |
|---|---|---|---|
| À REMPLIR | | | |

## La revue indépendante

À REMPLIR

## La batterie

À REMPLIR

## Ce qui reste ouvert

À REMPLIR

## La mesure

- trouvé par la revue : 11
- trouvé par le patron après livraison : 0
