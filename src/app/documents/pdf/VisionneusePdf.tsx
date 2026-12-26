"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { colors, spacing, surPlein, voile } from "@/lib/design-tokens";
import PointsQuiSoufflent from "@/components/atlas/PointsQuiSoufflent";
import IconeTrait from "@/components/atlas/IconeTrait";
import ZoomDuDocument from "@/components/atlas/ZoomDuDocument";
import type { PDFPageProxy } from "pdfjs-dist";
import type { ElementTrace } from "@/server/pdf/document-commun";
import { PIXELS_MAX_PAR_TOILE, definitionDeLaToile } from "@/lib/zoom-du-document";
import { bandesDeLaCapture, type Bandes } from "@/lib/bandes-d-une-capture";
import { bandesDuPapier, morceauxDuTexte, type BandeSurlignee } from "@/lib/surligner-le-papier";
import type { Surlignage } from "@/lib/visionneuse-pdf";
import {
  ajouterUnEspaceAction,
  basculerSautDePageAction,
  retirerLesEspacesAction,
  retirerLesSautsDePageAction,
} from "./actions";

/**
 * Peint un PDF page par page, dans l'application.
 *
 * **Pourquoi pas un `<iframe>`.** Sur iOS, un PDF dans un cadre ne montre que
 * sa première page et ne défile pas — un devis de trois pages y serait
 * illisible. pdf.js dessine chaque page sur une toile, et c'est l'écran qui
 * défile, comme n'importe quel autre.
 *
 * **Le fil de travail vient de `pdfjs-dist/webpack.mjs`**, et non d'une copie
 * dans `public/` : pdf.js refuse un fil dont la version n'est pas la sienne,
 * et une copie faite à la main ne suit pas les mises à jour du paquet.
 *
 * ─── LA VERSION EST ÉPINGLÉE, ET CE N'EST PAS DE LA PRUDENCE DE PRINCIPE ───
 *
 * **`pdfjs-dist` est figé à 5.4.624 dans `package.json`, sans accent
 * circonflexe.** À partir de la 5.5, pdf.js appelle
 * `Map.prototype.getOrInsertComputed` — une méthode arrivée dans les
 * navigateurs en 2025. Là où elle manque, l'écran ne rend pas une page moins
 * jolie : il rend **« Le document ne s'ouvre pas »**, et le devis reste
 * invisible.
 *
 * Mesuré le 13 septembre 2026 : avec la 6.3, la visionneuse refusait déjà sur
 * le Chromium de l'atelier (141). Et ce n'est pas l'atelier qui décide — **la
 * page publique du devis est ouverte par SES CLIENTS**, sur le téléphone
 * qu'ils ont. Faire dépendre la lecture d'un devis d'une méthode d'un an,
 * c'est perdre le client qui n'a pas mis son téléphone à jour.
 *
 * Remonter cette version se fait donc en le vérifiant, jamais par habitude :
 * `grep -c getOrInsertComputed node_modules/pdfjs-dist/build/pdf.mjs` doit
 * rendre 0, et `test-visionneuse-pdf.ts` le tient désormais.
 *
 * **Chargé à l'appui, jamais au départ.** La bibliothèque pèse plus que tout
 * le reste de l'écran ; elle n'est demandée que quand cet écran s'ouvre.
 *
 * ─── LA MISE EN PAGE D'UN DEVIS — sa planche du 3 novembre 2026 ───────────
 *
 * Sur l'aperçu d'un devis brouillon (`miseEnPage`), il touche une ligne, puis
 * « Nouvelle page ici ». **La place de chaque ligne vient de la trace du PDF
 * qu'on peint** (`/api/devis/<id>/mise-en-page`), jamais d'un calcul refait
 * ici : une règle de mise en page tenue à deux endroits ferait couper la ligne
 * d'à côté. Les zones à toucher se posent PAR-DESSUS la toile, à la hauteur
 * que le PDF donne, en pourcentage de sa page.
 *
 * **Et des espaces, plusieurs d'affilée** (sa réponse du 4 novembre 2026 sur
 * `appli/soignee/devis-mise-en-page-questions.html`, « dans la 1 oui la B ») :
 * « Un espace ici », puis « Encore un espace », la ligne restant choisie. La
 * page dit elle-même quand elle n'en tient plus : l'action compose le devis
 * avant d'écrire, et son refus se lit à la place du bouton.
 */

