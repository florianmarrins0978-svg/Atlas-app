import EnTeteEcran from "@/components/atlas/EnTeteEcran";
import { colors, font } from "@/lib/design-tokens";
import { getCurrentCtx } from "@/server/session-ctx";
import { estProprietaire } from "@/server/autorisation";
import { getEntreprise } from "@/server/repositories/entreprises";
import { listerEquipes } from "@/server/repositories/equipes";
import { equipesPourRattachement, listerAcces } from "@/server/repositories/membres-entreprise";
import { listerAbsencesEquipe } from "@/server/repositories/absences-equipe";
import { etatAgenda } from "@/server/repositories/agendas-externes";
import { etatAgendaApple } from "@/server/repositories/agenda-apple";
import { jourIso } from "@/lib/jour";
import RubriqueReservee from "../RubriqueReservee";
import VosEquipes from "../VosEquipes";
import CouleursDesEtats from "@/components/atlas/CouleursDesEtats";
import { couleursDepuisColonnes } from "@/lib/couleurs-planning";
import { lireCharte } from "@/server/repositories/charte-personne";
import { charte } from "@/lib/chartes";
import { sansLesJoursDEcole, variablesDesApprentis } from "@/lib/jours-d-ecole";
import { estEnAlsaceMoselle } from "@/lib/jours-feries";
import type { CSSProperties } from "react";
import VosSalaries from "../VosSalaries";
import QuiAAcces from "./QuiAAcces";
import FinDeChantierReglage from "./FinDeChantierReglage";
import AbsencesEquipe from "../AbsencesEquipe";
import FonctionReservee from "@/components/atlas/FonctionReservee";
import { abonnementDeLEntreprise } from "@/server/repositories/abonnements";
import { fonctionOuverte } from "@/lib/abonnements";
import { garderLaPage } from "@/server/garde-page";
import Link from "next/link";
import Paquet from "@/components/atlas/reglages/Paquet";
import PastilleIcone from "@/components/atlas/reglages/PastilleIcone";
import Icone from "@/components/atlas/IconeTrait";
import { reglageLu, resumeDesZones } from "@/lib/zones-deplacement";
import { numerosDesIntervenants } from "@/server/repositories/services-a-la-personne";
import JoursTravailles from "@/app/termines/comptable/jours-travailles/JoursTravailles";
import { chargerJoursTravailles } from "@/app/termines/comptable/jours-travailles/charger";

export const dynamic = "force-dynamic";

/**
 * « Équipe » — combien partent, et comment elles s'appellent.
 *
 * **Le patron, le 14 août 2026 :** *« les équipes n'apparaissent plus,
 * pourquoi ? Faut les rajouter dans la catégorie équipe aussi. »*
 *
 * **Ce qui s'était passé, et c'est moi qui l'ai fait :** le 14 août au matin,
 * l'écran des réglages est devenu un sommaire et le bloc des équipes est parti
 * dans « Planning » (`ARCHITECTURE.md` §96). Le raisonnement tenait — ici
 * « équipe » désigne une FILE DU PLANNING, pas un compte (§88) — mais il ne
 * tient plus devant l'usage : il les a cherchées sous « Équipe », et c'est là
 * qu'il faut qu'elles soient.
 *
 * **Le même écran est donc servi aux deux adresses**, et c'est le MÊME
 * composant — pas une copie. Deux listes d'équipes qui divergeraient seraient
 * deux vérités sur le nombre de chantiers qui partent le même jour, c'est-à-dire
 * sur ce que le planning propose (`CLAUDE.md` §3).
 *
 * **LES COMPTES SONT ICI DEPUIS LE 25 AOÛT 2026.** Cet en-tête disait le
 * contraire — « ce qui n'est PAS ici : les comptes, les rôles et les
 * permissions » —, et c'était vrai jusqu'à ce lot. Les deux listes cohabitent
 * désormais sur le même écran, dans cet ordre et sans se mélanger : « Qui a
 * accès » porte des COMPTES, « Vos équipes » porte des FILES DU PLANNING
 * (`docs/QUESTIONS.md` §10).
 */
