"use client";

import { useEffect, useState } from "react";
import { colors, surPlein, voile } from "@/lib/design-tokens";
import type { Creneau, JourIso } from "@/lib/disponibilites";
import { ChampRecherche } from "@/components/atlas/ChampRecherche";
// **Les types se prennent par `import type`, jamais dans l'import des actions.**
// Un fichier « use server » réexporté par Next ne laisse survivre que des
// valeurs ; un nom de type y meurt à l'évaluation et emporte TOUTES les actions
// de l'écran (`scripts/test-actions-serveur-sans-export-de-type.ts`).
import type { ClientProposé } from "./actions";
import { DEMIS, moitiesDe, quandDesMoities, type Demi, type QuandPoser } from "@/lib/planning-jour";
import {
  ditCeQuiResteAPoser,
  ditLaDureeDeLaLigne,
  ditLeResteAPoser,
  dureeLue,
  MANQUE_LA_DUREE,
  moitiesDOffice,
  poserLesMoities,
  type ChantierAPoser,
} from "@/lib/creneaux-chantier";
import { chercherDesClientsAction, poserUnClientAction, poserDuTempsAction, tachesDuChantierAction } from "./actions";
import type { ChantierPlanning, GestesCarte } from "./types-du-planning";
import { Rubrique } from "./ElementsDuPlanning";
import { CasesDuMoment } from "./CasesDuMoment";
import { refusDuTravail } from "@/lib/taches-du-devis";
import { enCapitale } from "@/lib/capitale";

/**
 * LE DESSIN DES CHAMPS DE CET ÉCRAN, écrit une fois pour les trois voies.
 *
 * **Repris du pense-bête du chantier**, qui vit dans la même carte : même
 * rayon, même filet, même fond. Un second style aurait donné deux façons de
 * dessiner un champ à trois centimètres d'écart.
 */
const CHAMP = "mt-2 w-full rounded-[9px] border-0 px-3 py-3 outline-none";

const STYLE_CHAMP = {
  boxShadow: `inset 0 0 0 1px ${colors.line}`,
  background: colors.card,
  color: colors.ink,
  minHeight: 48,
  // **16 px au moins.** En dessous, iOS grossit la page à la mise au point et
  // l'écran saute sous le doigt — un piège déjà payé sur le pense-bête.
  fontSize: 16,
} as const;

/**
 * DU TEMPS QUI N'EST PAS UN CLIENT — la banque, une livraison, une formation.
 *
 * **Sa réponse du 10 septembre 2026**, à la question que sa propre correction
 * avait ouverte : la troisième entrée existe.
 *
 * **Un seul champ, et rien d'autre.** Il n'y a personne à reconnaître, aucune
 * fiche à créer, aucune adresse à rejoindre : ce qu'on écrit EST le nom de ce
 * qui prend la place. Passer par le chemin du client aurait fait chercher un
 * homonyme à « Banque », et proposé de lui créer une fiche.
 */
export function AjoutDeTemps({
  jour,
  onAnnuler,
  onPose,
}: {
  jour: JourIso;
  onAnnuler: () => void;
  onPose: (chantier: ChantierPlanning) => void;
}) {
  const [quoi, setQuoi] = useState("");
  const [adresse, setAdresse] = useState("");
  const [telephone, setTelephone] = useState("");
  const travaux = useTravauxAvantLaPose();
  const [quand, setQuand] = useState<QuandPoser | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [refus, setRefus] = useState<string | null>(null);
  const manque = quoi.trim().length < 2 ? "Il manque ce que c’est." : quand === null ? MANQUE_LA_DUREE : null;

  return (
    <div className="pt-1">
      {/* **Sa demande du 8 novembre 2026** (`appli/soignee/planning-sans-fiche.html`) :
          un client facturé ailleurs, Unipros par exemple, se note ici EN ENTIER,
          nom, adresse, téléphone et travaux à faire, sans fiche client. */}
      <input
        data-atlas="quoi-cest"
        autoFocus
        value={quoi}
        onChange={(e) => setQuoi(e.target.value)}
        placeholder="Un nom, un rendez-vous, une livraison"
        className={CHAMP}
        style={STYLE_CHAMP}
      />
      <input
        data-atlas="temps-adresse"
        value={adresse}
        onChange={(e) => setAdresse(e.target.value)}
        placeholder="Adresse"
        autoComplete="street-address"
        className={CHAMP}
        style={STYLE_CHAMP}
      />
      <input
        data-atlas="temps-telephone"
        value={telephone}
        onChange={(e) => setTelephone(e.target.value)}
        placeholder="Téléphone"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        className={CHAMP}
        style={STYLE_CHAMP}
      />

      <TravauxAvantLaPose repere="temps" dejaLa={[]} travaux={travaux} onRefus={setRefus} />

      <CasesDuMoment retenu={quand} onChoisir={setQuand} titre="Durée du chantier" />
      <p className="mt-3.5 text-[13.5px]" style={{ color: colors.inkSoft }}>
        Sans fiche client : pas de devis ni de facture dans Cause.
      </p>
      <PiedDAjout
        repere="poser-le-temps"
        pret={manque === null}
        enCours={enCours}
        refus={refus}
        onAnnuler={onAnnuler}
        onPoser={() => {
            if (enCours) return;
            if (manque !== null || quand === null) {
              setRefus(manque);
              return;
            }
            setRefus(null);
            setEnCours(true);
            poserDuTempsAction(jour, quand, { quoi, adresse, telephone, travaux: travaux.aEnvoyer })
              .then((r) => {
                setEnCours(false);
                if (r.succes) onPose(r.chantier);
                else {
                  console.error("Temps refusé", { jour, quand, erreur: r.erreur });
                  setRefus(r.erreur);
                }
              })
              .catch((e) => {
                console.error("Temps parti dans le vide", e);
                setEnCours(false);
                setRefus("Rien n'est parti. Rechargez la page.");
              });
        }}
      />
    </div>
  );
}

