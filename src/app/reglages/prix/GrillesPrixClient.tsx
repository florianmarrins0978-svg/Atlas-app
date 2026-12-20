"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import Paquet from "@/components/atlas/reglages/Paquet";
import PastilleIcone from "@/components/atlas/reglages/PastilleIcone";
import Picto from "@/components/atlas/reglages/Picto";
import CocheRonde from "@/components/atlas/reglages/CocheRonde";
import { champ, Filet, libelleChamp, LigneAjout, PiedDuFormulaire, styleChamp } from "@/components/atlas/reglages/LignesSoignees";
import TiroirDesRetires from "@/components/atlas/TiroirDesRetires";
import { useRetraits } from "@/components/atlas/useRetraits";
import { colors, font } from "@/lib/design-tokens";
import { enEuros } from "@/lib/euros";
import { lireUnMontantTape } from "@/lib/import-tarifs";
import {
  casesDUneForme,
  casesParTranche,
  cellulesDeNature,
  essenceDeCase,
  uniteDeAxe,
  uniteDeCaseUnique,
  type Axes,
  type FormeGrille,
  type Grilles,
  type Nature,
  type NomAxe,
} from "@/lib/grille-prix";
import {
  ajouterNatureAction,
  ajouterTechniqueAction,
  ajouterTrancheAction,
  poserPrixGrilleAction,
  retirerNatureAction,
  retirerTrancheAction,
} from "./actions";
import { enCapitale } from "@/lib/capitale";

type Case = { nature: string; cle: string; prix: string; origine: "saisi" | "devis" };
type Ouvert = { quoi: "case" | "ajout"; id: string } | null;

/**
 * « Mes prix » — ses grilles, dans la grammaire de « Mes tarifs » depuis la
 * planche du 30 novembre 2026 (`appli/soignee/mes-prix-et-catalogue.html`) :
 * un paquet au titre doré par travail, une case lue comme un tarif (le prix à
 * droite, d'où il vient dessous), ouverte sur place, et les ajouts en or.
 *
 * **Les titres, les tranches et les formes viennent de `lireGrilles`** : deux
 * listes finissent toujours par diverger (`CLAUDE.md` §3). Les règles aussi
 * (`src/lib/grille-prix.ts`) : ce qu'une tranche neuve ajoutera, combien de
 * cases porte chaque forme.
 *
 * **Retirer passe par le tiroir des retirés** (`useRetraits`), comme sur
 * « Mes tarifs » : rien n'est écrit tant qu'« Annuler » est offert. Les croix
 * grises de l'ancien écran retiraient tout de suite, puis « rendaient » ; le
 * bandeau qui le disait portait un tiret au milieu de sa phrase.
 *
 * **Les cases remplies disent d'où elles viennent.** Le patron doit distinguer
 * ce qu'il a décidé à l'avance de ce qu'il a réellement pratiqué : les deux ne
 * se valent pas quand il s'agit de faire confiance à un chiffre.
 */
