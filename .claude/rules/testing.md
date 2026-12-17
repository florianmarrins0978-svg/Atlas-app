# Éprouver : le niveau d'un lot

Importé par `CLAUDE.md`.

## Le niveau se calcule sur le diff

`niveau = MAX(plancher, rayon, gravité)`, et `npm run niveau` le dit.

| Ce qui le déclenche | Niveau |
|---|---|
| Plancher : `drizzle/`, `middleware.ts`, le `layout.tsx` racine, `globals.css`, `src/server/db/`, `env`, `logger`, `request-context`, `package.json`, `next.config`, `tsconfig` | 3 |
| Gravité : sécurité (authentification, sessions, RLS, `withEntreprise`, rôles) ou argent (facturation, TVA, devis, règlements, prix, remises, avoirs) | 3 |
| Rayon : dix points d'entrée ou plus | 3 |
| Indéterminable : route d'API, fichier de `src/` ni `.ts` ni `.tsx`, effacé ou renommé, écran qu'aucune suite n'ouvre | 3 |
| Rayon : un à neuf points d'entrée | 2 |
| Outillage : `scripts/`, `.claude/`, `.devcontainer/`, `.github/`, `maquettes/` | 2 |
| Ce qui ne s'exécute pas : `docs/`, `appli/`, un `.md` | 1 |

Un point d'entrée est un fichier que personne n'importe. Ce qui abaisse le
niveau n'est jamais une liste, c'est le rayon calculé sur le graphe d'imports.

| Niveau | Contrôle |
|---|---|
| 1 | relire le rendu |
| 2 | `npm run verifier:avant-fusion` : types, style, mémoire, suites, et les suites navigateur des écrans atteints |
| 3 | `npm run verifier:avant-livraison`, la batterie entière, sur son « oui » (`CLAUDE.md` §5) |

Un lot de niveau 2 ou 3 part avec son document de retour (`CLAUDE.md` §2 bis).

## Un rouge venu d'ailleurs ne ferme pas la porte

Chaque suite rouge se rejoue sur le commit de `main` d'où le lot part
(`npx tsx scripts/verifier-rouge-prealable.ts`, avec l'environnement de la
batterie) : rouge là-bas, préexistant ; vert, régression nouvelle, la fusion
est refusée ; indéterminé, bloqué. Une étape hors suites (types, lint,
construction, connexion) n'a pas de rouge connu. Les cas sont éprouvés dans
`scripts/test-garde-fusion-main.ts`, la décision vit dans
`scripts/_rouge-prealable.mjs`.

## Quand `main` avance, ou qu'un rouge est corrigé : la rencontre, pas la batterie

`npx tsx scripts/verifier-ce-qui-a-bouge.ts` rejoue ce qui était rouge, plus la
rencontre : ce que le lot emploie et ce qui l'emploie (le graphe d'imports dans
les deux sens), et toujours les migrations, la construction et l'outillage, que
le graphe ne lit pas. Ce qu'il n'a pas remesuré garde son rouge. Il renvoie à la
batterie seulement si le LOT atteint le niveau 3 ; ce que `main` apporte a déjà
passé son propre garde-fou. Le garde-fou compare des contenus, jamais des dates
(`scripts/_apres-fusion.mjs`).
