import Link from "next/link";
import EnTeteEcran from "@/components/atlas/EnTeteEcran";
import BoutonAssistant from "@/components/atlas/BoutonAssistant";
import NumeroDeDocument from "@/components/atlas/NumeroDeDocument";
import { colors, font } from "@/lib/design-tokens";
import { getCurrentCtx } from "@/server/session-ctx";
import { estProprietaire } from "@/server/autorisation";
import { getEntreprise } from "@/server/repositories/entreprises";
import {
  enAttenteParPeriode,
  libellePeriode,
  lirePeriode,
  periodeCourante,
  PERIODICITE_TVA_PAR_DEFAUT,
} from "@/server/periode-tva";
import { jourLisible, jourEtMois, jourIso } from "@/lib/jour";
import { centimesEnEuros, enEuros } from "@/lib/euros";
import { finDeLAchat, type CorrectionDeTva } from "@/lib/tva-des-achats";
import FrisePeriodes from "./FrisePeriodes";
import LigneMontant from "./LigneMontant";
import RythmeTva from "./RythmeTva";
import AchatsTva from "./AchatsTva";
import EnAttenteDePaiement from "./EnAttenteDePaiement";
import { after } from "next/server";
import { virementsParFacture } from "@/lib/virement-en-mots";
import { lireLaBanque } from "@/server/banque/lecture";
import { questionsEnAttente } from "@/server/banque/questions";
import { receptionsDesFactures } from "@/server/repositories/envois-factures";
import { receptionEnMots } from "@/lib/reception-facture";
import { acomptesSansTvaFigee, facturesEnAttente } from "@/server/repositories/paiements-facture";
import { phraseDesAcomptesEnAttente } from "@/lib/exigibilite-tva";
import { facturesAPayer } from "@/server/repositories/pour-mon-comptable";
import { achatsAuPayeParADemander, questionsDeDouble, type AchatTva } from "@/server/repositories/achats-tva";
import { tvaDeLaPeriode } from "@/server/tva-courante";
import { casesDeLaDeclaration, natureEnMots, recuperation, refusDePasEncorePaye } from "@/lib/achat-tva";
import CasesDeLaDeclaration from "./CasesDeLaDeclaration";
import CompleterRepas from "./CompleterRepas";
import PayeParDuTicket from "./PayeParDuTicket";
import PayerLaFacture from "./PayerLaFacture";
import EnDouble from "./EnDouble";
import { facturesAvecAncienIban, piecesDuReleve } from "@/server/repositories/factures";
import { joursDeLaPiece, lienDeLaPiece } from "./piece-du-releve";
import { garderLaPage } from "@/server/garde-page";

export const dynamic = "force-dynamic";

// Relevé de TVA collectée (docs/AGENT.md §2.3 et §6).
//
// Calculé à partir des factures émises, jamais stocké.
//
// **Les tailles du 26 octobre 2026** — sa planche « Proposé »
// (`appli/soignee/termines-tva.html`), retenue : rien sous 13 px, le second
// plan à l'encre douce plutôt qu'au gris, les noms en serif 18 px. Le dessin
// ne bouge pas ; il se lit au soleil. Atlas PRÉPARE ce
// relevé ; il ne le déclare pas. La mention en bas d'écran le dit au patron
// plutôt que de le lui laisser supposer.
//
// ─── L'ÉCRAN EST UNE ADDITION — refonte du 3 septembre 2026 ─────────────────
//
// Il ouvrait sur DEUX RÉGLAGES, avant son titre et avant le moindre chiffre :
// le rythme du relevé, puis le régime d'exigibilité avec ses deux lignes, son
// encart d'écart et sa phrase de prudence. Mesuré sur son écran de 390 × 664,
// le « Reste à payer » — la seule raison d'ouvrir cet écran — tombait sous la
// ligne de flottaison. Il fallait faire défiler pour voir le chiffre qu'on
// venait chercher. Il l'a nommé lui-même.
//
// Les trois montants formaient par ailleurs trois objets différents : deux
// tuiles centrées côte à côte, puis un encadré. Rien ne disait que le troisième
// est la soustraction des deux premiers, et deux montants centrés de longueurs
// différentes ne partagent aucun bord — or un chiffre se compare sur sa colonne
// des unités.
//
// D'où la forme retenue sur maquette, et validée par lui : **deux termes, un
// trait, un total**, alignés à droite sur la même colonne, chacun copiable —
// y compris le reste, qui ne l'était pas et qui est pourtant le seul des trois
// qu'il recopie pour payer.
//
// ─── UNE SEULE LOGIQUE — sa planche du 12 septembre 2026 ─────────────────
//
// `appli/ma-tva-une-seule-logique.html`, retenue trait pour trait : *« TVA
// encaissée − TVA récupérable = TVA à payer. Un règlement noté, une TVA
// comptée. Pas d'explications, des montants. »*
//
// Ce qui a quitté l'écran : la ligne de provenance et sa feuille, où vivaient le
// rythme ET le régime d'exigibilité. Le rythme reste ici, en un mot sous les
// mois (`RythmeTva`) — *« il faut pouvoir passer de mensuelle à trimestrielle
// sur cette page »*. Le régime encaissements / débits, lui, rejoint le rythme
// dans « Mon entreprise » (`reglages/ExigibiliteTva.tsx`) : le brief voulait le
// SUPPRIMER, le prenant pour un mode manuel et un mode automatique ; c'est un
// régime fiscal posé le 14 août à sa demande, et le retirer fausserait la TVA
// de qui a opté pour les débits. Sorti de la vue, pas du produit.
//
// Les trois montants portent leur mot entier — « TVA collectée », « TVA
// déductible », « TVA à payer » — et le dernier devient « Crédit de TVA »
// plutôt qu'un moins. Les deux gestes d'achat passent SOUS le total. Puis
// l'écran suit l'ordre : ce qui reste À FAIRE (les factures en attente), et
// les deux PREUVES, où chaque ligne dit son TTC et sa TVA, et finit sur son
// total.

