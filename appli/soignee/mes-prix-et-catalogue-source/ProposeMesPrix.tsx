/**
 * « Mes prix », PROPOSÉ : le même écran, dans la grammaire des Réglages soignés
 * (ses planches du 25 et du 26 octobre 2026, codées sur « Mes tarifs »).
 *
 * Rien n'est redessiné à côté de l'appli : l'en-tête, les paquets, la pastille,
 * les pictos, le tiroir des retirés et le crochet `useRetraits` sont les pièces
 * de `src/`. Les règles aussi (`src/lib/grille-prix.ts`) : les cases, la
 * conséquence d'une tranche neuve, le refus d'une tranche qui en recouvre une
 * autre. Seule la mise en page des lignes est neuve, et elle recopie celle des
 * tarifs (`ReglagesClient.tsx`, `LigneRepliee` et `LigneOuverte`).
 */
import { useEffect, useRef, useState } from "react";
import EnTeteEcran from "@/components/atlas/EnTeteEcran";
import Paquet from "@/components/atlas/reglages/Paquet";
import PastilleIcone from "@/components/atlas/reglages/PastilleIcone";
import Picto from "@/components/atlas/reglages/Picto";
import CocheRonde from "@/components/atlas/reglages/CocheRonde";
import TiroirDesRetires from "@/components/atlas/TiroirDesRetires";
import { useRetraits } from "@/components/atlas/useRetraits";
import { colors, font } from "@/lib/design-tokens";
import { enEuros } from "@/lib/euros";
import {
  casesDUneForme,
  casesParTranche,
  cellulesDeNature,
  cleDeNaturePerso,
  libelleDeTranche,
  nouvelleCleTranche,
  rangerTranche,
  uniteDeAxe,
  type Axes,
  type FormeGrille,
  type Grilles,
  type Nature,
  type NomAxe,
} from "@/lib/grille-prix";
import { direLAdresse } from "./dire";
import { champ, Chevron, Filet, libelleChamp, LigneAjout, PiedDuFormulaire, styleChamp } from "./commun";
import type { CasePrix } from "./donnees";

type Ouvert = { quoi: "case" | "rangee" | "ajout"; id: string } | null;

