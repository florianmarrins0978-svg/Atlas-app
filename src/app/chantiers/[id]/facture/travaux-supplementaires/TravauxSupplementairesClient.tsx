"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import EnTeteEcran from "@/components/atlas/EnTeteEcran";
import PrimaryButton from "@/components/atlas/PrimaryButton";
import PastilleAjout from "@/components/atlas/PastilleAjout";
import NumeroDeDocument from "@/components/atlas/NumeroDeDocument";
import CroixDeLaLigne from "@/components/atlas/CroixDeLaLigne";
import TiroirDesRetires from "@/components/atlas/TiroirDesRetires";
import { useRetraits } from "@/components/atlas/useRetraits";
import { dessinDuGlisse, useGlisserLesLignes } from "@/components/atlas/useGlisserLesLignes";
import { arrivee, useArrivee } from "@/components/atlas/useArrivee";
import {
  categoriesPendantLeGlisse,
  placeSurLaFacture,
  poserLaLigneSurLaFacture,
  type PlaceDansLeDevis,
} from "@/lib/glisser-une-ligne";
import { colors, font, smallCaps, voile } from "@/lib/design-tokens";
import { avecCivilite, type CiviliteClient } from "@/lib/civilite";
import { ligneAttendSonPrix } from "@/lib/preparation-devis";
import { casesRemisesSurLaBase, ligneEnCases } from "@/lib/cases-de-ligne";
import {
  CASES_DE_LA_LIGNE_OUVERTE,
  LIGNE_OUVERTE,
  estLigneOuverte,
  laLigneVide,
  ligneOuverteAEcrire,
  ligneOuverteAPoserSurLaFacture,
  refusDeLaLigneOuverte,
} from "@/lib/ligne-ouverte-devis";
import {
  lignesParCategorie,
  tauxDeLaLigne,
  tauxLisible,
  tauxTvaValide,
  totauxAvecReduction,
} from "@/lib/reduction-devis";
import { lignesDeLaPiece } from "@/lib/franchise-tva";
import {
  Cellule,
  ChampNu,
  ChiffreSaisi,
  Colonne,
} from "../../devis-complet/ChampsDuDevis";
import { REFERENCE_AU_PLUS } from "@/lib/prix-achat";
import { DescriptionMiseEnForme } from "../../devis-complet/DescriptionMiseEnForme";
import ChampUnite from "../../devis-complet/ChampUnite";
import {
  ajouterLigneDeFactureAction,
  majLigneDeFactureAction,
  majReductionFactureAction,
  retirerLignesDeFactureAction,
  lierEnForfaitFactureAction,
  delierLeForfaitFactureAction,
  glisserLigneDeFactureAction,
} from "../actions";
import { BarreDuForfait, RondDuForfait } from "@/components/atlas/ChoixDuForfait";
import { seDelieSurLaFacture } from "@/lib/lier-en-forfait";
import type { LignesDeFactureApresLeForfait } from "@/server/repositories/factures";
import { FeuilleDeLaRemise, LigneRemise } from "@/components/atlas/Remise";
import FeuilleDeLaTva from "@/components/atlas/FeuilleDeLaTva";
import ChampChiffre from "@/components/atlas/ChampChiffre";
import FeuilleMainDoeuvre from "@/components/atlas/FeuilleMainDoeuvre";
import type { ChoixDeMainOeuvre, DonneesMainOeuvre } from "@/lib/feuille-main-oeuvre";
import { useEcrituresALaSuite } from "@/components/atlas/useEcrituresALaSuite";
import { montantDeLaLigne } from "@/lib/montant-de-ligne";
// Le formateur du dépôt, au lieu de la copie qui vivait ici : deux façons
// d'écrire un euro finissent par s'écrire différemment (`CLAUDE.md` §3).
import { enEuros } from "@/lib/euros";
import { chiffreLisible } from "@/lib/chiffre-saisi";
import { ligneDuDevis } from "@/lib/bloc-de-la-ligne";
import LigneMainDoeuvre from "../../devis-complet/LigneMainDoeuvre";
import ReglementsRecus from "../ReglementsRecus";
import { ajouterMainDoeuvreDeFactureAction, majMainDoeuvreFactureAction } from "../actions";
import type { PromesseDuDevis } from "@/lib/acomptes-facture";
import type { ReglementEnregistre } from "@/server/repositories/paiements-facture";

/**
 * ─── LA FEUILLE OÙ IL SAISIT SES LIGNES ────────────────────────────────────
 *
 * Sa demande du 9 septembre 2026 : les travaux en plus, sous le devis, sur une
 * seule facture.
 *
 * ─── TOUTE LIGNE SE CORRIGE AVANT L'ENVOI — 17 décembre 2026 ──────────────
 *
 * *« Ce que je veux, c'est que avant d'envoyer la facture, je puisse supprimer
 * des lignes si je le souhaite et je puisse modifier le prix des lignes si je
 * le souhaite. Et qu'en fonction de si je supprime une ligne ou si je modifie
 * le prix, que le total bouge en conséquence. »* Elle remplace sa règle du
 * 9 septembre (*« le reste, impossible de les modifier »*) : les lignes du
 * devis étaient du texte, ce sont les mêmes cases que les travaux en plus, et
 * chaque ligne a la croix du devis, avec son tiroir et son « Annuler ». Elles
 * restent dans leur bloc, « Le devis », à leur place.
 *
 * ─── LE MÊME ÉCRAN SERT LES FACTURES SANS DEVIS — 10 septembre 2026 ────────
 *
 * *« Il faut que l'on puisse facturer sans avoir besoin de passer par la case
 * devis. »* Sa planche le dit d'un mot : **l'écran « Travaux en plus » EST cet
 * éditeur**, et il sert ici sans le mot. Un second écran de saisie aurait
 * recopié les champs du devis, le calcul des blocs, les totaux et la grammaire
 * de la TVA — et le premier ajustement ne serait allé que sur l'un des deux.
 *
 * **Ce qui change quand il n'y a pas de devis, et rien d'autre :** il n'y a
 * pas de bloc « Le devis », la catégorie ne s'appelle plus « travaux
 * supplémentaires » (supplémentaires à quoi ?), et le titre dit « Facture ».
 * Les gestes, eux, sont exactement les mêmes.
 *
 * **Les champs de la catégorie sont CEUX DU DEVIS**, importés et non recopiés
 * (`ChampsDuDevis`) : deux façons de saisir un prix auraient divergé au premier
 * ajustement, et c'est le même geste pour le patron.
 */

type LigneEcran = {
  id: string;
  libelle: string;
  /** Sa mise en forme (migration 0220) : venue du devis, ou posée ici au bandeau sur un travail en plus. */
  miseEnForme?: unknown;
  quantite: string;
  /** Après Qté, comme sur le devis et sur le papier (0092) — « ml », « m³ »… */
  unite: string | null;
  /** La référence de l'article (migration 0278), descendue du devis ou tapée dans sa case. */
  reference?: string | null;
  prixUnitaire: string;
  montant: string;
  tauxTva: string | null;
  supplement: boolean;
  /** Un forfait qui se délie (migration 0229) : « Délier » s'écrit sous sa description. */
  forfait?: boolean;
};

/**
 * Ce que la ligne pèse — **la règle du serveur, appelée pour de bon**.
 *
 * Elle était recopiée ici, sous un commentaire qui affirmait le contraire :
 * *« la même règle qu'au serveur, jamais une seconde »*. C'était la troisième
 * écriture de la même multiplication (13 septembre 2026), et c'est un contrôle
 * qui l'a trouvée, pas une relecture.
 */
const montantDe = (l: { quantite: string; prixUnitaire: string }) =>
  montantDeLaLigne(l.quantite, l.prixUnitaire);

/**
 * Le rang d'une ligne dans son bloc, d'une TVA à l'autre : le numéro lu à voix
 * haute (« Description du travail supplémentaire 3 ») suit l'ordre de
 * l'écran, comme sur le devis. Compté TVA par TVA, il repartait de 1 à chaque
 * taux, et deux lignes portaient le même nom (revue du 17 décembre 2026).
 */
const numeroDansLeBloc = <T,>(categories: readonly { lignes: readonly T[] }[], ligne: T) =>
  categories.flatMap((c) => c.lignes).indexOf(ligne);

