"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ANNULER_PENDANT_MS } from "@/lib/delai-annuler";

/**
 * Le retrait réversible — la mécanique commune aux écrans qui suppriment, et à
 * ceux dont un geste se rattrape de même (un envoi, une hausse de prix) : leur
 * liste se tire par `git grep -l useRetraits -- src`, elle ne s'écrit pas ici.
 *
 * **Ce que ce crochet déplace.** La sécurité passait par une confirmation
 * AVANT (« Supprimer cette photo ? ») ; elle passe par une réversibilité
 * APRÈS. C'est le geste que le patron a retenu le 10 août 2026, et il ne tient
 * qu'à une condition : **rien n'est écrit tant que le tiroir est ouvert**.
 *
 * La ligne disparaît de l'écran tout de suite ; l'écriture destructrice attend
 * la fermeture du tiroir. Ce n'est pas un détail de confort : la photo et la
 * note vocale mettent leur fichier en file de purge DANS la même transaction
 * que la suppression (`fichiers_a_purger`). Appeler le serveur au moment du
 * geste rendrait « Annuler » menteur — la ligne reviendrait, le fichier non.
 * Une annulation qui ne rend rien est pire que pas d'annulation.
 *
 * **Ce que l'écran garde pour lui.** Il ne retire jamais l'élément de son état :
 * il le masque, en demandant `estRetire(id)`. Annuler n'est alors qu'un oubli,
 * et non une recréation — l'ancienne mécanique effaçait puis réinsérait une
 * ligne neuve, avec un identifiant neuf, ce qui n'est pas la même chose.
 *
 * **Trois sorties, et il en faut trois.** Le minuteur, le démontage, et la page
 * quittée. Sans les deux dernières, quitter l'écran pendant le délai annulerait
 * le retrait en silence : le patron reviendrait sur une ligne qu'il croit
 * supprimée.
 *
 * **La page quittée ne peut plus rien écrire — 28 décembre 2026.** Le départ de
 * la page (`pagehide`) appelait le serveur ; le navigateur abandonne une requête
 * partie d'une page qui se décharge. La remise d'un devis retirée par sa croix,
 * la page rechargée dans les six secondes : la remise revenait (relevé en
 * refigeant la visite guidée, `test-retrait-survit-au-depart-e2e.ts`). Ce qui
 * attend s'inscrit donc dans le téléphone AU GESTE (`localStorage`, rangé par
 * l'adresse de l'écran et le nom du tiroir), et la page suivante du même écran
 * l'écrit en s'ouvrant. `localStorage` et non `sessionStorage` : l'appli fermée
 * d'un geste, c'est le cas du téléphone, et l'onglet meurt avec elle. Chaque
 * trace est reprise (lue PUIS effacée) avant d'être écrite : rien ne s'écrit
 * deux fois. Deux onglets ouverts sur le même écran, l'un qui se recharge
 * pendant que l'autre attend, écriraient la même trace deux fois : un retrait
 * n'y perd rien, une hausse non plus (elle remplace ses prix, et ses anciens
 * identifiants ne visent plus rien).
 *
 * **Ce qu'une trace doit porter.** Une page neuve n'a ni l'état ni les
 * références de celle qui a posé le retrait : ce que son écriture lit ailleurs
 * que dans l'identifiant voyage avec lui (`charge` : le texte d'une idée, le
 * taux d'une hausse, la sorte de retrait d'un chantier). Une ligne qui n'a qu'un
 * nom d'écran (la ligne ouverte d'avance, `LIGNE_OUVERTE`) se rejoue sous son
 * identifiant en base (`idDurable`), ou pas du tout s'il n'est pas encore né.
 *
 * ───────────────────────────────────────────────────────────────────────────
 * **CE QUE LE SERVEUR A EFFACÉ NE REVIENT PLUS — 12 septembre 2026.**
 *
 * Sa plainte, capture de l'accueil à l'appui : *« lorsqu'on retire un chantier
 * posé au planning, il réapparaît sur la page d'accueil ! »* Mesuré avant de
 * corriger, et c'était pire que ça — la ligne revenait **sur le planning
 * lui-même**, six secondes après le geste, alors que la base l'avait bel et
 * bien effacée.
 *
 * **Personne ne redemandait la page après l'écriture.** Le tiroir la diffère
 * de six secondes ; d'ici là, l'écran d'à côté a eu le temps de s'ouvrir avec
 * la liste d'avant, et il la garde. `EcranChantiers` s'en sortait avec un
 * `router.refresh()` recopié chez lui — et le planning, qui n'avait rien,
 * rendait au patron un chantier effacé.
 *
 * Le rappel vit donc ICI, dans le crochet qui diffère l'écriture : c'est lui
 * qui sait quand elle est faite, et les huit listes qui suppriment en
 * profitent d'un coup (`CLAUDE.md` §4 quater — la couche qui compensait est
 * retirée avec).
 *
 * **Ce qu'il ne fait PAS, et c'est délibéré : masquer au-delà du tiroir.** Un
 * masque définitif posé ici tiendrait aussi les écrans dont la liste vit dans
 * un `useState` — mais sur la note vocale, la clé du retrait est le chantier,
 * pas la note : une note effacée puis réenregistrée sans quitter l'écran
 * resterait invisible pour toujours. Un écran qui garde sa liste en état la
 * met donc à jour lui-même, comme le font déjà les tarifs, les photos et les
 * lignes de prix — c'est ce qui manquait à `PlanningClient`.
 * ───────────────────────────────────────────────────────────────────────────
 */