export default async function ReleveTvaPage({
  searchParams,
}: {
  searchParams: Promise<{ annee?: string; t?: string }>;
}) {
  await garderLaPage();
  const { annee, t } = await searchParams;

  const ctx = await getCurrentCtx();
  /**
   * **DEUX DÉCLARATIONS FAITES AUX IMPÔTS, ET ELLES SONT AU PATRON.**
   *
   * Le rythme du relevé et le moment où la TVA devient exigible s'écrivent par
   * `exigerProprietaire` (`reglages/actions.ts`, `tva/actions.ts`) — c'était
   * déjà vrai avant ce lot, et cela ne bouge pas.
   *
   * **Mais l'écran, lui, s'est ouvert au rôle « Facturation » le 30 août 2026.**
   * Elle y voyait donc deux réglages qu'un appui aurait laissés muets : le
   * serveur refuse, et un refus sans explication se lit comme une panne.
   *
   * **Depuis le 3 septembre 2026, elle en LIT l'état sans pouvoir y toucher** :
   * le rythme s'écrit sous les mois, sans trait ni geste pour elle (`RythmeTva`,
   * `modifiable`). Le régime, lui, n'est plus sur cet écran depuis le
   * 12 septembre : la mention du bas dit ce que le relevé compte — règlements
   * ou factures émises —, et c'est tout ce qu'elle a besoin de savoir.
   */
  //
  // **La périodicité vient de l'entreprise, jamais de l'adresse.** Elle
  // commande le découpage ET la lecture du numéro : « 12 » est un mois valide
  // et un trimestre absurde. La lire ici, avant tout le reste, évite qu'un
  // réglage changé laisse passer une adresse qui ne veut plus rien dire.
  //
  // Les deux lues ensemble : aucune n'attend l'autre (24 décembre 2026,
  // `docs/lot-ecrans-sans-ceremonie.md`).
  const [patron, entreprise] = await Promise.all([estProprietaire(ctx), getEntreprise(ctx)]);
  const periodicite = entreprise?.periodiciteTva ?? PERIODICITE_TVA_PAR_DEFAUT;

  // Une adresse illisible ramène à la période courante : un paramètre bricolé
  // à la main ne doit pas produire d'écran vide et inexplicable.
  const periode = lirePeriode(periodicite, annee, t) ?? periodeCourante(periodicite);
  const courante = periodeCourante(periodicite);

  // **L'attente n'est pas bornée à la période affichée**, et c'est délibéré :
  // une facture d'avril qu'on n'a jamais encaissée doit se voir en août, sinon
  // elle se perd — et une TVA jamais déclarée finit par se remarquer ailleurs.
  const maintenant = new Date();
  const { releve, achats: tva, collectee, reste } = await tvaDeLaPeriode(ctx, periode);
  const { achats, corrections, deductible, autoliquide } = tva;
  const montres = achats.map((a) => a.id);
  const [pieces, payeParADire, aPayer, enDouble, enAttente, aPrevenir, virements, sansDevis] = await Promise.all([
    piecesDuReleve(releve),
    achatsAuPayeParADemander(ctx, montres),
    facturesAPayer(ctx).then((f) => new Set(f.map((a) => a.id))),
    questionsDeDouble(ctx, montres),
    facturesEnAttente(ctx),
    // Ce qui reste à signaler après un changement d'IBAN. Vide presque
    // toujours — et rien ne s'affiche alors.
    facturesAvecAncienIban(ctx),
    // **La même question que l'accueil, sur la ligne de la facture** — ses
    // choix du 23 octobre 2026 (variante A).
    questionsEnAttente(ctx, maintenant),
    acomptesSansTvaFigee(ctx),
  ]);
  const acomptesSansDevis = phraseDesAcomptesEnAttente(sansDevis);
  // Comme l'accueil : la banque se lit après l'affichage, une fois par
  // demi-heure au plus (`lireLaBanque`). Sans banque reliée, rien ne se passe.
  after(() => lireLaBanque(ctx, { maintenant }).then(() => undefined));
  const autoliquides = achats.filter((a) => a.autoliquidation);
  const dues = corrections.filter((c) => c.parts.some((p) => p.autoliquidee !== 0));
  // La ligne de la déclaration de chaque montant, par son taux ; en franchise, rien.
  const cases = autoliquide.tva > 0 ? casesDeLaDeclaration(autoliquide.parTaux.map((p) => p.taux), entreprise?.regimeTva === "franchise") : null;
  const taxeAuTaux = (taux: number) => centimesEnEuros(autoliquide.parTaux.find((p) => p.taux === taux)?.tva ?? 0);
  const taxeParLigne = { "08": taxeAuTaux(20), "09": taxeAuTaux(5.5) };
  // **Le chiffre des mois oubliés** (planche `appli/tva-paiements-oublies.html`,
  // la B). Aux débits, rien n'attend : tout est déclaré à l'émission, et la
  // liste d'attente n'y est pas montrée — un chiffre pointerait vers le vide.
  const oublies = enAttenteParPeriode(
    periodicite,
    releve.regime === "encaissements" ? enAttente.map((f) => f.dateEmission) : [],
    courante
  );

  // **Ce que les clients ont fait des factures qui attendent** — sa demande du
  // 9 septembre 2026. Après le `Promise.all` et non dedans : la liste des
  // factures à interroger sort de `enAttente`. Une seule requête pour toutes,
  // jamais une par ligne.
  //
  // **Mis en mots ICI, sur le serveur** : une heure formatée par le téléphone
  // changerait selon l'appareil qui la lit, et une preuve qui change d'heure
  // selon qui la regarde ne prouve rien (`src/lib/reception-facture.ts`).
  const receptionsBrutes = await receptionsDesFactures(
    ctx,
    enAttente.map((f) => f.id)
  );
  const receptions = Object.fromEntries(
    [...receptionsBrutes].map(([id, r]) => [id, receptionEnMots(r)])
  );

  return (
    <div style={{ backgroundColor: colors.cream, color: colors.ink, fontFamily: font.body, minHeight: "100%" }}>
      <div className="pb-16">
        {/* La flèche de retour et l'assistant partagent la rangée du haut :
            c'est la grammaire commune (`EnTeteEcran`), et elle libère toute la
            largeur pour « 3e trimestre 2026 », qui se cassait en deux lignes
            quand la bulle lui prenait son coin droit. */}
        <EnTeteEcran
          retour={{ href: "/termines", libelle: "Retour aux chantiers terminés" }}
          action={<BoutonAssistant />}
          actionPlacee="retour"
          assistant={false}
          titre={libellePeriode(periode)}
        />
        {/* « Ma TVA » en clair sous le mois, sa planche du 25 octobre 2026 :
            le surtitre commun (9,5 px, capitales espacées) ne se lisait pas.
            Posé ici et non dans `EnTeteEcran`, que soixante-dix écrans
            partagent et qu'il n'a pas demandé de changer. */}
        <p className="mt-2 px-[26px] text-[15px] font-bold" style={{ color: colors.or }}>
          Ma TVA
        </p>

        <FrisePeriodes
          periodicite={periodicite}
          annee={periode.annee}
          numero={periode.numero}
          anneeCourante={courante.annee}
          numeroCourant={courante.numero}
          oublies={oublies}
        />

        {/* **Le rythme, sous les mois, en un mot qui s'appuie** — et rien
            d'autre : le régime d'exigibilité est parti dans « Mon entreprise »
            (`reglages/ExigibiliteTva.tsx`). La planche du 12 septembre 2026 ne
            veut qu'une logique ici. */}
        <RythmeTva actuelle={periodicite} modifiable={patron} />

        {/* ─── L'addition ───────────────────────────────────────────────── */}
        <section className="mt-[22px] px-6" aria-label="Le relevé de la période">
          {/* **Le mot ouvre la page à la calculette, le chiffre copie** — sa
              planche du 25 septembre 2026 (`appli/tva-collectee-a-la-calculette.html`) :
              chaque colonne s'y additionne, avec le taux de chaque ligne. */}
          <LigneMontant
            libelle="TVA collectée"
            montant={centimesEnEuros(collectee)}
            marque="montant-collectee"
            teinte={colors.carteBleuTexte}
            lien={`/termines/tva/collectee?annee=${periode.annee}&t=${periode.numero}`}
          />
          {autoliquide.tva !== 0 && (
            <p className="-mt-1 pb-1 text-[13.5px]" style={{ color: colors.inkSoft }} data-atlas="dont-autoliquidee">
              Dont {centimesEnEuros(autoliquide.tva)} autoliquidée, sur une base de {centimesEnEuros(autoliquide.base)}.
            </p>
          )}
          {acomptesSansDevis && (
            <p className="-mt-1 pb-1 text-[13.5px]" style={{ color: colors.inkSoft }} data-atlas="acomptes-sans-devis">
              {acomptesSansDevis}
            </p>
          )}
          {cases && <CasesDeLaDeclaration cases={cases} base={centimesEnEuros(autoliquide.base)} taxeParLigne={taxeParLigne} />}
          <LigneMontant
            // Un mois où une correction reprend plus qu'il ne déduit : le mot
            // change, comme « Crédit de TVA » plus bas.
            libelle={deductible < 0 ? "TVA à reverser" : "TVA déductible"}
            montant={centimesEnEuros(Math.abs(deductible))}
            marque="montant-deductible"
            negatif={deductible >= 0}
            teinte={colors.carteVertTexte}
            lien={`/termines/tva/deductible?annee=${periode.annee}&t=${periode.numero}`}

          />

          <div className="mt-3 h-px" style={{ backgroundColor: colors.line }} aria-hidden="true" />

          {/* **Le reste peut être NÉGATIF, et c'est un état normal** : le mois
              où l'on achète une machine sans facturer grand-chose donne un
              crédit de TVA. Le borner à zéro cacherait le mois où le patron a
              le plus besoin de savoir.

              **Et l'on n'écrit jamais un moins devant** — sa planche du
              12 septembre 2026 : *« ne jamais afficher simplement un montant
              négatif »*. C'est le MOT qui change : « TVA à payer » devient
              « Crédit de TVA », et le chiffre reste ce qu'il est, positif. Un
              « − 20 € » sous « à payer » se lisait à l'envers : on ne paie
              rien, c'est l'État qui doit. */}
          <LigneMontant
            libelle={reste < 0 ? "Crédit de TVA" : "TVA à payer"}
            montant={centimesEnEuros(Math.abs(reste))}
            marque="montant-reste"
            total
          />

          {/* **Sous le chiffre, les deux gestes qui le changent.** Sa retouche
              du 12 septembre : *« Scanner et À la main, mets-les sous la TVA à
              payer, au-dessus de Factures en attente »*. Entre la déductible
              et le trait, ils coupaient l'addition en deux. */}
          <AchatsTva
            aujourdHui={jourIso(new Date())}
            periodicite={periodicite}
            annee={periode.annee}
            numero={periode.numero}
            arrets={tva.arrets}
          />
        </section>

        {/* **« L'endroit en attente »**, sa demande du 14 août 2026 : la facture
            partie chez le client attend ici, et un appui la fait entrer au
            relevé. Placé AVANT les deux preuves : c'est ce qui reste à faire,
            et ça se lit avant ce qui est fait. */}
        <EnAttenteDePaiement
          virements={virementsParFacture(virements)}
          aPrevenir={aPrevenir}
          receptions={receptions}
          regime={releve.regime}
          aujourdHui={jourIso(new Date())}
          factures={enAttente.map((f) => ({
            id: f.id,
            numeroCommercial: f.numeroCommercial,
            dateEmission: f.dateEmission,
            clientNom: f.clientNom,
            totalTtc: f.totalTtc,
            reste: f.reste,
            etat: f.etat,
            paiements: f.paiements.map((p) => ({
              id: p.id,
              date: p.date,
              montant: p.montant,
              moyen: p.moyen,
              origine: p.origine,
              factureDAcompte: p.factureDAcompte,
            })),
            retires: f.retires.map((r) => ({
              id: r.id,
              date: r.date,
              montant: r.montant,
              retireLe: jourIso(r.retireLe),
            })),
          }))}
        />

        {/* ─── La preuve du premier terme ───────────────────────────────── */}
        {/* **Chaque ligne dit son TTC ET sa TVA, chacun avec son mot** — sa
            planche du 12 septembre 2026 : *« l'utilisateur ne doit jamais
            devoir deviner si le montant affiché correspond au TTC ou à la
            TVA »*. Une seule colonne de chiffres ne le disait pas.

            **Ce qu'une ligne EST dépend du régime**, et la ligne le sait
            (`motif`) : aux encaissements ce sont les règlements d'une
            facture — « Règlement encaissé » à sa date, « Règlements
            encaissés » du premier au dernier ; aux débits c'est la facture
            entière — « Facture émise », à sa date d'émission. Écrire
            « règlement » sous les débits mentirait sur ce qui est compté. */}
        <section className="mt-[34px] px-6" data-atlas="preuve-collectee">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-[22px]" style={{ color: colors.ink, fontFamily: font.display }}>
              TVA collectée
            </h2>
            <span className="text-[14px] tabular-nums" style={{ color: colors.inkSoft }}>
              {releve.lignes.length > 0 &&
                (releve.regime === "encaissements"
                  ? `${releve.lignes.length} règlement${releve.lignes.length > 1 ? "s" : ""}`
                  : `${releve.lignes.length} facture${releve.lignes.length > 1 ? "s" : ""}`)}
            </span>
          </div>
          <p className="mt-2 text-[13px] font-semibold uppercase tracking-[0.12em]" style={{ color: colors.inkSoft }}>
            Vos factures
          </p>

          {releve.lignes.length === 0 && autoliquides.length === 0 && dues.length === 0 ? (
            <p className="mt-4 text-center text-[15px]" style={{ color: colors.inkSoft }}>
              {releve.regime === "encaissements"
                ? "Aucun règlement reçu sur cette période."
                : "Aucune facture émise sur cette période."}
            </p>
          ) : (
            <ul className="mt-2 flex flex-col">
              {/* **Une ligne par facture** (sa planche A du 26 décembre 2026,
                  annoncée pour cette liste aussi) : ses règlements de la
                  période additionnés, comme sur « TVA collectée ». Une facture
                  payée en trois fois revenait ici trois fois. */}
              {/* **La ligne entière ouvre la facture envoyée**, sa demande du
                  24 septembre 2026, *« comme sur la page Terminés, je clique
                  sur la zone du client et ça ouvre la facture »*
                  (`appli/ouvrir-la-facture-depuis-la-tva.html`). Rien ne la
                  signale : il a refusé le nom souligné en doré. Elle s'ouvre
                  surlignée, comme depuis « TVA collectée » (`lienDeLaPiece`). */}
              {pieces.map((p) => {
                const [l] = p.lignes;
                const plusieurs = p.lignes.length > 1;
                const href = lienDeLaPiece(p, releve.regime, periode);
                const contenu = (
                  <>
                    <p className="truncate text-[18px]" style={{ color: colors.ink, fontFamily: font.display }}>
                      {l.clientNom ?? "Client non renseigné"}
                    </p>
                    <p className="mt-0.5 text-[14px]" style={{ color: colors.inkSoft }}>
                      {/* Aux débits, un avoir retire sa TVA sous SON numéro (§413) :
                          l'appeler « Facture » ferait chercher la mauvaise pièce. */}
                      {/* Sans devis, l'acompte a pour pièce sa facture d'acompte (0274),
                          les mots de sa ligne sur la facture (« Acompte, facture … »). */}
                      {l.motif === "avoir" ? "Avoir" : l.motif === "acompte" ? (l.sansDevis ? "Acompte, facture" : "Acompte, devis") : "Facture"} n°{" "}
                      <NumeroDeDocument valeur={l.numeroCommercial} />,{" "}
                      {plusieurs
                        ? `${p.lignes.length} ${l.motif === "acompte" ? "acomptes" : "règlements"}, ${joursDeLaPiece(p, jourLisible)}`
                        : `${l.motif === "paiement" ? "règlement du" : l.motif === "acompte" ? "reçu le" : l.motif === "avoir" ? "émis le" : "émise le"} ${jourLisible(l.dateEmission)}`}
                    </p>
                    <Paire
                      quoi={
                        l.motif === "paiement"
                          ? plusieurs ? "Règlements encaissés" : "Règlement encaissé"
                          : l.motif === "acompte"
                            ? plusieurs ? "Acomptes reçus" : "Acompte reçu"
                            : l.motif === "avoir" ? "Avoir émis" : "Facture émise"
                      }
                      combien={`${enEuros(Number(p.totalTtc))} TTC`}
                    />
                    <Paire quoi="TVA collectée" combien={enEuros(Number(p.totalTva))} tva />
                  </>
                );
                return (
                  <li key={p.cle} style={{ borderTop: `1px solid ${colors.lineSoft}` }}>
                    {href === undefined ? (
                      <div className="py-3">{contenu}</div>
                    ) : (
                      <Link href={href} data-atlas="ouvrir-la-facture" className="block py-3">
                        {contenu}
                      </Link>
                    )}
                  </li>
                );
              })}
              {/* La TVA autoliquidée d'un sous-traitant : due par lui, au jour
                  du paiement, sur le hors taxe de sa facture. */}
              {autoliquides.map((a) => (
                <li key={a.id} className="py-3" style={{ borderTop: `1px solid ${colors.lineSoft}` }} data-atlas="collectee-autoliquidee">
                  <p className="truncate text-[18px]" style={{ color: colors.ink, fontFamily: font.display }}>
                    {a.fournisseur}
                  </p>
                  <p className="mt-0.5 text-[14px]" style={{ color: colors.inkSoft }}>
                    Autoliquidation, payée le {jourEtMois(a.dateAchat)}. {finDeLAchat(a.ensuite)}
                  </p>
                  {a.totalTtc && <Paire quoi="Facture reçue" combien={`${enEuros(Number(a.totalTtc))} HT`} />}
                  <Paire quoi="TVA due" combien={enEuros(Number(a.tvaAutoliquidee))} tva />
                </li>
              ))}
              {dues.map((c) => (
                <LigneDeLaCorrection key={c.achatId} c={c} quoi="TVA due" montant="HT" laquelle={(p) => p.autoliquidee} />
              ))}
              <Total quoi="Total collectée" combien={centimesEnEuros(collectee)} marque="total-collectee" />
            </ul>
          )}
        </section>

        {/* ─── La preuve du second ──────────────────────────────────────── */}
        <section className="mt-[34px] px-6" data-atlas="preuve-deductible">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-[22px]" style={{ color: colors.ink, fontFamily: font.display }}>
              TVA déductible
            </h2>
            <span className="text-[14px] tabular-nums" style={{ color: colors.inkSoft }}>
              {achats.length > 0 && `${achats.length} achat${achats.length > 1 ? "s" : ""}`}
            </span>
          </div>
          {/* La liste garde son mot juste : ce qu'il ajoute, ce sont des
              ACHATS. « TVA déductible », c'est ce que l'administration en
              fait. */}
          <p className="mt-2 text-[13px] font-semibold uppercase tracking-[0.12em]" style={{ color: colors.inkSoft }}>
            Vos achats
          </p>

          {achats.length === 0 && corrections.length === 0 ? (
            <p className="mt-4 text-center text-[15px]" style={{ color: colors.inkSoft }}>
              Rien encore. Scannez un ticket, ou écrivez-le.
            </p>
          ) : (
            <ul className="mt-2 flex flex-col">
              {achats.map((a) => (
                <li
                  key={a.id}
                  data-atlas="ligne-achat"
                  className="py-3"
                  style={{ borderTop: `1px solid ${colors.lineSoft}` }}
                >
                  <p className="truncate text-[18px]" style={{ color: colors.ink, fontFamily: font.display }}>
                    {a.fournisseur}
                  </p>
                  <p className="mt-0.5 text-[14px]" style={{ color: colors.inkSoft }}>
                    {a.autoliquidation ? `Payée le ${jourEtMois(a.dateAchat)}` : jourEtMois(a.dateAchat)}
                    {natureEnMots(a) && `. ${natureEnMots(a)}${a.autoliquidation ? ", autoliquidée" : ""}`}
                    {(natureEnMots(a) || a.ensuite) && `. ${finDeLAchat(a.ensuite)}`}
                  </p>
                  {/* Le TTC n'est pas toujours connu — un achat écrit à la main
                      peut ne porter que sa TVA. Sans lui, la ligne ne dit que
                      ce qu'elle sait ; elle n'invente pas un montant. Une
                      facture autoliquidée n'a que son hors taxe. */}
                  {a.totalTtc && <Paire quoi="Montant" combien={`${enEuros(Number(a.totalTtc))} ${a.autoliquidation ? "HT" : "TTC"}`} />}
                  <LigneTvaAchat achat={a} />
                  {(() => {
                    const question = enDouble.get(a.id);
                    return question && <EnDouble key={question.autreId} question={question} />;
                  })()}
                  {payeParADire.has(a.id) && <PayeParDuTicket id={a.id} peutAttendre={refusDePasEncorePaye({ autoliquidee: a.autoliquidation, aUnTotal: a.totalTtc !== null }) === null} />}
                  {aPayer.has(a.id) && (
                    <>
                      <p className="mt-1 text-[14px]" style={{ color: colors.inkSoft }}>
                        Pas encore {a.facture ? "payée" : "payé"}
                      </p>
                      <PayerLaFacture a={{ id: a.id, dateAchat: a.dateAchat, facture: a.facture }} />
                    </>
                  )}
                </li>
              ))}
              {corrections.map((c) => (
                <LigneDeLaCorrection key={c.achatId} c={c} quoi="TVA déductible" montant="TTC" laquelle={(p) => p.deductible} />
              ))}
              <Total quoi="Total déductible" combien={centimesEnEuros(deductible)} marque="total-deductible" />
            </ul>
          )}
        </section>

        {/* **« vos règlements » ou « vos factures émises » : ce que le relevé
            compte VRAIMENT**, selon le régime. La mention ne doit pas dire
            « règlements » à qui déclare aux débits. */}
        <p className="mt-10 px-8 text-center text-[14px] leading-[1.55]" style={{ color: colors.inkSoft }}>
          Ce relevé est préparé par Cause à partir de vos{" "}
          {releve.regime === "encaissements" ? "règlements" : "factures émises"}. Il ne
          vaut pas déclaration : celle-ci reste à faire par votre outil
          comptable.
        </p>
      </div>
    </div>
  );
}