// La forme que le PDF consigne, lue telle quelle : recopiée, elle ignorait la
// suite d'une ligne coupée entre deux pages (8 décembre 2026).
type ElementMisEnPage = ElementTrace;
type EspaceMisEnPage = ElementMisEnPage & { n: number };
type MiseEnPageLue = {
  modifiable: boolean;
  sauts: string[];
  espacesDemandes: Record<string, number>;
  hauteurPage: number;
  elements: ElementMisEnPage[];
  espaces: EspaceMisEnPage[];
};
// `surlignees` : les rangées que la page qui l'ouvre a demandé de surligner.
type Feuille = { avant: HTMLDivElement; feuille: HTMLDivElement; surlignees: BandeSurlignee[] };
type ToilePeinte = { toile: HTMLCanvasElement; page: PDFPageProxy; largeur: number };

/**
 * Une page de PDF peinte à la taille où on la regarde : agrandie à deux
 * doigts, sa toile se repeint, sinon le texte deviendrait flou.
 */
function vueDeLaPage(page: PDFPageProxy, largeur: number, loupe: number) {
  const naturelle = page.getViewport({ scale: 1 });
  const definition = definitionDeLaToile({
    densite: window.devicePixelRatio || 1,
    z: loupe,
    largeur,
    rapport: naturelle.height / naturelle.width,
    pixelsMax: PIXELS_MAX_PAR_TOILE,
  });
  return page.getViewport({ scale: (largeur / naturelle.width) * definition });
}

/**
 * **Repeinte en place, sans blanc.** La nouvelle toile se peint à côté, puis
 * se recopie d'un coup : vidée d'abord, la page clignoterait à chaque
 * pincement. Un geste plus récent abandonne le repeint en cours.
 */
async function repeindreALaLoupe(toiles: ToilePeinte[], loupe: number, toujoursVoulu: () => boolean) {
  for (const { toile, page, largeur } of toiles) {
    const vue = vueDeLaPage(page, largeur, loupe);
    if (Math.ceil(vue.width) === toile.width) continue;
    const autre = document.createElement("canvas");
    autre.width = Math.ceil(vue.width);
    autre.height = Math.ceil(vue.height);
    await page.render({ canvas: autre, viewport: vue }).promise;
    if (!toujoursVoulu() || !toile.isConnected) return;
    toile.width = autre.width;
    toile.height = autre.height;
    toile.getContext("2d")?.drawImage(autre, 0, 0);
  }
}

/** Le plus grand côté de l'image réduite où se cherchent les bandes : assez pour voir un trait, rien à calculer. */
const COTE_D_ANALYSE = 360;

/**
 * Une photo de document, posée comme une page : à la largeur de l'écran, dans
 * le cadre qu'on agrandit à deux doigts, **sans les bandes sombres d'une
 * capture d'écran** (`bandesDeLaCapture`, sa capture du 16 décembre 2026).
 *
 * Les bandes se cherchent sur une copie réduite ; l'image montrée reste
 * l'originale, à sa pleine définition, que le cadre recadre. Agrandie, elle se
 * lit donc nette, comme une page de PDF repeinte.
 */
