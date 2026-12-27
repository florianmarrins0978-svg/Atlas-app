"use client";

import { useId } from "react";
import { colors } from "@/lib/design-tokens";
import type { JourIso } from "@/lib/disponibilites";
import { moitiesSansPlace } from "@/lib/planning-jour";
import type { ChantierPlanning, GestesCarte } from "./types-du-planning";
import { CommentIlSigne, RelanceDuDevisExpire, useTravauxDeLaFeuille } from "./RelancesDuDevis";
import { AjoutDeTemps, AjoutDunClient, LigneAChoisir, nomDe, sousDe } from "./AjoutDunClient";

/**
 * LE GESTE D'AJOUT D'UNE JOURNÉE — écrit une fois, posé à deux endroits.
 *
 * **Il appartient au JOUR, pas au chantier.** Sur la planche 86 il vit sous la
 * liste des chantiers de la journée, après le dernier volet ; le laisser dans
 * le volet d'un chantier le ferait apparaître autant de fois qu'il y a de
 * chantiers, et laisserait croire qu'on ajoute quelque chose À ce chantier.
 *
 * Sa demande du 21 août tient toujours : *« le "+ Ajouter un chantier", tu le
 * mets en dessous, un rond avec un plus ; je ne veux pas qu'il soit affilié à
 * la case matin ou après-midi »*.
 *
 * ─── DEUX ONGLETS, DANS LA CARTE — sa planche du 7 décembre 2026 ──────────
 *
 * *« Fais-moi quelque chose de mieux à partir du moment où je clique sur
 * ajouter »* (`appli/soignee/ajouter-au-jour.html`), puis son choix : *« dans
 * la carte »*. « Ajouter » menait à trois mots en or, puis à un écran qui ne
 * disait plus où l'on était, et l'on ne passait d'« Un client » à « Autre
 * chose » qu'en revenant en arrière. Il ouvre maintenant, à sa place, deux
 * onglets : « Un client », d'office, le cas le plus courant, et « Autre
 * chose ». Ce qui attend un jour n'a plus sa porte : c'est une liste sous la
 * recherche, avant même de taper. « Annuler » referme tout, à côté de
 * « Poser ».
 *
 * **Ce sur quoi elle revient, et c'est délibéré** : les voies en mots d'or
 * (sa planche du 18 septembre) et « Fermer » sous les voies (sa réponse C du
 * 17 septembre).
 */
