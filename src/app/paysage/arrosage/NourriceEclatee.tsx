"use client";

import { useCallback, useState } from "react";
import { colors, font, libelleCaps } from "@/lib/design-tokens";
import { OMBRE_VIGNETTE } from "./Vignette";
import Nourrice3D from "./Nourrice3D";
import { composerLesNourrices, etatsDesNourrices, HAUT, ordreDesNourrices, resteDesNourrices, supprimeesParModele, type EtatPose, type NourriceComposee } from "@/lib/arrosage/nourrice-eclatee";
import { PHOTOS_NOURRICE } from "@/lib/arrosage/photos-nourrice";
import { photoDe } from "@/lib/arrosage/photos";
import type { Retouches } from "@/lib/arrosage/retouches";
import { CATALOGUE } from "@/lib/arrosage/catalogue.js";
import { lireLaDistance, metres, phraseDuSecondRegard, type Regards } from "@/lib/arrosage/regards";
import { Chips } from "./PiecesDuReseau";

const CAT = CATALOGUE as unknown as { piece(ref: string): { nom: string; marque?: string } | null };

/**
 * LA NOURRICE ÉCLATÉE, À L'ÉCRAN — le dessin validé le 18 octobre 2026, en
 * SVG : chaque photo à sa place et dans son angle (`nourrice-eclatee.ts`), un
 * numéro par pièce, l'arrivée d'eau fléchée, la voie de chaque réseau dans sa
 * couleur.
 *
 * **Les pièces de la nourrice se touchent par leur NUMÉRO, dans la légende ou
 * dans le bac « Avec la nourrice »** — sa demande du 18 octobre 2026 : sur le
 * dessin, elles sont trop serrées. La phrase en rouge au-dessus du plan le dit.
 *
 * Le fond du dessin reste blanc quelle que soit la charte : les photos sont
 * détourées sur blanc et fondues en `multiply`, et c'est ce qu'il a validé.
 *
 * **Depuis le 22 novembre 2026, l'écran montre la nourrice en 3D** à la place
 * de ce dessin (`Nourrice3D`, sa planche `appli/arrosage-nourrice-3d.html`) ;
 * le dessin ne sert plus que de repli, sur l'appareil qui ne sait pas afficher
 * la 3D. La légende numérotée reste ce qu'on touche.
 *
 * **« Voir »** (sa réponse du 22 novembre 2026 : *« rajouter voir à changer
 * supprimer »*) : une ligne de la légende passe à sa feuille de quoi montrer
 * ses pièces sur la 3D, tant que la 3D s'affiche. Le bac « Avec la nourrice »
 * n'en a pas : ses pièces ne sont pas dans la 3D.
 *
 * **Au-delà de six voies, deux nourrices** (sa règle du 23 novembre 2026 :
 * moitié-moitié, chacune dans son regard, un té sur l'amenée), et sa planche
 * `appli/arrosage-deux-nourrices.html` (*« tu la dupliques pour refaire une
 * deuxième nourrice à côté »*, puis *« c'est bon, tu peux coder »*) : au-dessus,
 * l'amenée et ses deux regards ; puis les deux nourrices dans la même 3D, la
 * seconde à côté de la première ; une seule légende, les numéros de la première
 * puis ce que la seconde a en propre (`ordreDesNourrices`), dans l'ordre de la 3D.
 */