/**
 * Un retrait en attente : une ligne, ou plusieurs retirées d'un même geste
 * (`membres`, « Choisir » puis « Retirer les 3 prix », sa planche du
 * 27 décembre 2026). Plusieurs d'un coup reviennent d'un seul « Annuler » :
 * les rendre une à une démentirait le geste qui les a ôtées ensemble.
 */
export type Retrait = { id: string; libelle: string; membres?: readonly string[]; charge?: Charge };

/** Ce qu'un retrait emporte en plus de son identifiant : ce que le téléphone sait garder. */
export type Charge = string | number | boolean | null | readonly Charge[] | { readonly [cle: string]: Charge };

/** Une ligne qui attend d'être écrite, telle que le téléphone la garde. */
type Trace = { id: string; charge?: Charge };

const PREFIXE_DES_TRACES = "atlas-retraits|";

function inscrireLesTraces(cle: string, traces: readonly Trace[]): void {
  try {
    if (traces.length === 0) window.localStorage.removeItem(cle);
    else window.localStorage.setItem(cle, JSON.stringify(traces));
  } catch (erreur) {
    // Un téléphone qui ne garde rien (navigation privée, mémoire pleine) : le
    // tiroir écrit toujours à sa fermeture, seule la page quittée le perd.
    console.warn("[retraits] le téléphone ne garde pas ce qui attend d'être écrit :", erreur);
  }
}

/** Ce qu'une page précédente du même écran a laissé sans l'écrire, effacé à la lecture. */
function reprendreLesTraces(cle: string): Trace[] {
  try {
    const brut = window.localStorage.getItem(cle);
    if (brut === null) return [];
    window.localStorage.removeItem(cle);
    const lu: unknown = JSON.parse(brut);
    return Array.isArray(lu) ? lu.filter((t): t is Trace => typeof (t as Trace | null)?.id === "string") : [];
  } catch (erreur) {
    console.warn("[retraits] ce qui attendait d'être écrit n'a pas pu être relu :", erreur);
    return [];
  }
}

/** Les lignes qu'un retrait emporte : la sienne, ou celles qu'il a ôtées ensemble. */
const lignesDu = (r: Retrait): readonly string[] => r.membres ?? [r.id];

export type ResultatValidation = { succes: boolean; erreur?: string } | void;

/**
 * Ce que dure le tiroir, et ce que la barre qui diminue doit montrer : quand
 * le minuteur a été armé, et pour combien de temps. Lu sur le minuteur lui-même,
 * jamais recalculé à part : une barre qui finirait avant ou après l'écriture
 * mentirait sur le seul moment qui compte.
 */
export type CompteARebours = { depuis: number; dureeMs: number };

