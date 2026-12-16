// Les pages que son CLIENT reçoit, pour la planche « Le fond, sur quelles
// pages » : le devis de la démo tel que l'appli le compose (`rendre.mts`),
// une fois fond allumé, une fois fond éteint. Chaque page devient une image ;
// la planche choisit, page par page, celle que ses interrupteurs demandent.
//
// Ce que ce script pose dans la base DE DÉMONSTRATION, et nulle part ailleurs :
// les conditions générales d'origine sur le devis (sans elles, pas d'annexe),
// puis le fond éteint le temps d'un rendu et rallumé après.
//
// Usage : DATABASE_URL=<atlas_app> ADMIN_URL=postgresql://postgres@… node appli/scripts/fond-sur-quelles-pages/pages.mjs <cgv.txt> <dossier>
import { execFileSync } from "node:child_process";

const [CGV, SORTIE] = process.argv.slice(2);
const psql = (sql, ...vars) =>
  execFileSync("psql", [process.env.ADMIN_URL, "-tA", "-v", "ON_ERROR_STOP=1", ...vars.flatMap((v) => ["-v", v]), "-c", sql], {
    encoding: "utf8",
  }).trim();

const devisId = psql("select id from devis where statut = 'envoye' order by date_emission desc limit 1");
execFileSync("psql", [process.env.ADMIN_URL, "-q", "-v", "ON_ERROR_STOP=1", "-v", `id=${devisId}`, "-v", `cgv=${CGV}`], {
  input:
    // Un devis envoyé est immuable (son déclencheur) : dans la base de démo
    // seule, le temps de cette ligne, les déclencheurs se taisent.
    "\\set texte `cat :cgv`\nbegin;\nset local session_replication_role = replica;\nupdate devis set conditions_generales = :'texte' where id = :'id';\ncommit;\n",
});

const utilisateurId = psql("select id from users where email = 'demo@atlas.local'");
const entrepriseId = psql(`select entreprise_id from devis where id = '${devisId}'`);
const rendre = async (nom, visible) => {
  psql(`update entreprises set doc_places = jsonb_set(doc_places, '{fond,visible}', '${visible}')`);
  execFileSync("npx", ["tsx", "appli/scripts/fond-sur-quelles-pages/rendre.mts", devisId, utilisateurId, entrepriseId, `${SORTIE}/${nom}.pdf`], {
    stdio: "inherit",
  });
  execFileSync("pdftocairo", ["-png", "-r", "120", `${SORTIE}/${nom}.pdf`, `${SORTIE}/${nom}`]);
  const pages = execFileSync("pdfinfo", [`${SORTIE}/${nom}.pdf`], { encoding: "utf8" }).match(/Pages:\s+(\d+)/)[1];
  console.log(`${nom} : ${pages} page(s)`);
};
await rendre("avec-fond", true);
await rendre("sans-fond", false);
psql(`update entreprises set doc_places = jsonb_set(doc_places, '{fond,visible}', 'true')`);