export default function GrillesPrixClient({ initiales, grilles }: { initiales: Case[]; grilles: Grilles }) {
  const [cases, setCases] = useState<Map<string, Case>>(
    new Map(initiales.map((c) => [`${c.nature}|${c.cle}`, c]))
  );
  const [ouvert, setOuvert] = useState<Ouvert>(null);
  const [rangees, setRangees] = useState<Set<string>>(new Set());
  const [erreur, setErreur] = useState<string | null>(null);
  /** Ce que dit le tiroir, et sous quel paquet il se pose. */
  const [situations, setSituations] = useState<Record<string, { phrase: string; ancre: string }>>({});
  /**
   * Ce que le serveur a déjà retiré. La page redemandée par `useRetraits`
   * arrive un instant APRÈS l'écriture : sans cette mémoire, la ligne
   * reviendrait le temps de ce trajet.
   */
  const [partis, setPartis] = useState<Set<string>>(new Set());

  const retraits = useRetraits({
    valider: async (id) => {
      const [quoi, axe, cle] = id.split(":");
      if (quoi === "travail") await retirerNatureAction(axe);
      else await retirerTrancheAction(axe as NomAxe, cle);
      setPartis((s) => new Set(s).add(id));
    },
  });

  const cache = (id: string) => retraits.estRetire(id) || partis.has(id);
  const axes: Axes = {
    diametres: grilles.axes.diametres.filter((t) => !cache(`tranche:diametre:${t.cle}`)),
    hauteurs: grilles.axes.hauteurs.filter((t) => !cache(`tranche:hauteur:${t.cle}`)),
    techniques: grilles.axes.techniques.filter((t) => !cache(`tranche:technique:${t.cle}`)),
  };
  const grillesVues: Grilles = { axes, natures: grilles.natures.filter((n) => !partis.has(`travail:${n.cle}`)) };

  /**
   * Pose ce qui est tapé, et rend la phrase du refus quand il ne s'écrit pas :
   * la case la montre sous son champ, et reprend son prix.
   */
  function poser(nature: string, cle: string, saisi: string): string | null {
    const identifiant = `${nature}|${cle}`;
    const avant = cases.get(identifiant) ?? null;
    // **La lecture même du serveur** (`lireUnMontantTape`, vague 2 des
    // doublons, 17 décembre 2026) : « 1 200 », « 250 € », « 250,50 ». L'écran
    // en avait une copie, en virgule flottante : il affichait 1,00 € une case
    // que le serveur écrivait 1,01 €, et allumait « 1e3 » à 1 000 €.
    //
    // **Un prix refusé n'efface plus la case** (sa demande du 17 décembre
    // 2026 : *« Huit autres écrans acceptent encore un prix négatif »*) :
    // « -50 » la vidait sans un mot, à l'écran comme en base.
    const lu = lireUnMontantTape(saisi, "un prix");
    if (!lu.ok) return lu.raison;
    const montant = lu.montant;

    // Rien n'a changé : ne pas écrire, pour ne pas transformer une case posée à
    // la main en observation, ni réveiller une révision pour rien.
    if ((avant?.prix ?? "") === (montant ?? "")) return null;

    const remettre = (prix: string | null) =>
      setCases((m) => {
        const suivant = new Map(m);
        if (prix === null) suivant.delete(identifiant);
        else suivant.set(identifiant, { nature, cle, prix, origine: avant?.prix === prix ? avant.origine : "saisi" });
        return suivant;
      });
    remettre(montant);
    setErreur(null);

    void (async () => {
      try {
        const r = await poserPrixGrilleAction(nature, cle, montant ?? "");
        if (r.ok) return;
        // Le serveur a refusé : la case montre ce qu'il garde, et dit pourquoi.
        remettre(r.prix);
        setErreur(r.raison);
      } catch {
        // On remet ce qui était là : un prix affiché mais pas enregistré est pire
        // qu'un prix absent. Il se retrouverait sur un devis à la prochaine
        // dictée, et pas dans la grille.
        remettre(avant?.prix ?? null);
        setErreur("Ce prix n'a pas pu être enregistré. Réessayez.");
      }
    })();
    return null;
  }

  /** Combien de prix posés partent avec ce qu'on retire : ils reviennent s'il annule. */
  const prixQuiPartent = (test: (c: Case) => boolean) => [...cases.values()].filter(test).length;

  function retirer(id: string, nom: string, ancre: string, prix: number, feminin: boolean) {
    const accord = feminin ? "retirée" : "retiré";
    const phrase = prix > 0 ? `« ${nom} » ${accord} avec ${prix} prix.` : `« ${nom} » ${accord}, sans prix.`;
    setSituations((s) => ({ ...s, [id]: { phrase, ancre } }));
    setOuvert(null);
    retraits.retirer(id, `« ${nom} »`);
  }

  const refusDuRetrait = Object.values(retraits.refuses)[0] ?? null;
  const dernier = retraits.dernier ? situations[retraits.dernier.id] : null;
  const tiroir = (ancre: string) =>
    dernier?.ancre === ancre ? (
      <div className={ancre.includes("|") ? "pb-2" : "mx-[22px]"}>
        <TiroirDesRetires
          dernier={retraits.dernier}
          nombre={retraits.nombre}
          onAnnuler={retraits.annuler}
          situation={dernier.phrase}
          compteARebours={retraits.compteARebours}
          className="mt-3 mx-0!"
        />
      </div>
    ) : null;

  return (
    <>
      {/* Un retrait que le serveur a refusé fait revenir sa ligne : la raison
          se dit, sans quoi il recommencerait à l'identique. */}
      {(erreur || refusDuRetrait) && (
        <p role="alert" className="mx-[22px] mt-4 text-[14px] font-semibold leading-[1.45]" style={{ color: colors.alert }}>
          {erreur ?? refusDuRetrait}
        </p>
      )}

      {/* Les mesures se règlent aussi à part, une fois pour toutes : la même
          tranche de diamètre sert à abattre, à fendre et à dessoucher. */}
      <Paquet>
        <Link href="/reglages/prix/mesures" className="relative flex min-h-[72px] w-full items-center gap-[14px] py-3">
          <PastilleIcone>
            <Picto nom="liste" taille={22} />
          </PastilleIcone>
          <span className="min-w-0 flex-1">
            <span className="block text-[18px] leading-[1.25]" style={{ fontFamily: font.display, color: colors.ink }}>
              Mes mesures
            </span>
            <span className="mt-[3px] block text-[14.5px] leading-[1.4]" style={{ color: colors.inkSoft }}>
              Les diamètres et les hauteurs, pour toutes les grilles.
            </span>
          </span>
          <Chevron />
        </Link>
      </Paquet>

      {grillesVues.natures.map((nature) => {
        const idTravail = `travail:${nature.cle}`;
        // Un travail dans le tiroir laisse sa place au tiroir : c'est là qu'on l'annule.
        if (retraits.estRetire(idTravail)) return <div key={nature.cle}>{tiroir(nature.cle)}</div>;
        return (
          <div key={nature.cle}>
            <PaquetTravail
              titre={nature.titre}
              onRetirer={() =>
                retirer(idTravail, nature.titre, nature.cle, prixQuiPartent((c) => c.nature === nature.cle), false)
              }
            >
              <Grille
                nature={nature}
                grilles={grillesVues}
                cases={cases}
                ouvert={ouvert}
                setOuvert={setOuvert}
                rangees={rangees}
                basculer={(id) =>
                  setRangees((s) => {
                    const suite = new Set(s);
                    if (suite.has(id)) suite.delete(id);
                    else suite.add(id);
                    return suite;
                  })
                }
                onPoser={poser}
                tiroirA={tiroir}
                onRetirerTranche={(axe, cle, nom, ancre) =>
                  retirer(
                    `tranche:${axe}:${cle}`,
                    nom,
                    ancre ?? nature.cle,
                    prixQuiPartent((c) => c.cle.split("|").includes(cle)),
                    true
                  )
                }
              />
            </PaquetTravail>
            {/* **La limite du geste, dite plutôt que découverte sur un devis.**
                Le chiffrage sait retrouver un abattage dans une dictée ; il ne
                sait pas retrouver « le broyage des branches ». */}
            {!nature.integree && (
              <p className="mx-[22px] mt-2 text-[13.5px] leading-[1.4]" style={{ color: colors.inkSoft }}>
                Cause range ces prix, mais ne reconnaît pas encore ce travail dans une dictée.
              </p>
            )}
            {tiroir(nature.cle)}
          </div>
        );
      })}

      <Paquet>
        <AjouterTravail
          axes={axes}
          ouvert={ouvert?.quoi === "ajout" && ouvert.id === "travail"}
          onOuvrir={() => setOuvert({ quoi: "ajout", id: "travail" })}
          onFermer={() => setOuvert(null)}
        />
      </Paquet>
    </>
  );
}