export default function NourriceEclatee({
  voies,
  nbGoutte,
  couleurs,
  retouches,
  nombre,
  onTouche,
  compteur = true,
  regards = { ou: "cote", distance: null },
  onRegards,
}: {
  /**
   * Les réseaux qui ont leur voie, dans l'ordre du dessin (`voiesVivantes`) : un
   * réseau supprimé n'a plus la sienne, et la nourrice passe sur la fiche du
   * dessous (sa réponse du 19 octobre 2026). Chaque voie garde le numéro de son réseau.
   */
  voies: number[];
  nbGoutte: number;
  couleurs: string[];
  retouches: Retouches;
  /** Combien de chaque pièce la fiche compte, pour dire « 2 en moins » dans la légende. */
  nombre: Record<string, number>;
  /** `voir`, quand la pièce peut se montrer sur la 3D : la feuille le propose. */
  onTouche: (ref: string, nom: string, voir?: () => void) => void;
  /** Le piquage : au compteur, ou au robinet. Le schéma de l'amenée le nomme. */
  compteur?: boolean;
  /** Au-delà de six voies, le second regard : côte à côte ou ailleurs, et la distance qu'il tape. */
  regards?: Regards;
  onRegards?: (r: Regards) => void;
}) {
  const [prete, setPrete] = useState(false);
  const [montree, setMontree] = useState<{ ref: string } | null>(null);
  const rendre = useCallback(() => setMontree(null), []);
  const parts = composerLesNourrices(voies.length, nbGoutte);
  if (!parts) {
    return (
      <p className="mt-3 text-[14px]" style={{ color: colors.alert }}>
        Aucune fiche de nourrice pour {voies.length} voies.
      </p>
    );
  }
  const deux = parts.length > 1;
  const ordre = ordreDesNourrices(parts), reste = resteDesNourrices(parts);
  // Les poses supprimées de la liste, comptées sur les deux nourrices à la suite : le dessin de secours et
  // la 3D grisent les mêmes.
  const etats = etatsDesNourrices(parts.map((p) => p.n.poses), retouches);
  // Les voies de chaque nourrice, dans l'ordre du dessin : la première prend les premiers réseaux.
  const voiesDe = (i: number) => voies.slice(i ? parts[0].voies : 0, i ? undefined : parts[0].voies);
  const NOMS: Record<string, string> = { "coude-mf": "Coude MF 1\"", mamelon: "Mamelon réduit MM 1\" x 3/4\"", "vanne-purge": "Vanne 3/4\" FF", pehd: "PEHD Ø25" };
  const etatDe = (ref: string) => (retouches.blocsRetires.nourrice || retouches.retirees[`nr:${ref}`] || (retouches.nrUne[ref] ?? 0) >= (nombre[ref] ?? 1) ? "retiree" : retouches.remplacees[`nr:${ref}`] ? "changee" : "");
  const nomDe = (ref: string) => {
    const c = retouches.remplacees[`nr:${ref}`];
    if (c) return c.nom;
    const base = NOMS[ref] ?? nomCatalogue(ref);
    return retouches.nrUne[ref] ? `${base}, ${retouches.nrUne[ref]} en moins` : base;
  };
  const couleurTexte = (etat: string) => (etat === "retiree" ? colors.alert : etat === "changee" ? colors.orTexte : colors.inkSoft);

  return (
    <div data-atlas="nourrice-eclatee">
      {deux && <Amenee parts={parts} compteur={compteur} regards={regards} onRegards={onRegards} />}
      {/* Le dessin et sa légende dans une même plage : celle de la planche soignée du 26 octobre 2026. */}
      <div className="mt-4 rounded-[6px] px-[14px] pb-[14px] pt-4" style={{ backgroundColor: colors.card }}>
      {/* La nourrice en 3D, sa planche du 22 novembre 2026 ; le dessin d'avant reste pour l'appareil qui ne sait pas l'afficher. */}
      <Nourrice3D
        voies={parts[0].voies}
        nbGoutte={parts[0].goutte}
        seconde={deux ? { voies: parts[1].voies, nbGoutte: parts[1].goutte } : undefined}
        retirees={supprimeesParModele(ordre, retouches)}
        // R1, R2… au bout des colonnes : le numéro du réseau que la voie alimente, dans sa couleur, comme le dessin.
        reseaux={voies.map((r) => ({ nom: `R${r + 1}`, couleur: couleurs[r] ?? "#4a4a44" }))}
        montree={montree}
        onRendre={rendre}
        onPrete={setPrete}
        repli={
          <div className="flex flex-col gap-2">
            {parts.map((p, i) => (
              <div key={i} className="overflow-hidden rounded-[6px] py-2" style={{ backgroundColor: "#ffffff", boxShadow: `inset 0 0 0 1px ${colors.line}` }}>
                <Dessin n={p.n} couleurs={couleurs} etats={etats[i]} reseauDeVoie={voiesDe(i)} motEntier={i === parts.findIndex((x) => x.goutte > 0)} />
              </div>
            ))}
          </div>
        }
      />

      {/* La légende numérotée : c'est elle qu'on touche. */}
      <ol className="mt-3 grid list-none grid-cols-2 gap-x-[14px] gap-y-[2px] p-0" style={{ fontSize: 14, lineHeight: 1.35, color: colors.ink }}>
        {ordre.map((ref, i) => {
          const etat = etatDe(ref);
          return (
            <li key={ref} className="flex">
              <button
                type="button"
                data-atlas="piece-nourrice"
                data-nr={ref}
                onClick={() => onTouche(ref, nomCatalogue(ref), prete ? () => setMontree({ ref }) : undefined)}
                className="flex min-h-[40px] w-full items-start gap-2 border-0 bg-transparent px-0 py-1 text-left"
                style={{ font: "inherit", color: "inherit", cursor: "pointer" }}
              >
                <b className="mt-[-1px] flex flex-none items-center justify-center rounded-full" style={{ width: 22, height: 22, backgroundColor: colors.ink, color: colors.card, fontSize: 12, fontWeight: 700 }}>
                  {i + 1}
                </b>
                <span style={{ color: couleurTexte(etat), textDecoration: etat === "retiree" ? "line-through" : undefined }}>{nomDe(ref)}</span>
              </button>
            </li>
          );
        })}
      </ol>
      </div>

      {/* Le bac : ce que la fiche compte et que le dessin ne pose pas (regard, programmateur, pile…). */}
      {Object.keys(reste).some((ref) => reste[ref] > 0) && (
        <div className="mt-[14px]">
          <h3 className="mb-[10px] mt-[18px]" style={{ fontFamily: font.display, fontWeight: 400, fontSize: 18, lineHeight: 1.25 }}>{deux ? "Avec les nourrices" : "Avec la nourrice"}</h3>
          <div className="flex flex-wrap gap-x-[10px] gap-y-3">
            {Object.keys(reste)
              .filter((ref) => reste[ref] > 0)
              .map((ref) => {
                const etat = etatDe(ref);
                const montree = retouches.remplacees[`nr:${ref}`]?.ref ?? ref;
                const photo = photoDe(montree);
                return (
                  <button
                    key={ref}
                    type="button"
                    data-atlas="piece-nourrice"
                    data-nr={ref}
                    onClick={() => onTouche(ref, nomCatalogue(ref))}
                    className="flex w-[84px] min-w-0 flex-col items-center gap-[6px] border-0 bg-transparent p-0 text-center"
                    style={{ font: "inherit", color: "inherit", cursor: "pointer" }}
                  >
                    <span className="flex h-[72px] w-[72px] items-center justify-center rounded-[12px]" style={{ backgroundColor: colors.card, boxShadow: OMBRE_VIGNETTE, opacity: etat === "retiree" ? 0.35 : 1, filter: etat === "retiree" ? "grayscale(1)" : undefined }}>
                      {photo ? (
                        // eslint-disable-next-line @next/next/no-img-element -- pansement assumé : next/image n’a rien à optimiser sur une photo de pièce servie telle quelle depuis public/, une photo de pièce, servie telle quelle
                        <img src={photo} alt="" style={{ maxWidth: 62, maxHeight: 62, objectFit: "contain", mixBlendMode: "multiply" }} />
                      ) : (
                        <span style={{ fontSize: 10, color: colors.muted }}>photo à venir</span>
                      )}
                    </span>
                    <span style={{ fontSize: 13, lineHeight: 1.3, color: couleurTexte(etat), textDecoration: etat === "retiree" ? "line-through" : undefined }}>
                      {reste[ref] > 1 ? `${reste[ref]}x ` : ""}
                      {nomDe(ref)}
                    </span>
                  </button>
                );
              })}
          </div>
        </div>
      )}
    </div>
  );
}

