import { headers } from "next/headers";
import { originePublique } from "@/server/origine-publique";
import { notFound } from "next/navigation";
import { colors, font } from "@/lib/design-tokens";
import { getCurrentCtx } from "@/server/session-ctx";
import { getRole } from "@/server/autorisation";
import { peutGererDevis } from "@/lib/acces-roles";
import { getChantier } from "@/server/repositories/chantiers";
import { getClient } from "@/server/repositories/clients";
import { canalPourJoindre } from "@/lib/message-client";
import { getEntreprise } from "@/server/repositories/entreprises";
import { liensDesLignesDuChantier, listerLignesPrix } from "@/server/repositories/lignes-prix";
import { listerPrestationsDuDevis } from "@/server/repositories/prestations";
import { reponsesSousLesLignes } from "@/lib/reponses-sous-le-travail";
import { lireMarges, prixAchatCandidats } from "@/server/repositories/fournisseurs-partenaires";
import { getOuCreerDevisBrouillon, chargerDevisPourEcran, getAcomptesDevis } from "@/server/repositories/devis";
import { getBrouillon } from "@/server/repositories/brouillons-informations";
import { getNoteVocale } from "@/server/repositories/notes-vocales";
import { devisAPreparer } from "@/lib/devis-a-preparer";
import { signatureDuDevis, unLienExistePourLeDevis } from "@/server/repositories/envois-devis";
import { leconsComparables } from "@/server/repositories/lecons-prix";
import { rappelDePrix } from "@/lib/lecons-prix";
import DevisCompletClient from "./DevisCompletClient";
import { aideNoteDevisAMontrer } from "@/server/repositories/aide-note-devis";
import {
  PARAM_PROVENANCE,
  PARAM_RELANCE,
  PARAM_TRAVAIL_RELANCE,
  jourDeRelecture,
  lienRetourDeRelecture,
  travauxDeRelecture,
} from "@/lib/retour-au-planning";
import { retourDuDevis } from "@/lib/retour-du-devis";
import { avecCivilite, estUneEntreprise } from "@/lib/civilite";
import { ligneDeTvaFranchise, sousFranchise } from "@/lib/franchise-tva";
import { laCaseExiste } from "@/lib/services-a-la-personne";
import { lirePlaces } from "@/lib/places-du-papier";
import { montreLaReference } from "@/lib/tableau-en-cases";
import { formeQuiSImprime } from "@/server/repositories/allures-documents";
import { urssafDuDevis } from "@/server/repositories/avance-immediate";
import PreparationDictee from "./PreparationDictee";
import { garderLaPage } from "@/server/garde-page";
import { donneesDeLaMainOeuvre } from "@/server/chiffrage/main-oeuvre-choisie";
import { seDelie } from "@/lib/lier-en-forfait";

// **Une page où il n'y a que le devis.**
//
// Le patron, le 5 août 2026 : « je veux pouvoir cliquer sur un lien qui ouvre
// une page où, dans cette page, il n'y a QUE le devis — celui que je t'ai
// envoyé, celui d'Arborea. C'est pour les patrons qui auront envie de le
// remplir à la main, qui n'ont pas envie d'utiliser la note vocale. »
//
// D'où deux règles qui gouvernent cet écran, et qu'il ne faut pas défaire :
//
// 1. **Aucun décor d'application.** Pas de barre d'onglets (voir
//    `estEcranSansNavigation` dans `src/app/layout.tsx`), pas de titre d'écran,
//    pas de phrase d'explication. Une feuille de devis entourée d'onglets
//    redevient un écran d'application — exactement ce qu'elle ne doit pas être.
//    Seul subsiste un retour discret : une page sans sortie est un piège sur un
//    téléphone.
// 2. **La mise en page du papier**, reprise de `appli/devis-modele.html` : en-tête
//    avec les références à droite, titre, émetteur et client côte à côte,
//    tableau avec ses colonnes, totaux alignés à droite, conditions, cadre de
//    signature. C'est aussi ce que le PDF imprime (`ARCHITECTURE.md` §16) : ce
//    qui est à l'écran est ce que le client recevra.
export const dynamic = "force-dynamic";

// Reprise telle quelle du PDF : une validité affichée qui différerait de celle
// imprimée serait un engagement faux.
const VALIDITE = "30 jours";

