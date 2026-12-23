import { notFound } from "next/navigation";
import EnTeteEcran from "@/components/atlas/EnTeteEcran";
import BoutonAssistant from "@/components/atlas/BoutonAssistant";
import { colors, font } from "@/lib/design-tokens";
import { enEuros } from "@/lib/euros";
import { bornesDePeriode, categorieDeLaLigne, ecartSignale, libelleMotif, libellePeriode, motDeLAcompte, suiteDeLaPiece, titreDeLEntree, totauxDuReleve } from "@/lib/pour-mon-comptable";
import { motDuTicket } from "@/lib/achat-tva";
import { reglementEnLigne, type ReglementDuDossier } from "@/lib/dossier-du-comptable";
import { libelleDuReglement } from "@/lib/fec-import";
import { getCurrentCtx } from "@/server/session-ctx";
import { ligneAJustifier, pieceDeLaLigne, releveDesJours, type LigneDuReleve } from "@/server/repositories/pour-mon-comptable";
import Releve, { type LigneAffichee } from "./Releve";
import { garderLaPage } from "@/server/garde-page";
import { facturesARapprocher } from "@/server/banque/questions";
import { facturesRecuesLibres } from "@/server/repositories/pour-mon-comptable";
import { carteDeLaLigne, facturesAffichees, genreDeLaLigne } from "../a-regarder";
import { numerosDesComptes } from "@/server/repositories/entreprises";
import { categorieDeLaLigneComptable, categoriesDuSens, familleDe, nomCategorie, numeroDuCompte, type CleCompta } from "@/lib/categories-comptables";
import type { ChoixDeCategorie } from "./Releve";
import { jourEtMois } from "@/lib/jour";

export const dynamic = "force-dynamic";

/**
 * LE RELEVÉ D'UNE PÉRIODE — écran 3 de `appli/pour-mon-comptable.html`.
 *
 * Chaque ligne de la banque, sa couleur à gauche, sa pièce dessous. La phrase
 * de la pièce se compose ICI, sur le serveur, avec les mêmes règles que le
 * dossier : l'écran ne décide de rien.
 *
 * **Sans banque, ses pièces une à une** (planche
 * `appli/soignee/dossier-sans-banque.html`, 21 décembre 2026) : le relevé est
 * celui de l'année et du dossier (`releveDesJours`), ses tickets entrés seuls
 * et ses règlements notés compris. Avec une banque, seuls les tickets qui
 * attendent sa réponse s'y ajoutent, hors des sommes (`horsCompte`).
 */
export default async function PageReleve({ params }: { params: Promise<{ periode: string }> }) {
  await garderLaPage();
  const { periode } = await params;
  const bornes = bornesDePeriode(periode);
  if (!bornes) notFound();

  const ctx = await getCurrentCtx();
  const [releve, factures, enAttente, comptes] = await Promise.all([
    releveDesJours(ctx, bornes.du, bornes.au),
    facturesRecuesLibres(ctx),
    facturesARapprocher(ctx),
    numerosDesComptes(ctx),
  ]);
  // Ce qu'une ligne peut choisir, avec le numéro qui partira chez le comptable.
  const choix = (sens: "entree" | "sortie"): ChoixDeCategorie[] =>
    categoriesDuSens(sens).map((cle) => ({ cle, nom: nomCategorie(cle), numero: numeroDuCompte(cle, comptes.situation, comptes.choisis), famille: familleDe(cle) }));

  const numero = (cle: CleCompta) => numeroDuCompte(cle, comptes.situation, comptes.choisis);
  const enLigneAffichee = (l: LigneDuReleve): LigneAffichee => {
    const piece = pieceDeLaLigne(l);
    // Un ticket entré seul n'a pas de libellé de banque : sa pièce le titre (`titreDeLEntree`), sa preuve dit comment il a été payé.
    const seul = l.origine === "ticket";
    return {
      id: l.id,
      jour: jourEtMois(l.jour),
      libelle: titreDeLEntree(l),
      categorie: categorieDeLaLigne({ sens: l.sens, libelle: l.libelle, natureDuTicket: l.ticket?.nature ?? null, justification: l.justification }),
      montant: `${l.sens === "entree" ? "+" : "−"}${enEuros(l.montant)}`,
      sens: l.sens,
      aJustifier: ligneAJustifier(l),
      preuve: seul ? { genre: l.attente?.paiement ? "manque" : "ticket", texte: l.libelle } : preuveDe(l),
      piece: piece ? { nature: piece.nature, quoi: l.justification === "ticket" && l.ticket && motDuTicket(l.ticket) === "Ticket" ? "ticket" : "facture" } : null,
      // Ce que le patron a posé se défait d'un appui ; la facture d'Atlas
      // confirmée, elle, porte un règlement noté, qui se retire sur la facture.
      // Un ticket seul n'est relié à rien : il n'y a rien à défaire.
      defaisable: !seul && l.justification !== null,
      carte: ligneAJustifier(l) ? carteDeLaLigne(l, [], enAttente) : null,
      compta: comptaDe(l, numero),
    };
  };
  // Un règlement noté est sa propre pièce : sa facture le range, rien ne s'y défait.
  const enReglementAffiche = (r: ReglementDuDossier): LigneAffichee => ({
    id: r.id,
    jour: jourEtMois(r.jour),
    libelle: libelleDuReglement(r),
    categorie: "recu",
    montant: `+${enEuros(r.montant / 100)}`,
    sens: "entree",
    aJustifier: false,
    preuve: { genre: "ok", texte: `Facture ${r.facture.numero}` },
    piece: null,
    defaisable: false,
    carte: null,
    compta: null,
  });
  // La plus récente en haut, comme sur la planche (écran 3) ; à jour égal,
  // dans l'ordre inverse du relevé, comme avant les règlements.
  const affichees: LigneAffichee[] = [
    ...[...releve.lignes, ...releve.horsCompte].map((l) => ({ jour: l.jour, a: enLigneAffichee(l) })),
    ...releve.reglements.map((r) => ({ jour: r.jour, a: enReglementAffiche(r) })),
  ]
    .sort((x, y) => x.jour.localeCompare(y.jour))
    .reverse()
    .map((x) => x.a);

  const totaux = totauxDuReleve([...releve.lignes, ...releve.reglements.map(reglementEnLigne)]);
  const total = (sens: "entree" | "sortie") => enEuros((sens === "entree" ? totaux.entrees : totaux.sorties) / 100);

  return (
    <div style={{ backgroundColor: colors.cream, color: colors.ink, fontFamily: font.body, minHeight: "100%" }}>
      <div className="pb-16">
        <EnTeteEcran
          retour={{ href: "/termines/comptable", libelle: "Retour au dossier" }}
          action={<BoutonAssistant />}
          actionPlacee="retour"
          assistant={false}
          titre={libellePeriode(periode)}
        />
        <p className="mx-6 mt-2 text-[15px]" style={{ color: colors.inkSoft }}>
          Pour mon comptable
        </p>
        <div className="mx-6 mt-5 grid grid-cols-3 gap-2 rounded-[18px] px-4 py-3.5" style={{ backgroundColor: colors.card }} data-atlas="totaux-du-releve">
          {[
            { nom: "Sorties", valeur: total("sortie"), couleur: colors.montantSortie },
            { nom: "Entrées", valeur: total("entree"), couleur: colors.montantEntree },
            { nom: "À justifier", valeur: String(affichees.filter((l) => l.aJustifier).length), couleur: colors.alert },
          ].map((t) => (
            <span key={t.nom} className="min-w-0 text-[14px]" style={{ color: colors.inkSoft }}>
              {t.nom}
              <b className="mt-1 block whitespace-nowrap text-[21px] font-normal leading-[1.1] tabular-nums" style={{ fontFamily: font.display, color: t.couleur }}>
                {t.valeur}
              </b>
            </span>
          ))}
        </div>
        <Releve lignes={affichees} factures={facturesAffichees(factures)} choix={{ sortie: choix("sortie"), entree: choix("entree") }} />
      </div>
    </div>
  );
}

