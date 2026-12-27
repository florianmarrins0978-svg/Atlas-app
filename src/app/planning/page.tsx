import { getCurrentCtx } from "@/server/session-ctx";
import { etatAgenda, rappelAgendaMasque } from "@/server/repositories/agendas-externes";
import { etatAgendaApple } from "@/server/repositories/agenda-apple";
import { bandeauAgendaDuPlanning } from "@/lib/agenda-externe";
import { contextePlanning } from "@/server/contexte-planning";
import { getRole } from "@/server/autorisation";
import { chantierDemandeAuPlanning } from "@/lib/lien-planning";
import { PARAM_JOUR_RELANCE, PARAM_RELANCE, PARAM_TRAVAIL_RELANCE, relanceDemandee } from "@/lib/retour-au-planning";
import { reglesDuRetour } from "@/server/regles-du-retour";
import { chantiersAvecRetourDuJour } from "@/server/repositories/retours-intervention";
import { peutPoserUnRetour } from "@/lib/acces-roles";
import { datesDuMoisPourLePlanning } from "@/server/repositories/dates-du-mois";
import { peutModifierLePlanning } from "@/lib/acces-roles";
import { jourIso } from "@/lib/jour";
import { originePublique } from "@/server/origine-publique";
import { headers } from "next/headers";
import PlanningClient from "./PlanningClient";
import { garderLaPage } from "@/server/garde-page";

export const dynamic = "force-dynamic";

/**
 * **`?chantier=<id>` OUVRE LE PLANNING SUR SA JOURNÉE** — sa réponse du
 * 4 septembre 2026 (« sa journée »), et c'est ce qui permet à la fiche du
 * chantier de partir (`ARCHITECTURE.md` §254).
 *
 * **Il se lit ICI, au serveur, et non par `useSearchParams`** : cet écran est
 * un composant client, et l'y lire l'aurait enveloppé d'un `Suspense` pour un
 * paramètre que la page a déjà sous la main.
 */
export default async function PlanningPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await garderLaPage();
  const ctx = await getCurrentCtx();
  const lus = await searchParams;
  const chantierDemande = chantierDemandeAuPlanning(lus.chantier);
  // Le retour de la relecture d'un devis expiré : ce jour, à sa signature, avec
  // les travaux écrits avant de relire.
  const relance = relanceDemandee(lus[PARAM_RELANCE], lus[PARAM_JOUR_RELANCE], lus[PARAM_TRAVAIL_RELANCE]);

  const maintenant = new Date();
  // **Le rôle d'abord, et il ne coûte rien** : la garde vient de le lire, une
  // fois par requête (`accesDeLaPersonne`). Les dates du mois partent ainsi
  // avec le reste, au lieu d'attendre que tout soit lu (7 décembre 2026).
  const role = await getRole(ctx);
  // **Le même chargement que l'écran d'envoi**, depuis le 22 août 2026 : les
  // deux peignent la même journée, et deux chargements séparés finiraient par
  // ne plus lire les mêmes absences (`src/server/contexte-planning.ts`).
  const [contexte, google, apple, masque, regles, envoyes, datesDuMois] = await Promise.all([
    contextePlanning(ctx, maintenant),
    etatAgenda(ctx),
    etatAgendaApple(ctx),
    rappelAgendaMasque(ctx),
    reglesDuRetour(ctx),
    chantiersAvecRetourDuJour(ctx, maintenant),
    // Les dates du mois des contrats ne s'envoient que par qui pose le
    // planning : pour les autres, rien ne descend (ni les numéros ni les
    // adresses des clients sous contrat).
    role && peutModifierLePlanning(role) ? datesDuMoisPourLePlanning(ctx, jourIso(maintenant)) : null,
  ]);

  return (
    <PlanningClient
      initialChantiers={contexte.chantiers}
      nombreEquipes={contexte.nombreEquipes}
      nombreSalaries={contexte.nombreSalaries}
      patronSurLesChantiers={contexte.patronSurLesChantiers}
      patronAuPlanning={contexte.patronAuPlanning}
      alsaceMoselle={contexte.alsaceMoselle}
      equipesNommees={contexte.equipesNommees}
      absences={contexte.absences}
      apprentis={contexte.apprentis}
      bandeauAgenda={bandeauAgendaDuPlanning([google, apple], masque)}
      // Le rôle décide des portes que l'écran propose — la fiche d'un chantier,
      // le raccordement de l'agenda. Ce qui REFUSE les adresses, c'est
      // `garderLaPage` ; ceci évite seulement de dessiner des portes closes.
      role={role}
      // Le chantier dont on vient : sa journée s'ouvre, et ses portes montent.
      chantierDemande={chantierDemande}
      relanceDemandee={relance}
      // « Retour à envoyer » : le réglage allumé, et une personne qui peut
      // poser un retour. Sans elle, le rappel lui demanderait un geste qu'elle
      // n'a pas.
      retourDuJour={{ demande: regles.demande && role !== null && peutPoserUnRetour(role), envoyes }}
      // L'envoi des dates du mois d'un contrat (planche 130), et l'adresse que
      // le lien portera chez le client.
      datesDuMois={datesDuMois ? { ...datesDuMois, origine: originePublique(await headers()) } : null}
      couleurs={contexte.couleurs}
      nomCharte={contexte.nomCharte}
    />
  );
}