function Chevron() {
  return (
    <span
      aria-hidden="true"
      className="h-2 w-2 rotate-45"
      style={{ flex: "none", borderRight: `1.5px solid ${colors.or}`, borderTop: `1.5px solid ${colors.or}` }}
    />
  );
}

/**
 * Le titre doré d'un paquet, et « Retirer » au bout : un travail se retire en
 * entier. Ses prix ne s'effacent pas, ils restent en base et reviennent avec lui.
 */
function PaquetTravail({ titre, onRetirer, children }: { titre: string; onRetirer: () => void; children: React.ReactNode }) {
  return (
    <section className="mx-[22px] mt-7">
      <div className="mb-1 flex items-center justify-between gap-3">
        {/* La police et la graisse sont posées à la main : `globals.css` met la
            serif des titres sur tous les `h2`, et un titre de paquet est un libellé. */}
        <h2
          className="text-[13px] font-semibold uppercase"
          style={{ color: colors.or, letterSpacing: "0.12em", fontFamily: font.body, fontWeight: 600 }}
        >
          {titre}
        </h2>
        <button
          type="button"
          onClick={onRetirer}
          aria-label={`Retirer le travail ${titre}`}
          className="-mr-2 min-h-[40px] px-2 text-[14px] font-semibold"
          style={{ color: colors.inkSoft }}
        >
          Retirer
        </button>
      </div>
      <div className="overflow-clip rounded-[6px] px-[18px]" style={{ backgroundColor: colors.card }}>
        {children}
      </div>
    </section>
  );
}