/**
 * LES TRAVAUX À FAIRE, écrits avant de poser : la liste, et ce qui part avec
 * « Poser » (sur le chantier qui naît, ou à la suite de ceux d'un chantier qui
 * attend). `dOffice` : ceux qu'une feuille de devis expiré a déjà écrits quand
 * la pose d'un geste lui rend la main ici.
 */
export function useTravauxAvantLaPose(dOffice: readonly string[] = []) {
  const [liste, setListe] = useState<string[]>(() => [...dOffice]);
  const [saisie, setSaisie] = useState("");
  return {
    liste,
    setListe,
    saisie,
    setSaisie,
    // **Un travail tapé sans « + » n'est pas perdu** : il part avec les autres,
    // comme si le doigt avait touché le bouton.
    aEnvoyer: saisie.trim() ? [...liste, saisie.trim()] : liste,
  };
}

/**
 * CE QUE LA FICHE D'UN CHANTIER QUI ATTEND PORTE DÉJÀ, lignes du devis
 * comprises, lu quand il est touché et gardé avec le chantier qu'il concerne,
 * comme la recherche avec son mot : une réponse arrivée pour un autre ne
 * s'affiche pas. `null` tant qu'elle n'est pas arrivée : on n'offre pas
 * d'écrire derrière une liste qu'on n'a pas vue.
 *
 * **Une lecture tombée se dit, comme une pose partie dans le vide** : sans ce
 * mot il croirait que le chantier n'en a pas.
 */
export function useTravauxDejaLa(chantierId: string | null, direLeRefus: (raison: string) => void): string[] | null {
  const [lus, setLus] = useState<{ chantierId: string; taches: string[] } | null>(null);
  useEffect(() => {
    if (!chantierId) return;
    let vivant = true;
    tachesDuChantierAction(chantierId)
      .then((f) => {
        if (vivant) setLus({ chantierId, taches: f.taches });
      })
      .catch((e) => {
        console.error("Travaux du chantier qui attend partis dans le vide", e);
        if (vivant) direLeRefus("Ses travaux à faire ne sont pas arrivés. Rechargez la page.");
      });
    return () => {
      vivant = false;
    };
  }, [chantierId, direLeRefus]);
  return chantierId !== null && lus?.chantierId === chantierId ? lus.taches : null;
}

/**
 * « TRAVAUX À FAIRE », dessiné une fois pour les deux onglets, pour le
 * chantier qui attend, et pour les feuilles d'un devis envoyé ou expiré (sa
 * règle du 26 décembre 2026 : « dans tous les cas »).
 *
 * **Sa demande du 26 décembre 2026**, sur une capture de « Un client » :
 * *« il faut pouvoir rajouter travaux à faire comme il y a dans autre
 * chose »*. Le bloc d'« Autre chose » (sa planche du 8 novembre 2026) est donc
 * sorti de son onglet tel quel ; seul change le préfixe des repères
 * (`temps-travail`, `client-travail`), que les suites visent.
 *
 * **La règle de la fiche d'intervention, avant même de poser**
 * (`refusDuTravail`) : un travail trop long ou en trop se refuse ici dans les
 * mots qu'il lirait sur la fiche, et le serveur relit la même règle
 * (`travauxDeLaSaisie`).
 */
