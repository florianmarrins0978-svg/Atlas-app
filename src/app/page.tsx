import {
  chantierEnCours,
  getStatutAffiche,
  lienDeReprise,
  ligneEtatChantier,
  retireDeLaListe,
  seRetireSansEffacer,
} from "@/lib/chantier-etat";
import { ongletDuChantier } from "@/lib/onglet-chantier";
import { jourIso } from "@/lib/jour";
import { dansLOrdreDuFil } from "@/lib/ordre-du-fil";
import { lieuDuChantier, lieuEstManquant } from "@/lib/nom-chantier";
import { getCurrentCtx } from "@/server/session-ctx";
import { getRole } from "@/server/autorisation";
import { cheminAutorise, peutGererDevis, recoitLesRappels, type DomaineDesRappels } from "@/lib/acces-roles";
import { attestationsAMontrer, retoursAMontrer } from "@/server/repositories/verification-comptable";
import { avecCivilite } from "@/lib/civilite";
import { deOuD, ligneDuContratEnCours } from "@/lib/contrats-entretien";
import { listerChantiersPourAffichage } from "@/server/repositories/chantiers";
import { contratsEnCours } from "@/server/repositories/contrats-entretien";
import { notificationsPatron, envoisCaducs } from "@/server/repositories/envois-devis";
import { accordsNonVus } from "@/server/repositories/accord-avant-le-delai";
import { rappelsEnCours, retoursPasRecusEnCours } from "@/server/repositories/rappels";
import { reglesDuRetour } from "@/server/regles-du-retour";
import { jourLisibleCourt } from "@/lib/mois";
import { depuisCombien, joursEcoules } from "@/lib/rappels";
import { enEuros } from "@/lib/euros";
import Notifications from "./Notifications";
import { after } from "next/server";
import { accordEnMots, PREVENIR_JOURS_AVANT } from "@/lib/accord-bancaire";
import { lireLaBanque } from "@/server/banque/lecture";
import { questionsEnAttente } from "@/server/banque/questions";
import { liaisonDeLEntreprise } from "@/server/repositories/banque";
import RappelsVehicules from "./RappelsVehicules";
import { listerVehicules } from "@/server/repositories/vehicules";
import { rappelsDeLAccueil } from "@/lib/vehicules";
import { receptionsASignaler } from "@/server/repositories/envois-factures";
import { abonnementDeLEntreprise } from "@/server/repositories/abonnements";
import { etatDeLAcces, phraseLectureSeule } from "@/lib/abonnements";
import { fermetureDeLEntreprise } from "@/server/repositories/fermeture-compte";
import RubanEssai from "@/components/atlas/RubanEssai";
import AnnonceTransmission from "@/components/atlas/AnnonceTransmission";
import EcranChantiers from "./EcranChantiers";
import VeilleDesNouvelles from "@/components/atlas/VeilleDesNouvelles";
import type { BrinChantier } from "./ListeChantiers";
import { garderLaPage } from "@/server/garde-page";
import { carteVisiteAMontrer } from "@/server/repositories/visite-guidee";
import { aDejaUnPrix } from "@/server/repositories/prix-poses";
import { TEMOIN_VOS_PRIX_PLUS_TARD } from "@/lib/carte-vos-prix";
import { cookies } from "next/headers";

// Données réelles, propres à l'entreprise courante : jamais de pré-rendu statique.
export const dynamic = "force-dynamic";

// ─────────────────────────────────────────────────────────────────────────────
// L'accueil : il ne fait que LIRE et compter. Toute la présentation vit dans
// `EcranChantiers`, qui a besoin du navigateur — la feuille qui monte, le fil
// qui défile, la perle qui s'accroche.
//
// **Le statut est calculé une seule fois, ici.** Le compteur et la ligne du
// chantier doivent dire la même chose ; deux calculs séparés finiraient par
// diverger, et c'est le genre d'écart qu'on ne voit qu'en production.
// ─────────────────────────────────────────────────────────────────────────────