type PropsGrille = {
  nature: Nature;
  grilles: Grilles;
  cases: Map<string, Case>;
  ouvert: Ouvert;
  setOuvert: (o: Ouvert) => void;
  rangees: Set<string>;
  basculer: (id: string) => void;
  onPoser: (nature: string, cle: string, saisi: string) => string | null;
  onRetirerTranche: (axe: NomAxe, cle: string, nom: string, ancre?: string) => void;
  tiroirA: (ancre: string) => React.ReactNode;
};

/**
 * Le contenu d'un paquet, selon la forme de la grille.
 *
 * L'abattage se déplie par FAÇON, le fendage par HAUTEUR, et les deux se
 * referment sur les mêmes diamètres : huit colonnes sur un téléphone seraient
 * illisibles, et l'on sait d'abord la taille de l'arbre.
 */
function Grille(p: PropsGrille) {
  const { nature, grilles, cases, ouvert, setOuvert } = p;
  const { axes } = grilles;
  const cellules = cellulesDeNature(nature, axes);

  const ligneCase = (
    cle: string,
    libelle: string,
    contexte: string,
    retrait?: { axe: NomAxe; cle: string; nom: string; ancre?: string },
    unite?: string
  ) => {
    const id = `${nature.cle}|${cle}`;
    return (
      <LigneCase
        key={id}
        libelle={libelle}
        contexte={contexte}
        posee={cases.get(id)}
        unite={unite}
        ouverte={ouvert?.quoi === "case" && ouvert.id === id}
        onOuvrir={() => setOuvert({ quoi: "case", id })}
        onFermer={() => setOuvert(null)}
        onPoser={(saisi) => p.onPoser(nature.cle, cle, saisi)}
        onRetirer={retrait ? () => p.onRetirerTranche(retrait.axe, retrait.cle, retrait.nom, retrait.ancre) : undefined}
      />
    );
  };

  const ajoutTranche = (axe: "diametre" | "hauteur", ancre: string, petit = false) => (
    <AjoutTranche
      axe={axe}
      grilles={grilles}
      petit={petit}
      ouvert={ouvert?.quoi === "ajout" && ouvert.id === ancre}
      onOuvrir={() => setOuvert({ quoi: "ajout", id: ancre })}
      onFermer={() => setOuvert(null)}
    />
  );

  if (nature.forme === "une-case") {
    const unite = uniteDeCaseUnique(nature) ?? undefined;
    // **Les catégories de la haie, sous le prix général** (sa demande du
    // 15 décembre 2026 : *« Photinia, 15 € du mètre linéaire »*). Elles naissent
    // des devis et n'existent que par leur prix : la lire dans les cases posées
    // suffit, et effacer son prix la fait partir. Le prix général garde sa
    // place, en tête : c'est lui qu'il connaît.
    const essences = [...cases.values()]
      .filter((c) => c.nature === nature.cle)
      .map((c) => ({ cle: c.cle, essence: essenceDeCase(c.cle) }))
      .filter((c): c is { cle: string; essence: string } => c.essence !== null)
      .sort((x, y) => x.essence.localeCompare(y.essence, "fr"));
    return (
      <ul>
        {ligneCase(cellules[0].cle, cellules[0].libelle, nature.titre, undefined, unite)}
        {essences.map((e) => ligneCase(e.cle, e.essence, nature.titre, undefined, unite))}
      </ul>
    );
  }

  if (nature.forme === "un-axe") {
    return (
      <ul>
        {axes.diametres.map((d) => ligneCase(d.cle, d.libelle, nature.titre, { axe: "diametre", cle: d.cle, nom: d.libelle }))}
        {ajoutTranche("diametre", `${nature.cle}|diametre`)}
      </ul>
    );
  }

  const parTechnique = nature.forme === "technique-diametre";
  const lignes = parTechnique
    ? axes.techniques.map((t) => ({ cle: t.cle, titre: enCapitale(t.libelle), axe: "technique" as const }))
    : axes.hauteurs.map((h) => ({ cle: h.cle, titre: `Fût ${h.libelle}`, axe: "hauteur" as const }));

  return (
    <ul>
      {lignes.map((r) => {
        const idRangee = `${nature.cle}|${r.cle}`;
        const deplie = p.rangees.has(idRangee);
        const posees = axes.diametres.filter((d) => cases.has(`${nature.cle}|${r.cle}|${d.cle}`)).length;
        return (
          <li key={idRangee} className="relative">
            <Filet />
            <button
              type="button"
              onClick={() => p.basculer(idRangee)}
              aria-expanded={deplie}
              className="flex min-h-[66px] w-full items-center gap-[14px] py-3 text-left"
            >
              <span className="min-w-0 flex-1 text-[18px] leading-[1.25]" style={{ fontFamily: font.display, color: colors.ink }}>
                {r.titre}
              </span>
              <span
                className="flex-none text-[14px]"
                style={{
                  color: posees > 0 ? colors.ink : colors.inkSoft,
                  fontWeight: posees > 0 ? 600 : 400,
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {posees > 0 ? `${posees} prix sur ${axes.diametres.length}` : "Aucun prix"}
              </span>
              <span
                aria-hidden
                className="flex-none transition-transform duration-200"
                style={{ color: colors.or, transform: deplie ? "rotate(180deg)" : undefined }}
              >
                <Picto nom="bas" taille={18} epaisseur={1.8} />
              </span>
            </button>

            {deplie && (
              <div className="pb-2 pl-[14px]">
                <ul>
                  {axes.diametres.map((d) =>
                    ligneCase(`${r.cle}|${d.cle}`, d.libelle, `${nature.titre}, ${r.titre}`, {
                      axe: "diametre",
                      cle: d.cle,
                      nom: d.libelle,
                      ancre: idRangee,
                    })
                  )}
                  {ajoutTranche("diametre", `${idRangee}|diametre`, true)}
                </ul>
                {p.tiroirA(idRangee)}
                <div className="relative mt-1 flex items-center justify-between">
                  <Filet />
                  <button
                    type="button"
                    onClick={() => p.onRetirerTranche(r.axe, r.cle, r.titre)}
                    className="min-h-[52px] text-[16px] font-semibold"
                    style={{ color: colors.alert }}
                  >
                    {parTechnique ? "Retirer cette façon" : "Retirer cette hauteur"}
                  </button>
                  <button
                    type="button"
                    onClick={() => p.basculer(idRangee)}
                    className="min-h-[52px] text-[16px] font-semibold"
                    style={{ color: colors.rust }}
                  >
                    Fermer
                  </button>
                </div>
              </div>
            )}
          </li>
        );
      })}

      {parTechnique ? (
        <AjoutTechnique
          ouvert={ouvert?.quoi === "ajout" && ouvert.id === `${nature.cle}|technique`}
          onOuvrir={() => setOuvert({ quoi: "ajout", id: `${nature.cle}|technique` })}
          onFermer={() => setOuvert(null)}
        />
      ) : (
        ajoutTranche("hauteur", `${nature.cle}|hauteur`)
      )}
    </ul>
  );
}

/** Une case : son intitulé à gauche, son prix à droite, d'où il vient dessous. Ouverte, son champ. */
function LigneCase({
  libelle,
  contexte,
  posee,
  unite,
  ouverte,
  onOuvrir,
  onFermer,
  onPoser,
  onRetirer,
}: {
  libelle: string;
  /**
   * De quelle grille et de quelle rangée vient la case. « 40 à 50 cm » désigne
   * plusieurs cases à l'écran (un tronc à fendre, une souche à arracher) : le
   * nom ACCESSIBLE du champ porte le contexte entier, sans quoi une personne
   * qui n'utilise pas ses yeux entend cinq fois « 40 à 50 cm ».
   */
  contexte: string;
  posee: Case | undefined;
  unite?: string;
  ouverte: boolean;
  onOuvrir: () => void;
  onFermer: () => void;
  onPoser: (saisi: string) => string | null;
  /** Présent, la case ouverte porte « Retirer la tranche » : SA TRANCHE, pas la case seule. */
  onRetirer?: () => void;
}) {
  const sous = posee ? (posee.origine === "devis" ? "d'un devis" : unite ? `par ${unite}` : null) : null;

  return (
    <li className="relative">
      <Filet />
      {ouverte ? (
        <FormulaireCase libelle={libelle} contexte={contexte} posee={posee} unite={unite} onFermer={onFermer} onPoser={onPoser} onRetirer={onRetirer} />
      ) : (
        <button type="button" onClick={onOuvrir} className="flex min-h-[60px] w-full items-center gap-[14px] py-2.5 text-left">
          <span className="min-w-0 flex-1 text-[16px] leading-[1.3]" style={{ color: colors.ink }}>
            {libelle}
          </span>
          <span className="flex-none text-right">
            {posee ? (
              <>
                <span
                  className="block whitespace-nowrap text-[17px] font-bold leading-[1.2]"
                  style={{ color: colors.ink, fontVariantNumeric: "tabular-nums lining-nums" }}
                >
                  {enEuros(posee.prix)}
                </span>
                {sous && (
                  <span className="mt-[3px] block whitespace-nowrap text-[14px]" style={{ color: colors.inkSoft }}>
                    {sous}
                  </span>
                )}
              </>
            ) : (
              <span className="block whitespace-nowrap text-[15px]" style={{ color: colors.inkSoft }}>
                Sans prix
              </span>
            )}
          </span>
        </button>
      )}
    </li>
  );
}

/** La case ouverte : son champ, monté à l'ouverture, donc parti de la valeur posée. */
function FormulaireCase({
  libelle,
  contexte,
  posee,
  unite,
  onFermer,
  onPoser,
  onRetirer,
}: {
  libelle: string;
  contexte: string;
  posee: Case | undefined;
  unite?: string;
  onFermer: () => void;
  onPoser: (saisi: string) => string | null;
  onRetirer?: () => void;
}) {
  const telleQuePosee = posee ? String(Number(posee.prix)).replace(".", ",") : "";
  const [saisie, setSaisie] = useState(telleQuePosee);
  const [refus, setRefus] = useState<string | null>(null);
  /**
   * Pose ce que le champ porte ; refusé, le champ reprend le prix de la case et
   * la phrase le dit. La valeur vient de l'appelant : à la sortie du champ,
   * l'état du dernier rendu peut avoir une frappe de retard (`test-valeur-du-champ`).
   */
  function valider(valeur: string): boolean {
    const raison = onPoser(valeur);
    setRefus(raison);
    if (raison !== null) setSaisie(telleQuePosee);
    return raison === null;
  }
  const cadre = useRef<HTMLDivElement>(null);
  // Sans cela, toucher une case du bas ne montre rien : elle s'ouvre sous le
  // bord de l'écran (même remède que `LigneOuverte` de « Mes tarifs »).
  useEffect(() => {
    cadre.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, []);
  return (
    // La barre de navigation est posée PAR-DESSUS la page : ces pixels sont sa hauteur.
    <div ref={cadre} className="pb-0.5 pt-4" style={{ scrollMarginBottom: 96 }}>
      <span className="mb-3 block text-[17px] leading-[1.25]" style={{ color: colors.ink }}>
        {libelle}
      </span>
      <label className="mb-4 block">
        <span className={libelleChamp} style={{ color: colors.inkSoft }}>
          Prix{unite ? ` par ${unite}` : ""}
        </span>
        <span className="relative block w-[60%]">
          <input
            autoFocus
            inputMode="decimal"
            value={saisie}
            aria-label={`${contexte}, ${libelle}`}
            onChange={(e) => setSaisie(e.target.value)}
            onBlur={(e) => valider(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && valider(e.currentTarget.value)) onFermer();
            }}
            className={`${champ} pr-[34px] text-right tabular-nums`}
            style={styleChamp}
          />
          <span
            aria-hidden
            className="pointer-events-none absolute right-[14px] top-1/2 -translate-y-1/2 text-[16px]"
            style={{ color: colors.inkSoft }}
          >
            €
          </span>
        </span>
      </label>
      {refus && (
        <p role="alert" className="-mt-2 mb-3 text-[13px]" style={{ color: colors.alert }}>
          {refus}
        </p>
      )}
      <div className="relative mt-1 flex items-center justify-between">
        <Filet />
        {onRetirer ? (
          <button
            type="button"
            // Le champ perd le focus au toucher : sans cela, son enregistrement
            // partirait avant le retrait, et rouvrirait l'écran sous le doigt.
            onMouseDown={(e) => e.preventDefault()}
            onClick={onRetirer}
            aria-label={`Retirer la tranche ${libelle}`}
            className="min-h-[52px] text-[16px] font-semibold"
            style={{ color: colors.alert }}
          >
            Retirer la tranche
          </button>
        ) : (
          <span />
        )}
        {/* Fermer enregistre ce qui est tapé, puis replie ; un prix refusé reste ouvert, avec sa phrase. */}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            if (valider(saisie)) onFermer();
          }}
          className="min-h-[52px] text-[16px] font-semibold"
          style={{ color: colors.rust }}
        >
          Fermer
        </button>
      </div>
    </div>
  );
}

