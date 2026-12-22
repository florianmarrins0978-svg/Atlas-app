// La planche « La même chose pour la facture ». Les deux écrans sont ceux de
// l'appli (`AllureClient`, `PlacerClient`), pas une copie : `composer.mjs` les
// retouche au passage pour y poser ce qui est proposé, et eux seuls.
import { useState, useSyncExternalStore } from "react";
import { createPortal, flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import AllureClient from "@/app/reglages/documents/allure/AllureClient";
import PlacerClient from "@/app/reglages/documents/allure/placer/PlacerClient";
import BarreEnregistrer from "@/components/atlas/BarreEnregistrer";
import Picto from "@/components/atlas/reglages/Picto";
import { encreSurFond, typographieDe } from "@/lib/allure-documents";
import { colors, voile } from "@/lib/design-tokens";
import { abonner, aValider, courant, laVersion, montre, montrer, pareils, reprendre, reprises, valider, type Quoi } from "./memoire";

const useMemoire = () => useSyncExternalStore(abonner, laVersion);
const NOMS: Record<Quoi, string> = { devis: "Devis", facture: "Facture" };

/** Le rail de « Placer mon logo » (`placer-choix`), pour les deux documents. */
function Onglets() {
  useMemoire();
  return (
    <div role="group" aria-label="Le document réglé" data-atlas="allure-document" className="mb-2.5 flex gap-[2px] rounded-full p-[3px]" style={{ backgroundColor: colors.rustTint }}>
      {(["devis", "facture"] as const).map((q) => {
        const actif = q === montre.quoi;
        return (
          <button
            key={q}
            type="button"
            aria-pressed={actif}
            data-atlas={`allure-document-${q}`}
            onClick={() => montrer(q)}
            className="min-h-[38px] flex-auto rounded-full px-[10px] text-[15px] transition-[background-color,box-shadow] duration-200 ease-out"
            style={{
              flexBasis: 0,
              backgroundColor: actif ? colors.card : "transparent",
              color: actif ? colors.ink : colors.inkSoft,
              boxShadow: actif ? `0 1px 3px ${voile(colors.ink, 0.12)}, inset 0 0 0 1px ${colors.or}` : "none",
            }}
          >
            {NOMS[q]}
          </button>
        );
      })}
    </div>
  );
}

/** Le bouton demandé. Pareils, il n'a plus rien à faire : il le dit. */
function MemeChose() {
  useMemoire();
  const autre: Quoi = montre.quoi === "devis" ? "facture" : "devis";
  if (pareils()) {
    return (
      <p data-atlas="allure-pareils" className="mx-6 mt-[18px] flex min-h-[44px] items-center justify-center gap-2 text-[14.5px]" style={{ color: colors.inkSoft }}>
        <span style={{ color: colors.carteVertTexte }}>
          <Picto nom="coche" taille={18} epaisseur={2.2} />
        </span>
        Le devis et la facture sont pareils
      </p>
    );
  }
  return (
    <div className="mx-[22px] mt-[18px]">
      <button
        type="button"
        data-atlas="allure-meme-chose"
        // Depuis le devis, il pose sur la facture et la montre ; depuis la
        // facture, il reprend le devis. Toujours du devis vers la facture.
        onClick={() => {
          reprendre("devis", "facture");
          montrer("facture");
        }}
        className="min-h-[52px] w-full rounded-full text-[16px] font-semibold"
        style={{ color: colors.or, boxShadow: `inset 0 0 0 1.5px ${voile(colors.or, 0.7)}` }}
      >
        {autre === "facture" ? "La même chose pour la facture" : "La même chose que le devis"}
      </button>
    </div>
  );
}

let ecran: "allure" | "placer" = "allure";
let hauteurDeLAllure = 0;
let redessiner = () => {};
const enveloppes = () => [...document.querySelectorAll<HTMLElement>("[data-ecran]")];
export function aller(vers: typeof ecran) {
  if (ecran === "allure") hauteurDeLAllure = window.scrollY;
  ecran = vers;
  enveloppes().forEach((e) => (e.hidden = e.dataset.ecran !== vers));
  flushSync(redessiner);
  window.scrollTo(0, vers === "allure" ? hauteurDeLAllure : 0);
}

/** « Valider les deux », ou celui qui a changé : la barre de l'appli, ses mots seuls. */
function Barre() {
  useMemoire();
  const [enCours, setEnCours] = useState(false);
  const quoi = aValider();
  globalThis.__planche.motDeLaBarre = quoi.length === 2 ? "Valider les deux" : quoi[0] === "facture" ? "Valider la facture" : "Valider le devis";
  return (
    <BarreEnregistrer
      aEcrire={quoi.length > 0}
      enCours={enCours}
      onEnregistrer={() => {
        setEnCours(true);
        setTimeout(() => {
          valider();
          setEnCours(false);
        }, 450);
      }}
    />
  );
}

function Planche() {
  const [, forcer] = useState(0);
  redessiner = () => forcer((n) => n + 1);
  useMemoire();
  const { allure, logos, places, fond } = courant();
  const racine = document.querySelector<HTMLElement>(`[data-ecran="${ecran}"] [data-monter]`)!;
  return (
    <>
      {createPortal(
        ecran === "allure" ? (
          // La clef : chaque document, et chaque recopie, rouvre l'écran sur ses réglages.
          <AllureClient key={`${montre.quoi}-${reprises}`} allureInitiale={allure} logosInitiaux={logos} placesInitiales={places} fondInitial={fond} entrepriseNom="Atelier Démo" formatNumero={null} />
        ) : (
          <PlacerClient key={`placer-${montre.quoi}`} logos={logos} placesInitiales={places} fondInitial={fond} typographie={typographieDe(allure.typographie).fichiers} />
        ),
        racine,
        ecran
      )}
      {createPortal(<Barre />, document.querySelector<HTMLElement>("#planche-barre")!)}
    </>
  );
}

globalThis.__planche = {
  onglets: () => <Onglets />,
  memeChose: () => <MemeChose />,
  quoi: () => montre.quoi,
  titre: () => NOMS[montre.quoi].toUpperCase(),
  photo: (q: Quoi) => void (montre.photo = q),
  page: () => (montre.quoi === "facture" ? "La première page de votre facture" : "La première page de votre devis"),
  aller,
  motDeLaBarre: "",
  pagesDuFond: <T extends readonly [string, string]>(pages: readonly T[]) =>
    montre.quoi === "facture" ? [["document", "Sur la facture"] as unknown as T] : pages.map((p) => (p[0] === "document" ? (["document", "Sur le devis"] as unknown as T) : p)),
  papier: () => {
    const { allure } = courant();
    const cle = `${montre.quoi}-${typographieDe(allure.typographie).clef}`;
    globalThis.__pageAPeindre = { url: globalThis.__donnees.pages[cle]!.url, encre: encreSurFond(allure.fond).encre, accent: allure.accent };
    return { ok: true, status: 200, json: async () => ({ pdf: btoa("page"), enTete: globalThis.__donnees.pages[cle]!.enTete, fond: allure.fond, services: null }) };
  },
};
declare global {
  var __planche: Record<string, unknown> & { motDeLaBarre: string };
  var __pageAPeindre: { url: string; encre: string; accent: string };
}

// Ce qui n'est pas de ces deux écrans le dit, sans mener nulle part.
const dit = document.querySelector<HTMLElement>(".planche-dit")!;
let minuteur = 0;
document.addEventListener(
  "click",
  (ev) => {
    const el = (ev.target as Element).closest<HTMLElement>("a, button");
    if (!el || el.closest("[data-monter], #planche-barre")) return;
    ev.preventDefault();
    if (el.matches("[data-geste-retour]") && ecran === "placer") return aller("allure");
    const mot = (el.getAttribute("aria-label") || el.textContent || "").trim();
    dit.textContent = `Dans l’appli : ${mot}.`;
    dit.classList.add("visible");
    clearTimeout(minuteur);
    minuteur = window.setTimeout(() => dit.classList.remove("visible"), 2200);
  },
  true
);
createRoot(document.querySelector("#planche-racine")!).render(<Planche />);