export default async function DevisCompletPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await garderLaPage();
  const { id } = await params;
  const lus = await searchParams;
  const de = lus[PARAM_PROVENANCE];
  // **Relu depuis la carte d'un jour** (un devis expiré qui revient, 7 octobre
  // 2026) : le bouton du bas ramène à ce jour, à la question de la signature.
  const jourDeRelance = jourDeRelecture(lus[PARAM_RELANCE]);

  const ctx = await getCurrentCtx();
  const chantier = await getChantier(ctx, id);
  if (!chantier) notFound();

  // Même règle que l'écran Devis : un devis déjà envoyé se relit tel quel, en
  // lecture seule — le consulter ne doit jamais ouvrir une nouvelle version.
  const devisRow = (await chargerDevisPourEcran(ctx, id)) ?? (await getOuCreerDevisBrouillon(ctx, id));

  const [entreprise, client, lignes, brouillon, note, acomptes, mainOeuvre, liens, prestationsDuDevis] = await Promise.all([
    getEntreprise(ctx),
    chantier.clientId ? getClient(ctx, chantier.clientId) : Promise.resolve(null),
    listerLignesPrix(ctx, id),
    getBrouillon(ctx, id),
    getNoteVocale(ctx, id),
    getAcomptesDevis(ctx, devisRow.id),
    // La feuille « Main d'œuvre » (planche du 1er novembre 2026) : sa dictée,
    // son prix du jour par homme, et les prix de ses partenaires avec sa marge.
    donneesDeLaMainOeuvre(ctx, chantier),
    // Ses réponses à la grille, sous chaque travail (sa planche du 20 novembre
    // 2026) : lues dans leurs cases, nommées dans SES grilles.
    liensDesLignesDuChantier(ctx, id),
    listerPrestationsDuDevis(ctx, id),
  ]);
  const reponses = reponsesSousLesLignes(liens, prestationsDuDevis);

  // **Une dictée sans devis se traite ICI, à l'arrivée** — sa panne du 21 août
  // 2026 : il dicte chez sa cliente, ferme l'application, revient, ouvre le
  // chantier, et tombe sur une feuille vide. La règle vit dans une fonction
  // pure (`src/lib/devis-a-preparer.ts`) ; cet écran n'a qu'à l'appliquer.
  // **« Parti chez votre client » se VÉRIFIE, il ne se déduit plus du statut.**
  // Le statut se pose en deux temps — le devis se fige, puis le lien se crée —
  // et il existe entre les deux un état où le document est immuable et où le
  // client n'a rien reçu (`unLienExistePourLeDevis`).
  //
  // **Signé par son client, le cadre porte sa signature** (sa capture du
  // 7 décembre 2026) : le même accord, et le même nom, que l'exemplaire signé
  // (`composerLeDevisSigne`), lu dans le devis tel qu'il est parti.
  //
  // **Ses prix d'achat, sous la ligne qu'il tape** (sa planche du 20 novembre
  // 2026, `appli/le-prix-d-une-piece.html`). À qui rédige le devis, et à lui
  // seul : sa réponse du 20 novembre, *« le commercial, c'est celui qui va
  // rédiger les devis, forcément il doit pouvoir le voir »*. Un compte qui ne
  // rédige pas ne les reçoit pas, ni la mention du fournisseur sous une ligne.
  //
  // **Lues ensemble** (24 décembre 2026, `docs/lot-ecrans-sans-ceremonie.md`) :
  // aucune ne dépend d'une autre, et l'écran les attendait l'une après l'autre.
  const envoye = devisRow.statut === "envoye";
  const [lienParti, accordSigne, role, aideNote, urssaf, formeDuDevis] = await Promise.all([
    envoye ? unLienExistePourLeDevis(ctx, devisRow.id) : false,
    envoye ? signatureDuDevis(ctx, devisRow.id) : null,
    getRole(ctx),
    aideNoteDevisAMontrer(ctx.utilisateurId),
    urssafDuDevis(ctx, devisRow.id),
    formeQuiSImprime(ctx, "devis"),
  ]);
  const signature = accordSigne
    ? { ...accordSigne, nom: avecCivilite(devisRow.clientNom, devisRow.clientCivilite) }
    : null;

  const redige = role !== null && peutGererDevis(role);
  const proprietaire = role === "proprietaire";
  const prixDAchat = redige
    ? await Promise.all([prixAchatCandidats(ctx), lireMarges(ctx)]).then(([candidats, marges]) => ({
        candidats: candidats.filter((c) => c.rubrique === "fournisseur"),
        marges,
      }))
    : null;

  const aPreparer = devisAPreparer({
    aUneNoteVocale: note !== null,
    dicteeDejaAuDevis: note?.devisPrepareLe != null,
    nombreDeLignes: lignes.length,
    statutDevis: devisRow.statut,
  });

  // **Ce que l'agent a retenu de ses devis passés.**
  //
  // Calculé ici, côté serveur, et non dans l'écran : le rappel se déduit de la
  // mémoire de l'entreprise, qui ne traverse jamais jusqu'au navigateur — seule
  // la phrase à lire le fait.
  //
  // Le chantier en cours est exclu de sa propre mémoire : afficher « la
  // dernière fois : 1 400 € » juste sous une ligne à 1 400 € n'apprend rien et
  // donne l'impression d'un agent qui radote.
  //
  // **Les lignes ensemble, pas l'une après l'autre** (sa plainte du 24 décembre
  // 2026, *« ouvrir un devis via les clients »*, `docs/lot-ecrans-sans-
  // ceremonie.md`) : aucune ne dépend d'une autre, et la boucle les attendait
  // en file, deux transactions par ligne.
  const rappels: Record<string, { prix: string; phrase: string }> = {};
  const rappelsLus = await Promise.all(
    lignes.map(async (ligne) => {
      // La ligne ENTIÈRE, et pas seulement son libellé : son identifiant donne
      // accès aux prestations qu'elle vend, donc à l'espèce et à l'ordre de
      // grandeur qui décident si un chantier est vraiment comparable.
      const rappel = rappelDePrix(await leconsComparables(ctx, { libelle: ligne.libelle, id: ligne.id }, { chantierExclu: id }));
      return { ligne, rappel };
    })
  );
  for (const { ligne, rappel } of rappelsLus) if (rappel) rappels[ligne.id] = { prix: rappel.prix, phrase: rappel.phrase };

  // **D'où il vient, et donc où le ramener** — sa demande du 8 septembre 2026.
  // Sans provenance, rien ne bouge : c'est la fiche client, comme depuis le
  // 31 août. La flèche se décide ICI et non dans l'écran, parce qu'un écran ne
  // décide de rien (`CLAUDE.md` §3) — et parce que son libellé dépend du client,
  // qui vient d'être lu.
  const retour = retourDuDevis({ chantierId: id, clientId: chantier.clientId ?? null, de });

  // Le pourquoi vit dans `originePublique` — c'était « même code que l'écran du
  // devis parti », et c'est désormais LE même code.
  const origine = originePublique(await headers());

  return (
    <div
      style={{ backgroundColor: colors.rustTint, color: colors.ink, fontFamily: font.body, minHeight: "100dvh" }}
      className="px-3 py-4 sm:px-6 sm:py-8"
    >
      {/* Le retour et le micro vivent DANS l'écran client depuis le 15 août
          2026 : le micro doit toucher aux lignes du devis, donc à son état, et
          il se tient sur la même ligne que le retour — le retour à gauche, le
          micro à droite, comme sur la fiche du client. */}
      {aPreparer && <PreparationDictee chantierId={id} />}

      <DevisCompletClient
        // **Basculer la sous-traitance réécrit les taux en base** : la clé fait
        // repartir l'écran des lignes réelles, au lieu de garder l'état d'avant
        // dans ses `useState` (la même raison que la facture, `page.tsx`).
        key={`${devisRow.id}-${chantier.autoliquidation ? "sans-tva" : "tva"}`}
        chantierId={id}
        emetteurModifiable={proprietaire}
        // Une seule fois par compte, sa décision du 4 novembre 2026 (0163).
        aideNoteAMontrer={aideNote}
        sousTraitance={chantier.autoliquidation}
        // Le régime FIGÉ sur le devis décide, comme sur son papier : un devis
        // parti à 20 % avant la franchise se relit à 20 %.
        franchise={
          sousFranchise(devisRow.entrepriseRegimeTva, devisRow.tauxTva)
            ? ligneDeTvaFranchise(devisRow.dateEmission)
            : null
        }
        // Pour un client Entreprise, hors franchise : son choix B, décoché
        // d'office. La règle de « Entreprise » est celle de `civilite.ts`.
        sousTraitancePossible={
          entreprise?.regimeTva !== "franchise" && estUneEntreprise(client?.nom, client?.civilite ?? null)
        }
        // La case « Services à la personne » (migration 0178) : une entreprise
        // déclarée et un client particulier, la règle du serveur.
        servicesALaPersonne={devisRow.servicesALaPersonne}
        servicesALaPersonnePossible={laCaseExiste({
          declaree: entreprise?.sapDeclaree ?? false,
          clientNom: client?.nom,
          clientCivilite: client?.civilite ?? null,
        })}
        // L'avance immédiate (lot 3) : un client inscrit n'a pas d'acompte. La
        // liaison et l'inscription viennent d'ici ; la case, de l'écran.
        avanceImmediate={urssaf ?? null}
        devisId={devisRow.id}
        numeroCommercial={devisRow.numeroCommercial}
        dateEmission={devisRow.dateEmission}
        validite={VALIDITE}
        statut={devisRow.statut as "brouillon" | "envoye"}
        lienParti={lienParti}
        signature={signature}
        // **Son logo, sur l'écran où il regarde son devis** (18 août 2026).
        // Il l'avait posé dans « Devis & factures », vu dans l'aperçu de ce
        // réglage, puis constaté qu'il n'apparaissait pas ici : *« j'ai rajouté
        // un logo en haut à gauche mais il n'est pas visible »*. Le PDF le
        // portait déjà — c'est cet écran-ci qui ne le montrait pas.
        // Décoché « En tête de page » (« Placer mon logo », 9 décembre 2026),
        // le PDF ne le porte plus : cet écran non plus.
        logo={lirePlaces(entreprise?.docPlaces)?.tete?.visible === false ? null : (entreprise?.logoStorageKey ?? null)}
        emetteur={{
          nom: entreprise?.nom ?? "",
          adresse: entreprise?.adresse ?? "",
          siret: entreprise?.siret ?? "",
          telephone: entreprise?.telephone ?? "",
          email: entreprise?.email ?? "",
          iban: entreprise?.iban ?? "",
        }}
        clientId={chantier.clientId ?? null}
        retour={retour}
        continuerVers={
          jourDeRelance ? lienRetourDeRelecture(id, jourDeRelance, travauxDeRelecture(lus[PARAM_TRAVAIL_RELANCE])) : null
        }
        client={{
          nom: client?.nom ?? "",
          civilite: client?.civilite ?? null,
          adresse: client?.adresse ?? "",
          telephone: client?.telephone ?? "",
          email: client?.email ?? "",
        }}
        // Le canal convenu vit sur la fiche du CLIENT, pas sur le devis : c'est
        // un accord avec la personne. Un devis repris six mois plus tard doit
        // partir par le canal du client d'aujourd'hui.
        canalClient={
          canalPourJoindre({
            canal: client?.canalCommunication ?? null,
            telephone: client?.telephone,
            email: client?.email,
          }) ?? "sms"
        }
        origine={origine}
        adresseChantier={chantier.adresseChantier ?? ""}
        lignesInitiales={lignes.map((l) => ({
          id: l.id,
          libelle: l.libelle,
          miseEnForme: l.miseEnForme,
          quantite: l.quantite,
          prixUnitaire: l.prixUnitaire,
          montant: l.montant,
          unite: l.unite,
          aChiffrer: l.aChiffrer,
          // Le taux de sa catégorie : sans lui, l'écran regrouperait tout sous
          // le taux du devis et ses catégories disparaîtraient au rechargement.
          tauxTva: l.tauxTva,
          prixAncien: l.prixAncien,
          prixGrille: l.prixGrille,
          mainDoeuvre: l.mainDoeuvre,
          partMainDoeuvre: l.partMainDoeuvre,
          joursMainDoeuvre: l.joursMainDoeuvre,
          partAncienne: l.partAncienne,
          partGrille: l.partGrille,
          hommesMainDoeuvre: l.hommesMainDoeuvre,
          reponses: reponses[l.id] ?? [],
          achatRetenu: redige ? l.achatRetenu : null,
          reference: l.reference,
          forfait: seDelie(l.lignesDuForfait),
        }))}
        prixDAchat={prixDAchat}
        avecReference={montreLaReference(formeDuDevis)}
        tauxTva={devisRow.tauxTva}
        reductionPourcent={devisRow.reductionPourcent}
        titre={devisRow.titre}
        repriseGrille={chantier.repriseGrille ?? null}
        hausseReprise={chantier.hausseReprise === null ? 0 : Number(chantier.hausseReprise)}
        acomptesInitiaux={acomptes}
        acompteReglage={devisRow.acomptePourcent}
        mainOeuvre={mainOeuvre}
        conditionsReglees={{
          acomptePourcent: devisRow.acomptePourcent,
          delaiPaiementJours: devisRow.delaiPaiementJours,
          moyensPaiement: devisRow.moyensPaiement,
          rappelerPenalites: devisRow.rappelerPenalites,
          textePied: devisRow.textePied,
        }}
        conditionsPaiement={devisRow.conditionsPaiement ?? ""}
        /* La dictée a-t-elle été comprise, ou seulement recopiée ? L'avis vivait
           sur le compte rendu, qui a disparu du parcours : il se dit désormais
           sur le devis, c'est-à-dire là où le patron relit les lignes. */
        /* La chaîne va-t-elle écrire ce devis à partir de sa dictée ? L'écran
           n'ouvre pas de ligne d'avance tant qu'elle tourne : elle n'écrit les
           prestations dictées que sur un devis vide (`ligne-ouverte-devis.ts`). */
        dicteeAPreparer={aPreparer}
        lectureLitterale={brouillon?.lecture === "litterale"}
        rappels={rappels}
        sautsDePage={devisRow.sautsDePage}
      />
    </div>
  );
}