/**
 * Une tranche neuve : ses deux bornes, et ce qu'elle ajoutera, dit AVANT de
 * valider. Une tranche de diamètre sert à trois grilles : l'ajouter en pose dix
 * d'un coup, et un écran qui le tait en fait dix questions surprises au
 * chantier suivant. Le refus, lui, vient du serveur, qui seul tranche.
 */
function AjoutTranche({
  axe,
  grilles,
  ouvert,
  onOuvrir,
  onFermer,
  petit = false,
}: {
  axe: "diametre" | "hauteur";
  grilles: Grilles;
  ouvert: boolean;
  onOuvrir: () => void;
  onFermer: () => void;
  petit?: boolean;
}) {
  const [de, setDe] = useState("");
  const [a, setA] = useState("");
  const [refus, setRefus] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  const unite = uniteDeAxe(axe);
  // Calculé par la règle pure, jamais écrit à la main : un nombre faux ici
  // serait pire que pas de nombre du tout.
  const consequence = casesParTranche(axe, grilles);
  const mot = axe === "hauteur" ? "une hauteur" : "un diamètre";

  if (!ouvert) {
    return (
      <LigneAjout
        petit={petit}
        libelle={`Ajouter ${mot}`}
        onClick={() => {
          setDe("");
          setA("");
          setRefus(null);
          onOuvrir();
        }}
      />
    );
  }

  async function valider() {
    if (enCours) return;
    setEnCours(true);
    setRefus(null);
    try {
      const borneBasse = Number(de.replace(",", "."));
      const borneHaute = a.trim() === "" ? null : Number(a.replace(",", "."));
      const r = await ajouterTrancheAction(axe, borneBasse, borneHaute);
      if (!r.ok) {
        setRefus(r.raison);
        return;
      }
      onFermer();
    } finally {
      setEnCours(false);
    }
  }

  return (
    <li className="relative list-none pt-4">
      <Filet />
      <div className="flex gap-3">
        <label className="block flex-1">
          <span className={libelleChamp} style={{ color: colors.inkSoft }}>
            De
          </span>
          <span className="relative block">
            <input
              autoFocus
              inputMode="decimal"
              value={de}
              onChange={(e) => setDe(e.target.value)}
              aria-label={`Borne basse, en ${unite}`}
              className={`${champ} pr-[40px] text-right tabular-nums`}
              style={styleChamp}
            />
            <span aria-hidden className="pointer-events-none absolute right-[14px] top-1/2 -translate-y-1/2 text-[16px]" style={{ color: colors.inkSoft }}>
              {unite}
            </span>
          </span>
        </label>
        <label className="block flex-1">
          <span className={libelleChamp} style={{ color: colors.inkSoft }}>
            À
          </span>
          <span className="relative block">
            <input
              inputMode="decimal"
              value={a}
              placeholder="et plus"
              onChange={(e) => setA(e.target.value)}
              aria-label={`Borne haute, en ${unite}, vide pour « et plus »`}
              className={`${champ} pr-[40px] text-right tabular-nums`}
              style={styleChamp}
            />
            <span aria-hidden className="pointer-events-none absolute right-[14px] top-1/2 -translate-y-1/2 text-[16px]" style={{ color: colors.inkSoft }}>
              {unite}
            </span>
          </span>
        </label>
      </div>
      <p
        role={refus ? "alert" : undefined}
        className="mt-3 text-[14px] leading-[1.45]"
        style={{ color: refus ? colors.alert : colors.inkSoft, fontWeight: refus ? 600 : 400 }}
      >
        {refus ??
          (consequence.total > 0
            ? `Elle ajoutera ${consequence.total} case${consequence.total > 1 ? "s" : ""} : ${consequence.parNature
                .map((x) => x.nature.titre.toLowerCase())
                .join(", ")}.`
            : "Elle n'ajoutera aucune case : aucune grille ne s'en sert.")}
      </p>
      <PiedDuFormulaire onAjouter={() => void valider()} onFermer={onFermer} enCours={enCours} />
    </li>
  );
}

