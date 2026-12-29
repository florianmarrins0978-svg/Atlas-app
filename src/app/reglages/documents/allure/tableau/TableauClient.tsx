"use client";

import { useCallback, useEffect, useRef, useState, useTransition, type MouseEvent as ReactMouseEvent, type PointerEvent as EvenementDuDoigt } from "react";
import Link from "next/link";
import BarreEnregistrer from "@/components/atlas/BarreEnregistrer";
import BottomSheet from "@/components/atlas/BottomSheet";
import RailDeChoix from "@/components/atlas/RailDeChoix";
import { peindreLaPremierePage } from "@/components/atlas/premiere-page";
import { colors, font, surPlein, voile } from "@/lib/design-tokens";
import { ALIGNEMENT_CSS, HAUTEUR_PAGE, LARGEUR_PAGE } from "@/lib/places-du-papier";
import { adresseDe, motDeValider, type AlluresMontrees, type DocumentHabille } from "@/lib/reglages-du-papier";
import {
  ajouterUneColonne,
  alignementDeLaDonnee,
  basculerLaTva,
  bordsDesColonnes,
  changerLaHauteur,
  colonneSousLeDoigt,
  largeurDesColonnes,
  DONNEES,
  exempleDeLaColonne,
  fermerLIntitule,
  montrerLaDonnee,
  partieSousLeDoigt,
  reecrire,
  remettreLeTitre,
  retirerLaColonne,
  tirerLeTrait,
  titreDeLAppli,
  type FormeEnCases,
  type Geste,
  type Partie,
  type Situation,
} from "@/lib/tableau-en-cases";
import type { TraceDocument } from "@/server/pdf/document-commun";
import { reglerLaFormeAction, validerLesAlluresAction } from "../../actions";

const PARTIES_DE_LA_BANDE: readonly {
  valeur: Partie;
  repere: string;
  contenu: string;
}[] = [
  { valeur: "cases", repere: "tableau-partie-cases", contenu: "Cases" },
  { valeur: "lignes", repere: "tableau-partie-lignes", contenu: "Lignes" },
  { valeur: "tva", repere: "tableau-partie-tva", contenu: "TVA" },
  { valeur: "totaux", repere: "tableau-partie-totaux", contenu: "Totaux" },
];

/** Pixels par point de la page peinte : assez pour qu'un chiffre se lise une fois réduite. */
const DEFINITION = 2;
/** Pixels par point, au moins, dans la bande qu'il règle : un trait se tire au doigt. */
const ECHELLE_MIN = 0.9;
const HAUTEUR_DES_INTITULES = 44;

type PartieSurLaPage = NonNullable<TraceDocument["parties"]>[number];
/** Les cases du haut et les totaux ont des cases, les lignes et la TVA des colonnes (sa planche). */
const MOT_DE_LA_PARTIE: Record<Partie, "case" | "colonne"> = { cases: "case", lignes: "colonne", tva: "colonne", totaux: "case" };
type Page = { toile: HTMLCanvasElement; parties: PartieSurLaPage[] } | { refus: string };

/** Sans pièce, pas de page : un exemple serait un client inventé. */
const SANS_PIECE: Record<DocumentHabille, string> = {
  devis: "Faites d'abord un devis : le tableau se règle sur le vôtre.",
  facture: "Faites d'abord une facture : le tableau se règle sur la vôtre.",
};

async function chargerLaPage(document: DocumentHabille): Promise<Page> {
  const reponse = await fetch(`/api/reglages/tableau-du-papier?document=${document}`, {
    credentials: "same-origin",
    cache: "no-store",
  });
  if (!reponse.ok) return { refus: `La page ne s'ouvre pas (réponse ${reponse.status}).` };
  const lu = (await reponse.json()) as { aucun: true } | { pdf: string; parties: PartieSurLaPage[] };
  if ("aucun" in lu) return { refus: SANS_PIECE[document] };
  const peinte = await peindreLaPremierePage(
    Uint8Array.from(atob(lu.pdf), (c) => c.charCodeAt(0)),
    () => DEFINITION,
    "rgb(255,255,255)"
  );
  if (!peinte) return { refus: "Ce téléphone n'a pas pu peindre la page." };
  const { toile } = peinte;
  return { toile, parties: lu.parties };
}

