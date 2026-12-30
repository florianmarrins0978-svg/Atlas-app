import EnTeteEcran from "@/components/atlas/EnTeteEcran";
import { colors, font } from "@/lib/design-tokens";
import { moisEnCours } from "@/lib/periode";
import { jourIso, jourNumerique } from "@/lib/jour";
import { getCurrentCtx } from "@/server/session-ctx";
import { estProprietaire } from "@/server/autorisation";
import { lireMarges, listerSocietes, type SocieteComplete } from "@/server/repositories/fournisseurs-partenaires";
import RubriqueReservee from "../RubriqueReservee";
import FournisseursPartenaires, { type SocieteVue } from "./FournisseursPartenaires";
import { garderLaPage } from "@/server/garde-page";
import { seRetire, totauxATaper } from "@/lib/achat-tva";

export const dynamic = "force-dynamic";


const recu = (d: SocieteComplete["devis"][number]): SocieteVue["devis"][number] => ({
  id: d.id,
  nom: d.nom,
  jour: d.recuLe,
  recuLe: jourNumerique(d.recuLe),
  nature: d.nature,
  fichierNom: d.fichierNom,
  totalTtc: d.totalTtc,
  totauxATaper: totauxATaper(d),
  seRetire: seRetire(d),
});

function vue(s: SocieteComplete): SocieteVue {
  return {
    id: s.id,
    nom: s.nom,
    marge: s.marge,
    email: s.email,
    telephone: s.telephone,
    prix: s.prix.map((p) => ({ id: p.id, nom: p.nom, reference: p.reference, unite: p.unite, prixHt: p.prixHt, prixAvant: p.prixAvant, tauxTva: p.tauxTva, prixTtc: p.prixTtc, source: p.source, devisRecuId: p.devisRecuId })),
    devis: s.devis.filter((d) => d.genre === "devis").map(recu),
    factures: s.devis.filter((d) => d.genre === "facture").map(recu),
    demandes: s.demandes.map((d) => ({
      id: d.id,
      nom: d.titre,
      jour: jourIso(d.envoyeeLe),
      envoyeeLe: jourNumerique(jourIso(d.envoyeeLe)),
      lignes: d.lignes.length,
    })),
  };
}

/**
 * « Fournisseurs et partenaires » — sa planche du 18 et du 19 octobre 2026
 * (`appli/reglages-fournisseurs-partenaires.html`, validée).
 *
 * Ce qu'il PAIE, à part de ce qu'il vend : ses fournisseurs et leurs prix, ses
 * partenaires et le prix de leur main d'œuvre, les devis reçus et les listes
 * envoyées, les factures reçues (23 octobre 2026), ses deux marges. Le devis dicté y prend ses prix après ses tarifs
 * (`src/lib/prix-achat.ts`).
 *
 * **La rubrique refuse un non-propriétaire avant de lire quoi que ce soit**,
 * comme « Mes tarifs » : ce sont ses prix d'achat et ses marges.
 */
export default async function FournisseursPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await garderLaPage();
  // La fiche que l'adresse demande (`?fiche=…&partie=devis`) : l'écran la relit
  // lui-même, qui seul connaît les sociétés et les parties.
  const params = await searchParams;
  const question = new URLSearchParams(
    Object.entries(params).flatMap(([cle, v]) => (typeof v === "string" ? [[cle, v]] : []))
  ).toString();
  const ctx = await getCurrentCtx();
  if (!(await estProprietaire(ctx))) {
    return (
      <RubriqueReservee
        titre="Ce que je paie"
        quoi="Les prix d’achat ne se consultent pas depuis ce compte."
      />
    );
  }
  const [fournisseurs, partenaires, marges] = await Promise.all([
    listerSocietes(ctx, "fournisseur"),
    listerSocietes(ctx, "partenaire"),
    lireMarges(ctx),
  ]);

  return (
    <div style={{ backgroundColor: colors.cream, color: colors.ink, fontFamily: font.body, minHeight: "100%" }}>
      <div className="pb-24">
        {/* La grammaire des Réglages soignés (planche du 26 octobre 2026,
            `appli/soignee/reglages-fournisseurs.html`) : plus de surtitre doré,
            et la phrase s'aligne sur le titre au lieu de dépasser de 10 px. */}
        <EnTeteEcran
          allure="soignee"
          titre="Ce que je paie"
          precision="Prix d’achat, à part de vos prix de vente."
          retour={{ href: "/reglages", libelle: "Retour aux réglages" }}
        />
        <FournisseursPartenaires
          fournisseurs={fournisseurs.map(vue)}
          partenaires={partenaires.map(vue)}
          marges={marges}
          mois={moisEnCours()}
          question={question}
        />
      </div>
    </div>
  );
}