/** Une façon d'abattre neuve : un nom, et rien d'autre à décider. */
function AjoutTechnique({ ouvert, onOuvrir, onFermer }: { ouvert: boolean; onOuvrir: () => void; onFermer: () => void }) {
  const [nom, setNom] = useState("");
  const [refus, setRefus] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);

  if (!ouvert)
    return (
      <LigneAjout
        libelle="Ajouter une façon d'abattre"
        onClick={() => {
          setNom("");
          setRefus(null);
          onOuvrir();
        }}
      />
    );

  async function valider() {
    if (enCours) return;
    setEnCours(true);
    setRefus(null);
    try {
      const r = await ajouterTechniqueAction(nom);
      if (!r.ok) {
        setRefus(r.raison);
        return;
      }
      onFermer();
    } finally {
      setEnCours(false);
    }
  }

  return (
    <li className="relative list-none pt-4">
      <Filet />
      <label className="block">
        <span className={libelleChamp} style={{ color: colors.inkSoft }}>
          Nom
        </span>
        <input
          autoFocus
          value={nom}
          placeholder="Abattage par câble"
          onChange={(e) => setNom(e.target.value)}
          aria-label="Nom de la façon d'abattre"
          className={champ}
          style={styleChamp}
        />
      </label>
      {refus && (
        <p role="alert" className="mt-2 text-[14px] font-semibold leading-[1.45]" style={{ color: colors.alert }}>
          {refus}
        </p>
      )}
      <PiedDuFormulaire onFermer={onFermer} onAjouter={() => void valider()} enCours={enCours} />
    </li>
  );
}

