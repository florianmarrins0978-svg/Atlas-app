import EnTeteEcran from "@/components/atlas/EnTeteEcran";
import BoutonAssistant from "@/components/atlas/BoutonAssistant";
import { colors, font } from "@/lib/design-tokens";
import { getCurrentCtx } from "@/server/session-ctx";
import { piecesDuReleve } from "@/server/repositories/factures";
import { reglementsRetiresDeLaPeriode } from "@/server/repositories/paiements-facture";
import { tvaDeLaPeriode } from "@/server/tva-courante";
import Decimal from "decimal.js";
import { enEuros } from "@/lib/euros";
import { getEntreprise } from "@/server/repositories/entreprises";
import { lirePeriode, periodeCourante, libellePeriode, PERIODICITE_TVA_PAR_DEFAUT } from "@/server/periode-tva";
import { centimesEnTexte } from "@/lib/dossier-du-comptable";
import { jourCourt, jourIso } from "@/lib/jour";
import { dontLaTvaAttend } from "@/lib/exigibilite-tva";
import { corrigeDepuis, pieceDeLaCorrection } from "../piece-de-la-correction";
import { joursDeLaPiece, lienDeLaPiece, motDeLaColonne } from "../piece-du-releve";
import TableauCalculette, { type DetailDesTaux, type PieceCalculette } from "../TableauCalculette";
import { partsDesLignes } from "@/lib/tva-par-taux";
import type { LigneReleveTva, PieceDuReleve } from "@/server/repositories/factures";
import { garderLaPage } from "@/server/garde-page";

export const dynamic = "force-dynamic";

