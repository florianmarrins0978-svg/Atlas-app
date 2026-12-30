"use client";

import { useCallback, useEffect, useEffectEvent, useImperativeHandle, useRef, useState, type Ref } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { colors, font, libelleCaps, partDuSiret, smallCaps, surPlein } from "@/lib/design-tokens";
import ChoixCanal from "@/components/atlas/ChoixCanal";
import { CANAUX, NOM_DU_CANAL, parTelephone, type CanalClient } from "@/lib/canal-client";
import { canalDevine } from "@/lib/message-client";
import PrimaryButton from "@/components/atlas/PrimaryButton";
import ChampAdresse from "@/components/atlas/ChampAdresse";
import { BoutonDicter, PhraseDictee, useDicterCoordonnees } from "./DicterCoordonnees";
import { champsARemplir, type CoordonneesDictees } from "@/lib/coordonnees-dictees";
import {
  reprendreLesPhotosAction,
  chantierDuClientAFacturerAction,
  garderSurSaFicheAction,
  creerFactureSansDevisAction,
  creerChantierAction,
  reconnaitreLeClientAction,
} from "./actions";
import type { ClientReconnu } from "@/server/repositories/clients";
import { reprendreChantierAction } from "../[id]/coordonnees/actions";
import { terminerChantierAction } from "../[id]/facture/actions";
import { oublierCetEcran } from "@/components/atlas/journal-navigateur";
import {
  libelleRetourDesCoordonnees,
  retourDesCoordonnees,
  type Provenance,
} from "@/lib/retour-du-devis";
import ChoixCivilite from "@/components/atlas/ChoixCivilite";
import Pellicule, { type VignettePhoto } from "../[id]/Pellicule";
import AnneauNoteVocale from "../[id]/AnneauNoteVocale";
import DevisDepuisDictee from "../[id]/DevisDepuisDictee";
import { casesDuClient, pastilleVue, type CiviliteClient } from "@/lib/civilite";
import { espacerNumero, numeroEnregistre, telephoneLu } from "@/lib/numero-telephone";
import { siretLu } from "@/lib/siren";
import { DEBUT_NUMERO_TVA, numeroTvaLu, numeroTvaVide } from "@/lib/autoliquidation";
import { saisieAEnregistrer } from "@/lib/saisie-fiche-client";
import AvisNumeroTva from "@/components/atlas/AvisNumeroTva";
import RegistreSousLeSiret, { useFicheDuClient } from "@/components/atlas/RegistreSousLeSiret";
import {
  annulerLeRemplissage,
  casesDuRemplissage,
  remplirDepuisLeSiret,
  type CasesDuSiret,
} from "@/lib/reprise-du-registre";

// Intégration réelle : la création passe désormais par une Server Action
// (creerChantierAction), qui persiste le chantier (et le client s'il est
// renseigné) dans la base réelle, dans le contexte de l'entreprise active.
//
// Comportement clavier mobile : le bouton principal reste dans le flux normal de
// la page (pas de position fixed) — pas de risque de chevauchement à l'ouverture
// du clavier. Les champs utilisent une taille de police ≥16px pour éviter le zoom
// automatique d'iOS Safari au focus.

/**
 * Le formulaire de création, extrait de sa page le 10 août 2026.
 *
 * **Pourquoi il ne vit plus seulement dans une page.** L'écran retenu par le
 * patron ouvre « Nouveau chantier » en FEUILLE : la liste recule, s'assombrit,
 * et le formulaire monte devant elle. La route `/chantiers/nouveau` reste — les
 * suites de bout en bout y vont directement, et un lien profond doit continuer
 * de fonctionner. Deux formulaires auraient divergé au premier champ ajouté ;
 * il n'y en a qu'un, et il ne connaît de son hôte que deux choses : s'il est en
 * feuille, et comment se refermer.
 */
/**
 * Où l'on va en sortant de cet écran — et ce n'est plus un « choix » à faire
 * avant d'agir : depuis le 18 août 2026, chaque bouton porte sa destination.
 *
 * `devis` mène au devis entier, à remplir soi-même. `facture` mène droit à la
 * facture, sans devis — sa demande du 10 septembre 2026. Toutes passent par la
 * MÊME création : voir `creerPuisAller`.
 *
 * **`fiche` n'existe plus — 17 septembre 2026.** Elle ne servait qu'au bouton
 * « Enregistrer » d'une fiche rouverte, et il l'a refusé : *« normalement il y
 * a la note vocale et en dessous il propose d'écrire le devis à la main »*.
 * Une fiche rouverte va donc au devis, comme une fiche neuve.
 */
type Destination = "devis" | "facture";

/**
 * Un chantier DÉJÀ LÀ, que cet écran rouvre au lieu d'en créer un.
 *
 * **Sa demande du 17 août 2026 :** *« lorsque s'affiche Adresse non renseignée,
 * je puisse cliquer dessus et que ça m'amène sur la page […] RIEN DE PLUS, RIEN
 * DE MOINS »* — la page en question étant celle-ci, sa propre capture à l'appui.
 *
 * **Pourquoi le même composant, et pas un second écran.** Un formulaire jumeau
 * aurait divergé au premier champ ajouté : l'un enregistrerait le canal d'envoi,
 * l'autre l'aurait oublié. C'est la raison qui avait déjà fait extraire ce
 * formulaire de sa page le 10 août — « il n'y en a qu'un, et il ne connaît de
 * son hôte que deux choses ».
 */
export type ChantierRepris = {
  id: string;
  /** D'où il est entré — le devis le renvoie chez lui (`retour-du-devis.ts`). */
  provenance: Provenance;
  /**
   * Ce que le chantier porte DÉJÀ — 31 août 2026.
   *
   * **Sans elles, l'écran mentirait.** Une pellicule vide sur un chantier
   * photographié, un anneau muet sur une dictée existante : il croirait avoir
   * perdu ce qu'il avait posé, et recommencerait.
   */
  photos: VignettePhoto[];
  /**
   * Une dictée est DÉJÀ enregistrée sur ce chantier — et c'est tout ce que cet
   * écran a besoin d'en savoir.
   *
   * **Sa remarque du 5 septembre 2026, capture à l'appui :** *« je suis arrivé
   * sur la page de la fiche client, j'ai dicté mon chantier […] j'ai fait
   * retour […] ce n'est pas la même que lorsque j'ai cliqué sur nouveau
   * chantier. Tu verras par toi-même que la note vocale a changé. »*
   *
   * Il avait raison, et la mesure le dit : à la création l'objet est le micro
   * vert (`.atlas-dictee`) ; au retour du devis, le même écran rendait
   * l'anneau creux du LECTEUR (`.atlas-lecteur`), qui n'offre qu'un geste —
   * « Poussez l'anneau vers le haut », c'est-à-dire retirer. Un troisième
   * visage existait même : l'audio purgé après transcription, l'anneau
   * disparaissait entièrement de la fiche. Trois écrans pour une seule fiche
   * client.
   *
   * **La fiche client ne porte donc plus qu'un objet, celui de la DICTÉE** —
   * c'est ce qu'elle sert à faire, et c'est l'objet qu'il a laissé deux
   * minutes plus tôt en envoyant sa note.
   *
   * **Le retrait, revenu ici le 13 septembre 2026, en est reparti le
   * 16 novembre** (sa décision : une dictée envoyée ne se jette plus). **La lecture n'existe plus nulle part depuis le
   * 3 novembre 2026** : l'écran Note vocale, qui la portait seul, est retiré
   * (son accord du même jour), et son adresse renvoie sur cette fiche.
   *
   * Ce booléen ne sert plus qu'à taire l'invite : voir `preparationEnCours`.
   */
  aUneNote: boolean;
  nomClient: string;
  civilite: CiviliteClient | null;
  telephone: string;
  email: string;
  canal: CanalClient | null;
  adresseChantier: string;
  /** Vide quand elle est la même que celle du chantier — l'écran ne la montre
   *  alors pas, comme à la création. */
  adresseClient: string;
};

/**
 * D'OÙ L'ON REPART QUAND ON VIENT DE LA FICHE D'UN CLIENT — 8 septembre 2026.
 *
 * *« Il faut la E car si c'est un client déjà enregistré en tant que client on
 * ne va pas recréer une fiche client ! »*
 *
 * **Ce n'est PAS une reprise, et les deux ne se mélangent pas.** Une reprise
 * rouvre un chantier qui EXISTE, et l'écran y enregistre. Ici le chantier
 * n'existe pas encore : seul le client est connu. Les confondre ferait
 * enregistrer sur un chantier qui n'a jamais été créé.
 */
export type ClientDeDepart = {
  clientId: string;
  nomClient: string;
  civilite: CiviliteClient | null;
  telephone: string;
  email: string;
  canal: CanalClient | null;
  adresseClient: string;
  /** Ses numéros, repris de sa fiche comme le reste (28 décembre 2026). */
  siret: string;
  numeroTva: string;
  codeService: string;
  /** Sa case « À l'étranger » : ses cases sont celles de sa fiche (`casesDuClient`). */
  aLEtranger: boolean | null;
  /** Ce qu'on avait photographié chez lui, sur ses AUTRES chantiers. */
  anciennesPhotos: { id: string; storageKey: string; chantierNom: string }[];
};

/**
 * Ce que la feuille de l'accueil peut demander au formulaire : se refermer.
 *
 * **La feuille ne referme plus elle-même — 22 septembre 2026.** Le voile et
 * Échap vivent dans `EcranChantiers`, la saisie vit ici : refermer depuis
 * là-bas jetait ce qu'il avait tapé, pendant que la flèche, elle,
 * l'enregistrait. Une seule sortie, qui sait ce qu'il y a à garder.
 */
export type FermetureDeLaFeuille = { fermer: () => void };