async function photoDuDocument(blob: Blob): Promise<{ adresse: string; cadre: HTMLDivElement }> {
  const adresse = URL.createObjectURL(blob);
  const image = document.createElement("img");
  image.src = adresse;
  image.alt = "";
  await image.decode();
  const echelle = Math.min(1, COTE_D_ANALYSE / Math.max(image.naturalWidth, image.naturalHeight));
  const largeur = Math.max(1, Math.round(image.naturalWidth * echelle));
  const hauteur = Math.max(1, Math.round(image.naturalHeight * echelle));
  const toile = document.createElement("canvas");
  toile.width = largeur;
  toile.height = hauteur;
  const pinceau = toile.getContext("2d", { willReadFrequently: true });
  // Sans pinceau, l'image se montre entière : rien n'est coupé à l'aveugle.
  let bandes: Bandes = { haut: 0, bas: 0, gauche: 0, droite: 0 };
  if (pinceau) {
    pinceau.drawImage(image, 0, 0, largeur, hauteur);
    bandes = bandesDeLaCapture(pinceau.getImageData(0, 0, largeur, hauteur).data, largeur, hauteur);
  }
  const garde = { largeur: 1 - bandes.gauche - bandes.droite, hauteur: 1 - bandes.haut - bandes.bas };

  const cadre = document.createElement("div");
  cadre.setAttribute("data-atlas", "photo-du-document");
  cadre.setAttribute("role", "img");
  cadre.setAttribute("aria-label", "Le document");
  cadre.style.position = "relative";
  cadre.style.overflow = "hidden";
  cadre.style.aspectRatio = `${image.naturalWidth * garde.largeur} / ${image.naturalHeight * garde.hauteur}`;
  // Les décalages en pour cent : `left` se compte sur la largeur du cadre,
  // `top` sur sa hauteur, d'où chaque bande divisée par ce qui reste.
  image.style.position = "absolute";
  image.style.display = "block";
  image.style.maxWidth = "none";
  image.style.width = `${100 / garde.largeur}%`;
  image.style.height = "auto";
  image.style.left = `${(-bandes.gauche / garde.largeur) * 100}%`;
  image.style.top = `${(-bandes.haut / garde.hauteur) * 100}%`;
  cadre.appendChild(image);
  return { adresse, cadre };
}

/**
 * La phrase ne revient plus une fois comprise : au premier saut, ou sur
 * « Compris ». Retenue par CE téléphone seulement : c'est une aide, pas une
 * donnée, et la perdre en changeant d'appareil ne coûte qu'une phrase revue.
 */
const ASTUCE_COMPRISE = "atlas:astuce-saut-de-page";

/** La taille de la page en points PDF, celle où le texte se lit. */
function taillePdf(page: PDFPageProxy): { largeur: number; hauteur: number } {
  const v = page.getViewport({ scale: 1 });
  return { largeur: v.width, hauteur: v.height };
}

function astuceDejaComprise(): boolean {
  try {
    return window.localStorage.getItem(ASTUCE_COMPRISE) === "1";
  } catch {
    // Stockage refusé : la phrase se montre, ce qui ne gêne rien.
    return false;
  }
}

function retenirAstuce(): boolean {
  try {
    window.localStorage.setItem(ASTUCE_COMPRISE, "1");
    return true;
  } catch {
    return false;
  }
}