export function AjoutAuJour({
  cle,
  jour,
  ouvert,
  setOuvert,
  sansDate,
  poser,
  poserUnClient,
  attenteClient,
  poserALaPlace,
  devisExpires,
  relancerLeDevisExpire,
  relireLeDevisExpire,
  morceaux,
  poserLesMoities,
  occupationDe,
}: {
  cle: string;
  jour: JourIso;
} & Pick<
  GestesCarte,
  | "ouvert"
  | "setOuvert"
  | "sansDate"
  | "poser"
  | "poserUnClient"
  | "attenteClient"
  | "poserALaPlace"
  | "devisExpires"
  | "relancerLeDevisExpire"
  | "relireLeDevisExpire"
  | "morceaux"
  | "poserLesMoities"
  | "occupationDe"
>) {
  const ici = ouvert?.cle === cle ? ouvert.quoi : null;
  const onglets = useId();
  const refermer = () => setOuvert(null);
  const surLeJour = (chantier: ChantierPlanning) => {
    setOuvert(null);
    poserUnClient(chantier);
  };

  if (ici !== null && (ouvert?.quoi === "ajout-signature" || ouvert?.quoi === "ajout-relance")) {
    return (
      <FeuilleDUnDevis
        // **Une saisie par chantier** : la feuille d'un autre devis repart vide,
        // celle du même chantier la garde d'une étape à l'autre, et sa lecture.
        key={ouvert.chantierId}
        ouvert={ouvert}
        cle={cle}
        jour={jour}
        setOuvert={setOuvert}
        poser={poser}
        attenteClient={attenteClient}
        poserALaPlace={poserALaPlace}
        devisExpires={devisExpires}
        relancerLeDevisExpire={relancerLeDevisExpire}
        relireLeDevisExpire={relireLeDevisExpire}
      />
    );
  }
  if (ici !== "ajout-client" && ici !== "ajout-temps") {
    /* **Plus de filet au-dessus d'« Ajouter »** — sa demande du 23 août 2026 :
       *« la ligne qui se trouve entre le nom et le "+ Ajouter un chantier",
       supprime-la »*. */
    return <GesteAjouter onClick={() => setOuvert({ quoi: "ajout-client", cle, travaux: [] })} />;
  }

  /**
   * **CE QUI ATTEND UN JOUR, ET PAS SEULEMENT « SANS DATE » — 11 sept. 2026.**
   * Sa panne, capture à l'appui : *« j'en ai que deux […] ça devait être un
   * chantier en attente et un client »*. Pour lui, un chantier sans date, une
   * demi-journée rendue, un devis envoyé ou expiré sont la même chose : du
   * travail qui attend un jour. Ils sont donc une seule liste, chacun avec son
   * mot dessous, et ce que le toucher fait à droite.
   *
   * **Un sans date et une part rendue se choisissent** (sa version du
   * 8 décembre 2026) : touchés, ils se retiennent dans « Un client », leurs
   * cases cochées selon leur durée. Ils ne se posent plus d'un coup sur le
   * bloc entier, ni ne se prennent au doigt.
   */
  const aPoser = [
    ...sansDate.map((chantier) => ({ chantier, combien: null })),
    ...morceaux.map((m) => ({ chantier: m.chantier, combien: m.combien })),
  ];
  /** Le chantier que le tiroir, ou un devis expiré posé sans renvoi, lui confie. */
  const idRetenu = ouvert?.quoi === "ajout-client" && ouvert.cle === cle ? ouvert.retenu : undefined;
  const retenu = idRetenu
    ? ([...aPoser.map((a) => a.chantier), ...devisExpires].find((c) => c.id === idRetenu) ?? null)
    : null;
  const autresEnAttente = [
    /* **Son devis est parti, il n'a pas choisi** : le nom ne pose pas encore,
       il demande comment il signera. Poser ne vaut jamais accord
       (`pose-a-sa-place.ts`). */
    ...attenteClient.map((c) => (
      <LigneAChoisir
        key={`lien-${c.id}`}
        data-qui-lien={c.id}
        nom={nomDe(c)}
        sous={sousDe(c, "devis envoyé")}
        mot="Poser"
        onClick={() => setOuvert({ quoi: "ajout-signature", cle, chantierId: c.id, travaux: [] })}
      />
    )),
    /* **Un devis expiré ne se pose pas comme les autres** — sa demande du
       7 octobre 2026 : le client n'a plus rien où signer, on choisit d'abord
       entre le relire, le renvoyer ou le poser. */
    ...devisExpires.map((c) => (
      <LigneAChoisir
        key={`expire-${c.id}`}
        data-qui-expire={c.id}
        nom={nomDe(c)}
        sous={sousDe(c, "devis expiré")}
        mot="Relancer"
        onClick={() => setOuvert({ quoi: "ajout-relance", cle, chantierId: c.id, etape: "choix", travaux: [] })}
      />
    )),
  ];

  return (
    <div className="mt-2.5" data-atlas="ajout-ouvert">
      <div role="tablist" aria-label="Ajouter" className="grid grid-cols-2" style={{ boxShadow: `inset 0 -1px 0 ${colors.line}` }}>
        <Onglet
          id={`${onglets}-client`}
          panneau={`${onglets}-panneau`}
          actif={ici === "ajout-client"}
          data-atlas="voie-client"
          onClick={() => setOuvert({ quoi: "ajout-client", cle, travaux: [] })}
        >
          Un client
        </Onglet>
        {/* **Ce qui n'est pas un client** — sa réponse du 10 septembre : un
            rendez-vous à la banque, une livraison, une formation prennent une
            demi-journée comme le reste. */}
        <Onglet
          id={`${onglets}-temps`}
          panneau={`${onglets}-panneau`}
          actif={ici === "ajout-temps"}
          data-atlas="voie-temps"
          onClick={() => setOuvert({ quoi: "ajout-temps", cle })}
        >
          Autre chose
        </Onglet>
      </div>
      <div
        id={`${onglets}-panneau`}
        role="tabpanel"
        aria-labelledby={`${onglets}-${ici === "ajout-client" ? "client" : "temps"}`}
      >
        {ici === "ajout-client" ? (
          <AjoutDunClient
            // **Un retenu neuf remonte le formulaire** : ses cases partent de
            // SA durée, pas de ce qu'un autre geste avait coché.
            key={retenu?.id ?? "aucun"}
            jour={jour}
            retenu={retenu}
            onAnnuler={refermer}
            onPose={surLeJour}
            aPoser={aPoser}
            autresEnAttente={autresEnAttente}
            pleines={moitiesSansPlace((d) => occupationDe(jour, d))}
            poserLesMoities={poserLesMoities}
            travauxDOffice={ouvert?.quoi === "ajout-client" && ouvert.cle === cle ? ouvert.travaux : []}
          />
        ) : (
          <AjoutDeTemps jour={jour} onAnnuler={refermer} onPose={surLeJour} />
        )}
      </div>
    </div>
  );
}

