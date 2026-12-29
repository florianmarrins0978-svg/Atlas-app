import type { DbOrTx } from "../db/client";
import { tailleDuLogo, type LogoDocument, type ServicesALaPersonneDocument, type TraceDocument } from "../pdf/document-commun";
import { ALLURE_PAR_DEFAUT, type Allure } from "@/lib/allure-documents";
import type { DocumentHabille } from "@/lib/reglages-du-papier";
import type { FormeEnCases } from "@/lib/tableau-en-cases";
import { HAUTEUR_PAGE } from "@/lib/places-du-papier";
import { reglagesARegler } from "./allures-documents";

/** Le logo des services à la personne, tel que l'écran le peint : l'image et ses pixels. */
export type LogoDesServicesAPoser = { image: string; largeur: number; hauteur: number };

export type PapierAPlacer = {
  pdf: Uint8Array;
  enTete: NonNullable<TraceDocument["enTete"]>;
  fond: string;
  services: LogoDesServicesAPoser | null;
  /**
   * Le bas du pied qui suit son total sur cette page (modalités, mentions,
   * signature), en points depuis le haut : ses textes du bas se posent sous
   * lui (`sousLeTotal`). `null` quand le total tombe sur une autre page :
   * l'écran ne montre que la première.
   */
  basDuPied: number | null;
};

/** Une image que le PDF ne lit pas ne se pose pas non plus à l'écran : il la saute aussi. */
async function logoAPoser(logo: LogoDocument | null): Promise<LogoDesServicesAPoser | null> {
  const taille = logo && (await tailleDuLogo(logo));
  if (!logo || !taille) return null;
  return { image: `data:${logo.mime};base64,${Buffer.from(logo.octets).toString("base64")}`, ...taille };
}

/** Ce que la fabrique ne peint pas : l'écran le pose lui-même. */
type SansLogos = {
  allure: Allure | null;
  forme: FormeEnCases | null;
  logo: null;
  places: null;
  autresLogos: [];
  imageDuFond: null;
  sansPapier: true;
  servicesALaPersonne: ServicesALaPersonneDocument | null;
};

/**
 * LA PAGE DE « PLACER MON LOGO », la même pour le devis et la facture.
 *
 * **Sans ses logos, ni le fond peint, ni le logo des services à la personne** :
 * l'écran les pose lui-même. Celui des services suit les siens
 * (`placeDesServices`) : peint dans la page, il restait à la place de son logo,
 * sous lui, et poussait le nom une seconde fois. Il est rendu à part ; sa
 * mention, elle, reste dans la page.
 *
 * **L'allure est celle qu'il RÈGLE**, brouillon compris : la page doit porter
 * la police et le fond qu'il vient de choisir à l'écran d'avant, validés ou
 * non. Sa forme aussi : le tableau en cases qu'il vient de régler, ou la forme
 * Cause, sur laquelle il place ses logos.
 *
 * Rend aussi les deux blocs de l'en-tête et son trait, tels que la fabrique les
 * a mesurés (`trace.enTete`) : l'écran ne remesure rien. **Rien ne s'écrit.**
 */
export async function composerLePapierAPlacer<H extends { servicesALaPersonne: ServicesALaPersonneDocument | null }>(
  tx: DbOrTx,
  entrepriseId: string,
  document: DocumentHabille,
  habillage: H,
  composer: (h: H & SansLogos) => Promise<{ pdf: Uint8Array; trace: TraceDocument }>
): Promise<PapierAPlacer> {
  const { allure, forme } = await reglagesARegler(tx, entrepriseId, document);
  const services = habillage.servicesALaPersonne;
  const { pdf, trace } = await composer({
    ...habillage,
    allure,
    forme,
    logo: null,
    places: null,
    autresLogos: [],
    imageDuFond: null,
    sansPapier: true,
    servicesALaPersonne: services && { ...services, logo: null },
  });
  if (!trace.enTete) throw new Error("La fabrique n'a pas tracé l'en-tête de sa page.");
  return {
    pdf,
    enTete: trace.enTete,
    fond: (allure ?? ALLURE_PAR_DEFAUT).fond,
    services: await logoAPoser(services?.logo ?? null),
    basDuPied: trace.pied?.page === 1 ? HAUTEUR_PAGE - trace.pied.bas : null,
  };
}
