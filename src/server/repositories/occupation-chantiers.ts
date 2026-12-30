import { eq, sql } from "drizzle-orm";
import type { DbOrTx } from "../db/client";
import { chantiers, creneauxChantier, equipes, equipesDuChantier } from "../db/schema";
import { RANG_DU_PATRON } from "../../lib/equipes";
import {
  DUREE_PAR_DEFAUT_DEMI_JOURNEES,
  type ChantierPlanifie,
  type Creneau,
  type JourIso,
  type Moment,
} from "@/lib/disponibilites";

/**
 * Le rang d'une coche : celui du salarié, ou `RANG_DU_PATRON` quand elle n'en
 * vise aucun (migration 0216). **Se lit avec un `leftJoin` sur `equipes`** :
 * une jointure interne écarterait le patron du planning et du retour du jour,
 * comme elle l'écarte, à dessein, des jours travaillés et des absences.
 */
export const RANG_DE_LA_COCHE = sql<number>`coalesce(${equipes.rang}, ${RANG_DU_PATRON})`.mapWith(Number);

/**
 * Quels chantiers peuvent encore occuper une fenêtre qui commence à `debut`.
 *
 * **Le défaut que cette fonction répare, et il était grave.** Les trois
 * chemins qui calculent l'occupation bornaient leur requête sur
 * `date_planifiee >= debut` — le jour où le chantier *commence*. Or un chantier
 * de trois jours parti le **jeudi** tient encore le **lundi** suivant : sa date
 * de départ est hors de la fenêtre, la ligne n'est donc pas ramenée, et ce
 * lundi-là paraît **libre** alors qu'il est pris.
 *
 * Conséquence, dans les mots du patron le 22 août 2026 : *« je peux proposer le
 * 24 alors qu'un client a validé le 24 »*. Et ce n'était pas seulement l'écran
 * qui se trompait : la **revérification de la réponse du client** lisait la même
 * occupation tronquée, donc rien ne rattrapait la faute — deux chantiers se
 * seraient retrouvés le même jour, découverts sur le terrain.
 *
 * **Pourquoi la durée en JOURS suffit comme marge**, alors qu'elle est comptée
 * en demi-journées. `n` demi-journées valent `⌈n/2⌉` jours **ouvrés**, et le
 * week-end les étale : au pire, un départ le vendredi. Trois demi-journées
 * parties le vendredi occupent vendredi et lundi — trois jours calendaires
 * pour trois demi-journées. L'écart ne se creuse jamais au-delà, parce que
 * chaque semaine ajoute deux jours de week-end pour cinq jours ouvrés
 * gagnés. Reculer de `n` jours calendaires est donc toujours **généreux**.
 *
 * Trop ramener ne coûte rien : `compterOccupation` recalcule ensuite les
 * créneaux exacts, et une ligne de trop n'occupe rien qu'elle n'occupait pas.
 * Trop peu ramener coûte un chantier posé sur un autre.
 *
 * **Une durée absente vaut la journée par défaut** — le même choix que
 * `compterOccupation`, et pour la même raison : supposer moins libérerait, du
 * jour au lendemain, des demi-journées déjà prises.
 */
export function encoreEnCoursDepuis(debut: JourIso) {
  return sql`${chantiers.datePlanifiee} + (COALESCE(${chantiers.dureeDemiJournees}, ${DUREE_PAR_DEFAUT_DEMI_JOURNEES}) * INTERVAL '1 day') >= ${debut}::date`;
}

/**
 * Combien d'équipes chaque chantier mobilise, par demi-journée.
 *
 * **Écrite une fois pour les trois chemins d'occupation** — l'écran d'envoi, la
 * validation de la date du patron, la revérification de la réponse du client.
 * Le planning, lui, tient déjà ces nombres à l'écran : c'est la même règle, lue
 * de deux sources, et elle doit rendre le même verdict des deux côtés
 * (`CLAUDE.md` §3). Si l'un fermait la journée pendant que l'autre l'offrait au
 * client, on n'aurait fait que déplacer le défaut du 22 août 2026.
 *
 * **Une affectation porte une demi-journée, et depuis la migration 0093 un
 * jour facultatif** (sa plainte du 15 septembre 2026 : « Julien à partir du
 * 4e jour »). Sans jour, elle vaut chaque jour du chantier — le modèle de la
 * migration 0058, intact. Avec, ce jour-là seulement. Les deux comptes sont
 * rendus séparément, et **une personne n'est comptée qu'une fois** : cochée
 * chaque jour ET datée le même jour, elle ne pèse pas deux.
 */
export type EquipesPosees = Pick<ChantierPlanifie, "equipesParDemi" | "equipesParJour">;