/** Un travail neuf : son nom, et comment son prix se décide. */
function AjouterTravail({
  axes,
  ouvert,
  onOuvrir,
  onFermer,
}: {
  axes: Axes;
  ouvert: boolean;
  onOuvrir: () => void;
  onFermer: () => void;
}) {
  const [nom, setNom] = useState("");
  const [forme, setForme] = useState<FormeGrille>("une-case");
  const [refus, setRefus] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  const FORMES: { valeur: FormeGrille; titre: string; quoi: string }[] = [
    { valeur: "une-case", titre: "Un seul prix", quoi: "Multiplié par une quantité, comme la haie au mètre." },
    { valeur: "un-axe", titre: "Par diamètre", quoi: "Une case par tranche, comme le dessouchage." },
    { valeur: "technique-diametre", titre: "Par façon de faire et par diamètre", quoi: "Croisé, comme l'abattage." },
  ];

  if (!ouvert)
    return (
      <ul>
        <LigneAjout
          libelle="Ajouter un travail"
          onClick={() => {
            setNom("");
            setForme("une-case");
            setRefus(null);
            onOuvrir();
          }}
        />
      </ul>
    );

  async function valider() {
    if (enCours) return;
    setEnCours(true);
    setRefus(null);
    try {
      const r = await ajouterNatureAction(nom, forme);
      if (!r.ok) {
        setRefus(r.raison);
        return;
      }
      onFermer();
    } finally {
      setEnCours(false);
    }
  }

  return (
    <div className="pt-4">
      <label className="mb-4 block">
        <span className={libelleChamp} style={{ color: colors.inkSoft }}>
          Nom du travail
        </span>
        <input
          autoFocus
          value={nom}
          placeholder="Broyer les branches"
          onChange={(e) => setNom(e.target.value)}
          aria-label="Nom du travail"
          className={champ}
          style={styleChamp}
        />
      </label>
      <span className={libelleChamp} style={{ color: colors.inkSoft }}>
        Son prix se décide
      </span>
      {/* Ces trois-là se CHOISISSENT, comme les unités d'un tarif : des lignes
          séparées d'un filet, la coche ronde des Réglages au bout. */}
      <div role="radiogroup" aria-label="Comment son prix se décide">
        {FORMES.map((f, i) => {
          const n = casesDUneForme(f.valeur, axes);
          return (
            <button
              key={f.valeur}
              type="button"
              role="radio"
              aria-checked={forme === f.valeur}
              onClick={() => setForme(f.valeur)}
              className="relative flex min-h-[64px] w-full items-center gap-[14px] py-3 text-left"
            >
              {i > 0 && <Filet />}
              <span className="min-w-0 flex-1">
                <span className="block text-[16px] font-semibold" style={{ color: colors.ink }}>
                  {f.titre}
                </span>
                <span className="mt-[2px] block text-[14px] leading-[1.4]" style={{ color: colors.inkSoft }}>
                  {f.quoi} {n} case{n > 1 ? "s" : ""}.
                </span>
              </span>
              <CocheRonde pris={forme === f.valeur} />
            </button>
          );
        })}
      </div>
      {refus && (
        <p role="alert" className="mt-2 text-[14px] font-semibold leading-[1.45]" style={{ color: colors.alert }}>
          {refus}
        </p>
      )}
      <div className="relative">
        <Filet />
        <PiedDuFormulaire libelle="Ajouter ce travail" onFermer={onFermer} onAjouter={() => void valider()} enCours={enCours} />
      </div>
    </div>
  );
}