export default function FormulaireNouveauChantier({
  enFeuille = false,
  onFermer,
  fermeture,
  reprise,
  depuisClient,
  pour = "devis",
}: {
  enFeuille?: boolean;
  onFermer?: () => void;
  /** En feuille : la porte par laquelle le voile et Échap demandent à refermer. */
  fermeture?: Ref<FermetureDeLaFeuille>;
  /** Présent : l'écran ENREGISTRE sur ce chantier au lieu d'en créer un. */
  reprise?: ChantierRepris;
  /** Présent : le client est connu d'avance, ses cases sont déjà posées. */
  depuisClient?: ClientDeDepart;
  /**
   * CE QU'ON VA FAIRE EN SORTANT — sa demande du 10 septembre 2026 :
   * *« il faut que l'on puisse facturer sans avoir besoin de passer par la case
   * devis »*.
   *
   * **Pourquoi le même écran, et pas un second.** C'est la fiche client : le
   * nom, la civilité, le numéro, l'e-mail, l'adresse, et surtout la
   * reconnaissance du client pendant qu'il tape. Un jumeau « pour la facture »
   * aurait recopié tout cela, et les deux auraient divergé au premier
   * ajustement — c'est exactement ce que `CLAUDE.md` §3 refuse, et c'est déjà
   * l'argument qui a fait garder UN seul écran pour la création et la reprise.
   *
   * **Ce que `facture` retire, et il ne retire que cela :** la note vocale, les
   * photos et la dictée des coordonnées. Sa planche l'écrit — *« on ne dicte
   * pas une facture qu'on tape »* — et c'est vrai au-delà du geste : ces trois
   * pièces existent pour préparer un DEVIS (elles nourrissent le chiffrage), et
   * il n'y a pas de devis ici.
   */
  pour?: "devis" | "facture";
} = {}) {
  const router = useRouter();
  // **La reprise l'emporte sur le client de départ**, et les deux n'arrivent
  // jamais ensemble : on rouvre un chantier, ou on en ouvre un pour quelqu'un.
  const depart = reprise ?? depuisClient;
  /**
   * On prépare un devis — le cas ordinaire, et celui qui porte la dictée.
   *
   * **Une seule constante plutôt qu'un `pour === "devis"` répété six fois** :
   * le jour où un troisième cas apparaît, c'est ici qu'il se lit, et non dans
   * six conditions dont on aurait corrigé cinq.
   */
  const pourLeDevis = pour === "devis";
  const [nomClient, setNomClient] = useState(depart?.nomClient ?? "");
  // La case du nom tenue sous ses doigts : son dernier mot n'est pas fini
  // (`pastilleVue`).
  const [nomEnFrappe, setNomEnFrappe] = useState(false);
  const [civilite, setCivilite] = useState<CiviliteClient | null>(depart?.civilite ?? null);
  const [telephone, setTelephone] = useState(depart?.telephone ?? "");
  const [email, setEmail] = useState(depart?.email ?? "");
  // Une entreprise cliente : son SIRET et son n° TVA, comme sur sa fiche
  // (sa demande du 4 octobre 2026, « faut ajouter le siret aussi »). Venu de
  // sa fiche, ils y sont déjà : sa remarque du 28 décembre 2026, « il faut le
  // garder en mémoire ». Une reprise ne les montre pas (`cases`).
  const [siret, setSiret] = useState(depuisClient?.siret ?? "");
  const [numeroTva, setNumeroTva] = useState(depuisClient?.numeroTva ?? DEBUT_NUMERO_TVA);
  // Un service public : son code service, pour Chorus Pro (22 octobre 2026).
  const [codeService, setCodeService] = useState(depuisClient?.codeService ?? "");
  const [canalChoisi, setCanalChoisi] = useState<CanalClient | null>(depart?.canal ?? null);
  const [adresseChantier, setAdresseChantier] = useState(reprise?.adresseChantier ?? "");
  // **L'adresse du CLIENT sert d'adresse de chantier par défaut quand on vient
  // de sa fiche** — c'est là qu'on retourne neuf fois sur dix. Elle reste
  // modifiable : rien n'est enregistré tant qu'il n'a pas validé.
  const [adresseClient, setAdresseClient] = useState(depart?.adresseClient ?? "");
  // Déjà dépliée quand elle porte quelque chose : la replier cacherait une
  // adresse qu'il a saisie, et il la croirait perdue.
  const [adresseClientVisible, setAdresseClientVisible] = useState(
    (depart?.adresseClient ?? "").length > 0
  );
  /**
   * Les photos de la dernière fois qu'il a COCHÉES — sa règle du 8 septembre.
   *
   * *« Si ce n'est pas le premier devis les anciennes photos peuvent apparaître
   * à l'écran mais sans s'inscrire de nouveau, juste pour voir ce qu'on avait
   * fait la dernière fois. […] Si il valide sans les avoir resélectionnées elles
   * ne doivent pas apparaître dans la fiche d'intervention pour le salarié.
   * Seulement si l'utilisateur les coche. »*
   *
   * L'ensemble vide est donc l'état NORMAL, pas un oubli.
   */
  const [photosReprises, setPhotosReprises] = useState<ReadonlySet<string>>(new Set());
  /**
   * ═════════════════════════════════════════════════════════════════════════
   * LE CLIENT QU'ATLAS RECONNAÎT PENDANT QU'IL TAPE — proposition C, tranchée
   * par le patron le 9 septembre 2026.
   *
   * *« J'écris Martins, il reconnaît et entre les infos de lui-même. »*
   *
   * **Ce n'est PAS la liste de correspondances qu'il a écartée** le 17 août
   * (*« non justement, il ne faut pas »*) : rien ne lui est proposé, rien ne
   * lui est demandé. La fiche se remplit, et un bouton dit non.
   *
   * `null` bien plus souvent qu'un homme : quatre Martins sans numéro ne
   * reconnaissent personne, et c'est la règle qui en décide
   * (`clientAPreremplir`), jamais cet écran.
   */
  const [reconnu, setReconnu] = useState<ClientReconnu | null>(null);
  /**
   * CEUX QU'ATLAS PROPOSE, quand il n'ose pas poser — sa demande du
   * 20 septembre 2026, capture de sa fiche client à l'appui : *« je tape le
   * prénom d'un client qui existe, il ne me le reconnaît pas ; il doit me le
   * proposer et remplir le champ direct »*.
   *
   * **Jamais en même temps que `reconnu`** : le serveur rend l'un OU l'autre
   * (`reconnaitreLeClient`). Une fiche qui se remplit toute seule sous une
   * liste qui redemande de choisir, ce serait deux réponses à une question.
   */
  const [propositions, setPropositions] = useState<ClientReconnu[]>([]);
  /**
   * Le nom qu'il vient de CHOISIR dans la liste — et qui ne se recherche plus.
   *
   * Sans cette mémoire, poser son nom entier relancerait la recherche : sur
   * quatre Martins elle ne saurait pas lequel, le bandeau s'éteindrait et la
   * liste se rouvrirait sous son doigt, sur l'homme qu'il vient de désigner.
   * Une frappe de plus la rouvre, et c'est voulu : il corrige, donc il cherche.
   */
  const choisiPour = useRef<string | null>(null);
  /**
   * Il a dit « ce n'est pas lui », et **rien ne rouvre la question**.
   *
   * Sans ce verrou, la reconnaissance repartirait à la frappe suivante et lui
   * répondrait « si, c'est lui » — puis l'enregistrement rangerait le chantier
   * chez celui qu'il venait d'écarter. Le refus voyage donc jusqu'au serveur
   * (`refuseLeRapprochement`).
   */
  const [refuse, setRefuse] = useState(false);
  /**
   * Ce qu'ATLAS a posé, par opposition à ce que LUI a tapé.
   *
   * « Ce n'est pas lui » ne vide que ces cases-là. Tout effacer lui ferait
   * perdre le numéro qu'il venait de taper à la main — et il ne saurait pas
   * pourquoi.
   *
   * **Une référence, pas un état** : rien à l'écran n'en dépend, et en faire un
   * état l'aurait mis dans les dépendances de la reconnaissance — qui se serait
   * relancée juste après s'être servie.
   */
  const posesParAtlas = useRef<Set<string>>(new Set());
  /**
   * Une case qu'Atlas a posée et qu'il RETOUCHE devient la sienne : « Ce n'est
   * pas lui » ne la vide plus. Sans quoi il corrigerait le SIRET repris, puis
   * écarterait la fiche, et perdrait sa correction (revue du 28 décembre 2026).
   *
   * Appelée dans chaque gestionnaire, jamais fabriquée au rendu : une fonction
   * qui rendait le gestionnaire tout fait touchait la référence pendant le
   * rendu, et `react-hooks/refs` la refusait (batterie du 28 décembre 2026).
   */
  function retouche(champ: string) {
    posesParAtlas.current.delete(champ);
  }

  /**
   * LE SIRET QU'IL TAPE REMPLIT LA FICHE — sa demande du 30 décembre 2026
   * (`remplirDepuisLeSiret`, `RegistreSousLeSiret`). Elle ne part que pour un
   * SIRET qu'il TAPE : un numéro repris de sa fiche ou posé par la
   * reconnaissance est déjà le sien.
   *
   * **Ce que le SIRET écrit n'est pas ce qu'Atlas sait du client reconnu** :
   * « Ce n'est pas lui » ne le vide pas (`posesParAtlas`) ; « Annuler », sous
   * le SIRET, le défait.
   */
  const casesDuSiret = (): CasesDuSiret => ({
    nom: nomClient,
    civilite,
    telephone,
    email,
    adresse: adresseChantier,
    adresseClient,
    numeroTva,
  });
  function ecrireLesCases(cases: Partial<CasesDuSiret>) {
    const poses = posesParAtlas.current;
    if (cases.nom !== undefined) setNomClient(cases.nom);
    if (cases.civilite !== undefined) { setCivilite(cases.civilite); poses.delete("civilite"); }
    if (cases.telephone !== undefined) { setTelephone(cases.telephone); poses.delete("telephone"); }
    if (cases.email !== undefined) { setEmail(cases.email); poses.delete("email"); }
    if (cases.adresse !== undefined) { setAdresseChantier(cases.adresse); poses.delete("adresse"); }
    if (typeof cases.adresseClient === "string") setAdresseClient(cases.adresseClient);
    if (cases.numeroTva !== undefined) { setNumeroTva(cases.numeroTva); poses.delete("numeroTva"); }
  }
  // **« Annuler » rend aussi sa marque à une case que Cause avait posée** (la
  // pastille d'un client reconnu, que le SIRET d'une mairie passe sur Public) :
  // sans elle, « Ce n'est pas lui » ne la retirerait plus (relevé par la revue
  // du 30 décembre 2026).
  const marquesOteesParLeSiret = useRef<Set<string>>(new Set());
  const registre = useFicheDuClient({
    aLArrivee: (fiche) => {
      const remplissage = remplirDepuisLeSiret(fiche, casesDuSiret(), civiliteVue);
      const ecrites = casesDuRemplissage(remplissage);
      marquesOteesParLeSiret.current = new Set(Object.keys(ecrites).filter((k) => posesParAtlas.current.has(k)));
      ecrireLesCases(ecrites);
      // L'adresse du client se montre quand le registre y écrit, et se replie
      // quand « Annuler » la rend vide : une case vide dépliée ne dit rien.
      if (remplissage.adresseClient) setAdresseClientVisible(true);
      return remplissage;
    },
    defaire: (remplissage) => {
      const rendu = annulerLeRemplissage(remplissage, casesDuSiret());
      ecrireLesCases(rendu);
      for (const k of Object.keys(rendu)) if (marquesOteesParLeSiret.current.has(k)) posesParAtlas.current.add(k);
      if (rendu.adresseClient === "") setAdresseClientVisible(false);
    },
  });
  function taperLeSiret(v: string) {
    setSiret(v);
    registre.demander(v);
  }

  // **Quel bouton travaille**, et pas seulement « ça travaille ». Les deux
  // capsules sont identiques ; sans cela, « Création… » s'afficherait sur celle
  // qu'il n'a pas touchée, et il croirait s'être trompé de geste.
  // `retour` : la flèche enregistre ce qui est saisi avant de sortir
  // (`sortirEnEnregistrant`), et aucun second geste ne doit partir pendant ce temps.
  const [enCoursVers, setEnCoursVers] = useState<Destination | "retour" | null>(null);
  const enCours = enCoursVers !== null;
  const [erreur, setErreur] = useState<string | null>(null);

  // **Ce qui est tapé doit être juste — sa capture du 7 octobre 2026 :** « 85 45 »
  // et « Fr33 » commençaient un devis. Rien n'est obligatoire, mais un numéro
  // donné doit joindre quelqu'un. La phrase se lit sous la case, et chaque
  // sortie (les deux boutons, la flèche, le micro) refuse la même : une seule
  // lecture, celle du serveur (`telephoneLu`, `siretLu`, `numeroTvaLu`).
  //
  // **Les cases d'une entreprise ET d'un service public, par la règle de sa
  // fiche** (`casesDuClient`). Vu à l'écran le 27 octobre 2026 : cette ligne
  // lisait « entreprise » seule, et Public n'ouvrait ni le SIRET ni le code
  // service qu'attend la facture d'une mairie, alors que sa fiche les demande.
  // **Et « À l'étranger » de sa fiche, venu d'elle ou reconnu ici** : une case
  // que l'écran montrerait, le serveur la jetterait sans un mot
  // (`completerSaFicheDeLaSaisie` lit la même règle, sur la fiche).
  //
  // **Ce que le nom dit s'allume pendant qu'il tape** (sa règle du 29 décembre
  // 2026 : *« si il écrit sarl que la pastille s'allume en entreprise mais s'il
  // veut la passer sur mr ou mme qu'il puisse »*) : `pastilleVue`, son choix
  // d'abord, sinon ce que le nom dit, sans le mot qu'il est en train d'écrire.
  // Ce qui s'enregistre lit le nom entier : un clic sur « Créer » quitte la
  // case avant que l'écran ne se redessine.
  const civiliteVue = pastilleVue({ nom: nomClient, civilite }, nomEnFrappe);
  const civiliteDeLaFiche = pastilleVue({ nom: nomClient, civilite }, false);
  const cases = reprise ? { siret: false, numeroTva: false, codeService: false } : casesDuClient(civiliteVue, (depuisClient ?? reconnu)?.aLEtranger);
  const saisieFausse =
    telephoneLu(telephone) === null
      ? "Le téléphone a 10 chiffres."
      : cases.siret && siretLu(siret) === null
        ? "Le SIRET a 14 chiffres."
        : cases.numeroTva && !numeroTvaVide(numeroTva) && numeroTvaLu(numeroTva) === null
          ? "Le n° TVA : FR suivi de 11 chiffres."
          : null;

  // Plus rien n'est obligatoire : le chantier prend le nom de ce qui a été
  // donné, et la date s'il n'y a rien (`src/lib/nom-chantier.ts`).
  const peutCreer = !enCours && saisieFausse === null;

  // Le canal se devine des coordonnées (`canalDevine`). Le choix explicite du
  // patron prime toujours — c'est un accord passé avec son client, pas une
  // déduction de l'application.
  const canal = canalChoisi ?? canalDevine({ telephone, email });
  const aTelephone = telephone.trim().length > 0;
  const aEmail = email.trim().length > 0;

  /**
   * CE QU'ATLAS POSE SUR LA FICHE D'UN CLIENT RETROUVÉ — les cases VIDES.
   *
   * **Une seule écriture pour deux chemins** : celui qu'Atlas reconnaît tout
   * seul, et celui que le patron touche dans la liste des propositions. Deux
   * copies auraient divergé au premier champ ajouté — l'une aurait repris
   * l'e-mail, l'autre l'aurait oublié (`CLAUDE.md` §3).
   *
   * **La décision n'est pas ici** : `champsARemplir` la porte, éprouvable sans
   * navigateur (`CLAUDE.md` §3). Cet écran ne fait que poser ce qu'elle rend —
   * et un champ absent du résultat est un champ auquel on ne touche pas.
   */
  const poserCeQuAtlasSait = useCallback(
    (lui: ClientReconnu) => {
      // La même règle que la dictée, et c'est voulu : on ne remplit QUE ce qui
      // est vide. Une seconde façon de « compléter sans écraser » finirait par
      // diverger (`CLAUDE.md` §3).
      const aRemplir = champsARemplir(
        // **Le vide se juge à l'écran** : « Entreprise » allumée par le nom n'est
        // pas une case vide, la pastille d'une fiche reconnue ne la remplace pas
        // (sa règle du 29 décembre 2026, « si il écrit sarl »).
        {
          nom: nomClient,
          civilite: pastilleVue({ nom: nomClient, civilite }, nomEnFrappe),
          telephone,
          email,
          adresse: adresseChantier,
          siret,
          numeroTva,
          codeService,
        },
        {
          nom: null,
          civilite: lui.civilite,
          telephone: lui.telephone,
          email: lui.email,
          adresse: lui.adresse,
          siret: lui.siret,
          numeroTva: lui.numeroTva,
          codeService: lui.codeService,
        }
      );
      const poses = posesParAtlas.current;
      if (aRemplir.civilite !== undefined) { setCivilite(aRemplir.civilite); poses.add("civilite"); }
      // **Le numéro s'écrit comme quand il le tape**, par la même fonction.
      // Vu à la capture, pas à la mesure : la base le garde collé
      // (`0679984514`), et la case le rendait tel quel — un numéro qu'on ne
      // relit pas d'un coup d'œil, à côté de ceux qu'il a saisis lui-même.
      if (aRemplir.telephone !== undefined) { setTelephone(espacerNumero(aRemplir.telephone).valeur); poses.add("telephone"); }
      if (aRemplir.email !== undefined) { setEmail(aRemplir.email); poses.add("email"); }
      if (aRemplir.adresse !== undefined) { setAdresseChantier(aRemplir.adresse); poses.add("adresse"); }
      if (aRemplir.siret !== undefined) { setSiret(aRemplir.siret); poses.add("siret"); }
      if (aRemplir.numeroTva !== undefined) { setNumeroTva(aRemplir.numeroTva); poses.add("numeroTva"); }
      if (aRemplir.codeService !== undefined) { setCodeService(aRemplir.codeService); poses.add("codeService"); }
    },
    [nomClient, civilite, nomEnFrappe, telephone, email, adresseChantier, siret, numeroTva, codeService]
  );

  /**
   * On demande au serveur QUI c'est, un court instant après qu'il a cessé de
   * taper.
   *
   * **Le délai n'est pas un `setTimeout` de confort** (`CLAUDE.md` §4 quater) :
   * c'est la frappe elle-même qu'on attend. Interroger à chaque caractère
   * ferait sept requêtes pour « Martins », dont six sur des noms qui n'existent
   * pas — et la sixième pourrait revenir APRÈS la septième et poser la fiche
   * d'un autre. C'est pourquoi la réponse est jetée si la saisie a bougé
   * entre-temps.
   *
   * **Rien ne part quand on vient déjà de sa fiche** (`depart`) : le client est
   * tenu par son identifiant, il n'y a rien à reconnaître.
   */
  // **La question part sur le nom, le téléphone et l'e-mail, et sur eux seuls**
  // (revue du 28 décembre 2026) : la pose lit les cases du moment sans en
  // dépendre. Dépendre d'elles relançait la question à chaque pause dans le
  // SIRET ou l'adresse, et reposait aussitôt une case qu'il venait de vider.
  const poserDepuisLaReconnaissance = useEffectEvent((lui: ClientReconnu) => poserCeQuAtlasSait(lui));

  useEffect(() => {
    if (depart || refuse) return;
    // **Ce qu'il vient de CHOISIR n'est pas une frappe.** Voir `choisiPour`.
    if (choisiPour.current === nomClient) return;
    const demande = { nom: nomClient, telephone, email };
    let abandonne = false;
    const minuteur = setTimeout(() => {
      reconnaitreLeClientAction(demande)
        .then(({ lui, propositions: proposes }) => {
          if (abandonne) return;
          setReconnu(lui);
          setPropositions(proposes);
          if (lui) poserDepuisLaReconnaissance(lui);
        })
        // **Une reconnaissance qui échoue ne fait rien**, et surtout pas une
        // alerte : elle n'est qu'un confort, et l'écran marche entièrement sans
        // elle. Ce n'est pas un refus avalé — il n'y avait rien à refuser.
        .catch(() => undefined);
    }, 350);
    return () => {
      abandonne = true;
      clearTimeout(minuteur);
    };
  }, [nomClient, telephone, email, depart, refuse]);

  /**
   * IL A TOUCHÉ UNE PROPOSITION — *« il doit me le proposer et remplir le
   * champ direct »*, sa demande du 20 septembre 2026.
   *
   * Le nom se complète — il a tapé « Julien », la case porte « Julien
   * Bernard » —, la fiche se pose par la même écriture que la reconnaissance,
   * et l'identifiant part avec le chantier (`assurerChantier`) : c'est ce qui
   * évite la fiche en double, et ce qui remplit « Envoyer à ».
   */
  function choisirLeClient(lui: ClientReconnu) {
    choisiPour.current = lui.nom;
    setNomClient(lui.nom);
    setPropositions([]);
    setReconnu(lui);
    poserCeQuAtlasSait(lui);
  }

  /** « Ce n'est pas lui » : on retire ce qu'Atlas a posé, et rien d'autre. */
  function ceNestPasLui() {
    setRefuse(true);
    setReconnu(null);
    // La liste part avec la fiche : la laisser proposerait de nouveau celui
    // qu'il vient d'écarter.
    setPropositions([]);
    choisiPour.current = null;
    const poses = posesParAtlas.current;
    if (poses.has("civilite")) setCivilite(null);
    if (poses.has("telephone")) setTelephone("");
    if (poses.has("email")) setEmail("");
    if (poses.has("adresse")) setAdresseChantier("");
    if (poses.has("siret")) setSiret("");
    if (poses.has("numeroTva")) setNumeroTva(DEBUT_NUMERO_TVA);
    if (poses.has("codeService")) setCodeService("");
    posesParAtlas.current = new Set();
  }

  function appliquerDictee(c: CoordonneesDictees) {
    const aRemplir = champsARemplir(
      { nom: nomClient, civilite: civiliteVue, telephone, email, adresse: adresseChantier, siret, numeroTva, codeService },
      c
    );
    if (aRemplir.nom !== undefined) setNomClient(aRemplir.nom);
    if (aRemplir.civilite !== undefined) setCivilite(aRemplir.civilite);
    if (aRemplir.telephone !== undefined) setTelephone(aRemplir.telephone);
    if (aRemplir.email !== undefined) setEmail(aRemplir.email);
    if (aRemplir.adresse !== undefined) setAdresseChantier(aRemplir.adresse);
  }
  const dictee = useDicterCoordonnees(appliquerDictee);

  /**
   * Crée le chantier, puis mène là où le patron a dit vouloir aller.
   *
   * **Une seule création, deux destinations.** Le patron, le 11 août 2026 :
   * *« si je clique sur "ou rédiger le devis à la main", ça m'ouvre la page du
   * devis complet, avec les informations du client qui se seront ajoutées
   * automatiquement ? »* — oui, et c'est justement parce que le chantier est
   * créé d'abord que ça marche : `devis-complet` lit le client rattaché au
   * chantier (`devis-complet/page.tsx`). Sauter la création pour « gagner du
   * temps » produirait le devis orphelin qu'il redoutait.
   *
   * Écrire deux fonctions de création aurait fait diverger les deux chemins au
   * premier champ ajouté — l'un enregistrerait le téléphone, l'autre l'aurait
   * oublié.
   */
  /**
   * Le chantier créé par un geste de l'écran — photo ou dictée — s'il l'a été.
   *
   * **Ce n'est qu'un reflet pour le RENDU** : la mémoire qui compte est
   * `chantierDeCetEcran`, plus bas. Un état ne peut pas tenir ce rôle, et
   * c'est ce qui a fabriqué six chantiers pour six photos le 13 septembre
   * 2026 — voir là-bas.
   */
  const [chantierCree, setChantierCree] = useState<string | null>(null);
  const [dicteeFaite, setDicteeFaite] = useState(false);
  /** Atlas écrit le devis : le rond du micro souffle (21 octobre 2026). */
  const [atlasTravaille, setAtlasTravaille] = useState(false);

  /**
   * Cet écran porte-t-il déjà une note ? Elle tait l'invite du micro.
   *
   * **Le chantier porte la note** : sur une fiche neuve il n'existe qu'à partir
   * du moment où la dictée part (`assurerChantier`), d'où ces deux sources.
   *
   * **Une dictée envoyée ne se jette plus d'ici, sa décision du 16 novembre
   * 2026** : *« à partir du moment où on a envoyé la dictée, c'est qu'on n'a
   * plus envie de la jeter »*. La case « Votre dictée » et son glissement
   * (13 septembre) sont partis. Avant l'envoi, la poubelle « Jeter » de
   * l'anneau la jette ; après, une nouvelle dictée remplace la première
   * (`enregistrerNoteVocale`). Et son contenu est passé dans le devis :
   * l'effacer ne l'en aurait pas retiré.
   */
  const porteUneNote = Boolean(reprise?.id ?? chantierCree) && (dicteeFaite || (reprise?.aUneNote ?? false));
  /**
   * Une dictée est-elle en cours ?
   *
   * **Sa demande du 30 août 2026 :** *« lorsque l'utilisateur clique sur le
   * bouton de la note vocale, le bouton "Je rédige à la main" disparaît pour ne
   * plus avoir de confusion possible. L'utilisateur ne pourra donc plus se
   * tromper. »* Deux issues offertes en même temps, c'est une occasion de se
   * tromper ; il n'en reste qu'une pendant qu'on parle.
   */
  const [dicteeEnCours, setDicteeEnCours] = useState(false);
  /** La dictée court, ou Atlas prépare le devis qu'elle a donné : la main attend. */
  const cacherLaMain = dicteeEnCours || atlasTravaille;
  /**
   * LE chantier de cet écran — la promesse de sa création, gardée jusqu'au bout.
   *
   * **Il ne peut y en avoir qu'un, et c'est CETTE référence qui le garantit.**
   * Six photos choisies d'un coup, le 13 septembre 2026, ont fait six
   * chantiers d'une photo chacun. La pellicule les envoie une à une dans une
   * seule boucle, avec la fonction `assurerChantier` telle qu'elle était
   * AVANT la première photo : pour cette boucle, l'état `chantierCree` reste
   * vide jusqu'à la fin. Et la promesse, elle, était effacée dès qu'elle
   * aboutissait — la deuxième photo ne trouvait donc plus rien, et recréait.
   *
   * Une référence ne vieillit pas avec le rendu : la boucle y lit la même
   * promesse à chaque tour, résolue ou non, et obtient le même identifiant.
   * **Elle ne s'efface que sur un échec** — une tentative ratée n'est pas un
   * chantier, et « Réessayez » doit pouvoir réessayer.
   */
  const chantierDeCetEcran = useRef<Promise<string> | null>(null);

  /** Le client tenu par son identifiant : venu de sa fiche, ou reconnu ici. */
  const clientConnu = depuisClient?.clientId ?? reconnu?.id;

  /**
   * Ce que la fiche porte, tel que chaque porte l'enregistre : la création, la
   * reprise du chantier né d'une photo ou d'une note, et « Faire la facture »
   * sur le devis qui attend. Trois listes recopiées avaient oublié les numéros sur
   * deux d'entre elles (sa remarque du 28 décembre 2026).
   */
  const saisieDeLaFiche = {
    nomClient,
    civilite: civiliteDeLaFiche ?? undefined,
    // Espacé à l'écran, en chiffres en base : voir `numeroEnregistre`.
    telephone: numeroEnregistre(telephone),
    email,
    siret,
    numeroTva,
    codeService,
    canal: canal ?? undefined,
    adresseChantier,
    adresseClient,
  };

  /**
   * Fait exister le chantier, maintenant, avec ce qui est saisi.
   *
   * **Sa demande du 21 août 2026 :** il photographie et il dicte AVANT que le
   * chantier existe — c'est le geste qui le crée, pas un bouton. *« Dès que je
   * rappuie sur la note vocale pour stopper l'enregistrement, il faut
   * impérativement que les infos aillent s'enregistrer »*, parce qu'il est en
   * rendez-vous et qu'il va fermer l'application.
   *
   * **En reprise, il n'y a rien à créer** : le chantier est déjà là.
   */
  async function assurerChantier(): Promise<string> {
    if (reprise) return reprise.id;
    if (chantierDeCetEcran.current) return chantierDeCetEcran.current;

    chantierDeCetEcran.current = creerChantierAction({
      // **Connu, donc pas cherché.** Venant de sa fiche, on tient
      // l'identifiant : aucun rapprochement n'est joué, et le chantier ne peut
      // pas atterrir chez un homonyme parce qu'un nom aurait été retouché.
      // **Reconnu à l'écran, donc tenu par son identifiant lui aussi.** Sans
      // cette ligne, l'écran aurait montré « Repris de sa fiche » et
      // l'enregistrement serait quand même reparti chercher un homonyme — deux
      // vérités pour une seule question (`CLAUDE.md` §3).
      clientId: clientConnu,
      ...saisieDeLaFiche,
      refuseLeRapprochement: refuse,
    }).then(
      ({ id }) => {
        setChantierCree(id);
        return id;
      },
      (erreur) => {
        chantierDeCetEcran.current = null;
        throw erreur;
      }
    );
    return chantierDeCetEcran.current;
  }

  /**
   * ENREGISTRE ce qui est saisi, et rend le chantier qui le porte.
   *
   * **Une seule écriture pour les trois sorties** — « Je rédige à la main »,
   * « Faire la facture », et la FLÈCHE DE RETOUR depuis le 22 septembre 2026. Sa
   * remarque ce soir-là : *« je crée un devis, je remplis la fiche client, je
   * fais retour, mais elle n'apparaît plus dans mes clients en cours !! »* La
   * flèche jetait ce qu'il venait de taper : elle passe désormais par ici, et
   * trois chemins d'écriture auraient divergé au premier champ ajouté
   * (`CLAUDE.md` §3).
   *
   * **Trois cas, une seule question — le chantier existe-t-il déjà ?**
   *
   * | le chantier | ce qu'on fait |
   * |---|---|
   * | rouvert (`reprise`) | on enregistre dessus : l'écran ne crée jamais un second chantier |
   * | né d'une photo ou d'une dictée de cet écran | on reporte la saisie dessus — il a pu taper le nom APRÈS avoir dicté, et ce serait perdu en silence |
   * | pas encore | on le crée, avec ce qui est saisi |
   *
   * Lu dans la référence `chantierDeCetEcran`, pas dans l'état : une photo
   * encore en route a déjà lancé la création, et l'état ne le sait pas encore.
   *
   * **Un refus se rend en valeur**, jamais en exception avalée (`AGENTS.md`) :
   * celui du serveur arrive tel quel, en toutes lettres.
   */
  async function enregistrerLaSaisie(): Promise<{ ok: true; id: string } | { ok: false; raison: string }> {
    if (saisieFausse) return { ok: false, raison: saisieFausse };
    try {
      const existant = reprise?.id ?? (chantierDeCetEcran.current ? await chantierDeCetEcran.current : null);
      if (existant) {
        const r = await reprendreChantierAction(existant, saisieDeLaFiche);
        if (!r.ok) return r;
      }
      const id = existant ?? (await assurerChantier());

      // **Les photos cochées rejoignent le dossier À L'ENREGISTREMENT**, pas au
      // moment où il les touche. Recopier à la volée poserait des fichiers sur
      // un chantier qu'il peut encore abandonner — et décocher devrait alors
      // les supprimer, geste que rien ne demande.
      //
      // **Une reprise qui échoue ne fait PAS échouer le chantier.** Ce qu'il a
      // saisi est enregistré ; des photos de rappel qui manquent se recochent,
      // un chantier perdu se retape.
      if (photosReprises.size > 0) {
        const r = await reprendreLesPhotosAction(id, [...photosReprises]);
        if (!r.ok) setErreur(r.raison);
      }
      return { ok: true, id };
    } catch (panne) {
      // **Journalisée avant d'être dite** : le message d'une panne imprévue
      // n'atteint jamais l'écran (`AGENTS.md`), et un « réessayez » que
      // personne ne sait expliquer coûte deux fois.
      console.error("[fiche client] saisie non enregistrée", panne);
      return {
        ok: false,
        raison: reprise
          ? "Impossible d'enregistrer pour l'instant. Réessayez."
          : "Impossible de créer le chantier pour l'instant. Réessayez.",
      };
    }
  }

  /**
   * Y a-t-il quelque chose à enregistrer avant de sortir par la flèche ?
   *
   * La règle vit dans `saisie-fiche-client.ts` : l'écart avec ce que l'écran
   * portait en s'ouvrant, jamais « un champ est rempli ».
   */
  const aEnregistrerEnSortant = saisieAEnregistrer(
    {
      nomClient: depart?.nomClient ?? "",
      civilite: depart?.civilite ?? null,
      telephone: depart?.telephone ?? "",
      email: depart?.email ?? "",
      canal: depart?.canal ?? null,
      adresseChantier: reprise?.adresseChantier ?? "",
      adresseClient: depart?.adresseClient ?? "",
      siret: depuisClient?.siret ?? "",
      numeroTva: depuisClient?.numeroTva ?? DEBUT_NUMERO_TVA,
      codeService: depuisClient?.codeService ?? "",
      photosCochees: 0,
    },
    {
      nomClient,
      civilite: civiliteDeLaFiche,
      telephone,
      email,
      canal: canalChoisi,
      adresseChantier,
      adresseClient,
      siret,
      numeroTva,
      codeService,
      photosCochees: photosReprises.size,
    }
  );

  /**
   * LA FLÈCHE DE RETOUR ENREGISTRE AVANT DE SORTIR — 22 septembre 2026.
   *
   * Sans saisie, elle sort tout de suite, comme avant : une feuille ouverte par
   * erreur ne laisse aucun chantier vide derrière elle. Avec une saisie, elle
   * l'enregistre, puis sort ; un refus la retient ici, dit en toutes lettres —
   * sortir quand même ferait perdre la saisie, c'est-à-dire le défaut même.
   */
  async function sortirEnEnregistrant(sortir: () => void) {
    if (enCours) return;
    if (!aEnregistrerEnSortant) {
      sortir();
      return;
    }
    setEnCoursVers("retour");
    setErreur(null);
    const r = await enregistrerLaSaisie();
    if (!r.ok) {
      setErreur(r.raison);
      setEnCoursVers(null);
      return;
    }
    sortir();
  }

  /** Refermer la feuille : la flèche, le voile et Échap passent tous par ici. */
  const fermerLaFeuille = () => void sortirEnEnregistrant(() => onFermer?.());
  useImperativeHandle(fermeture, () => ({ fermer: fermerLaFeuille }));

  /** Où mène la flèche EN PAGE — en feuille, elle referme (`onFermer`). */
  const sortieDeLaPage = pourLeDevis
    ? retourDesCoordonnees(reprise?.id ?? "", reprise?.provenance ?? null)
    : "/termines";

  async function creerPuisAller(vers: Destination) {
    if (enCours) return;
    setEnCoursVers(vers);
    setErreur(null);

    // **UN CLIENT DONT LE DEVIS ATTEND SE FACTURE SUR CE DEVIS — 3 octobre
    // 2026.** *« Il ne reprend pas le devis du client »* : on créait ici un
    // chantier neuf et une facture vide, et le prix accepté restait sur
    // l'autre chantier. La question se pose AVANT d'enregistrer, sans quoi le
    // chantier en double serait déjà né (`chantierAFacturer`).
    if (vers === "facture" && !reprise && clientConnu) {
      const aFacturer = await chantierDuClientAFacturerAction(clientConnu, adresseChantier);
      if (aFacturer.type === "plusieurs") {
        setErreur("Ce client a plusieurs chantiers à facturer : ouvrez le chantier concerné.");
        setEnCoursVers(null);
        return;
      }
      if (aFacturer.type === "un") {
        // Sur sa fiche AVANT la facture : elle recopie son SIRET en naissant.
        const fiche = await garderSurSaFicheAction(clientConnu, saisieDeLaFiche);
        if (!fiche.ok) {
          setErreur(fiche.raison);
          setEnCoursVers(null);
          return;
        }
        // Il ouvre sa facture, il ne dit rien du chantier : ses jours le terminent.
        const r = await terminerChantierAction(aFacturer.chantierId, false);
        if (!r.succes) {
          setErreur(r.erreur);
          setEnCoursVers(null);
          return;
        }
        router.push(`/chantiers/${aFacturer.chantierId}/facture`);
        return;
      }
    }

    const enregistre = await enregistrerLaSaisie();
    if (!enregistre.ok) {
      // Le refus se dit en toutes lettres, jamais avalé en silence : le
      // 11 août 2026, « impossible d'enregistrer la note » ne pouvait être
      // expliqué par personne (`AGENTS.md`).
      setErreur(enregistre.raison);
      setEnCoursVers(null);
      return;
    }
    const id = enregistre.id;

    // **Rouvert, l'écran ENREGISTRE — il ne crée pas un second chantier.** La
    // saisie est la même, la destination aussi ; seul le chemin d'écriture
    // change, et il vit côté serveur (`coordonnees/actions.ts`).
    if (reprise) {
      // **Enregistré, on va AU DEVIS — 17 septembre 2026**, comme une fiche
      // neuve : c'est le bouton « Je rédige à la main » qui enregistre ce
      // qu'il vient de taper, et il dit où il mène. Entré depuis un devis sans
      // client, il retrouve donc son devis, qui porte désormais la fiche qui
      // lui manquait ; entré depuis l'accueil, il ouvre le devis du chantier
      // qu'il vient de rouvrir. (« Enregistrer », qui ramenait à la liste, a
      // été retiré : voir `Destination`.)
      const destination = `/chantiers/${reprise.id}/devis-complet`;
      // **REVENIR D'OÙ L'ON VIENT SE DÉCLARE — 9 septembre 2026.** Cet
      // enregistrement ne va pas « quelque part » : il RETOURNE à l'écran qui
      // l'a envoyé ici. Le journal de navigation ne peut pas le deviner — un
      // retour et une réouverture laissent la même trace
      // (`src/lib/journal-de-navigation.ts`) —, et sans cette ligne la flèche
      // du devis renverrait ensuite sur le formulaire qu'il vient de valider.
      if (destination === reprise.provenance) oublierCetEcran(window.location.pathname);
      router.push(destination);
      return;
    }

    try {
      // **LA FACTURE DIRECTE NAÎT ICI, avant qu'on l'affiche.** Le chantier
      // existe et il n'a pas de devis : c'est le seul instant où la facture
      // peut être posée sans que rien ne soit à reprendre. L'écran d'arrivée
      // ne la crée PAS lui-même — il attend un geste (« Créer la facture »),
      // et ce geste-ci vient d'être fait, ici, sur le bouton d'à côté.
      //
      // **Un refus n'est pas une panne** : le chantier est enregistré quoi
      // qu'il arrive, et on le dit plutôt que d'aller sur un écran qui
      // n'expliquerait rien (`AGENTS.md` — un défaut muet coûte deux fois).
      if (vers === "facture") {
        const r = await creerFactureSansDevisAction(id);
        if (!r.succes) {
          setErreur(r.erreur);
          setEnCoursVers(null);
          return;
        }
        router.push(`/chantiers/${id}/facture`);
        return;
      }

      // **UN CHANTIER NEUF VA TOUJOURS AU DEVIS** : depuis le 21 août 2026,
      // la création ne porte plus qu'un bouton, et il vaut « devis ».
      router.push(`/chantiers/${id}/devis-complet`);
    } catch {
      setErreur("Impossible de créer le chantier pour l'instant. Réessayez.");
      setEnCoursVers(null);
    }
  }

  return (
    <div
      style={{
        backgroundColor: enFeuille ? "transparent" : colors.cream,
        color: colors.ink,
        fontFamily: font.body,
        minHeight: enFeuille ? undefined : "100%",
      }}
    >
      {/* **La bulle de l'assistant flotte au-dessus du bas de l'écran — mais
          seulement EN PAGE.** Mesuré le 11 août 2026 : la phrase de pied
          tombait sous elle, et `finDePage: 0` — aucun défilement ne l'en
          dégageait. Elle était donc illisible en permanence, sur la moitié de
          sa largeur.

          En FEUILLE, rien à réserver : celle-ci est `fixed` en `z-[50]` et
          recouvre déjà la bulle et le bandeau du bas (`EcranChantiers.tsx`).
          Y poser la même réserve ajoutait quatre-vingts pixels de vide sous le
          formulaire, pour se protéger de quelque chose qui n'y arrive pas. */}
      {/* ═══════════════════════════════════════════════════════════════════
          **UNE SEULE PAGE, CENTRÉE — sa demande du 1ᵉʳ septembre 2026 :**
          *« la page doit remplir tout l'espace, elle n'est pas centrée. Je veux
          qu'une seule page mais centrée, il y a trop de marge en bas et en
          haut, la note vocale est presque coupée tellement elle est haute. »*

          **MESURÉ AVANT DE TOUCHER** (`scripts/capture-fiche-client-hauteur.mts`) :
          la page faisait 933 px pour un écran de 844, dont **272 px de réserve
          en bas** — un `pb-40` ici PLUS un `pb-28` sur le formulaire, cumulés
          sans que rien ne les additionne jamais. La barre d'onglets, elle,
          mesure **48 px**. On réservait donc près de six fois ce qu'il fallait,
          et tout le contenu était poussé vers le haut : d'où le micro « presque
          coupé » et le grand vide sous le bouton.

          **LA HAUTEUR SE CALCULE, elle ne se copie pas — et deux essais l'ont
          appris.** Une hauteur d'écran entière (`100svh`) s'AJOUTE à la réserve
          que le gabarit pose déjà (`main.atlas-contenu`, 68 px) : la page
          faisait alors 912 px pour 844 de fenêtre. Et `min-h-full` ne vaut
          rien du tout — un pourcentage sur un parent qui n'a lui-même qu'un
          `min-height` ne résout pas, si bien que la page cessait de déborder
          mais restait collée en haut, tout le vide en dessous.

          On retire donc la réserve du gabarit à la hauteur d'écran, en lisant
          SA variable : le jour où la barre d'onglets change de taille, ce
          calcul suit tout seul.

          **`my-auto` plutôt que `justify-center`, et ce n'est pas un détail.**
          Un centrage par `justify-content` déborde des DEUX côtés quand le
          contenu dépasse : sur un petit iPhone, le haut de la fiche passerait
          au-dessus du pli, inatteignable même en défilant. Les marges
          automatiques, elles, n'absorbent que la place LIBRE — s'il n'y en a
          pas, elles valent zéro et l'écran se lit normalement depuis le haut.
          ═══════════════════════════════════════════════════════════════════ */}
      <div
        className={enFeuille ? "" : "flex flex-col"}
        style={enFeuille ? undefined : { minHeight: "calc(100svh - var(--atlas-barre))" }}
      >
      <div className={enFeuille ? "" : "my-auto w-full"}>
        {/* Retour discret — même style que la fiche chantier. En feuille il
            referme sans quitter l'accueil ; en page il y revient. Le dessin est
            le même : c'est le même geste pour le patron. */}

        {/* **`items-center` et non plus `items-start`.** Sans le surtitre, le
            bloc de gauche n'a plus qu'une ligne : le micro aligné par le haut
            se posait au-dessus du titre au lieu d'en face. Mesuré à l'écran —
            les deux centres tombent maintenant sur le même pixel. */}
        {/* **UNE RÉSERVE AU-DESSUS DE LA LIGNE — sa remarque du 16 septembre
            2026, capture à l'appui :** *« la note vocale en haut à droite, il
            faut la descendre légèrement, elle est trop haute, limite
            coupée »*.

            **Mesuré avant de toucher** : le rond du micro (44 px) commençait
            au pixel ZÉRO de la feuille, dont le coin est arrondi de 26 px — il
            passait donc réellement sous la courbe. En page, sur un iPhone SE,
            il tombait à 1 px du haut de la fenêtre : le centrage
            (`my-auto`) ne rend rien quand il n'y a plus de place libre, et la
            ligne se recolle alors au bord.

            **La réserve est posée ICI, sur la ligne, et pas sur la feuille** :
            le défaut vivait dans les DEUX visages de cet écran — la feuille de
            l'accueil et la page du retour du devis —, et une réserve mise sur
            la feuille n'en aurait réparé qu'un. Une seule règle, un seul
            endroit (`CLAUDE.md` §4 sexies).

            **Toute la ligne descend, pas le seul micro** : ses trois pièces
            sont alignées sur le même centre depuis le 16 août, et ne bouger
            que le rond les désalignerait. Douze pixels — il a demandé
            « légèrement », et c'est ce qu'il faut pour dégager la courbe du
            coin. `test-micro-fiche-client-degage-e2e` les tient. */}
        <div className="flex items-center justify-between gap-3 px-6 pt-[14px]">
          {/* **Le retour est SUR la ligne du titre, et c'est un chevron nu** —
              22 août 2026, sa maquette codée trait pour trait (`.entete` dans
              `appli/fiche-client-vocale.html`). Il occupait auparavant une
              ligne à lui, dans un rond beige : deux lignes d'en-tête là où sa
              planche n'en veut qu'une, et le titre repoussé d'autant. */}
          {enFeuille ? (
            <button
              type="button"
              onClick={fermerLaFeuille}
              aria-label="Retour à la liste des chantiers"
              data-geste-retour=""
              className="-ml-1 flex h-8 w-6 flex-shrink-0 items-center justify-center"
            >
              <FlecheRetour />
            </button>
          ) : (
            /* **La flèche SORT, elle ne revient jamais sur ses pas** — sa
               correction du 7 septembre 2026. Elle menait au devis quand on en
               venait, et le retour du devis menait ici : les deux se
               pointaient l'une l'autre, sans sortie. Voir
               `src/lib/retour-du-devis.ts`. Revenir au devis reste le
               comportement de l'ENREGISTREMENT, qui, lui, rapporte quelque
               chose. */
            /* **La fiche qui FACTURE repart d'où elle vient : Terminés.**
               Ce n'est pas une supposition — c'est le seul chemin qui mène
               ici : `?facture=1` n'est écrit qu'à un endroit, le bouton doré
               de l'écran Terminés (`ListeTermines.tsx`). La règle générale ne
               peut pas le savoir : `retourDesCoordonnees` rendrait « / »
               faute de provenance, et il se retrouverait à l'accueil après
               avoir appuyé sur retour depuis un écran qu'il vient de quitter. */
            <Link
              href={sortieDeLaPage}
              // Le lien reste un lien — il s'ouvre, se lit et se partage comme
              // avant ; seul l'appui retient la sortie le temps d'enregistrer.
              onClick={(e) => {
                if (!aEnregistrerEnSortant && !enCours) return;
                e.preventDefault();
                void sortirEnEnregistrant(() => router.push(sortieDeLaPage));
              }}
              aria-label={
                pourLeDevis
                  ? libelleRetourDesCoordonnees(reprise?.id ?? "", reprise?.provenance ?? null)
                  : "Retour aux chantiers terminés"
              }
              data-geste-retour=""
              className="-ml-1 flex h-8 w-6 flex-shrink-0 items-center justify-center"
            >
              <FlecheRetour />
            </Link>
          )}
          <div className="flex-shrink-0">
            {/* **« Fiche client », et plus de surtitre du tout.** Sa demande du
                16 août 2026, capture à l'appui : *« Enlève nouveau un chantier
                et remplace par fiche client. »*

                **Le surtitre disparaît avec le mot qui le justifiait.** Il
                portait « Nouveau » — que le titre ne reprend plus — et « Les
                coordonnées » en reprise, écrit la veille pour la seule raison
                que « nouveau » aurait été faux au-dessus d'un chantier ouvert
                trois jours plus tôt. Ce contre-mot n'a plus rien à contrer :
                « Fiche client » est vrai dans les deux cas, à la création
                comme à la reprise. Lui garder une ligne au-dessus obligerait
                à inventer un mot qu'il n'a pas demandé (`CLAUDE.md` §4). */}
            {/* **Le titre ne se brise JAMAIS en deux** — `test-attente-dictee-e2e`
                tient cette promesse, et il l'a fait rougir le 22 août : la
                flèche de retour, ramenée sur cette ligne, lui a pris trente-six
                pixels, et la phrase d'attente de la dictée (190 px, à droite) a
                fini de le casser. Un titre qui se réorganise pendant qu'il
                attend donne l'impression d'un écran qui part en morceaux.
                « Fiche client » est une étiquette, pas du texte : elle garde sa
                largeur, et c'est la phrase qui se replie. */}
            <h1
              className="whitespace-nowrap text-[27px] leading-[1.05]"
              style={{ fontFamily: font.display }}
            >
              Fiche client
            </h1>
          </div>
          {/* Le raccourci pour qui a les mains prises — jamais l'action
              principale de cet écran, d'où le rond discret plutôt qu'un
              bouton.

              **IL EST LÀ AUSSI QUAND ON FACTURE — sa demande du 11 septembre
              2026 :** *« il faut rajouter la petite note vocale comme sur la
              fiche client si on veut dicter les infos de la facture »*.

              Sa planche de la veille disait le contraire — *« on ne dicte pas
              une facture qu'on tape »* —, et le raisonnement qui la suivait
              était juste pour les DEUX AUTRES pièces : l'anneau et les photos
              nourrissent le chiffrage d'un devis, qui n'existe pas ici. Ce
              micro-ci ne nourrit rien : il remplit le nom, le numéro,
              l'e-mail, l'adresse — les mêmes cases, sur le même écran, qu'on
              aille au devis ou à la facture. Il n'avait aucune raison de
              tomber avec les deux autres. */}
          <BoutonDicter dictee={dictee} />
        </div>
        {/* **Ce que la dictée dit, sous le titre et sur une ligne — planche
            « A », 6 décembre 2026.** Dans la colonne du micro, la phrase se
            brisait en deux, écartait le titre et faisait tout descendre ; ici
            elle se lit d'une traite, et le titre reste où il est. */}
        <PhraseDictee dictee={dictee} />

        <form
          // **Le talon du bas n'est pas décoratif** (21 août 2026, vu à la
          // capture) : la barre d'onglets est FIXÉE au bas de l'écran, et sans
          // lui elle coupait l'anneau en deux — le geste principal de l'écran,
          // à moitié sous une barre. Ni les types ni les suites ne voient cela.
          //
          // **2 px entre les blocs, et non 4 — 14 septembre 2026** (jusqu'au
          // 6 décembre : voir plus bas). Sur un
          // petit iPhone (4,7 pouces) cet écran débordait de 17 px : le bas se
          // dérobait sous la barre. Les deux pixels rendus ici, plus vingt pris
          // à la réserve du micro (`globals.css`, `.atlas-dictee`), le font
          // rentrer — sans qu'un mot parte ni qu'une ligne bouge.
          //
          // **Ce que cela ne règle PAS, et il l'a tranché lui-même** : ajoutez
          // l'adresse du client et l'écran redéborde de 66 px, resserré ou non.
          // *« On aura ce problème sur beaucoup d'écrans, on pourra pas
          // satisfaire tout le monde ; faut pas que les caractères soient trop
          // petits sinon c'est illisible, donc ils défileront. »* La règle
          // « une seule page » vaut donc sur SON téléphone ; en dessous, l'écran
          // défile, et c'est un choix, pas un défaut.
          //
          // **UN SEUL RYTHME, 12 px — sa planche « A », 6 décembre 2026**
          // (`appli/soignee/fiche-client-plus-jolie.html`, *« tu peux coder la
          // A »*). Les blocs se touchaient à 2 px et chacun rattrapait l'écart à
          // sa façon : l'œil ne savait plus ce qui allait ensemble. Douze
          // partout, et seuls les ÉCARTS QUI SÉPARENT se creusent : 16 sous la
          // civilité, 18 avant l'envoi et avant la voix. Les cinq pixels sous
          // chaque intitulé le collent à sa case. L'écran s'allonge, et sa règle
          // du 14 septembre (ci-dessus) le permet : en dessous, il défile.
          className="flex flex-col gap-3 px-6 pt-[14px] pb-4"
          onSubmit={(e) => {
            e.preventDefault();
            // « Entrée » fait ce que fait le bouton, et il n'y en a qu'un —
            // celui de la voie qu'on a prise pour arriver ici.
            creerPuisAller(pourLeDevis ? "devis" : "facture");
          }}
        >
          {/* 1 — Nom du client.
              Le champ « Nom du chantier » a été retiré le 2026-08-05, à la
              demande du patron. C'était le seul champ obligatoire, et le seul
              qui lui demandait d'inventer quelque chose : un élagueur ne
              baptise pas ses chantiers, il dit « chez M. Bernard ». Le nom se
              déduit désormais du client, sinon de l'adresse, sinon de la date
              (`src/lib/nom-chantier.ts`). Rien n'est fabriqué : c'est une
              étiquette, pas une donnée sur le chantier. */}
          {/* **La civilité se choisit AU-DESSUS du nom**, comme il l'a demandé
              le 13 août 2026. Seul ce que le nom dit s'allume d'office, à la
              fiche, à « Nouveau devis », au client reconnu, aux coordonnées
              d'un chantier (`ficheAOuvrir`) et pendant qu'il tape le nom
              (`pastilleVue`) : son silence ne devient jamais « Mr »
              (`src/components/atlas/ChoixCivilite.tsx`).

              **Son intitulé part le 21 août 2026** : *« enlève civilité »*,
              puis *« non, remets le Mr et Mme, je voulais juste que tu enlèves
              le TITRE »*. Les deux pastilles se comprennent seules, et c'est
              une ligne de petites capitales de moins en haut de l'écran. */}
          {/* **CE QU'ATLAS A RECONNU** — proposition C, tranchée le 9 septembre
              2026. Deux lignes et un bouton : il ne lui est rien demandé.

              **Rien quand personne n'est reconnu**, et surtout pas « Nouveau
              client » : une ligne qui s'allume à chaque frappe pour dire qu'il
              ne se passe rien est du bruit (`CLAUDE.md` §3), et il taperait
              par-dessus sans la lire. */}
          {reconnu && <FicheReprise lui={reconnu} onRefuser={ceNestPasLui} />}

          <ChoixCivilite valeur={civiliteVue} onChange={(v) => { retouche("civilite"); setCivilite(v); }} sansLegende />

          {/* **Le nom et le numéro sur la MÊME ligne** — sa demande du 21 août
              2026, qu'il avait déjà essayée lui-même en tapant le numéro dans
              la case du nom : *« je pense que ça passe »*.

              Ça passe, à une condition : que le numéro ne se comprime pas. Il
              est donc à largeur FIXE et c'est le nom qui prend ce qui reste —
              un nom trop long se tronque à l'affichage sans rien coûter, un
              numéro tronqué ne se rappelle pas. La largeur est mesurée, pas
              estimée : à 132 px, « 06 79 98 45 14 » perdait son dernier
              chiffre, en silence.

              **Le champ « Téléphone » seul a disparu** dans le même geste : le
              numéro est ici. */}
          {/* **Ces deux-là gardent leur intitulé, et ce n'est pas une exception
              arbitraire : sa planche l'écrit** (`.duo-titres` dans
              `appli/note-vocale-choix.html`). Une case vide de 152 px alignée à
              droite ne dit pas d'elle-même qu'elle attend un numéro, et « Nom du
              client » est la donnée qui crée la fiche. Les quatre autres
              intitulés, eux, sont partis : sa planche les met en `aria-label`. */}
          <div
            aria-hidden="true"
            className={`mt-1 flex items-end gap-[9px] ${libelleCaps}`}
            style={{ color: colors.muted }}
          >
            <span className="min-w-0 flex-1 leading-[1.35]">Nom du client</span>
            <span className="w-[152px] flex-shrink-0 text-right leading-[1.35]">Téléphone</span>
          </div>
          <div className="-mt-1.5 flex gap-[9px]">
            {/* **`flex-1 min-w-0`, et c'est ce qui empêchait l'écran de se
                balader de droite à gauche.** Le nom était `flex-shrink-0` sans
                `flex-1` : il gardait la largeur NATURELLE d'un `<input>` — 273 px
                — et poussait le téléphone de 148 px à 421, soit 31 px hors d'un
                écran qui en fait 390. Le viewport de mise en page s'élargissait
                pour l'accueillir, la barre du bas suivait, et toute la page
                glissait latéralement. Mesuré le 30 août 2026
                (`scripts/capture-dictee-fiche-client.mts`) ; sa maquette, elle,
                l'écrivait juste depuis le début : `.duo .nom{flex:1;min-width:0}`.

                `min-w-0` n'est pas décoratif : sans lui, un élément de flex
                refuse de descendre sous la largeur de son contenu, et le
                `flex-1` ne sert à rien. */}
            <div className="min-w-0 flex-1">
              {/* **Plus de `big`** : sa maquette écrit toutes les cases au même
                  corps (`input{font-size:16px}`), et la case du nom y a donc la
                  même hauteur que celle du téléphone. Le serif de 20 px la
                  faisait dépasser de six pixels — visible à la capture, et
                  c'est ce qu'il montrait du doigt le 22 août. */}
              <Field
                label="Nom du client"
                placeholder="Bernard"
                value={nomClient}
                onChange={setNomClient}
                enFrappe={setNomEnFrappe}
                sansLibelle
              />
            </div>
            <div className="w-[152px] flex-shrink-0">
              <Field
                label="Téléphone"
                placeholder="06 12 34 56 78"
                type="tel"
                value={telephone}
                onChange={(v) => { retouche("telephone"); setTelephone(v); }}
                aLaFrappe={espacerNumero}
                aDroite
                sansLibelle
              />
            </div>
          </div>

          {/* **LA LISTE POUSSE L'ÉCRAN, elle ne le RECOUVRE pas.** Posée
              par-dessus, elle se plaçait exactement sur la case E-mail : un
              doigt qui visait l'e-mail touchait un client. La descendre
              n'ajoute rien à fermer — c'est ce que font déjà les adresses
              proposées (`ChampAdresse`), et c'est pour cela que ce champ-ci n'a
              pas besoin d'un `onBlur` (`scripts/test-valeur-du-champ.ts`). */}
          {propositions.length > 0 && (
            <ClientsProposes liste={propositions} onChoisir={choisirLeClient} />
          )}

          {/* **Entreprise : le SIRET et le n° TVA ; Public : le SIRET et le
              code service, sur une seule rangée** — sa demande du 4 octobre
              2026, les cases de sa fiche (`casesDuClient`), la rangée ouverte
              par le SIRET. À l'étranger, elle ne s'ouvre pas : son n° TVA reste
              sur sa fiche, et le montrer seul ici est un écran à dessiner,
              s'il le veut (`test-repartir-du-client-e2e`). Une rangée
              et non deux : l'écran doit tenir dans une page (sa règle du
              30 août), et il ne grandit que pour eux. Un numéro mal tapé se
              signale sous sa case, par la même lecture que le serveur, qui ne
              l'écrit pas. **À la création seulement** : une reprise ne charge
              pas les numéros de sa fiche (`ChantierRepris`), et des cases vides
              y mentiraient ; ils se corrigent sur sa fiche (« Ses
              coordonnées »). Sous le SIRET tapé, la fiche du registre
              (`RegistreSousLeSiret`, sa planche du 28 décembre 2026). */}
          {cases.siret && (
            <div>
              <div className="flex gap-3">
                <div className={partDuSiret}>
                  <div className={`mb-[5px] ${libelleCaps}`} style={{ color: colors.muted }}>
                    SIRET
                  </div>
                  <Field label="SIRET" placeholder="812 345 678 00021" value={siret} onChange={(v) => { retouche("siret"); taperLeSiret(v); }} sansLibelle />
                </div>
                {cases.numeroTva && (
                  <div className="min-w-0 flex-1">
                    <div className={`mb-[5px] ${libelleCaps}`} style={{ color: colors.muted }}>
                      N° TVA
                    </div>
                    <Field
                      label="N° TVA intracommunautaire"
                      placeholder="FR00812345678"
                      value={numeroTva}
                      onChange={(v) => { retouche("numeroTva"); setNumeroTva(v); }}
                      sansLibelle
                    />
                  </div>
                )}
                {cases.codeService && (
                  <div className="min-w-0 flex-1">
                    <div className={`mb-[5px] ${libelleCaps}`} style={{ color: colors.muted }}>
                      Code service
                    </div>
                    <Field
                      label="Code service"
                      placeholder="Sur la commande"
                      value={codeService}
                      onChange={(v) => { retouche("codeService"); setCodeService(v); }}
                      sansLibelle
                    />
                  </div>
                )}
              </div>
              {cases.numeroTva && <AvisNumeroTva siret={siret} numeroTva={numeroTva} onMettre={(v) => { retouche("numeroTva"); setNumeroTva(v); }} />}
              <RegistreSousLeSiret etat={registre.pour(siret)} civilite={civiliteVue} onAnnuler={registre.annuler} />
            </div>
          )}
          {saisieFausse && (
            <p role="alert" className="-mt-1 text-[12px]" style={{ color: colors.alert }}>
              {saisieFausse}
            </p>
          )}

          {/* ═══════════════════════════════════════════════════════════════
              **LES QUATRE CASES PORTENT DE NOUVEAU LEUR NOM — son choix du
              2 septembre 2026**, planche « A — Épurée »
              (`appli/fiche-client-haut-de-gamme.html`).

              **C'EST UN REVIREMENT, ET IL EST ASSUMÉ.** Les intitulés avaient
              été retirés le 30 août à sa demande : *« je veux que tout tienne
              sur une seule page »*. Deux d'entre eux seulement étaient restés
              (le nom et le numéro), et les deux autres cases ne tenaient qu'à
              leur exemple en gris — qui disparaît à la première touche. Au
              soleil, on ne savait plus laquelle attendait quoi.

              **CE QUI REND SA CONTRAINTE DU 30 AOÛT TENABLE MALGRÉ TOUT :** les
              trente-six pixels des deux libellés sont payés, pas ajoutés —
              vingt-huit rendus par la rangée « + Ajouter une adresse client
              différente », qui remonte au bout de l'intitulé « Chantier », et
              vingt-sept par l'écart des blocs, ramené de 7 à 4 px. L'écran
              reste dans la feuille, et `scripts/capture-fiche-client-hauteur.mts`
              le mesure.
              ═══════════════════════════════════════════════════════════════ */}
          <div>
            <div className={`mb-[5px] ${libelleCaps}`} style={{ color: colors.muted }}>
              E-mail
            </div>
            <Field
              label="E-mail"
              placeholder="bernard@exemple.fr"
              type="email"
              value={email}
              onChange={(v) => { retouche("email"); setEmail(v); }}
              sansLibelle
            />
          </div>

          {/* 6 — Adresse du chantier : facultative, et proposée pendant la
              frappe. Le champ reste libre : un lieu-dit ou un chemin de
              campagne ne figure dans aucune base, et le patron y travaille
              (`src/components/atlas/ChampAdresse.tsx`). */}
          <div>
            {/* **« + CLIENT » VIT AU BOUT DE L'INTITULÉ, plus sur sa propre
                rangée.** C'est là qu'on y pense — en écrivant l'adresse — et
                cela rend vingt-huit pixels à l'écran. Les deux mots ne se
                coupent jamais : « Adresse » et « + Client » tiennent sur une
                ligne à 390 px, là où « Adresse du chantier » et « + Adresse
                client » se brisaient tous les deux (vu à la capture).
                **« Adresse » et non plus « Chantier »** : son choix du
                28 octobre 2026, devant `appli/soignee/creer-un-devis.html`
                (« change juste chantier par adresse »). */}
            <div className="mb-[5px] flex items-baseline justify-between gap-2.5">
              <span className={`whitespace-nowrap ${libelleCaps}`} style={{ color: colors.muted }}>
                Adresse
              </span>
              {!adresseClientVisible && (
                <button
                  type="button"
                  onClick={() => setAdresseClientVisible(true)}
                  data-atlas="adresse-client"
                  className={`whitespace-nowrap ${libelleCaps}`}
                  style={{ color: colors.rust }}
                >
                  + Client
                </button>
              )}
            </div>
            <ChampAdresse
              label="Adresse du chantier"
              placeholder="12 rue des Lilas, Nantes"
              value={adresseChantier}
              onChange={(v) => { retouche("adresse"); setAdresseChantier(v); }}
              sansLibelle
              surPlusieursLignes
            />
          </div>

          {/* 7 — Adresse client, demandée au bout de l'intitulé ci-dessus.
              Elle porte son nom comme les quatre autres : une case sans
              intitulé est exactement ce que cet écran vient de corriger, et
              une exception suffit à défaire la règle. */}
          {adresseClientVisible && (
            <div>
              <div className={`mb-[5px] ${libelleCaps}`} style={{ color: colors.muted }}>
                Client
              </div>
              <ChampAdresse
                label="Adresse du client"
                placeholder="Si différente de l'adresse du chantier"
                value={adresseClient}
                onChange={setAdresseClient}
                sansLibelle
                surPlusieursLignes
              />
            </div>
          )}

          {/* 8 — Les deux actions.

              **Sa demande du 18 août 2026 :** *« supprime "je dicterai" et
              "je l'écris", remplace par un bouton cliquable "je dicte mon
              devis" et un autre "j'écris mon devis", en gardant le chemin »* —
              puis, devant la planche (`appli/deux-boutons-devis.html`) :
              *« la 5, mais sans les flèches »*.

              **Ce que ça change, et qui n'est pas qu'une affaire de dessin.**
              Jusqu'ici il y avait un CHOIX (la bascule) puis une ACTION (le
              bouton) : deux gestes pour qui écrit son devis. Le choix est
              maintenant l'action — un seul geste dans les deux cas.

              **Les deux capsules sont identiques, à dessein.** Il a écarté la
              hiérarchie (une pleine, une cernée) qu'on lui proposait : ici les
              deux chemins se valent. C'est la proposition 5 de la planche.

              **Pas de flèche.** Sa correction, littérale. Le reste de
              l'application en portait encore, et il a fallu qu'il le redise le
              25 août 2026 devant « Créer la facture → » : elles sont parties
              partout ce jour-là, et `scripts/test-aucune-fleche.ts` les
              refuse désormais.

              **« Créer le chantier » a disparu de l'écran, et c'est assumé.**
              C'était le seul endroit qui annonçait la création. Les deux
              boutons créent le chantier avant d'aller où ils disent — sans quoi
              le devis serait orphelin (`creerPuisAller`).

              **Elles ne remplacent pas la porte du tiroir**, sur la fiche
              chantier, et ce n'est pas un doublon : ce sont deux MOMENTS. Ici,
              « je sais déjà que je l'écrirai moi-même » ; là-bas, « j'ai
              commencé, finalement je l'écris ».

              **En reprise, PLUS AUCUNE différence — 17 septembre 2026.** Le
              31 août, tout l'écart avait été supprimé à sa demande sauf un
              bouton « Enregistrer », gardé pour que ce qu'il TAPE sur un
              chantier existant parte quelque part. Il l'a refusé devant
              l'écran : *« normalement il y a la note vocale et en dessous il
              propose d'écrire le devis à la main, et là y'a marqué
              enregistrer »*. « Je rédige à la main » enregistre AUSSI ce qui
              est tapé (`creerPuisAller`, chemin `reprise`) : rien n'est perdu,
              et il n'y a plus qu'une fiche client. */}
          {/* **Le canal d'envoi vit SOUS l'adresse depuis le 21 août 2026** —
              sa place, choisie par lui : *« comment lui envoyer son devis, tu
              le mets sous l'adresse »*. Il n'apparaît toujours qu'une fois une
              coordonnée saisie : poser la question avant serait sans objet. */}
          {/* **Il ne s'efface plus faute de coordonnée** — 22 août 2026. Sa
              maquette le montre en permanence, et son absence sur un écran
              neuf faisait bouger toute la page dès la première touche du
              numéro. Les deux capsules restent inertes tant qu'il n'y a rien
              pour envoyer : proposer un canal sans coordonnée est sans objet,
              le masquer laisse chercher pourquoi le choix a disparu. */}
          {/* ═══ L'ENVOI EST UN RÉGLAGE, PAS UNE ACTION — planche « A — Épurée »
              ═══════════════════════════════════════════════════════════════
              **Son choix du 2 septembre 2026, appliqué le 4.** La planche
              l'écrit en une phrase : *« l'envoi n'est plus une action : c'est un
              réglage. Il en prend la forme — une ligne, deux mots — et rend
              40 px à l'anneau. »*

              Deux capsules pleine largeur se lisaient comme des boutons
              d'envoi ; elles ne disent que par où le devis partira. Le libellé
              « ENVOI » les nomme, et le canal retenu porte un trait d'or sous
              son mot.

              **Le filet du dessus vient avec** : c'est lui qui sépare les
              coordonnées de ce réglage, et il est dans la planche
              (`.b-envoi{border-top}`). Il n'existe pas comme élément à part —
              le poser séparément ferait deux séparateurs pour une couture. */}
          <fieldset
            aria-label="Comment lui envoyer son devis ?"
            data-atlas="envoi-canal"
            className="mt-1.5 flex min-h-[34px] items-center justify-between gap-3 pt-2"
            style={{ borderTop: `1px solid ${colors.lineSoft}` }}
          >
            <span className={libelleCaps} style={{ color: colors.muted }}>
              Envoi
            </span>
            {/* WhatsApp après l'e-mail, comme sa planche du 15 décembre 2026
                (`appli/envoyer-par-whatsapp.html`) : il écrit au numéro. */}
            <span className="flex gap-1">
              {CANAUX.map((c) => (
                <ChoixCanal
                  key={c}
                  canal={c}
                  apparence="reglage"
                  libelle={NOM_DU_CANAL[c]}
                  actif={canal === c}
                  disponible={parTelephone(c) ? aTelephone : aEmail}
                  onClick={() => setCanalChoisi(c)}
                />
              ))}
            </span>
          </fieldset>

          {/* **LES PHOTOS ET L'ANNEAU, sur la fiche client — 21 août 2026.**

              Sa demande, capture à l'appui : *« tu vas m'ajouter la possibilité
              de mettre des photos exactement comme il y a sur la page d'après.
              Ensuite, avant les deux touches, le bouton de la note vocale qui
              se trouve sur la page d'après. On appuie, on dicte les tâches à
              effectuer, celles qu'on voit tout de suite avec le client. »*

              **Les deux pièces sont celles de la fiche chantier**, pas des
              copies : `Pellicule` et `AnneauNoteVocale`, aux mêmes fichiers.
              Deux dessins du même geste se liraient comme deux fonctions
              différentes — et le second aurait divergé au premier ajustement
              (`CLAUDE.md` §3).

              **Elles fonctionnent AVANT que le chantier existe** : c'est le
              geste qui le crée (`assurerChantier`). L'ordre est celui de sa
              maquette (`appli/fiche-client-vocale.html`), qu'il a demandé de
              coder trait pour trait : photos, puis anneau, puis le devis.

              **ET ELLES SONT LÀ EN REPRISE AUSSI — 31 août 2026.** Sa demande,
              deux captures à l'appui : *« lorsque je fais retour j'arrive sur la
              page 1re photo alors que je veux arriver sur la 2e. Je sais pas
              d'où sort la 1re photo ? Si elle sert à rien il faut la
              supprimer. »* La première était CET écran privé de ses photos et de
              son anneau ; la seconde, le même écran entier. Il n'y a donc plus
              qu'une fiche client, et c'est la bonne — deux versions du même
              écran se lisaient comme deux écrans, dont un amputé sans raison
              visible.

              Ce que la reprise change, et rien d'autre : les pièces partent de
              ce que le chantier porte DÉJÀ. Les nourrir de vide afficherait une
              pellicule vide sur un chantier photographié, et il croirait ses
              photos perdues. */}
          {/* **Le carré de photo cesse d'être orphelin.** Il flottait seul,
              en pointillé doré, sans un mot — le seul objet « brouillon » d'un
              écran par ailleurs net. Son intitulé le fait rentrer dans le
              rythme des quatre cases au-dessus. */}
          {/* **Rien de tout cela quand on vient FACTURER — 10 septembre 2026.**
              Les photos, l'anneau et la chaîne du devis ne sont pas des
              agréments : ils nourrissent le CHIFFRAGE, et une facture directe
              n'en a pas. Les laisser aurait posé sur l'écran trois gestes dont
              aucun n'aboutit à quoi que ce soit ici — le pire des ornements,
              celui qui a l'air de faire quelque chose. */}
          {pourLeDevis && (
          <div aria-label="Photos du chantier" role="group" className="-mt-1">
            <div className={`mb-[5px] ${libelleCaps}`} style={{ color: colors.muted }}>
              Photos
            </div>
            <Pellicule
              chantierId={reprise?.id ?? chantierCree}
              assurerChantier={assurerChantier}
              initiales={reprise?.photos ?? []}
            />
          </div>
          )}

          {/* ─── CE QU'ON AVAIT FAIT LA DERNIÈRE FOIS — 8 septembre 2026 ─────
              Sa règle, dans ses mots : *« si ce n'est pas le premier devis les
              anciennes photos peuvent apparaître à l'écran mais sans s'inscrire
              de nouveau, juste pour voir ce qu'on avait fait la dernière fois.
              […] Si il valide sans les avoir resélectionnées elles ne doivent
              pas apparaître dans la fiche d'intervention pour le salarié. »*

              **Éteintes tant qu'elles ne sont pas cochées, et c'est le sens du
              geste** : ce ne sont pas les photos de CE chantier. Les afficher
              pleines les ferait passer pour des pièces du dossier, et le salarié
              recevrait des images d'un chantier qu'il n'a pas fait.

              **Rien quand il n'y en a pas** — un titre « La dernière fois »
              au-dessus du vide sur le premier chantier d'un client serait du
              bruit (`CLAUDE.md` §3). */}
          {pourLeDevis && (depuisClient?.anciennesPhotos.length ?? 0) > 0 && (
            <div role="group" aria-label="Les photos de la dernière fois">
              <div className={`mb-[5px] ${libelleCaps}`} style={{ color: colors.muted }}>
                La dernière fois
              </div>
              <div className="flex flex-wrap gap-[9px]">
                {depuisClient!.anciennesPhotos.map((photo) => {
                  const cochee = photosReprises.has(photo.id);
                  return (
                    <button
                      key={photo.id}
                      type="button"
                      aria-pressed={cochee}
                      aria-label={`Reprendre une photo de ${photo.chantierNom}`}
                      onClick={() =>
                        setPhotosReprises((avant) => {
                          const apres = new Set(avant);
                          if (apres.has(photo.id)) apres.delete(photo.id);
                          else apres.add(photo.id);
                          return apres;
                        })
                      }
                      className="relative h-[62px] w-[62px] overflow-hidden rounded-[11px]"
                      style={{
                        opacity: cochee ? 1 : 0.42,
                        // **Le liseré d'or, pas un fond teinté.** Sur les deux
                        // chartes sombres, un fond pâle poserait un pavé blanc
                        // au milieu de l'écran ; l'or, lui, tient sur les huit
                        // (`CLAUDE.md` §3).
                        boxShadow: cochee
                          ? `inset 0 0 0 2px ${colors.or}`
                          : `inset 0 0 0 1px ${colors.line}`,
                      }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`/api/fichiers/${photo.storageKey}`}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* **UN SEUL VISAGE, AUX DEUX VISITES — sa remarque du 5 septembre
              2026** (le détail est sur `aUneNote`, plus haut). Cet écran ne
              passe donc JAMAIS de note à l'anneau : le lecteur — l'anneau
              creux, son glisseur « Retirer », son chrono — reste sur la fiche
              du chantier, qui est faite pour relire. Ici, on dicte.

              **Et il est là dans tous les cas**, y compris quand l'audio a été
              purgé après transcription : l'ancienne garde faisait disparaître
              l'anneau entier de la fiche au bout de quelques jours, sans que
              rien ne le dise. */}
          {pourLeDevis && (
          <div className="mt-1.5">
            {/* **CE QUE LE MICRO PRODUIT, DIT AU-DESSUS — « la A », sa réponse
                du 3 octobre 2026** (`appli/dicter-le-devis-dire-ce-que-ca-fait.html`).
                Sa remarque : *« on comprend pas que la note vocale permet de
                rédiger le devis par la voix »*. Seul l'indice gris de 11 px
                parlait, et il disait « décrivez le chantier », pas « devis ».

                **Un libellé, pas une phrase** : la voix de « Photos » et de
                « La dernière fois » juste au-dessus, donc une section de plus
                dans le même rythme. Il reste pendant la dictée, parce qu'il
                nomme l'objet ; c'est l'indice qui s'efface.

                **Ici, et pas dans `AnneauNoteVocale`** : c'est la fiche client
                qui prête à confusion, avec son second micro en tête qui, lui,
                remplit les coordonnées (`DicterCoordonnees`). */}
            <p
              className={`mb-2 text-center ${libelleCaps}`}
              style={{ color: colors.muted }}
              data-atlas="devis-a-la-voix"
            >
              Devis à la voix
            </p>
            <AnneauNoteVocale
              chantierId={reprise?.id ?? chantierCree}
              assurerChantier={assurerChantier}
              refusAvantDeDicter={saisieFausse}
              onDicte={() => setDicteeFaite(true)}
              onDictee={setDicteeEnCours}
              // **L'invite se tait devant une dictée déjà faite.** Dès que la
              // note est partie, la chaîne du devis démarre seule (`auto`,
              // plus bas) ; et sur un chantier qui porte DÉJÀ sa note,
              // « Appuyez et décrivez le chantier » inviterait à recouvrir ce
              // qu'il a dicté — c'est sa règle du 1ᵉʳ septembre 2026, appliquée
              // au même endroit pour la même raison. L'objet, lui, ne bouge
              // pas : il reste appuyable, et une seconde dictée remplace la
              // première, en le disant (`DevisDepuisDictee`, cas « conflit »).
              preparationEnCours={porteUneNote}
              atlasTravaille={atlasTravaille}
            />
          </div>
          )}

          {/* **L'AVION FAIT TOUT : envoyer, préparer, arriver sur le devis.**
              Sa demande du 30 août 2026 : *« appuyer sur la flèche pour envoyer
              de suite la transcription et arriver sur la page du devis comme
              c'est déjà le cas »*.

              Il n'y a donc plus de « Mon devis » à toucher après coup : dès que
              la note est partie, la chaîne démarre seule (`auto`) et le chemin
              se fait (`surLeDevis={false}`). Ce composant ne rend plus alors que
              ce qui se PASSE — le travail en cours, l'arrêt d'avant-chiffrage,
              ou ce qui a échoué. */}
          {dicteeFaite && (reprise?.id ?? chantierCree) && (
            <div>
              <DevisDepuisDictee
                chantierId={(reprise?.id ?? chantierCree)!}
                transcriptionDisponible
                auto
                surLeDevis={false}
                onTravail={setAtlasTravaille}
                // L'échec clôt la dictée : « Je rédige à la main » revient
                // sous « Réessayer », et se recache pendant que la
                // préparation relancée travaille (`atlasTravaille`).
                onEchec={() => setDicteeEnCours(false)}
              />
            </div>
          )}

          <div className="mt-0.5 flex flex-col gap-3">
            {!pourLeDevis ? (
              /* **« Faire la facture » — le geste de sa planche, et il est
                 PRINCIPAL.** Sur la fiche d'un devis, le bouton est secondaire
                 parce que la voie recommandée est la note vocale juste
                 au-dessus. Ici il n'y a pas d'autre voie : le secondariser
                 laisserait un écran dont l'unique issue a l'air d'un repli. */
              <PrimaryButton
                disabled={!peutCreer}
                onClick={() => creerPuisAller("facture")}
                repere="action-facture-directe"
              >
                {enCoursVers === "facture" ? "Préparation…" : "Faire la facture"}
              </PrimaryButton>
            ) : (
              /* **UN SEUL bouton — sa demande du 21 août 2026** : *« garde un
                 seul bouton, garde je rédige mon devis »*.

                 « Je dicte mon devis » n'a plus d'objet : la dictée se fait
                 ICI, à l'anneau, sans quitter l'écran. Deux façons de dicter
                 côte à côte se liraient comme deux fonctions différentes, et il
                 faudrait choisir laquelle toucher avant de savoir ce qu'on va
                 dire. */
              /* **SECONDAIRE, ET IL S'EFFACE PENDANT QU'ON DICTE.** Ses deux
                 demandes du 30 août 2026 : *« ça doit être un bouton
                 secondaire, car l'idée c'est qu'il utilise en priorité la note
                 vocale »*, et *« lorsque l'utilisateur clique sur le bouton de
                 la note vocale, le bouton "Je rédige à la main" disparaît pour
                 ne plus avoir de confusion possible »*.

                 **Il DISPARAÎT, il ne se grise pas** : un bouton éteint reste
                 un bouton — on l'appuie, il ne répond pas, et l'on croit
                 l'écran cassé.

                 **SA PLACE, ELLE, RESTE — mesuré le 1er novembre 2026.** On le
                 croyait sans effet au-dessus, puisqu'il est le dernier de la
                 page. Faux : la page passait alors sous la hauteur de l'écran,
                 la fiche se redistribuait, et le micro descendait de 3,6 px à
                 l'instant même où l'on appuie. Avec la dictée B, l'avion se
                 pose à la place exacte du micro (`test-anneau-dictee-e2e`) :
                 rien ne doit bouger sous le doigt. Invisible, hors du parcours
                 au clavier et des lecteurs d'écran, il garde sa hauteur.

                 **66 % de large** — sa proposition 4, choisie sur planche parmi
                 quatre (`appli/note-vocale-choix.html`). */
              <div className={cacherLaMain ? "invisible" : undefined} aria-hidden={cacherLaMain || undefined} inert={cacherLaMain || undefined}>
                <PrimaryButton
                  disabled={!peutCreer || cacherLaMain}
                  onClick={() => creerPuisAller("devis")}
                  repere="action-ecrire"
                  pleineLargeur
                  secondaire
                  part="66%"
                >
                  {enCoursVers === "devis" ? (reprise ? "Enregistrement…" : "Création…") : "Je rédige à la main"}
                </PrimaryButton>
              </div>
            )}
          </div>
          {/* **Cette ligne ne parle plus que quand il y a quelque chose à dire.**
              Elle portait aussi, en permanence, « Le nom crée la fiche du
              client. Le reste se corrige ensuite, sur le devis. » — retirée le
              11 août 2026 à la demande du patron : l'écran est plus net sans
              elle, et il connaît son application.

              Ce qu'elle disait reste vrai et n'est écrit nulle part ailleurs à
              l'écran : **c'est le NOM qui crée la fiche client**. Sans lui,
              aucun client n'est rattaché, et le devis n'offre pas d'en ajouter
              un après coup. Si ce cas devait un jour se voir, c'est sur l'écran
              du devis qu'il faudrait le dire — pas en remettant une phrase
              permanente ici.

              **Sa place n'est plus réservée, depuis le 30 août 2026.** Elle
              l'était pour qu'une erreur ne fasse pas sauter la mise en page
              sous le doigt qui vient d'appuyer — mais cette ligne est la
              DERNIÈRE de l'écran : rien ne la suit, donc rien ne bouge quand
              elle paraît. Dix-neuf pixels de vide permanents au bas d'un écran
              qui doit tenir dans la feuille (`CLAUDE.md` §5, sa demande du
              30 août) sont un prix payé pour une protection qui ne protège
              rien. */}
          <p
            className="text-center text-[13px] empty:hidden"
            style={{ color: colors.alert }}
            role="alert"
            aria-live="polite"
          >
            {erreur}
          </p>
        </form>
      </div>
      </div>
    </div>
  );
}

/**
 * **Ce qui vivait ici jusqu'au 18 août 2026 : la bascule, et le bouton dont le
 * libellé la suivait.**
 *
 * `BasculePorte` — deux mots en serif, un filet d'or qui glissait de l'un à
 * l'autre — et `LibelleDeLaPorte`, qui gardait les deux libellés superposés
 * dans le bouton, l'un à `opacity:0`, pour que sa largeur ne saute pas au
 * moment du choix. Les deux ont été retirés d'un bloc : deux boutons portent
 * désormais chacun leur destination, et il n'y a plus de choix à refléter.
 *
 * **Rien n'en est gardé « au cas où ».** Un dessin que plus rien n'emploie
 * finit repris au hasard par un écran futur — c'est la raison qui avait déjà
 * fait supprimer la variante « plaque » du bouton principal le 11 août.
 * L'historique les garde ; le code, non.
 */

// Un canal sans sa coordonnée est proposé mais inerte : le masquer laisserait
// le patron chercher pourquoi le choix qu'il attend n'est pas là.

function Field({
  label,
  placeholder,
  type = "text",
  big = false,
  value,
  onChange,
  required = false,
  aLaFrappe,
  aDroite = false,
  sansLibelle = false,
  enFrappe,
}: {
  label: string;
  placeholder: string;
  type?: string;
  big?: boolean;
  value?: string;
  onChange?: (v: string) => void;
  required?: boolean;
  /**
   * Remet en forme ce qui est tapé, à mesure — et rend où reposer le curseur.
   *
   * **Le curseur fait partie de la règle, il n'est pas un détail.** Sans lui,
   * corriger un chiffre au milieu d'un numéro renverrait le curseur au bout à
   * chaque touche, et la correction deviendrait impossible. La règle elle-même
   * vit hors de cet écran (`src/lib/numero-telephone.ts`), qui l'éprouve sans
   * navigateur.
   */
  aLaFrappe?: (brut: string, curseur: number) => { valeur: string; curseur: number };
  /** Le numéro se lit aligné à droite, contre le nom qui le précède. */
  aDroite?: boolean;
  /**
   * L'étiquette ne se DESSINE plus — elle reste en `aria-label`.
   *
   * **Sa demande du 30 août 2026 :** *« je veux que tout tienne sur une seule
   * page, qu'on n'ait pas à scroller pour voir les infos en bas »*. Chaque
   * intitulé en petites capitales coûte vingt-sept pixels avec son interligne,
   * et la fiche en portait six : cent soixante-deux pixels pour redire ce que
   * la case montre déjà — exactement les « phrases inutiles qui expliquent »
   * du 25 août (`CLAUDE.md` §3).
   *
   * **Le nom ne disparaît pas pour autant** : il passe en `aria-label`. Le
   * retirer vraiment fermerait l'écran à qui l'écoute — et sur cette fiche,
   * deux champs gardent en plus leur titre DESSINÉ, parce que sa planche les y
   * met (`.duo-titres`) : une case vide alignée à droite ne dit pas d'elle-même
   * qu'elle attend un numéro.
   */
  sansLibelle?: boolean;
  /** Dit quand la case est sous ses doigts, et quand il la quitte. */
  enFrappe?: (dedans: boolean) => void;
}) {
  const champ = useRef<HTMLInputElement>(null);

  function saisie(e: React.ChangeEvent<HTMLInputElement>) {
    if (!onChange) return;
    if (!aLaFrappe) {
      onChange(e.target.value);
      return;
    }
    const { valeur, curseur } = aLaFrappe(e.target.value, e.target.selectionStart ?? e.target.value.length);
    onChange(valeur);
    // **Après le rendu, sinon React repose le curseur à la fin.** La valeur
    // affichée vient de l'état ; tant qu'il n'est pas rendu, écrire la sélection
    // n'a aucun effet visible.
    requestAnimationFrame(() => champ.current?.setSelectionRange(curseur, curseur));
  }

  return (
    <label className={sansLibelle ? "block" : "flex flex-col gap-1.5"}>
      {!sansLibelle && (
        <span className={smallCaps} style={{ color: colors.muted }}>
          {label}
        </span>
      )}
      <input
        ref={champ}
        type={type}
        placeholder={placeholder}
        value={value}
        onChange={onChange ? saisie : undefined}
        onFocus={enFrappe && (() => enFrappe(true))}
        onBlur={enFrappe && (() => enFrappe(false))}
        aria-label={sansLibelle ? label : undefined}
        aria-required={required || undefined}
        // La case vient de `.atlas-case` (`globals.css`) — « la carte douce »,
        // son choix du 21 août 2026. Ne reste ici que ce qui distingue CE
        // champ : la police et la taille du nom, plus grandes que le reste.
        className="atlas-case"
        style={{
          fontFamily: big ? font.display : font.body,
          ...(big ? { fontSize: "20px" } : null),
          ...(aDroite ? { textAlign: "right" as const, fontVariantNumeric: "tabular-nums" } : null),
        }}
      />
    </label>
  );
}

function FlecheRetour() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={colors.rust} strokeWidth="2.4">
      <path d="M15 5l-7 7 7 7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * CEUX QU'ATLAS PROPOSE — sa demande du 20 septembre 2026, capture de sa fiche
 * client à l'appui : *« je tape le prénom d'un client qui existe, il ne me le
 * reconnaît pas ; il doit me le proposer et remplir le champ direct »*.
 *
 * ───────────────────────────────────────────────────────────────────────────
 * **Pourquoi une LISTE là où la reconnaissance se tait.** Poser, c'est écrire
 * le numéro d'un homme sur la fiche d'un autre avant qu'il ait fini sa
 * phrase — il ne le relira pas, c'est pour ne pas retaper qu'il a demandé cet
 * écran. Proposer attend son doigt : quatre Martins peuvent se montrer, et
 * c'est lui qui tranche (`src/lib/rapprochement-client.ts`).
 *
 * **La même allure que les adresses proposées** (`ChampAdresse`), et ce n'est
 * pas une coquetterie : c'est le geste qu'il connaît depuis le 7 août 2026 —
 * on tape, une liste descend, on touche, la case se remplit.
 *
 * **La seconde ligne le DISTINGUE**, comme sur la fiche reprise : « Repris de
 * sa fiche » tout seul ne disait pas LEQUEL de ses quatre Martins
 * (sa remarque du 3 septembre 2026). Le lieu manque parfois, et rien n'est
 * inventé pour combler (`CLAUDE.md` §4).
 */
function ClientsProposes({
  liste,
  onChoisir,
}: {
  liste: ClientReconnu[];
  onChoisir: (lui: ClientReconnu) => void;
}) {
  return (
    <ul
      role="listbox"
      aria-label="Clients proposés"
      data-atlas="clients-proposes"
      // `z-40` : la couche au-dessus de la bulle de l'assistant, fixée en bas
      // à droite (`AssistantSidebar.tsx`). Un élément dans le flux se fait
      // recouvrir par un élément fixé — le doigt toucherait alors la bulle au
      // lieu du client, défaut déjà payé sur les adresses proposées.
      className="relative z-40 -mt-1 overflow-hidden rounded-[4px]"
      style={{ backgroundColor: colors.card, border: `1px solid ${colors.rustTint}` }}
    >
      {liste.map((lui) => {
        const lieu = villeDe(lui.adresse);
        const chantiers = `${lui.chantiers} chantier${lui.chantiers > 1 ? "s" : ""}`;
        return (
          <li key={lui.id} role="option" aria-selected={false}>
            {/* `onMouseDown` plutôt que `onClick` : la case perd le focus avant
                qu'un clic n'aboutisse, la liste se fermerait sous le doigt et le
                choix serait perdu une fois sur deux. */}
            <button
              type="button"
              data-atlas="client-propose"
              onMouseDown={(e) => {
                e.preventDefault();
                onChoisir(lui);
              }}
              // 48 px de haut : une ligne plus fine se touche mal sur un
              // téléphone tenu d'une main, et il s'en sert dehors.
              className="w-full px-4 py-3 text-left"
              style={{ minHeight: 48, color: colors.ink }}
            >
              <span className="block text-[15px] leading-snug">{lui.nom}</span>
              <span className="block text-[12px]" style={{ color: colors.muted }}>
                {lieu ? `${lieu}, ${chantiers}` : chantiers}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * « Repris de sa fiche » — ce qu'Atlas dit quand il a reconnu quelqu'un.
 *
 * ───────────────────────────────────────────────────────────────────────────
 * **CE QUI LE DISTINGUE COMPTE AUTANT QUE SON NOM.** Sa remarque du
 * 3 septembre 2026 : *« j'ai vingt et un clients, dont QUATRE qui s'appellent
 * Martins »*. « Repris de sa fiche » tout seul ne lui dit pas LEQUEL. La
 * seconde ligne porte donc son lieu et ses chantiers — c'est ce qui se
 * reconnaît d'un coup d'œil, et c'est ce que la planche montrait.
 *
 * **Le lieu manque parfois**, et rien n'est inventé pour combler : la ligne se
 * réduit alors aux chantiers (`CLAUDE.md` §4).
 */
function FicheReprise({ lui, onRefuser }: { lui: ClientReconnu; onRefuser: () => void }) {
  const lieu = villeDe(lui.adresse);
  const chantiers = `${lui.chantiers} chantier${lui.chantiers > 1 ? "s" : ""}`;

  return (
    <div
      className="mb-4 flex items-start gap-3 rounded-[14px] px-3.5 py-3"
      style={{ backgroundColor: colors.rustTint }}
      data-atlas="client-reconnu"
    >
      <span
        aria-hidden="true"
        className="mt-[2px] flex h-[19px] w-[19px] flex-none items-center justify-center rounded-full"
        style={{ backgroundColor: colors.plein, color: surPlein }}
      >
        <svg width="11" height="11" viewBox="0 0 12 12" fill="none">
          <path
            d="M2 6.3 4.7 9 10 3"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[14.5px] leading-[1.35]">Repris de sa fiche</span>
        <span className="mt-[2px] block text-[12.5px] leading-[1.45]" style={{ color: colors.muted }}>
          {lieu ? `${lieu}, ${chantiers}` : chantiers}
        </span>
        {/* **Le seul geste de tout l'écran**, et il ne se grise jamais : un
            bouton grisé se touche quand même, et son silence se lit comme une
            panne. Quand personne n'est reconnu, c'est le bandeau ENTIER qui
            n'existe pas. */}
        <button
          type="button"
          onClick={onRefuser}
          data-atlas="ce-n-est-pas-lui"
          className="mt-[7px] text-[13px] underline underline-offset-2"
          style={{ color: colors.orTexte }}
        >
          Ce n&apos;est pas lui
        </button>
      </span>
    </div>
  );
}

/**
 * La ville d'une adresse, pour la reconnaître à l'œil.
 *
 * Le dernier morceau après la virgule : « 12 rue des Lilas, Saint-Marc » rend
 * « Saint-Marc ». Sans virgule, on ne devine pas — on rend rien plutôt que de
 * couper un nom de rue en deux et d'afficher « des Lilas ».
 */
function villeDe(adresse: string | null): string {
  if (!adresse) return "";
  const bouts = adresse.split(",").map((b) => b.trim()).filter(Boolean);
  return bouts.length > 1 ? bouts[bouts.length - 1] : "";
}
