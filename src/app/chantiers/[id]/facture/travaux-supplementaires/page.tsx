import { notFound, redirect } from "next/navigation";
import { getCurrentCtx } from "@/server/session-ctx";
import { getChantier } from "@/server/repositories/chantiers";
import { getFacturePourChantier } from "@/server/repositories/factures";
import { getEntreprise } from "@/server/repositories/entreprises";
import { ligneDeTvaFranchise } from "@/lib/franchise-tva";
import { jourIso } from "@/lib/jour";
import { seDelieSurLaFacture } from "@/lib/lier-en-forfait";
import { getPromesseDuDevis } from "@/server/repositories/devis";
import { reglementsRecus } from "@/server/repositories/paiements-facture";
import { donneesDeLaMainOeuvre } from "@/server/chiffrage/main-oeuvre-choisie";
import { formeQuiSImprime } from "@/server/repositories/allures-documents";
import { montreLaReference } from "@/lib/tableau-en-cases";
import TravauxSupplementairesClient from "./TravauxSupplementairesClient";
import { garderLaPage } from "@/server/garde-page";

export const dynamic = "force-dynamic";

/**
 * LA FEUILLE DES TRAVAUX SUPPLÉMENTAIRES — sa demande du 9 septembre 2026.
 *
 * *« À la place de la phrase "rien n'a changé depuis le devis ?", je veux un
 * bouton "ajouter des travaux supplémentaires" ; ça ouvre la vraie page du
 * devis avec toutes les infos du devis en question, et une catégorie comme pour
 * l'ajout d'une TVA se crée direct. »*
 *
 * **Ce n'est PAS l'écran du devis, et ça ne pouvait pas l'être.** Un devis parti
 * ne se réécrit pas — `trg_devis_immuable` le refuse, et c'est ce qui garantit
 * que le document accepté par le client reste ce qu'il a accepté. Sa règle du
 * même jour : *« le devis ne se réécrit pas, seulement la case travaux
 * supplémentaires ; le reste, impossible de les modifier ».*
 *
 * Cette page montre donc la feuille — les lignes du devis, ses totaux — mais
 * elle écrit sur la FACTURE, jamais sur le devis. **Sa demande du 17 décembre
 * 2026** (`ARCHITECTURE.md` §726) : sur la facture en brouillon, les lignes
 * venues du devis se retirent et leur prix se change aussi ; le devis parti,
 * lui, ne bouge toujours pas.
 *
 * **Deux refus avant même d'ouvrir**, et ils renvoient plutôt que d'afficher un
 * écran mort : pas de facture (rien à compléter), facture déjà arrêtée (elle
 * est partie chez le client et inscrite au relevé).
 */
export default async function TravauxSupplementairesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await garderLaPage();
  const { id } = await params;
  const ctx = await getCurrentCtx();
  const chantier = await getChantier(ctx, id);
  if (!chantier) notFound();

  const existante = await getFacturePourChantier(ctx, id);
  // Sans facture, il n'y a rien à compléter : on le ramène là où elle se crée,
  // plutôt que de lui montrer une feuille vide qui ne mène nulle part.
  if (!existante) redirect(`/chantiers/${id}/facture`);
  if (existante.facture.statut !== "brouillon") redirect(`/chantiers/${id}/facture`);

  // Ce que la feuille doit porter depuis le 21 septembre 2026 : les acomptes du
  // devis nomment chaque règlement, et les règlements déjà reçus se relisent.
  // Depuis le 4 novembre 2026, la feuille « Main d'œuvre » du devis : sa
  // dictée, son prix du jour par homme, ses partenaires (la même lecture).
  // Les trois partent ensemble : elles ne dépendent pas l'une de l'autre.
  const [promesseDuDevis, reglements, mainOeuvre, entreprise, formeDeLaFacture] = await Promise.all([
    getPromesseDuDevis(ctx, existante.facture.devisId),
    reglementsRecus(ctx, existante.facture.id),
    donneesDeLaMainOeuvre(ctx, chantier),
    getEntreprise(ctx),
    formeQuiSImprime(ctx, "facture"),
  ]);

  return (
    <TravauxSupplementairesClient
      chantierId={id}
      chantierNom={chantier.nom}
      adresseChantier={chantier.adresseChantier}
      factureId={existante.facture.id}
      // Pour la ligne ouverte d'avance, et pour elle seule : une facture
      // arrêtée ne s'ouvre pas avec une case de plus (`ligne-ouverte-devis.ts`).
      statutFacture={existante.facture.statut}
      clientNom={existante.facture.clientNom}
      clientCivilite={existante.facture.clientCivilite}
      numeroDevis={existante.numeroDevis}
      // **Nul = faite sans devis (migration 0086), et aucun bloc « Le
      // devis ».** La règle n'est pas ici : elle est dans `ligneDuDevis`
      // (`src/lib/bloc-de-la-ligne.ts`). L'écran transporte le fait, il n'en
      // tire aucune conclusion de son côté.
      devisId={existante.facture.devisId}
      tauxTvaFacture={existante.facture.tauxTva}
      // En préparation, elle suit le régime du jour, comme sa base
      // (`suivreLeRegime`) et comme l'écran de la facture.
      franchise={
        entreprise?.regimeTva === "franchise" && !existante.facture.autoliquidation
          ? ligneDeTvaFranchise(jourIso(new Date()))
          : null
      }
      reductionPourcent={existante.facture.reductionPourcent}
      mainDoeuvreHt={existante.facture.mainDoeuvreHt}
      mainOeuvre={mainOeuvre}
      promesseDuDevis={promesseDuDevis}
      reglements={reglements}
      // La case « Réf. » de ses lignes : sa facture part en cases, avec une
      // colonne Réf. (sa A du 28 décembre 2026), comme sur le devis.
      avecReference={montreLaReference(formeDeLaFacture)}
      lignes={existante.lignes.map((l) => ({
        id: l.id,
        libelle: l.libelle,
        miseEnForme: l.miseEnForme,
        quantite: l.quantite,
        unite: l.unite,
        reference: l.reference,
        prixUnitaire: l.prixUnitaire,
        montant: l.montant,
        tauxTva: l.tauxTva,
        supplement: l.supplement,
        forfait: seDelieSurLaFacture(l.lignesDuForfait),
      }))}
    />
  );
}
