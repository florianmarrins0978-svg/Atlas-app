import { nombreAccorde } from "@/lib/accord";
import { after } from "next/server";
import EnTeteEcran from "@/components/atlas/EnTeteEcran";
import BoutonAssistant from "@/components/atlas/BoutonAssistant";
import { colors, font } from "@/lib/design-tokens";
import { duJourAuJour, jourEtMois, jourIso, jourLisible, moisEtAnnee } from "@/lib/jour";
import {
  categorieDeLaLigne,
  checkUp,
  debutCouvert,
  debutDesTickets,
  etatDeLaPeriode,
  libelleDansLeDossier,
  libellePeriode,
  pointSansBanque,
  resumerPeriodes,
  ticketsPerdusEnMots,
  totalSigne,
  totauxDuReleve,
  type Decoupage,
  type LigneDuDossier,
  type ResumePeriode,
  finProposee,
} from "@/lib/pour-mon-comptable";
import { MOIS_FIN_PAR_DEFAUT } from "@/lib/exercice";
import { getCurrentCtx } from "@/server/session-ctx";
import { lireLaBanque } from "@/server/banque/lecture";
import { liaisonDeLEntreprise } from "@/server/repositories/banque";
import { facturesARapprocher } from "@/server/banque/questions";
import { dossierEnCours } from "@/server/repositories/dossiers-comptables";
import {
  facturesAPayer,
  facturesRecuesLibres,
  ligneAJustifier,
  premierJourDuReleve,
  pointDuReleve,
  pourLeCheckUp,
  releveDesJours,
  releveDuDossier,
  ticketsLibres,
  type ReleveCompte,
} from "@/server/repositories/pour-mon-comptable";
import { reglementEnLigne } from "@/lib/dossier-du-comptable";
import DossierEnCours, { type Periode } from "./DossierEnCours";
import { carteDeLaLigne, cartesAPayer, facturesAffichees, type ARegarder } from "./a-regarder";
import { garderLaPage } from "@/server/garde-page";
import { getEntreprise } from "@/server/repositories/entreprises";
import { MAX_SALARIES } from "@/lib/equipes";
import { moisDuJour } from "@/lib/jours-travailles";
import { estProprietaire } from "@/server/autorisation";
import { accesDeLEntreprise } from "@/server/repositories/acces-comptables";
import { porteDuComptable } from "@/lib/acces-comptable";
import { enCapitale } from "@/lib/capitale";

export const dynamic = "force-dynamic";

/**
 * POUR MON COMPTABLE — le dossier en cours (lot 2).
 *
 * Ses choix des 23 et 24 octobre 2026 sur `appli/pour-mon-comptable.html`,
 * écrans 2 et 4 : l'année mois par mois, par trimestre ou entière, la barre de
 * couleurs de chaque période, le Check up, et ce qui attend sa réponse.
 *
 * **Cet écran ne fait que LIRE.** Le Check up silencieux passe à l'arrivée des
 * données (une lecture de la banque, un ticket enregistré dans Ma TVA) : relié
 * à l'ouverture d'un écran, il faisait dire « 12 sans ticket » à Terminés et
 * « 3 » au dossier, selon celui qu'on ouvrait d'abord. La banque se relit
 * APRÈS l'affichage, une fois par demi-heure au plus (`lireLaBanque`).
 */