/** Un trait ou la barre de hauteur, tiré depuis la forme où le doigt s'est posé. */
type Tirage = { sorte: "trait"; i: number; x: number; depart: FormeEnCases } | { sorte: "hauteur"; y: number; depart: FormeEnCases };

export default function TableauClient({
  depart,
  enCause,
  dejaQuitte,
  aValiderInitial,
  situation,
}: {
  /** Le tableau sous la main (`tableauDeDepart`) : le sien, celui du devis pour la facture, ou celui de l'appli. */
  depart: FormeEnCases;
  /** La pièce garde la forme Cause, ou suit le devis : le tableau attend « Un tableau en cases ». */
  enCause: boolean;
  /** Son tableau, s'il est revenu à la forme Cause depuis « Valider » (`formeQuittee`). */
  dejaQuitte: boolean;
  aValiderInitial: AlluresMontrees["aValider"];
  /** Une pièce ordinaire sous son régime de TVA, devis ou facture : ce que ses gestes permettent. */
  situation: Situation;
}) {
  const { document } = situation;
  const [forme, setForme] = useState<FormeEnCases>(depart);
  // La forme Cause en brouillon : « Remettre le tableau » lui rend le sien tel
  // qu'il l'avait réglé, rangé jusqu'à « Valider » (`formeQuittee`).
  const [cause, setCause] = useState(enCause);
  const [quitte, setQuitte] = useState(dejaQuitte);
  const [aValider, setAValider] = useState(aValiderInitial);
  // Validé sur cet écran : ses prochains devis prennent cette forme (sa planche le dit).
  const [valide, setValide] = useState(false);
  const [partie, setPartie] = useState<Partie>("lignes");
  const [refus, setRefus] = useState<string | null>(null);
  const [ouverte, setOuverte] = useState<{
    i: number;
    titreAvant: string;
  } | null>(null);
  const [page, setPage] = useState<Page | null>(null);
  const [version, setVersion] = useState(0);
  const [enCours, demarrer] = useTransition();
  const [validation, demarrerLaValidation] = useTransition();
  const [echec, setEchec] = useState<string | null>(null);
  const tirage = useRef<Tirage | null>(null);
  const cadre = useRef<HTMLDivElement>(null);
  const [largeurDeLaBande, setLargeurDeLaBande] = useState(340);

  // La page se repeint après chaque geste rangé : c'est elle que son client recevra.
  useEffect(() => {
    let abandonne = false;
    chargerLaPage(document)
      .then((p) => !abandonne && setPage(p))
      .catch(() => !abandonne && setPage({ refus: "La page ne s'ouvre pas. Rechargez l'écran." }));
    return () => {
      abandonne = true;
    };
  }, [version, document]);

  useEffect(() => {
    const el = cadre.current;
    if (!el) return;
    const mesurer = () => setLargeurDeLaBande(el.clientWidth);
    mesurer();
    const observateur = new ResizeObserver(mesurer);
    observateur.observe(el);
    return () => observateur.disconnect();
  }, []);

  /** La forme changée, montrée tout de suite, rangée dans son brouillon. */
  function ranger(f: FormeEnCases) {
    setForme(f);
    setRefus(null);
    setValide(false);
    // La feuille ouverte compare à ce qui est rangé : un intitulé vidé reprend
    // celui-ci, pas celui d'avant « Remettre ».
    setOuverte((o) => (o ? { ...o, titreAvant: f[partie].colonnes[o.i].titre } : o));
    demarrer(async () => {
      const r = await reglerLaFormeAction(f, document);
      if (!r.ok) {
        setRefus(r.raison);
        return;
      }
      setAValider(r.aValider);
      setCause(false);
      setVersion((v) => v + 1);
    });
  }

  function suivre(g: Geste): boolean {
    if ("refus" in g) {
      setRefus(g.refus);
      return false;
    }
    ranger(g.forme);
    return true;
  }

  function valider() {
    setEchec(null);
    demarrerLaValidation(async () => {
      const r = await validerLesAlluresAction();
      if (!r.ok) {
        setEchec(r.raison);
        return;
      }
      setAValider(r.aValider);
      setValide(true);
      setVersion((v) => v + 1);
    });
  }

  function garderLaFormeCause() {
    setRefus(null);
    setValide(false);
    demarrer(async () => {
      const r = await reglerLaFormeAction(null, document);
      if (!r.ok) {
        setRefus(r.raison);
        return;
      }
      setAValider(r.aValider);
      setCause(true);
      setQuitte(true);
      setVersion((v) => v + 1);
    });
  }

  const p = forme[partie];
  const largeurEnPoints = largeurDesColonnes(p);
  const k = Math.max(ECHELLE_MIN, largeurDeLaBande / largeurEnPoints);
  // Le bord gauche de chaque colonne, puis le bord droit du tableau, en pixels de la bande.
  const bords = bordsDesColonnes({ ...p, x: 0, largeur: largeurEnPoints }).map((b) => b * k);
  const tvaRetiree = partie === "tva" && forme.tva.retiree;

  function poser(e: EvenementDuDoigt<HTMLElement>, t: Tirage) {
    e.currentTarget.setPointerCapture(e.pointerId);
    tirage.current = t;
  }
  function glisser(e: EvenementDuDoigt<HTMLElement>) {
    const t = tirage.current;
    if (!t) return;
    setForme(
      t.sorte === "trait"
        ? tirerLeTrait(t.depart, partie, t.i, (e.clientX - t.x) / k)
        : changerLaHauteur(t.depart, partie, t.depart[partie].hauteur + (e.clientY - t.y) / k)
    );
  }
  function lacher() {
    if (!tirage.current) return;
    tirage.current = null;
    ranger(forme);
  }

  // La page peinte se montre telle quelle : la recopier en image la ferait encoder en PNG à chaque peinture.
  const montrerLaToile = useCallback(
    (toile: HTMLCanvasElement | null) => {
      if (!toile || !page || "refus" in page) return;
      toile.width = page.toile.width;
      toile.height = page.toile.height;
      toile.getContext("2d")?.drawImage(page.toile, 0, 0);
    },
    [page]
  );

  /** Un intitulé touché sur la page : sa partie se règle, et la feuille de sa colonne s'ouvre (sa planche). */
  function toucherLaPage(e: ReactMouseEvent<HTMLDivElement>) {
    if (cause || !page || "refus" in page) return;
    const cadreDeLaPage = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - cadreDeLaPage.left) / cadreDeLaPage.width) * LARGEUR_PAGE;
    const y = HAUTEUR_PAGE - ((e.clientY - cadreDeLaPage.top) / cadreDeLaPage.height) * HAUTEUR_PAGE;
    const touchee = partieSousLeDoigt(page.parties, x, y);
    if (!touchee) return;
    setPartie(touchee.partie);
    setRefus(null);
    const i = colonneSousLeDoigt(forme, touchee.partie, touchee.colonnes, x);
    if (i !== null) setOuverte({ i, titreAvant: forme[touchee.partie].colonnes[i].titre });
  }

  function fermerLaFeuille() {
    if (!ouverte) return;
    const f = fermerLIntitule(forme, partie, ouverte.i, ouverte.titreAvant);
    setOuverte(null);
    if (f[partie].colonnes[ouverte.i]?.titre !== ouverte.titreAvant) ranger(f);
    else setForme(f);
  }

  const colonne = ouverte ? p.colonnes[ouverte.i] : null;
  const titreDeLAppliDeLaColonne = colonne ? titreDeLAppli(partie, colonne.donnee, document) : null;
  const surLaPage = page && "toile" in page ? page.parties.find((x) => x.partie === partie) : undefined;
  const puce = (choisie: boolean) => ({
    border: `1px solid ${choisie ? colors.plein : voile(colors.ink, 0.12)}`,
    backgroundColor: choisie ? colors.plein : colors.card,
    color: choisie ? surPlein : colors.ink,
  });

  return (
    <div className={`px-[22px] pt-4 ${aValider.length > 0 || validation ? "pb-40" : "pb-12"}`}>
      <div
        data-atlas="tableau-page"
        className="relative mx-auto w-full overflow-hidden"
        onClick={toucherLaPage}
        style={{
          aspectRatio: `${LARGEUR_PAGE} / ${HAUTEUR_PAGE}`,
          backgroundColor: colors.card,
          boxShadow: `0 1px 4px ${voile(colors.ink, 0.12)}`,
        }}
      >
        {page === null ? null : "refus" in page ? (
          <p className="p-6 text-[14px]" style={{ color: colors.inkSoft }}>
            {page.refus}
          </p>
        ) : (
          <>
            <canvas ref={montrerLaToile} role="img" aria-label={document === "facture" ? "Votre facture" : "Votre devis"} className="block h-full w-full" />
            {surLaPage ? (
              <div
                data-atlas="tableau-partie-entouree"
                className="pointer-events-none absolute"
                style={{
                  left: `${((surLaPage.x - 3) / LARGEUR_PAGE) * 100}%`,
                  top: `${((HAUTEUR_PAGE - surLaPage.y - surLaPage.hauteur - 3) / HAUTEUR_PAGE) * 100}%`,
                  width: `${((surLaPage.largeur + 6) / LARGEUR_PAGE) * 100}%`,
                  height: `${((surLaPage.hauteur + 6) / HAUTEUR_PAGE) * 100}%`,
                  border: `2px solid ${colors.or}`,
                }}
              />
            ) : null}
          </>
        )}
      </div>

      {valide && !cause ? (
        <p data-atlas="tableau-valide" className="mt-3 text-center text-[14.5px]" style={{ color: colors.inkSoft }}>
          {document === "facture" ? "Toutes vos prochaines factures auront cette forme." : "Tous vos prochains devis auront cette forme."}
        </p>
      ) : null}

      {cause ? (
        <button
          type="button"
          data-atlas="tableau-reprendre"
          disabled={enCours}
          className="mt-6 flex h-[52px] w-full items-center justify-center rounded-full text-[16px] font-semibold"
          style={{ border: `1.5px solid ${colors.or}`, color: colors.or }}
          onClick={() => ranger(forme)}
        >
          {quitte ? "Remettre le tableau" : "Un tableau en cases"}
        </button>
      ) : (
        <>
          <RailDeChoix
            libelle="La partie du tableau"
            repere="tableau-parties"
            options={PARTIES_DE_LA_BANDE}
            valeur={partie}
            onChoix={(v) => {
              setPartie(v);
              setRefus(null);
            }}
            pareilles
            className="mt-6"
          />
          <p className="mt-4 text-[14.5px] leading-[1.45]" style={{ color: colors.inkSoft }}>
            Touchez un intitulé pour le réécrire. Tirez un trait pour élargir, la barre pour la hauteur.
          </p>

          <div ref={cadre} className="mt-4 overflow-x-auto" style={{ opacity: tvaRetiree ? 0.4 : 1 }}>
            <div
              data-atlas="tableau-bande"
              className="relative"
              style={{
                width: largeurEnPoints * k,
                height: HAUTEUR_DES_INTITULES + p.hauteur * k + 14,
                touchAction: "pan-y",
              }}
              onPointerMove={glisser}
              onPointerUp={lacher}
              onPointerCancel={lacher}
            >
              <div
                className="absolute inset-x-0 top-0"
                style={{
                  height: HAUTEUR_DES_INTITULES + p.hauteur * k,
                  border: `1px solid ${colors.ink}`,
                  backgroundColor: colors.card,
                }}
              />
              <div
                className="absolute inset-x-0"
                style={{
                  top: HAUTEUR_DES_INTITULES,
                  borderTop: `1px solid ${colors.ink}`,
                }}
              />
              {p.colonnes.map((c, i) => (
                <button
                  key={i}
                  type="button"
                  data-atlas={`tableau-intitule-${i}`}
                  disabled={tvaRetiree}
                  className="absolute top-0 flex items-center justify-center px-1 text-center text-[13px] font-semibold leading-tight"
                  style={{
                    left: bords[i],
                    width: c.largeur * k,
                    height: HAUTEUR_DES_INTITULES,
                    color: colors.ink,
                  }}
                  onClick={() => {
                    setRefus(null);
                    setOuverte({ i, titreAvant: c.titre });
                  }}
                >
                  {c.titre}
                </button>
              ))}
              {p.colonnes.map((c, i) => (
                <div
                  key={i}
                  data-atlas={`tableau-exemple-${i}`}
                  className="pointer-events-none absolute flex items-center overflow-hidden px-1"
                  style={{
                    left: bords[i],
                    top: HAUTEUR_DES_INTITULES,
                    width: c.largeur * k,
                    height: p.hauteur * k,
                    fontSize: Math.min(12, p.hauteur * k * 0.75),
                    color: colors.ink,
                  }}
                >
                  <span
                    className="w-full truncate"
                    style={{ textAlign: ALIGNEMENT_CSS[alignementDeLaDonnee(partie, c.donnee)] }}
                  >
                    {surLaPage ? exempleDeLaColonne(c, surLaPage.colonnes) : ""}
                  </span>
                </div>
              ))}
              {bords.slice(1, -1).map((x, i) => (
                <div
                  key={i}
                  data-atlas={`tableau-trait-${i}`}
                  role="separator"
                  aria-label={`Trait entre « ${p.colonnes[i].titre} » et « ${p.colonnes[i + 1].titre} »`}
                  className="absolute top-0 flex justify-center"
                  style={{
                    left: x - 12,
                    width: 24,
                    height: HAUTEUR_DES_INTITULES + p.hauteur * k,
                    cursor: "ew-resize",
                    touchAction: "none",
                  }}
                  onPointerDown={(e) => !tvaRetiree && poser(e, { sorte: "trait", i, x: e.clientX, depart: forme })}
                >
                  <div
                    style={{
                      width: 1,
                      height: "100%",
                      backgroundColor: colors.ink,
                    }}
                  />
                  <div
                    className="absolute rounded-full"
                    style={{
                      top: -6,
                      width: 12,
                      height: 12,
                      border: `2px solid ${colors.or}`,
                      backgroundColor: colors.card,
                    }}
                  />
                </div>
              ))}
              <div
                data-atlas="tableau-hauteur"
                role="separator"
                aria-label="La hauteur des rangées"
                className="absolute flex items-center justify-center"
                style={{
                  // Sous le doigt, au bord de ce qui se voit : un tableau plus
                  // large que l'écran défile, et sa barre ne doit pas partir avec.
                  left: Math.min(largeurEnPoints * k, largeurDeLaBande) - 60,
                  top: HAUTEUR_DES_INTITULES + p.hauteur * k - 8,
                  width: 48,
                  height: 22,
                  cursor: "ns-resize",
                  touchAction: "none",
                }}
                onPointerDown={(e) => !tvaRetiree && poser(e, { sorte: "hauteur", y: e.clientY, depart: forme })}
              >
                <div className="rounded-full" style={{ width: 36, height: 5, backgroundColor: colors.or }} />
              </div>
            </div>
          </div>

          {refus && !ouverte ? (
            <p data-atlas="tableau-refus" role="alert" className="mt-3 text-[14px]" style={{ color: colors.alert }}>
              {refus}
            </p>
          ) : null}

          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
            {!tvaRetiree ? (
              <button
                type="button"
                data-atlas="tableau-ajouter"
                className="text-[15px] font-semibold"
                style={{ color: colors.or }}
                onClick={() => suivre(ajouterUneColonne(forme, partie, document))}
              >
                Ajouter une {MOT_DE_LA_PARTIE[partie]}
              </button>
            ) : null}
            {partie === "tva" ? (
              <button
                type="button"
                data-atlas="tableau-tva"
                className="text-[15px] font-semibold"
                style={{ color: colors.or }}
                onClick={() => ranger(basculerLaTva(forme))}
              >
                {forme.tva.retiree ? "Remettre la case TVA" : "Retirer la case TVA"}
              </button>
            ) : null}
          </div>
        </>
      )}

      <div className="mt-8 flex flex-col gap-3">
        <Link
          // Sa flèche le ramène ici : « Toujours un retour » (sa règle du 24 décembre 2026).
          href={adresseDe("/reglages/documents/allure/placer", document, { depuis: "tableau" })}
          data-atlas="tableau-placer"
          className="flex h-[52px] items-center justify-center rounded-full text-[16px] font-semibold"
          style={{ border: `1.5px solid ${colors.or}`, color: colors.or }}
        >
          Placer le logo et les phrases
        </Link>
        {cause ? null : (
          <button
            type="button"
            data-atlas="tableau-cause"
            disabled={enCours}
            className="h-[44px] text-[16px] font-semibold"
            style={{ color: colors.ink }}
            onClick={garderLaFormeCause}
          >
            Garder la forme Cause
          </button>
        )}
      </div>

      <BarreEnregistrer
        aEcrire={aValider.length > 0}
        enCours={validation}
        libelle={motDeValider(aValider)}
        echec={echec}
        onEnregistrer={valider}
      />

      <BottomSheet open={ouverte !== null && colonne !== null} onBackdropClick={fermerLaFeuille}>
        {ouverte && colonne ? (
          <div data-atlas="tableau-feuille">
            <h2 className="text-[20px]" style={{ fontFamily: font.display }}>
              La {MOT_DE_LA_PARTIE[partie]}
            </h2>
            <label className="mt-4 block text-[14px]" style={{ color: colors.inkSoft }}>
              L’intitulé
              <input
                data-atlas="tableau-feuille-intitule"
                value={colonne.titre}
                maxLength={40}
                onChange={(e) => setForme(reecrire(forme, partie, ouverte.i, e.target.value))}
                className="mt-2 block h-[50px] w-full rounded-[14px] px-4 text-[17px]"
                style={{
                  border: `1.5px solid ${colors.or}`,
                  backgroundColor: colors.card,
                  color: colors.ink,
                }}
              />
            </label>
            {titreDeLAppliDeLaColonne && colonne.titre !== titreDeLAppliDeLaColonne ? (
              <button
                type="button"
                data-atlas="tableau-feuille-remettre"
                className="mt-3 text-[15px] font-semibold"
                style={{ color: colors.or }}
                onClick={() => ranger(remettreLeTitre(forme, partie, ouverte.i, document))}
              >
                Remettre « {titreDeLAppliDeLaColonne} »
              </button>
            ) : null}
            <p className="mt-5 text-[14px]" style={{ color: colors.inkSoft }}>
              Ce qu’elle montre
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {[
                ...DONNEES[document][partie].map((d) => ({
                  cle: d.cle as string | null,
                  nom: d.nom,
                })),
                { cle: null, nom: "Rien" },
              ].map((d) => (
                <button
                  key={d.cle ?? "rien"}
                  type="button"
                  data-atlas={`tableau-montre-${d.cle ?? "rien"}`}
                  aria-pressed={colonne.donnee === d.cle}
                  className="rounded-full px-3.5 py-2 text-[15px]"
                  style={puce(colonne.donnee === d.cle)}
                  onClick={() => suivre(montrerLaDonnee(forme, partie, ouverte.i, d.cle, situation))}
                >
                  {d.nom}
                  {d.cle === null ? <span className="ml-1.5 text-[13px]">case vide</span> : null}
                </button>
              ))}
            </div>
            {refus ? (
              <p data-atlas="tableau-feuille-refus" role="alert" className="mt-3 text-[14px]" style={{ color: colors.alert }}>
                {refus}
              </p>
            ) : null}
            <button
              type="button"
              data-atlas="tableau-feuille-ok"
              className="atlas-plein mt-6 h-[52px] w-full rounded-full text-[16px] font-semibold"
              style={{ backgroundColor: colors.plein, color: surPlein }}
              onClick={fermerLaFeuille}
            >
              OK
            </button>
            <button
              type="button"
              data-atlas="tableau-feuille-retirer"
              className="mt-3 h-[44px] w-full text-[16px] font-semibold"
              style={{ color: colors.alert }}
              onClick={() => {
                const g = retirerLaColonne(forme, partie, ouverte.i, situation);
                if ("refus" in g) {
                  setRefus(g.refus);
                  return;
                }
                setOuverte(null);
                ranger(g.forme);
              }}
            >
              Retirer la {MOT_DE_LA_PARTIE[partie]}
            </button>
          </div>
        ) : null}
      </BottomSheet>
    </div>
  );
}