/**
 * « Intitulé   montant » — une ligne d'une preuve.
 *
 * **En doré quand c'est la TVA** — le mot ET le chiffre —, sa retouche du
 * 12 septembre 2026 : c'est la ligne qui alimente le total, et le total est
 * doré aussi. Le TTC reste en gris : il dit d'où vient le chiffre, il ne
 * compte pas.
 */
/**
 * La TVA d'un achat, telle qu'elle compte.
 *
 * *Sa demande du 13 octobre 2026 : tout se note, seul ce qui se récupère
 * compte.* Un achat d'avant ce jour (sans nature) garde sa ligne d'avant. Les
 * autres disent la TVA récupérée, ou « Non récupérable » avec la TVA payée à
 * côté, ou « Pas encore » pour un repas d'affaires sans ses preuves, qu'on
 * complète sur place. Le montant vient de la base, où la règle l'a posé ;
 * l'écran n'y refait aucun calcul (`CLAUDE.md` §3).
 */
function LigneTvaAchat({ achat: a }: { achat: AchatTva }) {
  // Autoliquidée : la même TVA que la collectée ; en franchise, elle ne se déduit pas.
  if (a.autoliquidation) {
    return Number(a.tvaDeductible) > 0 ? (
      <Paire quoi="TVA autoliquidée" combien={enEuros(Number(a.tvaDeductible))} tva />
    ) : (
      <p className="mt-[7px] flex items-baseline justify-between gap-2.5 text-[15px]" data-atlas="tva-non-comptee">
        <span style={{ color: colors.muted }}>TVA autoliquidée, non déductible</span>
        <span className="whitespace-nowrap" style={{ color: colors.muted }}>
          {enEuros(Number(a.tvaAutoliquidee))}
        </span>
      </p>
    );
  }
  if (a.nature === null || a.tvaTicket === null) {
    return <Paire quoi="TVA déductible" combien={enEuros(Number(a.tvaDeductible))} tva />;
  }
  if (Number(a.tvaDeductible) > 0) {
    return <Paire quoi="TVA récupérée" combien={enEuros(Number(a.tvaDeductible))} tva />;
  }
  const tvaTicket = Number(a.tvaTicket);
  const { manques } = recuperation({
    nature: a.nature,
    vehicule: a.vehicule,
    repas: a.repas,
    avecQui: a.avecQui,
    pourquoi: a.pourquoi,
    justificatif: Boolean(a.justificatif),
    totalTtc: a.totalTtc === null ? null : Number(a.totalTtc),
    tauxTva: a.tauxTva === null ? null : Number(a.tauxTva),
    tvaTicket,
  });
  const enAttente = a.nature === "repas" && a.repas === "affaires" && manques.length > 0;
  return (
    <>
      <p className="mt-[7px] flex items-baseline justify-between gap-2.5 text-[15px]" data-atlas="tva-non-comptee">
        <span style={{ color: colors.muted }}>TVA {enEuros(tvaTicket)}</span>
        <span className="whitespace-nowrap" style={{ color: colors.muted }}>
          {enAttente ? "Pas encore" : "Non récupérable"}
        </span>
      </p>
      {enAttente && (
        <CompleterRepas
          id={a.id}
          avecQui={a.avecQui}
          pourquoi={a.pourquoi}
          justificatif={Boolean(a.justificatif)}
          totalTtc={a.totalTtc === null ? null : Number(a.totalTtc)}
          tauxTva={a.tauxTva === null ? null : Number(a.tauxTva)}
          tvaTicket={tvaTicket}
        />
      )}
    </>
  );
}