/** Les états qui ATTENDENT un geste du patron : eux seuls portent l'or. */
/** « 26 » et « juil. » — le quantième et le mois, comme sur le fil. */
function jourEtMois(date: Date): { jour: string; mois: string } {
  return {
    jour: String(date.getDate()).padStart(2, "0"),
    mois: date.toLocaleDateString("fr-FR", { month: "short" }),
  };
}

export default async function ChantiersPage() {
  await garderLaPage();
  const ctx = await getCurrentCtx();
  // **L'instant est pris UNE FOIS, ici, et passé plus bas.** Deux appels à
  // `new Date()` dans la même page donnent deux instants, et un rappel « depuis
  // 7 jours » calculé sur l'un puis comparé à l'autre finit par osciller autour
  // de son seuil d'un rechargement à l'autre.
  const maintenant = new Date();
  // **`auth()` n'est plus appelé ici depuis le 24 août 2026.** Il ne servait
  // qu'au « Bonjour … », retiré à sa demande (planche 95) : garder la requête
  // pour n'en rien faire coûterait un aller-retour à chaque ouverture de son
  // écran d'accueil, et laisserait croire à la prochaine lecture que la session
  // sert encore à quelque chose ici.
  // **Chacun ses cartes, comme chacun ses rappels** (27 septembre 2026) : une
  // réponse de client sur un devis revient au commercial, la réception d'une
  // facture à la facturation, et tout au patron. `rappelsEnCours` trie les
  // siens lui-même ; ces trois-là se lisent ici, sur la même règle.
  const role = await getRole(ctx);
  const recoit = (domaine: DomaineDesRappels) => role !== null && recoitLesRappels(role, domaine);
  const prixRemisAPlusTard = (await cookies()).has(TEMOIN_VOS_PRIX_PLUS_TARD);
  const [chantiers, contrats, notifications, caducs, accordsDuClient, rappels, receptions, abonnement, fermeture, retoursManques, vehicules, virements, liaison, attestations, retours, carteVisite, carteVosPrix] = await Promise.all([
    listerChantiersPourAffichage(ctx),
    // Qui ne rédige pas de contrat n'en voit pas : il ne pourrait ni les
    // reprendre, ni les retirer.
    role !== null && peutGererDevis(role) ? contratsEnCours(ctx) : [],
    recoit("devis") ? notificationsPatron(ctx) : [],
    recoit("devis") ? envoisCaducs(ctx) : [],
    // Sa réponse à la question des 14 jours : une réponse de client sur un
    // devis, donc à ceux qui reçoivent les cartes de devis.
    recoit("devis") ? accordsNonVus(ctx) : [],
    rappelsEnCours(ctx, maintenant),
    // Les clients qui viennent de confirmer avoir reçu leur facture — sa
    // demande du 9 septembre 2026. Vide presque toujours, et rien ne s'affiche
    // alors.
    recoit("facture") ? receptionsASignaler(ctx) : [],
    // L'essai de quinze jours, s'il y en a un : `null` pour son Atlas à lui.
    abonnementDeLEntreprise(ctx),
    fermetureDeLEntreprise(ctx),
    // « Retour pas reçu » : sa planche du 26 septembre 2026, seulement quand
    // il a allumé « Demander une preuve ».
    reglesDuRetour(ctx).then((r) => retoursPasRecusEnCours(ctx, r.demande, maintenant)),
    // Les contrôles des véhicules, sa planche du 14 octobre 2026 : c'est le
    // patron qui les fait passer, lui seul en reçoit le rappel.
    role === "proprietaire" ? listerVehicules(ctx) : [],
    // **Les virements reçus qui attendent sa réponse** — ses choix du
    // 23 octobre 2026. Ceux qui reçoivent les cartes de facture, et eux seuls :
    // un « oui » note un paiement.
    recoit("facture") ? questionsEnAttente(ctx, maintenant) : [],
    recoit("facture") ? liaisonDeLEntreprise(ctx) : null,
    // **L'attestation que son comptable vient de signer** — sa planche du
    // 27 octobre 2026. Ceux qui ouvrent Pour mon comptable, et eux seuls :
    // la carte mène à leurs dossiers.
    role !== null && cheminAutorise(role, "/termines/comptable") ? attestationsAMontrer(ctx) : [],
    // Et la correction qu'il demande, comme le client d'un devis (même jour).
    role !== null && cheminAutorise(role, "/termines/comptable") ? retoursAMontrer(ctx) : [],
    // La carte de la visite guidée, une fois par personne (sa décision du
    // 23 novembre 2026, migration 0194).
    carteVisiteAMontrer(ctx.utilisateurId),
    // « Vos prix », tant qu'aucun prix n'est posé (son oui du 6 décembre
    // 2026). Au patron seul : Mes tarifs lui est réservé. Remise à plus tard,
    // elle ne coûte pas la lecture.
    role === "proprietaire" && !prixRemisAPlusTard
      ? aDejaUnPrix(ctx).then((oui) => !oui)
      : false,
  ]);

  // **La banque se lit APRÈS l'affichage** : l'accueil ne doit pas attendre
  // une banque lente. Un virement nouveau apparaît à la relecture suivante,
  // trente secondes plus tard (`VeilleDesNouvelles`). La lecture elle-même
  // ne se fait qu'une fois par demi-heure (`lireLaBanque`).
  if (liaison) after(() => lireLaBanque(ctx, { maintenant }).then(() => undefined));
  const accord = liaison ? accordEnMots(liaison.accordJusquAu, maintenant) : null;

  // Le ruban et le bouton éteint se décident ICI, sur le même instant que les
  // rappels — la règle vit dans `abonnements.ts`, l'écran n'en recalcule rien.
  const acces = etatDeLAcces(abonnement, maintenant, fermeture);

  // **Cette liste ne montre que ce qui reste à préparer.** Un chantier passé au
  // planning vit au planning ; facturé, terminé, ou dont la date est dépassée,
  // il vit dans « Terminés » (`src/lib/onglet-chantier.ts`).
  const avecStatut = chantiers
    .map((c) => ({ ...c, statut: getStatutAffiche(c) }))
    // Glissé hors de la liste pendant que son devis attend le client : rien
    // n'est effacé, et sa réponse le ramène (`retireDeLaListe`).
    .filter((c) => ongletDuChantier(c) === "chantiers" && !retireDeLaListe(c));

  // **Un contrat vit ici tant que le client ne l'a pas accepté, comme un
  // devis.** Sa plainte du 29 septembre 2026 (un contrat quitté avant l'envoi
  // ne figurait nulle part), puis sa règle du même jour : *« tout ce qui est
  // devis, contrat d'entretien, dernier devis ou autre doivent arriver là »*.
  // Accepté, ses passages vivent au planning (`ligneDuContratEnCours`).
  const brinsDeContrat: { majAt: Date; brin: BrinChantier }[] = contrats.flatMap((c) => {
    const ligne = ligneDuContratEnCours(
      {
        statut: c.statut,
        prestations: c.prestations,
        periode: { debut: c.debut, dureeMois: c.dureeMois },
        envoyeLe: c.envoyeLe ? jourIso(c.envoyeLe) : null,
        retireDeLaListeAt: c.retireDeLaListeAt,
        reponduLe: c.reponduLe,
      },
      maintenant
    );
    if (!ligne) return [];
    const { jour, mois } = jourEtMois(c.majAt);
    const client = avecCivilite(c.clientNom, c.clientCivilite ?? undefined);
    return [
      {
        majAt: c.majAt,
        brin: {
          id: c.id,
          retrait: "contrat" as const,
          nom: "Contrat d'entretien",
          quoi: `le contrat d'entretien ${deOuD(client)}`,
          jour,
          mois,
          lieu: client,
          etat: ligne.etat,
          precision: ligne.precision,
          attend: true,
          reprise: `/clients/${c.clientId}/contrat`,
          enCours: true,
        },
      },
    ];
  });

  const brinsDeChantier: { majAt: Date; brin: BrinChantier }[] = avecStatut.map((c) => {
    const { jour, mois } = jourEtMois(c.majAt);
    // **La date d'ENVOI, pas celle de la dernière modification.** Celle de
    // gauche est `majAt` — le chantier a pu bouger depuis pour une photo. Ce
    // qu'il compte, lui, ce sont les jours depuis que le devis est parti.
    const envoiLe = c.envoiEnvoyeAt ?? c.devisEnvoyeAt;
    const lieu = lieuDuChantier(c.nom, c.adresseChantier, c.clientNom);
    const ligne = ligneEtatChantier({
      statut: c.statut,
      photosCount: c.photosCount,
      envoyeLe: envoiLe ? jourIso(new Date(envoiLe)) : null,
    });
    return {
      majAt: c.majAt,
      brin: {
        id: c.id,
        retrait: seRetireSansEffacer(c.statut) ? "retirer" : "supprimer",
        nom: c.nom,
        quoi: `le chantier ${c.nom}`,
        jour,
        mois,
        lieu,
        // **La question se tranche ICI, au serveur, et une seule fois.** L'écran
        // qui comparerait le texte de son côté referait la règle une seconde
        // fois : le jour où le repli change de mots, la ligne cesserait
        // silencieusement d'être cliquable (`CLAUDE.md` §3).
        lieuManquant: lieuEstManquant(lieu),
        // L'état, et la ligne en clair sous lui quand il y a une date d'envoi à
        // dire. La règle vit dans `chantier-etat.ts` : l'écran n'a rien à décider.
        etat: ligne.etat,
        precision: ligne.precision,
        attend: ligne.enOr,
        // **Toucher un chantier, c'est REPRENDRE — pas recommencer.** Sa demande
        // du 13 août 2026, après s'être retrouvé à refaire toutes les étapes alors
        // qu'il ne lui restait qu'à envoyer son devis. Ce que la ligne DIT et où
        // elle MÈNE sont deux questions distinctes : la refonte du libellé et la
        // reprise cohabitent sans se marcher dessus.
        reprise: lienDeReprise(c.id, c),
        // Le décompte doit suivre un retrait sans redemander la page : l'écran
        // ne peut le faire que s'il sait, ligne par ligne, laquelle compte.
        enCours: chantierEnCours(c.statut),
        // Un chantier facturé ne devrait pas être ici — il vit sous « Terminés ».
        // Le refus voyage quand même avec la donnée : c'est le serveur qui le
        // prononce (`SuppressionChantierRefusee`), et l'écran doit pouvoir le
        // dire AVANT le geste plutôt que de laisser la ligne partir puis revenir.
        refusRetrait:
          c.statut === "facture"
            ? "Ce chantier est facturé : sa facture figure au relevé de TVA."
            : undefined,
      },
    };
  });

  return (
    <EcranChantiers
      // **Un seul fil, dans l'ordre des dates qu'il montre** : les contrats
      // posés en tête repoussaient le chantier du jour sous le pli, et il l'a
      // cru perdu (20 octobre 2026, `dansLOrdreDuFil`).
      chantiers={dansLOrdreDuFil([...brinsDeContrat, ...brinsDeChantier]).map((l) => l.brin)}
      ruban={acces ? <RubanEssai etat={acces} /> : null}
      lectureSeule={phraseLectureSeule(acces)}
      carteVisite={carteVisite}
      carteVosPrix={carteVosPrix}
      bandeaux={
        <>
          {/* **L'accueil se relit tout seul** : une réponse de client arrive
              pendant qu'il regarde l'écran, et rien dans son navigateur ne
              pouvait l'apprendre (`VeilleDesNouvelles`, 17 septembre 2026). Il
              ne dessine rien — sa place ici ne tient qu'à ce qu'il veille sur
              ce qui suit. */}
          <VeilleDesNouvelles />
          {/* Le mot qui accueille le patron au retour de sa messagerie. Placé
              AVANT les notifications : c'est la conséquence du geste qu'il
              vient de faire, pas une information de fond. */}
          <AnnonceTransmission />
          <Notifications
            initiales={notifications}
            caducs={caducs}
            receptions={receptions}
            accordsDuClient={accordsDuClient}
            virements={virements}
            attestations={attestations.map((a) => ({
              id: a.id,
              conclusion: a.conclusion,
              signataireNom: a.signataireNom,
              lignes: a.lignes,
              rejetees: a.rejetees,
              quand: a.signeLe.getTime(),
            }))}
            retours={retours.map((r) => ({ id: r.id, message: r.message, rejetees: r.rejetees, quand: r.renvoyeLe.getTime() }))}
            accord={
              accord?.bientot && liaison
                ? {
                    titre: accord.titre,
                    texte: accord.consequence,
                    // Rangée au jour où elle devient vraie : sept jours avant.
                    quand: liaison.accordJusquAu.getTime() - PREVENIR_JOURS_AVANT * 24 * 3600 * 1000,
                  }
                : null
            }
            // Le délai est mis en mots ICI, au serveur : l'écran n'a pas à
            // recalculer une durée et à en donner une seconde version.
            rappels={rappels.map((r) => ({
              genre: r.genre,
              chantierId: r.chantierId,
              chantierNom: r.chantierNom,
              depuisTexte: depuisCombien(maintenant, r.depuis),
              depuisJours: joursEcoules(maintenant, r.depuis),
              // **Pour RANGER, jamais pour écrire.** L'accueil met le plus
              // récent en haut depuis le 26 août 2026, et il doit pouvoir
              // comparer un rappel à une réponse de client : sans cette date,
              // les deux sortes n'ont rien de commun et l'ordre ne peut se
              // décider que par sorte — ce qu'il a signalé.
              //
              // Le délai reste mis en mots ICI, juste au-dessus : l'écran n'en
              // donne pas une seconde version.
              quand: r.depuis.getTime(),
              // **Les montants sont mis en forme ICI, au serveur.** Deux mises
              // en forme du même nombre — une au serveur, une à l'écran —
              // finiraient par afficher deux sommes différentes sur la même
              // carte, et il chercherait laquelle est juste.
              facture: r.facture
                ? {
                    id: r.facture.id,
                    numero: r.facture.numero,
                    resteDu: enEuros(r.facture.resteDuCts / 100),
                    total: enEuros(r.facture.totalCts / 100),
                    // Partielle : un règlement est déjà arrivé, donc le reste
                    // diffère du total. C'est ce qui décide d'écrire « restant
                    // sur … » plutôt qu'un montant seul.
                    partielle: r.facture.resteDuCts !== r.facture.totalCts,
                  }
                : undefined,
            })).concat(
              retoursManques.map((r) => {
                // Midi à Paris : l'instant sert à RANGER la carte parmi les
                // autres, jamais à l'écrire.
                const jour = new Date(`${r.jour}T12:00:00Z`);
                return {
                  genre: "retour-pas-recu" as const,
                  chantierId: r.chantierId,
                  chantierNom: r.chantierNom,
                  depuisTexte: depuisCombien(maintenant, jour),
                  depuisJours: joursEcoules(maintenant, jour),
                  quand: jour.getTime(),
                  jourManque: jourLisibleCourt(r.jour).toLowerCase(),
                  facture: undefined,
                };
              })
            )}
          />
          <RappelsVehicules
            rappels={rappelsDeLAccueil(
              vehicules.map((v) => ({
                id: v.id,
                nom: v.nom,
                controleTechniqueAvant: v.controleTechniqueAvant,
                pollutionAvant: v.pollutionAvant,
                contreVisiteAvant: v.contreVisiteAvant,
                controleTechniqueVuPour: v.controleTechniqueVuPour,
                pollutionVuPour: v.pollutionVuPour,
                contreVisiteVuPour: v.contreVisiteVuPour,
              })),
              jourIso(maintenant)
            )}
          />
        </>
      }
    />
  );
}