export function TravauxAvantLaPose({
  repere,
  dejaLa,
  travaux,
  onRefus,
}: {
  repere: "temps" | "client";
  /**
   * Ceux que la fiche d'un chantier qui attend porte déjà, lignes du devis
   * comprises : lus, pas écrits ici, donc sans croix (ceux du devis ne
   * s'enlèvent nulle part, les autres sur sa fiche). Vide quand le chantier
   * naît de ce geste.
   */
  dejaLa: readonly string[];
  travaux: ReturnType<typeof useTravauxAvantLaPose>;
  onRefus: (refus: string | null) => void;
}) {
  const { liste, setListe, saisie, setSaisie } = travaux;
  function ajouter() {
    const refus = refusDuTravail(saisie, dejaLa.length + liste.length);
    onRefus(refus);
    if (refus) return;
    setListe((t) => [...t, saisie.trim()]);
    setSaisie("");
  }
  return (
    <>
      <Rubrique className="mt-4">Travaux à faire</Rubrique>
      {dejaLa.length + liste.length > 0 && (
        <ul className="mt-1">
          {dejaLa.map((t, i) => (
            <li
              key={`deja-${i}-${t}`}
              data-atlas={`${repere}-travail-deja`}
              className="flex min-h-[44px] items-center gap-2.5 text-[15px]"
              style={{ color: colors.ink }}
            >
              <span
                aria-hidden="true"
                className="h-5 w-5 flex-none rounded-full"
                style={{ boxShadow: `inset 0 0 0 1.5px ${colors.muted}` }}
              />
              <span className="min-w-0 flex-1">{t}</span>
            </li>
          ))}
          {liste.map((t, i) => (
            <li
              key={`${i}-${t}`}
              data-atlas={`${repere}-travail-ecrit`}
              className="flex min-h-[44px] items-center gap-2.5 text-[15px]"
              style={{ color: colors.ink }}
            >
              <span
                aria-hidden="true"
                className="h-5 w-5 flex-none rounded-full"
                style={{ boxShadow: `inset 0 0 0 1.5px ${colors.muted}` }}
              />
              <span className="min-w-0 flex-1">{t}</span>
              <button
                type="button"
                aria-label={`Retirer ${t}`}
                onClick={() => setListe((l) => l.filter((_, j) => j !== i))}
                className="flex h-11 w-11 flex-none items-center justify-center text-[20px] leading-none"
                style={{ color: colors.muted }}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-end gap-2">
        <input
          data-atlas={`${repere}-travail`}
          value={saisie}
          onChange={(e) => setSaisie(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              ajouter();
            }
          }}
          placeholder="Ajouter un travail"
          aria-label="Ajouter un travail"
          className={`${CHAMP} min-w-0 flex-1`}
          style={STYLE_CHAMP}
        />
        {/* Le « + » dessiné, à la taille du champ : « Ajouter » écrit à côté
            de « Ajouter un travail » disait deux fois la même chose. */}
        <button
          type="button"
          data-atlas={`${repere}-ajouter-travail`}
          aria-label="Ajouter le travail"
          onClick={ajouter}
          className="flex h-12 w-12 flex-none cursor-pointer items-center justify-center rounded-[9px] border-0"
          style={{ background: colors.card, boxShadow: `inset 0 0 0 1px ${colors.line}`, color: colors.or }}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </button>
      </div>
    </>
  );
}

/**
 * ═══════════════════════════════════════════════════════════════════════════
 * POSER UN CLIENT SUR CE JOUR — sans fiche à remplir d'avance, sans devis
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * **Sa demande du 10 septembre 2026**, planche `appli/bloquer-sans-devis.html` :
 * *« si j'ai un chantier à rajouter ou quelque chose, que je puisse le faire
 * sans devoir passer par la fiche client et le devis »*, puis *« si le client
 * n'est pas reconnu, il faut qu'il ajoute aussi sa fiche client automatiquement,
 * comme quand on ajoute un client par la voie normale »*.
 *
 * **Trois états, et un seul écran** : on tape un nom ; s'il est connu on le
 * touche, sinon les trois cases de sa fiche s'ouvrent. Puis le matin,
 * l'après-midi, ou les deux, et c'est posé. Tant que rien n'est tapé, ce qui
 * attend un jour se lit dessous (sa planche du 7 décembre 2026).
 *
 * **Un chantier qui attend se retient comme un client** (sa version du
 * 8 décembre 2026, `appli/soignee/poser-et-la-duree.html`) : *« si le client a
 * déjà une durée, pourquoi je peux poser seulement la demi-journée ? »*. Touché,
 * il prend la place de la recherche, sa durée se lit en titre et ses cases se
 * cochent d'office (`moitiesDOffice`) ; une moitié décochée reste à poser, et
 * le bandeau le dit. « Poser » n'écrit que les moitiés cochées de ce jour :
 * trois jours se posent jour par jour, où il veut.
 *
 * **La durée se choisit ICI et nulle part ailleurs**, et ce n'est pas une
 * exception oubliée : partout ailleurs le moment réécrivait ce que le devis
 * avait vendu (le défaut du 9 septembre). Ici, le chantier naît de ce geste :
 * le choix EST sa durée, il ne recouvre rien.
 */
export function AjoutDunClient({
  jour,
  onAnnuler,
  onPose,
  aPoser,
  autresEnAttente,
  pleines,
  poserLesMoities: poserSurLeJour,
  retenu: retenuDOffice = null,
  travauxDOffice,
}: {
  jour: JourIso;
  onAnnuler: () => void;
  onPose: (chantier: ChantierPlanning) => void;
  /**
   * Ce qui attend un jour et se pose ici : sans date (`combien` vide), ou une
   * part rendue (`combien`, en demi-journées). Lu sous la recherche tant que
   * rien n'est tapé.
   */
  aPoser: { chantier: ChantierPlanning; combien: number | null }[];
  /** Les devis envoyés et expirés : leur geste à eux, sous les autres. */
  autresEnAttente: React.ReactNode[];
  /** Les moitiés de ce jour où il n'y a plus de place. */
  pleines: readonly Demi[];
  /** Pose les moitiés cochées d'un chantier qui attend, et ses travaux ; rend le refus, ou rien. */
  poserLesMoities: GestesCarte["poserLesMoities"];
  /** Un chantier déjà retenu à l'ouverture : celui que le tiroir n'a pas su poser seul. */
  retenu?: ChantierPlanning | null;
  /** Les travaux qu'une feuille de devis expiré avait écrits avant de lui rendre la main. */
  travauxDOffice: readonly string[];
}) {
  const [saisie, setSaisie] = useState("");
  /**
   * LA DERNIÈRE RÉPONSE DU SERVEUR, ET LE MOT QU'ELLE CONCERNE.
   *
   * **Garder le mot avec sa réponse est ce qui rend la liste honnête.** Une
   * simple liste de clients affiche, le temps d'un aller-retour, les résultats
   * du mot d'AVANT — et l'écran annonce alors « Inconnu » sur un nom qu'il
   * connaît, ou l'inverse. Ici, ce qui ne répond pas à ce qui est tapé n'est
   * pas montré.
   */
  const [reponse, setReponse] = useState<{ mot: string; clients: ClientProposé[] }>({
    mot: "",
    clients: [],
  });
  const [retenu, setRetenu] = useState<ClientProposé | null>(null);
  /** Le chantier qui attend, touché dans la liste : il tient la place du client. */
  const [attente, setAttente] = useState<ChantierPlanning | null>(retenuDOffice);
  const [fiche, setFiche] = useState({ telephone: "", email: "", adresse: "" });
  const travaux = useTravauxAvantLaPose(travauxDOffice);
  const [quand, setQuand] = useState<QuandPoser | null>(() =>
    retenuDOffice ? enQuand(moitiesDOfficeDe(retenuDOffice, jour, pleines)) : null
  );
  const [enCours, setEnCours] = useState(false);
  const [refus, setRefus] = useState<string | null>(null);
  /** « Changer » rouvre la recherche, et le doigt y est déjà. */
  const [rechercheRouverte, setRechercheRouverte] = useState(false);

  /**
   * **La recherche part au SERVEUR, et elle attend qu'il s'arrête d'écrire.**
   *
   * Sans ce délai, chaque frappe ferait un aller-retour — huit requêtes pour
   * « Bernard », dont sept que personne ne lit. Et les réponses ne reviennent
   * pas dans l'ordre où elles partent : la liste afficherait par instants les
   * résultats d'un mot déjà effacé.
   */
  const mot = saisie.trim();
  useEffect(() => {
    if (retenu || attente) return;
    if (mot.length < 2) return;
    let vivant = true;
    const minuteur = setTimeout(() => {
      chercherDesClientsAction(mot)
        .then((clients) => {
          if (vivant) setReponse({ mot, clients });
        })
        // **UNE RECHERCHE QUI TOMBE NE DOIT PAS FERMER LA FICHE.** Sans ce
        // rattrapage, la réponse n'arrivait jamais, « on cherche encore »
        // restait vrai pour toujours, et les trois cases de la fiche ne
        // s'ouvraient PLUS JAMAIS — sa panne du 11 septembre 2026, sur une page
        // qui avait survécu à son serveur. On rend alors une liste vide : il
        // est inconnu, ce qui est le cas le plus utile, et il peut écrire.
        .catch((e) => {
          console.error("Recherche de client partie dans le vide", e);
          if (vivant) setReponse({ mot, clients: [] });
        });
    }, 250);
    return () => {
      vivant = false;
      clearTimeout(minuteur);
    };
  }, [mot, retenu, attente]);

  const listeDeLAttente = useTravauxDejaLa(attente ? attente.id : null, setRefus);

  /** Ce que le serveur a répondu POUR CE MOT — rien d'autre ne s'affiche. */
  const trouves = reponse.mot === mot ? reponse.clients : [];
  /** On interroge encore : ni liste, ni verdict. */
  const cherche = mot.length >= 2 && reponse.mot !== mot;
  // **« Inconnu » n'apparaît qu'une fois la réponse arrivée.** Sans cette
  // attente, la phrase clignoterait à chaque lettre — et un client connu se
  // verrait annoncer comme inconnu le temps d'un aller-retour.
  const inconnu = retenu === null && attente === null && !cherche && trouves.length === 0 && mot.length >= 2;
  /**
   * **Le geste a un client** : touché dans la liste, ou un nom écrit, qu'il
   * touche une proposition ou non (le serveur retrouve ce nom ou crée sa fiche,
   * `trouverEtPoserLeClient`). « Poser » et le bloc des travaux lisent cette
   * seule règle : écrite deux fois, elle avait oublié le nom écrit au-dessus
   * d'une liste, que « Poser » posait sans bloc.
   */
  const aUnClient = retenu !== null || mot.length >= 2;
  /**
   * **Les travaux à faire suivent le chantier que CE geste pose, dans tous les
   * cas** : un client reconnu, un nom écrit, un nouveau dont la fiche s'ouvre,
   * ou un chantier qui attend, devis ou pas (sa règle du 26 décembre 2026 :
   * *« quand on ajoute un client, dans tous les cas, que l'on puisse ajouter un
   * travail […] mais en aucun cas que ça ne rajoute un travail sur le devis »*).
   * Ce qui s'ajoute ici va sur sa fiche, à côté des lignes du devis
   * (`listeOuAjouter`). Le chantier qui attend n'a le bloc qu'une fois sa
   * liste lue : on n'écrit pas derrière une liste qu'on n'a pas vue.
   */
  const avecTravaux = attente ? listeDeLAttente !== null : aUnClient;

  /** Les moitiés cochées, dans l'ordre du jour. */
  const cochees = DEMIS.filter((d) => moitiesDe(quand)[d]);
  /**
   * **Le refus de « Poser » est celui du serveur**, lu dans la même règle
   * (`poserLesMoities`) : rien de coché, un jour déjà posé, plus que ce qui
   * reste. Deux écritures finiraient par se contredire (`CLAUDE.md` §3).
   */
  const pose = attente ? poserLesMoities(aPoserDe(attente), posesDe(attente), jour, cochees) : null;
  const manque = pose
    ? "refus" in pose
      ? pose.refus
      : null
    : !aUnClient
      ? "Il manque le nom du client."
      : quand === null
        ? MANQUE_LA_DUREE
        : null;

  function retenir(c: ChantierPlanning) {
    setAttente(c);
    setSaisie("");
    setRefus(null);
    setQuand(enQuand(moitiesDOfficeDe(c, jour, pleines)));
  }

  function poser() {
    if (enCours) return;
    if (manque !== null || quand === null) {
      setRefus(manque);
      return;
    }
    setRefus(null);
    setEnCours(true);
    // **Même règle pour les travaux que pour la fiche** : ce qui n'est pas à
    // l'écran ne part pas.
    const travauxEnvoyes = avecTravaux ? travaux.aEnvoyer : [];
    if (attente) {
      // **Le geste se referme de lui-même une fois posé** : c'est la carte qui
      // le tient (`poserLesMoities`, PlanningClient). Ici, seul un refus revient.
      void poserSurLeJour(attente.id, jour, cochees, travauxEnvoyes).then((r) => {
        setEnCours(false);
        if (r) setRefus(r);
      });
      return;
    }
    poserUnClientAction(
      jour,
      quand,
      // **Le client touché part par son identifiant**, jamais par son nom : entre
      // deux homonymes, le nom seul retrouverait le plus récent, pas celui qu'il
      // a touché (`trouverEtPoserLeClient`).
      retenu
        ? { clientId: retenu.id, travaux: travauxEnvoyes }
        : {
            nom: saisie,
            // **On n'envoie SA saisie que pour un client inconnu.** Sur un nom
            // que la recherche reconnaît, ces cases ne sont pas à l'écran :
            // envoyer leur contenu écrirait dans sa fiche ce qu'il n'a pas relu.
            ...(inconnu ? fiche : {}),
            travaux: travauxEnvoyes,
          }
    )
      .then((r) => {
        setEnCours(false);
        if (r.succes) onPose(r.chantier);
        else {
          console.error("Pose d'un client refusée", { jour, quand, erreur: r.erreur });
          setRefus(r.erreur);
        }
      })
      // **Un appui sans effet et sans message est un défaut muet** : c'est ce
      // qu'il a vu le 11 septembre 2026. Le `.then()` seul n'attrape rien quand
      // la promesse est REJETÉE — une page qui a survécu à son serveur poste
      // dans le vide.
      .catch((e) => {
        console.error("Pose d'un client partie dans le vide", e);
        setEnCours(false);
        setRefus("Rien n'est parti. Rechargez la page.");
      });
  }


  return (
    <div className="pt-1">
      {attente ? (
        <LigneAChoisir
          data-atlas="client-retenu"
          nom={nomDe(attente)}
          sous={sousDe(attente, null)}
          coche
          mot="Changer"
          onClick={() => {
            setAttente(null);
            setQuand(null);
            setRefus(null);
          }}
        />
      ) : retenu ? (
        <LigneAChoisir
          data-atlas="client-retenu"
          nom={retenu.nom}
          sous={retenu.telephone || retenu.adresse || null}
          coche
          mot="Changer"
          onClick={() => {
            setRetenu(null);
            setSaisie("");
            setRechercheRouverte(true);
          }}
        />
      ) : (
        <ChampRecherche
          dataAtlas="nom-du-client"
          // **Pas de clavier d'office** : il cacherait ce qui attend un jour,
          // la liste qu'on vient lire en ouvrant « Ajouter ».
          autoFocus={rechercheRouverte}
          valeur={saisie}
          onChange={(v) => {
            setSaisie(v);
            setRetenu(null);
          }}
          placeholder="Nom du client"
          ariaLabel="Nom du client"
          className="mt-1.5"
        />
      )}

      {retenu || attente ? null : mot.length === 0 ? (
        aPoser.length + autresEnAttente.length > 0 ? (
          <div data-atlas="en-attente">
            <Rubrique className="mb-0.5 mt-[18px]">En attente d’un jour</Rubrique>
            {/* **« Choisir », et la durée à côté du nom** — sa demande du
                8 décembre 2026 : *« qu'on sache, avant d'avoir cliqué dessus,
                combien de jours il dure »*. Une part rendue dit ce qui reste,
                en jours. */}
            {aPoser.map(({ chantier: c, combien }) => (
              <LigneAChoisir
                key={c.id}
                {...(combien === null ? { "data-qui": c.id } : { "data-qui-morceau": c.id })}
                nom={nomDe(c)}
                duree={ditLaDureeDeLaLigne(aPoserDe(c), posesDe(c))}
                sous={sousDe(c, combien === null ? null : ditCeQuiResteAPoser(combien))}
                mot="Choisir"
                onClick={() => retenir(c)}
              />
            ))}
            {autresEnAttente}
          </div>
        ) : null
      ) : trouves.length > 0 ? (
        <div className="mt-1">
          {trouves.map((c) => (
            <LigneAChoisir
              key={c.id}
              data-atlas="client-trouve"
              nom={c.nom}
              sous={c.telephone || c.adresse || null}
              mot="Choisir"
              onClick={() => {
                setRetenu(c);
                setSaisie(c.nom);
              }}
            />
          ))}
        </div>
      ) : inconnu ? (
        /* **Inconnu : on ne refuse pas, on ouvre sa fiche.** Sa demande du
           10 septembre : le numéro et l'adresse s'écrivent ici, une fois, et
           la fiche existe ensuite comme les autres. */
        <>
          <p data-atlas="fiche-a-creer" className="mb-0.5 mt-3 text-[13.5px]" style={{ color: colors.inkSoft }}>
            Nouveau client, sa fiche sera créée.
          </p>
          {(
            [
              ["telephone", "Téléphone", "tel"],
              ["email", "E-mail", "email"],
              ["adresse", "Adresse du chantier", "text"],
            ] as const
          ).map(([champ, libelle, type]) => (
            <input
              key={champ}
              data-atlas={`fiche-${champ}`}
              type={type}
              value={fiche[champ]}
              onChange={(e) => setFiche((f) => ({ ...f, [champ]: e.target.value }))}
              placeholder={libelle}
              aria-label={libelle}
              className={CHAMP}
              style={STYLE_CHAMP}
            />
          ))}
        </>
      ) : null}

      {avecTravaux && (
        <TravauxAvantLaPose repere="client" dejaLa={listeDeLAttente !== null ? listeDeLAttente : []} travaux={travaux} onRefus={setRefus} />
      )}

      <CasesDuMoment
        retenu={quand}
        onChoisir={(q) => {
          setQuand(q);
          setRefus(null);
        }}
        titre="Durée du chantier"
        duree={attente ? (dureeLue(aPoserDe(attente), posesDe(attente)) ?? undefined) : undefined}
        reste={attente ? ditLeResteAPoser(aPoserDe(attente), posesDe(attente), jour, cochees) : null}
      />

      <PiedDAjout
        repere="poser-le-client"
        pret={manque === null}
        enCours={enCours}
        refus={refus}
        onAnnuler={onAnnuler}
        onPoser={poser}
      />
    </div>
  );
}

/**
 * LES MOITIÉS QUI SE COCHENT D'OFFICE pour un chantier qui attend, ce jour-là.
 *
 * **La carte et le tiroir la lisent tous deux** (8 décembre 2026, sa réponse :
 * le tiroir pose jour par jour, comme la carte). Vide quand la durée n'est pas
 * connue : ce sont alors les cases qui la disent.
 */
export function moitiesDOfficeDe(c: ChantierPlanning, jour: JourIso, pleines: readonly Demi[]): Demi[] {
  return moitiesDOffice(aPoserDe(c), posesDe(c), jour, pleines);
}

/** Les moitiés, relues dans le mot des deux cases. */
function enQuand(moities: readonly Demi[]): QuandPoser | null {
  return quandDesMoities({ matin: moities.includes("matin"), apres_midi: moities.includes("apres_midi") });
}

/** Le chantier qui attend, dans les mots de la règle de la pose. */
function aPoserDe(c: ChantierPlanning): ChantierAPoser {
  return {
    jour: c.datePlanifiee as JourIso | null,
    moment: c.creneauDebut,
    dureeDemiJournees: c.dureeDemiJournees,
    dureePrevue: c.dureePrevue,
  };
}

/** Où il est déjà posé, demi-journée par demi-journée. */
function posesDe(c: ChantierPlanning): Creneau[] {
  return (c.creneaux ?? []) as Creneau[];
}

/** Le client d'abord, comme il le cherche ; le chantier dessous. */
export function nomDe(c: ChantierPlanning): string {
  return c.clientNom || c.nom;
}

/** Ce qu'on lit sous le nom : le chantier, puis ce qui attend. */
export function sousDe(c: ChantierPlanning, attend: string | null): string | null {
  const morceaux = [c.clientNom ? c.nom : null, attend].filter((m): m is string => Boolean(m));
  if (morceaux.length === 0) return null;
  const phrase = morceaux.join(", ");
  return enCapitale(phrase);
}

/**
 * UNE LIGNE QU'ON TOUCHE — un client trouvé, retenu, ou ce qui attend un jour.
 *
 * Le nom, ce qu'on lit dessous, et à droite ce que le toucher fait, en or
 * (sa planche du 7 décembre 2026). Toute la ligne s'appuie : 58 px de haut.
 * Retenu, le client porte la coche d'or et la ligne remplace la recherche :
 * son nom ne s'écrit pas deux fois.
 */
export function LigneAChoisir({
  nom,
  sous,
  mot,
  coche,
  duree,
  onClick,
  ...reste
}: {
  nom: string;
  sous: string | null;
  mot: string;
  coche?: boolean;
  /** La durée à côté du nom, sur fond d'or voilé : « 3 jours », « Sans durée ». */
  duree?: string;
  onClick: () => void;
} & Record<string, unknown>) {
  const dedans = (
    <>
      {coche && (
        <span
          aria-hidden="true"
          className="flex h-6 w-6 flex-none items-center justify-center rounded-full"
          style={{ backgroundColor: colors.or, color: surPlein }}
        >
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
            <path d="M3 8.6l3.2 3.2L13 4.9" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-[16px]" style={{ color: colors.ink }}>
          {nom}
          {duree && (
            <span
              data-atlas="duree-de-la-ligne"
              className="ml-2 inline-block rounded-[6px] px-2 py-0.5 align-[2px] text-[13.5px] font-semibold leading-[1.35]"
              style={{ background: voile(colors.or, 0.2), color: colors.ink }}
            >
              {duree}
            </span>
          )}
        </span>
        {sous && (
          <span className="mt-0.5 truncate text-[13.5px]" style={{ color: colors.inkSoft }}>
            {sous}
          </span>
        )}
      </span>
    </>
  );
  const ligne = "flex min-h-[58px] w-full items-center gap-3 border-0 bg-transparent py-2 text-left";
  const filet = { boxShadow: `inset 0 -1px 0 ${colors.line}`, WebkitTapHighlightColor: "transparent" };
  const motEnOr = "flex-none text-[15px] font-semibold";
  // **Retenu, seul « Changer » s'appuie** : toucher le nom ne doit pas le défaire.
  if (coche) {
    return (
      <div {...reste} className={ligne} style={filet}>
        {dedans}
        <button
          type="button"
          onClick={onClick}
          className={`${motEnOr} min-h-[44px] cursor-pointer border-0 bg-transparent px-0`}
          style={{ color: colors.or }}
        >
          {mot}
        </button>
      </div>
    );
  }
  return (
    <button type="button" onClick={onClick} {...reste} className={`${ligne} cursor-pointer`} style={filet}>
      {dedans}
      <span className={motEnOr} style={{ color: colors.or }}>
        {mot}
      </span>
    </button>
  );
}

/**
 * LE BAS DU GESTE — « Annuler » à gauche, « Poser » à droite, sous un filet.
 *
 * **Sa demande du 7 décembre 2026** : Annuler et Poser mieux placés, *« plus
 * professionnel »*. Ils étaient deux capsules sur deux lignes. « Poser » reste
 * pâle tant qu'il manque quelque chose, et se remplit quand tout y est ;
 * touché trop tôt, il dit ce qui manque plutôt que de ne rien faire.
 *
 * **Pâle, il n'est pas désactivé** : il répond toujours, en disant ce qui
 * manque. Le déclarer `aria-disabled` mentait à ceux qui lisent l'écran à voix
 * haute, et un doigt de robot refusait de l'appuyer : la suite du client connu
 * attendait 45 secondes un bouton qui aurait répondu (8 décembre 2026).
 */
function PiedDAjout({
  repere,
  pret,
  enCours,
  refus,
  onAnnuler,
  onPoser,
}: {
  repere: "poser-le-client" | "poser-le-temps";
  pret: boolean;
  enCours: boolean;
  refus: string | null;
  onAnnuler: () => void;
  onPoser: () => void;
}) {
  const plein = pret && !enCours;
  return (
    <>
      {refus && (
        <p data-atlas="refus-du-geste" role="alert" className="mt-3 text-[13.5px]" style={{ color: colors.bordeaux }}>
          {refus}
        </p>
      )}
      <div className="mt-5 flex items-center justify-between gap-3 pt-3.5" style={{ boxShadow: `inset 0 1px 0 ${colors.line}` }}>
        <button
          type="button"
          data-atlas="annuler-ajout"
          onClick={onAnnuler}
          className="min-h-[44px] cursor-pointer border-0 bg-transparent px-1 text-[15px]"
          style={{ color: colors.inkSoft, WebkitTapHighlightColor: "transparent" }}
        >
          Annuler
        </button>
        <button
          type="button"
          data-atlas={repere}
          onClick={onPoser}
          className="min-h-[44px] min-w-[124px] cursor-pointer rounded-full px-[26px] text-[15px] font-semibold transition-[background-color,color,border-color] duration-200 ease-out motion-reduce:transition-none"
          style={{
            border: `1px solid ${plein ? colors.plein : colors.line}`,
            background: plein ? colors.plein : colors.card,
            color: plein ? surPlein : colors.muted,
            WebkitTapHighlightColor: "transparent",
          }}
        >
          {enCours ? "…" : "Poser"}
        </button>
      </div>
    </>
  );
}