// La TVA collectée, à vérifier à la calculette.
//
// **Sa demande du 25 septembre 2026** : *« quand je clique sur TVA collectée
// j'aimerais qu'une page s'ouvre avec les montants des factures d'un côté qui
// s'additionnent et de l'autre les montants de la TVA qui s'additionnent. […]
// que l'utilisateur puisse rapidement vérifier si l'appli n'a pas fait
// d'erreur »*. Planche `appli/tva-collectee-a-la-calculette.html`, la A, avec
// le taux de chaque ligne.
//
// **Le relevé est celui de Ma TVA, lu par la même fonction**
// (`tvaDeLaPeriode`) : cette page le découpe par taux, elle ne le recalcule
// pas. Le total de TVA est donc, au centime, le chiffre sur lequel il a appuyé.
//
// **Une ligne par facture** (sa planche A du 26 décembre 2026) : ses
// règlements de la période additionnés, ses taux l'un sous l'autre ; touchée,
// la facture s'ouvre avec ses lignes de TVA surlignées.
//
// **Ses règlements dessous, les acomptes à part** (sa planche du 27 décembre
// 2026, `appli/soignee/tva-acomptes-a-part.html`) : une facture payée en
// plusieurs fois porte son total, puis chaque règlement avec ses taux et sa
// TVA ; les acomptes reçus avant leur facture viennent ensuite, sous leur
// devis. Toucher un règlement d'une pièce à plusieurs taux dit pourquoi il a
// ces taux (`pourquoiCesTaux`).
export default async function TvaCollecteePage({
  searchParams,
}: {
  searchParams: Promise<{ annee?: string; t?: string }>;
}) {
  await garderLaPage();
  const { annee, t } = await searchParams;
  const ctx = await getCurrentCtx();
  const entreprise = await getEntreprise(ctx);
  const periodicite = entreprise?.periodiciteTva ?? PERIODICITE_TVA_PAR_DEFAUT;
  const periode = lirePeriode(periodicite, annee, t) ?? periodeCourante(periodicite);

  const [{ releve, achats: tva, collectee }, retiresDeLaPeriode] = await Promise.all([
    tvaDeLaPeriode(ctx, periode),
    reglementsRetiresDeLaPeriode(ctx, periode.debut, periode.fin),
  ]);
  const pieces = piecesDuReleve(releve);
  // La TVA autoliquidée entre dans la collectée de Ma TVA : la calculette
  // retombe sur le même total. Son montant est la base hors taxe plus la TVA
  // due, pour que le récapitulatif par taux retrouve la base.
  const autoliquides = tva.achats.filter((a) => a.autoliquidation && a.tvaAutoliquidee !== null);
  const corrections = tva.corrections.filter((c) => c.parts.some((p) => p.autoliquidee !== 0));
  const aujourdHui = jourIso(new Date());
  // Ceux qui avaient fait le relevé : aucun aux débits, ni celui d'une vente,
  // entrée à sa facture (`dontLaTvaAttend`).
  const retires = dontLaTvaAttend(retiresDeLaPeriode, releve.reglage);

  // La phrase et la part de la ligne à chaque taux : la même règle que la
  // pièce (`partsDesLignes`), sur cette seule ligne.
  const detailDe = (l: LigneReleveTva): DetailDesTaux | undefined =>
    l.pourquoi === null ? undefined : { phrase: l.pourquoi, parts: partsDesLignes([l]).map((x) => ({ taux: x.taux, montant: x.ttc, tva: x.tva })) };
  const enCalculette = (p: PieceDuReleve): PieceCalculette => {
    const [l] = p.lignes;
    // Un encaissement en plusieurs fois montre chaque règlement : c'est lui
    // qui a ses taux. L'émission d'une facture, aux débits, reste d'un bloc.
    const enRangees = (l.motif === "paiement" || l.motif === "acompte") && p.lignes.length > 1;
    // Dans l'ordre où l'argent est entré : c'est celui du partage des taux.
    const dansLOrdre = [...p.lignes].sort((a, b) => (a.dateEmission < b.dateEmission ? -1 : a.dateEmission > b.dateEmission ? 1 : 0));
    return {
      cle: p.cle,
      nom: l.clientNom ?? "Client non renseigné",
      sous: [
        // Le numéro seul, comme sur la planche : « Facture » devant le coupait
        // en deux lignes. Un avoir, lui, se nomme : ce n'est pas la facture.
        // Un acompte reçu avant sa facture se justifie par sa pièce : son
        // devis, ou sans devis sa facture d'acompte (migration 0274), une
        // facture, donc son numéro seul : « Facture d'acompte » devant sortait
        // de la colonne ; le mot « Acompte » est monté dans l'intertitre.
        l.motif === "avoir"
          ? `Avoir ${l.numeroCommercial}`
          : l.motif === "acompte" && !l.sansDevis
            ? `Devis ${l.numeroCommercial}`
            : l.numeroCommercial,
        // Combien, puis quand : un seul règlement garde sa date seule ; en
        // plusieurs fois, chaque rangée porte la sienne.
        ...(p.lignes.length > 1 ? [`${p.lignes.length} ${l.motif === "acompte" ? "acomptes" : "règlements"}`] : []),
        ...(enRangees ? [] : [joursDeLaPiece(p, (j) => jourCourt(j, aujourdHui))]),
      ],
      href: lienDeLaPiece(p, periode),
      parts: p.parts.map((x) => ({ taux: x.taux, montant: x.ttc, tva: x.tva })),
      ...(enRangees
        ? {
            reglements: dansLOrdre.map((x, k) => ({
              cle: `${p.cle}|${k}`,
              mot: `le ${jourCourt(x.dateEmission, aujourdHui)}`,
              montant: x.totalTtc,
              taux: partsDesLignes([x]).map((y) => y.taux),
              tva: x.totalTva,
              detail: detailDe(x),
            })),
          }
        : { detail: detailDe(l) }),
    };
  };
  // Ses factures d'abord : les siennes, l'autoliquidation d'un sous-traitant
  // et les corrections de sa comptable, qui sont des factures aussi ; puis les
  // acomptes reçus avant leur facture.
  const factures: PieceCalculette[] = [
    ...pieces.filter((p) => p.lignes[0].motif !== "acompte").map(enCalculette),
    ...autoliquides.map((a) => ({
      cle: `auto|${a.id}`,
      nom: a.fournisseur,
      sous: ["Autoliquidation", `payée le ${jourCourt(a.dateAchat, aujourdHui)}`, ...corrigeDepuis(a.ensuite, aujourdHui)],
      parts: [
        {
          taux: a.tauxTva,
          montant: a.totalTtc === null ? null : new Decimal(a.totalTtc).plus(new Decimal(a.tvaAutoliquidee as string)).toFixed(2),
          tva: a.tvaAutoliquidee as string,
        },
      ],
    })),
    ...corrections.map((c) => pieceDeLaCorrection(c, aujourdHui, "autoliquidee")),
  ];
  const acomptes = pieces.filter((p) => p.lignes[0].motif === "acompte").map(enCalculette);
  // **L'intertitre se pose sur la première pièce de son bloc, quelle qu'elle
  // soit** : posé sur la première facture du patron, il laissait une
  // autoliquidation sans titre quand il n'en avait aucune (trouvé par la revue
  // du lot). Sans acompte, pas d'intertitre : la page reste celle d'avant.
  const sous = (bloc: PieceCalculette[], intertitre: string) => bloc.map((p, k) => (k === 0 ? { ...p, intertitre } : p));
  const lesPieces = acomptes.length > 0 ? [...sous(factures, "Factures"), ...sous(acomptes, "Acomptes reçus")] : factures;

  return (
    <div style={{ backgroundColor: colors.cream, color: colors.ink, fontFamily: font.body, minHeight: "100%" }}>
      <div className="pb-16">
        <EnTeteEcran
          retour={{ href: `/termines/tva?annee=${periode.annee}&t=${periode.numero}`, libelle: "Retour à Ma TVA" }}
          action={<BoutonAssistant />}
          actionPlacee="retour"
          assistant={false}
          surtitre="TVA collectée"
          titre={libellePeriode(periode)}
        />

        <section className="px-6">
          {pieces.length === 0 && autoliquides.length === 0 && corrections.length === 0 ? (
            <p className="mt-6 text-center text-[13px]" style={{ color: colors.inkSoft }}>
              {releve.regime === "encaissements" ? "Aucun règlement reçu sur cette période." : "Aucune facture émise sur cette période."}
            </p>
          ) : (
            <TableauCalculette
              qui="Client"
              montant={motDeLaColonne(releve)}
              totalTva={centimesEnTexte(collectee)}
              pieces={lesPieces}
            />
          )}

          {/* **Un règlement retiré reste LISIBLE au mois où il était entré**
              (sa planche du 26 septembre 2026). Il ne compte plus au total ;
              barré ici, il dit pourquoi un mois déjà déclaré a baissé. */}
          {retires.length > 0 && (
            <ul data-atlas="retires-du-releve" className="mt-5 flex flex-col gap-1.5">
              {retires.map((r) => (
                <li
                  key={r.id}
                  className="flex items-baseline justify-between gap-3 text-[12px]"
                  style={{ color: colors.muted }}
                >
                  <span className="line-through">
                    {r.clientNom ?? "Client non renseigné"}, {r.numeroCommercial}, acompte du{" "}
                    {jourCourt(r.date, aujourdHui)}, retiré le {jourCourt(jourIso(r.retireLe), aujourdHui)}
                  </span>
                  <span className="flex-none tabular-nums line-through">{enEuros(r.montant)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