export default async function EquipePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await garderLaPage();
  const ctx = await getCurrentCtx();
  if (!(await estProprietaire(ctx))) {
    return (
      <RubriqueReservee
        titre="Équipe"
        quoi="Le nombre d'équipes qui partent en même temps décide de tout le planning de l'entreprise."
      />
    );
  }

  const aujourdHui = jourIso(new Date());
  // Seulement ce qui n'est pas fini : une liste qui accumulerait deux ans de
  // déplacements passés ne se relirait plus.
  const [entreprise, equipes, absences, acces, equipesRattachables, google, apple, abonnement] =
    await Promise.all([
      getEntreprise(ctx),
      listerEquipes(ctx),
      listerAbsencesEquipe(ctx, aujourdHui),
      listerAcces(ctx),
      equipesPourRattachement(ctx),
      // **L'état RÉEL des deux raccordements, lu ici.** La phrase du bas
      // promettait « Atlas en tient compte » sans rien savoir : sans agenda
      // relié et actif, `periodesOccupeesPourEntreprise` rend une liste vide,
      // et des congés posés dans Google ne bloquaient rien du tout. Ce sont les
      // deux lectures que le calcul de disponibilité emploie lui-même — pas
      // leurs sosies (`CLAUDE.md` §3).
      etatAgenda(ctx),
      etatAgendaApple(ctx),
      abonnementDeLEntreprise(ctx),
    ]);
  // Les absences et les retours sont un plus d'« Entreprise » (10 septembre
  // 2026). La règle est dans `fonctionOuverte` ; sans abonnement, tout est ouvert.
  const absencesOuvertes = fonctionOuverte(abonnement, "absences");
  const retoursOuverts = fonctionOuverte(abonnement, "retours");
  // Le numéro d'intervenant de chacun (migration 0178), pour l'attestation
  // fiscale : seulement une entreprise déclarée, et c'est cette lecture qui
  // numérote ceux qui n'en ont pas encore. APRÈS `listerEquipes`, jamais en
  // même temps : elle peut créer les lignes que le compteur annonce.
  const numeros = await numerosDesIntervenants(ctx);
  // **Les jours travaillés, aussi ici** (sa demande du 8 novembre 2026,
  // capture de l'écran à l'appui) : le même écran que dans Pour mon comptable,
  // qui garde sa porte. Un artisan seul n'a personne à compter.
  const jours = (entreprise?.nombreSalaries ?? 0) > 0 ? await chargerJoursTravailles(ctx, (await searchParams).mois) : null;

  const agendaRelie = (google.relie && google.actif) || (apple.relie && apple.actif);
  // **Les jours d'école sont des absences de nature `ecole`** (migration
  // 0224) : ils vivent sur la ligne de l'apprenti et dans sa fiche, pas dans
  // la liste des absences, où trois périodes par apprenti noieraient les
  // congés qu'on vient y chercher.
  const joursDEcole = absences.filter((a) => a.nature === "ecole");
  const autresAbsences = sansLesJoursDEcole(absences);
  const apprentis = equipes.filter((e) => e.enApprentissage);
  const nomCharte = await lireCharte();
  const variablesEcole = {
    display: "contents",
    ...variablesDesApprentis(
      apprentis.map((e) => ({ rang: e.rang, couleur: e.couleurEcole })),
      charte(nomCharte)
    ),
  } as CSSProperties;
  // Le rond de « Vous » porte l'initiale que la ligne Accès lui montre déjà.
  const moi = acces.find((p) => p.utilisateurId === ctx.utilisateurId);
  const initialeDuPatron = (moi?.nom ?? moi?.email ?? "").trim().charAt(0).toUpperCase();

  return (
    <div style={{ backgroundColor: colors.cream, color: colors.ink, fontFamily: font.body, minHeight: "100%" }}>
      <div className="pb-24">
        {/* **Plus de surtitre depuis le 26 octobre 2026** : l'allure des
            Réglages soignés pose le retour cerné et l'assistant sur la même
            ligne, et le titre seul dessous (« le titre suffit »). */}
        <EnTeteEcran
          allure="soignee"
          titre="Équipe"
          retour={{ href: "/reglages", libelle: "Retour aux réglages" }}
        />

        {/* **Les comptes d'abord, les files du planning ensuite.** Sur sa
            planche du 13 août, « Qui a accès » ouvre l'écran : c'est la question
            qu'on se pose en venant ici. Les équipes, elles, se règlent une fois
            pour toutes.

            **Cinq paquets, dans cet ordre, et il ne bouge pas** (planche des
            Réglages soignés, 26 octobre 2026) : Accès, Fin de chantier, les deux
            questions et leurs compteurs, Absences. Chacun sur sa plage. */}
        <QuiAAcces
          acces={acces}
          moi={ctx.utilisateurId}
          equipes={equipesRattachables}
          nombreSalaries={entreprise?.nombreSalaries ?? 0}
        />

        {/* **Ce que le patron exige en fin de chantier — 8 septembre 2026.**
            Il vit ICI, sous « Accès » : c’est le même écran que celui où
            il décide de ce que ses gens peuvent faire, et cette exigence-là en
            est une. */}
        {/* Sans les retours, ce réglage ne commande plus rien : ce qu'il ne
            peut plus lire, on ne le fait pas réclamer à ses gars
            (`src/server/regles-du-retour.ts`). */}
        {retoursOuverts && (
          <FinDeChantierReglage
            initialDemande={entreprise?.retourDemande ?? false}
            initialPhotoExigee={entreprise?.retourPhotoExigee ?? false}
          />
        )}

        {/* Le carré « complet » prend la couleur du planning de l'entreprise. */}
        <CouleursDesEtats couleurs={couleursDepuisColonnes(entreprise)} nomCharte={nomCharte}>
          <VosEquipes initialNombreEquipes={entreprise?.nombreEquipes ?? 1} />
        </CouleursDesEtats>

        {/* **Les gens sous la capacité, et séparés d'elle** — sa demande du
            26 août 2026. Le compteur du dessus dit combien de chantiers
            tiennent dans une journée ; celui-ci dit qui part. Les mêler dans un
            seul bloc remettrait sous ses yeux la confusion qu'on vient de
            retirer du code. */}
        <div style={variablesEcole}>
          <VosSalaries
            initialNombreSalaries={entreprise?.nombreSalaries ?? 0}
            initialNoms={equipes.map((e) => ({ rang: e.rang, nom: e.nom, photo: e.photo }))}
            numeros={numeros}
            initialPatronSurLesChantiers={entreprise?.patronSurLesChantiers ?? false}
            initialeDuPatron={initialeDuPatron}
            initialNomDuPatron={entreprise?.nomDuPatronAuPlanning ?? ""}
            initialApprentis={equipes.map((e) => ({
              rang: e.rang,
              oui: e.enApprentissage,
              periodes: joursDEcole
                .filter((a) => a.rang === e.rang)
                .map((a) => ({ premierJour: a.premierJour, dernierJour: a.dernierJour })),
            }))}
            apprentissageOuvert={absencesOuvertes}
            aujourdHui={aujourdHui}
            alsaceMoselle={estEnAlsaceMoselle(entreprise?.adresse)}
          />
        </div>

        {/* Sous « Combien de salariés ? », avant Absences : là où il l'a
            demandé. Le mois changé ici reste ici (`?mois=`). */}
        {jours && (
          <Paquet titre="Jours travaillés" sansPlage dataAtlas="jours-dans-equipe">
            <JoursTravailles {...jours} ou="equipe" />
          </Paquet>
        )}

        {/* **Sous les noms, comme il l'a retenu** (`docs/maquettes/55`,
            proposition A) : c'est là que vivent les équipes, et c'est là qu'on
            va quand on prépare la semaine. */}
        {/* À sa place, jamais retirée : une rubrique qui disparaît se cherche.
            Ses absences déjà saisies ne s'effacent pas — elles reparaissent
            s'il monte de formule. */}
        {absencesOuvertes ? (
          <AbsencesEquipe
            nombreSalaries={entreprise?.nombreSalaries ?? 0}
            noms={equipes.map((e) => ({ rang: e.rang, nom: e.nom, photo: e.photo }))}
            initialAbsences={autresAbsences.map((a) => ({
              id: a.id,
              rang: a.rang,
              nom: a.nom,
              premierJour: a.premierJour,
              dernierJour: a.dernierJour,
              motif: a.motif,
              nature: a.nature,
            }))}
            aujourdHui={aujourdHui}
            agendaRelie={agendaRelie}
          />
        ) : (
          <FonctionReservee fonction="absences" />
        )}

        {/* **Les zones de déplacement, sous les absences** — sa demande du
            5 novembre 2026, « ajoute sur la planche la ligne équipe ». Réglées
            ici une fois, elles paraissent d'office dans Jours travaillés et dans
            le PDF du comptable. */}
        <Paquet titre="Déplacements">
          <Link href="/reglages/equipe/zones" className="flex min-h-[64px] items-center gap-3.5 py-2" data-atlas="ligne-zones">
            <PastilleIcone>
              <Icone nom="lieu" taille={20} />
            </PastilleIcone>
            <span className="min-w-0 flex-1">
              <span className="block text-[17.5px] leading-[1.25]" style={{ fontFamily: font.display }}>
                Zones de déplacement
              </span>
              <span className="mt-0.5 block text-[14px]" style={{ color: colors.inkSoft }}>
                {resumeDesZones(reglageLu(entreprise?.zonesDeplacement))}
              </span>
            </span>
            <span style={{ color: colors.chevron }}>
              <Icone nom="suivant" taille={20} epaisseur={2} />
            </span>
          </Link>
        </Paquet>

        {/* **RETIRÉ le 26 août 2026 : la phrase qui expliquait pourquoi le
            planning n'écrivait rien à une seule équipe.** Elle disait vrai tant
            qu'un seul compteur portait les deux métiers ; elle est devenue
            fausse en même temps que la coupure — et une phrase périmée sur un
            écran est pire qu'absente, on s'y fie encore. Ce qu'elle apprenait
            est désormais SOUS le compteur des salariés, là où il le lit
            (`phraseDesSalaries`), et sa consigne du 25 août vaut ici : « le
            moins de mots possible ». */}

      </div>
    </div>
  );
}
