import { chantiersDeLEquipe, listerChantiersPourPlanning } from "@/server/repositories/chantiers";
import { getEntreprise } from "@/server/repositories/entreprises";
import { estEnAlsaceMoselle } from "@/lib/jours-feries";
import { listerEquipes } from "@/server/repositories/equipes";
import { absencesSurLaFenetre } from "@/server/repositories/absences-equipe";
import { HORIZON_OCCUPATION_PATRON_JOURS, ajouterJours, midiDuPatron, versJourIso } from "@/lib/disponibilites";
import type { Ctx } from "@/server/repositories/context";
import { accesDeLaPersonne, getRole } from "@/server/autorisation";
import { poserLesPassagesArrives } from "@/server/repositories/contrats-entretien";
import { peutModifierLePlanning } from "@/lib/acces-roles";
import { seuilMemoireCalendrier } from "@/lib/onglet-chantier";
import { jourIso } from "@/lib/jour";
import { couleursDepuisColonnes } from "@/lib/couleurs-planning";
import { charteDeLaPersonne } from "@/server/repositories/charte-personne";

/**
 * TOUT CE QU'IL FAUT POUR PEINDRE UNE JOURNÉE — chargé une seule fois, servi
 * à deux écrans.
 *
 * ───────────────────────────────────────────────────────────────────────────
 * **Pourquoi cette fonction existe.** Depuis le 22 août 2026, l'écran d'envoi
 * montre le MÊME calendrier que le planning quand le patron choisit une date à
 * proposer — sa demande, validée sur planche 91 : *« on devrait avoir le visuel
 * du calendrier qui se trouve dans la catégorie planning, avec la possibilité
 * de cliquer sur les jours pour voir quels chantiers y sont déjà affectés »*.
 *
 * Les deux écrans ont donc besoin des mêmes quatre choses : les chantiers
 * datés, le nombre d'équipes, leurs noms, et les absences sur la fenêtre. Les
 * charger séparément aurait été le début de la divergence — un écran lisant les
 * absences et l'autre non, par exemple, ferait annoncer libre au premier une
 * journée que le second refuse. C'est le défaut que `CLAUDE.md` §3 nomme, et
 * il s'est déjà produit ici : voir le commentaire d'`absencesSurLaFenetre`
 * dans l'ancien chargement du planning.
 *
 * **La fenêtre est celle du PATRON** (douze mois), jamais celle du client. Les
 * deux horizons sont séparés à dessein (`docs/AGENT.md` §2.2 bis) : élargir
 * celui-ci n'ouvre pas le carnet de commandes.
 * ───────────────────────────────────────────────────────────────────────────
 */
