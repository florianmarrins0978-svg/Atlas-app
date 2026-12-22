// Les deux allures de la planche, celle du devis et celle de la facture,
// chacune entière : couleurs, police, logos, places, fond de page.
import { ALLURE_PAR_DEFAUT, type Allure } from "@/lib/allure-documents";
import type { LogoPose, PlacesDuPapier } from "@/lib/places-du-papier";
import { ALLURE_DE_LA_PHOTO, PLACES_DE_LA_PHOTO } from "./depart";

export type Quoi = "devis" | "facture";
export type Reglages = { allure: Allure; logos: LogoPose[]; places: PlacesDuPapier | null; fond: string | null };
type Image_ = { url: string; taille: { largeur: number; hauteur: number } };

declare global {
  /** Posé par `composer.mjs` : les images, les polices et les pages rendues. */
  var __donnees: { images: Record<string, Image_>; polices: Record<string, string>; pages: Record<string, { url: string; enTete: unknown }> };
}

const images = globalThis.__donnees.images;
export const image = (cle: string): Image_ => {
  const i = images[cle];
  if (!i) throw new Error(`Image inconnue de la planche : ${cle}`);
  return i;
};

export async function ranger(f: File): Promise<string> {
  const url = URL.createObjectURL(f);
  const im = new Image();
  im.src = url;
  await im.decode();
  const cle = `recue-${Object.keys(images).length}`;
  images[cle] = { url, taille: { largeur: im.naturalWidth, hauteur: im.naturalHeight } };
  return cle;
}

const ORIGINE: Reglages = { allure: { ...ALLURE_PAR_DEFAUT }, logos: [{ id: null, cle: "logo-d-avant" }], places: null, fond: null };
/** Ce que ses documents portent, avant sa photo du devis. */
const valide: Record<Quoi, Reglages> = { devis: ORIGINE, facture: ORIGINE };
const brouillon: Record<Quoi, Reglages> = {
  devis: { allure: ALLURE_DE_LA_PHOTO, logos: [{ id: null, cle: "logo-de-la-photo" }], places: PLACES_DE_LA_PHOTO, fond: null },
  facture: ORIGINE,
};
export const montre: { quoi: Quoi; photo: Quoi } = { quoi: "devis", photo: "devis" };

let version = 0;
const abonnes = new Set<() => void>();
const prevenir = () => {
  version++;
  abonnes.forEach((a) => a());
};
export const abonner = (a: () => void) => {
  abonnes.add(a);
  return () => void abonnes.delete(a);
};
export const laVersion = () => version;

// Une même allure se compare dans un ordre de clefs constant.
const texte = (v: unknown): string =>
  JSON.stringify(v, (_, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
const pareil = (a: Reglages, b: Reglages) => texte(a) === texte(b);

export const courant = () => brouillon[montre.quoi];
export function changer(partiel: Partial<Reglages>) {
  brouillon[montre.quoi] = { ...courant(), ...partiel };
  prevenir();
}
export function montrer(quoi: Quoi) {
  montre.quoi = quoi;
  prevenir();
}
export const pareils = () => pareil(brouillon.devis, brouillon.facture);
/** Combien de fois l'un a recopié l'autre : l'écran se rouvre à chaque fois. */
export let reprises = 0;
export function reprendre(de: Quoi, vers: Quoi) {
  brouillon[vers] = structuredClone(brouillon[de]);
  reprises++;
  prevenir();
}
export const aValider = () => (["devis", "facture"] as const).filter((q) => !pareil(brouillon[q], valide[q]));
export function valider() {
  valide.devis = brouillon.devis;
  valide.facture = brouillon.facture;
  prevenir();
}
