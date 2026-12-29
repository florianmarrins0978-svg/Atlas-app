"use client";

import { useRef, useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import CarteChoix from "@/components/atlas/reglages/CarteChoix";
import { colors, font, voile } from "@/lib/design-tokens";
import {
  ALLURE_PAR_DEFAUT,
  estLAllureParDefaut,
  ACCEPT_LOGO,
  TEINTES_ACCENT,
  TEINTES_FOND,
  TYPOGRAPHIES,
  type Allure,
} from "@/lib/allure-documents";
import { ecrireNumero } from "@/lib/numero-documents";
import { ACCEPT_PHOTOS_OU_PDF } from "@/lib/exif";
import { logoPret } from "@/components/atlas/logo-pret";
import { logoEnPng, preparerLeDocument } from "@/components/atlas/photo-du-devis";
import SaPageLue from "@/components/atlas/reglages/SaPageLue";
import { decouperLeLogo, joindreLaPage, type CadreDeLaPage } from "@/lib/logo-de-la-photo";
import { LOGOS_AU_PLUS } from "@/lib/places-du-papier";
import { situationOrdinaire } from "@/lib/tableau-en-cases";
import {
  adresseDe,
  factureCommeLeDevis,
  formeImprimee,
  motDeValider,
  tableauDeDepart,
  type AlluresMontrees,
  type DocumentHabille,
} from "@/lib/reglages-du-papier";
import { retoucherLAdresse } from "@/components/atlas/journal-navigateur";
import BarreEnregistrer from "@/components/atlas/BarreEnregistrer";
import RailDeChoix from "@/components/atlas/RailDeChoix";
import Interrupteur from "@/components/atlas/Interrupteur";
import {
  ajouterLogoAction,
  basculerFondAction,
  changerFondAction,
  changerLogoAction,
  fondSurMonLogoAction,
  majAllureAction,
  formeDuDevisPourLaFactureAction,
  memeChosePourLaFactureAction,
  prendreLeLogoDeLaPhotoAction,
  reglerLaFormeAction,
  reprendreAllurePhotoAction,
  retirerLogoAction,
  validerLesAlluresAction,
  type EtatDesAllures,
} from "../actions";
import PastilleAjout from "@/components/atlas/PastilleAjout";
import Paquet from "@/components/atlas/reglages/Paquet";
import PlageTon, { teintesDuTon } from "@/components/atlas/reglages/PlageTon";
import { Couleur } from "@/components/atlas/Couleur";
import { EXEMPLE_NUMERO, Feuille, ombrePapier } from "../pieces";
import Picto from "@/components/atlas/reglages/Picto";

/**
 * « L'ALLURE DE MES DEVIS » — sa demande du 23 août 2026.
 *
 * *« Il faudrait que l'utilisateur puisse avoir un endroit dédié à la
 * modification de son devis. S'il veut rajouter son logo, changer la
 * typographie, changer le fond de page. »*
 *
 * **Ici, et pas dans une rubrique à part** : sa réponse B devant la planche
 * `appli/allure-de-mes-devis.html`. Le découpage du 7 septembre 2026 ne l'en
 * sort pas : cet écran vit SOUS « Devis & factures ». **Le devis et la facture
 * seulement** : la feuille de chantier est interne, et il ne l'a pas demandée.
 *
 * **Le devis et la facture ont chacun la leur, et « Valider » les applique**
 * (sa demande du 22 décembre 2026, planche
 * `appli/soignee/la-meme-chose-pour-la-facture.html`). Chaque geste s'écrit
 * tout de suite dans un brouillon, gardé en base : fermer le téléphone ne perd
 * rien, et l'allure d'aucun document ne change avant son « Valider ». Les
 * mentions lues sur une photo du devis, elles, s'écrivent aussitôt
 * (`reprendreAllureLue`) : elles vivent dans « Ce qui s'imprime ».
 *
 * **Rangée d'après la planche des Réglages soignés** (26 octobre 2026) : les
 * deux photos côte à côte, chacune sa couleur ; les polices écrites dans leur
 * police ; les couleurs en pastilles, le nom de celle prise écrit au-dessus.
 * Le libellé « L'allure de la page » au-dessus de l'aperçu est parti : la
 * feuille se reconnaît seule.
 */

/**
 * Les `@font-face` des familles retenues, écrits DEPUIS la liste, jamais à la
 * main.
 *
 * Une famille ajoutée à `TYPOGRAPHIES` doit s'afficher sans qu'on y pense :
 * une seconde liste ici finirait par en oublier une, et le patron aurait un
 * choix qui ne montre rien.
 */
const FACES = TYPOGRAPHIES.flatMap((t) =>
  t.famille && t.fichiers
    ? [
        `@font-face{font-family:"${t.famille}";font-weight:400;font-display:swap;src:url("/api/polices/${t.fichiers.normal}") format("truetype")}`,
        `@font-face{font-family:"${t.famille}";font-weight:700;font-display:swap;src:url("/api/polices/${t.fichiers.gras}") format("truetype")}`,
      ]
    : []
).join("");

/** Les deux gestes de la photo : le même calcul, deux mots et deux tons. */
const PHOTOS = [
  { quoi: "devis", libelle: "Photographier mon devis", ton: "bleu" },
  { quoi: "facture", libelle: "Photographier ma facture", ton: "vert" },
] as const;

const DOCUMENTS = [
  { valeur: "devis", repere: "allure-document-devis", contenu: "Devis" },
  { valeur: "facture", repere: "allure-document-facture", contenu: "Facture" },
] as const;

export default function AllureClient({
  alluresInitiales,
  documentInitial,
  entrepriseNom,
  formatNumero,
  regimeTva,
}: {
  /** Ses deux documents, tels qu'il les règle, et ceux qui attendent « Valider ». */
  alluresInitiales: AlluresMontrees;
  documentInitial: DocumentHabille;
  entrepriseNom: string;
  /** Le format de ses numéros : l'aperçu le montre à droite du titre. */
  formatNumero: string | null;
  /** Son régime de TVA : ce que le tableau de l'appli et l'aperçu en cases montrent d'une pièce ordinaire. */
  regimeTva: "assujettie" | "franchise" | null | undefined;
}) {
  // Les deux documents, tels que chaque geste les rend RELUS en base.
  const [etat, setEtat] = useState<AlluresMontrees>(alluresInitiales);
  const [quoi, setQuoi] = useState<DocumentHabille>(documentInitial);
  const { allure, logos, places, fond: fondCle } = etat.reglages[quoi];
  const situation = situationOrdinaire(regimeTva, quoi);
  // Son tableau : la forme Cause, celui du devis (la facture seule), ou le
  // sien. « Comme le devis » se montre même quand le devis est à la forme
  // Cause : c'est ce que la facture fait tant qu'il n'a rien choisi, et
  // « Forme Cause » doit pouvoir l'en détacher (la revue du 28 décembre 2026).
  const avecCommeLeDevis = quoi === "facture";
  const choixDuTableau: "cause" | "devis" | "sienne" =
    etat.reglages[quoi].forme !== null ? "sienne" : etat.reglages[quoi].formeDuDevis ? "devis" : "cause";
  // Un seul champ de fichier pour tous les gestes : celui qui l'ouvre dit ce
  // que l'image deviendra. Par défaut, un logo de plus.
  const cible = useRef<{ geste: "ajouter" } | { geste: "changer"; id: string | null } | { geste: "fond" }>({
    geste: "ajouter",
  });
  const [refus, setRefus] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();
  // « Valider » a la sienne : toucher une couleur ne dit pas « Enregistré » sur la barre.
  const [validation, demarrerLaValidation] = useTransition();
  const [echec, setEchec] = useState<string | null>(null);
  /** Le dernier geste envoyé : la réponse d'un geste dépassé ne remet pas la couleur d'avant. */
  const dernierGeste = useRef(0);
  const choixImage = useRef<HTMLInputElement | null>(null);
  const choixPhoto = useRef<HTMLInputElement | null>(null);
  // Le geste qui a ouvert le choix de la photo : c'est lui qui dit « Lecture… ».
  const photoVoulue = useRef<DocumentHabille>("devis");
  const [lecture, setLecture] = useState<DocumentHabille | null>(null);
  const router = useRouter();

  // ── Reprendre l'allure d'un document PHOTOGRAPHIÉ, sa demande du 25 août ──
  // Ce que la photo a repris (couleurs, police, mentions) et ce qu'elle n'a pas
  // su faire (réserve). Le même geste, la même transition que le réglage à la
  // main juste dessous : photographier n'est qu'une autre façon de le remplir.
  const [reprise, setReprise] = useState<{ repris: string[]; reserve: string | null } | null>(null);
  // Sa page, avec ce que la lecture y a trouvé encadré (l'étape « Lu » de sa
  // planche du 27 décembre 2026).
  const [lue, setLue] = useState<React.ComponentProps<typeof SaPageLue> | null>(null);
  // Le logo découpé de la photo, PROPOSÉ (sa planche du 16 décembre 2026) :
  // rien ne remplace le sien sans « Prendre ce logo ». `cadre` est sa place sur
  // la page, `fond` celle du fond de page qui le reprend.
  const [propose, setPropose] = useState<{
    /** Le document photographié : c'est lui qui reçoit le logo, quel que soit l'onglet. */
    document: DocumentHabille;
    url: string;
    fichier: File;
    cadre: CadreDeLaPage;
    fond: CadreDeLaPage | null;
  } | null>(null);

  /** L'autre onglet. L'adresse le retient : « Placer mon logo » y ramène. */
  function montrer(document: DocumentHabille) {
    setQuoi(document);
    retoucherLAdresse(adresseDe("/reglages/documents/allure", document));
  }

  /** Un geste sur un document, et les deux documents qu'il rend. */
  async function suivre(geste: () => Promise<EtatDesAllures>): Promise<boolean> {
    const numero = ++dernierGeste.current;
    const r = await geste();
    if (!r.ok) {
      setRefus(r.raison);
      return false;
    }
    setRefus(null);
    if (numero === dernierGeste.current) setEtat({ reglages: r.reglages, aValider: r.aValider });
    return true;
  }

  function oublierLaProposition() {
    if (propose) URL.revokeObjectURL(propose.url);
    setPropose(null);
  }

  function reprendrePhoto(f: File) {
    setRefus(null);
    setReprise(null);
    oublierLaProposition();
    if (lue) URL.revokeObjectURL(lue.url);
    setLue(null);
    const document = photoVoulue.current;
    setLecture(document);
    demarrer(async () => {
      // La page part, remise droite : c'est sur ELLE que le cadre du logo sera
      // lu, puis découpé (`photo-du-devis.ts`).
      const prepare = await preparerLeDocument(f);
      const formulaire = new FormData();
      formulaire.append("fichier", prepare.envoi);
      formulaire.append("document", document);
      if (prepare.montree) joindreLaPage(formulaire, prepare.montree);
      const r = await reprendreAllurePhotoAction(formulaire);
      setLecture(null);
      if (!r.ok) {
        setRefus(r.raison);
        return;
      }
      // On affiche ce que la base porte, jamais ce que la photo a cru voir :
      // c'est ce qui s'imprimera.
      setEtat({ reglages: r.reglages, aValider: r.aValider });
      montrer(document);
      const decoupe = r.logo && prepare.page ? decouperLeLogo(prepare.page, r.logo) : null;
      const png = decoupe && (await logoEnPng(decoupe));
      if (decoupe && png) setPropose({ document, url: URL.createObjectURL(png), fichier: png, cadre: decoupe.cadre, fond: r.fondDeLaPage });
      // Les cadres sont lus sur la page préparée : c'est elle qui les montre.
      const montree = prepare.montree;
      if (montree && r.cadres.length) setLue({ document, url: URL.createObjectURL(montree.fichier), largeur: montree.largeur, hauteur: montree.hauteur, cadres: r.cadres });
      // Un logo vu mais pas découpé se dit : il le chercherait sinon.
      const manque = r.logo && !png ? "Le logo n’a pas pu être découpé de cette photo, ajoutez-le à la main." : null;
      // **Les mentions relues, elles, ne sont plus affichées ICI** : elles
      // vivent dans « Ce qui s'imprime » depuis le découpage. L'action les a
      // écrites en base, et la réserve ci-dessous dit ce que la photo n'a pas
      // su faire : c'est tout ce que cet écran a le droit d'en montrer.
      setReprise({ repris: r.repris, reserve: [r.reserve, manque].filter((m) => m !== null).join(" ") || null });
    });
  }

  /** « Prendre ce logo » : le sien remplacé, à la place de la photo, et son fond de page. */
  function prendreLeLogo() {
    const p = propose;
    if (!p) return;
    setRefus(null);
    demarrer(async () => {
      // La porte de tout logo : la même que « Changer ».
      const pret = await logoPret(p.fichier);
      if (!pret.ok) {
        setRefus(pret.raison);
        return;
      }
      const formulaire = new FormData();
      formulaire.append("fichier", pret.logo);
      formulaire.append("document", p.document);
      formulaire.append("cadre", p.cadre.join(","));
      if (p.fond) formulaire.append("fond", p.fond.join(","));
      if (!(await suivre(() => prendreLeLogoDeLaPhotoAction(formulaire)))) return;
      montrer(p.document);
      oublierLaProposition();
      const pris = ["votre logo", "sa place", ...(p.fond ? ["le fond de page"] : [])];
      setReprise((avant) => avant && { ...avant, repris: [...pris, ...avant.repris] });
    });
  }

  /** « Garder le mien » : rien ne bouge, et c'est dit. */
  function garderLeMien() {
    oublierLaProposition();
    setReprise((avant) => avant && { ...avant, reserve: ["Votre logo reste.", avant.reserve].filter((m) => m !== null).join(" ") });
  }

  // Le fond porte l'image qu'il lui a donnée, sinon son logo.
  const imageDuFond = fondCle ?? logos.find((l) => l.id === null)?.cle ?? null;

  function ouvrirLeChoix(voulu: typeof cible.current) {
    cible.current = voulu;
    choixImage.current?.click();
  }

  function poserAllure(partiel: Partial<Allure>) {
    const prochaine = { ...allure, ...partiel };
    // La feuille suit le doigt ; la réponse montre ensuite ce que la base
    // porte : une couleur mal formée y est retombée sur le défaut.
    const peindre = (a: Allure) =>
      setEtat((avant) => ({ ...avant, reglages: { ...avant.reglages, [quoi]: { ...avant.reglages[quoi], allure: a } } }));
    peindre(prochaine);
    demarrer(async () => {
      if (!(await suivre(() => majAllureAction(quoi, prochaine)))) peindre(allure);
    });
  }

  function valider() {
    setEchec(null);
    demarrerLaValidation(async () => {
      const r = await validerLesAlluresAction();
      if (r.ok) setEtat({ reglages: r.reglages, aValider: r.aValider });
      else setEchec(r.raison);
    });
  }

  return (
    <div className={etat.aValider.length > 0 || validation ? "pb-40" : "pb-10"}>
      {/* **Les vraies polices, servies depuis les fichiers du PDF.** Sans elles,
          ce choix est un mensonge : le navigateur ne connaît aucune des
          familles, et « Merriweather » s'afficherait en Georgia. Vu à la
          capture le 24 août 2026, jamais par un test. */}
      <style>{FACES}</style>

      <p className="mx-6 mt-4 text-[14.5px] leading-[1.45]" style={{ color: colors.inkSoft }}>
        Votre devis et votre facture ont chacun la leur. La feuille de chantier, elle, ne change pas : personne
        d&apos;autre que vous ne la lit.
      </p>

      {/* ── PHOTOGRAPHIER UN DEVIS, sa demande du 25 août 2026 ──────────────
          *« faut que l'utilisateur puisse prendre la photo de son devis […]
          pareil pour sa facture »*, après *« on comprend rien, trop compliqué
          pour modifier »*. Dessiné d'abord (`appli/photographier-mon-devis.html`)
          et tranché ainsi : la photo reprend l'ALLURE (couleurs, police) et les
          MENTIONS, jamais les lignes ni les prix. Le logo, depuis sa planche
          du 16 décembre 2026, se propose et ne se pose qu'à son geste.

          **La photo d'abord, le réglage à la main dessous** : son choix devant
          la question du 25 août. Un seul champ, sans `capture` : le navigateur
          offre alors l'appareil photo OU la photothèque, son devis est parfois
          déjà une image dans sa galerie.

          **Et un PDF** (sa demande du 8 décembre 2026) : *« pouvoir importer en
          PDF et pouvoir aller dans Fichiers »*. Le PDF dans la liste est ce qui
          ouvre « Fichiers » sur son téléphone. */}
      <input
        ref={choixPhoto}
        type="file"
        accept={ACCEPT_PHOTOS_OU_PDF}
        className="hidden"
        data-atlas="photo-fichier"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) reprendrePhoto(f);
        }}
      />
      {/* Deux gestes côte à côte, un pour chaque document, chacun sa couleur
          (sa planche). La lecture est la même : ce sont ses mots qui changent,
          pas le calcul. */}
      <div className="mx-[22px] mt-4 grid grid-cols-2 gap-2.5">
        {PHOTOS.map((p) => (
          <button
            key={p.quoi}
            type="button"
            data-atlas={`photo-${p.quoi}`}
            disabled={enCours}
            onClick={() => {
              photoVoulue.current = p.quoi;
              choixPhoto.current?.click();
            }}
            className="flex min-h-[92px] flex-col items-center justify-center gap-1.5 rounded-full px-5 py-3 text-center text-[15px] font-semibold leading-[1.25]"
            style={{
              backgroundColor: teintesDuTon(p.ton).fond,
              color: teintesDuTon(p.ton).texte,
              opacity: enCours ? 0.6 : 1,
            }}
          >
            <Picto nom="photo" taille={22} />
            <span>{lecture === p.quoi ? "Lecture…" : p.libelle}</span>
          </button>
        ))}
      </div>
      <p className="mx-6 mt-2.5 text-[14px] leading-[1.45]" style={{ color: colors.inkSoft }}>
        Le logo, les couleurs, la police et le tableau. Les mentions, du devis seulement. Ni les lignes, ni les prix.
      </p>

      {reprise && (
        <div data-atlas="photo-repris" role="status" className="mx-[22px] mt-2.5">
          <PlageTon ton={reprise.repris.length > 0 ? "vert" : "ambre"}>
            {reprise.repris.length > 0
              ? `Repris : ${reprise.repris.join(", ")}.`
              : "Rien n'a pu être repris de cette photo."}
            {reprise.reserve && <span className="mt-1 block text-[14px]">{reprise.reserve}</span>}
          </PlageTon>
        </div>
      )}

      {lue && <SaPageLue {...lue} />}

      {/* Le logo de la photo, sous « Repris », avec ses deux gestes recopiés de
          la ligne de « Mon logo » (sa planche du 16 décembre 2026). « Garder
          le mien » ne se montre que s'il en a un. */}
      {propose && (
        <div data-atlas="photo-logo" className="mx-[22px] mt-2.5 flex flex-wrap items-center gap-3">
          <span
            data-atlas="photo-logo-case"
            className="flex h-20 w-32 flex-none items-center justify-center overflow-hidden rounded-[10px] text-[13px]"
            style={{ backgroundColor: colors.cream, color: colors.inkSoft, boxShadow: `inset 0 0 0 1px ${colors.line}` }}
          >
            <Image
              src={propose.url}
              alt="Le logo de la photo"
              width={128}
              height={80}
              unoptimized
              className="h-full w-full object-contain p-1.5"
            />
          </span>
          <span className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              data-atlas="photo-logo-prendre"
              disabled={enCours}
              onClick={prendreLeLogo}
              className="min-h-[44px] rounded-full px-4 text-[15px] font-semibold"
              style={{ color: colors.or, boxShadow: `inset 0 0 0 1.5px ${voile(colors.or, 0.7)}` }}
            >
              Prendre ce logo
            </button>
            {etat.reglages[propose.document].logos.some((l) => l.id === null) && (
              <button
                type="button"
                data-atlas="photo-logo-garder"
                disabled={enCours}
                onClick={garderLeMien}
                className="min-h-[44px] rounded-full px-3 text-[16px] font-semibold"
                style={{ color: colors.ink }}
              >
                Garder le mien
              </button>
            )}
          </span>
        </div>
      )}

      {refus && (
        <p
          role="alert"
          data-atlas="allure-refus"
          className="mx-6 mt-2.5 text-[14.5px] leading-[1.4]"
          style={{ color: colors.alert }}
        >
          {refus}
        </p>
      )}

      {/* ── L'APERÇU EN TÊTE, ET IL RESTE COLLÉ, sa proposition B, 24 août 2026
          ────────────────────────────────────────────────────────────────────
          *« Lorsque je modifie mon devis, je suis obligé de descendre pour
          voir les modifications. »* Trois rangements lui ont été dessinés
          (planche 96, `appli/allure-mieux-rangee.html`), et il a répondu
          **« la B »**.

          **Pourquoi COLLÉ et pas seulement remonté** (la proposition A, qu'il
          n'a pas retenue) : posé en tête sans collage, l'aperçu se voit en
          arrivant puis ressort de l'écran dès qu'on descend aux polices. La
          moitié du problème seulement, et la planche le mesurait.

          **`sticky` et non `fixed`** : la feuille suit tant que CET écran est
          à l'écran. Fixée, elle recouvrirait le bas de page.

          **Il reste collé même après le découpage du 7 septembre 2026.** On
          aurait pu croire l'aperçu inutile sur un écran devenu court : il ne
          l'est pas, dix-huit polices et deux nuanciers font plus d'un
          écran de téléphone, et c'est justement en descendant qu'on a besoin
          de voir ce qu'on change. */}
      <div
        data-atlas="allure-apercu-colle"
        className="sticky top-0 z-10 mt-[18px] px-[22px] pb-3.5 pt-3"
        // **Une ombre courte sous le bord**, et rien de plus : sans elle, les
        // pastilles qui défilent semblent s'effacer au milieu de nulle part.
        // `voile` la fait suivre l'encre de la charte (`CLAUDE.md` §3).
        style={{ backgroundColor: colors.cream, boxShadow: `0 10px 14px -14px ${voile(colors.ink, 0.6)}` }}
      >
        {/* **Un aperçu d'APPARENCE, et rien d'autre.** Il ne porte aucun
            montant calculé, aucune condition : ce serait une seconde écriture
            du devis, qui finirait par ne plus dire ce que le PDF dit. */}
        <RailDeChoix
          libelle="Le document réglé"
          repere="allure-document"
          className="mb-2.5"
          pareilles
          options={DOCUMENTS}
          valeur={quoi}
          onChoix={montrer}
        />
        {/* **Elle ne prend jamais l'écran entier.** Deux logos et un texte la
            grandissent ; avec les onglets au-dessus et « Valider » en bas, un
            petit téléphone ne montrait plus un seul réglage. Il en reste
            toujours deux cents pixels : 66 d'onglets, 14 de marge, 85 de
            « Valider ». C'est le bas de l'exemple qui se coupe, jamais son haut. */}
        <div
          className="overflow-hidden rounded-[8px]"
          style={{ maxHeight: "max(170px, calc(100svh - var(--atlas-barre) - 365px))", boxShadow: ombrePapier }}
        >
          <Feuille
            document={quoi}
            allure={allure}
            logos={logos}
            places={places}
            fond={fondCle}
            nom={entrepriseNom}
            numero={ecrireNumero(formatNumero, quoi, EXEMPLE_NUMERO)}
            forme={formeImprimee(etat.reglages, quoi)}
            situation={situation}
          />
        </div>
      </div>

      {/* Le bouton demandé, toujours du devis vers la facture. Pareils, il n'a
          plus rien à faire : il le dit. */}
      {factureCommeLeDevis(etat.reglages.devis, etat.reglages.facture) ? (
        <p
          data-atlas="allure-pareils"
          className="mx-6 mt-[18px] flex min-h-[44px] items-center justify-center gap-2 text-[14.5px]"
          style={{ color: colors.inkSoft }}
        >
          <span style={{ color: colors.carteVertTexte }}>
            <Picto nom="coche" taille={18} epaisseur={2.2} />
          </span>
          Le devis et la facture sont pareils
        </p>
      ) : (
        <div className="mx-[22px] mt-[18px]">
          <button
            type="button"
            data-atlas="allure-meme-chose"
            disabled={enCours}
            onClick={() =>
              demarrer(async () => {
                if (await suivre(memeChosePourLaFactureAction)) montrer("facture");
              })
            }
            className="min-h-[52px] w-full rounded-full text-[16px] font-semibold"
            style={{ color: colors.or, boxShadow: `inset 0 0 0 1.5px ${voile(colors.or, 0.7)}` }}
          >
            {quoi === "devis" ? "La même chose pour la facture" : "La même chose que le devis"}
          </button>
        </div>
      )}

      {/* Sa planche du 27 décembre 2026 : la forme Cause, ou un tableau en
          cases qu'il règle sur « Votre tableau ». La facture, sa A et sa B du
          28 décembre (« Pour la facture faut mettre à la fois la A et la B ») :
          comme le devis, un seul tableau à régler, ou le sien. */}
      <Paquet titre="Le tableau" sansPlage>
        <div className={`grid gap-2.5 ${avecCommeLeDevis ? "grid-cols-3" : "grid-cols-2"}`}>
          <CarteChoix
            dataAtlas="forme-cause"
            pris={choixDuTableau === "cause"}
            titre="Forme Cause"
            detail="Votre logo et vos phrases dessus."
            onChoix={() => {
              if (choixDuTableau === "cause") return;
              demarrer(async () => void (await suivre(() => reglerLaFormeAction(null, quoi))));
            }}
          />
          {avecCommeLeDevis && (
            <CarteChoix
              dataAtlas="forme-comme-le-devis"
              pris={choixDuTableau === "devis"}
              titre="Comme le devis"
              detail="Elle suit le devis."
              onChoix={() => {
                if (choixDuTableau === "devis") return;
                demarrer(async () => void (await suivre(formeDuDevisPourLaFactureAction)));
              }}
            />
          )}
          <CarteChoix
            dataAtlas="forme-tableau"
            pris={choixDuTableau === "sienne"}
            titre="Un tableau en cases"
            detail="Vos colonnes, à vos mesures."
            onChoix={() =>
              demarrer(async () => {
                // Le sien s'il l'a quitté, sinon celui de son devis pour la
                // facture, sinon celui de l'appli, tout prêt (`tableauDeDepart`).
                if (choixDuTableau !== "sienne" && !(await suivre(() => reglerLaFormeAction(tableauDeDepart(etat.reglages, situation), quoi))))
                  return;
                router.push(adresseDe("/reglages/documents/allure/tableau", quoi));
              })
            }
          />
        </div>
      </Paquet>

      <Paquet titre="Mon logo">
        <div className="py-[18px]">
          <input
            ref={choixImage}
            type="file"
            accept={ACCEPT_LOGO}
            className="hidden"
            data-atlas="logo-fichier"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              const voulu = cible.current;
              cible.current = { geste: "ajouter" };
              if (!f) return;
              setRefus(null);
              demarrer(async () => {
                // **Refusé ici avec la MÊME fonction que le serveur**
                // (`logoPret`, qui peint aussi un PDF en PNG). Le laisser
                // partir pour se le voir refuser après le téléversement lui
                // ferait attendre pour rien, sur un forfait de chantier.
                const pret = await logoPret(f);
                if (!pret.ok) {
                  setRefus(pret.raison);
                  return;
                }
                const formulaire = new FormData();
                formulaire.append("fichier", pret.logo);
                formulaire.append("document", quoi);
                if (voulu.geste === "changer" && voulu.id) formulaire.append("logo", voulu.id);
                await suivre(() =>
                  voulu.geste === "fond"
                    ? changerFondAction(formulaire)
                    : voulu.geste === "changer"
                      ? changerLogoAction(formulaire)
                      : ajouterLogoAction(formulaire)
                );
              });
            }}
          />
          {/* Sa demande du 9 décembre 2026 : *« faut aussi la possibilité
              d'ajouter plusieurs logo »*. Une ligne par logo, celle d'avant
              recopiée ; le lecteur d'écran entend lequel dès qu'il y en a
              plusieurs (sa planche, `appli/logo-a-sa-place.html`). */}
          {logos.map((l, rang) => (
            <div key={l.id ?? "sien"} className={`flex flex-wrap items-center gap-3 ${rang > 0 ? "mt-3" : ""}`}>
              <span
                data-atlas="logo-case"
                className="flex h-16 w-16 flex-none items-center justify-center overflow-hidden rounded-[10px] text-[13px]"
                style={{ backgroundColor: colors.cream, color: colors.inkSoft, boxShadow: `inset 0 0 0 1px ${colors.line}` }}
              >
                <Image
                  src={`/api/fichiers/${l.cle}`}
                  alt="Votre logo"
                  width={64}
                  height={64}
                  unoptimized
                  className="h-full w-full object-contain"
                />
              </span>
              <span className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  data-atlas="logo-choisir"
                  aria-label={logos.length > 1 ? `Changer le logo ${rang + 1}` : undefined}
                  disabled={enCours}
                  onClick={() => ouvrirLeChoix({ geste: "changer", id: l.id })}
                  className="min-h-[44px] rounded-full px-4 text-[15px] font-semibold"
                  style={{ color: colors.or, boxShadow: `inset 0 0 0 1.5px ${voile(colors.or, 0.7)}` }}
                >
                  Changer
                </button>
                <button
                  type="button"
                  data-atlas="logo-retirer"
                  aria-label={logos.length > 1 ? `Retirer le logo ${rang + 1}` : undefined}
                  disabled={enCours}
                  onClick={() => demarrer(async () => void (await suivre(() => retirerLogoAction(quoi, l.id))))}
                  className="min-h-[44px] rounded-full px-3 text-[16px] font-semibold"
                  style={{ color: colors.ink }}
                >
                  Retirer
                </button>
              </span>
            </div>
          ))}
          {logos.length < LOGOS_AU_PLUS ? (
            <div className={logos.length > 0 ? "mt-3.5" : undefined}>
              <PastilleAjout
                plus
                libelle="Ajouter un logo"
                repere="logo-ajouter"
                eteinte={enCours}
                onClick={() => ouvrirLeChoix({ geste: "ajouter" })}
              />
            </div>
          ) : (
            <p data-atlas="logo-assez" className="mt-3.5 text-[14px]" style={{ color: colors.inkSoft }}>
              Quatre logos au plus.
            </p>
          )}
          {/* « En fond de page » (sa planche du 8 décembre 2026) : son logo
              derrière tout le document, ou une image à lui. */}
          <div
            className="mt-3 flex min-h-[60px] items-center justify-between gap-3.5"
            style={{ boxShadow: `inset 0 1px 0 ${colors.lineSoft}` }}
          >
            <span className="text-[16px]">En fond de page</span>
            <Interrupteur
              actif={!!places?.fond?.visible}
              libelle="Le fond de page"
              repere="fond-de-page"
              enCours={enCours}
              onChange={(visible) => demarrer(async () => void (await suivre(() => basculerFondAction(quoi, visible))))}
            />
          </div>
          {places?.fond?.visible && (
            <div className="flex flex-wrap items-center gap-3 pb-3">
              <span
                className="flex h-16 w-16 flex-none items-center justify-center overflow-hidden rounded-[10px]"
                style={{ backgroundColor: colors.cream, boxShadow: `inset 0 0 0 1px ${colors.line}` }}
              >
                {imageDuFond && (
                  <Image
                    src={`/api/fichiers/${imageDuFond}`}
                    alt="L'image du fond"
                    width={64}
                    height={64}
                    unoptimized
                    className="h-full w-full object-contain"
                  />
                )}
              </span>
              <span className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  data-atlas="fond-changer"
                  aria-label="Changer l'image du fond"
                  disabled={enCours}
                  onClick={() => ouvrirLeChoix({ geste: "fond" })}
                  className="min-h-[44px] rounded-full px-4 text-[15px] font-semibold"
                  style={{ color: colors.or, boxShadow: `inset 0 0 0 1.5px ${voile(colors.or, 0.7)}` }}
                >
                  Changer
                </button>
                {fondCle && logos.some((l) => l.id === null) && (
                  <button
                    type="button"
                    data-atlas="fond-mon-logo"
                    aria-label="Reprendre mon logo pour le fond"
                    disabled={enCours}
                    onClick={() => demarrer(async () => void (await suivre(() => fondSurMonLogoAction(quoi))))}
                    className="min-h-[44px] rounded-full px-3 text-[16px] font-semibold"
                    style={{ color: colors.ink }}
                  >
                    Mon logo
                  </button>
                )}
              </span>
            </div>
          )}
          {/* Sa planche du 8 décembre 2026 : il le place lui-même, sur la vraie
              page, avec son texte et son fond. « En haut à gauche » n'est donc
              plus une règle à lui dire. */}
          <Link
            href={adresseDe("/reglages/documents/allure/placer", quoi)}
            data-atlas="logo-placer"
            className="mt-1.5 flex min-h-[48px] w-full items-center justify-center rounded-full text-[15px] font-semibold"
            style={{ color: colors.or, boxShadow: `inset 0 0 0 1.5px ${voile(colors.or, 0.7)}` }}
          >
            Placer sur la page
          </Link>
          <p className="mt-2.5 text-[14px] leading-[1.45]" style={{ color: colors.inkSoft }}>
            PNG ou JPEG, 1,5 Mo au plus.
          </p>
        </div>
      </Paquet>

      <Paquet titre="Typographie" sansPlage>
        <div className="grid grid-cols-2 gap-2.5">
          {TYPOGRAPHIES.map((t) => {
            const choisie = allure.typographie === t.clef;
            return (
              // **Le nom s'écrit DANS la police qu'il nomme** : une liste de
              // noms en linéale ne montre rien de ce qu'on choisit, et c'est la
              // seule chose qu'il regarde ici.
              <CarteChoix
                key={t.clef}
                dataAtlas={`typo-${t.clef}`}
                pris={choisie}
                onChoix={() => poserAllure({ typographie: t.clef })}
                titre={t.nom}
                police={t.pileCss ?? font.body}
                detail={t.clef === ALLURE_PAR_DEFAUT.typographie ? `${t.dit}, par défaut` : t.dit}
              />
            );
          })}
        </div>
      </Paquet>

      <Paquet titre="Fond de page">
        <div className="py-[18px]">
          <Couleur
            allure="soignee"
            titre="Fond de page"
            valeur={allure.fond}
            clef="fond"
            aide="N'importe quelle couleur. Un fond sombre éclaircit le texte tout seul."
            // **Les raccourcis viennent de la liste nommée** (`TEINTES_FOND`), dont
            // le premier est le défaut, jamais un hexa retapé.
            rapides={TEINTES_FOND.map((t) => [t.teinte, t.nom])}
            onChoisir={(v) => poserAllure({ fond: v })}
          />
        </div>
      </Paquet>

      <Paquet titre="Couleur d'accent">
        <div className="py-[18px]">
          <Couleur
            allure="soignee"
            titre="Couleur d'accent"
            valeur={allure.accent}
            clef="accent"
            // **CETTE PHRASE A PROMIS DEUX FOIS CE QUE LE PDF NE FAIT PAS.** Le
            // total d'abord (corrigé le 7 septembre 2026), puis « le trait sous
            // le titre » : `document-commun.ts` le trace à l'encre claire. Seuls
            // les intitulés « Client » et « Lieu des travaux » et la remise
            // prennent l'accent (`titrePartie`) ; « Émetteur » n'est plus
            // imprimé depuis le 25 août 2026, et l'aide l'a promis jusqu'au
            // 17 décembre. Une aide qui annonce ce que le document ne fait pas
            // se paie à la première capture : il change l'accent, regarde son
            // devis, et croit à une panne (sa planche du 26 octobre 2026).
            aide="Les intitulés « Client » et « Lieu des travaux », et la remise quand il y en a une."
            rapides={TEINTES_ACCENT.map((t) => [t.teinte, t.nom])}
            onChoisir={(v) => poserAllure({ accent: v })}
          />
        </div>
      </Paquet>

      {!estLAllureParDefaut(allure) && (
        <div className="mx-[22px] mt-[18px]">
          <button
            type="button"
            data-atlas="allure-defaut"
            onClick={() => poserAllure({ ...ALLURE_PAR_DEFAUT })}
            className="min-h-[52px] w-full rounded-full text-[16px] font-semibold"
            style={{ color: colors.ink, boxShadow: `inset 0 0 0 1.5px ${colors.line}` }}
          >
            Revenir aux réglages d&apos;aujourd&apos;hui
          </button>
        </div>
      )}

      <BarreEnregistrer
        aEcrire={etat.aValider.length > 0}
        enCours={validation}
        libelle={motDeValider(etat.aValider)}
        echec={echec}
        onEnregistrer={valider}
      />
    </div>
  );
}
