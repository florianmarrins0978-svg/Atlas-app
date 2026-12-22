/**
 * La prise d'un ticket de l'appli, montée telle quelle dans la planche du scan
 * automatique (`appli/soignee/ticket-scan-automatique.html`) : le crochet
 * `usePriseDuTicket`, ses feuilles, ses coins et son viseur sont le code de
 * `src/`, assemblé par `composer.mjs` à chaque composition. Une planche qui
 * recopiait le viseur aurait fini par montrer autre chose que l'appli.
 *
 * La planche n'ajoute que ce qu'une page sans l'appli n'a pas :
 *   · ce qui part au serveur dans l'appli se dit en une phrase ;
 *   · un appareil sans caméra filme l'exemple (`ticket-sur-le-genou.jpg`), comme
 *     une main qui s'approche en tremblant ; un refus de la caméra reste un
 *     refus, et le viseur le dit comme dans l'appli ;
 *   · la taille de l'image filmée s'écrit sous le titre.
 */
import { createElement, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { usePriseDuTicket } from "@/components/atlas/PriseDuTicket";
import type { PhotoDuTicket } from "@/components/atlas/nettoyer-photo";
import { DETECTION, trouverLeTicket } from "@/lib/redresser-ticket";

const parole = document.querySelector<HTMLElement>(".planche-dit")!;
const mesure = document.getElementById("planche-mesure")!;
let silence = 0;

function dire(texte: string) {
  parole.textContent = texte;
  parole.classList.add("visible");
  clearTimeout(silence);
  silence = window.setTimeout(() => parole.classList.remove("visible"), 3600);
}

function ceQuiPart(photo: PhotoDuTicket) {
  dire(
    photo.nette
      ? "Dans l'appli : la photo et le ticket gardé partent, puis la feuille de l'achat s'ouvre, lue par l'IA."
      : "Dans l'appli : le fichier part tel quel, puis la feuille de l'achat s'ouvre, lue par l'IA."
  );
}

function Prise() {
  const prise = usePriseDuTicket(ceQuiPart, "ticket");
  const { ouvrir } = prise;
  useEffect(() => {
    const scanner = document.querySelector<HTMLElement>("[data-scan-auto]")!;
    const toucher = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
      ouvrir();
    };
    scanner.addEventListener("click", toucher);
    return () => scanner.removeEventListener("click", toucher);
  }, [ouvrir]);
  return prise.feuille;
}

function noter(flux: MediaStream, qui: string) {
  const { width, height } = flux.getVideoTracks()[0]!.getSettings();
  mesure.textContent = `${qui} : image de ${width} × ${height}.`;
  mesure.hidden = false;
}

/** L'exemple filmé : la photo du ticket sur le genou, qu'une main approche en tremblant, puis tient. */
async function exemple(): Promise<MediaStream> {
  const img = new Image();
  img.src = "ticket-sur-le-genou.jpg";
  await img.decode();
  // Où est le ticket sur la photo, lu par la règle de l'appli : la main s'en approche.
  const lu = document.createElement("canvas");
  const el = Math.min(1, DETECTION / Math.max(img.naturalWidth, img.naturalHeight));
  lu.width = Math.round(img.naturalWidth * el);
  lu.height = Math.round(img.naturalHeight * el);
  const cl = lu.getContext("2d", { willReadFrequently: true })!;
  cl.drawImage(img, 0, 0, lu.width, lu.height);
  const p = cl.getImageData(0, 0, lu.width, lu.height);
  const t = trouverLeTicket({ data: p.data, largeur: p.width, hauteur: p.height });
  const centre = t
    ? [t.coins.reduce((s, c) => s + c[0], 0) / 4 / el, t.coins.reduce((s, c) => s + c[1], 0) / 4 / el]
    : [img.naturalWidth / 2, img.naturalHeight / 2];

  const L = 1080;
  const H = 1920;
  const toile = document.createElement("canvas");
  toile.width = L;
  toile.height = H;
  const c = toile.getContext("2d")!;
  const flux = toile.captureStream(30);
  const piste = flux.getVideoTracks()[0]!;
  const debut = performance.now();
  const tourner = () => {
    // Le viseur arrête la piste en se fermant : la main s'arrête avec lui.
    if (piste.readyState === "ended") return;
    const s = (performance.now() - debut) / 1000;
    const approche = Math.min(1, s / 2.4);
    const tremble = s < 3 ? (3 - s) / 3 : 0;
    const zoom = (L / img.naturalWidth) * (1 + approche * 0.75);
    c.fillStyle = "#2a2522";
    c.fillRect(0, 0, L, H);
    c.save();
    c.translate(L / 2 + tremble * 55 * Math.sin(s * 6.1), H / 2 + tremble * 40 * Math.cos(s * 4.7));
    c.rotate(tremble * 0.05 * Math.sin(s * 3.3));
    c.scale(zoom, zoom);
    c.drawImage(img, -centre[0]!, -centre[1]!);
    c.restore();
    requestAnimationFrame(tourner);
  };
  tourner();
  return flux;
}

// Pas de caméra sur cet appareil : l'exemple la remplace. Tout autre refus
// (l'accès refusé, la caméra prise ailleurs) passe tel quel au viseur.
const SANS_CAMERA = new Set(["NotFoundError", "OverconstrainedError"]);
const appareils = navigator.mediaDevices;
const camera = appareils.getUserMedia.bind(appareils);
appareils.getUserMedia = async (demande) => {
  try {
    const flux = await camera(demande);
    noter(flux, "Ce téléphone");
    return flux;
  } catch (e) {
    if (!(e instanceof DOMException) || !SANS_CAMERA.has(e.name)) throw e;
    const flux = await exemple();
    noter(flux, "L'exemple");
    return flux;
  }
};

// Ce que l'appli peint (ses feuilles et son viseur se posent sur la page)
// répond lui-même : la planche ne parle que pour l'écran figé.
document.body.addEventListener("click", (e) => {
  if (!(e.target as Element).closest("[data-planche], .planche-tete")) e.stopPropagation();
});

const racine = document.createElement("div");
document.body.append(racine);
createRoot(racine).render(createElement(Prise));
