/* =======================================================================
   LE MOT DE PASSE À RETAPER APRÈS AVOIR FERMÉ L'APPLI — la règle.

   Sa phrase du 7 décembre 2026, iPhone sous iOS 27.2.1, Cause en icône sur
   l'écran d'accueil : *« je la ferme et je réouvre et il faut que je rentre
   mon mdp à nouveau »*.

   **Ce que le code de Cause ne fait pas** (vérifié le 7 décembre 2026) :
   effacer la connexion. Le cookie part pour trente jours, et seul « Se
   déconnecter » ferme la session (`deconnexionAction`).

   **Ce que l'iPhone fait, d'après un signalement d'octobre 2026 sur iOS 27**
   (imbue-ai/default-workspace-template, fiche 826) : à l'ouverture à froid
   d'une appli d'écran d'accueil, il RETIENT un cookie `SameSite=Lax`,
   `HttpOnly`, `Secure`, de trente jours, exactement le profil du nôtre. Le
   cookie n'est pas perdu : la première requête part sans lui, puis les
   suivantes le portent. Chez nous, cette première requête est renvoyée vers la
   porte (`/bienvenue`), qui ne regarde pas la session : il retape donc son
   mot de passe alors qu'il était connecté.

   **La parade : redemander la page une fois, depuis la page.** L'ouverture à
   froid se reconnaît à `Sec-Fetch-Site: none` (personne n'a fait le lien : une
   icône, une adresse tapée). Une navigation lancée par la page elle-même porte
   `same-origin`, et le signalement la voit repartir avec le cookie. Si le
   cookie revient, il est chez lui ; sinon la porte, comme avant.

   **Ce que cette parade apprend dans les deux cas.** Si elle suffit, la piste
   était la bonne. S'il retape encore son mot de passe, le cookie est vraiment
   effacé par le téléphone, et la recherche repart de là (`TODO.md`).

   **Ce qui n'est pas touché** : une requête qui porte une session, une requête
   de données (`fetch`, `Sec-Fetch-Mode: cors`), un robot qui n'envoie pas ces
   en-têtes. Seule une ouverture de page sans session paie un aller de plus.
   ======================================================================= */

export type Navigation = {
  methode: string;
  /** `Sec-Fetch-Site`, absent chez un robot ou un vieux navigateur. */
  site: string | null;
  /** `Sec-Fetch-Mode`. */
  mode: string | null;
  /** `Sec-Fetch-Dest`. */
  destination: string | null;
};

export function redemanderDepuisLaPage(n: Navigation): boolean {
  if (n.methode !== "GET") return false;
  if (n.site !== "none") return false;
  if (n.mode !== "navigate") return false;
  // Une page dans un cadre n'est pas une ouverture de l'appli.
  return n.destination === null || n.destination === "document";
}

/** La clé que la page pose avant de se redemander. */
export const CLE_DE_RELANCE = "atlas-relance";

/**
 * Au-delà, une seconde demande n'est plus la même ouverture : on relance de
 * nouveau. En deçà, c'est que la relance est revenue ici, et on va à la porte.
 */
export const DELAI_ENTRE_DEUX_RELANCES_MS = 10_000;

/**
 * Ce que décide la page de relance, une fois dans le navigateur.
 *
 * **Jamais deux fois de suite.** La relance doit arriver en `same-origin`, et
 * le serveur répond alors la porte. Si un navigateur l'annonçait encore
 * `none`, la page reviendrait ici : sans cette borne, elle se redemanderait
 * pour toujours, et l'écran resterait blanc.
 *
 * **Elle ne lit que ses arguments**, et c'est ce qui la laisse partir telle
 * quelle dans la page (`pageDeRelance`) : une seule règle, éprouvée ici et
 * jouée là-bas, au lieu d'une copie écrite à la main dans le script.
 */
export function suiteDeLaRelance(
  derniereRelance: number | null,
  maintenant: number,
  delai: number
): "relancer" | "porte" {
  if (derniereRelance === null) return "relancer";
  return maintenant - derniereRelance > delai ? "relancer" : "porte";
}

/**
 * La page servie à l'ouverture sans session. Elle ne montre rien et ne dit
 * rien : elle dure le temps d'un aller.
 *
 * Le script part dans le navigateur avant le moindre fichier de l'appli : il
 * ne peut rien importer, d'où `suiteDeLaRelance` recopiée par son propre texte.
 * Sans `sessionStorage` (navigation privée d'un vieux Safari), la porte : mieux
 * vaut le mot de passe qu'un écran qui se redemande.
 *
 * Sans script (un robot), la porte, directement.
 */
export function pageDeRelance(fond: string): string {
  const script =
    `(function(){var k=${JSON.stringify(CLE_DE_RELANCE)},m=Date.now(),t=null;` +
    `try{var v=sessionStorage.getItem(k);t=v===null?null:Number(v);sessionStorage.setItem(k,String(m))}` +
    `catch(e){location.replace("/bienvenue");return}` +
    `var suite=(${suiteDeLaRelance.toString()})(t,m,${DELAI_ENTRE_DEUX_RELANCES_MS});` +
    `location.replace(suite==="relancer"?location.href:"/bienvenue")})()`;
  return (
    `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8">` +
    `<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">` +
    `<meta name="robots" content="noindex"><meta name="theme-color" content="${fond}">` +
    `<title>Cause</title>` +
    `<noscript><meta http-equiv="refresh" content="0;url=/bienvenue"></noscript>` +
    `</head><body style="margin:0;background:${fond}"><script>${script}</script></body></html>`
  );
}
