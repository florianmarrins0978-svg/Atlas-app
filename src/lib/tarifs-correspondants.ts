import { tarifAvecSonHomme } from "./main-oeuvre-dictee";

/**
 * Quels tarifs de l'entreprise répondent à ces libellés ?
 *
 * Par correspondance d'intitulé, dans les deux sens (le tarif « Élagage »
 * couvre « élagage du sapin », et inversement), jamais au-delà de l'inclusion
 * littérale : un prix rapproché « à peu près » serait un prix inventé.
 *
 * **Une seule règle pour le calcul du prix ET l'outil de l'assistant — 29
 * septembre 2026.** Elle vivait en deux copies, l'une dans le calcul, l'autre
 * dans l'outil, avec un commentaire promettant « même règle ». L'outil avait
 * oublié le tarif sans intitulé, que « + Ajouter un tarif » écrit dès l'appui :
 * une chaîne vide est contenue dans toutes, et ce tarif à 0 € était proposé
 * pour n'importe quel travail.
 */
export type TarifCandidat = {
  tarifId: string;
  intitule: string;
  prix: string;
  unite: string | null;
};

export function tarifsCorrespondants(
  tarifs: readonly { id: string; intitule: string; prix: string; unite: string | null }[],
  libelles: readonly string[]
): TarifCandidat[] {
  const trouves = new Map<string, TarifCandidat>();
  for (const libelle of libelles) {
    const l = libelle.trim().toLowerCase();
    if (!l) continue;
    for (const t of tarifs) {
      const i = t.intitule.trim().toLowerCase();
      if (!i) continue;
      if (l.includes(i) || i.includes(l)) {
        trouves.set(t.id, { tarifId: t.id, intitule: t.intitule, prix: t.prix, unite: t.unite });
      }
    }
  }
  return [...trouves.values()];
}

/**
 * Parmi les tarifs qui répondent, celui que la ligne NOMME, et le plus précis
 * d'entre eux.
 *
 * **Sa demande du 15 décembre 2026** : un prix changé sur une ligne crée sa
 * propre catégorie (`tarif-depuis-devis.ts`). « Pose de pavé granit » naît
 * alors à côté de « Pose de pavé », et les deux répondent aux deux lignes.
 * C'est la règle qu'il a donnée le même jour pour ses haies : l'essence qui a
 * son prix le prend, celle qui n'en a pas prend le général.
 *
 * | la ligne | ce qu'elle prend |
 * |---|---|
 * | « Pose de pavé granit » | le granit : il contient l'autre, c'est le nom qu'il a donné à ce travail-là |
 * | « Pose de pavé » | le pavé : le granit dit un mot que la ligne n'a pas dit |
 * | « pavé » | rien : aucun tarif n'est nommé en entier, il choisit |
 * | « Pose de pavé et bordures », face à « Bordures » | rien : ils ne s'emboîtent pas |
 *
 * **Elle ne fait qu'ôter une hésitation, jamais changer un prix** : une ligne
 * à laquelle un seul tarif répondait garde le même. Sans elle, chaque variante
 * apprise rendait « à chiffrer » la ligne générique qui avait son prix.
 *
 * **Jamais entre un engin seul et l'engin avec son homme** : « Mini pelle » et
 * « Mains d'œuvre plus mini pelle » ne se départagent que par sa règle des
 * hommes (`prixDUneLigneDictee`) ; sans elle, ils se valent.
 */
export function tarifsLesPlusPrecis<T extends { intitule: string }>(texte: string, candidats: readonly T[]): T[] {
  if (candidats.length < 2) return [...candidats];
  const avecSonHomme = tarifAvecSonHomme(candidats[0].intitule);
  if (candidats.some((t) => tarifAvecSonHomme(t.intitule) !== avecSonHomme)) return [...candidats];
  const l = texte.trim().toLowerCase();
  const nom = (t: T) => t.intitule.trim().toLowerCase();
  const nommes = candidats.filter((t) => l.includes(nom(t)));
  const englobant = nommes.find((t) => nommes.every((o) => nom(t).includes(nom(o))));
  return englobant ? [englobant] : [...candidats];
}

/**
 * Les tarifs qui répondent à UNE ligne : à la lettre, puis le plus précis.
 * Le calcul du devis, sa garde « plusieurs tarifs » et le bilan de l'année
 * posent la même question, et lisent la même réponse (`CLAUDE.md` §3).
 */
export function tarifsDUneLigne(
  tarifs: readonly { id: string; intitule: string; prix: string; unite: string | null }[],
  libelle: string
): TarifCandidat[] {
  return tarifsLesPlusPrecis(libelle, tarifsCorrespondants(tarifs, [libelle]));
}
