// Une fiche GitHub tenue par un workflow : ouverte quand il faut prévenir le
// patron, mise à jour tant que la cause dure, jamais empilée. GitHub prévient
// le propriétaire du dépôt par e-mail à l'ouverture.
//
// Lit GITHUB_REPOSITORY et GITHUB_TOKEN, que GitHub pose dans chaque workflow
// (le workflow doit demander `issues: write`).

async function github(chemin, options = {}) {
  const r = await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}${chemin}`, {
    ...options,
    headers: { authorization: `Bearer ${process.env.GITHUB_TOKEN}`, accept: "application/vnd.github+json", "content-type": "application/json" },
  });
  if (!r.ok) throw new Error(`GitHub ${options.method ?? "GET"} ${chemin} : ${r.status} ${await r.text()}`);
  return r.json();
}

/**
 * Retrouve la fiche par son titre EXACT : une recherche approchante en créerait
 * une seconde. L'API `/issues` rend aussi les pull requests ; une pull request
 * du même titre n'est pas la fiche. Le rapport de l'espace s'en sert aussi
 * (`rapporter-espace.mjs`), sur la liste de l'API comme sur celle de `gh`.
 */
export function choisirFiche(fiches, titre) {
  return (Array.isArray(fiches) ? fiches : []).find((f) => f?.title === titre && !f?.pull_request)?.number;
}

async function ficheOuverte(titre) {
  return choisirFiche(await github(`/issues?state=open&per_page=100`), titre);
}

/** Ouvre la fiche, ou met à jour celle qui est déjà ouverte : une seule à la fois. */
export async function tenirLaFiche(titre, corps) {
  const existante = await ficheOuverte(titre);
  if (existante) {
    await github(`/issues/${existante}`, { method: "PATCH", body: JSON.stringify({ body: corps }) });
    console.log(`Fiche #${existante} mise à jour.`);
    return existante;
  }
  const creee = await github(`/issues`, { method: "POST", body: JSON.stringify({ title: titre, body: corps }) });
  console.log(`Fiche #${creee.number} ouverte.`);
  return creee.number;
}

/** Ferme la fiche si elle est ouverte, en disant pourquoi ; ne fait rien sinon. */
export async function fermerLaFiche(titre, commentaire) {
  const existante = await ficheOuverte(titre);
  if (!existante) return null;
  await github(`/issues/${existante}/comments`, { method: "POST", body: JSON.stringify({ body: commentaire }) });
  await github(`/issues/${existante}`, { method: "PATCH", body: JSON.stringify({ state: "closed" }) });
  console.log(`Fiche #${existante} fermée.`);
  return existante;
}
