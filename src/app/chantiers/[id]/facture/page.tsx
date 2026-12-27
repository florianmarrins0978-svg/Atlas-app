import { headers } from "next/headers";
import { categorieDeLaFacture } from "@/lib/cadre-de-facturation";
import { originePublique } from "@/server/origine-publique";
import { notFound } from "next/navigation";
import EnTeteEcran from "@/components/atlas/EnTeteEcran";
import { colors, font } from "@/lib/design-tokens";
import { getCurrentCtx } from "@/server/session-ctx";
import { getChantier } from "@/server/repositories/chantiers";
import { getFacturePourChantier } from "@/server/repositories/factures";
import { getPromesseDuDevis } from "@/server/repositories/devis";
import { AUCUNE_PROMESSE } from "@/lib/acomptes-facture";
import { reglementsRecus } from "@/server/repositories/paiements-facture";
import { devisQuiFaitFoi } from "@/server/repositories/devis";
import { repriseDuDevis } from "@/lib/facture-face-au-devis";
import { getClient } from "@/server/repositories/clients";
import { getEntreprise } from "@/server/repositories/entreprises";
import { exigibiliteDe } from "@/server/repositories/paiements-facture";
import { dernierEnvoiFacture, jetonAcquitteVivant, situationDeLEnvoi } from "@/server/repositories/envois-factures";
import FactureClient from "./FactureClient";
import SuiteDeLaFacture from "./SuiteDeLaFacture";
import { avoirsDeLaFacture } from "@/server/repositories/avoirs";
import { PARAM_PROVENANCE, retourDepuisLePlanning } from "@/lib/retour-au-planning";
import { avecCivilite } from "@/lib/civilite";
import { laCaseExiste } from "@/lib/services-a-la-personne";
import { jourIso } from "@/lib/jour";
import { ligneDeTvaFranchise, sousFranchise } from "@/lib/franchise-tva";
import { garderLaPage } from "@/server/garde-page";
import { releverLesDemandes, situationUrssafDeLaFacture } from "@/server/repositories/avance-immediate";
import { ETAPES_FINALES } from "@/lib/urssaf/branchement";

export const dynamic = "force-dynamic";