export default async function PageDossierEnCours() {
  await garderLaPage();
  const ctx = await getCurrentCtx();
  const maintenant = new Date();
  // Le dossier, la banque et son premier jour ne s'attendent pas l'un l'autre :
  // lus ensemble (24 décembre 2026, `docs/lot-ecrans-sans-ceremonie.md`).
  const [enCours, liaison, premierJour] = await Promise.all([dossierEnCours(ctx, maintenant), liaisonDeLEntreprise(ctx), premierJourDuReleve(ctx)]);
  const { du, au, premier } = enCours;

  if (liaison) after(() => lireLaBanque(ctx, { maintenant }).then(() => undefined));

  // Lues d'abord : une ligne arrivée en retard porte un jour d'avant le
  // dossier, et ses tickets se cherchent avant elle (`debutDesTickets`).
  // **Le dossier tel que l'arrêt le lit** (`releveDuDossier`) : sans banque,
  // ses tickets et ses règlements le remplissent (sa règle du 20 décembre 2026).
  const releve = await releveDuDossier(ctx, enCours);
  const lignes = releve.lignes;
  // **L'année, à côté du dossier** — sa demande du 8 novembre 2026, planche
  // `appli/soignee/banque-entrees-sorties.html` : « à côté, une autre case pour
  // voir toutes les dépenses depuis le 1er janvier ». Elle commence au premier
  // jour que la banque a donné quand il est plus tard (`debutCouvert`) : une
  // année comptée sur 90 jours ne se dit pas « l'année ».
  const annee = au.slice(0, 4);
  const debutAnnee = debutCouvert(`${annee}-01-01`, premierJour);
  const [releveAnnee, tickets, factures, aPayer, enAttente, entreprise, patron] = await Promise.all([
    releveDesJours(ctx, debutAnnee, au),
    ticketsLibres(ctx, debutDesTickets(du, lignes), au),
    facturesRecuesLibres(ctx),
    facturesAPayer(ctx),
    facturesARapprocher(ctx),
    getEntreprise(ctx),
    estProprietaire(ctx),
  ]);
  // **Ouvrir ses comptes au-dehors est un geste de patron** : la facturation,
  // qui voit cet écran, ne voit pas la porte (`votre-comptable/actions.ts`).
  const votreComptable = patron ? porteDuComptable((await accesDeLEntreprise(ctx)).personnes) : null;
  // La ligne des jours travaillés : un artisan seul n'a personne à compter.
  const salaries = Math.min(MAX_SALARIES, entreprise?.nombreSalaries ?? 0);
  const mois = moisEtAnnee(moisDuJour(jourIso(maintenant))).split(" ")[0];
  const joursTravailles = salaries > 0 ? `${enCapitale(mois)}, ${nombreAccorde(salaries, "salarié", "salariés")}` : null;

  // **Une seule façon de lire une ligne et de dire une période**, pour le dossier
  // comme pour l'année : deux écritures finiraient par compter autrement.
  const enLigneDuDossier = (l: (typeof lignes)[number]) => ({
    jour: l.jour,
    montant: l.montant,
    sens: l.sens,
    categorie: categorieDeLaLigne({ sens: l.sens, libelle: l.libelle, natureDuTicket: l.ticket?.nature ?? null, justification: l.justification }),
    aJustifier: ligneAJustifier(l),
    ticketPerdu: l.justification === "ticket_perdu",
    paiementAPart: l.paiementAPart,
  });
  // L'état (« 6 à justifier ») ne se dit que dans le dossier : c'est lui seul
  // que le comptable reçoit, et une ligne de février déjà partie n'attend rien.
  const enPeriode = (r: ResumePeriode, nom: string, avecEtat: boolean): Periode => ({
    cle: r.cle,
    nom,
    etat: avecEtat ? etatDeLaPeriode(r) : null,
    manque: avecEtat && r.aJustifier > 0,
    perdus: avecEtat ? ticketsPerdusEnMots(r.ticketsPerdus) : null,
    sorties: totalSigne(r.sorties, "sortie"),
    entrees: totalSigne(r.entrees, "entree"),
    parCategorie: r.parCategorie,
    totalSorties: r.sorties,
  });
  // Une ligne et un règlement se comptent de même : tous deux sont ce qui est sorti ou entré.
  const enLignes = (r: ReleveCompte): LigneDuDossier[] => [...r.lignes.map(enLigneDuDossier), ...r.reglements.map(reglementEnLigne)];
  const dossier = enLignes(releve);

  // Ce qui attend sa réponse : les sorties sans pièce, avec ce que le Check up
  // en dit, les tickets qui ne disent pas leur paiement ou en double, et les
  // virements reçus que rien ne justifie encore. Les plus récents d'abord,
  // comme les périodes.
  const sansPiece = lignes.filter((l) => l.sens === "sortie" && l.justification === null);
  const verdicts = checkUp(
    sansPiece.map((l) => ({ id: l.id, jour: l.jour, montant: l.montant })),
    tickets.map(pourLeCheckUp)
  );
  const aRegarder: ARegarder[] = [
    ...[...sansPiece].reverse().map((l) => {
      const v = verdicts.get(l.id);
      return carteDeLaLigne(l, v?.genre === "choix" ? tickets.filter((t) => v.ticketIds.includes(t.id)) : [], []);
    }),
    ...[...lignes, ...releve.horsCompte]
      .filter((l) => l.attente !== null)
      .reverse()
      .map((l) => carteDeLaLigne(l, [], [])),
    ...lignes
      .filter((l) => l.sens === "entree" && ligneAJustifier(l))
      .reverse()
      .map((l) => carteDeLaLigne(l, [], enAttente)),
  ];
  // **Sans banque, le point compte ses pièces** et les mois n'ont pas d'état :
  // rien ne peut dire qu'une dépense manque. Une ligne qui attend sa pièce, elle,
  // se dit toujours.
  const compte = pointSansBanque(pointDuReleve(releve, liaison !== null));

  const periodes = Object.fromEntries(
    (["mois", "trimestre", "annee"] as Decoupage[]).map((d) => [
      d,
      // **« 2026 » ne compte plus dix jours en se disant l'année** (sa remarque du
      // 8 novembre 2026) : une période que le dossier entame dit où elle commence.
      resumerPeriodes(dossier, d, releve.horsCompte).map((r) => enPeriode(r, libelleDansLeDossier(r.cle, du), compte === null)),
    ])
  ) as Record<Decoupage, Periode[]>;

  const ligneAnnee = enLignes(releveAnnee);
  const toutLAnnee = debutAnnee === `${annee}-01-01`;
  const totalDossier = totauxDuReleve(dossier);
  const totalAnnee = totauxDuReleve(ligneAnnee);
  const vueAnnee = {
    titre: toutLAnnee ? "Depuis le 1ᵉʳ janvier" : `Depuis le ${jourEtMois(debutAnnee)}`,
    sous: toutLAnnee ? `toute l’année ${annee}` : "la banque n’a rien donné avant",
    sorties: totalSigne(totalAnnee.sorties, "sortie"),
    entrees: totalSigne(totalAnnee.entrees, "entree"),
    periodes: [
      ...resumerPeriodes(ligneAnnee, "annee").map((r) => enPeriode(r, `${annee}, ${duJourAuJour(debutAnnee, au)}`, false)),
      // Les mois dans l'ordre du calendrier, janvier d'abord, comme sur sa planche.
      ...resumerPeriodes(ligneAnnee, "mois")
        .reverse()
        .map((r) => enPeriode(r, libellePeriode(r.cle), false)),
    ],
  };

  const perdus = lignes.filter((l) => l.justification === "ticket_perdu").length;

  return (
    <div style={{ backgroundColor: colors.cream, color: colors.ink, fontFamily: font.body, minHeight: "100%" }}>
      <div className="pb-16">
        <EnTeteEcran
          retour={{ href: "/termines", libelle: "Retour aux chantiers terminés" }}
          action={<BoutonAssistant />}
          actionPlacee="retour"
          assistant={false}
          titre="Pour mon comptable"
        />
        <DossierEnCours
          dossier={{ du, premier, aujourdhui: au, finProposee: finProposee({ du, aujourdhui: au, moisFin: entreprise?.moisFinExercice ?? MOIS_FIN_PAR_DEFAUT }) }}
          banque={liaison ? { nom: liaison.banque || "Banque reliée", lue: liaison.luLe ? jourLisible(jourIso(liaison.luLe)) : null } : null}
          perdus={ticketsPerdusEnMots(perdus)}
          compte={compte}
          periodes={periodes}
          totalDossier={{ sorties: totalSigne(totalDossier.sorties, "sortie"), entrees: totalSigne(totalDossier.entrees, "entree") }}
          annee={vueAnnee}
          aRegarder={aRegarder}
          aPayer={cartesAPayer(aPayer)}
          factures={facturesAffichees(factures)}
          joursTravailles={joursTravailles}
          votreComptable={votreComptable}
        />
      </div>
    </div>
  );
}