export function useRetraits({
  nom,
  valider,
  idDurable,
  delaiMs = ANNULER_PENDANT_MS,
}: {
  /** Le nom de ce tiroir, unique sur son écran : avec l'adresse, il range ses traces. */
  nom: string;
  /**
   * L'écriture destructrice, appelée une fois par élément à la fermeture du
   * tiroir, ou à l'ouverture de la page suivante. Peut refuser (un chantier
   * facturé le fait), et le refus ramène la ligne avec son motif plutôt que de
   * la laisser disparaître à tort. `charge` : ce que le geste lui a confié.
   */
  valider: (id: string, charge: Charge | undefined) => Promise<ResultatValidation>;
  /** L'identifiant sous lequel une ligne se rejoue sur une page neuve, `null` : nulle part. Par défaut, le sien. */
  idDurable?: (id: string) => string | null;
  delaiMs?: number;
}) {
  const [enAttente, setEnAttente] = useState<Retrait[]>([]);
  const [erreur, setErreur] = useState<string | null>(null);
  /** Ce que la validation a refusé : la ligne revient, et dit pourquoi. */
  const [refuses, setRefuses] = useState<Record<string, string>>({});
  const [compteARebours, setCompteARebours] = useState<CompteARebours | null>(null);
  const router = useRouter();

  // Le minuteur et la pile vivent aussi en référence : les sorties de secours
  // (départ de page, démontage) s'exécutent hors rendu et ne peuvent pas lire
  // un état React.
  //
  // **La pile s'écrit dans la référence AU MOMENT DU GESTE — 4 octobre 2026.**
  // Elle y était recopiée depuis l'état par un effet, donc APRÈS le rendu : un
  // second appui dans la foulée (« Remettre le modèle Atlas » juste après une
  // croix) appelait `fermer()` sur une pile encore vide. Le retrait ne
  // s'écrivait pas avant la remise, et partait six secondes plus tard : la
  // ligne que le bouton remettait était effacée. La référence est donc la
  // source, et l'état n'en est que la copie peinte. Ni le rendu ni une
  // fonction de mise à jour n'y touchent : seuls les gestes l'écrivent
  // (`test-fiche-entretien-e2e.ts`, le retrait aussitôt suivi de « Remettre »).
  const minuteur = useRef<ReturnType<typeof setTimeout> | null>(null);
  const enAttenteRef = useRef<Retrait[]>([]);
  /**
   * **Ce qui s'écrit, encore masqué — 17 décembre 2026.** Le tiroir fermé, la
   * pile se vidait AVANT l'appel au serveur : la ligne retirée reparaissait, son
   * montant revenait dans le total (1 140 €, puis 840 €, puis 480 € sur une
   * facture, relevé au navigateur par `test-corriger-la-facture-e2e`), puis
   * repartait à la réponse. Elle reste masquée jusqu'à la réponse de SON
   * écriture, et pas au-delà : un succès laisse l'écran la retirer de sa liste,
   * un refus la ramène avec son motif. « Annuler » ne la vise plus, elle n'est
   * plus dans le tiroir.
   */
  const [enEcriture, setEnEcriture] = useState<string[]>([]);
  /**
   * **Écrit, masqué jusqu'à la page redemandée — 27 décembre 2026.** Un écran
   * dont la liste vient du serveur ne la retire qu'au retour de la page
   * redemandée : entre la réponse de l'écriture et ce retour, la ligne
   * reparaissait. Les deux prix d'un devis fournisseur retiré revenaient
   * 48 ms sur un serveur local, plus longtemps au téléphone
   * (`test-fournisseurs-devis-e2e`, étape 7 ter). Elle reste masquée jusqu'à ce
   * que la page redemandée soit peinte, pas au-delà : la note réenregistrée
   * (ci-dessus) reparaît avec elle.
   */
  const [ecrits, setEcrits] = useState<string[]>([]);
  const [rafraichit, rafraichir] = useTransition();
  // La page redemandée peinte, le masque tombe dans le même rendu : l'état se
  // règle sur le changement de `rafraichit` pendant le rendu, comme React le
  // prescrit, plutôt que par un effet qui repeignait une fois de plus.
  const [rafraichissait, setRafraichissait] = useState(rafraichit);
  if (rafraichit !== rafraichissait) {
    setRafraichissait(rafraichit);
    if (!rafraichit && ecrits.length > 0) setEcrits([]);
  }
  const enEcritureRef = useRef<string[]>([]);
  const poserEnEcriture = useCallback((ids: string[]) => {
    enEcritureRef.current = ids;
    setEnEcriture(ids);
  }, []);
  const validerRef = useRef(valider);
  const idDurableRef = useRef(idDurable);
  const cleDesTraces = `${PREFIXE_DES_TRACES}${usePathname()}|${nom}`;
  const cleRef = useRef(cleDesTraces);
  useEffect(() => {
    validerRef.current = valider;
    idDurableRef.current = idDurable;
    cleRef.current = cleDesTraces;
  });

  const poserLaPile = useCallback((pile: Retrait[]) => {
    enAttenteRef.current = pile;
    setEnAttente(pile);
    // Au geste, dans le même tour : une page rechargée l'instant d'après doit
    // trouver la trace (`reprendreLesTraces`).
    inscrireLesTraces(
      cleRef.current,
      pile.flatMap((r) =>
        lignesDu(r).flatMap((id) => {
          const durable = idDurableRef.current ? idDurableRef.current(id) : id;
          return durable === null ? [] : [{ id: durable, ...(r.charge === undefined ? {} : { charge: r.charge }) }];
        })
      )
    );
  }, []);

  const ecrire = useCallback(
    async (aEcrire: readonly Trace[]) => {
      let auMoinsUn = false;
      for (const { id, charge } of aEcrire) {
        try {
          const resultat = await validerRef.current(id, charge);
          if (resultat && resultat.succes === false) {
            // Le serveur a refusé : la ligne revient. Ne pas la laisser
            // disparaître de l'écran alors qu'elle existe toujours en base
            // serait le pire des deux mondes.
            setRefuses((cur) => ({ ...cur, [id]: resultat.erreur ?? "Ce retrait a été refusé." }));
          } else {
            auMoinsUn = true;
            setEcrits((cur) => [...cur, id]);
          }
        } catch {
          setRefuses((cur) => ({
            ...cur,
            [id]: "Ce retrait n'a pas pu être enregistré. Il reste en place.",
          }));
        } finally {
          poserEnEcriture(enEcritureRef.current.filter((e) => e !== id));
        }
      }
      // **Après l'écriture, jamais avant.** Redemander la page pendant que le
      // tiroir est encore ouvert la ferait revenir avec la ligne qu'on vient
      // de masquer, et « Annuler » n'aurait plus rien à annuler.
      //
      // `router` traverse le démontage : l'écriture part souvent au moment où
      // il touche un onglet, et c'est l'écran d'ARRIVÉE qu'il faut alors
      // redemander — celui où il regarde.
      if (auMoinsUn) rafraichir(() => router.refresh());
    },
    [router, poserEnEcriture, rafraichir]
  );

  /**
   * Ferme le tiroir et rend les retraits définitifs.
   *
   * **Rend la promesse de l'écriture** : un geste qui dépend de ce qui est en
   * base (« Remettre le modèle Atlas », 29 septembre 2026) doit l'attendre, sans
   * quoi il lirait une ligne que le retrait effacera juste après.
   */
  const fermer = useCallback(async () => {
    if (minuteur.current) {
      clearTimeout(minuteur.current);
      minuteur.current = null;
    }
    setCompteARebours(null);
    const aEcrire = enAttenteRef.current.flatMap((r) =>
      lignesDu(r).map((id) => ({ id, ...(r.charge === undefined ? {} : { charge: r.charge }) }))
    );
    if (aEcrire.length === 0) return;
    poserEnEcriture([...enEcritureRef.current, ...aEcrire.map((t) => t.id)]);
    poserLaPile([]);
    await ecrire(aEcrire);
  }, [ecrire, poserLaPile, poserEnEcriture]);

  const armer = useCallback(() => {
    if (minuteur.current) clearTimeout(minuteur.current);
    minuteur.current = setTimeout(() => void fermer(), delaiMs);
    setCompteARebours({ depuis: Date.now(), dureeMs: delaiMs });
  }, [fermer, delaiMs]);

  const poser = useCallback(
    (retrait: Retrait) => {
      const lignes = lignesDu(retrait);
      setErreur(null);
      setRefuses((cur) => {
        if (!lignes.some((id) => id in cur)) return cur;
        const suite = { ...cur };
        for (const id of lignes) delete suite[id];
        return suite;
      });
      poserLaPile([...enAttenteRef.current.filter((r) => r.id !== retrait.id), retrait]);
      armer();
    },
    [armer, poserLaPile]
  );
  const retirer = useCallback(
    (id: string, libelle: string, charge?: Charge) => poser({ id, libelle, ...(charge === undefined ? {} : { charge }) }),
    [poser]
  );
  /** Plusieurs lignes d'un même geste : un seul « Annuler » les rend toutes. */
  const retirerEnsemble = useCallback(
    (ids: readonly string[], libelle: string, charge?: Charge) =>
      poser({ id: ids.join(" "), libelle, membres: [...ids], ...(charge === undefined ? {} : { charge }) }),
    [poser]
  );

  /**
   * Annule **le dernier** retrait, et lui seul.
   *
   * Un « Annuler » unique visant toujours la même ligne rendrait la première
   * quand on retire la deuxième : l'annulation supprimerait. C'est pourquoi le
   * tiroir porte l'identifiant du dernier retrait, et non un libellé général.
   */
  const annuler = useCallback(() => {
    const pile = enAttenteRef.current.slice(0, -1);
    poserLaPile(pile);
    // Le tiroir vidé n'a plus rien à écrire : le minuteur doit s'éteindre,
    // sinon il ferme un tiroir déjà fermé et, pire, un retrait ultérieur
    // hériterait d'un délai déjà entamé.
    if (pile.length === 0 && minuteur.current) {
      clearTimeout(minuteur.current);
      minuteur.current = null;
      setCompteARebours(null);
    }
  }, [poserLaPile]);

  const estRetire = useCallback(
    (id: string) => enAttente.some((r) => lignesDu(r).includes(id)) || enEcriture.includes(id) || ecrits.includes(id),
    [enAttente, enEcriture, ecrits]
  );

  // Quitter l'écran vaut fermeture du tiroir. Sans cela, un retrait suivi d'un
  // départ immédiat ne s'écrirait jamais — et le patron retrouverait la ligne.
  // Le démontage, l'écran quitté sans quitter la page : elle vit encore, et
  // l'écriture part. La page quittée, elle, n'écrit rien : ses traces attendent
  // la page suivante (ci-dessous), et l'appli passée en arrière-plan reprend son
  // minuteur au retour.
  useEffect(() => () => void fermer(), [fermer]);

  // Ce que la page précédente du même écran a laissé : il ne l'a pas annulé, il
  // est parti. Masqué dès la première peinture, écrit aussitôt.
  useEffect(() => {
    const traces = reprendreLesTraces(cleDesTraces);
    if (traces.length === 0) return;
    poserEnEcriture([...enEcritureRef.current, ...traces.map((t) => t.id)]);
    void ecrire(traces);
  }, [cleDesTraces, ecrire, poserEnEcriture]);

  const dernier = enAttente.length > 0 ? enAttente[enAttente.length - 1] : null;

  return {
    /** Marque une ligne comme retirée. Rien n'est encore écrit. */
    retirer,
    retirerEnsemble,
    /** Défait le dernier retrait — celui que le tiroir désigne. */
    annuler,
    /** Rend les retraits définitifs sans attendre le minuteur. */
    fermer,
    estRetire,
    /** Le retrait que le tiroir désigne, ou `null` quand il est fermé. */
    dernier,
    /** Les lignes en attente, celles d'un retrait d'ensemble comprises : « Retiré » ou « Retirés ». */
    nombre: enAttente.reduce((n, r) => n + lignesDu(r).length, 0),
    /** Pour la barre qui diminue : le minuteur armé, ou `null`. */
    compteARebours,
    /** Motif d'un refus du serveur, par identifiant. La ligne est revenue. */
    refuses,
    erreur,
    setErreur,
  };
}
