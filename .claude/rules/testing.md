# Éprouver : le niveau d'un lot

Importé par `CLAUDE.md`.

- `npm run niveau` dit le niveau du lot, sa raison et le contrôle exigé :
  niveau 2, `npm run verifier:avant-fusion` ; niveau 3,
  `npm run verifier:avant-livraison`, sur son « oui » (`CLAUDE.md` §5).
- Une suite rouge se rejoue sur le commit de `main` d'où le lot part
  (`npx tsx scripts/verifier-rouge-prealable.ts`) : rouge là-bas, préexistant ;
  vert, régression nouvelle.
- Quand `main` avance : `npx tsx scripts/verifier-ce-qui-a-bouge.ts`, pas la
  batterie.