/**
 * Ce que dit la pièce d'une ligne, et son signe. La phrase se compose ICI, avec
 * les mêmes règles que le dossier et la page du comptable (`suiteDeLaPiece`) :
 * une pièce jointe malgré l'écart le porte, partout pareil.
 */
/**
 * La catégorie du comptable de la ligne : celle qu'il a choisie, sinon celle
 * que sa pièce dit. Un paiement de client n'en choisit pas : sa facture le range.
 * Celui d'un achat qu'un dossier arrêté a écrit non plus : l'achat y a la sienne.
 * Un ticket entré seul se range comme une ligne (son choix du 21 décembre 2026).
 */
function comptaDe(l: LigneDuReleve, numero: (cle: CleCompta) => string): LigneAffichee["compta"] {
  if (l.paiementAPart === "paye") return null;
  const cle = categorieDeLaLigneComptable({
    sens: l.sens,
    justification: l.justification,
    motif: l.motif,
    natureDuTicket: l.ticket?.nature ?? null,
    factureEmise: l.factureEmise !== null,
    acompteRecu: l.acompteRecu !== null,
    choisie: l.categorieChoisie,
  });
  if (cle === "clients") return null;
  return { cle, nom: nomCategorie(cle), numero: numero(cle), choisie: l.categorieChoisie !== null, origine: l.origine };
}

function preuveDe(l: LigneDuReleve): LigneAffichee["preuve"] {
  const suite = suiteDeLaPiece(l.ecart, l.sens);
  const genre = (base: "ok" | "ticket") => (ecartSignale(l.ecart, l.sens) ? "ecart" : base);
  if (l.factureEmise) return { genre: genre("ok"), texte: `Facture ${l.factureEmise.numero}${suite}` };
  if (l.acompteRecu) return { genre: genre("ok"), texte: `${motDeLAcompte(l.acompteRecu)}${suite}` };
  if (l.justification === "ticket" && l.ticket) {
    return { genre: genre("ticket"), texte: `${motDuTicket(l.ticket)} du ${jourEtMois(l.ticket.dateAchat)}${suite}${l.reliePar === "atlas" ? ", relié par Cause" : ""}` };
  }
  if (l.justification === "facture" && l.factureRecue) return { genre: genre("ok"), texte: `Facture ${l.factureRecue.societe}${suite}` };
  if (l.justification === "facture_hors_atlas") return { genre: genre("ok"), texte: `${l.sens === "sortie" ? "Facture du fournisseur" : "Facture faite hors de Cause"}${suite}` };
  if (l.justification === "motif" && l.motif) return { genre: "ok", texte: libelleMotif(l.motif, l.sens) };
  if (l.justification === "ticket_perdu") return { genre: "perdu", texte: "Ticket perdu, mention validée" };
  return { genre: "manque", texte: l.sens === "entree" ? "Facture à confirmer" : genreDeLaLigne(l) === "virement" ? "Sans facture" : "Sans ticket" };
}