/**
 * « AJOUTER », en or, sous les chantiers du jour.
 *
 * **À gauche, à 16 px, avec son « + » dessiné** (sa planche du 25 octobre
 * 2026, `appli/soignee/planning.html`). Ouvert, il laisse sa place aux deux
 * onglets : on referme par « Annuler », en bas, à côté de « Poser ».
 */
function GesteAjouter({ onClick }: { onClick: () => void }) {
  return (
    <div className="flex justify-start">
      <button
        type="button"
        data-atlas="ajouter"
        onClick={onClick}
        className="inline-flex min-h-[52px] cursor-pointer items-center gap-2 border-0 bg-transparent px-0.5 text-[16px] font-semibold"
        style={{ color: colors.or, WebkitTapHighlightColor: "transparent" }}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="h-5 w-5 flex-none"
          fill="none"
          stroke="currentColor"
          strokeWidth={2.2}
          strokeLinecap="round"
        >
          <path d="M12 5v14M5 12h14" />
        </svg>
        Ajouter
      </button>
    </div>
  );
}

/**
 * Un onglet : le trait d'or sous celui qui est pris, comme la barre du bas.
 * Les repères des suites (`voie-client`, `voie-temps`) ne bougent pas.
 */
function Onglet({
  id,
  panneau,
  actif,
  children,
  onClick,
  ...reste
}: {
  id: string;
  panneau: string;
  actif: boolean;
  children: React.ReactNode;
  onClick: () => void;
} & Record<string, unknown>) {
  return (
    <button
      type="button"
      role="tab"
      id={id}
      aria-controls={panneau}
      aria-selected={actif}
      onClick={onClick}
      {...reste}
      className="relative min-h-[46px] cursor-pointer border-0 bg-transparent text-[15.5px] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2"
      style={{
        color: actif ? colors.ink : colors.inkSoft,
        fontWeight: actif ? 600 : 400,
        outlineColor: colors.or,
        WebkitTapHighlightColor: "transparent",
      }}
    >
      {children}
      {actif && (
        <span
          aria-hidden="true"
          className="absolute inset-x-[24%] bottom-0 h-[2px] rounded-full"
          style={{ backgroundColor: colors.or }}
        />
      )}
    </button>
  );
}

/**
 * LES FEUILLES D'UN DEVIS ENVOYÉ OU EXPIRÉ, avec leurs travaux à faire (sa
 * règle du 26 décembre 2026 : « dans tous les cas »). Elles gardent ce qu'elles
 * faisaient ; seule la saisie des travaux vit ici, au-dessus des deux, pour
 * suivre le chantier de « Relancer » à « Comment il signe ».
 */
function FeuilleDUnDevis({
  ouvert,
  cle,
  jour,
  setOuvert,
  poser,
  attenteClient,
  poserALaPlace,
  devisExpires,
  relancerLeDevisExpire,
  relireLeDevisExpire,
}: {
  ouvert: Extract<NonNullable<GestesCarte["ouvert"]>, { quoi: "ajout-signature" | "ajout-relance" }>;
  cle: string;
  jour: JourIso;
} & Pick<
  GestesCarte,
  | "setOuvert"
  | "poser"
  | "attenteClient"
  | "poserALaPlace"
  | "devisExpires"
  | "relancerLeDevisExpire"
  | "relireLeDevisExpire"
>) {
  const travaux = useTravauxDeLaFeuille(ouvert.chantierId, ouvert.travaux);
  if (ouvert.quoi === "ajout-signature") {
    return (
      <CommentIlSigne
        jour={jour}
        chantier={attenteClient.find((c) => c.id === ouvert.chantierId) ?? null}
        onAnnuler={() => setOuvert({ quoi: "ajout-client", cle, travaux: [] })}
        poserALaPlace={poserALaPlace}
        travaux={travaux}
      />
    );
  }
  /* **La même question que « Poser à sa place »**, et le même composant :
     seul change ce qui l'écrit, un lien NEUF d'abord. */
  return ouvert.etape === "signe" ? (
    <CommentIlSigne
      jour={jour}
      chantier={devisExpires.find((c) => c.id === ouvert.chantierId) ?? null}
      onAnnuler={() => setOuvert({ ...ouvert, etape: "choix" })}
      poserALaPlace={relancerLeDevisExpire}
      travaux={travaux}
    />
  ) : (
    <RelanceDuDevisExpire
      jour={jour}
      chantier={devisExpires.find((c) => c.id === ouvert.chantierId) ?? null}
      onRenvoyer={() => setOuvert({ ...ouvert, etape: "signe" })}
      onPoser={(c, aEnvoyer) => poser(c, jour, cle, aEnvoyer)}
      relire={relireLeDevisExpire}
      onAnnuler={() => setOuvert({ quoi: "ajout-client", cle, travaux: [] })}
      travaux={travaux}
    />
  );
}