/**
 * Ce qu'une correction change à un achat d'un mois déjà arrêté : la différence
 * seule, au mois où elle a été faite.
 */
function LigneDeLaCorrection({ c, quoi, montant, laquelle }: { c: CorrectionDeTva; quoi: string; montant: "TTC" | "HT"; laquelle: (p: CorrectionDeTva["parts"][number]) => number }) {
  const somme = (f: (p: CorrectionDeTva["parts"][number]) => number | null) => c.parts.reduce((s: number | null, p) => (s === null || f(p) === null ? null : s + f(p)!), 0);
  const [enPlus, tva] = [somme((p) => p.montant), somme(laquelle)];
  return (
    <li className="py-3" style={{ borderTop: `1px solid ${colors.lineSoft}` }} data-atlas="correction-de-tva">
      <p className="truncate text-[18px]" style={{ color: colors.ink, fontFamily: font.display }}>
        {c.fournisseur}
      </p>
      <p className="mt-0.5 text-[14px]" style={{ color: colors.inkSoft }}>
        {finDeLAchat(c)} Achat du {jourEtMois(c.dateAchat)}.
      </p>
      {enPlus !== null && enPlus !== 0 && <Paire quoi="Montant" combien={`${centimesEnEuros(enPlus)} ${montant}`} />}
      <Paire quoi={quoi} combien={centimesEnEuros(tva ?? 0)} tva />
    </li>
  );
}