/** Le nom d'une pièce de nourrice, avec sa marque : le catalogue est du JavaScript, on ne nomme que ce qu'on lit. */
function nomCatalogue(ref: string): string {
  const p = CAT.piece(ref);
  return p ? (p.marque ? `${p.marque} ` : "") + p.nom : ref;
}

/**
 * Le dessin lui-même : un SVG en pixels de dessin, mis à l'échelle par sa largeur.
 * **Sur le dessin aussi**, une pièce supprimée se grise et se barre de rouge, une
 * pièce changée porte un numéro doré (sa demande du 19 octobre 2026) : les mêmes
 * signes que sur les vignettes des réseaux.
 */
/**
 * `motEntier` : cette nourrice porte « goutte-à-goutte » en entier sous sa première voie de goutte-à-goutte,
 * GAG sous les suivantes. Sur deux nourrices, seule la première qui en a un l'écrit en entier, comme la 3D
 * (`appli/nourrice-3d/reperes.js`, sa planche du 23 novembre 2026).
 */
export function Dessin({ n, couleurs, etats, reseauDeVoie, motEntier = true }: { n: NourriceComposee; couleurs: string[]; etats: EtatPose[]; reseauDeVoie: number[]; motEntier?: boolean }) {
  const encre = "#4a4a44";
  const grise = (etat: EtatPose) => (etat === "retiree" || etat === "absente" ? { opacity: 0.35, filter: "grayscale(1)" } : undefined);
  const teinte = (etat: EtatPose) => (etat === "changee" ? colors.or : undefined);
  /** La barre rouge d'une pièce supprimée, celle des vignettes : au centre de la pièce. */
  const barre = (cx: number, cy: number, demi: number) => (
    <line x1={cx - demi} y1={cy + demi * 0.7} x2={cx + demi} y2={cy - demi * 0.7} stroke={colors.alert} strokeWidth={2.5} strokeLinecap="round" data-atlas="piece-barree" />
  );
  return (
    <svg
      viewBox={`0 0 ${n.largeur} ${n.hauteur}`}
      className="mx-auto block"
      style={{ width: "100%", maxWidth: n.largeur, height: "auto" }}
      role="img"
      aria-label="La nourrice, pièce par pièce"
    >
      {n.poses.map((p, i) => {
        const href = photoDe(p.ref);
        const m = PHOTOS_NOURRICE[p.ref];
        const cw = m ? m.x1 - m.x0 : 0, ch = m ? m.y1 - m.y0 : 0;
        // La photo détourée : une fenêtre (viewBox) sur la boîte mesurée de la photo entière.
        const fenetre = (w: number, h: number) =>
          href && m ? (
            <svg width={w} height={h} viewBox={`${m.x0} ${m.y0} ${cw} ${ch}`} preserveAspectRatio="none" style={{ mixBlendMode: "multiply" }}>
              <image href={href} width={m.largeur} height={m.hauteur} />
            </svg>
          ) : null;
        if (p.haut) {
          const f = HAUT[p.ref];
          const transforms: string[] = [`translate(${p.x + p.w / 2} ${p.y + p.h / 2})`];
          if (f?.demi) transforms.push("rotate(180)");
          if (f?.miroir) transforms.push("scale(-1 1)");
          return (
            <g key={i} data-etat={etats[i] || "proposee"}>
              <g transform={transforms.join(" ")} style={grise(etats[i])}>
                <g transform={`translate(${-p.w / 2} ${-p.h / 2})`}>{fenetre(p.w, p.h)}</g>
              </g>
              {etats[i] === "retiree" && barre(p.x + p.w / 2, p.y + p.h / 2, Math.min(p.w, p.h) * 0.45 + 4)}
              <Badge n={p.numero} x={p.x + p.w + 2} y={p.y + 5} teinte={teinte(etats[i])} />
            </g>
          );
        }
        return (
          <g key={i} data-etat={etats[i] || "proposee"}>
            <g transform={`translate(${p.x} ${p.y}) rotate(${p.angle}) scale(${p.echelle}) translate(${-p.ax} ${-p.ay})`} style={grise(etats[i])}>{fenetre(cw, ch)}</g>
            {etats[i] === "retiree" && barre(p.x, p.y + p.L / 2, 16)}
            <Badge n={p.numero} x={p.x + 24} y={p.y + p.L / 2} teinte={teinte(etats[i])} />
          </g>
        );
      })}
      {/* L'arrivée d'eau : le mot en bas, une flèche qui monte jusqu'au PEHD (sa demande du 18 octobre 2026). */}
      <line x1={n.arrivee.x} y1={n.arrivee.bas + 30} x2={n.arrivee.x} y2={n.arrivee.bas + 9} stroke={encre} strokeWidth={1.6} />
      <path d={`M${n.arrivee.x} ${n.arrivee.bas + 4} L${n.arrivee.x - 5} ${n.arrivee.bas + 11} L${n.arrivee.x + 5} ${n.arrivee.bas + 11} Z`} fill={encre} />
      {n.etiquettes.map((e, i) => {
        if ("texte" in e) {
          return (
            <text key={i} x={e.x} y={e.y + 6} textAnchor="middle" dominantBaseline="hanging" fontSize={10} fontWeight={600} fontFamily={font.body} fill={encre}>
              {e.texte}
            </text>
          );
        }
        // Deux voies voisines sont serrées : une sur deux descend ; une voie de
        // goutte-à-goutte le dit sous son numéro, et deux voisines s'écartent de deux lignes.
        const goutte = e.goutte >= 0;
        const dy = goutte ? (e.goutte % 2) * 26 : e.reseau % 2 === 1 ? 13 : 0;
        // `e.reseau` est le rang de la voie ; le réseau qu'elle alimente est `reseauDeVoie[e.reseau]`.
        const reseau = reseauDeVoie[e.reseau] ?? e.reseau;
        const couleur = couleurs[reseau] ?? encre;
        return (
          <g key={i}>
            <text x={e.x} y={e.y + 6 + dy} textAnchor="middle" dominantBaseline="hanging" fontSize={10} fontWeight={600} fontFamily={font.body} fill={couleur}>
              R{reseau + 1}
            </text>
            {goutte && (
              <text x={e.x} y={e.y + 18 + dy} textAnchor="middle" dominantBaseline="hanging" fontSize={10} fontWeight={600} fontFamily={font.body} fill={couleur}>
                {e.goutte === 0 && motEntier ? "goutte-à-goutte" : "GAG"}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

function Badge({ n, x, y, teinte }: { n: number; x: number; y: number; teinte?: string }) {
  return (
    <g>
      <circle cx={x} cy={y} r={7} fill={teinte ?? "#1c1c1a"} />
      <text x={x} y={y + 0.5} textAnchor="middle" dominantBaseline="middle" fontSize={9} fontWeight={600} fontFamily={font.body} fill="#ffffff">
        {n}
      </text>
    </g>
  );
}

/**
 * L'AMENÉE DES DEUX NOURRICES, celle de sa planche du 23 novembre 2026 : du
 * piquage au té, puis un tuyau vers chaque regard. Le té et le tuyau se
 * comptent dans la liste (« Té des deux nourrices », `postes.ts`), pas ici.
 *
 * **Le second regard**, sa planche du 29 novembre 2026 : côte à côte ou
 * ailleurs, et la distance entre les deux qu'il tape. Tapée, le tuyau du té au
 * second regard la prend (la liste, et sa perte dans la pression) ; vide, il
 * reste en tirets, « à mesurer », sa longueur ne se lit sur aucun croquis.
 */
function Amenee({ parts, compteur, regards, onRegards }: { parts: { voies: number }[]; compteur: boolean; regards: Regards; onRegards?: (r: Regards) => void }) {
  const r = (debut: number, n: number) => `R${debut + 1} à R${debut + n}`;
  const [saisie, setSaisie] = useState(regards.distance === null ? "" : String(regards.distance).replace(".", ","));
  const lu = lireLaDistance(saisie);
  const distance = lu.ok ? lu.distance : null;
  // **Le plan se recalcule à la sortie du champ, pas à chaque chiffre** : sept
  // vannes se recalculent en une demi-seconde, et « 40 » en coûterait deux.
  // Le schéma, lui, suit la frappe. Une saisie illisible repart à mesurer,
  // comme sur la planche : rien ne se devine. La valeur posée est celle que le
  // champ porte au moment où on le quitte, jamais celle du dernier rendu :
  // sous charge, celle-ci a une frappe de retard (`test-valeur-du-champ.ts`).
  const poser = (valeur: string) => {
    const l = lireLaDistance(valeur);
    const d = l.ok ? l.distance : null;
    if (d !== regards.distance) onRegards?.({ ...regards, distance: d });
  };
  // Le dessin à la largeur de la plage sur un téléphone (390 moins les marges) : un point du dessin, un pixel.
  const texte = { fontSize: 13, fill: colors.inkSoft };
  const titre = { fontSize: 14, fontWeight: 600, fill: colors.ink };
  const tuyau = { fill: "none", stroke: colors.ink, strokeWidth: 2.5, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <div className="mt-4 rounded-[6px] px-[14px] pb-3 pt-4" style={{ backgroundColor: colors.card }} data-atlas="amenee-deux-nourrices">
      <h3 className="m-0" style={{ fontFamily: font.display, fontWeight: 400, fontSize: 18, lineHeight: 1.25 }}>L’amenée</h3>
      <svg viewBox="0 0 318 150" className="mt-3 block h-auto w-full" role="img" aria-label="Du piquage au té, puis un tuyau vers chaque regard.">
        <text x={0} y={80} style={texte}>{compteur ? "Compteur" : "Robinet"}</text>
        <path d="M70 75 H128" style={tuyau} />
        <path d="M128 75 V31 H184" style={tuyau} />
        <path d="M128 75 V123 H184" style={distance ? tuyau : { ...tuyau, strokeDasharray: "5 5" }} />
        <path d="M128 66 L137 75 L128 84 L119 75 Z" style={{ fill: colors.or, stroke: colors.ink, strokeWidth: 1.2 }} />
        <text x={142} y={80} style={texte}>Té</text>
        <text x={120} y={110} textAnchor="end" style={texte}>{distance ? metres(distance) : "à mesurer"}</text>
        {parts.map((p, i) => (
          <g key={i}>
            <rect x={184} y={i ? 100 : 8} width={133} height={46} rx={6} style={{ fill: colors.cream, stroke: colors.ink, strokeWidth: 1.5 }} />
            <text x={194} y={i ? 120 : 28} style={titre}>Regard {i + 1}</text>
            <text x={194} y={i ? 138 : 46} style={texte}>{p.voies} voies, {r(i ? parts[0].voies : 0, p.voies)}</text>
          </g>
        ))}
      </svg>
      <span className={`mt-3 block ${libelleCaps}`} style={{ color: colors.muted }}>Les deux regards</span>
      <Chips valeur={regards.ou} choix={[["cote", "Côte à côte"], ["ailleurs", "Ailleurs"]]} onChoix={(ou) => onRegards?.({ ou, distance })} libelle="Les deux regards" />
      <label className="mt-3 block min-w-0">
        <span className={`block ${libelleCaps}`} style={{ color: colors.muted }}>Distance entre les deux regards</span>
        <span className="flex items-center gap-2">
          <input
            inputMode="decimal"
            enterKeyHint="done"
            autoComplete="off"
            placeholder="à mesurer"
            value={saisie}
            aria-invalid={!lu.ok}
            onChange={(e) => setSaisie(e.target.value)}
            onBlur={(e) => poser(e.currentTarget.value)}
            onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
            className="mt-[5px] block w-full min-w-0 flex-1 rounded-[10px] border-0 px-[12px] py-3 text-[16px] tabular-nums"
            style={{ backgroundColor: colors.cream, color: colors.ink, boxShadow: `inset 0 0 0 ${lu.ok ? 1 : 1.5}px ${lu.ok ? colors.line : colors.alert}` }}
            data-atlas="distance-des-regards"
          />
          <span className="mt-[5px] text-[15px]" style={{ color: colors.inkSoft }}>m</span>
        </span>
      </label>
      {regards.ou === "ailleurs" && (
        <p className="mb-0 mt-3 text-[14px] font-semibold leading-[1.45]" style={{ color: colors.alert }} data-atlas="reserve-second-regard">
          {phraseDuSecondRegard(parts[0].voies, parts[0].voies + parts[1].voies)}
        </p>
      )}
    </div>
  );
}
