// Les actions serveur de l'écran, tenues en mémoire pour la planche : mêmes
// noms, mêmes retours, mêmes règles pures. Elles lisent et écrivent le
// document montré (`devis` ou `facture`), jamais l'autre.
import { normaliserAllure, ALLURE_PAR_DEFAUT, type Allure } from "@/lib/allure-documents";
import {
  apresLeChangementDe, apresLeRetrait, avecUnLogoEnPlus, boitesAllumees, fondAvecUneAutreImage, fondDuJour, LOGOS_AU_PLUS,
  placeDuJour, placeDUnNouveau, type LogoPose, type PlacesDuPapier,
} from "@/lib/places-du-papier";
import { changer, courant, image, montre, ranger } from "./memoire";

export type EtatDesLogos =
  | { ok: true; logos: LogoPose[]; places: PlacesDuPapier | null; fond: string | null }
  | { ok: false; raison: string };

const etat = (): EtatDesLogos => {
  const { logos, places, fond } = courant();
  return { ok: true, logos, places, fond };
};
const tailles = () => courant().logos.map((l) => ({ id: l.id, taille: image(l.cle).taille }));
const tailleDuFond = () => {
  const { fond, logos } = courant();
  const cle = fond ?? logos.find((l) => l.id === null)?.cle;
  return cle ? image(cle).taille : { largeur: 1, hauteur: 1 };
};
const rapport = (t: { largeur: number; hauteur: number }) => t.largeur / t.hauteur;

export async function majAllureAction(saisie: Allure | null) {
  const allure = saisie ? normaliserAllure(saisie) : { ...ALLURE_PAR_DEFAUT };
  changer({ allure });
  return { ok: true as const, allure };
}

export async function ajouterLogoAction(f: FormData): Promise<EtatDesLogos> {
  const { logos, places } = courant();
  if (logos.length >= LOGOS_AU_PLUS) return { ok: false, raison: "Quatre logos au plus." };
  const cle = await ranger(f.get("fichier") as File);
  const t = image(cle).taille;
  if (logos.length === 0) {
    changer({ logos: [{ id: null, cle }] });
    return etat();
  }
  const id = crypto.randomUUID();
  const sien = image(logos[0]!.cle).taille;
  const place = placeDUnNouveau(boitesAllumees(places, tailles()), t.largeur, t.hauteur);
  changer({ logos: [...logos, { id, cle }], places: avecUnLogoEnPlus(places, placeDuJour(sien.largeur, sien.hauteur), id, place) });
  return etat();
}

export async function changerLogoAction(f: FormData): Promise<EtatDesLogos> {
  const id = (f.get("logo") as string | null) ?? null;
  const { logos, places } = courant();
  const avant = logos.find((l) => l.id === id);
  if (!avant) return { ok: false, raison: "Ce logo n'est plus là." };
  const cle = await ranger(f.get("fichier") as File);
  changer({
    logos: logos.map((l) => (l === avant ? { ...l, cle } : l)),
    places: apresLeChangementDe(places, id, image(avant.cle).taille, image(cle).taille),
  });
  return etat();
}

export async function retirerLogoAction(id: string | null): Promise<EtatDesLogos> {
  const { logos, places } = courant();
  const reste = logos.filter((l) => l.id !== id);
  const promu = id === null ? (reste[0]?.id ?? null) : null;
  changer({ logos: reste.map((l) => (promu && l.id === promu ? { ...l, id: null } : l)), places: apresLeRetrait(places, id, promu) });
  return etat();
}

export async function basculerFondAction(visible: boolean): Promise<EtatDesLogos> {
  const { places, fond } = courant();
  const place = places?.fond ?? fondDuJour(rapport(tailleDuFond()), !!fond);
  changer({ places: { ...places, fond: { ...place, visible } } });
  return etat();
}

export async function changerFondAction(f: FormData): Promise<EtatDesLogos> {
  const avant = rapport(tailleDuFond());
  const cle = await ranger(f.get("fichier") as File);
  const apres = rapport(image(cle).taille);
  const { places } = courant();
  const place = places?.fond ? fondAvecUneAutreImage(places.fond, avant, apres, true) : fondDuJour(apres, true);
  changer({ fond: cle, places: { ...places, fond: { ...place, visible: true } } });
  return etat();
}

export async function fondSurMonLogoAction(): Promise<EtatDesLogos> {
  const avant = rapport(tailleDuFond());
  changer({ fond: null });
  const { places } = courant();
  if (places?.fond) changer({ places: { ...places, fond: fondAvecUneAutreImage(places.fond, avant, rapport(tailleDuFond()), false) } });
  return etat();
}

export async function placerLogoAction(places: PlacesDuPapier | null) {
  changer({ places });
  return { ok: true as const };
}

type Reprise =
  | { ok: false; raison: string }
  | { ok: true; allure: Allure; repris: string[]; reserve: string | null; logo: null; fondDeLaPage: null };

/** Une planche n'a pas d'IA : la photo n'est pas lue, et elle dit ce qu'elle ferait. */
export async function reprendreAllurePhotoAction(_f: FormData): Promise<Reprise> {
  const quoi = montre.photo === "facture" ? "l'allure de votre facture, sans toucher à celle du devis" : "l'allure de votre devis, sans toucher à celle de la facture";
  return { ok: false, raison: `Sur cette planche, la photo n'est pas lue. Dans l'appli, elle réglera ${quoi}.` };
}

export async function prendreLeLogoDeLaPhotoAction(_f: FormData): Promise<EtatDesLogos> {
  return etat();
}
