"use client";

import { DEBUT_DES_TRAVAUX } from "@/lib/retractation";
import Link from "next/link";
import { ligneAttendSonPrix, lignesEnAttenteDePrix } from "@/lib/preparation-devis";
import { casesRemisesSurLaBase, ligneEnCases, prixEnCase } from "@/lib/cases-de-ligne";
import {
  CASES_DE_LA_LIGNE_OUVERTE,
  LIGNE_OUVERTE,
  estLigneOuverte,
  laLigneVide,
  ligneOuverteAEcrire,
  refusDeLaLigneOuverte,
  ligneOuverteAPoser,
} from "@/lib/ligne-ouverte-devis";
import { useCallback, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { basculerSautDePageAction } from "@/app/documents/pdf/actions";
import SautDuDevis from "./SautDuDevis";
import PiedDuDevis, { type SignatureDuDevis } from "./PiedDuDevis";
import { colors, font, voile } from "@/lib/design-tokens";
import { BarreDuForfait, RondDuForfait } from "@/components/atlas/ChoixDuForfait";
import {
  Cellule,
  ChampNu,
  ChiffreSaisi,
  Colonne,
  Intertitre,
  Reference,
  ZoneQuiGrandit,
  normaliser,
} from "./ChampsDuDevis";
// **L'écran compte une ligne comme le serveur l'enregistre** (16 décembre
// 2026). Il avait sa copie, en nombres à virgule : 12,50 × 17,33 € s'affichait
// 216,62 € quand le devis enregistré et son PDF disaient 216,63 €, et le total
// de l'écran pouvait ne pas être celui du document qui part.
import { montantDeLaLigne } from "@/lib/montant-de-ligne";
import { DescriptionMiseEnForme } from "./DescriptionMiseEnForme";
import { adressesDuDocument } from "@/lib/adresses";
import { enEuros, sommeDesMontants } from "@/lib/euros";
import { chiffreLisible, nombreSaisi } from "@/lib/chiffre-saisi";
import { recalerLesLignes } from "@/lib/recaler-sur-la-base";
import { jourNumerique } from "@/lib/jour";
import { adresseDeLaVisionneuse } from "@/lib/visionneuse-pdf";
import NumeroDeDocument from "@/components/atlas/NumeroDeDocument";
import TiroirDesRetires from "@/components/atlas/TiroirDesRetires";
import CroixDeLaLigne from "@/components/atlas/CroixDeLaLigne";
import { useRetraits } from "@/components/atlas/useRetraits";
import { useSuitLeServeur } from "@/components/atlas/useSuitLeServeur";
import { CIVILITES, categorieDuClient, estUnePersonne, type CiviliteClient } from "@/lib/civilite";
import type { Changement } from "@/lib/retouches-devis";
import {
  LIBELLE_REDUCTION,
  lignesParCategorie,
  pourcentValide,
  tauxANommer,
  tauxDeLaLigne,
  tauxLisible,
  tauxEnBase,
  tauxTvaPropose,
  tauxTvaValide,
  totauxAvecReduction,
} from "@/lib/reduction-devis";
import { lignesDeLaPiece } from "@/lib/franchise-tva";
import { FeuilleDeLaRemise, LigneRemise } from "@/components/atlas/Remise";
import FeuilleDuTaux from "@/components/atlas/FeuilleDuTaux";
import FeuilleDeLaTva from "@/components/atlas/FeuilleDeLaTva";
import ReponsesSousLeTravail from "@/components/atlas/ReponsesSousLeTravail";
import FeuilleMainDoeuvre from "@/components/atlas/FeuilleMainDoeuvre";
import type { ChoixDeMainOeuvre, DonneesMainOeuvre } from "@/lib/feuille-main-oeuvre";
import PastilleAjout from "@/components/atlas/PastilleAjout";
import { useEcrituresALaSuite } from "@/components/atlas/useEcrituresALaSuite";
import DicterDansLeDevis from "./DicterDansLeDevis";
import RepriseDuDevis from "./RepriseDuDevis";
import { memeValeur } from "@/lib/euros";
import LigneAcompte from "./LigneAcompte";
import ChampChiffre from "@/components/atlas/ChampChiffre";
import CroixRetirer from "@/components/atlas/CroixRetirer";
import { arrivee, useArrivee } from "@/components/atlas/useArrivee";
import LigneMainDoeuvre from "./LigneMainDoeuvre";
import { mainDoeuvreDeLaLigne, mainDoeuvreDesLignes } from "@/lib/main-doeuvre-devis";
import ChampUnite from "./ChampUnite";
import {
  MOMENT_ECRIT_MAX,
  REFUS_DU_MOMENT,
  acompteDemandeSonMot,
  acompteSuivantPropose,
  echeancierDevis,
  momentAcompte,
  momentEcritLu,
  phrasesAcomptesDuDevis,
  tauxCumuleValide,
  type AcompteDevis,
} from "@/lib/acomptes-devis";
import { lignesConditionsDevis, lireConditions, type ConditionsLues } from "@/lib/conditions-documents";
import BoutonAssistant from "@/components/atlas/BoutonAssistant";
import FlecheRetour from "@/components/atlas/FlecheRetour";
import { coordonneesDepuisLeDevis } from "@/lib/retour-du-devis";
import BottomSheet from "@/components/atlas/BottomSheet";
import DemanderPreuve from "@/components/atlas/DemanderPreuve";
import { dessinDuGlisse, useGlisserLesLignes } from "@/components/atlas/useGlisserLesLignes";
import { categoriesPendantLeGlisse, poserLaLigneGlissee, type PlaceDansLeDevis } from "@/lib/glisser-une-ligne";
import PrimaryButton from "@/components/atlas/PrimaryButton";
import EnvoiAuClient from "../export/EnvoiAuClient";
import { ouvrirLaMessagerie } from "@/lib/ouvrir-messagerie";
import {
  majAutoliquidationDevisAction,
  majServicesALaPersonneDevisAction,
  appliquerRetouchesAction,
  majEmetteurAction,
  majClientDuDevisAction,
  majAdresseChantierAction,
  majLigneAction,
  ajouterLigneAction,
  ajouterMainDoeuvreChoisieAction,
  repartirMainDoeuvreAction,
  retirerLigneAction,
  majEnTeteDevisAction,
  aideNoteDevisVueAction,
  ajouterCategorieTvaAction,
  changerTauxCategorieAction,
  retirerCategorieTvaAction,
  deplacerLigneVersTvaAction,
  glisserLigneAction,
  ajouterAcompteAction,
  changerTauxAcompteAction,
  retirerAcompteAction,
  choisirUnPrixDAchatAction,
  lierEnForfaitAction,
  delierLeForfaitAction,
  type LignesDuDevisApresLeForfait,
} from "./actions";
import PrixDAchatDeLaLigne from "./PrixDAchatDeLaLigne";
import { ceQuiManqueEnMots, prixDepuisAchat, REFERENCE_AU_PLUS, type PrixAchatCandidat } from "@/lib/prix-achat";
import { uniteAdmise } from "@/lib/unite-de-ligne";
import OuLeClientLiraLaNote, { IMAGE_NOTE_CHEZ_LE_CLIENT } from "./OuLeClientLiraLaNote";
import CaseServicesALaPersonne from "@/components/atlas/CaseServicesALaPersonne";
import { sansAcompteAuDevis } from "@/lib/urssaf/branchement";
import type { UrssafDuDevis } from "@/server/repositories/avance-immediate";
import { phraseSousLaCase } from "@/lib/services-a-la-personne";
import { preload } from "react-dom";
import { parTelephone, type CanalClient } from "@/lib/canal-client";

// **Le devis, seul sur sa page — et à l'image du papier.**
//
// Le patron, le 5 août 2026 : « une page où il n'y a QUE le devis, celui
// d'Arborea. C'est pour les patrons qui auront envie de le remplir à la main,
// qui n'ont pas envie d'utiliser la note vocale. »
//
// La mise en page reprend `appli/devis-modele.html`, qu'il avait construit
// lui-même : en-tête avec les références à droite, titre, émetteur et client
// côte à côte, tableau avec ses colonnes, totaux alignés à droite, conditions,
// cadre de signature. C'est aussi ce que le PDF imprime (`ARCHITECTURE.md`
// §16) — ce qui est à l'écran est ce que son client recevra.
//
// **Une feuille, pas un formulaire.** Les champs n'ont ni cadre ni fond tant
// qu'on n'y touche pas : ils se soulignent au survol et à la saisie. Un devis
// couvert de boîtes grises ressemble à un écran de saisie, et c'est
// précisément ce qu'il ne voulait plus.
//
// **Ce qui change par rapport au fichier d'origine** : celui-ci gardait tout
// dans le navigateur (`localStorage`). Ici chaque champ part vers SA source —
// l'entreprise, la fiche du client, le chantier, les lignes de prix — pour que
// la facture de fin de chantier et le relevé de TVA continuent d'en découler.

type Ligne = {
  id: string;
  libelle: string;
  /** Sa mise en forme (migration 0220) : elle n'habille le libellé que s'il le redonne (`formeDuLibelle`). */
  miseEnForme?: unknown;
  quantite: string;
  prixUnitaire: string;
  montant: string;
  unite?: string | null;
  /** Le travail est identifié, son prix ne l'est pas (migration 0070). */
  aChiffrer?: boolean | null;
  /** Le taux de sa catégorie. `null` : la ligne suit le taux du devis (migration 0073). */
  tauxTva?: string | null;
  /** Reprise par « Dernier devis » et jamais retouchée : son prix sur l'ancien devis (migration 0106). */
  prixAncien?: string | null;
  /** Le tarif du jour, quand il diffère de l'ancien prix (migration 0106). */
  prixGrille?: string | null;
  /** Une ligne de main d'œuvre (migration 0130) : elle se dit en un montant. */
  mainDoeuvre?: boolean | null;
  /** La main d'œuvre répartie sur ce travail (migration 0155), comprise dans son prix. */
  partMainDoeuvre?: string | null;
  /** Les jours d'homme de cette part (migration 0173) : ce qui dit qu'elle est celle de son équipe. */
  joursMainDoeuvre?: string | null;
  /** Reprise : sa main d'œuvre sur l'ancien devis, et la même au prix du jour quand il a bougé (migration 0173). */
  partAncienne?: string | null;
  partGrille?: string | null;
  /** Les hommes de son équipe, sur sa ligne de main d'œuvre (migration 0187). */
  hommesMainDoeuvre?: number | null;
  /** Ses réponses à la grille, sous le travail, pour lui seul (sa planche du 20 novembre 2026). */
  reponses?: string[];
  /** Le prix d'achat qui l'a chiffrée, en mots, pour lui seul (migration 0188). */
  achatRetenu?: string | null;
  /** La référence de l'article (migration 0277) : celle du prix fournisseur, ou tapée dans sa case. */
  reference?: string | null;
  /** Un forfait qui se délie (migration 0225) : « Délier » s'écrit sous sa description. */
  forfait?: boolean;
};

/**
 * La clé du prix accordé dans le tiroir des retirés.
 *
 * **Réservée, et elle ne peut croiser aucune ligne** : celles-ci portent un
 * UUID. C'est ce qui permet au « − » de la remise de partager le tiroir des
 * lignes plutôt que d'en fabriquer un second — deux mécaniques de retrait sur
 * le même écran sont exactement ce que le patron a fait disparaître le 10 août
 * 2026.
 */
const CLE_REDUCTION = "prix-accorde-au-client";

/**
 * Ajoute la ligne que l'écran vient de faire écrire, ou la remplace si elle y
 * est déjà : le rendu neuf du serveur a pu l'apporter avant la réponse du
 * geste (`recalerLesLignes`). Elle n'entre qu'une fois, d'où qu'elle vienne.
 */
function avecLaLigne(lignes: Ligne[], ligne: Ligne): Ligne[] {
  return lignes.some((l) => l.id === ligne.id)
    ? lignes.map((l) => (l.id === ligne.id ? { ...l, ...ligne } : l))
    : [...lignes, ligne];
}


type Props = {
  /**
   * Ses prix d'achat chez ses fournisseurs, et ses marges : la liste sous la
   * ligne qu'il tape (`PrixDAchatDeLaLigne`). `null` pour un compte qui ne
   * rédige pas les devis (`peutGererDevis`).
   */
  prixDAchat?: { candidats: PrixAchatCandidat[]; marges: { materiel: string | null; mainOeuvre: string | null } } | null;
  chantierId: string;
  /**
   * Le chantier est-il en sous-traitance, sans TVA (migration 0119) ? Et
   * l'interrupteur s'offre-t-il : un client Entreprise, hors franchise — son
   * choix B du 4 octobre 2026, décoché d'office.
   */
  sousTraitance: boolean;
  sousTraitancePossible: boolean;
  /**
   * En franchise, la ligne de TVA de ce devis (`ligneDeTvaFranchise`, au jour
   * du devis) ; `null` sinon. Sa planche A du 6 décembre 2026 : la phrase de
   * la loi à 0,00 €, et « Total à payer ».
   */
  franchise: string | null;
  /**
   * La case « Services à la personne » (migration 0178), et si elle paraît :
   * une entreprise déclarée et un client particulier (`laCaseExiste`).
   */
  servicesALaPersonne: boolean;
  servicesALaPersonnePossible: boolean;
  /**
   * L'avance immédiate vue du devis (lot 3) : la liaison et l'inscription de
   * son client. `null` : entreprise non déclarée.
   */
  avanceImmediate: Pick<UrssafDuDevis, "reliee" | "inscription"> | null;
  devisId: string;
  numeroCommercial: string;
  dateEmission: string;
  validite: string;
  statut: "brouillon" | "envoye";
  /**
   * Un lien est-il RÉELLEMENT parti pour ce devis ?
   *
   * **Ce n'est pas la même question que `statut`**, et les confondre faisait
   * mentir cet écran. Le départ s'écrit en deux temps — le devis se fige
   * (`envoyerDevis`), puis le lien se crée (`creerEnvoi`) — et il existe entre
   * les deux un état où le document est immuable et où le client n'a rien reçu.
   * L'écran y annonçait pourtant « parti chez votre client ».
   */
  lienParti?: boolean;
  /** Le client a signé sur son lien : son trait se pose dans le cadre du pied. */
  signature: SignatureDuDevis | null;
  /**
   * La clef de son logo dans le stockage, ou `null`.
   *
   * **Il l'avait posé et ne le voyait pas** (25 août 2026) : le PDF le portait,
   * l'aperçu des réglages aussi, mais l'écran où il RÉDIGE son devis — celui
   * qu'il regarde le plus — ne le montrait nulle part.
   */
  logo: string | null;
  emetteur: { nom: string; adresse: string; siret: string; telephone: string; email: string; iban: string };
  /**
   * L'en-tête EST l'identité de l'entreprise, réservée au patron (audit E2) :
   * pour un autre rôle, elle se lit sans s'écrire, plutôt qu'un champ qui
   * échouerait en silence.
   */
  emetteurModifiable: boolean;
  /**
   * La fenêtre « Ta note : ton client la lira ici » n'a jamais été montrée à
   * ce compte (migration 0163) : elle se montre au premier toucher de « Notes /
   * conditions », puis plus jamais, sa décision du 4 novembre 2026.
   */
  aideNoteAMontrer: boolean;
  clientId: string | null;
  /**
   * Où mène la flèche, et ce qu'elle annonce — décidé par la page
   * (`retour-du-devis.ts`), parce que cela dépend de l'adresse par laquelle on
   * est entré et qu'un écran ne décide de rien (`CLAUDE.md` §3).
   */
  retour: { href: string; libelle: string };
  /**
   * Relu depuis la carte d'un jour du planning — un devis expiré qui revient
   * (7 octobre 2026). Présent, « Choisir la date » devient « Continuer » : le
   * jour est déjà choisi, et c'est là-bas qu'il dit comment le client signe.
   */
  continuerVers?: string | null;
  client: { nom: string; civilite: CiviliteClient | null; adresse: string; telephone: string; email: string };
  /**
   * Par où l'on écrit au client, et depuis quelle adresse.
   *
   * Les deux ne servent qu'à ouvrir sa messagerie au moment de l'envoi — ce
   * geste vit sur cet écran depuis le 20 août 2026. Le canal est un accord avec
   * la PERSONNE, pas une caractéristique du document : il se lit sur la fiche
   * du client, jamais sur le devis. L'origine, elle, est bâtie côté serveur —
   * composée dans le navigateur, elle diffèrerait de ce que le serveur a rendu.
   */
  canalClient: CanalClient;
  origine: string;
  adresseChantier: string;
  lignesInitiales: Ligne[];
  /**
   * La case « Réf. » de chaque ligne : seulement quand son devis validé est en
   * cases et qu'une colonne y montre la référence (`montreLaReference`).
   */
  avecReference: boolean;
  tauxTva: string;
  /** La remise, en pourcentage. `null` : aucune. */
  reductionPourcent: string | null;
  /** Son titre, s'il en a donné un (migration 0092). */
  titre: string | null;
  /** Sur un devis repris : sa réponse au tarif du jour, et la hausse posée (migration 0106). */
  repriseGrille: "oui" | "non" | null;
  hausseReprise: number;
  /** Les acomptes posés sur ce devis, taux cumulés (migration 0088). */
  acomptesInitiaux: AcompteDevis[];
  /** Le réglage recopié à la création — ce que « + Ajouter un acompte » propose d'abord. */
  acompteReglage: string | null;
  /** La feuille « Main d'œuvre » : sa dictée, son prix du jour par homme, ses partenaires. */
  mainOeuvre: DonneesMainOeuvre;
  /** Les cinq conditions figées sur ce devis (migration 0064) : ce que le PDF écrira sous ses notes. */
  conditionsReglees: ConditionsLues;
  conditionsPaiement: string;
  /**
   * La chaîne va reprendre sa dictée pour écrire ce devis (`devis-a-preparer.ts`).
   *
   * **Elle retient la ligne ouverte d'avance**, et c'est la seule raison pour
   * laquelle cet écran a besoin de le savoir : la chaîne n'écrit les
   * prestations dictées que sur un devis vide, et une ligne remplie pendant
   * qu'elle tourne lui ferait tout abandonner — la panne du 7 août 2026.
   */
  dicteeAPreparer?: boolean;
  /** La dictée n'a pas été comprise, seulement recopiée — voir `lecture-litterale.ts`. */
  /**
   * Ce que l'agent a retenu des devis passés, par ligne.
   *
   * **Un rappel, jamais un calcul.** `docs/EXEMPLE-DICTEE.md` §9c : l'agent
   * propose le dernier prix comparable en disant d'où il vient, et le patron
   * valide ou corrige d'un geste. La nuance porte tout — un rappel se vérifie
   * d'un coup d'œil, un calcul non sourcé demande qu'on lui fasse confiance.
   *
   * Rien n'est jamais appliqué tout seul : c'est lui qui appuie.
   */
  rappels?: Record<string, { prix: string; phrase: string }>;
  lectureLitterale?: boolean;
  /** Les sauts de page posés dans l'aperçu : ils se voient ici (`SautDuDevis`). */
  sautsDePage: string[];
};

export default function DevisCompletClient(props: Props) {
  const fige = props.statut === "envoye";
  const emetteurFige = fige || !props.emetteurModifiable;
  const router = useRouter();
  const [sousTraitanceEnCours, setSousTraitanceEnCours] = useState(false);
  /** L'IBAN refusé faute d'identité récente, à réécrire une fois prouvée. */
  const [ibanAProuver, setIbanAProuver] = useState<{ motif: string; iban: string } | null>(null);
  const [refusSousTraitance, setRefusSousTraitance] = useState<string | null>(null);
  // La case « Services à la personne » : posée tout de suite, remise où elle
  // était si le serveur refuse. Une case qui resterait cochée à l'écran sur un
  // refus lui ferait croire à une mention qui ne s'imprimera pas.
  const [sap, setSap] = useState(props.servicesALaPersonne);
  const [sapEnCours, setSapEnCours] = useState(false);
  const [refusSap, setRefusSap] = useState<string | null>(null);
  async function basculerSap(coche: boolean) {
    const avant = sap;
    setSap(coche);
    setRefusSap(null);
    setSapEnCours(true);
    try {
      const r = await majServicesALaPersonneDevisAction(props.chantierId, coche);
      if (!r.ok) {
        setSap(avant);
        setRefusSap(r.raison);
      }
    } finally {
      setSapEnCours(false);
    }
  }
  // Les taux viennent d'être réécrits côté serveur : l'écriture déclare le
  // chantier changé, sa réponse porte la page relue, et la clé de l'écran
  // (`page.tsx`) le fait repartir des lignes réelles plutôt que de l'état
  // d'avant.
  async function basculerSousTraitance() {
    setSousTraitanceEnCours(true);
    setRefusSousTraitance(null);
    try {
      const r = await majAutoliquidationDevisAction(props.chantierId, !props.sousTraitance);
      if (!r.ok) setRefusSousTraitance(r.raison);
    } finally {
      setSousTraitanceEnCours(false);
    }
  }

  /**
   * La feuille des dates, ouverte ICI et non deux écrans plus loin.
   *
   * *Sa demande du 20 août 2026, trois captures à l'appui :* **« le bouton
   * envoyer au client, tu vas me le modifier par Choisir la date […] j'arrive
   * directement sur la page où je peux choisir la date […] on supprime la page
   * qui est entre les deux. On va raccourcir les étapes. »**
   *
   * **Il avait raison sur le doublon.** L'écran qu'on saute redisait le client,
   * les lignes et le total que ce devis-ci vient d'afficher en entier. On ne
   * relit pas un devis qu'on vient de fermer.
   *
   * **C'est la MÊME feuille**, pas une copie : `EnvoiAuClient` ne demande que le
   * chantier, le devis et le nom du client, tous trois présents ici. La copier
   * aurait donné deux calendriers à tenir d'accord — et c'est exactement ce que
   * `CLAUDE.md` §3 interdit.
   */
  const [feuilleOuverte, setFeuilleOuverte] = useState(false);

  /**
   * LIER DES LIGNES EN UN FORFAIT — sa planche du 9 décembre 2026
   * (`appli/soignee/devis-lier-en-forfait.html`). `null` : il ne choisit pas ;
   * sinon les lignes qu'il a touchées, dans l'ordre de ses doigts (le serveur
   * les remet dans celui du devis, `lierEnForfait`).
   */
  const [choixDuForfait, setChoixDuForfait] = useState<string[] | null>(null);
  const [refusDuForfait, setRefusDuForfait] = useState<string | null>(null);
  // La ligne dont il a rouvert la liste de ses prix d'achat, en touchant le
  // fournisseur écrit dessous ; et ce qui a été refusé, sous la ligne en cause.
  const [achatOuvert, setAchatOuvert] = useState<string | null>(null);
  const [refusAchat, setRefusAchat] = useState<{ id: string; raison: string } | null>(null);
  // Un chiffre que la base refuse (« -50 »), sous la ligne en cause : sa
  // demande du 17 décembre 2026, *« Un prix négatif doit être refusé et pas
  // affiché »*. La case, elle, reprend ce que la base garde.
  const [refusDuChiffre, setRefusDuChiffre] = useState<{ id: string; raison: string } | null>(null);
  // Le prix qu'un prix d'achat a posé, par ligne : celui que le serveur compare
  // pour faire tomber la mention (`modifierLignePrix`). Le champ, lui, porte
  // déjà ce qu'il tape au moment où il le quitte.
  const prixDesAchats = useRef(
    new Map<string, string>(props.lignesInitiales.filter((l) => l.achatRetenu).map((l) => [l.id, l.prixUnitaire]))
  );
  // Ce qui court sous une ligne prend toutes ses colonnes, la case « Réf. » comprise.
  const touteLaLigne = props.avecReference ? "sm:col-span-6" : "sm:col-span-5";
  /**
   * Un prix retapé fait tomber le fournisseur écrit sous la ligne, et la
   * référence venue avec lui, ici comme en base (`modifierLignePrix`).
   */
  const sansLeFournisseur = (id: string) => {
    prixDesAchats.current.delete(id);
    setLignes((cur) => cur.map((x) => (x.id === id ? { ...x, achatRetenu: null } : x)));
  };
  /**
   * La ligne soulevée puis relâchée sans avoir bougé : c'est elle qui ouvre la
   * feuille « Déplacer cette ligne ». Le retour de l'appui (`ligneSaisie`, dès
   * que le doigt se pose) et la ligne en main (`glisse`) viennent du crochet du
   * glissé (`useGlisserLesLignes`).
   */
  const [aDeplacer, setADeplacer] = useState<Ligne | null>(null);
  const tableauDesLignes = useRef<HTMLDivElement>(null);

  /** L'identifiant en base de la ligne ouverte d'avance, une fois écrite : à l'écran, elle garde le sien. */
  const [idOuverteEnBase, setIdOuverteEnBase] = useState<string | null>(null);

  /**
   * **Ce que l'écran garde à lui suit chaque rendu neuf du serveur** (son
   * point 3, 16 et 17 décembre 2026) : une ligne reprise ou un téléphone
   * corrigé par l'assistant, devis ouvert, une adresse changée sur un autre
   * appareil. La règle, et pourquoi elle ne touche jamais à ce que le doigt
   * écrit, vit dans `recalerSurLaBase` ; le suivi, dans `useSuitLeServeur`.
   *
   * L'identifiant de la ligne ouverte est connu avant le rendu neuf : l'action
   * serveur rend sa réponse AVANT que le routeur ne peigne le rendu qu'elle
   * porte (`server-action-reducer` de Next), et `idEnBase` le retient dès la
   * réponse.
   */
  const [emetteur, setEmetteur] = useSuitLeServeur(props.emetteur);
  const [client, setClient] = useSuitLeServeur(props.client);
  const [adresseChantier, setAdresseChantier] = useSuitLeServeur(props.adresseChantier);
  const lignesDuServeur = useMemo(() => props.lignesInitiales.map(ligneEnCases), [props.lignesInitiales]);
  const [lignes, setLignes] = useSuitLeServeur<Ligne[]>(lignesDuServeur, {
    // **La feuille s'ouvre avec sa première ligne** — sa demande du
    // 20 septembre 2026. Elle n'est PAS en base : `src/lib/ligne-ouverte-devis.ts`
    // dit pourquoi, et ce qui la fait naître.
    depart: (ecrites) =>
      ligneOuverteAPoser({
        statut: props.statut,
        nombreDeLignes: ecrites.length,
        dicteeAPreparer: props.dicteeAPreparer ?? false,
      })
        ? [...ecrites, { id: LIGNE_OUVERTE, libelle: "", ...CASES_DE_LA_LIGNE_OUVERTE, montant: "0.00", tauxTva: null }]
        : ecrites,
    recaler: (avant, apres, ecran) => recalerLesLignes(avant, apres, ecran, (id) => (id === idOuverteEnBase ? LIGNE_OUVERTE : id)),
  });

  /**
   * L'écriture de la ligne ouverte, une fois pour toutes.
   *
   * **Une seule, quoi qu'il arrive** : il remplit la description, passe au
   * prix, et les deux sorties de champ partent avant que la première réponse
   * revienne. Sans cette promesse gardée, chacune écrirait sa ligne — il en
   * verrait deux au rechargement, dont une vide.
   *
   * Un refus ne la condamne pas : la promesse est oubliée, et la frappe
   * suivante réessaie plutôt que de se heurter à un échec devenu définitif.
   *
   * ═════════════════════════════════════════════════════════════════════════
   * **L'IDENTIFIANT DE LA LIGNE NE CHANGE JAMAIS À L'ÉCRAN — et c'est un prix
   * perdu qui l'a appris.**
   *
   * La première version remplaçait `ligne-ouverte` par l'identifiant rendu par
   * la base. La clé de la rangée changeait donc sous React, qui démonte alors
   * la rangée et en monte une neuve : **le champ où le doigt est en train
   * d'écrire disparaît**, sa sortie n'a jamais lieu, et ce qu'il venait de
   * taper ne part nulle part. Écrire la description puis le prix laissait le
   * devis à 0,00 € — une facture au bouton « Envoyer » éteint, trois écrans
   * plus loin.
   *
   * Le contrôle rendu bavard l'a nommé en une ligne : une seule requête partie,
   * celle de la description, avec `"prixUnitaire":"0"`.
   *
   * L'identifiant réel vit donc ICI, en référence, et ne remonte jamais à
   * l'écran. Tout appel serveur passe par `idEnBase()`.
   * ═════════════════════════════════════════════════════════════════════════
   */
  const ecritureDeLaLigneOuverte = useRef<Promise<string> | null>(null);

  async function idEnBase(l: Ligne): Promise<string> {
    if (!estLigneOuverte(l.id)) return l.id;
    if (!ecritureDeLaLigneOuverte.current) {
      const envoi = ajouterLigneAction(props.chantierId, l.tauxTva ?? null).then((creee) => {
        setIdOuverteEnBase(creee.id);
        return creee.id;
      });
      envoi.catch(() => {
        if (ecritureDeLaLigneOuverte.current === envoi) ecritureDeLaLigneOuverte.current = null;
      });
      ecritureDeLaLigneOuverte.current = envoi;
    }
    return ecritureDeLaLigneOuverte.current;
  }
  const [tauxTva, setTauxTva] = useState(chiffreLisible(props.tauxTva));
  // Le prix accordé au client — son geste commercial, arrangement B du 16 août.
  const [reduction, setReduction] = useState(
    props.reductionPourcent === null ? "" : chiffreLisible(props.reductionPourcent)
  );
  /**
   * La ligne de remise est-elle à l'écran ?
   *
   * **Elle ne peut pas dépendre du montant calculé, et c'est un défaut payé.**
   * Vider la case ramenait la réduction à `null`, ce qui démontait la ligne —
   * donc le champ — AVANT que `onBlur` ait pu enregistrer. Le retrait n'arrivait
   * jamais au serveur, et la remise revenait au rechargement, sans un mot.
   * Trouvé par `test-reduction-devis-e2e.ts`, invisible au typage.
   *
   * La ligne reste donc ouverte tant qu'il n'a pas quitté le champ, et ne se
   * referme qu'une fois le retrait enregistré.
   */
  const [remiseOuverte, setRemiseOuverte] = useState(props.reductionPourcent !== null);
  /** Les écritures de la remise se suivent : voir `enregistrerRemise`. */
  const aLaSuite = useEcrituresALaSuite();

  /**
   * **L'UNIQUE écriture du prix accordé.** Elle prend la valeur en argument
   * pour que le bouton « + » puisse s'en servir sans attendre un tour de rendu :
   * l'état de React n'est pas encore à jour dans le clic qui vient de l'appeler.
   *
   * Avant, ce bouton écrivait lui-même, avec son propre littéral — deux chemins
   * pour un seul fait métier, et l'un des deux ne passait par aucune des règles
   * ci-dessous.
   */
  async function enregistrerRemise(valeurBrute: string = reduction) {
    const valeur = valeurBrute.trim() || null;
    // **À LA SUITE, jamais en même temps** — mesuré le 11 septembre 2026 :
    // effacer la remise puis la reposer aussitôt laissait la base à `null`, une
    // fois sur trois. Le champ quitté et le bouton lançaient deux écritures
    // dont l'ordre d'arrivée n'était pas garanti (`useEcrituresALaSuite`).
    await aLaSuite(() => majEnTeteDevisAction(props.devisId, { reductionPourcent: valeur }));
    // **On se referme sur ce que le serveur a RETENU, pas sur ce qu'il a tapé.**
    // La case vide n'est pas le seul moyen d'annuler : « 0 », « 0,00 », ou une
    // saisie illisible valent tous « aucune réduction » (`reduction-devis.ts`).
    // Comparer la chaîne brute à `null` laissait donc une ligne or « Prix
    // accordé au client 0 % » sans montant, pendant que la base n'en portait
    // plus aucune — et c'est ce que le patron a vu le 17 août 2026 : *« il n'y
    // a aucun moyen de retirer les cinq pour cent, si ce n'est en écrivant zéro
    // pour cent à la place »*. Écrire zéro ne le retirait pas non plus.
    if (pourcentValide(valeur) === null) {
      setReduction("");
      setRemiseOuverte(false);
    }
  }
  const [conditions, setConditions] = useState(props.conditionsPaiement);
  // Une fois montrée, elle ne revient pas sur cette page non plus : le serveur
  // ne la rendra plus, mais la page déjà chargée, elle, ne le sait pas.
  const aideNoteEncoreDue = useRef(props.aideNoteAMontrer);
  // Chargée dès l'écran, et seulement s'il doit la voir : au toucher du
  // champ, la fenêtre a huit secondes, pas de quoi attendre une image.
  if (props.aideNoteAMontrer) preload(IMAGE_NOTE_CHEZ_LE_CLIENT, { as: "image" });
  const [aideNoteOuverte, setAideNoteOuverte] = useState(false);
  const fermerAideNote = useCallback(() => setAideNoteOuverte(false), []);
  const montrerOuLeClientLiraLaNote = () => {
    if (!aideNoteEncoreDue.current) return;
    aideNoteEncoreDue.current = false;
    setAideNoteOuverte(true);
    // Marquée au moment où elle se montre : il peut quitter l'écran pendant
    // les huit secondes. Un échec ici ne retient rien, elle reviendrait au
    // prochain devis, ce qui ne coûte qu'une fenêtre.
    void aideNoteDevisVueAction().catch((e) => console.error("La fenêtre de la note n'a pas été notée vue", e));
  };

  // Les sauts posés dans l'aperçu se voient ici, et s'y retirent (question 2,
  // « B », du 4 novembre 2026). Ils ne s'y posent pas : voir `SautDuDevis`.
  const [sauts, setSauts] = useState(props.sautsDePage);
  const [sautEnCours, setSautEnCours] = useState(false);
  const [refusSaut, setRefusSaut] = useState<{ cle: string; raison: string } | null>(null);
  const retirerLeSaut = async (cle: string) => {
    setSautEnCours(true);
    setRefusSaut(null);
    const issue = await basculerSautDePageAction(props.devisId, cle);
    setSautEnCours(false);
    if (issue.ok) setSauts(issue.sauts);
    else setRefusSaut({ cle, raison: issue.raison });
  };
  const sautDevant = (cle: string) =>
    sauts.includes(cle) ? (
      <SautDuDevis
        onRetirer={fige ? undefined : () => void retirerLeSaut(cle)}
        enCours={sautEnCours}
        refus={refusSaut?.cle === cle ? refusSaut.raison : null}
      />
    ) : null;

  // Son titre — « Aménagement du jardin ». Jamais d'office ; vide, rien ne
  // s'imprime (sa demande du 14 septembre 2026).
  const [titre, setTitre] = useState(props.titre ?? "");

  /**
   * ─── LES ACOMPTES — sa demande du 12 septembre 2026 ─────────────────────
   *
   * Ce que porte l'écran, c'est ce que le champ porte : le taux tel qu'il l'a
   * tapé. Ce qui s'AFFICHE en face — le montant, le reste — passe par la règle
   * commune (`echeancierDevis`), qui borne : pendant la frappe, « 7 » sur le
   * troisième ne fait jamais un reste négatif. Et quand le doigt quitte le
   * champ, on se referme sur ce que le serveur a RETENU — borné, réaligné —,
   * exactement comme la remise juste au-dessus.
   */
  const [acomptes, setAcomptes] = useState<AcompteDevis[]>(props.acomptesInitiaux);
  // **Pas d'acompte pour un client inscrit à l'avance immédiate** (sa planche,
  // lot 3), par la règle que l'action rejoue (`sansAcompteAuDevis`), sur la
  // case telle qu'il la tient à l'écran.
  const sansAcompte =
    props.avanceImmediate !== null &&
    sansAcompteAuDevis({
      declaree: props.servicesALaPersonnePossible,
      clientNom: props.client.nom,
      clientCivilite: props.client.civilite,
      coche: sap,
      reliee: props.avanceImmediate.reliee,
      inscription: props.avanceImmediate.inscription,
    });
  const acompteAProposer = sansAcompte ? null : acompteSuivantPropose(acomptes, props.acompteReglage);

  /**
   * **Un appui sans effet et sans un mot se lit comme une panne — 17 septembre
   * 2026.** Sa phrase : *« je n'arrive pas à les remettre »*. Le serveur
   * refusait (devis parti, trois acomptes déjà, 100 % atteint) et l'écran ne
   * disait rien. Le refus s'affiche désormais sous le geste, avec ce qu'il
   * doit faire. Depuis « La B » (20 décembre 2026), plus de borne au nombre
   * d'acomptes : au-delà du troisième, c'est son mot qui manque qui se dit.
   */
  const [refusAcompte, setRefusAcompte] = useState<string | null>(null);

  /**
   * La feuille d'ajout ouverte — la planche du devis, choisie le 1er novembre
   * 2026. Une seule à la fois : TVA, acompte et remise s'ouvrent chacune sur le
   * chiffre qu'il tape, et rien n'arrive au devis avant son appui sur le bouton.
   */
  const [feuille, setFeuille] = useState<null | "tva" | "acompte" | "remise" | "mo">(null);

  /**
   * Ce qu'une feuille vient de poser défile sous ses yeux et s'éclaire un
   * instant (la planche : « on le voit arriver »). Chaque ajout annonce le
   * repère de ce qu'il crée, posé plus bas par `arrivee`.
   */
  const annoncer = useArrivee();
  const eclairerSurPlace = useArrivee({ amener: false });

  async function ajouterUnAcompte(taux?: string, mot?: string) {
    setRefusAcompte(null);
    const pose = await aLaSuite(() => ajouterAcompteAction(props.devisId, taux, mot));
    if (!pose) return;
    if (pose.ok) {
      setAcomptes(pose.acomptes);
      // Le nouveau est le dernier rang : les acomptes ne s'ajoutent qu'au bout.
      const nouveau = pose.acomptes[pose.acomptes.length - 1];
      if (nouveau) annoncer(`acompte:${nouveau.rang}`);
    } else setRefusAcompte(pose.raison);
  }

  async function changerAcompte(rang: number, tauxDuChamp: string) {
    const retenus = await aLaSuite(() => changerTauxAcompteAction(props.devisId, rang, tauxDuChamp));
    // Un taux illisible n'est pas écrit : l'écran revient sur ce qu'il portait.
    setAcomptes((cur) => retenus ?? cur.map((a) => ({ ...a })));
  }

  async function retirerUnAcompte(rang: number) {
    // La ligne part tout de suite : sur un téléphone, un « − » qui attend le
    // serveur se lit comme un bouton qui n'a pas marché, et on appuie deux fois.
    setAcomptes((cur) => cur.filter((a) => a.rang !== rang));
    const retenus = await aLaSuite(() => retirerAcompteAction(props.devisId, rang));
    if (retenus) setAcomptes(retenus);
  }

  // Deux adresses identiques ne s'impriment pas deux fois. Comparaison
  // indulgente : ce sont deux champs saisis à la main, à deux moments
  // différents — une majuscule ou un espace de plus ne font pas une seconde
  // adresse.
  const { chantierSepare } = adressesDuDocument({ clientAdresse: client.adresse, adresseChantier });

  // **Déclaré AVANT les totaux, et ce n'est pas un détail de style** : ils le
  // lisent. Placé après, il produisait un « Cannot access before
  // initialization » que ni `tsc` ni `eslint` ne voient — l'écran répondait 500
  // et rien d'autre ne le disait.
  //
  // Le retrait réversible, comme partout depuis le 10 août 2026. Ici l'enjeu
  // est direct : ces lignes SONT le devis que le client recevra, et une croix
  // nue sans retour possible est le geste le plus coûteux de l'application.
  const retraits = useRetraits({
    nom: "lignes",
    // La ligne ouverte d'avance se rejoue sous son identifiant en base : la page
    // suivante donne son nom d'écran à une autre ligne. Pas encore née, il n'y a
    // rien à rejouer.
    idDurable: (id) => (estLigneOuverte(id) ? idOuverteEnBase : id),
    valider: async (id) => {
      // **Le prix accordé passe par LE MÊME tiroir que les lignes**, et c'est
      // délibéré : une seconde mécanique de retrait sur le même écran est
      // exactement ce que le patron a fait disparaître le 10 août 2026. Sa clé
      // réservée ne peut croiser aucune ligne — celles-ci portent un UUID.
      if (id === CLE_REDUCTION) {
        // Posé AVANT l'attente : `fermer()` vide la pile puis appelle ceci dans
        // le même tour. Repousser ces deux états après le serveur laisserait
        // une image où la ligne or est revenue avec son ancien pourcentage.
        setReduction("");
        setRemiseOuverte(false);
        await majEnTeteDevisAction(props.devisId, { reductionPourcent: null });
        return;
      }
      // La ligne ouverte d'avance peut n'avoir jamais été écrite : il n'y a
      // alors rien à retirer, et la réclamer ferait échouer le retrait sur un
      // identifiant que la base ne connaît pas. Si elle vient de partir, on
      // attend son identifiant plutôt que de laisser une ligne orpheline.
      const enBase = estLigneOuverte(id) ? await ecritureDeLaLigneOuverte.current : id;
      if (enBase) await retirerLigneAction(enBase);
      setLignes((cur) => cur.filter((l) => l.id !== id));
    },
  });

  // **Rien n'est écrit tant que le tiroir est ouvert** (`useRetraits`) : le
  // devis doit donc afficher son prix plein dès l'appui, sans quoi « Annuler »
  // porterait sur un total qui n'a pas bougé — et le geste semblerait sans
  // effet, ce qui est précisément la plainte du 17 août.
  const remiseVisible = remiseOuverte && !retraits.estRetire(CLE_REDUCTION);
  // Les totaux se recalculent sous ses yeux, à chaque frappe : un devis dont le
  // total n'apparaît qu'après enregistrement se relit deux fois.
  //
  // **Ils suivent ce qui reste.** Un total qui ne bouge pas après un
  // retrait fait douter que le retrait ait eu lieu — et ici il ferait douter du
  // montant même du devis.
  //
  // **Le prix accordé au client passe par la MÊME règle que le serveur**
  // (`src/lib/reduction-devis.ts`). Recalculer ici « juste pour l'affichage »
  // ferait diverger l'écran du PDF au premier arrondi — et c'est le client qui
  // verrait la différence (`CLAUDE.md` §3).
  const lignesVisibles = lignes.filter((l) => !retraits.estRetire(l.id));

  // **« dont main d'œuvre HT » se CALCULE, il ne se tape plus** — sa réponse A
  // du 13 octobre 2026 : la somme de ses lignes de main d'œuvre, par la même
  // fonction que le dépôt. Elle se pose sous le PREMIER « Total HT » écrit —
  // brut avec une remise, net sans —, d'où une seule définition pour les deux
  // branches du rendu.
  const dontMainDoeuvre = mainDoeuvreDesLignes(
    lignesVisibles.map((l) => ({
      mainDoeuvre: l.mainDoeuvre,
      montant: montantDeLaLigne(l.quantite, l.prixUnitaire),
      partMainDoeuvre: l.partMainDoeuvre,
    }))
  );
  const ligneMainDoeuvre =
    dontMainDoeuvre === null ? null : <LigneMainDoeuvre montant={chiffreLisible(dontMainDoeuvre)} fige />;

  /**
   * ═══════════════════════════════════════════════════════════════════════════
   * **LE REFUS « À CHIFFRER » ARRIVE ICI, ET PLUS APRÈS LA FEUILLE DES DATES.**
   *
   * Sa règle du 27 août 2026 — *« le devis ne doit pas pouvoir être considéré
   * comme prêt à envoyer tant qu'une ligne nécessitant un prix n'est pas
   * chiffrée »* — était tenue, mais **au dernier moment et au mauvais endroit** :
   *
   *   1. le bouton « Choisir la date » s'ouvrait sans condition ;
   *   2. la feuille d'envoi ne connaît pas ce blocage — elle n'en porte que
   *      quatre (`preparation-envoi.ts`), et celui-là n'en fait pas partie ;
   *   3. le patron choisissait donc une date, parfois deux, appuyait
   *      « Envoyer », et **le serveur refusait alors** (`envoyerDevis`).
   *
   * **Et la phrase du refus l'envoyait où il se tenait déjà** : « Posez leur
   * montant sur l'écran du devis, puis revenez ici. » Elle a été écrite quand
   * la feuille vivait sur `/export` ; depuis le 20 août, elle s'ouvre d'ici.
   *
   * Or **cet écran sait déjà** : il écrit « à chiffrer » en or, en face de la
   * ligne, quelques centimètres plus haut. Il refusait de conclure ce qu'il
   * affichait.
   *
   * **AUCUNE SECONDE RÈGLE N'EST ÉCRITE POUR AUTANT** (`CLAUDE.md` §3) : c'est
   * la fonction pure du dépôt qui répond, celle-là même que le serveur oppose
   * au refus, et c'est donc mot pour mot la même phrase. Le contrôle du serveur
   * reste en place — cacher un bouton ne ferme rien, et l'action est appelable.
   *
   * **Les lignes retirées ne comptent pas**, comme pour les totaux : refuser
   * l'envoi au nom d'une ligne qu'il vient de retirer, et qui n'est plus à
   * l'écran, serait un refus qu'on ne peut pas comprendre.
   * ═══════════════════════════════════════════════════════════════════════════
   */
  const lignesAJuger = lignesVisibles.map((l) => ({
    id: l.id,
    libelle: l.libelle,
    montant: montantDeLaLigne(l.quantite, l.prixUnitaire),
    aChiffrer: l.aChiffrer,
  }));
  const refusDePrix = lignesEnAttenteDePrix(lignesAJuger);
  const sansPrix = lignesAJuger.filter(ligneAttendSonPrix);

  // **Sans TVA (sous-traitance ou franchise), les lignes suivent le zéro du
  // devis**, comme sur le document (`lignesDeLaPiece`) : la catégorie qu'une
  // ligne garde sur la feuille des prix ne compte ici aucune TVA.
  const sansTvaDuDevis = props.sousTraitance || props.franchise !== null;
  const totaux = totauxAvecReduction(
    lignesDeLaPiece(
      lignesVisibles.map((l) => ({ montant: montantDeLaLigne(l.quantite, l.prixUnitaire), tauxTva: l.tauxTva })),
      sansTvaDuDevis
    ),
    String(nombreSaisi(tauxTva)),
    remiseVisible ? reduction : null
  );
  const brutHt = Number(totaux.brutHt);
  const totalHt = Number(totaux.totalHt);
  const totalTva = Number(totaux.totalTva);
  const echeancier = echeancierDevis(acomptes, (totalHt + totalTva).toFixed(2));
  // Ce que le PDF écrira sous ses notes : la MÊME fonction que le papier. Ligne
  // retirée, la phrase part aussi (sa décision du 7 octobre 2026).
  const conditionsImprimees = lignesConditionsDevis(
    lireConditions(props.conditionsReglees),
    (totalHt + totalTva).toFixed(2),
    phrasesAcomptesDuDevis(props.statut, acomptes, (totalHt + totalTva).toFixed(2)),
    categorieDuClient(props.client.nom, props.client.civilite)
  );

  // ─── Les catégories de TVA (migration 0073) ──────────────────────────────
  //
  // **Le groupement passe par la MÊME fonction que le PDF.** Deux tris écrits
  // séparément auraient fini par ranger différemment, et il aurait relu un
  // document qui ne ressemble plus à son écran (`CLAUDE.md` §3).
  //
  // Le taux du devis reste la catégorie d'accueil : c'est là que retombent les
  // lignes sans taux — toutes celles écrites avant ce lot.
  // **NORMALISÉ À DEUX DÉCIMALES, et ce n'est pas cosmétique.** `String(nombreSaisi())`
  // rendait « 20 » pendant que les catégories portent « 20.00 » : la comparaison
  // qui masque le « − » sur la catégorie d'accueil échouait, et un bouton
  // « retirer » s'affichait sur elle — un bouton qui ne pouvait rien faire, le
  // dépôt refusant de retirer la catégorie où tout retombe. Vu à la capture,
  // pas au test (`CLAUDE.md` §5).
  const tauxDuDevis = tauxTvaValide(tauxTva) ?? "20.00";
  const categories = lignesParCategorie(lignesDeLaPiece(lignes, sansTvaDuDevis), tauxDuDevis);
  // **Une seule catégorie AU TAUX DU DEVIS ne se DESSINE pas.** Son écran
  // d'aujourd'hui ne change pas d'un pixel tant qu'il n'a pas appuyé sur
  // « Ajouter une TVA » : un titre « TVA 20 % » au-dessus d'un tableau qui n'a
  // qu'un taux serait du bruit sur tous ses devis (`CLAUDE.md` §3, le moins de
  // mots possible). Seule à 10 %, elle se nomme : `tauxANommer` dit pourquoi.
  const tauxNommes = tauxANommer(categories, tauxDuDevis);
  /**
   * Le taux proposé quand il ouvre une catégorie de plus.
   *
   * **10 % d'abord, et ce n'est pas un chiffre au hasard** : c'est l'exemple
   * qu'il a donné deux fois, et le taux des végétaux qu'il achète. Les suivants
   * sont les autres taux français usuels. Calculé une seule fois — « Ajouter une
   * TVA » et la feuille de déplacement doivent proposer LE MÊME, sinon le même
   * geste ouvre deux catégories différentes selon la porte empruntée.
   */
  const tauxNeuf = tauxTvaPropose(categories.map((c) => c.taux));

  /**
   * GLISSER UNE LIGNE — sa demande du 7 décembre 2026, la B de sa planche
   * (`appli/devis-glisser-une-ligne.html`) : rester appuyé soulève la ligne,
   * glisser la place, jusque dans l'autre TVA. Pendant le glissé, l'écran la
   * dessine à sa place visée ; rien ne s'écrit avant qu'il la lâche.
   */
  const { glisse, ligneSaisie } = useGlisserLesLignes(tableauDesLignes, {
    // Un devis parti ne se retouche plus, comme le reste de cet écran.
    // Pendant qu'il choisit les lignes d'un forfait, un appui les coche : il
    // ne doit pas, en plus, les soulever.
    actif: !fige && choixDuForfait === null,
    onPoser: (id, place, bouge) => void poserLaLigne(id, place, bouge),
  });
  const categoriesAffichees = glisse ? categoriesPendantLeGlisse(categories, glisse.id, glisse.place) : categories;

  function majLigneLocale(id: string, champ: keyof Ligne, valeur: string) {
    setLignes((cur) => cur.map((l) => (l.id === id ? { ...l, [champ]: valeur } : l)));
  }

  /**
   * Emmener le doigt sur le prix qui manque.
   *
   * **Un refus nomme sa raison ET le geste qui le débloque** (`CLAUDE.md`). Ici
   * le geste est un endroit : sur un devis de dix lignes, « posez leur montant »
   * laisse chercher laquelle, et le tableau fait plusieurs hauteurs d'écran.
   *
   * `block: "center"` et non `"start"` : le clavier du téléphone monte sur la
   * moitié basse de l'écran dès que le champ prend le focus, et une ligne
   * amenée en haut de page se retrouve alors hors de vue.
   */
  function allerAuPrix(ligneId: string) {
    const champ = document.querySelector<HTMLInputElement>(`[data-prix-ligne="${ligneId}"]`);
    if (!champ) return;
    champ.scrollIntoView({ block: "center", behavior: "smooth" });
    // `preventScroll` : le navigateur ferait sinon son propre saut, sec, par
    // dessus celui qu'on vient de lancer en douceur.
    champ.focus({ preventScroll: true });
  }

  /**
   * ═══════════════════════════════════════════════════════════════════════
   * **UN PRIX TAPÉ PUIS QUITTÉ PARTAIT À ZÉRO — 30 août 2026.**
   *
   * `onFini` se déclenche à la perte du focus, et il lisait `l` — la ligne du
   * DERNIER RENDU. Or React ne rend pas au moment de la frappe : il le
   * programme. Entre la dernière touche et la sortie du champ, rien ne
   * garantit que `l` porte ce qui vient d'être tapé.
   *
   * Sur une machine reposée, le rendu arrive à temps. Sous charge, non — et le
   * serveur reçoit alors l'ANCIENNE valeur, un zéro sur une ligne neuve,
   * **pendant que l'écran continue d'afficher le prix tapé**. Rien ne dit
   * qu'il est perdu : on le découvre au rechargement, ou sur le devis parti
   * chez le client.
   *
   * ═══════════════════════════════════════════════════════════════════════
   * **CE DÉFAUT A COÛTÉ SIX ENQUÊTES, ET IL A ÉTÉ MANQUÉ UNE FOIS DE PLUS.**
   *
   * `test-lecons-prix-e2e` tombait depuis le 26 août sur « le prix 1400 n'est
   * arrivé sur aucune ligne », et six fois de suite on a conclu à la lenteur de
   * la machine — le contrôle ne disait pas ce que le navigateur avait envoyé.
   * Le 30 août, une hypothèse juste a même été écrite **puis retirée**, faute
   * d'une sonde capable de la reproduire.
   *
   * C'est le contrôle rendu bavard qui l'a nommé en une ligne, à l'occurrence
   * suivante : `{"prixUnitaire":"0"}` posté, réponse 200. La requête partait
   * bien — avec la mauvaise valeur.
   *
   * ═══════════════════════════════════════════════════════════════════════
   * **LA VALEUR VIENT DU CHAMP, PLUS D'UN RENDU.** Le DOM porte déjà ce qui a
   * été tapé au moment où l'on quitte le champ : c'est la seule source qui ne
   * puisse pas être en retard. Et seul ce champ part (ci-dessous) : c'est le
   * seul qui ait pu changer sans être encore rendu.
   *
   * **Ce n'est pas une attente qu'on allonge, c'est une course qu'on retire.**
   * Allonger aurait déplacé le seuil sans le supprimer : le piège que
   * `TODO.md` décrit depuis le 26 août, et qui accusait la machine.
   */
  async function persisterLigne(
    l: Ligne,
    frais?: Partial<Pick<Ligne, "libelle" | "miseEnForme" | "quantite" | "prixUnitaire" | "unite" | "reference">>
  ) {
    const ligne = { ...l, ...frais };
    // **Les deux questions de la ligne ouverte ne valent que tant qu'elle n'est
    // pas née.** Née, elle s'écrit comme toute ligne (le défaut relevé le
    // 19 décembre 2026) : sa description effacée ne partait plus, et le PDF
    // gardait l'ancienne ; « abc » dans son prix ne disait rien.
    if (estLigneOuverte(ligne.id) && !ecritureDeLaLigneOuverte.current) {
      // **Un chiffre refusé ne la fait pas naître** : créée, puis refusée par
      // le dépôt, elle restait vide en base. La phrase du dépôt se lit ici, et
      // la case reprend ce avec quoi la ligne est née.
      const raison = refusDeLaLigneOuverte(frais ?? {});
      if (raison) {
        direLeRefusDuChiffre(l.id, raison, frais, { ...CASES_DE_LA_LIGNE_OUVERTE, prixAncien: null, prixGrille: null, achatRetenu: null });
        return;
      }
      // **Elle ne naît qu'une fois qu'elle porte quelque chose.** Sans quoi le
      // doigt posé sur la description puis retiré laisserait une ligne vide en
      // base, celle qui fait disparaître une dictée
      // (`src/lib/ligne-ouverte-devis.ts`).
      if (!ligneOuverteAEcrire(ligne)) return;
    }
    // **Un prix retapé fait tomber le fournisseur écrit sous la ligne**, ici
    // comme en base (`modifierLignePrix`) : en valeur, la case du prix quittée
    // sans retouche renvoie le même prix écrit autrement, et la mention reste.
    const prixDeLAchat = prixDesAchats.current.get(l.id);
    if (
      prixDeLAchat !== undefined &&
      frais?.prixUnitaire !== undefined &&
      nombreSaisi(frais.prixUnitaire) !== nombreSaisi(prixDeLAchat)
    ) {
      sansLeFournisseur(l.id);
    }
    // **SEULE LA CASE QU'ON QUITTE PART** (le défaut relevé le 19 décembre
    // 2026, comme la facture le fait déjà). Chaque sortie envoyait la ligne
    // ENTIÈRE, bâtie sur le rendu du moment : la description quittée juste
    // après un prix refusé repartait avec ce prix, et le dépôt refusait les
    // deux. C'est aussi ce qui reposait un prix à zéro par-dessus les 850 €
    // qu'il venait de taper (la course du 30 août). Une case qui porte quelque
    // chose s'écrit à sa propre sortie : rien ne se perd à ne pas la renvoyer.
    //
    // **À LA SUITE, jamais en parallèle** (`src/lib/file-d-ecritures.ts`) :
    // l'écriture de la ligne ouverte vit DANS la file, sans quoi deux sorties
    // attendraient la même création puis repartiraient ensemble.
    const r = await aLaSuite(async () =>
      majLigneAction(await idEnBase(ligne), {
        ...(frais?.libelle !== undefined ? { libelle: frais.libelle } : {}),
        ...(frais?.quantite !== undefined ? { quantite: normaliser(frais.quantite, "1") } : {}),
        ...(frais?.prixUnitaire !== undefined ? { prixUnitaire: normaliser(frais.prixUnitaire, "0") } : {}),
        // Ce qui est hors de la rangée, vide compris, le dépôt le rend sans
        // unité (`uniteAdmise`) : la règle ne se redit pas ici.
        ...(frais && "unite" in frais ? { unite: frais.unite ?? null } : {}),
        // La forme part avec la description qu'on quitte ; le dépôt la garde
        // sinon (`reecrireLigne`).
        ...(frais && "miseEnForme" in frais ? { miseEnForme: frais.miseEnForme } : {}),
        // Relue par le dépôt (`referenceDuPrix`) : vide, aucune.
        ...(frais && "reference" in frais ? { reference: frais.reference ?? null } : {}),
      })
    );
    if (r.ok) {
      setRefusDuChiffre((refus) => (refus?.id === l.id ? null : refus));
      return;
    }
    if (r.enBase) direLeRefusDuChiffre(l.id, r.raison, frais, r.enBase);
    else setRefusDuChiffre({ id: l.id, raison: r.raison });
  }

  /**
   * **Un chiffre refusé ne reste ni dans sa case ni dans le total**, et la
   * phrase dit pourquoi (sa demande du 17 décembre 2026). Le total se calcule
   * sur ce que l'écran tape : sans ce retour, le « -50 » refusé restait
   * compté, sans un mot, jusqu'au rechargement. La même remise que la facture
   * (`casesRemisesSurLaBase`) ; et ce que l'écran avait effacé d'avance
   * (l'ancien prix barré, le fournisseur) revient avec elle.
   */
  function direLeRefusDuChiffre(
    id: string,
    raison: string,
    frais: Partial<Pick<Ligne, "quantite" | "prixUnitaire">> | undefined,
    enBase: NonNullable<Extract<Awaited<ReturnType<typeof majLigneAction>>, { ok: false }>["enBase"]>
  ) {
    setRefusDuChiffre({ id, raison });
    if (enBase.achatRetenu) prixDesAchats.current.set(id, enBase.prixUnitaire);
    setLignes((cur) =>
      cur.map((x) =>
        x.id === id
          ? {
              ...casesRemisesSurLaBase(x, frais ?? {}, enBase),
              prixAncien: enBase.prixAncien,
              prixGrille: enBase.prixGrille,
              achatRetenu: enBase.achatRetenu,
            }
          : x
      )
    );
  }

  /**
   * Reprend le prix rappelé — d'un geste, et sans rien décider à sa place.
   *
   * L'état local est mis à jour **avant** l'enregistrement pour que le chiffre
   * apparaisse à l'instant où il appuie : sur un téléphone, une valeur qui met
   * une seconde à s'afficher se lit comme un bouton qui n'a pas marché, et il
   * appuie une seconde fois.
   */
  async function reprendreRappel(l: Ligne, prix: string) {
    majLigneLocale(l.id, "prixUnitaire", prix);
    // Le serveur l'éteint aussi (`modifierLignePrix`) ; l'écran ne doit pas
    // continuer d'annoncer « à chiffrer » sur une ligne qu'il vient de chiffrer.
    if (Number(prix) > 0) setLignes((cur) => cur.map((x) => (x.id === l.id ? { ...x, aChiffrer: false } : x)));
    const prixDeLAchat = prixDesAchats.current.get(l.id);
    if (prixDeLAchat !== undefined && Number(prix) !== nombreSaisi(prixDeLAchat)) {
      sansLeFournisseur(l.id);
    }
    // Le prix seul, comme toute case (`persisterLigne`) : la quantité de
    // l'écran pouvait porter un chiffre refusé, que l'envoi aurait fait
    // refuser avec lui.
    await aLaSuite(async () => majLigneAction(await idEnBase(l), { prixUnitaire: prix }));
  }

  /**
   * Un prix d'achat touché sous la ligne : le prix × sa marge se pose tout de
   * suite (un chiffre qui tarde se lit comme un bouton qui n'a pas marché),
   * puis le serveur le relit et le recopie en base avec le fournisseur. C'est
   * sa réponse qui fait foi : il relit le prix, la marge et la phrase.
   */
  async function choisirUnPrixDAchat(l: Ligne, c: PrixAchatCandidat) {
    if (!props.prixDAchat) return;
    const calcul = prixDepuisAchat(c, 1, props.prixDAchat.marges);
    if (calcul.venteHt === null) {
      setRefusAchat({ id: l.id, raison: ceQuiManqueEnMots(calcul.manque, c.rubrique) });
      return;
    }
    const vente = calcul.venteHt;
    setRefusAchat(null);
    setAchatOuvert(null);
    const avant = l;
    setLignes((cur) =>
      cur.map((x) =>
        x.id === l.id
          ? { ...x, prixUnitaire: prixEnCase(vente), unite: uniteAdmise(c.unite), aChiffrer: false, achatRetenu: calcul.achatRetenu, reference: calcul.reference }
          : x
      )
    );
    const r = await aLaSuite(async () => choisirUnPrixDAchatAction(await idEnBase(l), c.id));
    if (!r.ok) {
      setLignes((cur) =>
        cur.map((x) =>
          x.id === l.id
            ? { ...x, prixUnitaire: avant.prixUnitaire, unite: avant.unite, aChiffrer: avant.aChiffrer, achatRetenu: avant.achatRetenu, reference: avant.reference }
            : x
        )
      );
      setRefusAchat({ id: l.id, raison: r.raison });
      return;
    }
    prixDesAchats.current.set(l.id, r.ligne.prixUnitaire);
    // Écrit comme à l'ouverture de l'écran : « 11,57 », jamais « 11.57 ».
    setLignes((cur) =>
      cur.map((x) => (x.id === l.id ? { ...x, ...r.ligne, prixUnitaire: prixEnCase(r.ligne.prixUnitaire) } : x))
    );
  }

  async function ajouter(tauxDeLaCategorie?: string | null) {
    // **La ligne ouverte d'avance prend sa place AVANT la nouvelle.** Son rang
    // en base se décide à l'écriture : écrite après, elle passerait sous une
    // ligne qui s'affiche sous elle, et les deux se croiseraient au
    // rechargement — sur un devis, l'ordre est celui que le client lira.
    const ouverte = lignes.find((l) => estLigneOuverte(l.id));
    const creee = await aLaSuite(async () => {
      if (ouverte) await idEnBase(ouverte);
      return ajouterLigneAction(props.chantierId, tauxDeLaCategorie ?? null);
    });
    setLignes((cur) =>
      avecLaLigne(cur, {
        id: creee.id,
        libelle: "",
        quantite: "1",
        prixUnitaire: "",
        montant: "0.00",
        aChiffrer: false,
        tauxTva: creee.tauxTva ?? null,
      })
    );
  }

  /**
   * « Main d'œuvre », dans la catégorie où il a appuyé — sa demande du 13 octobre
   * 2026 —, ouvre désormais SA feuille (planche du 1er novembre 2026) : le calcul
   * se montre avant d'ajouter, et la ligne arrive chiffrée, en jours d'homme ou
   * au prix d'un partenaire. Avant, une ligne vide où taper un montant.
   */
  const [tauxDeLaMainOeuvre, setTauxDeLaMainOeuvre] = useState<string | null>(null);
  // La ligne vide de la TVA où il a appuyé : la main d'œuvre la remplit, à sa
  // place sous la bande, plutôt que de se poser après elle (`laLigneVide`).
  const [ligneARemplir, setLigneARemplir] = useState<string | null>(null);
  const [refusMainOeuvre, setRefusMainOeuvre] = useState<string | null>(null);
  // **Sa ligne de main d'œuvre dans la TVA où il a appuyé** : ce que la
  // feuille ajoute s'y additionne (sa demande du 25 décembre 2026), son
  // équipe comme ses partenaires. La première, quand un devis d'avant en
  // porte deux.
  // La ligne ouverte en est une quand la main d'œuvre l'a remplie : elle
  // garde « ligne-ouverte » à l'écran (`idEnBase` donne son identifiant).
  const saLigneDeMainOeuvre = lignesVisibles.find(
    (l) =>
      l.mainDoeuvre === true &&
      (tauxDeLaMainOeuvre === null || tauxDeLaLigne({ tauxTva: l.tauxTva }, tauxDuDevis) === tauxDeLaMainOeuvre)
  );
  // Les travaux de cette TVA qui ont leur prix : ceux qui peuvent recevoir sa
  // main d'œuvre répartie, qui prend le taux de chaque travail.
  const travauxDeSaTva = lignesVisibles.filter(
    (l) =>
      !l.mainDoeuvre &&
      !estLigneOuverte(l.id) &&
      Number(montantDeLaLigne(l.quantite, l.prixUnitaire)) > 0 &&
      (tauxDeLaMainOeuvre === null || tauxDeLaLigne({ tauxTva: l.tauxTva }, tauxDuDevis) === tauxDeLaMainOeuvre)
  );

  /**
   * « Répartis sur les travaux » : chaque travail reçoit sa part dans son prix,
   * en plus de ce qu'il porte déjà. L'écran reprend ce que le serveur a POSÉ
   * (prix, montant, part au centime), jamais ce qu'il avait prévu : c'est ce
   * chiffre que le client lira.
   */
  async function repartirMainDoeuvre(choix: ChoixDeMainOeuvre[], parts: Record<string, number>) {
    setFeuille(null);
    setRefusMainOeuvre(null);
    const pose = await aLaSuite(() => repartirMainDoeuvreAction(props.chantierId, choix, parts));
    if (!pose) return;
    if (!pose.ok) {
      setRefusMainOeuvre(pose.raison);
      return;
    }
    setLignes((cur) =>
      cur.map((l) => {
        const r = pose.lignes.find((x) => x.id === l.id);
        return r
          ? { ...l, prixUnitaire: r.prixUnitaire, montant: r.montant, partMainDoeuvre: r.partMainDoeuvre, joursMainDoeuvre: r.joursMainDoeuvre }
          : l;
      })
    );
    annoncer(...pose.lignes.map((r) => `ligne:${r.id}`));
  }

  async function ajouterMainDoeuvre(choix: ChoixDeMainOeuvre[]) {
    setFeuille(null);
    setRefusMainOeuvre(null);
    // Ajoutée à sa ligne de main d'œuvre, elle ne remplit rien.
    const vide = saLigneDeMainOeuvre ? undefined : laLigneVide(lignesVisibles.filter((l) => l.id === ligneARemplir));
    // **La ligne ouverte que rien n'a encore écrite n'existe qu'à l'écran** :
    // elle s'efface, et la main d'œuvre, seule ligne du devis, prend sa place.
    // L'écrire pour la remplir laisserait, au moindre refus, la ligne vide en
    // base que `ligne-ouverte-devis.ts` existe pour ne pas écrire.
    const ouverteQuiSEfface = vide !== undefined && estLigneOuverte(vide.id) && !ecritureDeLaLigneOuverte.current;
    // La ligne que le serveur va réécrire, remplie ou additionnée : sous son
    // identifiant d'écran, et en base. Déjà en base, la ligne ouverte garde
    // « ligne-ouverte » à l'écran (`idEnBase`).
    const viseeALEcran = ouverteQuiSEfface ? undefined : (vide ?? saLigneDeMainOeuvre);
    const viseeEnBase = { id: null as string | null };
    // Comme pour « + Ajouter une ligne » : la ligne ouverte garde son rang.
    const ouverte = ouverteQuiSEfface ? undefined : lignes.find((l) => estLigneOuverte(l.id));
    const pose = await aLaSuite(async () => {
      if (ouverte) await idEnBase(ouverte);
      viseeEnBase.id = viseeALEcran ? await idEnBase(viseeALEcran) : null;
      return ajouterMainDoeuvreChoisieAction(
        props.chantierId,
        tauxDeLaMainOeuvre,
        choix,
        saLigneDeMainOeuvre ? viseeEnBase.id : null,
        vide && !ouverteQuiSEfface ? viseeEnBase.id : null
      );
    });
    if (!pose) return;
    if (!pose.ok) {
      setRefusMainOeuvre(pose.raison);
      return;
    }
    const posee = pose.ligne;
    const aLEcran: Ligne = {
      id: posee.id,
      libelle: posee.libelle,
      quantite: posee.quantite,
      // À chiffrer, la case du prix arrive VIDE : un zéro s'y lirait gratuit.
      prixUnitaire: posee.aChiffrer ? "" : posee.prixUnitaire,
      montant: posee.montant,
      unite: posee.unite,
      aChiffrer: posee.aChiffrer,
      tauxTva: posee.tauxTva ?? null,
      mainDoeuvre: true,
      hommesMainDoeuvre: posee.hommesMainDoeuvre,
    };
    // Réécrite (le serveur l'a relue vide, ou c'est sa ligne de main d'œuvre),
    // la ligne garde sa place et son identifiant d'écran ; sinon elle s'ajoute.
    const reecrite = viseeALEcran && viseeEnBase.id === posee.id ? viseeALEcran.id : null;
    setLignes((cur) => {
      const restent = ouverteQuiSEfface ? cur.filter((l) => !estLigneOuverte(l.id)) : cur;
      return reecrite === null
        ? avecLaLigne(restent, aLEcran)
        : restent.map((l) => (l.id === reecrite ? { ...l, ...aLEcran, id: reecrite } : l));
    });
    annoncer(`ligne:${reecrite ?? posee.id}`);
  }

  /**
   * « Ajouter une TVA » — sa demande du 1er septembre 2026.
   *
   * *« Lorsque j'ai plusieurs choses à rajouter ou une seule en TVA à 10,
   * j'appuie sur ajouter une TVA, une catégorie s'ajoute et là je mets toutes
   * mes lignes qui seront en TVA à 10. »*
   *
   * **10 % par défaut, et ce n'est pas un chiffre pris au hasard** : c'est
   * l'exemple qu'il a donné deux fois, et le taux des végétaux qu'il achète.
   * S'il en veut un autre, le champ du titre se corrige d'un doigt — proposer
   * une liste de taux aurait fait un écran de plus avant le premier mot écrit.
   */
  async function ajouterUneTva(propose: string = tauxNeuf) {
    // Comme pour « + Ajouter une ligne » : la ligne ouverte garde son rang.
    const ouverte = lignes.find((l) => estLigneOuverte(l.id));
    const creee = await aLaSuite(async () => {
      if (ouverte) await idEnBase(ouverte);
      return ajouterCategorieTvaAction(props.chantierId, propose);
    });
    if (!creee) return;
    setLignes((cur) =>
      avecLaLigne(cur, {
        id: creee.id,
        libelle: "",
        quantite: "1",
        prixUnitaire: "",
        montant: "0.00",
        aChiffrer: false,
        tauxTva: creee.tauxTva ?? propose,
      })
    );
    // Le bloc entier, sa bande et sa première ligne : sa clé est celle qui groupe.
    annoncer(`tva:${tauxDeLaLigne({ tauxTva: creee.tauxTva ?? propose }, tauxDuDevis)}`);
  }

  /** Le taux d'une catégorie change : toutes ses lignes suivent, d'un geste. */
  async function changerTaux(ancien: string, saisi: string) {
    const nouveau = tauxTvaValide(saisi);
    if (nouveau === null || nouveau === ancien) return;
    setLignes((cur) =>
      cur.map((l) =>
        tauxDeLaLigne({ tauxTva: l.tauxTva }, tauxDuDevis) === ancien ? { ...l, tauxTva: tauxEnBase(nouveau, tauxDuDevis) } : l
      )
    );
    await changerTauxCategorieAction(props.chantierId, ancien, nouveau, tauxDuDevis);
  }

  /**
   * Déplacer la ligne saisie vers une autre TVA — ce que son appui long ouvre.
   *
   * **Elle rejoint la FIN de son nouveau groupe**, comme sur la planche : sans
   * cela, déplacer la première ligne du devis fait remonter toute sa nouvelle
   * catégorie au-dessus de l'autre, et l'on croit avoir bougé le tableau entier.
   */
  async function deplacerVers(taux: string) {
    const ligne = aDeplacer;
    setADeplacer(null);
    if (!ligne) return;
    const propre = tauxTvaValide(taux);
    if (propre === null) return;

    setLignes((cur) => [
      ...cur.filter((l) => l.id !== ligne.id),
      { ...ligne, tauxTva: tauxEnBase(propre, tauxDuDevis) },
    ]);
    // Une ligne déplacée porte le taux de sa catégorie : elle doit exister en
    // base pour le porter, fût-elle encore vide.
    await aLaSuite(async () => deplacerLigneVersTvaAction(await idEnBase(ligne), propre, tauxDuDevis));
  }

  /**
   * La ligne lâchée reste où il l'a posée, à la TVA où il l'a posée.
   *
   * **Lâchée sans avoir bougé, c'est l'appui long d'avant** : la feuille
   * « Déplacer cette ligne » s'ouvre quand les taux se nomment (`tauxNommes`),
   * comme avant. Sur un devis à un seul taux, une feuille sur un seul choix
   * ferait croire à un geste cassé.
   *
   * Le serveur ne reçoit que la ligne, la TVA et sa voisine du dessous : il
   * relit ses lignes et rejoue la même règle (`poserLaLigneGlissee`).
   */
  async function poserLaLigne(id: string, place: PlaceDansLeDevis, bouge: boolean) {
    const ligne = lignes.find((l) => l.id === id);
    if (!ligne) return;
    if (!bouge) {
      if (tauxNommes) setADeplacer(ligne);
      return;
    }
    const pose = poserLaLigneGlissee(lignes, id, place, tauxDuDevis, sansTvaDuDevis);
    if (!pose.change) return;
    setLignes(pose.lignes);
    // Passée dans l'autre TVA, elle s'éclaire un instant, comme sur la planche :
    // son prix a changé de taux, et rien d'autre ne le dit à l'endroit où il regarde.
    if (pose.tauxChange) eclairerSurPlace(`ligne:${id}`);
    const voisine = place.avant === null ? undefined : lignes.find((l) => l.id === place.avant);
    await aLaSuite(async () =>
      glisserLigneAction(
        props.chantierId,
        await idEnBase(ligne),
        place.taux,
        voisine ? await idEnBase(voisine) : null,
        tauxDuDevis
      )
    );
  }

  /**
   * Retirer une catégorie — SES LIGNES ÉCRITES RESTENT, elles reviennent au
   * taux du devis.
   *
   * Les supprimer serait la faute : il retirerait une TVA posée par erreur et
   * perdrait du même geste le travail qu'il venait de chiffrer. Celles où rien
   * n'est écrit partent, comme la base le décide (`retirerCategorieTva`).
   *
   * **À la suite des écritures en cours** : la description qu'il vient de
   * quitter doit être en base avant que la base juge la ligne vide.
   */
  async function retirerLaTva(taux: string) {
    setLignes((cur) =>
      cur.map((l) =>
        tauxDeLaLigne({ tauxTva: l.tauxTva }, tauxDuDevis) === taux ? { ...l, tauxTva: null } : l
      )
    );
    const parties = await aLaSuite(() => retirerCategorieTvaAction(props.chantierId, taux, tauxDuDevis));
    if (parties.length) setLignes((cur) => cur.filter((l) => !parties.includes(l.id)));
  }


  /**
   * Le forfait lié, ou les lignes déliées : l'écran se recale sur ce que la
   * base rend, comme pour les retouches dictées. Les lignes viennent du
   * serveur entières, réponses à sa grille comprises (`versLEcran`).
   */
  function poserLesLignesDuServeur(fait: Extract<LignesDuDevisApresLeForfait, { ok: true }>) {
    setLignes(fait.lignes.map(ligneEnCases));
  }

  /** Une ligne qui peut entrer dans un forfait : la ligne ouverte d'avance, vide, n'existe pas encore. */
  const seLie = (l: Ligne) => !estLigneOuverte(l.id) || ligneOuverteAEcrire(l);

  function toucherPourLeForfait(id: string) {
    setRefusDuForfait(null);
    setChoixDuForfait((c) => (c === null ? c : c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  }

  /**
   * « Lier N lignes en un forfait ». **À la suite des écritures en cours** : la
   * description ou le prix qu'il vient de quitter part d'abord, sans quoi le
   * forfait additionnerait un prix que la base n'a pas encore reçu.
   */
  async function lierLeForfait() {
    const choisies = lignes.filter((l) => choixDuForfait?.includes(l.id));
    if (choisies.length < 2) return;
    const fait = await aLaSuite(async () => {
      const ids: string[] = [];
      for (const l of choisies) ids.push(await idEnBase(l));
      return lierEnForfaitAction(props.chantierId, ids, tauxDuDevis);
    });
    if (!fait.ok) {
      setRefusDuForfait(fait.raison);
      return;
    }
    poserLesLignesDuServeur(fait);
    setChoixDuForfait(null);
  }

  const [refusDuDelier, setRefusDuDelier] = useState<{ id: string; raison: string } | null>(null);
  async function delierLeForfait(id: string) {
    setRefusDuDelier(null);
    const fait = await aLaSuite(() => delierLeForfaitAction(props.chantierId, id));
    if (!fait.ok) {
      setRefusDuDelier({ id, raison: fait.raison });
      return;
    }
    poserLesLignesDuServeur(fait);
  }

  /**
   * Les changements dictés, appliqués d'un seul geste.
   *
   * L'écran se recale sur **ce que la base rend**, pas sur ce qu'il espérait :
   * un retrait refusé ou une ligne qu'une autre session aurait bougée entre
   * temps se verrait sinon appliquée à l'écran et nulle part ailleurs.
   */
  async function appliquerRetouches(changements: Changement[]) {
    const apres = await appliquerRetouchesAction(props.chantierId, changements);
    setLignes(apres.lignes.map(ligneEnCases));
    // **Le prix accordé se recale lui aussi**, et il ne s'en déduit pas : il ne
    // tombe sur aucune ligne. Sans ces deux lignes, « retire-moi les cinq pour
    // cent » était compris, coché, enregistré — et l'écran continuait de les
    // afficher, jusqu'à les réécrire en base au premier passage dans la case.
    setReduction(apres.reductionPourcent === null ? "" : chiffreLisible(apres.reductionPourcent));
    setRemiseOuverte(apres.reductionPourcent !== null);
  }

  return (
    <>
      {/* **Le retour à gauche, l'assistant et le micro à droite** — la seule
          rangée de cet écran qui n'appartienne pas au devis, et elle reste
          minuscule : sans le retour, la page n'a pas de sortie sur un
          téléphone.

          **L'assistant, depuis le 30 août 2026** : sa demande, depuis cette
          page même. Même bouton (`BoutonAssistant`) que dans l'en-tête des
          autres écrans — il se tait tout seul hors du fournisseur ou pour un
          rôle qui n'y a pas droit (`assistant-contexte.tsx`), donc rien à
          re-vérifier ici.

          Le micro disparaît sur un devis parti : cet écran ne se modifie plus,
          et un micro qui écouterait pour ne rien pouvoir changer serait une
          promesse fausse. L'assistant, lui, reste utile même figé — relire un
          prix passé ne modifie rien.

          **LE RETOUR RAMÈNE OÙ IL ÉTAIT — 9 septembre 2026.** *« J'ai cliqué
          sur ouvrir le devis, une fois sur le devis je clique sur retour,
          j'arrive sur la page de la fiche client — or le bouton retour doit
          marcher comme un vrai bouton marche arrière. »* C'est cet écran-là
          qu'il regardait, et c'est le cinquième signalement de la même racine
          (`src/lib/journal-de-navigation.ts`).

          **Sa règle du 31 août 2026 devient le repli**, et elle n'est pas
          abandonnée : *« je veux tout le temps revenir à cette page et
          seulement celle-là ! La page fiche client »*. Quand il n'y a pas de
          page d'avant — l'application ouverte droit sur ce devis —, la flèche y
          va toujours (`src/lib/retour-du-devis.ts`). Ce qui a disparu, c'est le
          détour imposé alors qu'il venait d'ailleurs. */}
      <div className="mx-auto mb-3 flex w-full max-w-[820px] items-start justify-between sm:mb-4">
        <FlecheRetour repli={props.retour} diametre={36} fleche={15} marque="retour-du-devis" />
        <div className="flex items-start gap-2">
          <BoutonAssistant />
          {!fige && <DicterDansLeDevis chantierId={props.chantierId} onApplique={appliquerRetouches} />}
        </div>
      </div>

      {/* **La case « Services à la personne », au-dessus de la feuille** (sa
          planche du 8 novembre 2026) : le choix se fait au devis, une fois pour
          tout le devis. Elle ne paraît que pour une entreprise déclarée et un
          client particulier ; sur un devis parti, elle se lit sans se changer. */}
      {props.servicesALaPersonnePossible && (
        <div className="mx-auto mb-3 w-full max-w-[820px]">
          <CaseServicesALaPersonne
            coche={sap}
            modifiable={!fige}
            enCours={sapEnCours}
            refus={refusSap}
            onBasculer={(coche) => void basculerSap(coche)}
            sous={phraseSousLaCase({
              coche: sap,
              genre: "devis",
              clientNom: props.client.nom,
              clientCivilite: props.client.civilite,
              totalTtc: (totalHt + totalTva).toFixed(2),
            })}
          />
        </div>
      )}

      <article
      className="mx-auto w-full max-w-[820px] rounded-[10px] px-5 py-7 sm:px-12 sm:py-12"
      /* **L'ombre et le voile de saisie SUIVENT la charte** (`CLAUDE.md` §3).
         Ils étaient écrits en clair — `rgba(28,28,26,…)`, l'encre d'Origine —
         et c'est la faute exacte du 22 août 2026 : sur Nuit et sur Sylve, du
         noir posé sur du noir n'existe pas. L'ombre s'y perdait, mais surtout
         le voile : ces champs n'ont volontairement aucun cadre, si bien qu'il
         est le SEUL signe qu'on écrit dedans — et le champ en cours de saisie
         devenait identique au champ au repos.

         **Deux voiles et non un**, parce que le fond n'est pas le même : les
         champs de la feuille reposent sur `card`, ceux du titre d'une catégorie
         de TVA sur `rustTint`, déjà teinté, où il faut un peu plus pour se
         voir. C'était déjà le cas avant (0,03 et 0,04) ; c'est simplement
         nommé.

         Posés ici, sur la feuille, plutôt que sur chaque champ : une propriété
         personnalisée descend, et `ChampsDuDevis.tsx` n'a pas à savoir quelle
         charte est en place. */
      style={
        {
          backgroundColor: colors.card,
          boxShadow: `0 12px 40px ${voile(colors.ink, 0.1)}`,
          "--voile-champ": voile(colors.ink, 0.03),
          "--voile-champ-teinte": voile(colors.ink, 0.04),
        } as React.CSSProperties
      }
    >
      {props.lectureLitterale && !fige && (
        <p className="mb-6 rounded-lg px-4 py-3 text-[13px]" style={{ backgroundColor: colors.rustTint, color: colors.rust }}>
          Votre dictée a été recopiée mot à mot : aucun modèle n&apos;était disponible pour la comprendre. Relisez les
          lignes de près avant d&apos;envoyer.
        </p>
      )}

      {/* **Le message EST la porte — et ce n'était pas le cas.**
          Le patron, le 13 août 2026, capture à l'appui : *« le message dit de
          consulter la case devis mais aucune case devis existe »*. Il avait
          raison sur le fond : l'écran Devis existe bien
          (`/chantiers/[id]/export`), mais il vit dans le tiroir de la fiche —
          **aucune porte n'y menait d'ici**, et la phrase décrivait donc un
          itinéraire à reconstituer seul.

          Pire : deux écrans s'appellent « Devis » de son point de vue — celui
          qu'il regarde, et celui où l'on corrige. « Ouvrez l'écran Devis »
          était donc introuvable ET ambigu.

          Il a choisi la proposition A de
          `docs/maquettes/40-le-message-du-devis-fige.html` : la phrase dit
          pourquoi c'est figé, la ligne dessous y emmène. Quatre lignes
          deviennent deux, et le mot « écran Devis » disparaît.

          **Le message reste**, et c'était l'autre branche de sa question. Cet
          écran est celui où l'on RÉDIGE : le jour où il touche un prix, sans
          cette phrase il ne se passerait rien et rien ne dirait pourquoi. */}
      {fige && (
        <div className="mb-6 rounded-lg px-4 py-3" style={{ backgroundColor: colors.rustTint, color: colors.rust }}>
          {/* **Deux phrases, parce que ce sont deux situations.** Un devis figé
              dont aucun lien n'est parti n'est pas un devis envoyé : le
              document est immuable, et son client n'a rien reçu. Lui dire
              « parti chez votre client » l'enverrait attendre une réponse qui
              ne viendra jamais. Dans les deux cas la porte est la même — une
              nouvelle version —, mais elle ne se pousse pas pour la même raison. */}
          <p className="text-[13px]">
            {props.lienParti === false
              ? "Ce devis a été figé, mais aucun lien n'est parti : votre client n'a rien reçu."
              : "Ce devis est parti chez votre client : il ne se modifie plus."}
          </p>
          <Link
            href={`/chantiers/${props.chantierId}/export`}
            className="mt-2 block text-[13px] font-semibold"
            style={{ color: colors.rust }}
          >
            {props.lienParti === false ? "Reprendre et envoyer" : "Le corriger et le renvoyer"}
          </Link>
        </div>
      )}

      {/* --- Le devis repris : le tarif du jour demandé, et la hausse ------- */}
      {!fige && (
        <RepriseDuDevis
          chantierId={props.chantierId}
          lignes={lignes
            .filter((l) => !estLigneOuverte(l.id))
            .map((l) => ({
              id: l.id,
              libelle: l.libelle,
              prixAncien: l.prixAncien ?? null,
              prixGrille: l.prixGrille ?? null,
              partAncienne: l.partAncienne ?? null,
              partGrille: l.partGrille ?? null,
            }))}
          reponseInitiale={props.repriseGrille}
          hausseInitiale={props.hausseReprise}
          ecrire={aLaSuite}
          onPrix={(maj) =>
            setLignes((cur) =>
              cur.map((l) => {
                const m = maj.find((x) => x.id === l.id);
                // La part suit le prix : sans elle, « dont main d'œuvre HT »
                // garderait l'ancienne main d'œuvre jusqu'au rechargement.
                return m
                  ? { ...l, prixUnitaire: prixEnCase(m.prixUnitaire), montant: m.montant, partMainDoeuvre: m.partMainDoeuvre }
                  : l;
              })
            )
          }
        />
      )}

      {/* --- En-tête : l'entreprise à gauche, les références à droite -------- */}
      <header className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          {/* **Le logo AU-DESSUS du nom**, comme sur le document imprimé
              (`document-commun.ts` : « Le logo, au-dessus du nom »). Une hauteur
              fixe et une largeur libre : un logo en bandeau et un logo carré
              n'ont rien à voir, et imposer une boîte carrée écraserait le
              premier. Même règle que le PDF, à l'échelle de l'écran. */}
          {props.logo && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={`/api/fichiers/${props.logo}`}
              alt=""
              data-atlas="logo-devis"
              className="mb-2 h-[44px] w-auto max-w-[180px] object-contain object-left"
            />
          )}
          <ChampNu
            valeur={emetteur.nom}
            fige={emetteurFige}
            placeholder="Votre entreprise"
            aria="Nom de l'entreprise"
            grand
            onChange={(v) => setEmetteur({ ...emetteur, nom: v })}
            onFini={(duChamp) => majEmetteurAction({ nom: duChamp })}
          />
          {/* **Toute son identité ICI, et une seule fois** (25 août 2026). Sa
              question : *« pourquoi il y a deux fois l'émetteur sur l'aperçu ? »*
              — l'adresse et le SIRET vivaient dans un bloc « Émetteur » plus
              bas, pendant que le nom, le téléphone et l'e-mail vivaient ici.
              L'ordre est celui du document : nom, adresse, téléphone, e-mail,
              SIRET, **une ligne par information**. */}
          <ChampNu long valeur={emetteur.adresse} fige={emetteurFige} placeholder="Adresse du siège social" aria="Adresse de l'entreprise"
            onChange={(v) => setEmetteur({ ...emetteur, adresse: v })}
            onFini={(duChamp) => majEmetteurAction({ adresse: duChamp })} />
          <ChampNu valeur={emetteur.telephone} fige={emetteurFige} placeholder="Téléphone" aria="Téléphone de l'entreprise"
            onChange={(v) => setEmetteur({ ...emetteur, telephone: v })}
            onFini={(duChamp) => majEmetteurAction({ telephone: duChamp })} />
          <ChampNu valeur={emetteur.email} fige={emetteurFige} placeholder="E-mail" aria="E-mail de l'entreprise"
            onChange={(v) => setEmetteur({ ...emetteur, email: v })}
            onFini={(duChamp) => majEmetteurAction({ email: duChamp })} />
          <ChampNu valeur={emetteur.siret} fige={emetteurFige} placeholder="N° SIREN / SIRET" aria="SIREN / SIRET"
            onChange={(v) => setEmetteur({ ...emetteur, siret: v })}
            onFini={(duChamp) => majEmetteurAction({ siret: duChamp })} />
        </div>

        <div className="w-full sm:w-[280px] sm:shrink-0">
          <Reference libelle="Devis n°" valeur={<NumeroDeDocument valeur={props.numeroCommercial} />} />
          <Reference libelle="Date" valeur={jourNumerique(props.dateEmission)} />
          <Reference libelle="Validité" valeur={props.validite} />
          {/* Le même délai que le PDF (L111-1, choix 2A du 3 octobre 2026). */}
          <Reference libelle="Début des travaux" valeur={DEBUT_DES_TRAVAUX} />
        </div>
      </header>

      <div className="my-6" style={{ borderTop: `2px solid ${colors.ink}` }} />

      <h1 className="mb-3 text-center text-[26px] tracking-[0.14em] sm:text-[30px]" style={{ fontFamily: font.display }}>
        DEVIS
      </h1>
      {/* Le titre qu'il donne au devis, sous DEVIS comme sur le papier — en
          italique, et rien tant qu'il n'a rien écrit. */}
      {(!fige || titre) && (
        <div className="mb-8 text-center">
          <input
            value={titre}
            readOnly={fige}
            placeholder="Titre (optionnel)"
            aria-label="Titre du devis"
            data-atlas="titre-devis"
            onChange={(e) => setTitre(e.target.value)}
            onBlur={(e) => void majEnTeteDevisAction(props.devisId, { titre: e.currentTarget.value })}
            className="w-full max-w-[420px] border-0 bg-transparent p-0 text-center italic outline-none focus:bg-[var(--voile-champ)]"
            style={{ color: colors.inkSoft, fontFamily: font.display, fontSize: "17px" }}
          />
        </div>
      )}

      {/* --- Le client, seul : l'émetteur est déjà en haut ------------------
          Sa question du 25 août 2026 : *« est-ce que c'est normal qu'il y ait
          2 fois l'émetteur ? »*. Non — l'en-tête le porte en entier, et ce bloc
          le réécrivait juste dessous. Le client passe donc à gauche, à la place
          qu'occupait l'émetteur : une colonne restée à droite avec un vide en
          face se lirait comme un bloc oublié. Le document imprimé fait
          exactement pareil (`document-commun.ts`). */}
      <section className="grid gap-7 sm:grid-cols-2">
        <div>
          <Intertitre>Client</Intertitre>
          {props.clientId ? (
            <>
              {/* **La civilité SE LIT ici, elle ne se choisit pas.**

                  Le patron, le 13 août 2026 : *« il ne faut pas qu'il y ait les
                  pastilles cliquables sur le devis. En gros quand on rentre les
                  informations dans la fiche client, si on clique sur monsieur,
                  sur le devis ça sera marqué monsieur. »*

                  Les pastilles y avaient été posées la veille pour offrir une
                  seconde porte — corriger un client déjà créé. Il a tranché
                  autrement, et son raisonnement se tient : cet écran est le
                  DOCUMENT, pas la fiche. Un devis ne se remplit pas comme un
                  formulaire ; il montre ce qui partira.

                  Le mot est donc du texte, posé devant le nom sur la même
                  ligne, comme il le sera sur le papier. Il vient de la même
                  règle que le PDF et le message (`src/lib/civilite.ts`) — le
                  recopier ici ferait dire « Mme Roux » à l'écran et
                  « Mr. Roux » sur le document qu'elle garde.

                  **Conséquence assumée, et signalée au patron :** la civilité
                  ne se corrige plus après coup, faute d'écran de fiche client.
                  Elle se choisit à la création, et là seulement. */}
              <ChampNu
                valeur={client.nom}
                fige={fige}
                placeholder="Nom complet"
                aria="Nom du client"
                prefixe={estUnePersonne(client.civilite) ? CIVILITES[client.civilite] : ""}
                onChange={(v) => setClient({ ...client, nom: v })}
                onFini={(duChamp) => majClientDuDevisAction(props.clientId!, { nom: duChamp })} />
              {/* **L'ordre est celui d'une lettre, et le patron l'a demandé
                  ainsi le 6 août 2026 : « le numéro de téléphone devrait être
                  en dernier ».** C'est aussi l'ordre du modèle d'Arborea — on
                  lit d'abord à qui on écrit et où il habite, la façon de le
                  joindre vient après. */}
              <ChampNu long valeur={client.adresse} fige={fige} placeholder="Adresse" aria="Adresse du client"
                onChange={(v) => setClient({ ...client, adresse: v })}
                onFini={(duChamp) => majClientDuDevisAction(props.clientId!, { adresse: duChamp })} />
              <ChampNu valeur={client.email} fige={fige} placeholder="E-mail" aria="E-mail du client"
                onChange={(v) => setClient({ ...client, email: v })}
                onFini={(duChamp) => majClientDuDevisAction(props.clientId!, { email: duChamp })} />
              <ChampNu valeur={client.telephone} fige={fige} placeholder="Téléphone" aria="Téléphone du client"
                onChange={(v) => setClient({ ...client, telephone: v })}
                onFini={(duChamp) => majClientDuDevisAction(props.clientId!, { telephone: duChamp })} />
            </>
          ) : (
            <>
              <p className="text-[13px]" style={{ color: colors.muted }}>
                Aucun client rattaché à ce chantier.
              </p>
              {/* **LE CHEMIN VERS LA FICHE VIT ICI, PLUS DANS LA FLÈCHE —
                  9 septembre 2026.** Le 31 août, la flèche de retour avait été
                  détournée vers le formulaire de fiche client parce que cette
                  phrase était un cul-de-sac : elle disait ce qui manquait sans
                  dire où le réparer. La flèche est redevenue un retour ; le
                  chemin, lui, se pose là où le manque se lit — et il s'annonce,
                  au lieu de se cacher derrière un chevron qui dit « reculer ».

                  Sur un devis figé, rien : le document ne se modifie plus, et
                  remplir la fiche ne le changerait pas. */}
              {!fige && (
                <Link
                  href={coordonneesDepuisLeDevis(props.chantierId)}
                  className="mt-2 inline-block text-[13px] underline"
                  style={{ color: colors.rust }}
                >
                  Renseigner la fiche client
                </Link>
              )}
            </>
          )}
          {/* **L'adresse des travaux ne s'affiche que si elle diffère.**
              Sinon elle réapparaissait plus bas, sans étiquette, comme une
              seconde adresse surgie de nulle part — c'est ce que le patron a
              vu : « l'adresse n'est pas au bon endroit ». Quand elle diffère,
              elle porte son titre, parce qu'une adresse nue sur un devis ne
              dit pas de quoi elle est l'adresse. */}
          {(chantierSepare !== null || !props.clientId) && (
            <div style={{ marginTop: props.clientId ? 14 : 0 }}>
              <Intertitre>Chantier</Intertitre>
              <ChampNu long valeur={adresseChantier} fige={fige} placeholder="Adresse des travaux" aria="Adresse du chantier"
                onChange={setAdresseChantier}
                onFini={(duChamp) => majAdresseChantierAction(props.chantierId, duChamp)} />
            </div>
          )}
        </div>
      </section>

      {/* --- Le tableau ------------------------------------------------------ */}
      <section className="mt-9">
        {/* Les en-têtes de colonnes n'apparaissent qu'à partir du format
            tablette : sur six pouces, chaque cellule porte son propre libellé,
            comme le fait le modèle d'origine. */}
        <div
          className={`hidden pb-2 sm:grid sm:gap-3 ${props.avecReference ? "sm:grid-cols-[1fr_104px_70px_84px_130px_130px_28px]" : "sm:grid-cols-[1fr_70px_84px_130px_130px_28px]"}`}
          style={{ borderBottom: `1px solid ${colors.ink}` }}
        >
          <Colonne>Description</Colonne>
          {props.avecReference && <Colonne droite>Réf.</Colonne>}
          <Colonne droite>Qté</Colonne>
          {/* Après Qté — sa demande du 12 septembre 2026 : ml, kg, m³… */}
          <Colonne droite>Unité</Colonne>
          <Colonne droite>Prix unitaire HT</Colonne>
          <Colonne droite>Montant HT</Colonne>
          <span />
        </div>

        {lignesVisibles.length === 0 && (
          <p className="py-4 text-[13px]" style={{ color: colors.muted }}>
            Aucune ligne pour l&apos;instant.
          </p>
        )}

        <div ref={tableauDesLignes}>
        {categoriesAffichees.map((categorie) => (
        <div key={categorie.taux} data-glisser-tva={categorie.taux} {...arrivee(`tva:${categorie.taux}`)}>

        {/* **Le titre de la catégorie, dès que les taux se nomment** (deux
            catégories, ou une seule qui n'est pas au taux du devis).
            Sa demande du 1er septembre 2026 : le taux se pose par catégorie, pas
            par ligne. Le champ est nu comme le reste de la feuille : c'est un
            document, pas un formulaire. */}
        {tauxNommes && (
          <div
            data-glisser-tete
            className="mt-5 flex items-center justify-between gap-3 rounded-md px-3 py-1.5"
            style={{ backgroundColor: colors.rustTint }}
          >
            <span
              className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.12em]"
              style={{ color: colors.rust }}
            >
              TVA
              <ChampChiffre
                valeur={categorie.taux}
                readOnly={fige}
                aria-label={`Taux de TVA de la catégorie ${tauxLisible(categorie.taux)} %`}
                onFini={(saisi) => void changerTaux(categorie.taux, saisi)}
                className="border-0 bg-transparent p-0 text-right outline-none focus:bg-[var(--voile-champ-teinte)]"
                style={{ color: colors.ink, fontSize: "16px" }}
              />
              %
            </span>
            {/* **La croix, comme celle de la remise** (la planche du devis du
                1er novembre 2026 ; avant, un « − » doré de 26 px). Elle ne
                s'affiche pas sur la catégorie d'accueil — c'est là que les
                lignes retombent, elle n'a nulle part où aller. */}
            {!fige && categorie.taux !== tauxDuDevis && (
              <CroixRetirer
                libelle={`Retirer la TVA à ${tauxLisible(categorie.taux)} %`}
                onClick={() => void retirerLaTva(categorie.taux)}
                taille={18}
                className="-mr-2"
              />
            )}
          </div>
        )}

        {categorie.lignes.map((l) => {
          // Par son identifiant : sans TVA (franchise, sous-traitance), les
          // catégories portent des copies sans taux (`lignesDeLaPiece`), et
          // chaque ligne s'appelait « Description 0 » (trouvé le 28 décembre 2026).
          const i = lignes.findIndex((x) => x.id === l.id);
          const nomDeLaLigne = l.libelle ? `« ${l.libelle.split("\n")[0]} »` : `la ligne ${i + 1}`;
          const enMain = glisse?.id === l.id;
          const tenue = enMain || ligneSaisie === l.id;
          const enChoix = choixDuForfait !== null && seLie(l);
          const choisie = enChoix && choixDuForfait.includes(l.id);
          // Saisie pour glisser, ou cochée pour un forfait : le même retour sous le doigt.
          const dessin = dessinDuGlisse(
            { enMain, tenue, enLAir: glisse?.enLAir ?? false, marquee: ligneSaisie === l.id || choisie },
            20
          );
          return (
          // **Plus de glissement sur le devis** : sa demande du 16 octobre 2026,
          // « il faut totalement retirer le slide pour supprimer une ligne pour
          // le devis ». La ligne ne passe donc plus par `LigneRetirable`, dont
          // la colonne qui défile s'entrouvrait sous ses chiffres et coupait la
          // croix au bord du texte. Reste la chute (`.atlas-ligne`), que la
          // croix déclenche comme le reste de l'application.
          //
          // **`-mr-5 pr-5` rend à la ligne la marge de la feuille** (`px-5`,
          // la plus étroite) : l'enveloppe masque ce qui dépasse pour se
          // refermer, et la croix déborde de 20 px vers le bord.
          // **La place et la carte** (`useGlisserLesLignes`) : la place reste dans
          // le tableau, teintée, pour qu'on voie où la ligne va se poser ; la
          // carte se soulève au-dessus et suit le doigt.
          <div key={l.id} data-glisser-ligne={l.id} style={dessin.place}>
          {/* `-mr-5 pr-5` : la marge de la feuille, que la carte en l'air garde (`dessinDuGlisse`). */}
          <div
            className="atlas-ligne -mr-5 pr-5"
            data-glisser-carte
            data-retiree={retraits.estRetire(l.id) ? "oui" : "non"}
            style={dessin.carte}
          >
          {/* Le saut de page DANS la chute : l'enveloppe se referme par son
              unique rangée de grille (`globals.css`), un second enfant y
              ouvrirait une rangée qui ne se refermerait pas. */}
          <div className="atlas-chute">
          {sautDevant(`ligne:${l.id}`)}
          <div
            className={`relative grid w-full gap-2 py-3 sm:items-start sm:gap-3 ${props.avecReference ? "sm:grid-cols-[1fr_104px_70px_84px_130px_130px]" : "sm:grid-cols-[1fr_70px_84px_130px_130px]"}`}
            style={{ borderBottom: `1px solid ${colors.lineSoft}`, ...dessin.ligne }}
            {...arrivee(`ligne:${l.id}`)}
          >
            {/* **Pendant le choix d'un forfait, toute la ligne se touche** (sa
                planche du 9 décembre 2026) : un voile transparent la couvre, et
                le doigt coche au lieu d'ouvrir un champ. Le rond prend la place
                de la croix, qui ne doit pas retirer une ligne qu'il voulait
                cocher. */}
            {enChoix && (
              <button
                type="button"
                role="checkbox"
                aria-checked={choisie}
                aria-label={`Lier ${nomDeLaLigne}`}
                data-atlas="choisir-pour-le-forfait"
                onClick={() => toucherPourLeForfait(l.id)}
                className="absolute inset-0 z-10"
              />
            )}
            {/* La ligne principale réunit plusieurs travaux, un par ligne
                (« abattage / broyage / évacuation »). Compter les retours à la
                ligne ne suffisait pas : un seul travail au libellé long en
                occupe deux à l'écran. La case grandit avec son texte, et
                elle se met en forme comme dans Word (`DescriptionMiseEnForme`). */}
            <div className="relative pr-[42px]">
              <DescriptionMiseEnForme
                libelle={l.libelle}
                miseEnForme={l.miseEnForme}
                fige={fige}
                aria={`Description ${i + 1}`}
                placeholder="Ex : Élagage d'un tilleul, taille architecturée"
                onChange={(libelle, miseEnForme) =>
                  setLignes((cur) => cur.map((x) => (x.id === l.id ? { ...x, libelle, miseEnForme } : x)))
                }
                onFini={(libelle, miseEnForme) => {
                  void persisterLigne(l, { libelle, miseEnForme });
                }}
                className="block w-full border-0 bg-transparent p-0 outline-none focus:bg-[var(--voile-champ)]"
                style={{ color: colors.ink, fontSize: "16px", lineHeight: 1.45 }}
              />
              {/* « Délier » sous la description du forfait : les lignes reviennent
                  telles qu'elles étaient (sa planche du 9 décembre 2026). */}
              {!fige && l.forfait && choixDuForfait === null && (
                <button
                  type="button"
                  data-atlas="delier-le-forfait"
                  onClick={() => void delierLeForfait(l.id)}
                  className="mt-1.5 min-h-[32px] text-[13px] font-semibold underline"
                  style={{ color: colors.rust }}
                >
                  Délier
                </button>
              )}
              {refusDuDelier?.id === l.id && (
                <p role="alert" className="mt-1 text-[13px] leading-[1.45]" style={{ color: colors.alert }}>
                  {refusDuDelier.raison}
                </p>
              )}
              <ReponsesSousLeTravail reponses={l.reponses ?? []} />
              {/* Ses prix d'achat sous la ligne, pour lui seul (planche du
                  20 novembre 2026) : sous la description, là où il tape le
                  nom de la pièce. */}
              {props.prixDAchat && !l.mainDoeuvre && (
                <PrixDAchatDeLaLigne
                  libelle={l.libelle}
                  sansPrix={!(nombreSaisi(l.prixUnitaire) > 0)}
                  achatRetenu={l.achatRetenu ?? null}
                  candidats={props.prixDAchat.candidats}
                  ouvert={achatOuvert === l.id}
                  fige={fige}
                  refus={refusAchat?.id === l.id ? refusAchat.raison : null}
                  onOuvrir={() => setAchatOuvert(l.id)}
                  onChoisir={(c) => void choisirUnPrixDAchat(l, c)}
                />
              )}
              {/* La croix au-dessus de la colonne des chiffres, montée au
                  haut de la ligne : sa place est dite dans `CroixDeLaLigne`. */}
              {/* Le rond, à la place exacte de la croix : sur grand écran, posé
                  au bout de la ligne, il couvrait le montant. */}
              {enChoix && (
                <RondDuForfait
                  choisie={choisie}
                  className="pointer-events-none absolute -right-5 top-[-3px] z-20 flex w-11 justify-center sm:-right-3"
                />
              )}
              {!fige && choixDuForfait === null && (
                <CroixDeLaLigne nom={nomDeLaLigne} onRetirer={() => retraits.retirer(l.id, nomDeLaLigne)} />
              )}
            </div>

            {l.mainDoeuvre && Number(l.quantite) === 1 && (l.unite ?? "forfait") === "forfait" ? (
              <>
                {/* **Une main d'œuvre se dit en un montant** — sa demande du
                    13 octobre 2026 : « main d'œuvre 500 € ». En base, c'est une
                    fois au forfait, et ce montant est son prix unitaire : la
                    multiplication reste celle de toutes les lignes. Les trois
                    cases vides gardent l'alignement du tableau sur grand écran.

                    **Seulement au forfait, une fois** : la feuille du 1er
                    novembre 2026 pose des jours d'homme (4 jour/homme à 280 €)
                    ou les heures d'un partenaire. Une case unique y prendrait
                    le prix du jour pour le montant, et cacherait le calcul. */}
                {props.avecReference && <div className="hidden sm:block" />}
                <div className="hidden sm:block" />
                <div className="hidden sm:block" />
                <div className="hidden sm:block" />
                <Cellule libelle="Montant HT">
                  <ChiffreSaisi
                    valeur={l.prixUnitaire}
                    fige={fige}
                    marqueLigne={l.id}
                    aria={`Montant de la main d’œuvre ${i + 1}`}
                    prix
                    placeholder="0,00"
                    onChange={(v) => majLigneLocale(l.id, "prixUnitaire", v)}
                    onFini={(fraiche) => {
                      void persisterLigne(l, { prixUnitaire: fraiche });
                    }}
                  />
                </Cellule>
              </>
            ) : (
            <>
            {props.avecReference && (
              <Cellule libelle="Réf.">
                <ChampNu
                  dansLaLigne={{ repere: "reference-ligne", auPlus: REFERENCE_AU_PLUS }}
                  valeur={l.reference ?? ""}
                  fige={fige}
                  placeholder={fige ? "" : "Aucune"}
                  aria={`Référence ${i + 1}`}
                  onChange={(v) => setLignes((cur) => cur.map((x) => (x.id === l.id ? { ...x, reference: v } : x)))}
                  onFini={(fraiche) => {
                    void persisterLigne(l, { reference: fraiche });
                  }}
                />
              </Cellule>
            )}
            <Cellule libelle="Qté">
              <ChiffreSaisi
                valeur={l.quantite}
                fige={fige}
                aria={`Quantité ${i + 1}`}
                placeholder="1"
                onChange={(v) => majLigneLocale(l.id, "quantite", v)}
                onFini={(fraiche) => {
                  void persisterLigne(l, { quantite: fraiche });
                }}
              />
            </Cellule>

            <Cellule libelle="Unité">
              <ChampUnite
                valeur={l.unite ?? ""}
                fige={fige}
                aria={`Unité ${i + 1}`}
                onChange={(v) => majLigneLocale(l.id, "unite", v)}
                onFini={(fraiche) => {
                  void persisterLigne(l, { unite: fraiche });
                }}
              />
            </Cellule>

            <Cellule libelle="Prix unitaire HT">
              <ChiffreSaisi
                valeur={l.prixUnitaire}
                fige={fige}
                marqueLigne={l.id}
                aria={`Prix unitaire ${i + 1}`}
                prix
                placeholder="0,00"
                onChange={(v) => {
                  majLigneLocale(l.id, "prixUnitaire", v);
                  // Un prix tapé sort la ligne de la reprise, comme en base
                  // (`modifierLignePrix`) : ni la grille ni la hausse ne le
                  // réécriront, et l'ancien prix barré s'efface.
                  if (l.prixAncien != null && !memeValeur(v, l.prixUnitaire)) {
                    setLignes((cur) => cur.map((x) => (x.id === l.id ? { ...x, prixAncien: null, prixGrille: null } : x)));
                  }
                }}
                onFini={(fraiche) => {
                  void persisterLigne(l, { prixUnitaire: fraiche });
                }}
              />
            </Cellule>
            {/* L'ancien prix, barré, tant qu'une ligne reprise porte un autre
                prix : le tarif du jour ou la hausse ont changé ce qu'il avait
                écrit, et il le voit. */}
            {!fige && l.prixAncien != null && !memeValeur(l.prixAncien, l.prixUnitaire) && (
              <p className={`-mt-1 text-right text-[12.5px] tabular-nums ${touteLaLigne}`} data-atlas="ancien-prix">
                <span style={{ color: colors.muted }}>Ancien prix </span>
                <s style={{ color: colors.muted }}>{enEuros(Number(l.prixAncien))}</s>
              </p>
            )}

            <Cellule libelle="Montant HT">
              {/* **« À chiffrer » n'est pas « 0,00 € ».** Un zéro se lit
                  « gratuit », et le devis pouvait partir ainsi (26 août 2026).
                  Dès qu'il pose un montant, l'état tombe de lui-même. */}
              {ligneAttendSonPrix({ libelle: l.libelle, montant: montantDeLaLigne(l.quantite, l.prixUnitaire), aChiffrer: l.aChiffrer }) ? (
                <span className="text-[16px]" style={{ color: colors.or }}>
                  à chiffrer
                </span>
              ) : (
                <span className="text-[16px]">{enEuros(montantDeLaLigne(l.quantite, l.prixUnitaire))}</span>
              )}
            </Cellule>
            </>
            )}

            {refusDuChiffre?.id === l.id && (
              <p role="alert" className={`-mt-1 text-[13px] leading-[1.45] ${touteLaLigne}`} style={{ color: colors.alert }}>
                {refusDuChiffre.raison}
              </p>
            )}

            {/* La part répartie se DIT sous son travail (la planche du 1er
                novembre 2026) : sans ce mot, un prix monté de 150 € d'un coup
                ne s'expliquerait plus. La même règle que « dont » (bornée au
                montant de la ligne). Sur SA ligne, sous le montant : posée
                dans la cellule, elle écrasait le libellé « Montant HT ». */}
            {!l.mainDoeuvre && mainDoeuvreDeLaLigne({ montant: montantDeLaLigne(l.quantite, l.prixUnitaire), partMainDoeuvre: l.partMainDoeuvre }).greaterThan(0) && (
              <p className={`text-right text-[13px] ${touteLaLigne}`} style={{ color: colors.inkSoft, marginTop: -6, marginBottom: 6 }} data-atlas="part-main-doeuvre">
                dont {enEuros(mainDoeuvreDeLaLigne({ montant: montantDeLaLigne(l.quantite, l.prixUnitaire), partMainDoeuvre: l.partMainDoeuvre }).toNumber())} de main d’œuvre
              </p>
            )}

            {/* Ce que l'agent a retenu la dernière fois, sur un travail
                comparable. Discret et sous la ligne : c'est un rappel, pas une
                consigne — il regarde s'il veut, il ignore s'il sait mieux. */}
            {!fige && props.rappels?.[l.id] && (
              <div className={touteLaLigne} style={{ marginTop: -4, marginBottom: 6 }}>
                <span className="text-[12px] leading-snug" style={{ color: colors.muted }}>
                  {props.rappels[l.id]!.phrase}{" "}
                </span>
                <button
                  type="button"
                  onClick={() => reprendreRappel(l, props.rappels![l.id]!.prix)}
                  className="text-[12px] font-medium underline"
                  style={{ color: colors.rust }}
                >
                  Reprendre ce prix
                </button>
              </div>
            )}

          </div>
          </div>
          </div>
          </div>
          );
        })}

        {/* **« + Main d'œuvre » à côté de « + Ajouter une ligne », dans CHAQUE
            catégorie** — sa demande du 13 octobre 2026, la A de sa planche
            (`appli/devis-main-d-oeuvre-par-tva.html`) : la main d'œuvre naît
            au taux de la catégorie où il a appuyé, 10 % comme 20 %. */}
        {!fige && (
          <div data-glisser-pied className="mt-4 flex flex-wrap gap-2">
            <PastilleAjout plus libelle="Ajouter une ligne" onClick={() => void ajouter(tauxNommes ? categorie.taux : null)} />
            <PastilleAjout
              or
              icone="equipe"
              libelle="Main d’œuvre"
              repere="poser-main-doeuvre"
              onClick={() => {
                setTauxDeLaMainOeuvre(tauxNommes ? categorie.taux : null);
                setLigneARemplir(laLigneVide(categorie.lignes.filter((l) => !retraits.estRetire(l.id)))?.id ?? null);
                setFeuille("mo");
              }}
            />
            {/* « Forfait » à côté de « Main d'œuvre », la même pastille dorée
                (sa planche du 9 décembre 2026) : un appui, et il touche les
                lignes à lier. */}
            <PastilleAjout
              or
              icone="lien"
              libelle="Forfait"
              repere="choisir-un-forfait"
              onClick={() => {
                setRefusDuForfait(null);
                setChoixDuForfait((c) => (c === null ? [] : null));
              }}
            />
          </div>
        )}

        {/* **Le sous-total permet au client de refaire le calcul de SA TVA.**
            Sans lui, la ligne « TVA (10 %) » des totaux ne se vérifie qu'en
            additionnant soi-même les montants de la catégorie. */}
        {tauxNommes && (
          <div className="mt-2 flex justify-end gap-4 text-[13px]" style={{ color: colors.muted }}>
            <span>Sous-total HT</span>
            <span style={{ color: colors.ink }}>
              {enEuros(
                sommeDesMontants(
                  categorie.lignes
                    .filter((l) => !retraits.estRetire(l.id))
                    .map((l) => montantDeLaLigne(l.quantite, l.prixUnitaire))
                )
              )}
            </span>
          </div>
        )}
        </div>
        ))}
        </div>

        {/* **« Ajouter une TVA » — le geste qu'il a décrit.** Discret et sous
            le tableau, même vocabulaire que « + Ajouter une ligne ». */}
        {/* En sous-traitance ou en franchise, il n'y a aucune TVA à ajouter. */}
        {!fige && !sansTvaDuDevis && (
          <div className="mt-2.5">
            <PastilleAjout or plus libelle="Ajouter une TVA" onClick={() => setFeuille("tva")} />
          </div>
        )}

        {/* Le refus du serveur, sous les gestes : un appui sans effet et sans
            un mot se lit comme une panne (le même parti que l'acompte). */}
        {refusMainOeuvre && (
          <p role="alert" data-atlas="refus-main-doeuvre" className="mt-2 text-[13px] leading-[1.45]" style={{ color: colors.alert }}>
            {refusMainOeuvre}
          </p>
        )}

        <TiroirDesRetires
          dernier={retraits.dernier}
          nombre={retraits.nombre}
          onAnnuler={retraits.annuler}
          className="mt-4"
        />
      </section>

      {/* ── SOUS-TRAITANCE, SANS TVA — son choix B du 4 octobre 2026 ─────────
          Pour un client Entreprise, décoché d'office : une entreprise en
          direct paie la TVA (`docs/QUESTIONS.md` §31). Le même cadre doré que
          sur la facture. Les taux changent EN BASE, et l'écran se relit. */}
      {props.sousTraitancePossible && !fige && (
        <div
          className="mt-8 px-4 py-3.5"
          data-atlas="carte-sous-traitance-devis"
          style={{ backgroundColor: colors.card, boxShadow: `0 0 0 2px ${colors.or}`, borderRadius: 14 }}
        >
          <div className="flex items-center justify-between gap-3 text-[15px]" style={{ color: colors.ink }}>
            <span>
              Sous-traitance, sans TVA
              <small className="block text-[12.5px]" style={{ color: colors.muted }}>
                Seulement si vous êtes sous-traitant d’une autre entreprise.
              </small>
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={props.sousTraitance}
              aria-label="Sous-traitance, sans TVA"
              data-atlas="sous-traitance-devis"
              disabled={sousTraitanceEnCours}
              onClick={() => void basculerSousTraitance()}
              className="relative h-7 w-[46px] flex-none rounded-full"
              style={{ backgroundColor: props.sousTraitance ? colors.rust : colors.line }}
            >
              <span
                className="absolute top-[3px] h-[22px] w-[22px] rounded-full transition-[left]"
                style={{ left: props.sousTraitance ? 21 : 3, backgroundColor: colors.card }}
              />
            </button>
          </div>
          {refusSousTraitance && (
            <p role="alert" className="mt-2 text-[12px]" style={{ color: colors.alert }}>
              {refusSousTraitance}
            </p>
          )}
        </div>
      )}

      {/* --- Les totaux, alignés à droite comme sur le papier ---------------- */}
      {sautDevant("totaux")}
      <section className="mt-8 flex justify-end">
        <div className="w-full sm:w-[320px]">
          {/* **Le prix accordé au client — arrangement B, choisi le 16 août 2026.**
              *« Sous le total et prix accordé au client. »*

              Le prix plein d'abord, ce qui a été consenti dessous, puis le net :
              c'est ce qui permet au client de refaire le calcul.

              **Sans réduction, RIEN ne s'affiche ici** — et c'est une correction
              faite en regardant l'écran, pas en lisant le code. Une première
              version laissait une ligne « Prix accordé au client — % » sur tous
              les devis : le PDF, lui, n'imprimait rien. L'écran et le document
              se contredisaient, et cette feuille est censée être le papier.

              Pour en poser une à la main, la ligne discrète plus bas — même
              vocabulaire que « + Ajouter une ligne ». Il l'a demandée à la VOIX ;
              ceci n'est que le chemin de secours quand on n'a pas envie de
              parler.

              **Et pour la retirer, le « − » en face — sa proposition B du
              17 août** (`docs/maquettes/68`). Il n'y avait avant que deux
              chemins, et il ne les a trouvés ni l'un ni l'autre : vider une case
              de 36 px au doigt, ou le dire au micro. */}
          {remiseVisible ? (
            <>
              <div className="flex items-center justify-between py-1.5">
                <span className="text-[15px]">Total HT</span>
                <span className="text-[15px]">{enEuros(brutHt)}</span>
              </div>
              {ligneMainDoeuvre}
              {/* **La même pièce que la facture, et ce n'est pas un partage de
                  confort** : « reprends exactement celle du devis — couleur,
                  forme, mots » (11 septembre 2026). Recopiée, elle aurait
                  divergé au premier ajustement. */}
              <div {...arrivee("remise")}>
                <LigneRemise
                  pourcent={reduction}
                  montantRetire={totaux.reductionMontant}
                  fige={fige}
                  onChange={setReduction}
                  onFini={(duChamp) => void enregistrerRemise(duChamp)}
                  onRetirer={() =>
                    retraits.retirer(CLE_REDUCTION, `la ${LIBELLE_REDUCTION.toLowerCase()}`)
                  }
                />
              </div>
              <div className="flex items-center justify-between py-1.5">
                <span className="text-[15px]">
                  {totaux.reductionPourcent === null ? "Total HT" : "Total HT après remise"}
                </span>
                <span className="text-[15px]">{enEuros(totalHt)}</span>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between py-1.5">
                <span className="text-[15px]">Total HT</span>
                <span className="text-[15px]">{enEuros(totalHt)}</span>
              </div>
              {ligneMainDoeuvre}
            </>
          )}
          {/* **UNE LIGNE PAR CATÉGORIE — sa demande du 1er septembre 2026.**

              À un seul taux, c'est EXACTEMENT la ligne d'avant : le champ y
              reste modifiable, et son écran d'aujourd'hui ne bouge pas.

              Dès qu'il y a deux catégories, le taux ne se corrige plus ici mais
              dans le titre de sa catégorie — le laisser modifiable aux deux
              endroits aurait donné deux façons de changer la même chose, dont
              une qui écrase silencieusement l'autre. */}
          {props.sousTraitance ? (
            <div className="flex items-center justify-between py-1.5">
              <span className="text-[15px]">TVA, autoliquidation</span>
              <span className="text-[15px]">{enEuros(0)}</span>
            </div>
          ) : props.franchise !== null ? (
            <div data-atlas="tva-franchise" className="flex items-center justify-between gap-3 py-1.5">
              <span className="text-[15px]">{props.franchise}</span>
              <span className="shrink-0 text-[15px]">{enEuros(0)}</span>
            </div>
          ) : tauxNommes ? (
            totaux.parTaux.map((categorie) => (
              <div key={categorie.taux} className="flex items-center justify-between py-1.5">
                <span className="text-[15px]">TVA ({tauxLisible(categorie.taux)} %)</span>
                <span className="text-[15px]">{enEuros(Number(categorie.tva))}</span>
              </div>
            ))
          ) : (
            <div className="flex items-center justify-between py-1.5">
              <span className="flex items-center gap-1 text-[15px]">
                TVA (
                <ChampChiffre
                  valeur={tauxTva}
                  readOnly={fige}
                  aria-label="Taux de TVA"
                  onChange={setTauxTva}
                  onFini={(saisi) => majEnTeteDevisAction(props.devisId, { tauxTva: saisi })}
                  // Collé au « ( » : aligné à droite dans une boîte fixe, le taux
                  // laissait un blanc et se lisait « TVA (    20 %) ».
                  className="border-0 bg-transparent p-0 text-left outline-none focus:bg-[var(--voile-champ)]"
                  style={{ color: colors.ink, fontSize: "16px" }}
                />
                %)
              </span>
              <span className="text-[15px]">{enEuros(totalTva)}</span>
            </div>
          )}
          <div className="mt-1 flex items-center justify-between pt-2.5" style={{ borderTop: `2px solid ${colors.ink}` }}>
            <span className="text-[17px] font-semibold">{sansTvaDuDevis ? "Total à payer" : "Total TTC"}</span>
            <span className="text-[20px] font-semibold" style={{ fontFamily: font.display }}>
              {enEuros(totalHt + totalTva)}
            </span>
          </div>

          {/* **L'ÉCHÉANCIER, SOUS LE TOTAL DONT IL DÉCOULE — la B, choisie le
              12 septembre 2026.** Une ligne dorée par acompte, comme le prix
              accordé ; puis « Reste à régler après acompte » et le montant —
              *« chez le client il faut marquer reste à régler après acompte et
              le montant »*. Le taux est CUMULÉ ; le montant est ce qui tombe ce
              jour-là. Rien ici tant qu'il n'y a pas d'acompte : le retirer du
              « − » ne retire pas la phrase des notes (`acomptePourcent`). */}
          {echeancier.lignes.length > 0 && (
            <div className="mt-1.5" data-atlas="echeancier-devis">
              {echeancier.lignes.map((ligne) => (
                <div key={ligne.rang} {...arrivee(`acompte:${ligne.rang}`)}>
                  <LigneAcompte
                    ligne={ligne}
                    tauxSaisi={acomptes.find((a) => a.rang === ligne.rang)?.tauxCumule ?? ligne.tauxCumule}
                    fige={fige}
                    onChange={(v) =>
                      setAcomptes((cur) => cur.map((a) => (a.rang === ligne.rang ? { ...a, tauxCumule: v } : a)))
                    }
                    onFini={(duChamp) => void changerAcompte(ligne.rang, duChamp)}
                    onRetirer={() => void retirerUnAcompte(ligne.rang)}
                  />
                </div>
              ))}
              <div className="flex items-center justify-between py-1.5">
                <span className="text-[15px]">{echeancier.libelleReste}</span>
                <span className="text-[15px] font-semibold tabular-nums" data-atlas="reste-a-regler">
                  {enEuros(echeancier.reste)}
                </span>
              </div>
            </div>
          )}

          {/* « + Ajouter un acompte » — même vocabulaire que « + Ajouter une
              TVA », et il se tait dès qu'il n'y a plus rien à poser : trois
              acomptes, ou un devis déjà réglé à 100 %. */}
          {/* L'acompte et la remise côte à côte, sous le total : les deux
              gestes qui touchent à ce que le client paie. */}
          {!fige && (acompteAProposer || !remiseOuverte) && (
            <div className="mt-3 flex flex-wrap gap-2.5">
              {acompteAProposer && (
                <PastilleAjout or icone="euro" libelle="Ajouter un acompte" repere="ajouter-acompte" onClick={() => setFeuille("acompte")} />
              )}
              {/* Seulement quand il n'y en a pas : un devis qui porte déjà sa
                  remise n'a pas besoin qu'on lui propose d'en poser une. */}
              {!remiseOuverte && (
                <PastilleAjout or icone="etiquette" libelle="Remise" repere="poser-prix-accorde" onClick={() => setFeuille("remise")} />
              )}
            </div>
          )}
          {sansAcompte && (
            <p className="mt-3.5 text-[14px]" data-atlas="sans-acompte" style={{ color: colors.inkSoft }}>
              Pas d&apos;acompte : il est inscrit à l&apos;avance immédiate.
            </p>
          )}
          {/* **Le refus du serveur, sous le geste** — 17 septembre 2026. Un
              appui sans effet et sans un mot se lit comme une panne, et il
              rappuie. */}
          {refusAcompte && (
            <p
              role="alert"
              data-atlas="refus-acompte"
              className="mt-1 text-[13px] leading-[1.45]"
              style={{ color: colors.alert }}
            >
              {refusAcompte}
            </p>
          )}

        </div>
      </section>

      {/* ── LES TROIS FEUILLES : le chiffre qu'il tape — 1er novembre 2026 ───
          Chacune juge avec la fonction pure que le serveur oppose ensuite, et
          montre ce que l'ajout produira avec les totaux de cet écran. */}
      <FeuilleMainDoeuvre
        ouverte={feuille === "mo"}
        donnees={props.mainOeuvre}
        saLigne={saLigneDeMainOeuvre}
        repartition={{
          travaux: travauxDeSaTva.map((l) => ({
            id: l.id,
            libelle: l.libelle.trim() || "Sans description",
            montant: montantDeLaLigne(l.quantite, l.prixUnitaire),
          })),
          onRepartir: (choix, parts) => void repartirMainDoeuvre(choix, parts),
        }}
        onValider={(choix) => void ajouterMainDoeuvre(choix)}
        onFermer={() => setFeuille(null)}
      />
      <FeuilleDeLaTva
        ouverte={feuille === "tva"}
        dejaOuverts={categories.map((c) => c.taux)}
        piece="ce devis"
        onAjouter={(taux) => {
          setFeuille(null);
          void ajouterUneTva(taux);
        }}
        onFermer={() => setFeuille(null)}
      />
      {acompteAProposer && (
        <FeuilleDuTaux
          ouverte={feuille === "acompte"}
          titre="Un acompte"
          nomDeLaCase="Acompte, en pourcentage du total TTC"
          valeurInitiale={acompteAProposer.tauxCumule}
          // Le premier : son réglage, puis 40 et 50 (la planche). Les suivants
          // sont des CUMULS (50 puis 75 d'office) : un raccourci de premier
          // acompte n'y voudrait rien dire.
          raccourcis={
            acompteAProposer.rang === 1
              ? [...new Set([tauxCumuleValide(props.acompteReglage) ?? "30", "40", "50"])]
              : []
          }
          // **Le moment se LIT, il ne se choisit pas** : il suit le rang en base
          // (`momentAcompte`), et c'est sa correction du 12 septembre, le
          // troisième n'est pas la fin du chantier. Le laisser choisir ici
          // aurait permis un premier acompte « à mi-parcours ». **Au-delà du
          // troisième, il l'écrit** (« La B », 20 décembre 2026) : les trois
          // moments ne nomment pas un quatrième.
          precision={acompteDemandeSonMot(acompteAProposer.rang) ? undefined : `Versé ${momentAcompte(acompteAProposer.rang)}`}
          mot={
            acompteDemandeSonMot(acompteAProposer.rang)
              ? { etiquette: "Versé", exemple: "à la pose des fenêtres", lire: momentEcritLu, refus: REFUS_DU_MOMENT, longueur: MOMENT_ECRIT_MAX }
              : undefined
          }
          lire={(saisie) => {
            const taux = tauxCumuleValide(saisie);
            if (taux === null || Number(taux) === 0) return { refus: "Écrivez un pourcentage, par exemple 30." };
            const avant = acomptes.length ? Number(acomptes[acomptes.length - 1].tauxCumule) : 0;
            if (Number(taux) <= avant) {
              return { refus: `Au-dessus de ${tauxLisible(String(avant))} %, ce que les acomptes d'avant règlent déjà.` };
            }
            return { valeur: taux };
          }}
          apercu={(taux) => {
            const ttc = (totalHt + totalTva).toFixed(2);
            const suite = echeancierDevis([...acomptes, { rang: acompteAProposer.rang, tauxCumule: taux }], ttc);
            const pose = suite.lignes[suite.lignes.length - 1];
            if (!pose) return null;
            return {
              calcul:
                acompteAProposer.rang === 1
                  ? `${tauxLisible(taux)} % de ${enEuros(ttc)} TTC`
                  : `${tauxLisible(taux)} % au total, de ${enEuros(ttc)} TTC`,
              montant: enEuros(pose.montant),
              dessous: `Reste à régler : ${enEuros(suite.reste)}`,
            };
          }}
          bouton={() => "Ajouter l’acompte"}
          repere="feuille-acompte"
          onValider={(taux, mot) => {
            setFeuille(null);
            void ajouterUnAcompte(taux, mot ?? undefined);
          }}
          onFermer={() => setFeuille(null)}
        />
      )}
      <FeuilleDeLaRemise
        ouverte={feuille === "remise"}
        // Les totaux de l'écran, la remise en plus : la même règle que le
        // devis posé (`totauxAvecReduction`), donc le même chiffre ensuite.
        lignes={lignesVisibles.map((l) => ({ montant: montantDeLaLigne(l.quantite, l.prixUnitaire), tauxTva: l.tauxTva }))}
        tauxDuDocument={String(nombreSaisi(tauxTva))}
        onAppliquer={(taux) => {
          setFeuille(null);
          setRemiseOuverte(true);
          setReduction(tauxLisible(taux));
          annoncer("remise");
          // Le même écrivain que la saisie et que le retrait : une remise n'a
          // qu'une façon d'arriver en base.
          void enregistrerRemise(taux);
        }}
        onFermer={() => setFeuille(null)}
      />

      <OuLeClientLiraLaNote ouverte={aideNoteOuverte} onFermer={fermerAideNote} />

      {/* --- Notes, modalités --------------------------------------------- */}
      {sautDevant("notes")}
      <section className="mt-9">
        <Intertitre>Notes / conditions</Intertitre>
        <ZoneQuiGrandit
          valeur={conditions}
          fige={fige}
          aria="Notes et conditions"
          // L'acompte ne se tape plus ici : il vit dans les totaux, et sa phrase
          // s'écrit toute seule dessous. L'inviter à l'écrire à la main l'aurait
          // fait apparaître deux fois sur le devis du client.
          placeholder="Accès par le portail de gauche, cour à dégager la veille. Devis gratuit et sans engagement."
          onChange={setConditions}
          onTouche={fige ? undefined : montrerOuLeClientLiraLaNote}
          onFini={(duChamp) => majEnTeteDevisAction(props.devisId, { conditionsPaiement: duChamp })}
          className="block w-full resize-none overflow-hidden border-0 bg-transparent p-0 outline-none focus:bg-[var(--voile-champ)]"
          style={{ color: colors.ink, fontSize: "16px", lineHeight: 1.5 }}
        />
        {/* Les conditions réglées, telles que le PDF les écrira sous son texte —
            en retrait, parce qu'elles ne se corrigent pas ici mais dans les
            Réglages, et dans les totaux pour l'acompte. */}
        {conditionsImprimees.length > 0 && (
          <p className="mt-2 text-[15px] leading-normal" style={{ color: colors.inkSoft }} data-atlas="conditions-imprimees">
            {conditionsImprimees.join(" ")}
          </p>
        )}
      </section>

      {sautDevant("modalites")}
      <section className="mt-7">
        <Intertitre>Modalités de paiement</Intertitre>
        <p className="text-[15px]">Paiement par virement bancaire</p>
        <ChampNu
          valeur={emetteur.iban}
          fige={emetteurFige}
          placeholder="IBAN : FR76 …"
          aria="IBAN"
          onChange={(v) => setEmetteur({ ...emetteur, iban: v })}
          onFini={async (duChamp) => {
            // Le refus vient du SERVEUR, qui compare à ce qui est en base : cet
            // écran ne décide pas quand l'identité se redemande.
            const r = await majEmetteurAction({ iban: duChamp });
            if (!r.ok && r.preuveExigee) setIbanAProuver({ motif: r.raison, iban: duChamp });
          }}
        />
        {/* La même fenêtre que Réglages, Identité : prouver, puis réécrire. */}
        <DemanderPreuve
          ouvert={ibanAProuver !== null}
          motif={ibanAProuver?.motif ?? ""}
          onAbandon={() => {
            setIbanAProuver(null);
            // Le dernier IBAN accepté est celui que le serveur rend.
            setEmetteur({ ...emetteur, iban: props.emetteur.iban });
          }}
          onProuve={() => {
            const iban = ibanAProuver?.iban;
            setIbanAProuver(null);
            if (iban !== undefined) void majEmetteurAction({ iban });
          }}
        />
      </section>

      {/* --- Le pied du document ------------------------------------------- */}
      <PiedDuDevis emetteurNom={emetteur.nom} validite={props.validite} signature={props.signature} />

      {/* L'aperçu reste DANS le document : ce n'est pas une action, c'est une
          vérification. On le lit une fois, à la fin, comme le reste du papier.

          **Et il s'ouvre DANS l'application** — sa capture du 11 septembre 2026,
          sur la facture : *« j'ai pas de touche retour »*. Un onglet neuf n'a
          ni en-tête ni flèche (`src/lib/visionneuse-pdf.ts`). */}
      <div className="mt-10 flex flex-col items-center" style={{ borderTop: `1px solid ${colors.lineSoft}` }}>
        <Link
          href={adresseDeLaVisionneuse(
            `/api/devis/${props.devisId}/pdf`,
            { surtitre: "Devis", titre: props.numeroCommercial },
            // Un brouillon se met en page dans son aperçu ; un devis parti, non.
            { couper: !fige }
          )}
          data-atlas="apercu-pdf"
          className="pt-6 text-[14px] font-medium"
          style={{ color: colors.rust }}
        >
          Aperçu du PDF
        </Link>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════
          **LE PREMIER ARRÊT RESTE SOUS LE POUCE — sa lettre du 4 septembre 2026.**

          *« La B »*, choisie sur `appli/devis-le-premier-arret.html`.

          **Le défaut mesuré :** « Choisir la date » était le tout DERNIER
          élément de la page — après les conditions, après l'IBAN, après le
          cadre de signature. À 390 × 664, **2,59 hauteurs d'écran** de
          défilement avant de l'atteindre, sur l'écran qu'il traverse à chaque
          devis.

          **Pourquoi B et pas A.** La planche proposait aussi de replier le
          document derrière « Voir le document » : un seul écran, et le bouton
          d'emblée. Il a écarté ce chemin, et il a eu raison — c'est ICI qu'il
          relit ce qu'il engage. Un premier arrêt qui cache ce qu'on signe
          n'arrête plus rien. **B ne retire pas un mot du document** : il rend
          seulement le geste atteignable à toute hauteur.

          **Ce que « Voir le document » aurait coûté, et pourquoi on ne le
          rouvre pas :** cette proposition traînait dans `TODO.md` comme si
          elle était tranchée. Elle ne l'était pas — `docs/QUESTIONS.md` §23 se
          termine sur la question, restée sans réponse jusqu'à ce soir. La
          réponse est venue, et elle est non.

          **`sticky` et non `fixed` :** la barre appartient à la feuille. Fixée
          à la fenêtre, elle flotterait aussi par-dessus la feuille des dates et
          celle de l'appui long ; collée, elle s'arrête d'elle-même au bas du
          document et laisse le reste tranquille.

          **Le dégradé n'est pas un ornement** : sans lui, le texte du document
          passe derrière le bouton et se lit à moitié. Il fond vers `card` — le
          fond de la feuille, qui suit la charte —, jamais vers un crème écrit
          en clair qui serait faux sur Nuit et sur Sylve.

          **Les marges négatives** annulent le rembourrage de la feuille
          (`px-5 sm:px-12`), pour que le dégradé aille d'un bord à l'autre : un
          dégradé qui s'arrête avant le bord laisse deux rubans de texte visible
          de chaque côté du bouton.
          ═══════════════════════════════════════════════════════════════════ */}
      {!fige && (
        <div
          /* **La réserve s'efface là où la barre n'existe pas.**
             Mesuré le 5 septembre 2026, et c'est ce qui a rendu ce défaut si
             long à voir : sur son téléphone, l'écran du devis PORTE la barre
             d'onglets — sa capture le montre — tandis qu'ici, sur le même
             commit, il ne la porte pas. Réserver sa hauteur dans tous les cas
             corrigeait son écran et laissait, sur le mien, le bouton flotter
             quatre-vingts pixels au-dessus du vide.

             D'où la question posée au DOM plutôt qu'au code : la barre est-elle
             là ? Si oui, on lui laisse sa place ; sinon le bouton descend.

             **Le sens de la dégradation est choisi.** `:has()` manque aux
             navigateurs d'avant 2022 : la règle est alors ignorée, et l'on garde
             la réserve — c'est-à-dire le cas de SON téléphone, le seul où le
             bouton était intouchable. Un vieux navigateur voit donc un bouton
             un peu haut, jamais un bouton caché. */
          className="sticky bottom-0 z-10 -mx-5 mt-6 px-5 pt-8 pb-[calc(12px+var(--atlas-barre))] sm:-mx-12 sm:px-12 [body:not(:has(.atlas-nav-basse))_&]:pb-3"
          style={{
            background: `linear-gradient(to top, ${colors.card} 68%, ${voile(colors.card, 0)})`,
            // ═══════════════════════════════════════════════════════════════
            // **LA BARRE D'ONGLETS PASSAIT PAR-DESSUS LE BOUTON — sa capture du
            // 5 septembre 2026 : « le sous le pouce est caché par le menu du
            // bas ».** Le bouton était bien collé au bas de la FENÊTRE, et la
            // barre du bas de l'application s'y trouvait déjà : elle en cachait
            // la moitié, sur le geste le plus important de l'écran.
            //
            // **On réserve donc sa hauteur, et on la lit là où elle est écrite**
            // — `--atlas-barre` (`globals.css`), qui porte la barre ET la marge
            // de sécurité de l'iPhone. Un nombre écrit à la main ici vieillirait
            // au premier changement de la barre, et personne ne le verrait : la
            // faute du 31 août, où « Me déconnecter partout » finissait dessous
            // pour huit pixels.
            //
            // **Le rembourrage plutôt qu'un `bottom` décalé**, et ce n'est pas
            // équivalent : posé sur `bottom`, le bouton remonterait mais le
            // dégradé s'arrêterait avec lui, laissant une bande de texte du
            // document défiler entre le bouton et la barre. Ici l'aplat descend
            // jusqu'à la barre.
            //
            // **Il vit dans les classes, pas ici** : un style en ligne l'emporte
            // sur toute feuille, et la réserve n'aurait plus pu s'effacer là où
            // la barre n'existe pas (voir le `className`).
            // ═══════════════════════════════════════════════════════════════
          }}
        >
          {/* **Le refus prend la place du bouton, il ne le grise pas.** Un bouton
              éteint sans un mot est un défaut, pas une protection — et un bouton
              éteint AVEC un mot laisserait quand même le doigt appuyer dans le
              vide. Ce qui s'affiche à sa place dit ce qui manque, et emmène
              dessus. Le bouton revient de lui-même dès que le prix est posé.

              **Sans flèche**, il l'a dit en toutes lettres. */}
          {/* **Pendant le choix d'un forfait, sa barre prend la place de ce
              bouton**, dans ce même pied (sa planche du 9 décembre 2026) : il
              réserve déjà la barre d'onglets de son téléphone et s'aligne sur
              la feuille. Fixée à la fenêtre, elle passait sous les onglets,
              et sur ordinateur « Choisir la date » dépassait de chaque côté. */}
          {choixDuForfait !== null ? (
            <BarreDuForfait
              nombre={choixDuForfait.length}
              refus={refusDuForfait}
              onLier={() => void lierLeForfait()}
              onAnnuler={() => {
                setChoixDuForfait(null);
                setRefusDuForfait(null);
              }}
            />
          ) : refusDePrix ? (
            <div className="rounded-lg px-4 py-3" style={{ backgroundColor: colors.rustTint }}>
              <p className="text-[13px]" style={{ color: colors.rust }}>
                {refusDePrix}
              </p>
              <button
                type="button"
                onClick={() => sansPrix[0] && allerAuPrix(sansPrix[0].id)}
                className="mt-2 text-[13px] font-semibold underline"
                style={{ color: colors.rust }}
              >
                {sansPrix.length > 1 ? "Poser les prix" : "Poser le prix"}
              </button>
            </div>
          ) : (
            // Pleine largeur, comme sur la planche qu'il a choisie : une barre
            // qui reste sous le pouce et un bouton qui n'occupe que son milieu
            // se contredisent — la cible doit valoir la place qu'on lui garde.
            props.continuerVers ? (
              <PrimaryButton pleineLargeur onClick={() => props.continuerVers && router.push(props.continuerVers)}>
                Continuer
              </PrimaryButton>
            ) : (
              <PrimaryButton pleineLargeur onClick={() => setFeuilleOuverte(true)}>
                Choisir la date
              </PrimaryButton>
            )
          )}
        </div>
      )}
      </article>

      {/* **La feuille des dates, montée ici.** Elle vivait sur l'écran
          récapitulatif ; c'est le même composant, ouvert plus tôt. Après
          l'envoi, on mène à l'écran du devis parti — c'est lui qui porte le
          lien à transmettre au client, et il n'a pas bougé. */}
      {/* ─── La feuille de l'appui long ──────────────────────────────────
          Sa demande du 1ᵉʳ septembre 2026 : déplacer une ligne d'une TVA à
          l'autre par un appui long. La feuille est celle de la maison
          (`BottomSheet`) — en écrire une seconde aurait donné deux tiroirs à
          tenir d'accord sur les mêmes écrans (`CLAUDE.md` §3). */}
      <BottomSheet open={aDeplacer !== null} onBackdropClick={() => setADeplacer(null)}>
        <h2 className="text-[17px] font-semibold" style={{ color: colors.ink }}>
          Déplacer cette ligne
        </h2>
        {/* Le libellé rappelle CE QU'ON DÉPLACE : sur un devis de dix lignes,
            une feuille anonyme ne dit pas laquelle le doigt a saisie. */}
        <p className="mt-0.5 text-[14px]" style={{ color: colors.muted }}>
          {aDeplacer?.libelle?.split("\n")[0] || "Ligne sans description"}
        </p>

        <div className="mt-4">
          {categories
            .map((c) => c.taux)
            .filter((t) => t !== tauxDeLaLigne({ tauxTva: aDeplacer?.tauxTva ?? null }, tauxDuDevis))
            .map((taux) => (
              <button
                key={taux}
                type="button"
                onClick={() => void deplacerVers(taux)}
                className="block w-full py-4 text-left text-[17px]"
                style={{ borderTop: `1px solid ${colors.lineSoft}`, color: colors.ink }}
              >
                Vers la <span className="font-semibold">TVA {tauxLisible(taux)} %</span>
              </button>
            ))}

          {/* **Une catégorie de plus, depuis la feuille.** Sans elle, déplacer
              une ligne vers un taux qui n'existe pas encore obligerait à fermer,
              ajouter la TVA, puis recommencer le geste. */}
          <button
            type="button"
            onClick={() => void deplacerVers(tauxNeuf)}
            className="block w-full py-4 text-left text-[17px]"
            style={{ borderTop: `1px solid ${colors.lineSoft}`, color: colors.ink }}
          >
            Vers une <span className="font-semibold">TVA {tauxLisible(tauxNeuf)} %</span>
            <span className="mt-0.5 block text-[13px]" style={{ color: colors.muted }}>
              une catégorie de plus s&apos;ouvre
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setADeplacer(null)}
          // `rounded-full` : sa règle du 12 août 2026, la même forme partout.
          // Un rayon de 10 px avait été repris de la planche — mais une planche
          // n'est pas tenue par `test-boutons-arrondis.ts`, et l'écran l'est.
          className="mt-4 w-full rounded-full py-3.5 text-[15px] font-semibold"
          style={{ backgroundColor: colors.rustTint, color: colors.rust }}
        >
          Annuler
        </button>
      </BottomSheet>

      <EnvoiAuClient
        chantierId={props.chantierId}
        devisId={props.devisId}
        clientNom={client.nom}
        ouvert={feuilleOuverte}
        onFermer={() => setFeuilleOuverte(false)}
        onEnvoye={(envoi) => {
          setFeuilleOuverte(false);
          // **Sa messagerie s'ouvre ICI, dans la foulée du doigt.** Sa demande
          // du 18 août 2026 : *« quand je clique sur le bouton envoyer le devis,
          // tout de suite ça m'ouvre l'application, soit SMS soit email »*. Le
          // départ ayant changé d'écran le 20 août, l'ouverture l'a suivi — sans
          // être recopiée (`src/lib/ouvrir-messagerie.ts`).
          //
          // AVANT la navigation : un navigateur peut refuser une ouverture de
          // `sms:` qui ne suit pas le geste d'assez près, et sur iOS il la
          // refuse sans un mot.
          // **LE CANAL VIENT DU SERVEUR, jamais de la page.** Défaut signalé le
          // 20 août 2026 : *« sur la fiche client j'ai choisi d'envoyer le devis
          // par email […] c'est l'application SMS qui s'est ouverte »*.
          //
          // Deux sources décidaient du même canal, et elles divergeaient : la
          // feuille d'envoi refuse de partir tant que la fiche du client n'en
          // porte aucun (`preparerEnvoi`, blocage « canal_absent »), tandis que
          // cet écran retombait sur un `?? "sms"` chargé AVEC LA PAGE. Un canal
          // changé sur la fiche du client entre-temps — ou lu par défaut faute
          // de mieux — ouvrait donc la mauvaise application.
          //
          // L'envoi rend maintenant le canal ET le destinataire qu'il vient de
          // relire en base. Une seule source, la bonne, et rien à rafraîchir.
          const ouverture = ouvrirLaMessagerie({
            chemin: envoi.lien,
            origine: props.origine,
            canalClient: envoi.canal,
            clientTelephone: parTelephone(envoi.canal) ? envoi.destinataire ?? "" : client.telephone,
            clientEmail: envoi.canal === "email" ? envoi.destinataire ?? "" : client.email,
            clientNom: client.nom,
            clientCivilite: client.civilite,
            entrepriseNom: emetteur.nom,
            modele: envoi.modeleMessage,
            envoi: envoi.envoiDuDevis,
          });

          // **UNE ADRESSE LOCALE NE RAMÈNE PAS À L'ACCUEIL — posé le 24 août
          // 2026.** L'accueil ne dirait rien, et le devis serait parti avec un
          // lien mort (`ARCHITECTURE.md` §169). On l'envoie donc là où la
          // phrase l'attend : l'écran du devis parti, qui porte le message tout
          // prêt et, ici, la raison de son absence. Le devis, lui, est bien
          // envoyé — rien à défaire.
          if (!ouverture.ok && ouverture.motif === "adresse-locale") {
            router.push(`/chantiers/${props.chantierId}/export`);
            return;
          }
          // **DROIT À L'ACCUEIL — sa demande du 21 août 2026**, capture à
          // l'appui : *« juste derrière, il y a cette page-là qui s'affiche et je
          // n'ai pas besoin qu'elle s'affiche […] il faut qu'une fois que le devis
          // est envoyé, on retourne directement sur la première page, l'accueil. »*
          //
          // Elle ne lui apprenait rien qu'il ne sache : il venait d'appuyer, et sa
          // messagerie s'était ouverte par-dessus. Au retour de Messages, il
          // tombait sur un récapitulatif à refermer avant de reprendre son
          // travail — un écran de plus entre lui et le chantier suivant.
          //
          // L'accueil, lui, porte l'état du chantier : c'est là que « devis parti,
          // en attente de réponse » se lit, au milieu des autres.
          router.push("/");
        }}
      />
    </>
  );
}
