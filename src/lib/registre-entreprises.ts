/**
 * CE QUE LE REGISTRE DES ENTREPRISES DIT D'UN SIRET — sa question du
 * 23 novembre 2026 : *« il n'y a pas moyen de tricher, de taper un numéro au
 * pif ? »*. La clé de Luhn (`siretBienForme`) arrête neuf numéros inventés sur
 * dix ; le registre arrête le dixième.
 *
 * La source est le service public « Recherche d'entreprises »
 * (`recherche-entreprises.api.gouv.fr`, gratuit, sans clé). Sa réponse a été
 * relevée le 23 novembre 2026 : `results[]`, et dans chaque résultat `siren`,
 * `nom_complet`, `statut_diffusion`, `siege` et `matching_etablissements`
 * (chacun avec `siret`, `adresse`, `etat_administratif`). Un SIRET inconnu rend
 * `{"results":[],"total_results":0,…}`.
 *
 * **Fonction pure, et c'est ce qui la rend sûre** : le serveur va chercher, ce
 * fichier lit. Toute forme qu'il ne reconnaît pas rend `illisible`, jamais
 * `inconnu` : une réponse qu'on ne comprend pas n'accuse personne d'avoir
 * inventé son numéro.
 */
export type ReponseDuRegistre =
  | { etat: "trouve"; nom: string | null; adresse: string | null; forme: string | null; administration: boolean }
  | { etat: "inconnu" }
  | { etat: "ferme" }
  | { etat: "illisible" };

/**
 * LA FORME JURIDIQUE, tirée de la catégorie juridique de l'INSEE (le champ
 * `nature_juridique`), pour la fiche reprise dans Réglages (sa planche du
 * 4 décembre 2026). **Seuls les codes dont la correspondance est sûre** : un
 * code qui couvre plusieurs formes (les sociétés anonymes en ont une dizaine)
 * ne donne rien, et l'artisan choisit lui-même. Mieux vaut un champ vide
 * qu'une forme fausse sur chaque devis.
 */
const FORME_DU_CODE: Record<string, string> = {
  "1000": "EI",
  "5202": "SNC",
  "5498": "EURL",
  "5499": "SARL",
  "5710": "SAS",
  "5720": "SASU",
  "6540": "SCI",
};

type Etablissement = { siret?: unknown; adresse?: unknown; etat_administratif?: unknown };

/**
 * UNE MAIRIE, UNE ADMINISTRATION : le client « Public », celui de Chorus Pro
 * (sa réponse du 28 décembre 2026, « oui » : une mairie tapée sous Entreprise
 * passe sur Public). **Le registre le dit lui-même** (`complements
 * .est_administration`, relevé le 28 décembre 2026 sur une commune, catégorie
 * juridique 7210) : on prend son verdict plutôt qu'une table des catégories
 * juridiques à nous, qui se tromperait sur les cas limites. Ce champ absent,
 * ce n'est pas une administration : on ne bascule personne sur un doute.
 */
function estUneAdministration(entreprise: Record<string, unknown>): boolean {
  const complements = entreprise.complements;
  return typeof complements === "object" && complements !== null && (complements as { est_administration?: unknown }).est_administration === true;
}

const texte = (v: unknown): string | null => {
  if (typeof v !== "string") return null;
  const t = v.replace(/\s+/g, " ").trim();
  // Une entreprise en diffusion partielle a demandé à ne pas être publiée : le
  // registre écrit alors ce mot à la place de son nom ou de son adresse.
  if (t === "" || /NON[- ]DIFFUSIBLE/i.test(t)) return null;
  return t;
};

export function lireLeRegistre(reponse: unknown, siret: string): ReponseDuRegistre {
  const chiffres = siret.replace(/\D/g, "");
  if (typeof reponse !== "object" || reponse === null) return { etat: "illisible" };
  const resultats = (reponse as { results?: unknown }).results;
  if (!Array.isArray(resultats)) return { etat: "illisible" };

  const siren = chiffres.slice(0, 9);
  const entreprise = resultats.find(
    (r): r is Record<string, unknown> => typeof r === "object" && r !== null && (r as { siren?: unknown }).siren === siren
  );
  if (!entreprise) return { etat: "inconnu" };

  // La recherche est plein texte : on ne retient que l'établissement dont le
  // SIRET est EXACTEMENT celui tapé, le siège ou un autre.
  const candidats: Etablissement[] = [
    ...(Array.isArray(entreprise.matching_etablissements) ? (entreprise.matching_etablissements as Etablissement[]) : []),
    ...(typeof entreprise.siege === "object" && entreprise.siege !== null ? [entreprise.siege as Etablissement] : []),
  ];
  const etablissement = candidats.find((e) => e && e.siret === chiffres);
  if (!etablissement) return { etat: "inconnu" };
  if (etablissement.etat_administratif !== "A") return { etat: "ferme" };

  const diffusible = entreprise.statut_diffusion === undefined || entreprise.statut_diffusion === "O";
  return {
    etat: "trouve",
    nom: diffusible ? texte(entreprise.nom_complet) : null,
    adresse: diffusible ? texte(etablissement.adresse) : null,
    forme: diffusible && typeof entreprise.nature_juridique === "string" ? (FORME_DU_CODE[entreprise.nature_juridique] ?? null) : null,
    administration: estUneAdministration(entreprise),
  };
}

/**
 * L'ADRESSE DU REGISTRE, ÉCRITE COMME LA BASE ADRESSE NATIONALE — le registre
 * l'écrit en capitales (« 10 RUE DENFERT ROCHEREAU 78200 MANTES-LA-JOLIE »),
 * et elle partirait ainsi sur chaque devis. La BAN l'écrit comme une adresse
 * (sa planche du 4 décembre 2026).
 *
 * **On ne prend la forme de la BAN que si c'est EXACTEMENT la même adresse**,
 * casse, accents et tirets mis à part. Sa première suggestion peut être une
 * rue voisine ou une autre ville : la prendre sur une ressemblance enverrait
 * une fausse adresse sur ses factures. Sinon, l'adresse du registre reste
 * telle quelle, et il la corrige s'il le veut.
 */
export function adresseEcriteCommeLaBan(registre: string, suggestions: readonly { libelle: string }[]): string {
  const net = (t: string) =>
    t
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[-'’]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  const cible = net(registre);
  return suggestions.find((s) => net(s.libelle) === cible)?.libelle ?? registre;
}