export async function equipesParChantier(
  tx: DbOrTx,
  entrepriseId: string
): Promise<Map<string, EquipesPosees>> {
  const lignes = await tx
    .select({
      chantierId: equipesDuChantier.chantierId,
      jour: equipesDuChantier.jour,
      demi: equipesDuChantier.demi,
      equipeId: equipesDuChantier.equipeId,
    })
    .from(equipesDuChantier)
    .where(eq(equipesDuChantier.entrepriseId, entrepriseId));

  // Par chantier, par demi-journée : qui vient chaque jour, et qui vient quel jour.
  const brut = new Map<
    string,
    Record<Moment, { chaqueJour: Set<string>; parJour: Map<JourIso, Set<string>> }>
  >();
  for (const l of lignes) {
    // La colonne ne tient que « matin » et « apres_midi » (`schema.ts`) : rien à trier.
    const demi = l.demi;
    // **Le patron compte comme une personne** (migration 0216) : sa coche n'a
    // pas de salarié, et il ne peut être confondu avec aucun d'eux.
    const qui = l.equipeId ?? "patron";
    const sien =
      brut.get(l.chantierId) ??
      ({
        matin: { chaqueJour: new Set(), parJour: new Map() },
        apres_midi: { chaqueJour: new Set(), parJour: new Map() },
      } as Record<Moment, { chaqueJour: Set<string>; parJour: Map<JourIso, Set<string>> }>);
    if (l.jour === null) sien[demi].chaqueJour.add(qui);
    else {
      const ceJour = sien[demi].parJour.get(l.jour) ?? new Set<string>();
      ceJour.add(qui);
      sien[demi].parJour.set(l.jour, ceJour);
    }
    brut.set(l.chantierId, sien);
  }

  const par = new Map<string, EquipesPosees>();
  for (const [chantierId, sien] of brut) {
    const equipesParDemi: Partial<Record<Moment, number>> = {};
    const equipesParJour: Record<JourIso, Partial<Record<Moment, number>>> = {};
    for (const demi of ["matin", "apres_midi"] as const) {
      if (sien[demi].chaqueJour.size > 0) equipesParDemi[demi] = sien[demi].chaqueJour.size;
      for (const [jour, qui] of sien[demi].parJour) {
        const enPlus = [...qui].filter((e) => !sien[demi].chaqueJour.has(e)).length;
        if (enPlus === 0) continue;
        equipesParJour[jour] = { ...(equipesParJour[jour] ?? {}), [demi]: enPlus };
      }
    }
    par.set(chantierId, {
      equipesParDemi,
      equipesParJour: Object.keys(equipesParJour).length > 0 ? equipesParJour : null,
    });
  }
  return par;
}

/**
 * Le chantier a-t-il sa facture, brouillon ou partie ? Lu avec ses
 * demi-journées par ce qui dit depuis quand il est fini (`finiDepuis`) : sa
 * facture ouverte avant son dernier jour ne le déclare plus fini (sa 2 du
 * 28 décembre 2026).
 *
 * **La table se nomme en toutes lettres** : une requête sur la seule table des
 * chantiers rend `${chantiers.id}` sans elle (`"id"`), et dans la sous-requête
 * ce nom désigne alors l'identifiant de la facture.
 */
export const A_SA_FACTURE = sql<boolean>`EXISTS (SELECT 1 FROM factures f WHERE f.chantier_id = "chantiers"."id")`;

/**
 * OÙ CHAQUE CHANTIER EST POSÉ, quand il ne tient plus en un seul bloc.
 *
 * **Écrite à côté de `equipesParChantier`, et pour la même raison :** les trois
 * chemins d'occupation — l'écran d'envoi, la revérification de la réponse du
 * client, le planning — doivent répondre la même chose à « quelles
 * demi-journées sont prises ». Deux façons de le demander finiraient par
 * diverger (`CLAUDE.md` §3), et le prix serait un client qui retient un jour
 * déjà pris.
 *
 * **Une entrée absente n'est pas un chantier libre** : c'est un chantier qui
 * n'a jamais été morcelé, et il vaut le bloc que ses trois colonnes décrivent
 * (`creneauxPoses`). Rien n'a été recopié à la migration 0085.
 */
export async function creneauxParChantier(
  tx: DbOrTx,
  entrepriseId: string
): Promise<Map<string, Creneau[]>> {
  const lignes = await tx
    .select({
      chantierId: creneauxChantier.chantierId,
      jour: creneauxChantier.jour,
      demi: creneauxChantier.demi,
    })
    .from(creneauxChantier)
    .where(eq(creneauxChantier.entrepriseId, entrepriseId));

  // La colonne ne tient que « matin » et « apres_midi » (`schema.ts`) : rien à trier.
  const par = new Map<string, Creneau[]>();
  for (const l of lignes) {
    const siens = par.get(l.chantierId) ?? [];
    siens.push({ jour: l.jour, moment: l.demi });
    par.set(l.chantierId, siens);
  }
  return par;
}