export default async function FacturePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await garderLaPage();
  const { id } = await params;
  // **D'où il vient, et donc où le ramener** — son signalement du 7 septembre
  // 2026. Venu des terminés, on y retourne : le repli ne bouge pas.
  const retour = retourDepuisLePlanning(id, (await searchParams)[PARAM_PROVENANCE], {
    href: "/termines",
    libelle: "Retour aux chantiers terminés",
  });

  const ctx = await getCurrentCtx();
  const chantier = await getChantier(ctx, id);
  if (!chantier) notFound();

  // Ce que la facture arrêtée devient dépend du régime : au relevé tout de
  // suite, ou en attente de règlement (migration 0045).
  const { reglage: regimeTva } = await exigibiliteDe(ctx);

  // La facture n'est PAS bâtie à l'ouverture de l'écran : consulter n'est pas
  // clôturer. Elle naît de l'appui sur « Créer la facture », jamais d'un regard.
  const existante = await getFacturePourChantier(ctx, id);

  // **L'avance immédiate** (lot 3) : `null` pour une entreprise non déclarée,
  // dont les tables du lot 3 ne se lisent pas. Une demande encore en cours se
  // relit chez l'Urssaf AVANT les règlements : versée, elle vient d'en noter un,
  // et l'écran doit le montrer.
  let avanceImmediate = existante ? await situationUrssafDeLaFacture(ctx, existante.facture.id) : null;
  if (existante && avanceImmediate?.demande && !(ETAPES_FINALES as readonly string[]).includes(avanceImmediate.demande.etape)) {
    await releverLesDemandes(ctx, new Date(), { factureId: existante.facture.id });
    avanceImmediate = await situationUrssafDeLaFacture(ctx, existante.facture.id);
  }

  const [entreprise, client] = await Promise.all([
    getEntreprise(ctx),
    chantier.clientId ? getClient(ctx, chantier.clientId) : Promise.resolve(null),
  ]);

  // L'adresse complète est bâtie ICI, côté serveur, et non depuis `window` :
  // composée dans le navigateur, elle diffère de ce que le serveur a rendu, et
  // React régénère alors tout l'arbre. Le patron doit pouvoir copier une
  // adresse entière — un chemin seul ne s'ouvre nulle part.
  // **Le lien déjà préparé, lu ICI plutôt que redemandé à l'écran.**
  //
  // Depuis le 22 août 2026, « Envoyer la facture » arrête ET prépare le lien en
  // un seul appui (`ARCHITECTURE.md` §152). L'écran d'après ne le savait pas :
  // il repropusait « Envoyer la facture au client », c'est-à-dire un second
  // appui pour refaire ce qui venait d'être fait. Le patron l'aurait retrouvé
  // le jour où sa messagerie refuse de s'ouvrir — précisément le jour où cet
  // écran doit le rattraper.
  const envoiDejaFait = existante ? await dernierEnvoiFacture(ctx, existante.facture.id) : null;
  // **Partie par le lien du client OU en PDF** (« Envoyer en PDF », migration
  // 0235) : l'écran dit le plus récent des deux départs. Le PDF n'a pas de
  // lien, donc aucune ligne dans `envois_factures` ; sans lui, une facture
  // partagée par WhatsApp se disait « Pas encore envoyée ».
  const departs = [envoiDejaFait?.envoyeAt, existante?.facture.envoyeeEnPdfLe].filter(
    (d): d is Date => d instanceof Date
  );
  const partieLe = departs.length ? new Date(Math.max(...departs.map((d) => d.getTime()))) : null;
  // **Son client supprimé, sa facture pas encore partie** (sa demande du
  // 3 novembre 2026) : la case de l'envoi s'offre. La même lecture que celle
  // du serveur au moment d'écrire le lien.
  const situationEnvoi = existante ? await situationDeLEnvoi(ctx, existante.facture.id) : null;
  // L'exemplaire acquitté déjà préparé, s'il vaut encore (23 octobre 2026).
  const jetonAcquitte =
    existante?.facture.statut === "emise" ? await jetonAcquitteVivant(ctx, existante.facture.id) : null;
  // Le même papier que le devis (migration 0092) : les acomptes du devis
  // nomment le rang de chaque règlement reçu, et se comptent sur SON total.
  const [promesseDuDevis, reglements] = existante
    ? await Promise.all([
        getPromesseDuDevis(ctx, existante.facture.devisId),
        reglementsRecus(ctx, existante.facture.id),
      ])
    : [AUCUNE_PROMESSE, []];

  // **LE DEVIS QUI FAIT FOI, CONFRONTÉ À CELUI QUE LA FACTURE REPREND.**
  //
  // Une facture bâtie à la fin du chantier ne bouge plus : un devis corrigé et
  // renvoyé ensuite ne l'atteignait jamais, et le second arrêt du parcours se
  // franchissait sur l'ancien prix. La comparaison est une fonction pure
  // (`src/lib/facture-face-au-devis.ts`), et elle ne fait que DIRE — c'est un
  // geste du patron qui reprend.
  const devisFoi = existante ? await devisQuiFaitFoi(ctx, id) : null;
  const reprise = existante
    ? repriseDuDevis(
        { devisId: existante.facture.devisId, statut: existante.facture.statut },
        devisFoi
          ? {
              id: devisFoi.id,
              numeroCommercial: devisFoi.numeroCommercial,
              numeroVersion: devisFoi.numeroVersion,
            }
          : null
      )
    : { aJour: true as const };

  const origine = originePublique(await headers());
  const avoirs = existante?.facture.statut === "emise" ? await avoirsDeLaFacture(ctx, existante.facture.id) : [];

  return (
    <div style={{ backgroundColor: colors.cream, color: colors.ink, fontFamily: font.body, minHeight: "100%" }}>
      <div className="pb-16">
        {/* **L'en-tête des écrans soignés** — sa planche du 2 novembre 2026 :
            le retour cerné et l'assistant sur une ligne, le titre seul dessous,
            puis le client AVEC sa civilité (« Mme Vasseur », jamais le nom
            seul ni en capitales). C'est le nom recopié sur la facture qui fait
            foi ; avant qu'elle existe, celui du chantier. Un client sans nom se
            dit tel quel : c'est une mention qui manquera au départ. */}
        <EnTeteEcran
          allure="soignee"
          retour={retour}
          titre="Facture"
          precision={
            existante
              ? avecCivilite(existante.facture.clientNom, existante.facture.clientCivilite) || "Client non renseigné"
              : chantier.nom
          }
        />

        <FactureClient
          // **Une facture = un montage.** Après « Créer la facture », l'écran
          // se relit (`router.refresh()`) mais React garde l'instance — et
          // ses `useState` gardent la valeur d'AVANT : titre vide, main
          // d'œuvre absente, alors que la base les tient (14 septembre 2026,
          // suite `test-papier-facture-e2e`). La clé fait repartir l'écran
          // de la facture réelle, sans recopier ses champs un à un.
          key={existante?.facture.id ?? "sans-facture"}
          chantierId={id}
          regimeTva={regimeTva}
          // En franchise, la facture est sans TVA (`suivreLeRegime`) : sa ligne
          // de TVA devient la phrase, et l'interrupteur de sous-traitance ne
          // s'offre pas. Partie, elle garde le régime qu'elle a figé ; en
          // préparation, elle suit celui du jour, comme sa base.
          franchise={
            existante?.facture.statut === "emise"
              ? !existante.facture.autoliquidation &&
                sousFranchise(existante.facture.entrepriseRegimeTva, existante.facture.tauxTva)
                ? ligneDeTvaFranchise(existante.facture.dateEmission)
                : null
              : entreprise?.regimeTva === "franchise"
                ? ligneDeTvaFranchise(jourIso(new Date()))
                : null
          }
          reprise={reprise}
          origine={origine}
          entrepriseNom={entreprise?.nom ?? ""}
          // **Le message de la FACTURE, depuis le 7 septembre 2026 (0075).** Il
          // en a trois maintenant ; prendre `messageClient` ici enverrait son
          // texte de devis avec sa facture, et le client lirait « choisissez
          // votre date d'intervention » sur ce qu'il doit payer.
          modeleMessage={entreprise?.messageClientFacture ?? null}
          // Sans lui, une coordonnée manquante ne peut se saisir nulle part :
          // il n'existe aucun écran de fiche client (voir `TransmettreLaFacture`).
          clientId={chantier.clientId ?? null}
          clientTelephone={client?.telephone ?? null}
          clientEmail={client?.email ?? null}
          canalClient={client?.canalCommunication ?? null}
          situationEnvoi={situationEnvoi}
          avanceImmediate={avanceImmediate}
          jetonDejaPrepare={envoiDejaFait?.jeton ?? null}
          jetonAcquittePrepare={jetonAcquitte}
          avoirs={avoirs}
          envoyeeLe={partieLe ? jourIso(partieLe) : null}
          // Ce qui suit une facture PARTIE : ses avoirs, et ce qu'il fait quand
          // le client ne paie pas (planches du 24 septembre 2026). Rendu ici,
          // au serveur, et posé par l'écran sous « arrêtée » (sa planche du
          // 2 novembre 2026).
          suite={
            existante?.facture.statut === "emise" ? (
              <SuiteDeLaFacture ctx={ctx} chantierId={id} factureId={existante.facture.id} />
            ) : null
          }
          initialFacture={
            existante
              ? {
                  id: existante.facture.id,
                  numeroCommercial: existante.facture.numeroCommercial,
                  statut: existante.facture.statut,
                  // De quel devis viennent ces lignes. Le PDF l'écrit depuis
                  // toujours ; l'écran du patron, non.
                  numeroDevis: existante.numeroDevis,
                  versionDevis: existante.versionDevis,
                  // **Nul = faite SANS devis** (migration 0086), et l'écran ne
                  // doit alors écrire « Reprise du devis » nulle part : c'est
                  // la pièce qu'il vérifie avant qu'elle parte chez le client.
                  devisId: existante.facture.devisId,
                  clientNom: existante.facture.clientNom,
                  clientCivilite: existante.facture.clientCivilite,
                  dateEmission: existante.facture.dateEmission,
                  dateEcheance: existante.facture.dateEcheance,
                  dateTravaux: existante.facture.dateTravaux,
                  autoliquidation: existante.facture.autoliquidation,
                  // La case « Services à la personne » (migration 0178), et si
                  // elle paraît : l'entreprise déclarée, le client de la facture
                  // particulier.
                  servicesALaPersonne: existante.facture.servicesALaPersonne,
                  servicesALaPersonnePossible: laCaseExiste({
                    declaree: entreprise?.sapDeclaree ?? false,
                    clientNom: existante.facture.clientNom,
                    clientCivilite: existante.facture.clientCivilite,
                  }),
                  // Chez qui fait les deux, au réglage du jour : un brouillon
                  // part avec lui (`emettreFacture`).
                  cetteFacture:
                    existante.facture.statut === "brouillon" && entreprise?.ceQueVousFacturez === "les_deux"
                      ? categorieDeLaFacture("les_deux", existante.facture.categorieOperations)
                      : null,
                  clientNumeroTva: existante.facture.clientNumeroTva,
                  clientSiret: existante.facture.clientSiret,
                  clientNumeroEngagement: existante.facture.clientNumeroEngagement,
                  clientCodeService: existante.facture.clientCodeService,
                  tauxTva: existante.facture.tauxTva,
                  // **Le prix accordé au client voyage jusqu'à l'écran.** Sans
                  // lui, la somme des lignes affichées ne faisait pas le Total
                  // HT affiché, et rien ne disait pourquoi — au second arrêt,
                  // sur le montant qu'il défend devant son client.
                  reductionPourcent: existante.facture.reductionPourcent,
                  mainDoeuvreHt: existante.facture.mainDoeuvreHt,
                  titre: existante.facture.titre,
                  promesseDuDevis,
                  reglements,
                  lignes: existante.lignes.map((l) => ({
                    id: l.id,
                    libelle: l.libelle,
                    miseEnForme: l.miseEnForme,
                    montant: l.montant,
                    // Sous le nom, en petit : « 120 m² à 6,50 € » (sa planche
                    // du 2 novembre 2026, `detailDeLaLigne`).
                    quantite: l.quantite,
                    unite: l.unite,
                    prixUnitaire: l.prixUnitaire,
                    // Le taux de sa catégorie, comme sur le papier
                    // (migration 0073) : sans lui, l'écran ventilait tout sur
                    // le taux du document.
                    tauxTva: l.tauxTva,
                    // **Et son bloc (migration 0082).** Sans lui, l'écran
                    // rangeait un travail supplémentaire sous « Reprise du
                    // devis » — le patron l'a vu le 10 septembre 2026 : *« ça
                    // n'apparaît nulle part, le client pense simplement que
                    // j'ai rajouté une ligne »*.
                    supplement: l.supplement,
                  })),
                }
              : null
          }
        />
      </div>
    </div>
  );
}
