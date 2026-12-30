import { EMAIL } from "./coordonnees-dictees";
import { telephoneLu } from "./numero-telephone";

/**
 * CE QUE L'ANNUAIRE DE L'ADMINISTRATION DIT D'UN SIRET : le téléphone et
 * l'adresse électronique d'une mairie, d'un département, d'un service de
 * l'État (sa demande du 30 décembre 2026 : *« toutes les informations de la
 * fiche qui peuvent être remplies automatiquement »*). Le registre des
 * entreprises ne publie aucun téléphone : seul cet annuaire, tenu par
 * service-public.fr, en a, et pour les administrations seulement.
 *
 * La forme relevée le 30 décembre 2026 sur le vrai service
 * (`api-lannuaire.service-public.fr`, jeu `api-lannuaire-administration`) :
 * `results[]`, chacun avec `siret`, `telephone` et `adresse_courriel`. **Le
 * téléphone est une liste écrite en texte JSON dans le JSON** (`"[{\"valeur\":
 * \"02 48 54 02 61\", \"description\": \"\"}]"`) ; l'adresse électronique,
 * parfois deux séparées d'un point-virgule. Sur ses 35 812 mairies, 35 781 ont
 * un téléphone et 35 376 une adresse électronique (la commande :
 * `docs/lot-siret-remplit-tout.md`, « Les inventaires »).
 *
 * **Le SIRET exact, ou rien** : un département a une fiche par établissement
 * (le conseil départemental, ses archives), chacune avec son numéro. Prendre
 * celle d'un autre établissement du même SIREN poserait le téléphone d'un
 * autre service.
 *
 * **Seul ce qui joindrait quelqu'un se garde**, par les lectures de l'écran
 * (`telephoneLu`, `EMAIL`) : un numéro court (« 3949 ») ou une adresse coupée
 * (« dsden33@ac-bordeaux.f ») reste hors de la fiche, la case reste vide.
 */
export type ContactDeLAnnuaire = { telephone: string | null; email: string | null };

export type ReponseDeLAnnuaire = { etat: "trouve"; contact: ContactDeLAnnuaire } | { etat: "inconnu" } | { etat: "illisible" };

const EMAIL_ENTIER = new RegExp(`^${EMAIL.source}$`);

/** Les numéros de la fiche, ou `null` si leur forme a changé. */
function numeros(brut: unknown): string[] | null {
  if (brut === null || brut === undefined || brut === "") return [];
  let liste: unknown = brut;
  if (typeof brut === "string") {
    try {
      liste = JSON.parse(brut);
    } catch {
      return null;
    }
  }
  if (!Array.isArray(liste)) return null;
  const valeurs = liste.map((t) => (typeof t === "object" && t !== null ? (t as { valeur?: unknown }).valeur : undefined));
  return valeurs.every((v): v is string => typeof v === "string") ? valeurs : null;
}

export function lireLAnnuaire(reponse: unknown, siret: string): ReponseDeLAnnuaire {
  const chiffres = siret.replace(/\D/g, "");
  if (typeof reponse !== "object" || reponse === null) return { etat: "illisible" };
  const resultats = (reponse as { results?: unknown }).results;
  if (!Array.isArray(resultats)) return { etat: "illisible" };

  const fiche = resultats.find(
    (r): r is Record<string, unknown> => typeof r === "object" && r !== null && (r as { siret?: unknown }).siret === chiffres
  );
  if (!fiche) return { etat: "inconnu" };

  const valeurs = numeros(fiche.telephone);
  if (valeurs === null) return { etat: "illisible" };
  // Le premier qui joint : l'annuaire range d'abord le standard.
  const telephone = valeurs.map(telephoneLu).find((t): t is string => Boolean(t)) ?? null;

  const courriel = fiche.adresse_courriel;
  if (courriel !== null && courriel !== undefined && typeof courriel !== "string") return { etat: "illisible" };
  const email = (courriel ?? "").split(/[;,\s]+/).find((a) => EMAIL_ENTIER.test(a)) ?? null;

  return { etat: "trouve", contact: { telephone, email } };
}