export async function contextePlanning(ctx: Ctx, maintenant: Date) {
  // **Les passages des contrats arrivent AVANT la lecture**, pour qu'ils soient
  // dans « Sans date » dès cette ouverture-ci. Seul qui peut écrire le planning
  // les fait arriver : c'est lui qui les pose, et « Sans date » n'existe que
  // pour lui (`PlanningClient`). Rejouable : l'arrivée est idempotente.
  const role = await getRole(ctx);
  if (role && peutModifierLePlanning(role)) {
    await poserLesPassagesArrives(ctx, jourIso(maintenant));
  }

  const [chantiers, entreprise, equipesNommees, absences, acces, nomCharte] = await Promise.all([
    listerChantiersPourPlanning(ctx),
    getEntreprise(ctx),
    listerEquipes(ctx),
    // **La fenêtre s'ouvre EN ARRIÈRE aussi, depuis le 31 août 2026.** Le
    // calendrier peint désormais les jours passés (planche 100, proposition B) :
    // une fenêtre partant d'aujourd'hui aurait repeint un mardi de mars sans
    // l'absence qui l'avait vraiment vidé — donc plus chargé qu'il ne l'a été.
    // Le coût est nul à l'échelle : une entreprise pose quelques dizaines
    // d'absences par an, pas des milliers.
    absencesSurLaFenetre(
      ctx,
      seuilMemoireCalendrier(jourIso(maintenant)),
      versJourIso(ajouterJours(midiDuPatron(maintenant), HORIZON_OCCUPATION_PATRON_JOURS))
    ),
    accesDeLaPersonne(ctx),
    charteDeLaPersonne(ctx.utilisateurId),
  ]);

  /**
   * **CE QU'IL VOIT DU PLANNING — et le tamis est posé ICI, au serveur.**
   *
   * Sa règle du 13 août 2026 : *« Accès à tout, mais le patron choisira s'il a
   * accès qu'à ses chantiers ou à tout. »* Un réglage par PERSONNE : deux
   * salariés peuvent ne pas voir le même planning.
   *
   * **Pourquoi dans le CHARGEMENT et pas à l'écran.** Filtrer au navigateur
   * laisserait la liste entière descendre : les noms de clients, les adresses et
   * les pense-bêtes de tous les chantiers seraient dans la page, sous les yeux
   * de qui sait regarder. C'est exactement ce que `docs/QUESTIONS.md` §10 refuse
   * pour les montants, et la raison vaut mot pour mot ici.
   *
   * **Une portée resserrée sans équipe rattachée ne montre RIEN**, jamais tout.
   * L'inverse rendrait le resserrement silencieusement inopérant, et le patron
   * croirait avoir restreint (migration 0065).
   */
  const chantiersVisibles =
    acces?.porteePlanning === "ses_equipes"
      ? await (async () => {
          if (!acces.equipeId) return [];
          const siens = await chantiersDeLEquipe(ctx, acces.equipeId);
          return chantiers.filter((c) => siens.has(c.id));
        })()
      : chantiers;

  return {
    chantiers: chantiersVisibles,
    // **Les deux compteurs traversent, et ils ne font pas le même métier**
    // (sa demande du 26 août 2026) : celui des équipes dit la CAPACITÉ du
    // planning, celui des salariés dit combien de gens se cochent sur une
    // demi-journée. Un écran ne peut décider ni d'une charge ni d'un libellé
    // sans les deux, et la table ne porte que des noms (`ARCHITECTURE.md` §51).
    nombreEquipes: entreprise?.nombreEquipes ?? 1,
    nombreSalaries: entreprise?.nombreSalaries ?? 0,
    // Le patron se coche-t-il aussi (migration 0216) : il compte alors parmi
    // les gens, et « Vous » s'ajoute aux noms d'une demi-journée.
    patronSurLesChantiers: entreprise?.patronSurLesChantiers ?? false,
    // Le nom de sa coche (`nomDeLaCoche`) : celui qu'il s'est donné
    // (migration 0217), sinon « Vous » pour lui et « Le patron » pour les autres.
    patronAuPlanning: {
      nom: entreprise?.nomDuPatronAuPlanning ?? null,
      vuParLuiMeme: !acces || acces.role === "proprietaire",
    },
    equipesNommees: equipesNommees.map((e) => ({ rang: e.rang, nom: e.nom, photo: e.photo })),
    // **Les apprentis et leur couleur** (migration 0224, sa planche du
    // 9 décembre 2026) : seulement ceux que le compteur de salariés montre,
    // comme leurs noms. Leurs jours d'école sont dans `absences`, nature `ecole`.
    apprentis: equipesNommees
      .filter((e) => e.enApprentissage && e.rang <= (entreprise?.nombreSalaries ?? 0))
      .map((e) => ({ rang: e.rang, couleur: e.couleurEcole })),
    absences,
    // **Les couleurs de l'entreprise ET l'apparence de la personne** (sa
    // demande du 29 septembre 2026) : la seconde décide si la couleur choisie
    // doit s'éclaircir pour se voir sur fond sombre (`variablesDesEtats`).
    couleurs: couleursDepuisColonnes(entreprise),
    nomCharte,
    // **Deux fériés de plus en Alsace et en Moselle**, lus dans l'adresse de
    // l'entreprise : le planning et l'écran d'envoi peignent les mêmes jours
    // en bleu, puisqu'ils lisent ce même chargement.
    alsaceMoselle: estEnAlsaceMoselle(entreprise?.adresse),
  };
}

export type ContextePlanning = Awaited<ReturnType<typeof contextePlanning>>;