export default function TravauxSupplementairesClient({
  chantierId,
  chantierNom,
  adresseChantier,
  factureId,
  statutFacture,
  clientNom,
  clientCivilite,
  numeroDevis,
  devisId,
  tauxTvaFacture,
  franchise,
  reductionPourcent,
  mainDoeuvreHt,
  mainOeuvre,
  promesseDuDevis,
  reglements,
  avecReference,
  lignes: lignesInitiales,
}: {
  chantierId: string;
  chantierNom: string;
  adresseChantier: string | null;
  factureId: string;
  /**
   * L'état de la facture — « brouillon » tant qu'elle n'est pas partie.
   *
   * **Il arrive ici pour la ligne ouverte d'avance, et pour elle seule.** La
   * page refuse déjà d'ouvrir cet écran sur une facture arrêtée ; écrire
   * « brouillon » en dur dans la règle aurait fait reposer la ligne ouverte
   * sur ce refus-là, et le jour où il bouge, une case vide s'ajouterait sous
   * une pièce que le client a déjà reçue.
   */
  statutFacture: string;
  /**
   * La case « Réf. » de chaque ligne : seulement quand sa facture part en
   * cases avec une colonne qui montre la référence (`montreLaReference`).
   */
  avecReference: boolean;
  clientNom: string | null;
  clientCivilite: CiviliteClient | null;
  numeroDevis: string | null;
  /** Le devis dont elle vient. `null` : faite SANS devis (migration 0086) —
   *  aucune de ses lignes n'a été acceptée d'avance, donc aucune à protéger. */
  devisId: string | null;
  tauxTvaFacture: string;
  /**
   * En franchise, la phrase qui tient lieu de TVA (`ligneDeTvaFranchise`),
   * `null` sinon. Comme sur l'écran de la facture : ses lignes n'ont pas de
   * taux à elles, aucune TVA ne s'ajoute, et le total est « à payer ».
   */
  franchise: string | null;
  reductionPourcent: string | null;
  /**
   * ─── CE QUI ARRIVE ICI LE 21 SEPTEMBRE 2026 ──────────────────────────────
   *
   * Sa correction, planche en main : « + Main d'œuvre » et « + Règlement
   * reçu » vivaient sur la page de la facture — celle qui ne sert qu'à
   * vérifier avant l'envoi — alors qu'il les attend là où il REMPLIT, comme
   * le devis porte sa main d'œuvre et ses acomptes.
   */
  mainDoeuvreHt: string | null;
  /** La feuille « Main d'œuvre » du devis : sa dictée, son prix du jour par homme, ses partenaires. */
  mainOeuvre: DonneesMainOeuvre;
  promesseDuDevis: PromesseDuDevis;
  reglements: ReglementEnregistre[];
  lignes: LigneEcran[];
}) {
  const router = useRouter();
  /**
   * ─── LE CHAMP DU PRIX NE PORTE PAS DE ZÉRO ──────────────────────────────
   *
   * **Sa capture du 11 septembre 2026, la seconde :** *« le problème pour
   * rentrer les montants n'a pas été résolu, regarde le 0 est toujours
   * présent »* — la case affichait **0250**.
   *
   * La règle avait bien été écrite le matin même (`prixAEcrire`), et elle
   * n'avait été branchée que sur le DEVIS. La facture, qui emploie pourtant
   * les mêmes champs, recevait le zéro de la base tel quel : c'est la règle
   * appliquée à un seul des deux écrans que `CLAUDE.md` §3 refuse.
   *
   * **La règle ne connaît plus d'exception** — sa décision du 11 septembre au
   * soir : une case de montant ne porte jamais de zéro, ici comme ailleurs. Le
   * montant calculé, lui, reste affiché à côté.
   *
   * **Et c'est une VALEUR DE DÉPART, pas un affichage recalculé à chaque
   * frappe** : dérivé au rendu, le champ se viderait au premier « 0 » tapé, et
   * « 0,50 » deviendrait impossible à écrire.
   *
   * **Toutes les lignes sont des cases depuis le 17 décembre 2026**, celles du
   * devis comprises : il corrige leur prix avant l'envoi. Le montant, lui,
   * garde la valeur de la base jusqu'à la première frappe.
   *
   * **La même écriture que le devis** (`ligneEnCases`), depuis le refus du
   * prix négatif sur le devis (17 décembre 2026) : chacun avait la sienne.
   */
  const [lignes, setLignes] = useState<LigneEcran[]>(() => {
    const ecrites = lignesInitiales.map(ligneEnCases);
    // **LA FEUILLE S'OUVRE AVEC SA PREMIÈRE LIGNE — sa demande du 22 septembre
    // 2026 :** *« quand je crée une facture il devrait déjà avoir une ligne
    // d'ouverte ; je ne dois pas avoir besoin d'ajouter une ligne au début »*.
    //
    // Elle n'est PAS en base tant qu'il n'a rien écrit : une ligne vide
    // s'imprimerait sur la facture du client, en face d'un montant à zéro.
    // `src/lib/ligne-ouverte-devis.ts` porte la règle, et ce qui la fait naître.
    return ligneOuverteAPoserSurLaFacture({
      statut: statutFacture,
      sansDevis: devisId === null,
      nombreDeLignes: ecrites.length,
    })
      ? [
          ...ecrites,
          {
            id: LIGNE_OUVERTE,
            libelle: "",
            ...CASES_DE_LA_LIGNE_OUVERTE,
            unite: null,
            montant: "0",
            tauxTva: null,
            // Sans devis, une ligne neuve est ORDINAIRE — c'est ce que le
            // serveur écrira (`factureNeeSansDevis`). L'écran la range dans le
            // même bloc en attendant, sinon elle sauterait de bloc à l'écriture.
            supplement: false,
          },
        ]
      : ecrites;
  });

  /**
   * L'écriture de la ligne ouverte, une fois pour toutes.
   *
   * **Une seule, quoi qu'il arrive** : il remplit la description, passe au
   * prix, et les deux sorties de champ partent avant que la première réponse
   * revienne. Sans cette promesse gardée, chacune créerait sa ligne — il en
   * verrait deux au rechargement, dont une vide.
   *
   * Un refus ne la condamne pas : la promesse est oubliée, et la frappe
   * suivante réessaie plutôt que de se heurter à un échec devenu définitif.
   *
   * **L'identifiant de la ligne ne change JAMAIS à l'écran**, et c'est un prix
   * perdu qui l'a appris sur le devis : remplacer `ligne-ouverte` par
   * l'identifiant rendu par la base change la clé de la rangée, React la
   * démonte, et le champ où le doigt écrit disparaît avant sa sortie
   * (`DevisCompletClient.tsx`). L'identifiant réel vit donc ici, en référence.
   */
  const ecritureDeLaLigneOuverte = useRef<Promise<string> | null>(null);
  /** Son identifiant une fois rendu, lié à SON écriture : une ligne ouverte rendue puis rouverte ne le reprend pas. */
  const ligneOuverteNee = useRef<{ envoi: Promise<string>; id: string } | null>(null);

  async function idEnBase(l: LigneEcran): Promise<string> {
    if (!estLigneOuverte(l.id)) return l.id;
    if (!ecritureDeLaLigneOuverte.current) {
      const envoi = ajouterLigneDeFactureAction(factureId, l.tauxTva ?? null).then((r) => {
        if (!r.succes) throw new Error(r.erreur);
        ligneOuverteNee.current = { envoi, id: r.ligneId };
        return r.ligneId;
      });
      envoi.catch(() => {
        if (ecritureDeLaLigneOuverte.current === envoi) ecritureDeLaLigneOuverte.current = null;
      });
      ecritureDeLaLigneOuverte.current = envoi;
    }
    return ecritureDeLaLigneOuverte.current;
  }

  /**
   * Ce que la base porte DÉJÀ de cette ligne — sans jamais l'y écrire.
   *
   * Changer un taux ou retirer une catégorie ne doit pas faire naître la ligne
   * ouverte : elle n'a rien à enregistrer tant qu'il n'y a rien écrit dedans.
   * `null` veut dire « rien à faire côté serveur », jamais « échec ».
   */
  async function idDejaEcrit(l: LigneEcran): Promise<string | null> {
    if (!estLigneOuverte(l.id)) return l.id;
    if (!ecritureDeLaLigneOuverte.current) return null;
    return ecritureDeLaLigneOuverte.current.catch(() => null);
  }
  const [erreur, setErreur] = useState<string | null>(null);
  const [, enTransition] = useTransition();

  /**
   * « dont main d'œuvre HT » tel que la BASE l'a tenu sous le nouveau total,
   * après un prix changé ou une ligne retirée (`mainDoeuvreTenueSousLeTotal`) :
   * l'écran montre ce qui s'imprimera. `null` : la facture n'en porte pas, et
   * la ligne reste comme elle est.
   */
  function tenirLaMainDoeuvre(montant: string | null) {
    if (montant !== null) setMainDoeuvre(chiffreLisible(montant));
  }

  /**
   * ─── LA CROIX ET SON TIROIR, CEUX DU DEVIS — 17 décembre 2026 ────────────
   *
   * Sa demande : *« je puisse supprimer des lignes si je le souhaite »*. Le
   * retrait réversible de tout le dépôt (`useRetraits`) : la ligne quitte
   * l'écran et le total tout de suite, et ne quitte la base qu'à la fermeture
   * du tiroir. « Annuler » la rend sans rien avoir écrit. Un refus du serveur
   * la ramène, avec ses mots.
   */
  const retraits = useRetraits({
    nom: "lignes",
    // La ligne ouverte d'avance se rejoue sous son identifiant en base : la page
    // suivante donne son nom d'écran à une autre ligne. Pas encore née, il n'y a
    // rien à rejouer.
    idDurable: (id) => {
      if (!estLigneOuverte(id)) return id;
      const nee = ligneOuverteNee.current;
      return nee && nee.envoi === ecritureDeLaLigneOuverte.current ? nee.id : null;
    },
    valider: async (id) => {
      const ligne = lignes.find((l) => l.id === id);
      // La ligne ouverte jamais écrite n'a rien à retirer ; écrite, on attend
      // son identifiant, et la référence se rend, sans quoi une écriture
      // suivante viserait une ligne effacée.
      const enBase = ligne ? await idDejaEcrit(ligne) : id;
      if (estLigneOuverte(id)) ecritureDeLaLigneOuverte.current = null;
      if (enBase !== null) {
        const r = await retirerLignesDeFactureAction(factureId, enBase);
        if (!porter(r) || !r.succes) return r;
        tenirLaMainDoeuvre(r.mainDoeuvreHt);
      }
      setLignes((cur) => cur.filter((l) => l.id !== id));
    },
  });

  /**
   * DANS QUEL BLOC TOMBE CHAQUE LIGNE, et seulement celles qui restent.
   *
   * **La règle n'est pas écrite ici** : c'est `ligneDuDevis`. Le papier imprime
   * les mêmes deux blocs par `lignesParBloc`, qui lit la même colonne
   * `supplement` ; il ne dessine pas de bloc « Le devis » sur une facture sans
   * devis, et cet écran non plus. Une ligne retirée quitte son bloc et
   * les totaux dès l'appui : un total qui ne bouge pas après un retrait fait
   * douter que le retrait ait eu lieu (le parti du devis).
   *
   * Sur une facture SANS devis, `duDevis` est vide : le bloc « Le devis » ne se
   * dessine simplement pas.
   */
  // **Mémorisée, parce que deux calculs mémorisés en dépendent** (les
  // catégories, les totaux) : un tableau refait à chaque rendu, filtré ensuite
  // une seconde fois, empêche le compilateur React de garder leur mémoire, et
  // il renonce alors à optimiser tout l'écran (`react-hooks/preserve-manual-memoization`).
  const { estRetire } = retraits;
  const visibles = useMemo(() => lignes.filter((l) => !estRetire(l.id)), [lignes, estRetire]);
  const duDevis = visibles.filter((l) => ligneDuDevis({ devisId }, l));
  const dansLesCategories = visibles.filter((l) => !ligneDuDevis({ devisId }, l));
  /** Faite sans devis : les mots de l'écran changent, les gestes non. */
  const sansDevis = devisId === null;

  /**
   * ─── LES CATÉGORIES DE TVA, ET NON PLUS UN TAUX UNIQUE ───────────────────
   *
   * **Sa capture du 11 septembre 2026 :** *« je ne peux pas ajouter plusieurs
   * TVA ; lorsque j'en mets une, le bouton disparaît »*.
   *
   * Il avait raison deux fois. Le geste posait 10 % **sur toutes les lignes**
   * au lieu d'ouvrir une catégorie, et le bouton se cachait ensuite — un écran
   * où le second taux était non pas difficile, mais impossible.
   *
   * **La grammaire n'est pas neuve : c'est celle du devis**, qu'il a tranchée
   * le 1er septembre 2026 — *« j'appuie sur ajouter une TVA, une catégorie
   * s'ajoute et là je mets toutes mes lignes qui seront en TVA à 10 »*. Elle
   * est reprise telle quelle, avec les MÊMES fonctions
   * (`lignesParCategorie`, `tauxTvaPropose`) : deux grammaires pour un même
   * geste, c'est ce que `CLAUDE.md` §3 refuse, et c'est exactement ce qui
   * l'avait bloqué.
   */
  const categories = useMemo(
    () => lignesParCategorie(lignesDeLaPiece(dansLesCategories, franchise !== null), tauxTvaFacture),
    [dansLesCategories, tauxTvaFacture, franchise]
  );
  /**
   * **Le bloc « Le devis » se range TVA par TVA, comme sur le papier**
   * (`lignesParBloc`, l'écran de la facture, le PDF). Il suivait l'ordre brut
   * des rangs : sur un devis à deux taux, une ligne à 10 % entre deux lignes
   * à 20 % s'y lisait à une autre place que sur la facture du client, et la
   * ligne glissée (`poserLaLigneSurLaFacture`) se serait posée ailleurs que là
   * où il la voyait. Ses taux ne se nomment pas ici : ils sont ceux du devis
   * accepté, et rien ne s'y règle.
   */
  const categoriesDuDevis = useMemo(
    () => lignesParCategorie(lignesDeLaPiece(duDevis, franchise !== null), tauxTvaFacture),
    [duDevis, tauxTvaFacture, franchise]
  );

  /**
   * ─── LE PRIX ACCORDÉ AU CLIENT ──────────────────────────────────────────
   *
   * **Sa demande du 11 septembre 2026 :** *« on n'a pas mis la réduction client
   * cliquable comme sur le devis »*, puis *« reprends exactement celle du devis
   * — couleur, forme, mots »*.
   *
   * La facture savait AFFICHER une remise reprise du devis ; elle n'avait aucun
   * moyen d'en poser une. Le geste est celui du devis, monté depuis la même
   * pièce (`Remise`) — recopié, il aurait divergé au premier
   * ajustement.
   */
  /**
   * ─── « MAIN D'ŒUVRE » OUVRE LA FEUILLE DU DEVIS — 4 novembre 2026 ─────────
   *
   * Sa remarque : *« le bouton ma TVA, main d'œuvre, est le même qu'à
   * l'ancienne »*. Le lien doré ouvrait un champ vide où taper « dont main
   * d'œuvre HT » ; la pastille ouvre la feuille du devis (`FeuilleMainDoeuvre`) :
   * le calcul montré avant d'ajouter, puis la ligne, chiffrée, dans la TVA où
   * il a appuyé (sa planche `appli/soignee/facture.html`, page « ts »).
   *
   * **« dont main d'œuvre HT » reste la ligne d'avant** (`LigneMainDoeuvre`),
   * sous le Total HT, rien ne bouge aux totaux : le serveur y ajoute ce que la
   * feuille pose (`mainDoeuvreApresUnAjout`), et l'écran montre ce que la BASE
   * a retenu. Il se retouche et se retire comme avant. Il ne s'ouvre plus
   * vide : plus aucun geste ne nomme une main d'œuvre sans la poser, le devis
   * non plus depuis sa A du 13 octobre 2026.
   */
  const [mainDoeuvre, setMainDoeuvre] = useState(chiffreLisible(mainDoeuvreHt ?? ""));
  const [mainDoeuvreOuverte, setMainDoeuvreOuverte] = useState(mainDoeuvreHt !== null);

  function enregistrerMainDoeuvre(valeurBrute: string) {
    enTransition(async () => {
      const r = await majMainDoeuvreFactureAction(factureId, valeurBrute.trim() || null);
      if (!r.succes) {
        setErreur(r.erreur);
        // Un montant refusé (« -50 ») : la case reprend ce que la facture
        // garde, comme une ligne du devis (sa demande du 17 décembre 2026,
        // *« refusé et pas affiché »*).
        if (r.mainDoeuvreHt !== undefined) setMainDoeuvre(chiffreLisible(r.mainDoeuvreHt ?? ""));
        return;
      }
      setErreur(null);
      // Ce que la BASE a retenu, jamais ce qu'il a tapé : le serveur borne le
      // montant au total HT, et l'écran doit montrer la valeur bornée.
      const montant = r.mainDoeuvreHt ?? null;
      if (montant === null) {
        setMainDoeuvre("");
        setMainDoeuvreOuverte(false);
      } else {
        setMainDoeuvre(chiffreLisible(montant));
      }
    });
  }

  /**
   * Quelle feuille est ouverte : la main d'œuvre, la TVA, la remise. Une seule
   * à la fois, comme sur le devis, dont elles sont les pièces mêmes.
   */
  const [feuille, setFeuille] = useState<null | "mo" | "tva" | "remise">(null);
  /** La TVA où il a touché « Main d'œuvre » : la ligne y naît, comme sur le devis. */
  const [tauxDeLaMainOeuvre, setTauxDeLaMainOeuvre] = useState<string | null>(null);
  // La ligne vide de la TVA où il a appuyé, que la main d'œuvre remplit (`laLigneVide`).
  const [ligneARemplir, setLigneARemplir] = useState<string | null>(null);

  const [reduction, setReduction] = useState(reductionPourcent ?? "");
  const [remiseOuverte, setRemiseOuverte] = useState(reductionPourcent !== null);
  /** Les écritures de la remise se suivent : voir `enregistrerLaRemise`. */
  const aLaSuite = useEcrituresALaSuite();

  const totaux = useMemo(
    () => totauxAvecReduction(visibles, tauxTvaFacture, remiseOuverte ? reduction : null),
    [visibles, tauxTvaFacture, remiseOuverte, reduction]
  );

  /** Ce que le serveur a refusé s'affiche ; le reste se tait. */
  function porter(r: { succes: boolean; erreur?: string }) {
    setErreur(r.succes ? null : (r.erreur ?? "Le geste n'a pas abouti."));
    return r.succes;
  }

  /**
   * **LA LIGNE OUVERTE PREND SA PLACE AVANT LA NOUVELLE.** Son rang en base se
   * décide à l'écriture : écrite après, elle passerait sous une ligne qui
   * s'affiche au-dessous d'elle, et les deux se croiseraient au rechargement.
   * Sur une facture, l'ordre est celui que le client lira. Vaut pour tout ce
   * qui ajoute une ligne : un travail, une TVA, une main d'œuvre.
   */
  async function laLigneOuverteDAbord(): Promise<boolean> {
    const ouverte = lignes.find((l) => estLigneOuverte(l.id));
    if (!ouverte) return true;
    try {
      await idEnBase(ouverte);
      return true;
    } catch {
      porter({ succes: false, erreur: "La première ligne n'a pas pu être enregistrée. Réessayez." });
      return false;
    }
  }

  /** Une ligne de plus, dans la catégorie où le doigt a appuyé. */
  function ajouterUneLigne(taux: string | null) {
    enTransition(async () => {
      if (!(await laLigneOuverteDAbord())) return;
      const r = await ajouterLigneDeFactureAction(factureId, taux);
      if (!porter(r) || !r.succes) return;
      setLignes((l) => [
        ...l,
        {
          id: r.ligneId,
          libelle: "",
          quantite: "1",
          unite: null,
          // Vide, et non « 0 » : c'est ce que le doigt trouve en arrivant dans
          // la case. La base, elle, garde son zéro — la colonne l'exige.
          prixUnitaire: "",
          montant: "0",
          tauxTva: taux,
          // **CE QUE LE SERVEUR VIENT D'ÉCRIRE, et non ce qu'on en déduit.**
          // Le redéduire ici — « supplément si la facture a un devis » — aurait
          // été une seconde rédaction de la règle du dépôt, et c'est celle-ci
          // qui aurait eu tort le jour où l'autre change : l'écran aurait
          // montré un bloc « Travaux supplémentaires » là où la base a rangé
          // une ligne ordinaire, jusqu'au prochain rechargement.
          supplement: r.supplement,
        },
      ]);
    });
  }

  /** La saisie vit à l'écran, la base se met à jour quand le doigt quitte. */
  function majLocale(id: string, champ: "quantite" | "unite" | "reference" | "prixUnitaire", valeur: string) {
    setLignes((liste) =>
      liste.map((l) => {
        if (l.id !== id) return l;
        const fraiche = { ...l, [champ]: valeur };
        return { ...fraiche, montant: montantDe(fraiche) };
      })
    );
  }

  /**
   * Ce qu'il vient de taper part en base — **et la ligne ouverte naît ici**.
   *
   * La ligne entière est demandée, pas seulement son identifiant : c'est elle
   * qui répond à la question « y a-t-il quelque chose à écrire ? ». Sans cette
   * question, le doigt posé sur une case puis retiré — l'écran enregistre à
   * chaque sortie de champ, qu'elle ait changé ou non — poserait en base une
   * ligne vide, qui s'imprimerait sur la facture du client en face de 0,00 €.
   */
  function persisterLigne(
    l: LigneEcran,
    frais: Parameters<typeof majLigneDeFactureAction>[2]
  ) {
    const ligne = { ...l, ...frais };
    // **Les deux questions de la ligne ouverte ne valent que tant qu'elle n'est
    // pas née.** Née, elle s'écrit comme toute ligne (le défaut relevé le
    // 19 décembre 2026) : sa description effacée ne partait plus, et la
    // facture gardait l'ancienne ; « abc » dans son prix ne disait rien.
    if (estLigneOuverte(ligne.id) && !ecritureDeLaLigneOuverte.current) {
      // **Un chiffre refusé ne la fait pas naître** : créée, puis refusée par
      // le dépôt, elle restait vide en base, en face de 0,00 € chez le client.
      // La phrase du dépôt se lit ici, et la case reprend ce avec quoi la
      // ligne est née.
      const raison = refusDeLaLigneOuverte(frais);
      if (raison) {
        porter({ succes: false, erreur: raison });
        remettreSurLaBase(l.id, frais, CASES_DE_LA_LIGNE_OUVERTE);
        return;
      }
      if (!ligneOuverteAEcrire(ligne)) return;
    }
    enTransition(async () => {
      try {
        // **Dans la file** (`aLaSuite`) : « Lier en un forfait » attend que
        // le prix qu'il vient de quitter soit en base, sans quoi le forfait
        // additionnerait l'ancien.
        const r = await aLaSuite(async () => majLigneDeFactureAction(factureId, await idEnBase(ligne), frais));
        if (porter(r) && r.succes) tenirLaMainDoeuvre(r.mainDoeuvreHt);
        // **Un chiffre refusé ne reste pas dans le total.** L'écran compte ce
        // qu'il tape (`majLocale`) : sans ce retour, le « -50 » refusé restait
        // dans la case et le total annonçait 600 € quand la base en gardait
        // 1 140 €, jusqu'au rechargement. La ligne reprend ce que la base garde,
        // et seulement dans la case envoyée : une autre case de la ligne peut
        // être en train de s'écrire.
        if (!r.succes && r.enBase) remettreSurLaBase(l.id, frais, r.enBase);
      } catch {
        porter({ succes: false, erreur: "La ligne n'a pas pu être enregistrée. Réessayez." });
      }
    });
  }

  /** La ligne reprend ce que la base garde, dans les seules cases envoyées. */
  function remettreSurLaBase(id: string, frais: Parameters<typeof casesRemisesSurLaBase>[1], enBase: Parameters<typeof casesRemisesSurLaBase>[2]) {
    setLignes((liste) =>
      liste.map((x) => {
        if (x.id !== id) return x;
        const remise = casesRemisesSurLaBase(x, frais, enBase);
        return { ...remise, montant: montantDe(remise) };
      })
    );
  }

  /**
   * La main d'œuvre de sa feuille : son équipe et ses partenaires additionnés
   * sur une ligne de plus, recalculée au serveur sur ses prix
   * (`mainDoeuvreAdditionnee`), et « dont » tel que la base l'a retenu.
   * L'écran recopie ce que le serveur a POSÉ, jamais ce que la feuille
   * annonçait : c'est ce chiffre-là que le client lira.
   */
  function ajouterMainDoeuvre(choix: ChoixDeMainOeuvre[]) {
    setFeuille(null);
    enTransition(async () => {
      const vide = laLigneVide(visibles.filter((l) => l.id === ligneARemplir));
      // **La ligne ouverte que rien n'a encore écrite n'existe qu'à l'écran** :
      // elle s'efface, et la main d'œuvre prend sa place. L'écrire pour la
      // remplir laisserait, au moindre refus, une ligne vide en base.
      const ouverteQuiSEfface = vide !== undefined && estLigneOuverte(vide.id) && !ecritureDeLaLigneOuverte.current;
      if (!ouverteQuiSEfface && !(await laLigneOuverteDAbord())) return;
      // Déjà en base, la ligne ouverte garde « ligne-ouverte » à l'écran (`idEnBase`).
      const aRemplir = vide && !ouverteQuiSEfface ? await idEnBase(vide) : null;
      const r = await ajouterMainDoeuvreDeFactureAction(factureId, tauxDeLaMainOeuvre, choix, aRemplir);
      if (!porter(r) || !r.succes) return;
      const posee = r.ligne;
      // Les cases de la ligne, comme au chargement : pas de zéro dans le
      // prix d'une main d'œuvre arrivée à chiffrer.
      const enCases = ligneEnCases({
        id: posee.id,
        libelle: posee.libelle,
        quantite: posee.quantite,
        unite: posee.unite,
        prixUnitaire: posee.prixUnitaire,
        montant: posee.montant,
        tauxTva: posee.tauxTva,
        supplement: posee.supplement,
      });
      // Remplie (le serveur l'a relue vide), la ligne garde sa place et son
      // identifiant d'écran ; sinon la main d'œuvre s'ajoute.
      const remplie = vide && aRemplir !== null && aRemplir === posee.id ? vide.id : null;
      setLignes((liste) => {
        const restent = ouverteQuiSEfface ? liste.filter((l) => !estLigneOuverte(l.id)) : liste;
        return remplie === null ? [...restent, enCases] : restent.map((l) => (l.id === remplie ? { ...l, ...enCases, id: remplie } : l));
      });
      if (r.mainDoeuvreHt !== null) {
        setMainDoeuvre(chiffreLisible(r.mainDoeuvreHt));
        setMainDoeuvreOuverte(true);
      }
    });
  }

  /**
   * La remise s'enregistre, et l'écran se referme sur ce que le SERVEUR a
   * retenu — jamais sur ce qu'il a tapé. Une case vidée, « 0 », ou une saisie
   * illisible valent toutes « aucune réduction » (`pourcentValide`) : comparer
   * la chaîne brute laisserait une ligne dorée « … 0 % » sans montant pendant
   * que la base n'en porte plus aucune. C'est le défaut que le patron a signalé
   * sur le devis le 17 août 2026.
   */
  function enregistrerLaRemise(valeurBrute: string = reduction) {
    const valeur = valeurBrute.trim() || null;
    enTransition(async () => {
      // **À LA SUITE, jamais en même temps** — le champ quitté et le bouton
      // lancent deux écritures de la même donnée, et leur ordre d'arrivée
      // n'est pas garanti (`useEcrituresALaSuite`, mesuré sur le devis).
      const r = await aLaSuite(() => majReductionFactureAction(factureId, valeur));
      if (!porter(r) || !r.succes) return;
      if (r.reductionPourcent === null) {
        setReduction("");
        setRemiseOuverte(false);
      }
    });
  }

  /** Les lignes d'une catégorie — celles que ce taux-là commande. */
  function lignesDe(taux: string): LigneEcran[] {
    return dansLesCategories.filter((l) => tauxDeLaLigne(l, tauxTvaFacture) === taux);
  }

  /** Le taux d'UNE catégorie change : ses lignes suivent, les autres non. */
  function changerLeTaux(ancien: string, valeur: string) {
    const taux = tauxTvaValide(valeur);
    if (taux === null || taux === ancien) return;
    const concernees = lignesDe(ancien);
    const ids = new Set(concernees.map((l) => l.id));
    setLignes((l) => l.map((x) => (ids.has(x.id) ? { ...x, tauxTva: taux } : x)));
    enTransition(async () => {
      for (const l of concernees) {
        // La ligne ouverte n'est pas encore en base : elle emportera son taux
        // le jour où elle s'y écrira. Le créer ici poserait une ligne vide.
        const id = await idDejaEcrit(l);
        if (id === null) continue;
        porter(await majLigneDeFactureAction(factureId, id, { tauxTva: taux }));
      }
    });
  }

  /**
   * Retirer une catégorie, et ELLE SEULE.
   *
   * Le retrait passe par l'identifiant de chaque ligne : l'appel sans
   * identifiant vide la facture entière, ce qui emporterait les autres taux —
   * invisible tant qu'il n'y en avait qu'un.
   */
  function retirerLaCategorie(taux: string) {
    const concernees = lignesDe(taux);
    const ids = new Set(concernees.map((l) => l.id));
    setLignes((l) => l.filter((x) => !ids.has(x.id)));
    enTransition(async () => {
      for (const l of concernees) {
        // Une ligne ouverte jamais écrite n'a rien à retirer — et la référence
        // se rend, sans quoi une écriture suivante viserait une ligne effacée.
        const id = await idDejaEcrit(l);
        if (estLigneOuverte(l.id)) ecritureDeLaLigneOuverte.current = null;
        if (id === null) continue;
        const r = await retirerLignesDeFactureAction(factureId, id);
        if (porter(r) && r.succes) tenirLaMainDoeuvre(r.mainDoeuvreHt);
      }
    });
  }

  /**
   * ─── LIER DES TRAVAUX EN UN FORFAIT — sa planche du 11 décembre 2026 ─────
   *
   * `appli/soignee/facture-lier-en-forfait.html`, et son « oui ça me va » : le
   * geste du devis, avec ses pièces (`ChoixDuForfait`). « Forfait » ouvre le
   * choix, il touche les lignes, « Lier N lignes » les fond en une seule au
   * prix de leur somme ; « Délier » les rend. Le choix vit dans les catégories,
   * comme sur sa planche : les lignes du bloc « Le devis » ne s'y offrent pas
   * (le serveur refuse d'en mêler une à un travail en plus,
   * `lierEnForfaitSurLaFacture`). `null` : il ne choisit pas.
   */
  const [choixDuForfait, setChoixDuForfait] = useState<string[] | null>(null);
  const [refusDuForfait, setRefusDuForfait] = useState<string | null>(null);
  const [refusDuDelier, setRefusDuDelier] = useState<{ id: string; raison: string } | null>(null);

  /**
   * ─── GLISSER UNE LIGNE, COMME SUR LE DEVIS — 17 décembre 2026 ────────────
   *
   * Sa demande : *« pouvoir déplacer les cases en restant appuyé dessus, en
   * fait il faut faire exactement la même chose que pour les devis, tout
   * pareil »*. Le geste du devis (`useGlisserLesLignes`), son dessin
   * (`dessinDuGlisse`) et sa règle (`poserLaLigneGlissee`, posée bloc par bloc
   * par `poserLaLigneSurLaFacture`) : rester appuyé soulève la ligne, glisser
   * la place, jusque dans l'autre TVA pour un travail en plus.
   *
   * **Un geste par bloc, et non un seul pour l'écran** : une ligne du devis ne
   * devient pas un travail en plus en glissant (`ligneDuDevis`). Chaque bloc
   * borne sa ligne en l'air à lui-même, comme le devis la borne à son tableau.
   *
   * Lâchée sans avoir bougé, rien ne s'ouvre : la feuille « Déplacer cette
   * ligne » du devis n'a pas d'équivalent ici. Le glissé mène aux TVA déjà
   * ouvertes ; une TVA nouvelle s'ouvre par « Ajouter une TVA », la feuille du
   * devis l'ouvrait aussi d'ici (`TODO.md`, sa décision).
   */
  const blocDuDevis = useRef<HTMLDivElement>(null);
  const blocEnPlus = useRef<HTMLDivElement>(null);
  const sansTvaALEcran = franchise !== null;
  const eclairerSurPlace = useArrivee({ amener: false });
  const reglageDuGlisse = {
    // Pendant qu'il choisit les lignes d'un forfait, un appui les coche : il
    // ne doit pas, en plus, les soulever. La page ne s'ouvre pas sur une
    // facture arrêtée.
    actif: choixDuForfait === null,
    onPoser: (id: string, place: PlaceDansLeDevis, bouge: boolean) => void poserLaLigne(id, place, bouge),
  };
  const auDevis = useGlisserLesLignes(blocDuDevis, reglageDuGlisse);
  const auxAjouts = useGlisserLesLignes(blocEnPlus, reglageDuGlisse);
  // Un seul bloc a la main à la fois : le doigt n'est que dans l'un des deux.
  const glisse = auDevis.glisse ?? auxAjouts.glisse;
  const ligneSaisie = auDevis.ligneSaisie ?? auxAjouts.ligneSaisie;
  const placeVisee = glisse
    ? placeSurLaFacture(lignes, { devisId }, glisse.id, glisse.place, tauxTvaFacture, sansTvaALEcran)
    : null;
  const devisAffiche = placeVisee ? categoriesPendantLeGlisse(categoriesDuDevis, glisse!.id, placeVisee) : categoriesDuDevis;
  const categoriesAffichees = placeVisee ? categoriesPendantLeGlisse(categories, glisse!.id, placeVisee) : categories;

  /**
   * La ligne lâchée reste où il l'a posée. Le serveur ne reçoit que la ligne,
   * la TVA et sa voisine du dessous : il relit ses lignes et rejoue la même
   * règle (`glisserLigneSurLaFacture`). **À la suite des écritures en cours** :
   * le prix qu'il vient de quitter part d'abord, comme pour le forfait.
   */
  async function poserLaLigne(id: string, place: PlaceDansLeDevis, bouge: boolean) {
    const ligne = lignes.find((l) => l.id === id);
    if (!ligne || !bouge) return;
    const pose = poserLaLigneSurLaFacture(lignes, { devisId }, id, place, tauxTvaFacture, sansTvaALEcran);
    if (!pose.change) return;
    setLignes(pose.lignes);
    // Passée dans l'autre TVA, elle s'éclaire un instant, comme sur le devis :
    // son prix a changé de taux, et rien d'autre ne le dit là où il regarde.
    if (pose.tauxChange) eclairerSurPlace(`ligne:${id}`);
    const voisine = place.avant === null ? undefined : lignes.find((l) => l.id === place.avant);
    try {
      porter(
        await aLaSuite(async () =>
          glisserLigneDeFactureAction(
            factureId,
            await idEnBase(ligne),
            place.taux,
            voisine ? await idEnBase(voisine) : null
          )
        )
      );
    } catch {
      // La ligne ouverte d'avance est seule sur sa facture : elle ne glisse
      // jamais. Ce qui tombe ici, c'est l'action elle-même (le réseau).
      porter({ succes: false, erreur: "La ligne n'a pas pu être déplacée. Réessayez." });
    }
  }

  /** La ligne ouverte d'avance, vide, n'existe pas encore : elle ne se lie pas. */
  const seLie = (l: LigneEcran) => !estLigneOuverte(l.id) || ligneOuverteAEcrire(l);

  function toucherPourLeForfait(id: string) {
    setRefusDuForfait(null);
    setChoixDuForfait((c) => (c === null ? c : c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  }

  /**
   * L'écran se recale sur ce que la BASE rend. La ligne ouverte encore vide
   * reste au bout ; écrite, elle est déjà dans ce que le serveur rend.
   */
  function poserLesLignesDuServeur(fait: Extract<LignesDeFactureApresLeForfait, { ok: true }>) {
    const duServeur = fait.lignes.map((l) =>
      ligneEnCases({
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
      })
    );
    setLignes((cur) => {
      const ouverte = ecritureDeLaLigneOuverte.current ? undefined : cur.find((l) => estLigneOuverte(l.id));
      return ouverte ? [...duServeur, ouverte] : duServeur;
    });
  }

  /** **À la suite des écritures en cours** : le prix qu'il vient de quitter part d'abord. */
  async function lierLeForfait() {
    const choisies = lignes.filter((l) => choixDuForfait?.includes(l.id));
    if (choisies.length < 2) return;
    let fait: LignesDeFactureApresLeForfait;
    try {
      fait = await aLaSuite(async () => {
        const ids: string[] = [];
        for (const l of choisies) ids.push(await idEnBase(l));
        return lierEnForfaitFactureAction(factureId, ids);
      });
    } catch {
      fait = { ok: false, raison: "La première ligne n'a pas pu être enregistrée. Réessayez." };
    }
    if (!fait.ok) {
      setRefusDuForfait(fait.raison);
      return;
    }
    poserLesLignesDuServeur(fait);
    setChoixDuForfait(null);
  }

  async function delierLeForfait(id: string) {
    setRefusDuDelier(null);
    const fait = await aLaSuite(() => delierLeForfaitFactureAction(factureId, id));
    if (!fait.ok) {
      setRefusDuDelier({ id, raison: fait.raison });
      return;
    }
    poserLesLignesDuServeur(fait);
  }

  /**
   * Sous le titre : le client AVEC sa civilité, puis l'adresse du chantier —
   * « Mme Vasseur, 14 chemin des Vignes, 44300 Nantes ». Sa planche du
   * 2 novembre 2026 relevait le tiret qui les collait (« — ») et le nom du
   * chantier à la place du client ; une virgule les sépare, comme partout.
   */
  const situation = [avecCivilite(clientNom, clientCivilite) || chantierNom, adresseChantier]
    .filter((morceau) => Boolean(morceau))
    .join(", ");

  /**
   * UNE RANGÉE DE LA FACTURE, pour les deux blocs : « Le devis » et les
   * catégories. Les mêmes cases, la même croix, le même montant : depuis le
   * 17 décembre 2026, une ligne du devis se corrige comme un travail en plus,
   * et deux dessins de la même rangée auraient divergé au premier réglage
   * (`CLAUDE.md` §3). Ce qui change d'un bloc à l'autre se passe en paramètre :
   * le repère, le mot des libellés lus à voix haute, et le choix du forfait.
   */
  /**
   * Les titres des colonnes, sur grand écran, au-dessus de chaque bloc de
   * rangées : le bloc « Le devis » porte des cases depuis le 17 décembre 2026,
   * et un tableau sans titres ne dit pas laquelle est le prix.
   */
  // La case « Réf. » prend sa colonne avant Qté, comme sur le devis.
  const colonnesDeLaRangee = avecReference ? "sm:grid-cols-[1fr_104px_70px_84px_130px_130px]" : "sm:grid-cols-[1fr_70px_84px_130px_130px]";
  const enTeteDesColonnes = (
    <div
      className={`hidden pb-2 sm:grid sm:gap-3 ${colonnesDeLaRangee}`}
      style={{ borderBottom: `1px solid ${colors.line}` }}
    >
      <Colonne>Description</Colonne>
      {avecReference && <Colonne droite>Réf.</Colonne>}
      <Colonne droite>Qté</Colonne>
      {/* **Après Qté, comme sur le devis** — sa capture du 15 septembre
          2026 : *« unité n'apparaît pas lorsque je crée une facture »*.
          La colonne suivait le devis jusqu'au papier (0092), mais cet
          écran ne la montrait ni ne la saisissait. */}
      <Colonne droite>Unité</Colonne>
      <Colonne droite>Prix unitaire HT</Colonne>
      <Colonne droite>Montant HT</Colonne>
    </div>
  );

  function rangee(
    l: LigneEcran,
    i: number,
    {
      repere,
      nature,
      enChoix,
      choisie,
    }: { repere: string; nature: string; enChoix: boolean; choisie: boolean }
  ) {
    const nom = l.libelle ? `« ${l.libelle.split("\n")[0]} »` : `la ligne ${i + 1}`;
    const enMain = glisse?.id === l.id;
    // Saisie pour glisser, ou cochée pour un forfait : le retour du devis, sous le doigt.
    const dessin = dessinDuGlisse({
      enMain,
      tenue: enMain || ligneSaisie === l.id,
      enLAir: glisse?.enLAir ?? false,
      marquee: ligneSaisie === l.id || choisie,
    });
    return (
      // **La place et la carte, celles du devis** (`useGlisserLesLignes`) : la
      // place reste dans le bloc, teintée, la carte se soulève et suit le doigt.
      <div key={l.id} data-glisser-ligne={l.id} style={dessin.place}>
      <div className="relative" data-glisser-carte style={dessin.carte}>
      <div
        data-atlas={repere}
        className={`relative grid w-full gap-2 py-3 sm:items-start sm:gap-3 ${colonnesDeLaRangee}`}
        style={{ borderBottom: `1px solid ${colors.lineSoft}`, ...dessin.ligne }}
        {...arrivee(`ligne:${l.id}`)}
      >
        {/* **Pendant le choix, toute la ligne se touche** : un voile
            transparent la couvre, et le doigt coche au lieu d'ouvrir
            un champ (la planche du devis, reprise telle quelle). */}
        {enChoix && (
          <button
            type="button"
            role="checkbox"
            aria-checked={choisie}
            aria-label={`Lier ${nom}`}
            data-atlas="choisir-pour-le-forfait"
            onClick={() => toucherPourLeForfait(l.id)}
            className="absolute inset-0 z-10"
          />
        )}
        {/* Le rond au bout de la description, comme sur le devis : au
            bout de la rangée, sur grand écran, il couvrait le montant. */}
        <div className={`relative min-w-0 ${enChoix ? "pr-[34px]" : "pr-[42px]"}`}>
        {enChoix && (
          <RondDuForfait
            choisie={choisie}
            className="pointer-events-none absolute -right-1 top-[-3px] z-20 flex"
          />
        )}
        {/* **LE BANDEAU DU DEVIS, ICI AUSSI — 9 décembre 2026.** Sa
            demande : *« quand j'ajoute des travaux en plus sur la
            facture, il faut que j'aie la même possibilité »*. La même
            case que le devis, et la forme part avec le texte. */}
        <DescriptionMiseEnForme
          libelle={l.libelle}
          miseEnForme={l.miseEnForme}
          aria={`Description ${nature} ${i + 1}`}
          fige={false}
          placeholder="Ex : dessouchage de la haie"
          onChange={(libelle, miseEnForme) =>
            setLignes((liste) => liste.map((x) => (x.id === l.id ? { ...x, libelle, miseEnForme } : x)))
          }
          onFini={(libelle, miseEnForme) => persisterLigne(l, { libelle, miseEnForme })}
          className="block w-full border-0 bg-transparent p-0 outline-none focus:bg-[var(--voile-champ)]"
          style={{ color: colors.ink, fontSize: "16px", lineHeight: 1.45 }}
        />
        {/* « Délier » sous la description du forfait : les lignes
            reviennent telles qu'elles étaient. */}
        {l.forfait && choixDuForfait === null && (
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
        {/* La croix du devis, à sa place du devis (`CroixDeLaLigne`) :
            hors du choix d'un forfait, où le doigt coche. */}
        {choixDuForfait === null && <CroixDeLaLigne nom={nom} onRetirer={() => retraits.retirer(l.id, nom)} />}
        </div>
        {avecReference && (
          <Cellule libelle="Réf.">
            <ChampNu
              dansLaLigne={{ repere: "reference-ligne", auPlus: REFERENCE_AU_PLUS }}
              valeur={l.reference ?? ""}
              fige={false}
              placeholder="Aucune"
              aria={`Référence ${nature} ${i + 1}`}
              onChange={(v) => majLocale(l.id, "reference", v)}
              onFini={(fraiche) => persisterLigne(l, { reference: fraiche })}
            />
          </Cellule>
        )}
        <Cellule libelle="Qté">
          <ChiffreSaisi
            valeur={l.quantite}
            aria={`Quantité ${nature} ${i + 1}`}
            fige={false}
            placeholder="1"
            onChange={(v) => majLocale(l.id, "quantite", v)}
            onFini={(fraiche) => persisterLigne(l, { quantite: fraiche })}
          />
        </Cellule>
        <Cellule libelle="Unité">
          <ChampUnite
            valeur={l.unite ?? ""}
            fige={false}
            aria={`Unité ${nature} ${i + 1}`}
            onChange={(v) => majLocale(l.id, "unite", v)}
            onFini={(fraiche) => persisterLigne(l, { unite: fraiche })}
          />
        </Cellule>
        <Cellule libelle="Prix unitaire HT">
          <ChiffreSaisi
            valeur={l.prixUnitaire}
            aria={`Prix unitaire ${nature} ${i + 1}`}
            prix
            fige={false}
            placeholder="0,00"
            onChange={(v) => majLocale(l.id, "prixUnitaire", v)}
            onFini={(fraiche) => persisterLigne(l, { prixUnitaire: fraiche })}
          />
        </Cellule>
        <Cellule libelle="Montant HT">
          {/* **« à chiffrer » n'est pas « 0,00 € »** — sa correction du
              26 août 2026 : un zéro se lit « gratuit », et la pièce
              pouvait partir ainsi. */}
          {ligneAttendSonPrix({ libelle: l.libelle, montant: l.montant, aChiffrer: false }) ? (
            <span className="text-[16px]" style={{ color: colors.or }}>
              à chiffrer
            </span>
          ) : (
            <span className="text-[16px]">{enEuros(l.montant)}</span>
          )}
        </Cellule>
      </div>
      </div>
      </div>
    );
  }

  return (
    <main className="min-h-screen pb-24" style={{ backgroundColor: colors.cream }}>
      {/* **« Facture », avec ou sans devis.** Sans devis, le point 2 des trois
          qu'il a acceptés sur la planche : *« ça ouvre une page de FACTURE, du
          même dessin »*. Un écran qui dit « travaux en plus » sur la seule
          chose qu'on facture se photographie et s'envoie au client. Avec un
          devis, depuis sa réponse du 17 décembre 2026 (*« Change par modifier
          la facture »*) : l'écran corrige aussi les lignes du devis, et ses
          deux blocs gardent leurs mots, « Le devis » et « En plus ».

          **L'en-tête des écrans soignés** (sa planche du 2 novembre 2026) : le
          retour cerné et l'assistant sur une ligne, le titre seul, la
          situation dessous. Le numéro de la facture n'y est plus : il vit sur
          la facture, d'où l'on vient et où l'on revient. */}
      <EnTeteEcran
        allure="soignee"
        titre="Facture"
        precision={situation}
        retour={{ href: `/chantiers/${chantierId}/facture`, libelle: "Retour à la facture" }}
      />

      {/* ─── CE QUE LE CLIENT A ACCEPTÉ ───────────────────────────────────────
          Le bloc garde sa place et son titre (sa planche du 2 novembre 2026).
          Ses lignes étaient du texte ; depuis le 17 décembre 2026, ce sont les
          rangées des travaux en plus (`rangee`) : le prix se tape, la croix
          retire, et le total suit. Le choix d'un forfait ne s'y offre pas. */}
      {/* **Le cadre du geste ne disparaît jamais** (`useGlisserLesLignes` s'y
          accroche une fois) : toutes les lignes du devis retirées puis rendues
          par « Annuler », le bloc renaît, et un cadre né avec lui aurait laissé
          le geste sur l'ancien. Sans style, il ne change rien au dessin. */}
      <div ref={blocDuDevis}>
      {duDevis.length > 0 && (
        <section className="mx-[22px] mt-5 rounded-[6px] p-[18px]" style={{ backgroundColor: colors.card }}>
          <p className="mb-1 text-[13px] font-semibold uppercase tracking-[0.12em]" style={{ color: colors.inkSoft }}>
            Le devis
            {numeroDevis && (
              <>
                {" "}
                <NumeroDeDocument valeur={numeroDevis} />
              </>
            )}
          </p>
          {enTeteDesColonnes}
          {devisAffiche.map((categorie) => (
            <div key={categorie.taux} data-glisser-tva={categorie.taux}>
              {categorie.lignes.map((l) =>
                rangee(l, numeroDansLeBloc(devisAffiche, l), {
                  repere: "ligne-du-devis",
                  nature: "de la ligne",
                  enChoix: false,
                  choisie: false,
                })
              )}
            </div>
          ))}
        </section>
      )}
      </div>

      <section className="mx-[22px] mt-3 rounded-[6px] p-[18px]" style={{ backgroundColor: colors.card }}>
        {enTeteDesColonnes}

        {/* ─── UNE CATÉGORIE PAR TAUX ──────────────────────────────────────
            Sa demande : *« une catégorie comme pour l'ajout d'une TVA se crée
            direct »* — et, le 11 septembre, *« je ne peux pas ajouter
            plusieurs TVA »*. Le taux se règle d'un doigt, le « − » retire.

            **Elle s'appelle « En plus »** depuis sa planche du 2 novembre
            2026, le mot de la marque que ces lignes portent sur la facture.

            **Sans devis, le mot disparaît, mais pas le réglage qu'il porte.**
            « En plus » au-dessus de la seule chose qu'on facture ne veut rien
            dire.

            **Le taux ne s'écrit que si la ligne en porte un.** Un titre
            « TVA 20 % » au-dessus d'un tableau qui n'a qu'un taux serait du
            bruit sur toutes ses factures — la règle du devis, mot pour mot. */}
        <div ref={blocEnPlus}>
        {categoriesAffichees.map((categorie, rang) => {
          const explicite = categorie.lignes.some((l) => l.tauxTva !== null);
          // **Dès qu'il y a deux taux, CHACUN se nomme — la première catégorie
          // comprise.** Sans cela, les lignes restées au taux de la facture
          // seraient les seules sans étiquette : on lirait « 250 » sous deux
          // bandeaux nommés sans savoir à quel taux cette ligne-là appartient.
          // C'est la règle du devis, mot pour mot (`tauxANommer`).
          const nomme = explicite || categories.length > 1;
          return (
            <div key={categorie.taux} data-glisser-tva={categorie.taux} className={rang > 0 ? "mt-5" : ""}>
              {(nomme || !sansDevis) && (
                <div
                  data-glisser-tete
                  data-atlas={sansDevis ? "categorie-lignes" : "categorie-supplement"}
                  className="flex min-h-[26px] items-center justify-between gap-3"
                >
                  <span className="text-[13px] font-semibold uppercase tracking-[0.12em]" style={{ color: colors.inkSoft }}>
                    {sansDevis ? "" : "En plus"}
                  </span>
                  <span className="flex items-center gap-2">
                    {nomme && (
                      <span
                        className="flex items-center gap-1 text-[13px] font-semibold uppercase tracking-[0.12em]"
                        style={{ color: colors.inkSoft }}
                      >
                        TVA
                        <ChampChiffre
                          valeur={categorie.taux}
                          aria-label={`Taux de TVA à ${tauxLisible(categorie.taux)} %`}
                          onFini={(saisi) => changerLeTaux(categorie.taux, saisi)}
                          className="border-0 bg-transparent p-0 text-right outline-none focus:bg-[var(--voile-champ-teinte)]"
                          style={{ color: colors.ink, fontSize: "16px" }}
                        />
                        %
                      </span>
                    )}
                    {categorie.lignes.length > 0 && (
                      <button
                        type="button"
                        aria-label={
                          sansDevis
                            ? `Retirer les lignes à ${tauxLisible(categorie.taux)} %`
                            : "Retirer les travaux supplémentaires"
                        }
                        data-atlas="retirer-supplement"
                        onClick={() => retirerLaCategorie(categorie.taux)}
                        className="flex h-[26px] w-[26px] flex-none items-center justify-center rounded-full text-[15px] leading-none"
                        style={{ border: `1px solid ${colors.or}`, color: colors.or }}
                      >
                        −
                      </button>
                    )}
                  </span>
                </div>
              )}

              {categorie.lignes.map((l) => {
                const enChoix = choixDuForfait !== null && seLie(l);
                return rangee(l, numeroDansLeBloc(categoriesAffichees, l), {
                  repere: "ligne-supplement",
                  nature: sansDevis ? "de la ligne" : "du travail supplémentaire",
                  enChoix,
                  choisie: enChoix && choixDuForfait.includes(l.id),
                });
              })}

              {/* **Le geste dit CE QU'IL AJOUTE, pas « une ligne »** (sa
                  correction du 9 septembre 2026, puis sa planche du 2 novembre :
                  « Ajouter un travail » en pastille dorée, comme sur le devis).
                  Sans devis, c'est bien une ligne qu'on ajoute, et le mot le dit.

                  **Il vit DANS sa catégorie** depuis le 11 septembre : avec
                  deux taux à l'écran, un bouton posé en dessous ne dirait pas
                  auquel des deux il ajoute, et poser la ligne au mauvais taux
                  ne se verrait qu'au total.

                  **Les ajouts du devis, à côté — sa planche du 4 novembre 2026**
                  (`appli/soignee/facture.html`, page « ts », ses deux états) :
                  « Main d'œuvre » et « Ajouter une TVA » étaient des liens dorés
                  de 14 points, sous les lignes ; ce sont les pastilles du devis,
                  sur la même rangée, qui ouvrent ses feuilles. La main d'œuvre
                  naît dans la TVA où il a appuyé, comme sur le devis. « Ajouter
                  une TVA » ne se montre qu'une fois, sous la dernière
                  catégorie : à un seul taux, c'est la rangée de sa planche ; à
                  deux, il reste sous tout, là où il était (et il ne disparaît
                  plus, sa capture du 11 septembre 2026). */}
              <div data-glisser-pied className="mt-4 flex flex-wrap gap-2">
                <PastilleAjout
                  libelle={sansDevis ? "Ajouter une ligne" : "Ajouter un travail"}
                  icone="plus"
                  or
                  onClick={() => ajouterUneLigne(explicite ? categorie.taux : null)}
                  repere="ajouter-ligne-supplement"
                />
                <PastilleAjout
                  libelle="Main d’œuvre"
                  icone="equipe"
                  or
                  onClick={() => {
                    setTauxDeLaMainOeuvre(explicite ? categorie.taux : null);
                    setLigneARemplir(laLigneVide(categorie.lignes)?.id ?? null);
                    setFeuille("mo");
                  }}
                  repere="poser-main-doeuvre"
                />
                {/* « Forfait » à côté de « Main d'œuvre », comme sur le devis
                    (sa planche du 11 décembre 2026). */}
                <PastilleAjout
                  libelle="Forfait"
                  icone="lien"
                  or
                  onClick={() => {
                    setRefusDuForfait(null);
                    setChoixDuForfait((c) => (c === null ? [] : null));
                  }}
                  repere="choisir-un-forfait"
                />
                {rang === categoriesAffichees.length - 1 && franchise === null && (
                  <PastilleAjout
                    libelle="Ajouter une TVA"
                    icone="plus"
                    or
                    onClick={() => setFeuille("tva")}
                    repere="ajouter-tva-supplement"
                  />
                )}
              </div>
            </div>
          );
        })}
        </div>

        {erreur && (
          <p className="mt-4 text-[13px]" style={{ color: colors.alert }}>
            {erreur}
          </p>
        )}

        <TiroirDesRetires
          dernier={retraits.dernier}
          nombre={retraits.nombre}
          onAnnuler={retraits.annuler}
          className="mt-4"
        />
      </section>

      {/* ─── LES TOTAUX — une ligne par taux, comme sur le devis ──────────── */}
      <section className="mx-[22px] mt-3 rounded-[6px] p-[18px]" style={{ backgroundColor: colors.card }}>
        {/* **Le prix plein d'abord, ce qui a été consenti dessous, puis le
            net** — l'arrangement du devis, choisi le 16 août 2026 : c'est ce
            qui permet au client de refaire le calcul. Sans remise, rien de
            tout cela ne s'affiche : une ligne « Prix accordé au client — % »
            sur une facture qui n'en porte pas contredirait le document. */}
        <div className="flex items-center justify-between py-1.5 text-[15.5px]" style={{ color: colors.inkSoft }}>
          <span>Total HT</span>
          <span className="tabular-nums">{enEuros(remiseOuverte ? totaux.brutHt : totaux.totalHt)}</span>
        </div>
        {mainDoeuvreOuverte && (
          <LigneMainDoeuvre
            montant={mainDoeuvre}
            fige={false}
            onChange={setMainDoeuvre}
            onFini={(v) => enregistrerMainDoeuvre(v)}
            onRetirer={() => enregistrerMainDoeuvre("")}
          />
        )}
        {remiseOuverte && (
          <>
            {/* La remise d'un devis se lit ici, elle se change sur le devis
                (sa « A » du 7 octobre 2026) : seule une facture sans devis
                en pose une. */}
            <LigneRemise
              pourcent={reduction}
              montantRetire={totaux.reductionMontant}
              fige={!sansDevis}
              onChange={setReduction}
              onFini={(duChamp) => enregistrerLaRemise(duChamp)}
              onRetirer={sansDevis ? () => enregistrerLaRemise("") : undefined}
            />
            <div className="flex items-center justify-between py-1.5 text-[15.5px]" style={{ color: colors.inkSoft }}>
              <span>{totaux.reductionPourcent === null ? "Total HT" : "Total HT après remise"}</span>
              <span className="tabular-nums">{enEuros(totaux.totalHt)}</span>
            </div>
          </>
        )}
        {franchise !== null ? (
          <div className="flex items-baseline justify-between gap-4 py-1.5 text-[15.5px]" style={{ color: colors.inkSoft }}>
            <span>{franchise}</span>
            <span data-atlas="tva-franchise" className="flex-shrink-0 whitespace-nowrap tabular-nums">
              {enEuros(0)}
            </span>
          </div>
        ) : (
          totaux.parTaux.map((c) => (
            <div key={c.taux} className="flex items-center justify-between py-1.5 text-[15.5px]" style={{ color: colors.inkSoft }}>
              <span>TVA {tauxLisible(c.taux)} %</span>
              <span className="tabular-nums">{enEuros(c.tva)}</span>
            </div>
          ))
        )}
        {/* ─── LE TOTAL TTC, AU MILIEU, EN OR — sa planche du 2 novembre 2026 :
            « en plus gros », puis « trop gros, juste milieu » : 46 px, ici
            comme sur la facture. L'intitulé reste à l'encre (sa demande du
            24 août 2026 sur la facture : en gris, il passait pour une mention
            de bas de page). */}
        <div className="mt-2.5 pt-3.5 text-center" style={{ boxShadow: `inset 0 1px 0 ${colors.line}` }}>
          <p className="text-[13px] font-semibold uppercase tracking-[0.12em]" style={{ color: colors.ink }}>
            {franchise !== null ? "Total à payer" : "Total TTC"}
          </p>
          <p
            data-atlas="total-ttc"
            className="mt-1.5 text-[46px] leading-none tabular-nums"
            style={{ fontFamily: font.display, color: colors.or, letterSpacing: "-0.02em" }}
          >
            {enEuros(totaux.totalTtc)}
          </p>
        </div>

        {/* **« Remise » en pastille, qui ouvre la feuille du devis** (sa
            planche du 4 novembre 2026) : le pourcentage tapé, ce qu'il retire
            montré avant de l'appliquer. Le lien « + Remise » posait 5 %
            d'office. Seule une facture sans devis en pose une : celle d'un
            devis se change sur le devis (sa « A » du 7 octobre 2026, que le
            serveur tient aussi). */}
        {!remiseOuverte && sansDevis && (
          <div className="mt-4">
            <PastilleAjout
              libelle="Remise"
              icone="etiquette"
              or
              onClick={() => setFeuille("remise")}
              repere="poser-prix-accorde"
            />
          </div>
        )}

        {/* ─── LES RÈGLEMENTS REÇUS, SOUS LE TOTAL TTC ───────────────────────
            Sa correction du 21 septembre 2026 : « + Règlement reçu » et
            l'interrupteur « Facture acquittée » vivent ici, avec le reste de
            ce qu'il remplit. C'est la MÊME pièce que la page de la facture,
            montée en saisie plutôt qu'en lecture — deux blocs jumeaux auraient
            divergé au premier ajustement (`CLAUDE.md` §3).

            **Le total qu'elle déduit est celui de CETTE feuille**, recalculé à
            chaque frappe : le net à payer suit le prix qu'il vient de taper,
            sans attendre un rechargement. */}
        <div className="mt-6">
          <ReglementsRecus
            // Une facture en cours n'a pas d'avoir : il ne se fait que sur une facture partie.
            avoirs={[]}
            factureId={factureId}
            totalTtc={totaux.totalTtc}
            promesseDuDevis={promesseDuDevis}
            initiaux={reglements}
            fige={false}
            carte={false}
          />
        </div>
      </section>

      <div className="mx-[22px] mt-6">
        <PrimaryButton pleineLargeur onClick={() => router.push(`/chantiers/${chantierId}/facture`)} repere="revenir-a-la-facture">
          Revenir à la facture
        </PrimaryButton>
        {/* **Rien à rassurer quand il n'y a pas de devis.** Cette ligne existe
            pour lever une inquiétude précise — celle de réécrire ce que le
            client a accepté. Sans devis, elle nommerait un document qui
            n'existe pas, et c'est le genre de phrase qui apprend à ne plus lire
            les autres (`CLAUDE.md` §3 : le moins de mots possible). */}
        {!sansDevis && (
          <p className={`mt-3 text-center ${smallCaps}`} style={{ color: colors.muted }}>
            Le devis d’origine ne bouge pas
          </p>
        )}
      </div>

      {/* **Pendant le choix, la barre du devis se pose au bas de l'écran**, au-
          dessus des onglets de son téléphone (sa planche du 11 décembre 2026) :
          ici, « Revenir à la facture » est sous les totaux, loin des lignes
          qu'il touche. La cale lui laisse lire la dernière ligne. */}
      {choixDuForfait !== null && (
        <>
          <div aria-hidden style={{ height: 140 }} />
          <div
            className="atlas-colonne-fixe z-30 px-[22px] pb-3 pt-3"
            style={{
              bottom: "var(--atlas-barre)",
              background: `linear-gradient(to top, ${colors.cream} 78%, ${voile(colors.cream, 0)})`,
            }}
          >
            <BarreDuForfait
              nombre={choixDuForfait.length}
              refus={refusDuForfait}
              onLier={() => void lierLeForfait()}
              onAnnuler={() => {
                setChoixDuForfait(null);
                setRefusDuForfait(null);
              }}
            />
          </div>
        </>
      )}

      {/* ─── LES FEUILLES DU DEVIS, MONTÉES TELLES QUELLES ─────────────────
          Les mêmes pièces que le devis (`src/components/atlas/`) : la case,
          les raccourcis, le refus et l'aperçu ne peuvent plus diverger. Le
          serveur relit ce qu'elles renvoient avec les mêmes fonctions. */}
      <FeuilleMainDoeuvre
        ouverte={feuille === "mo"}
        donnees={mainOeuvre}
        onValider={ajouterMainDoeuvre}
        onFermer={() => setFeuille(null)}
      />
      <FeuilleDeLaTva
        ouverte={feuille === "tva"}
        dejaOuverts={categories.map((c) => c.taux)}
        piece="cette facture"
        onAjouter={(taux) => {
          setFeuille(null);
          ajouterUneLigne(taux);
        }}
        onFermer={() => setFeuille(null)}
      />
      {sansDevis && (
        <FeuilleDeLaRemise
          ouverte={feuille === "remise"}
          lignes={visibles}
          tauxDuDocument={tauxTvaFacture}
          onAppliquer={(taux) => {
            setFeuille(null);
            setRemiseOuverte(true);
            setReduction(tauxLisible(taux));
            // Le même écrivain que la case et que la croix : une remise n'a
            // qu'une façon d'arriver en base.
            enregistrerLaRemise(taux);
          }}
          onFermer={() => setFeuille(null)}
        />
      )}
    </main>
  );
}