export default function ProposeMesPrix({ grilles, initiales }: { grilles: Grilles; initiales: CasePrix[] }) {
  const [axes, setAxes] = useState<Axes>(grilles.axes);
  const [natures, setNatures] = useState<Nature[]>([...grilles.natures]);
  const [cases, setCases] = useState<Map<string, CasePrix>>(new Map(initiales.map((c) => [`${c.nature}|${c.cle}`, c])));
  const [ouvert, setOuvert] = useState<Ouvert>(null);
  const [rangees, setRangees] = useState<Set<string>>(new Set());
  const [situations, setSituations] = useState<Record<string, { phrase: string; paquet: string }>>({});

  const retraits = useRetraits({
    valider: async (id) => {
      const [quoi, axe, cle] = id.split(":");
      if (quoi === "travail") setNatures((cur) => cur.filter((n) => n.cle !== axe));
      else
        setAxes((cur) => ({
          ...cur,
          [axe === "diametre" ? "diametres" : axe === "hauteur" ? "hauteurs" : "techniques"]: (
            cur[axe === "diametre" ? "diametres" : axe === "hauteur" ? "hauteurs" : "techniques"] as readonly { cle: string }[]
          ).filter((t) => t.cle !== cle),
        }));
    },
  });

  // Ce qui est dans le tiroir disparaît de l'écran tout de suite, partout : une
  // tranche de diamètre sert à trois grilles.
  const axesVus: Axes = {
    diametres: axes.diametres.filter((t) => !retraits.estRetire(`tranche:diametre:${t.cle}`)),
    hauteurs: axes.hauteurs.filter((t) => !retraits.estRetire(`tranche:hauteur:${t.cle}`)),
    techniques: axes.techniques.filter((t) => !retraits.estRetire(`tranche:technique:${t.cle}`)),
  };
  const naturesVues = natures.filter((n) => !retraits.estRetire(`travail:${n.cle}`));
  const grillesVues: Grilles = { axes: axesVus, natures: naturesVues };

  function poser(nature: string, cle: string, saisi: string, origine: CasePrix["origine"] = "saisi") {
    const valeur = saisi.replace(/[\s  ]/g, "").replace("€", "").replace(",", ".");
    const montant = Number(valeur);
    const efface = valeur === "" || !Number.isFinite(montant) || montant <= 0;
    setCases((m) => {
      const suite = new Map(m);
      const id = `${nature}|${cle}`;
      const avant = m.get(id);
      if ((avant?.prix ?? "") === (efface ? "" : montant.toFixed(2))) return m;
      if (efface) suite.delete(id);
      else suite.set(id, { nature, cle, prix: montant.toFixed(2), origine });
      return suite;
    });
  }

  function prixQuiPartent(test: (c: CasePrix) => boolean) {
    return [...cases.values()].filter(test).length;
  }

  function retirer(id: string, nom: string, paquet: string, prix: number, feminin: boolean) {
    // `paquet` est l'ANCRE du tiroir : le paquet, ou la façon dépliée où l'on a retiré.
    const accord = feminin ? "retirée" : "retiré";
    const phrase = prix > 0 ? `« ${nom} » ${accord} avec ${prix} prix.` : `« ${nom} » ${accord}, sans prix.`;
    setSituations((s) => ({ ...s, [id]: { phrase, paquet } }));
    setOuvert(null);
    retraits.retirer(id, `« ${nom} »`);
  }

  const dernier = retraits.dernier ? situations[retraits.dernier.id] : null;
  const tiroir = (paquet: string) =>
    dernier?.paquet === paquet ? (
      <div className={paquet.includes("|") ? "pb-2" : "mx-[22px]"}>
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
    <div style={{ backgroundColor: colors.cream, color: colors.ink, fontFamily: font.body, minHeight: "100%" }}>
      <div className="pb-24">
        <EnTeteEcran
          allure="soignee"
          titre="Mes prix"
          retour={{ href: "/reglages/tarifs", libelle: "Retour aux tarifs" }}
          precision="Vos devis les remplissent tout seuls. Une case vide reste une question."
        />

        {/* « Régler mes mesures » garde sa place, en tête ; il prend la ligne
            de renvoi de « Mes tarifs » au lieu d'un lien vert isolé. */}
        <Paquet>
          <button
            type="button"
            onClick={() => direLAdresse("/reglages/prix/mesures")}
            className="relative flex min-h-[72px] w-full items-center gap-[14px] py-3 text-left"
          >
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
          </button>
        </Paquet>

        {natures.map((nature) => {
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
                  onAjouterTranche={(axe, tranche) =>
                    setAxes((cur) =>
                      axe === "diametre" ? { ...cur, diametres: tranche } : { ...cur, hauteurs: tranche }
                    )
                  }
                  onAjouterTechnique={(libelle) =>
                    setAxes((cur) => ({
                      ...cur,
                      techniques: [
                        ...cur.techniques,
                        { cle: `t_${cur.techniques.length + 1}_${Date.now()}`, libelle: libelle.toLowerCase() },
                      ],
                    }))
                  }
                />
              </PaquetTravail>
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
            axes={axesVus}
            ouvert={ouvert?.quoi === "ajout" && ouvert.id === "travail"}
            onOuvrir={() => setOuvert({ quoi: "ajout", id: "travail" })}
            onFermer={() => setOuvert(null)}
            dejaPrises={new Set(natures.map((n) => n.cle))}
            onAjouter={(n) => {
              setNatures((cur) => [...cur, n]);
              setOuvert(null);
            }}
          />
        </Paquet>
      </div>
    </div>
  );
}

/** Le titre doré d'un paquet, et « Retirer » au bout : un travail se retire en entier. */
function PaquetTravail({ titre, onRetirer, children }: { titre: string; onRetirer: () => void; children: React.ReactNode }) {
  return (
    <section className="mx-[22px] mt-7">
      <div className="mb-1 flex items-center justify-between gap-3">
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
  cases: Map<string, CasePrix>;
  ouvert: Ouvert;
  setOuvert: (o: Ouvert) => void;
  rangees: Set<string>;
  basculer: (id: string) => void;
  onPoser: (nature: string, cle: string, saisi: string) => void;
  onRetirerTranche: (axe: NomAxe, cle: string, nom: string, ancre?: string) => void;
  tiroirA: (ancre: string) => React.ReactNode;
  onAjouterTranche: (axe: "diametre" | "hauteur", tranches: Axes["diametres"]) => void;
  onAjouterTechnique: (libelle: string) => void;
};

/** Le contenu d'un paquet, selon la forme de la grille. */
function Grille(p: PropsGrille) {
  const { nature, grilles, cases, ouvert, setOuvert } = p;
  const { axes } = grilles;
  const cellules = cellulesDeNature(nature, axes);

  const ligneCase = (cle: string, libelle: string, retrait?: { axe: NomAxe; cle: string; nom: string; ancre?: string }, unite?: string, retrait2?: boolean) => {
    const id = `${nature.cle}|${cle}`;
    return (
      <LigneCase
        key={id}
        libelle={libelle}
        posee={cases.get(id)}
        unite={unite}
        ouverte={ouvert?.quoi === "case" && ouvert.id === id}
        onOuvrir={() => setOuvert({ quoi: "case", id })}
        onFermer={() => setOuvert(null)}
        onPoser={(saisi) => p.onPoser(nature.cle, cle, saisi)}
        onRetirer={retrait ? () => p.onRetirerTranche(retrait.axe, retrait.cle, retrait.nom, retrait.ancre) : undefined}
        retraitDit={retrait2 ? "Retirer la tranche" : undefined}
      />
    );
  };

  if (nature.forme === "une-case") {
    const unite = nature.cleUnique === "tonne" ? "tonne" : nature.cleUnique === "ml" ? "mètre linéaire" : undefined;
    return <ul>{ligneCase(cellules[0].cle, cellules[0].libelle, undefined, unite)}</ul>;
  }

  if (nature.forme === "un-axe") {
    return (
      <ul>
        {axes.diametres.map((d) => ligneCase(d.cle, d.libelle, { axe: "diametre", cle: d.cle, nom: d.libelle }, undefined, true))}
        <AjoutTranche
          axe="diametre"
          grilles={grilles}
          ouvert={ouvert?.quoi === "ajout" && ouvert.id === `${nature.cle}|diametre`}
          onOuvrir={() => setOuvert({ quoi: "ajout", id: `${nature.cle}|diametre` })}
          onFermer={() => setOuvert(null)}
          onAjouter={(t) => {
            p.onAjouterTranche("diametre", t);
            setOuvert(null);
          }}
        />
      </ul>
    );
  }

  const parTechnique = nature.forme === "technique-diametre";
  const rangees = parTechnique
    ? axes.techniques.map((t) => ({ cle: t.cle, titre: t.libelle[0].toUpperCase() + t.libelle.slice(1), axe: "technique" as const }))
    : axes.hauteurs.map((h) => ({ cle: h.cle, titre: `Fût ${h.libelle}`, axe: "hauteur" as const }));

  return (
    <ul>
      {rangees.map((r) => {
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
                style={{ color: posees > 0 ? colors.ink : colors.inkSoft, fontWeight: posees > 0 ? 600 : 400, fontVariantNumeric: "tabular-nums" }}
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
                    ligneCase(`${r.cle}|${d.cle}`, d.libelle, { axe: "diametre", cle: d.cle, nom: d.libelle, ancre: idRangee }, undefined, true)
                  )}
                  <AjoutTranche
                    axe="diametre"
                    grilles={grilles}
                    petit
                    ouvert={ouvert?.quoi === "ajout" && ouvert.id === `${idRangee}|diametre`}
                    onOuvrir={() => setOuvert({ quoi: "ajout", id: `${idRangee}|diametre` })}
                    onFermer={() => setOuvert(null)}
                    onAjouter={(t) => {
                      p.onAjouterTranche("diametre", t);
                      setOuvert(null);
                    }}
                  />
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
          onAjouter={(l) => {
            p.onAjouterTechnique(l);
            setOuvert(null);
          }}
        />
      ) : (
        <AjoutTranche
          axe="hauteur"
          grilles={grilles}
          ouvert={ouvert?.quoi === "ajout" && ouvert.id === `${nature.cle}|hauteur`}
          onOuvrir={() => setOuvert({ quoi: "ajout", id: `${nature.cle}|hauteur` })}
          onFermer={() => setOuvert(null)}
          onAjouter={(t) => {
            p.onAjouterTranche("hauteur", t);
            setOuvert(null);
          }}
        />
      )}
    </ul>
  );
}

/** Une case : son intitulé à gauche, son prix à droite, d'où il vient dessous. Ouverte, son champ. */
function LigneCase({
  libelle,
  posee,
  unite,
  ouverte,
  onOuvrir,
  onFermer,
  onPoser,
  onRetirer,
  retraitDit,
}: {
  libelle: string;
  posee: CasePrix | undefined;
  unite?: string;
  ouverte: boolean;
  onOuvrir: () => void;
  onFermer: () => void;
  onPoser: (saisi: string) => void;
  onRetirer?: () => void;
  retraitDit?: string;
}) {
  const sous = posee ? (posee.origine === "devis" ? "d'un devis" : unite ? `par ${unite}` : null) : null;

  return (
    <li className="relative">
      <Filet />
      {ouverte ? (
        <FormulaireCase libelle={libelle} posee={posee} unite={unite} onFermer={onFermer} onPoser={onPoser} onRetirer={onRetirer} retraitDit={retraitDit} />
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
  posee,
  unite,
  onFermer,
  onPoser,
  onRetirer,
  retraitDit,
}: {
  libelle: string;
  posee: CasePrix | undefined;
  unite?: string;
  onFermer: () => void;
  onPoser: (saisi: string) => void;
  onRetirer?: () => void;
  retraitDit?: string;
}) {
  const [saisie, setSaisie] = useState(posee ? String(Number(posee.prix)).replace(".", ",") : "");
  const cadre = useRef<HTMLDivElement>(null);
  useEffect(() => {
    cadre.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, []);
  return (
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
                aria-label={`Prix, ${libelle}`}
                onChange={(e) => setSaisie(e.target.value)}
                onBlur={(e) => onPoser(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    onPoser(saisie);
                    onFermer();
                  }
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
          <div className="relative mt-1 flex items-center justify-between">
            <Filet />
            {onRetirer ? (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={onRetirer}
                className="min-h-[52px] text-[16px] font-semibold"
                style={{ color: colors.alert }}
              >
                {retraitDit ?? "Retirer"}
              </button>
            ) : (
              <span />
            )}
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onPoser(saisie);
                onFermer();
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

/** Une tranche neuve : ses deux bornes, et ce qu'elle ajoutera, dit avant de valider. */
function AjoutTranche({
  axe,
  grilles,
  ouvert,
  onOuvrir,
  onFermer,
  onAjouter,
  petit = false,
}: {
  axe: "diametre" | "hauteur";
  grilles: Grilles;
  ouvert: boolean;
  onOuvrir: () => void;
  onFermer: () => void;
  onAjouter: (tranches: Axes["diametres"]) => void;
  petit?: boolean;
}) {
  const [de, setDe] = useState("");
  const [a, setA] = useState("");
  const [refus, setRefus] = useState<string | null>(null);
  const unite = uniteDeAxe(axe);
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

  const tranches = axe === "hauteur" ? grilles.axes.hauteurs : grilles.axes.diametres;
  const valider = () => {
    const borneBasse = Number(de.replace(",", "."));
    const borneHaute = a.trim() === "" ? null : Number(a.replace(",", "."));
    const cle = nouvelleCleTranche(axe, borneBasse, new Set(tranches.map((t) => t.cle)));
    const r = rangerTranche(tranches, { de: borneBasse, a: borneHaute, cle, libelle: libelleDeTranche(borneBasse, borneHaute, unite) });
    if ("raison" in r) {
      setRefus(r.raison);
      return;
    }
    onAjouter(r.tranches);
  };

  return (
    <li className="relative list-none pt-4">
      <Filet />
      <div className="flex gap-3">
        <label className="block flex-1">
          <span className={libelleChamp} style={{ color: colors.inkSoft }}>
            De
          </span>
          <span className="relative block">
            <input autoFocus inputMode="decimal" value={de} onChange={(e) => setDe(e.target.value)} aria-label={`Borne basse, en ${unite}`} className={`${champ} pr-[40px] text-right tabular-nums`} style={styleChamp} />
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
            <input inputMode="decimal" value={a} placeholder="et plus" onChange={(e) => setA(e.target.value)} aria-label={`Borne haute, en ${unite}, vide pour « et plus »`} className={`${champ} pr-[40px] text-right tabular-nums`} style={styleChamp} />
            <span aria-hidden className="pointer-events-none absolute right-[14px] top-1/2 -translate-y-1/2 text-[16px]" style={{ color: colors.inkSoft }}>
              {unite}
            </span>
          </span>
        </label>
      </div>
      <p className="mt-3 text-[14px] leading-[1.45]" style={{ color: refus ? colors.alert : colors.inkSoft, fontWeight: refus ? 600 : 400 }}>
        {refus ??
          (consequence.total > 0
            ? `Elle ajoutera ${consequence.total} case${consequence.total > 1 ? "s" : ""} : ${consequence.parNature
                .map((x) => x.nature.titre.toLowerCase())
                .join(", ")}.`
            : "Elle n'ajoutera aucune case : aucune grille ne s'en sert.")}
      </p>
      <PiedDuFormulaire onAjouter={valider} onFermer={onFermer} />
    </li>
  );
}

/** Une façon d'abattre neuve : un nom, et rien d'autre à décider. */
function AjoutTechnique({ ouvert, onOuvrir, onFermer, onAjouter }: { ouvert: boolean; onOuvrir: () => void; onFermer: () => void; onAjouter: (l: string) => void }) {
  const [nom, setNom] = useState("");
  const [refus, setRefus] = useState(false);
  if (!ouvert)
    return (
      <LigneAjout
        libelle="Ajouter une façon d'abattre"
        onClick={() => {
          setNom("");
          setRefus(false);
          onOuvrir();
        }}
      />
    );
  return (
    <li className="relative list-none pt-4">
      <Filet />
      <label className="block">
        <span className={libelleChamp} style={{ color: refus ? colors.alert : colors.inkSoft }}>
          {refus ? "Donnez-lui un nom" : "Nom"}
        </span>
        <input autoFocus value={nom} placeholder="Abattage par câble" onChange={(e) => setNom(e.target.value)} aria-label="Nom de la façon d'abattre" className={champ} style={styleChamp} />
      </label>
      <PiedDuFormulaire
        onFermer={onFermer}
        onAjouter={() => {
          if (!nom.trim()) {
            setRefus(true);
            return;
          }
          onAjouter(nom.trim());
        }}
      />
    </li>
  );
}

/** Un travail neuf : son nom, et comment son prix se décide. */
function AjouterTravail({
  axes,
  ouvert,
  onOuvrir,
  onFermer,
  onAjouter,
  dejaPrises,
}: {
  axes: Axes;
  ouvert: boolean;
  onOuvrir: () => void;
  onFermer: () => void;
  onAjouter: (n: Nature) => void;
  dejaPrises: Set<string>;
}) {
  const [nom, setNom] = useState("");
  const [forme, setForme] = useState<FormeGrille>("une-case");
  const [refus, setRefus] = useState(false);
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
            setRefus(false);
            onOuvrir();
          }}
        />
      </ul>
    );

  return (
    <div className="pt-4">
      <label className="mb-4 block">
        <span className={libelleChamp} style={{ color: refus ? colors.alert : colors.inkSoft }}>
          {refus ? "Donnez-lui un nom" : "Nom du travail"}
        </span>
        <input autoFocus value={nom} placeholder="Broyer les branches" onChange={(e) => setNom(e.target.value)} aria-label="Nom du travail" className={champ} style={styleChamp} />
      </label>
      <span className={libelleChamp} style={{ color: colors.inkSoft }}>
        Son prix se décide
      </span>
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
      <div className="relative">
        <Filet />
        <PiedDuFormulaire
          libelle="Ajouter ce travail"
          onFermer={onFermer}
          onAjouter={() => {
            const titre = nom.trim();
            if (!titre) {
              setRefus(true);
              return;
            }
            onAjouter({
              cle: cleDeNaturePerso(titre, dejaPrises),
              titre,
              aide: "",
              axe: forme === "une-case" ? "" : "Diamètre du tronc",
              forme,
              cleUnique: forme === "une-case" ? "unique" : undefined,
              libelleUnique: forme === "une-case" ? "Prix" : undefined,
              integree: false,
            });
          }}
        />
      </div>
    </div>
  );
}

