// `npm run typecheck` passe par ici avant `tsc --noEmit` : `tsc` lit les types
// de tous les dossiers de construction, et un écran supprimé le rendrait rouge
// sur du code intact (`scripts/_types-perimes.ts`).

import { effacerLesTypesPerimes, phraseDesTypesEcartes } from "./_types-perimes";

for (const ecarte of effacerLesTypesPerimes(process.cwd())) console.log(phraseDesTypesEcartes(ecarte));
