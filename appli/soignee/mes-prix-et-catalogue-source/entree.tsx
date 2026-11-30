/**
 * Planche « Mes prix et le catalogue » : l'écran montré dans le téléphone de la
 * planche. L'adresse dit lequel (`?ecran=prix|catalogue&version=aujourdhui|propose&charte=…`).
 *
 * AUJOURD'HUI, ce sont les vrais composants de l'appli (`GrillesPrixClient`,
 * `MotsProposes`, `MesMots`), sous l'en-tête et les phrases de leur `page.tsx`
 * recopiés à la lettre (une page serveur lit la base, elle ne s'empaquette pas).
 * PROPOSÉ, ce sont `ProposeMesPrix` et `ProposeCatalogue`. Dans les deux cas le
 * cadre, la barre du bas et le style sont ceux de l'appli.
 */
import { createRoot } from "react-dom/client";
import AtlasBottomNav from "@/components/atlas/AtlasBottomNav";
import EnTeteEcran from "@/components/atlas/EnTeteEcran";
import { FournisseurAssistant } from "@/components/atlas/assistant-contexte";
import { charte, variablesCharte } from "@/lib/chartes";
import { colors, font } from "@/lib/design-tokens";
import GrillesPrixClient from "@/app/reglages/prix/GrillesPrixClient";
import MesMots from "@/app/catalogue/MesMots";
import MotsProposes from "@/app/catalogue/MotsProposes";
import ProposeMesPrix from "./ProposeMesPrix";
import ProposeCatalogue from "./ProposeCatalogue";
import { CASES, GRILLES, MATERIELS, PRESTATIONS, PROPOSES } from "./donnees";
import { dire, usePhrase } from "./dire";

const q = new URLSearchParams(location.search);
const ecran = q.get("ecran") === "catalogue" ? "catalogue" : "prix";
const propose = q.get("version") !== "aujourdhui";
const vars = variablesCharte(charte(q.get("charte")));
for (const [k, v] of Object.entries(vars)) document.documentElement.style.setProperty(k, v);

function PrixAujourdhui() {
  return (
    <div style={{ backgroundColor: colors.cream, color: colors.ink, fontFamily: font.body, minHeight: "100%" }}>
      <div className="pb-24">
        <EnTeteEcran surtitre="Tarifs & catalogue" titre="Mes prix" retour={{ href: "/reglages/tarifs", libelle: "Retour aux tarifs" }} />
        <div className="px-[26px] pt-4">
          <p className="text-[14px] leading-snug" style={{ color: colors.muted }}>
            Abattre, enlever les grumes, fendre, dessoucher, tailler une haie. Cause y prend le montant au lieu de
            l&apos;inventer, et <strong>une case vide reste une question</strong>, jamais une estimation.
          </p>
          <p className="mt-2 text-[14px] leading-snug" style={{ color: colors.muted }}>
            Vous n&apos;avez rien à remplir d&apos;avance : chaque prix que vous écrivez sur un devis vient se ranger
            tout seul dans la bonne case.
          </p>
        </div>
        <GrillesPrixClient grilles={GRILLES} initiales={CASES} />
      </div>
    </div>
  );
}

function CatalogueAujourdhui() {
  return (
    <div style={{ backgroundColor: colors.cream, color: colors.ink, fontFamily: font.body, minHeight: "100%" }}>
      <div className="pb-24">
        <EnTeteEcran surtitre="Réglages" titre="Catalogue" retour={{ href: "/reglages/tarifs", libelle: "Retour aux tarifs" }} />
        <p className="mx-[26px] mt-[14px] max-w-[32ch] text-[14px] leading-[1.55]" style={{ color: colors.inkSoft }}>
          Les mots que Cause reconnaît quand vous dictez.
        </p>
        <MotsProposes proposes={PROPOSES} />
        <MesMots famille="prestation" titre="Prestations" cartesInitiales={PRESTATIONS} libelleNouvelle="Nouvelle prestation" />
        <MesMots famille="materiel" titre="Matériels" cartesInitiales={MATERIELS} libelleNouvelle="Nouveau matériel" />
      </div>
    </div>
  );
}

function Bulle() {
  const phrase = usePhrase();
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-3 z-50 mx-auto w-fit max-w-[340px] rounded-[12px] px-4 py-3 text-[14.5px] font-semibold transition-opacity duration-200"
      style={{ backgroundColor: colors.ink, color: colors.card, opacity: phrase ? 1 : 0 }}
    >
      {phrase}
    </div>
  );
}

function Planche() {
  const contenu =
    ecran === "prix" ? (
      propose ? <ProposeMesPrix grilles={GRILLES} initiales={CASES} /> : <PrixAujourdhui />
    ) : propose ? (
      <ProposeCatalogue prestations={PRESTATIONS} materiels={MATERIELS} proposes={PROPOSES} />
    ) : (
      <CatalogueAujourdhui />
    );
  return (
    <FournisseurAssistant disponible>
      <div
        className="atlas-cadre mx-auto flex max-w-md flex-col bg-paper"
        style={{ minHeight: "100dvh" }}
        onClickCapture={(e) => {
          // L'assistant ouvre un panneau qui parle au serveur : la planche dit ce qu'il ferait.
          const bouton = (e.target as HTMLElement).closest("button[aria-label$='assistant']");
          if (bouton) dire("Dans l'appli, ce bouton ouvre l'assistant.");
        }}
      >
        <main className="atlas-contenu atlas-colonne flex-1">{contenu}</main>
        <AtlasBottomNav role="proprietaire" />
      </div>
      <Bulle />
    </FournisseurAssistant>
  );
}

createRoot(document.getElementById("planche")!).render(<Planche />);
