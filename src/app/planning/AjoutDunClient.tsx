"use client";

import { useEffect, useState } from "react";
import { colors, surPlein } from "@/lib/design-tokens";
import type { JourIso } from "@/lib/disponibilites";
import { ChampRecherche } from "@/components/atlas/ChampRecherche";
// **Les types se prennent par `import type`, jamais dans l'import des actions.**
// Un fichier « use server » réexporté par Next ne laisse survivre que des
// valeurs ; un nom de type y meurt à l'évaluation et emporte TOUTES les actions
// de l'écran (`scripts/test-actions-serveur-sans-export-de-type.ts`).
import type { ClientProposé } from "./actions";
import type { QuandPoser } from "@/lib/planning-jour";
import { chercherDesClientsAction, poserUnClientAction, poserDuTempsAction } from "./actions";
import type { ChantierPlanning } from "./types-du-planning";
import { Rubrique } from "./ElementsDuPlanning";
import { CasesDuMoment } from "./CasesDuMoment";
import { refusDuTravail } from "@/lib/taches-du-devis";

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
  const [travaux, setTravaux] = useState<string[]>([]);
  const [travail, setTravail] = useState("");
  const [quand, setQuand] = useState<QuandPoser | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [refus, setRefus] = useState<string | null>(null);
  const manque = quoi.trim().length < 2 ? "Il manque ce que c’est." : quand === null ? MANQUE_LA_DUREE : null;

  /**
   * **La règle de la fiche d'intervention, avant même de poser** (`refusDuTravail`) :
   * un travail trop long ou en trop se refuse ici dans les mots qu'il lirait sur
   * la fiche, et le serveur relit la même règle.
   */
  function ajouterLeTravail() {
    const r = refusDuTravail(travail, travaux.length);
    if (r) {
      setRefus(r);
      return;
    }
    setRefus(null);
    setTravaux((t) => [...t, travail.trim()]);
    setTravail("");
  }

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

      <Rubrique className="mt-4">Travaux à faire</Rubrique>
      {travaux.length > 0 && (
        <ul className="mt-1">
          {travaux.map((t, i) => (
            <li
              key={`${i}-${t}`}
              data-atlas="temps-travail-ecrit"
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
                onClick={() => setTravaux((l) => l.filter((_, j) => j !== i))}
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
          data-atlas="temps-travail"
          value={travail}
          onChange={(e) => setTravail(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              ajouterLeTravail();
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
          data-atlas="temps-ajouter-travail"
          aria-label="Ajouter le travail"
          onClick={ajouterLeTravail}
          className="flex h-12 w-12 flex-none cursor-pointer items-center justify-center rounded-[9px] border-0"
          style={{ background: colors.card, boxShadow: `inset 0 0 0 1px ${colors.line}`, color: colors.or }}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </button>
      </div>

      <CasesDuMoment retenu={quand} onChoisir={setQuand} repere="quand-poser" titre="Durée du chantier" />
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
            // **Un travail tapé sans « Ajouter » n'est pas perdu** : il part
            // avec les autres, comme si le doigt avait touché le bouton.
            const enAttente = travail.trim() ? [...travaux, travail.trim()] : travaux;
            poserDuTempsAction(jour, quand, { quoi, adresse, telephone, travaux: enAttente })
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
 * attend un jour se lit dessous (`enAttente`, sa planche du 7 décembre 2026).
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
  enAttente,
}: {
  jour: JourIso;
  onAnnuler: () => void;
  onPose: (chantier: ChantierPlanning) => void;
  /** Ce qui attend un jour, lu sous la recherche tant que rien n'est tapé. */
  enAttente: React.ReactNode;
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
  const [fiche, setFiche] = useState({ telephone: "", email: "", adresse: "" });
  const [quand, setQuand] = useState<QuandPoser | null>(null);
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
    if (retenu) return;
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
  }, [mot, retenu]);

  /** Ce que le serveur a répondu POUR CE MOT — rien d'autre ne s'affiche. */
  const trouves = reponse.mot === mot ? reponse.clients : [];
  /** On interroge encore : ni liste, ni verdict. */
  const cherche = mot.length >= 2 && reponse.mot !== mot;
  // **« Inconnu » n'apparaît qu'une fois la réponse arrivée.** Sans cette
  // attente, la phrase clignoterait à chaque lettre — et un client connu se
  // verrait annoncer comme inconnu le temps d'un aller-retour.
  const inconnu = retenu === null && !cherche && trouves.length === 0 && mot.length >= 2;
  const manque = retenu === null && mot.length < 2 ? "Il manque le nom du client." : quand === null ? MANQUE_LA_DUREE : null;

  function poser() {
    if (enCours) return;
    if (manque !== null || quand === null) {
      setRefus(manque);
      return;
    }
    setRefus(null);
    setEnCours(true);
    poserUnClientAction(jour, quand, {
      nom: retenu?.nom ?? saisie,
      // **On n'envoie SA saisie que pour un client inconnu.** Sur un client
      // reconnu, ces cases ne sont pas à l'écran : envoyer leur contenu
      // reviendrait à écrire dans sa fiche ce qu'il n'a pas relu.
      ...(inconnu ? fiche : {}),
    })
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
      {retenu ? (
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

      {retenu ? null : mot.length === 0 ? (
        enAttente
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

      <CasesDuMoment retenu={quand} onChoisir={setQuand} repere="quand-poser" titre="Durée du chantier" />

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

/** Ce que « Poser » répond quand aucune case n'est cochée. */
const MANQUE_LA_DUREE = "Il manque la durée : le matin, l’après-midi, ou les deux.";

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
  onClick,
  ...reste
}: {
  nom: string;
  sous: string | null;
  mot: string;
  coche?: boolean;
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
          aria-disabled={!plein}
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