function Paire({ quoi, combien, tva = false }: { quoi: string; combien: string; tva?: boolean }) {
  return (
    <p className="mt-[7px] flex items-baseline justify-between gap-2.5 text-[15px]">
      <span style={{ color: tva ? colors.or : colors.muted }}>{quoi}</span>
      <span
        className="whitespace-nowrap text-[17px]"
        style={{ color: tva ? colors.or : colors.ink, fontFamily: font.display, fontVariantNumeric: "tabular-nums" }}
      >
        {combien}
      </span>
    </p>
  );
}

/**
 * La ligne de total sous une preuve : le mot en noir gras, décalé à gauche du
 * chiffre ; le chiffre en doré gras, **dans la colonne des chiffres** — sa
 * demande du 12 septembre 2026 : *« le montant total aligné au dernier
 * chiffre »*. Un total qui ne tombe pas sous ses lignes ne se recompose pas à
 * la main (`CLAUDE.md` §4 bis).
 */
function Total({ quoi, combien, marque }: { quoi: string; combien: string; marque: string }) {
  return (
    <li
      data-atlas={marque}
      className="flex items-baseline justify-end gap-3.5 pt-3"
      style={{ borderTop: `1px solid ${colors.line}` }}
    >
      <span className="text-[13px] font-bold uppercase tracking-[0.1em]" style={{ color: colors.ink }}>
        {quoi}
      </span>
      <span
        className="whitespace-nowrap text-[21px] font-bold"
        style={{ color: colors.or, fontFamily: font.display, fontVariantNumeric: "tabular-nums" }}
      >
        {combien}
      </span>
    </li>
  );
}