export default function VisionneusePdf({
  fichier,
  miseEnPage,
  surligner,
}: {
  fichier: string;
  /** L'aperçu d'un devis à mettre en page : son identifiant, et où lire sa mise en page. */
  miseEnPage?: { devisId: string; adresse: string } | null;
  /** Les rangées à surligner et la phrase au-dessus, quand une page l'a demandé (« TVA collectée »). */
  surligner?: Surlignage | null;
}) {
  const pages = useRef<HTMLDivElement>(null);
  const [etat, setEtat] = useState<"en cours" | "peint" | { refus: string }>("en cours");
  // Un saut posé change le PDF : le compteur le fait repeindre.
  const [peinture, setPeinture] = useState(0);
  const [feuilles, setFeuilles] = useState<Feuille[]>([]);
  const [mise, setMise] = useState<MiseEnPageLue | null>(null);
  const [choisi, setChoisi] = useState<string | null>(null);
  const [refusSaut, setRefusSaut] = useState<string | null>(null);
  // « Plus de place sur cette page. », dit pour CETTE ligne, à la place du bouton.
  const [refusEspace, setRefusEspace] = useState<{ cle: string; raison: string } | null>(null);
  const [enCours, setEnCours] = useState(false);
  // Lue une fois, à la naissance de l'écran : la phrase ne se montre qu'une
  // fois la mise en page lue, donc jamais au premier rendu du serveur.
  const [astuce, setAstuce] = useState(() => typeof window !== "undefined" && !astuceDejaComprise());
  const adresseMiseEnPage = miseEnPage?.adresse ?? null;
  // Une chaîne, pas la liste : l'effet ne repeint que si les libellés changent.
  const aSurligner = surligner?.libelles.join("\n") ?? "";
  // Les toiles peintes, et la taille où la page est posée : un repeint de
  // mise en page garde le zoom, un zoom repeint les toiles en place.
  const toiles = useRef<ToilePeinte[]>([]);
  const loupe = useRef(1);
  const repeint = useRef(0);

  useEffect(() => {
    const conteneur = pages.current;
    if (!conteneur) return;
    let abandonne = false;
    let adressePhoto: string | null = null;
    // La roue la première fois (l'état de départ) ; ensuite, la page d'avant
    // reste sous les yeux jusqu'à ce que la nouvelle soit prête : vidée
    // d'abord, elle ferait remonter l'écran tout en haut à chaque saut posé.

    (async () => {
      const reponse = await fetch(fichier, { credentials: "same-origin", cache: "no-store" });
      if (!reponse.ok) {
        // Le refus se DIT avec son code : « introuvable » et « session
        // expirée » ne se réparent pas au même endroit.
        setEtat({ refus: `Le document ne s'ouvre pas (réponse ${reponse.status}).` });
        return;
      }
      // **Une photo de document se regarde ici aussi** (sa capture du
      // 16 décembre 2026) : le devis d'un fournisseur pris en photo s'ouvrait
      // dans un cadre figé qu'on ne pouvait pas agrandir. La route dit ce
      // qu'elle sert ; une image n'a pas de pages à peindre.
      if ((reponse.headers.get("content-type") ?? "").startsWith("image/")) {
        const photo = await photoDuDocument(await reponse.blob());
        if (abandonne) {
          URL.revokeObjectURL(photo.adresse);
          return;
        }
        adressePhoto = photo.adresse;
        conteneur.replaceChildren(photo.cadre);
        toiles.current = [];
        setFeuilles([]);
        setMise(null);
        setEtat("peint");
        return;
      }
      const octets = await reponse.arrayBuffer();
      const pdfjs = await import("pdfjs-dist/webpack.mjs");
      const document_ = await pdfjs.getDocument({ data: octets }).promise;
      if (abandonne) return;

      // La toile a la définition de l'écran (Retina : 2 ou 3 points par
      // pixel) ; sans quoi le texte d'une facture se lit flou. Sa largeur
      // affichée suit celle de l'écran en CSS, donc une rotation du téléphone
      // ne laisse pas une page étroite au milieu.
      const largeur = conteneur.clientWidth;
      const morceaux = document.createDocumentFragment();
      const peintes: Feuille[] = [];
      const lesToiles: ToilePeinte[] = [];
      for (let numero = 1; numero <= document_.numPages; numero++) {
        const page = await document_.getPage(numero);
        if (abandonne) return;
        const vue = vueDeLaPage(page, largeur, loupe.current);
        const toile = document.createElement("canvas");
        toile.width = Math.ceil(vue.width);
        toile.height = Math.ceil(vue.height);
        toile.style.width = "100%";
        toile.style.height = "auto";
        toile.style.display = "block";
        toile.setAttribute("data-atlas", "page-pdf");
        toile.setAttribute("aria-label", `Page ${numero} sur ${document_.numPages}`);
        await page.render({ canvas: toile, viewport: vue }).promise;
        if (abandonne) return;
        lesToiles.push({ toile, page, largeur });
        const surlignees = aSurligner ? bandesDuPapier(morceauxDuTexte((await page.getTextContent()).items), aSurligner.split("\n"), taillePdf(page)) : [];
        if (abandonne) return;
        // Entre deux pages, la place d'un saut posé ; sur la page, celle des
        // lignes à toucher. Les deux reçoivent ce que React y dessine.
        const avant = document.createElement("div");
        const feuille = document.createElement("div");
        feuille.style.position = "relative";
        feuille.appendChild(toile);
        morceaux.append(avant, feuille);
        peintes.push({ avant, feuille, surlignees });
      }
      // La mise en page se lit APRÈS la peinture, sur le même devis : une
      // ligne posée entre-temps décalerait les zones d'une ligne.
      let lue: MiseEnPageLue | null = null;
      if (adresseMiseEnPage) {
        const r = await fetch(adresseMiseEnPage, { credentials: "same-origin", cache: "no-store" });
        lue = r.ok ? ((await r.json()) as MiseEnPageLue) : null;
      }
      if (abandonne) return;
      // Rien de trouvé sur le papier se dit : le surligné s'éteindrait sans
      // quoi en silence, au premier libellé changé. Un seul absent ne dit
      // rien : le total porte l'un de ses deux noms (`surlignageDeLaPiece`).
      if (aSurligner && peintes.every((f) => f.surlignees.length === 0)) {
        console.warn(`[visionneuse] rien à surligner sur le papier : ${aSurligner.split("\n").join(", ")}`);
      }
      conteneur.replaceChildren(morceaux);
      toiles.current = lesToiles;
      setFeuilles(peintes);
      setMise(lue);
      setEtat("peint");
    })().catch((e: unknown) => {
      if (abandonne) return;
      setEtat({ refus: `Le document ne s'ouvre pas (${e instanceof Error ? e.message : String(e)}).` });
    });

    return () => {
      abandonne = true;
      if (adressePhoto) URL.revokeObjectURL(adressePhoto);
    };
  }, [fichier, adresseMiseEnPage, peinture, aSurligner]);

  const aLaLoupe = (z: number) => {
    loupe.current = z;
    const jeton = ++repeint.current;
    void repeindreALaLoupe(toiles.current, z, () => jeton === repeint.current);
  };

  const comprendre = () => {
    setAstuce(false);
    retenirAstuce();
  };

  // Après un espace, la ligne reste choisie : chaque appui en ajoute un.
  const repeindre = ({ garderLeChoix = false } = {}) => {
    if (!garderLeChoix) setChoisi(null);
    setPeinture((n) => n + 1);
  };

  const choisir = (cle: string) => {
    setRefusEspace(null);
    setChoisi((c) => (c === cle ? null : cle));
  };

  const espacer = async (cle: string) => {
    if (!miseEnPage) return;
    setEnCours(true);
    setRefusSaut(null);
    const issue = await ajouterUnEspaceAction(miseEnPage.devisId, cle);
    setEnCours(false);
    if (!issue.ok) {
      setRefusEspace({ cle, raison: issue.raison });
      return;
    }
    comprendre();
    repeindre({ garderLeChoix: true });
  };

  const retirerLesEspaces = async (cle: string) => {
    if (!miseEnPage) return;
    setEnCours(true);
    setRefusSaut(null);
    const issue = await retirerLesEspacesAction(miseEnPage.devisId, cle);
    setEnCours(false);
    if (!issue.ok) {
      setRefusSaut(issue.raison);
      return;
    }
    setRefusEspace(null);
    repeindre();
  };

  const basculer = async (cle: string) => {
    if (!miseEnPage) return;
    setEnCours(true);
    setRefusSaut(null);
    const issue = await basculerSautDePageAction(miseEnPage.devisId, cle);
    setEnCours(false);
    if (!issue.ok) {
      setRefusSaut(issue.raison);
      return;
    }
    comprendre();
    repeindre();
  };

  const toutRemettre = async () => {
    if (!miseEnPage) return;
    setEnCours(true);
    setRefusSaut(null);
    const issue = await retirerLesSautsDePageAction(miseEnPage.devisId);
    setEnCours(false);
    if (!issue.ok) {
      setRefusSaut(issue.raison);
      return;
    }
    repeindre();
  };

  const modifiable = !!mise?.modifiable;
  const premierDeLaPage = (numero: number) => mise?.elements.find((e) => e.page === numero) ?? null;
  // « Déjà en haut d'une page » : la première ligne d'une page qui n'est pas
  // la première. Sur la page 1, couper avant la première ligne envoie encore
  // le tableau à la page 2, et c'est son droit. La suite d'une ligne coupée
  // ouvre sa page sans que la ligne y commence : couper devant elle reste utile.
  const choisiEnHaut =
    !!choisi &&
    !!mise &&
    mise.elements.some((e) => e.cle === choisi && !e.suite && e.page > 1 && premierDeLaPage(e.page)?.cle === choisi);
  const choisiSaute = !!choisi && !!mise?.sauts.includes(choisi);
  const choisiEspace = !!choisi && !!mise?.espaces.some((e) => e.cle === choisi);
  const refusDuChoisi = refusEspace && refusEspace.cle === choisi ? refusEspace.raison : null;
  const aRemettre = !!mise && (mise.sauts.length > 0 || Object.keys(mise.espacesDemandes).length > 0);
  const pourcent = (points: number) => `${((points / (mise?.hauteurPage ?? 841.89)) * 100).toFixed(3)}%`;

  return (
    <div className={`${spacing.pageX} mt-5`}>
      {modifiable && astuce && (
        <div
          data-atlas="astuce-saut-de-page"
          className="mb-3 flex items-center gap-2.5 rounded-2xl py-2.5 pl-3.5 pr-2"
          style={{ background: voile(colors.or, 0.13) }}
        >
          <span style={{ color: colors.orTexte }}>
            <IconeTrait nom="info" />
          </span>
          <p className="flex-1 text-[14.5px] leading-snug" style={{ color: colors.ink }}>
            Touchez une ligne pour commencer une nouvelle page à cet endroit.
          </p>
          <button
            type="button"
            onClick={comprendre}
            className="min-h-10 rounded-full px-3 text-[14.5px] font-semibold"
            style={{ color: colors.orTexte }}
          >
            Compris
          </button>
        </div>
      )}
      {modifiable && aRemettre && (
        <div className="mb-2 flex justify-center">
          <button
            type="button"
            data-atlas="tout-remettre"
            onClick={() => void toutRemettre()}
            disabled={enCours}
            className="min-h-10 rounded-full px-4 text-[14.5px] font-semibold disabled:opacity-50"
            style={{ color: colors.rust }}
          >
            Tout remettre
          </button>
        </div>
      )}
      {refusSaut && (
        <p role="alert" className="mb-2 text-center text-[14px]" style={{ color: colors.alert }}>
          {refusSaut}
        </p>
      )}
      {etat === "en cours" && (
        <p className="py-6 text-center text-[14px]" style={{ color: colors.muted }}>
          <PointsQuiSoufflent />
        </p>
      )}
      {typeof etat === "object" && (
        <p role="alert" data-atlas="refus-pdf" className="py-6 text-center text-[14px]" style={{ color: colors.alert }}>
          {etat.refus}
        </p>
      )}
      {/* Les pages, l'une sous l'autre, chacune avec l'ombre d'une feuille :
          le fond blanc de la toile ne suit aucune charte, c'est du papier. */}
      {/* Deux doigts agrandissent les pages, et elles seules (sa planche du
          7 décembre 2026). Deux touches rapides aussi, sauf sur un devis à
          mettre en page : là, toucher une ligne la choisit. */}
      {/* Une ligne choisie fait monter sa barre au bas de l'écran, à la place
          de « Page entière » : le bouton lui laisse la place. */}
      {surligner?.note && etat === "peint" && (
        <p data-atlas="compte-dans-la-periode" className="mb-3 text-[14px]" style={{ color: colors.inkSoft }}>
          {surligner.note}
        </p>
      )}
      <ZoomDuDocument
        className="-mx-6 px-6"
        doubleToucher={!modifiable}
        onPose={aLaLoupe}
        laisserLaPlace={modifiable && !!choisi}
      >
        <div ref={pages} className="flex flex-col gap-3" style={{ filter: `drop-shadow(0 1px 3px ${colors.line})` }} />
      </ZoomDuDocument>

      {/* L'or de la colonne TVA, posé sur la rangée que le PDF donne ; le
          papier ne suit aucune charte, et le mélange garde l'encre lisible. */}
      {feuilles.map((f, i) =>
        f.surlignees.length === 0
          ? null
          : createPortal(
              f.surlignees.map((b, k) => (
                <div
                  key={`${b.libelle}|${k}`}
                  data-atlas="ligne-surlignee"
                  data-libelle={b.libelle}
                  className="pointer-events-none absolute rounded-[2px]"
                  style={{
                    left: `${b.gauche}%`,
                    top: `${b.haut}%`,
                    width: `${b.largeur}%`,
                    height: `${b.hauteur}%`,
                    background: voile(colors.or, 0.3),
                    mixBlendMode: "multiply",
                  }}
                />
              )),
              f.feuille,
              `surlignees-${i}`
            )
      )}
      {modifiable &&
        feuilles.map((f, i) => {
          const numero = i + 1;
          const premier = premierDeLaPage(numero);
          const sautIci = numero > 1 && !!premier && mise.sauts.includes(premier.cle);
          return (
            <Fragment key={numero}>
              {sautIci &&
                createPortal(
                  <div className="flex justify-center">
                    <span
                      data-atlas="saut-de-page"
                      className="inline-flex min-h-9 items-center gap-1 rounded-full py-0.5 pl-3.5 pr-1 text-[14px] font-semibold"
                      style={{ background: colors.plein, color: surPlein }}
                    >
                      Saut de page
                      <button
                        type="button"
                        aria-label="Retirer le saut de page"
                        onClick={() => void basculer(premier.cle)}
                        disabled={enCours}
                        className="grid h-8 w-8 place-items-center rounded-full"
                      >
                        <IconeTrait nom="croix" taille={16} />
                      </button>
                    </span>
                  </div>,
                  f.avant
                )}
              {createPortal(
                <>
                  {mise.espaces
                    .filter((e) => e.page === numero)
                    .map((e) => (
                      // L'espace est blanc sur le PDF du client ; sa puce ne vit
                      // que dans l'aperçu. Sur la feuille, qui ne suit aucune
                      // charte, elle porte son propre fond : lisible partout.
                      <div
                        key={`espace-${e.cle}`}
                        className="absolute inset-x-0 z-[1] grid place-items-center"
                        style={{ top: pourcent(mise.hauteurPage - e.haut), height: pourcent(e.haut - e.bas) }}
                      >
                        <span
                          data-atlas="espace-pose"
                          data-cle={e.cle}
                          className="inline-flex min-h-7 items-center gap-0.5 rounded-full py-0.5 pl-2.5 pr-0.5 text-[12.5px] font-semibold"
                          style={{ background: colors.card, color: colors.ink, boxShadow: `inset 0 0 0 1.5px ${colors.or}` }}
                        >
                          {e.n > 1 ? `${e.n} espaces` : "Espace"}
                          <button
                            type="button"
                            aria-label="Retirer"
                            onClick={() => void retirerLesEspaces(e.cle)}
                            disabled={enCours}
                            className="grid h-7 w-7 place-items-center rounded-full"
                          >
                            <IconeTrait nom="croix" taille={14} />
                          </button>
                        </span>
                      </div>
                    ))}
                  {mise.elements
                    .filter((e) => e.page === numero)
                    .map((e) => (
                      <button
                        key={e.cle}
                        type="button"
                        data-atlas="ligne-a-couper"
                        data-cle={e.cle}
                        aria-pressed={choisi === e.cle}
                        aria-label="Choisir cet endroit"
                        onClick={() => choisir(e.cle)}
                        className="absolute inset-x-0 block"
                        style={{
                          top: pourcent(mise.hauteurPage - e.haut),
                          height: pourcent(e.haut - e.bas),
                          background: choisi === e.cle ? voile(colors.or, 0.22) : "transparent",
                          boxShadow: choisi === e.cle ? `inset 0 0 0 2px ${colors.or}` : "none",
                        }}
                      />
                    ))}
                </>,
                f.feuille
              )}
            </Fragment>
          );
        })}

      {modifiable && choisi && (
        <div className="atlas-colonne-fixe z-[19] px-4" style={{ bottom: "calc(var(--atlas-barre) + 12px)" }}>
          <div
            data-atlas="action-saut-de-page"
            className="flex items-center gap-1.5 rounded-full p-2"
            style={{ background: colors.card, boxShadow: `0 6px 24px ${voile(colors.ink, 0.22)}, 0 0 0 1px ${colors.line}` }}
          >
            {choisiEnHaut && !choisiSaute ? (
              <p className="flex-1 px-3 text-[14.5px]" style={{ color: colors.inkSoft }}>
                Déjà en haut d&apos;une page.
              </p>
            ) : choisiSaute ? (
              <button
                type="button"
                data-atlas="nouvelle-page-ici"
                onClick={() => void basculer(choisi)}
                disabled={enCours}
                className="atlas-plein min-h-12 flex-1 rounded-full text-[17px] font-semibold disabled:opacity-60"
                style={{ backgroundColor: colors.plein, color: surPlein }}
              >
                Retirer le saut de page
              </button>
            ) : (
              <>
                <button
                  type="button"
                  data-atlas="nouvelle-page-ici"
                  onClick={() => void basculer(choisi)}
                  disabled={enCours}
                  className="atlas-plein min-h-12 min-w-0 flex-1 rounded-full px-2 text-[15px] font-semibold leading-tight disabled:opacity-60"
                  style={{ backgroundColor: colors.plein, color: surPlein }}
                >
                  Nouvelle page
                </button>
                {refusDuChoisi ? (
                  <p data-atlas="plus-de-place" className="min-w-0 flex-1 px-2 text-[14.5px] leading-snug" style={{ color: colors.inkSoft }}>
                    {refusDuChoisi}
                  </p>
                ) : (
                  <button
                    type="button"
                    data-atlas="un-espace-ici"
                    onClick={() => void espacer(choisi)}
                    disabled={enCours}
                    // Un peu plus large que son voisin : « Encore un espace »
                    // est le plus long des deux, et tient ainsi sur une ligne
                    // dès 375 points de large.
                    className="min-h-12 min-w-0 flex-[1.2] rounded-full px-2 text-[15px] font-semibold leading-tight disabled:opacity-60"
                    style={{ color: colors.ink, boxShadow: `inset 0 0 0 1.5px ${colors.line}` }}
                  >
                    {choisiEspace ? "Encore un espace" : "Un espace ici"}
                  </button>
                )}
              </>
            )}
            <button
              type="button"
              aria-label="Fermer"
              onClick={() => setChoisi(null)}
              className="grid h-11 w-11 flex-none place-items-center rounded-full"
              style={{ color: colors.ink }}
            >
              <IconeTrait nom="croix" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
