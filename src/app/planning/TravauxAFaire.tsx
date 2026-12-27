"use client";

import { useEffect, useRef, useState } from "react";
import VisionneusePhoto from "@/components/atlas/VisionneusePhoto";
import { colors, font, surPlein, voile } from "@/lib/design-tokens";
import { ACCEPT_PHOTOS } from "@/lib/exif";
import { TRAVAIL_MAX, enDeuxParts, type TravauxAffiches } from "@/lib/taches-du-devis";
import {
  PHOTOS_MAX_PAR_CHANTIER,
  PHOTOS_MAX_PAR_RETOUR,
  PHOTOS_PAR_SELECTION,
  limiterLaSelection,
  placesRestantes,
  refusDesPhotosDuRetour,
} from "@/lib/photos-plafonds";
import {
  casesDuJour,
  phraseDeCeQuiManque,
  retourModifiable,
  type ReglesDuRetour,
  type TacheDuRetour,
} from "@/lib/retour-intervention";
import {
  HEURES_PROPOSEES,
  MINUTES_PROPOSEES,
  enHeuresEtMinutes,
  libelleHeures,
  libelleMinutes,
  minutesDe,
} from "@/lib/heures-d-intervention";
import { libelleNumeroIntervenant } from "@/lib/services-a-la-personne";
import {
  ajouterPhotoDuRetourAction,
  etatDuRetourAction,
  modifierLeRetourAction,
  poserLeRetourAction,
} from "./retour-actions";
import { ajouterTravailAction, enleverTravailAction } from "./actions";

/**
 * « TRAVAUX À FAIRE » — le bandeau qui se déplie sur la fiche d'intervention.
 *
 * ───────────────────────────────────────────────────────────────────────────
 * **SA PLANCHE DU 19 SEPTEMBRE 2026**, la sixième de la fiche d'intervention
 * (`appli/fiche-intervention-sixieme.html`), codée sur son *« tu peux coder
 * exactement cette planche »*. Elle remplace le bandeau « Fin de chantier »
 * du 8 septembre — même idée, un bandeau qui se déplie sous la note —, avec
 * quatre décisions nouvelles, toutes de lui :
 *
 * · **le bandeau porte le nom de ce qu'il contient.** *« Fin de chantier, ce
 *   qu'il y a à l'intérieur c'est pas ça, ça veut rien dire. »* Une barre
 *   « Travaux à faire », le compte à droite — « 4 lignes », « 2 sur 4 faits »,
 *   « tout est fait » —, un chevron : la barre EST la poignée, plus de gros
 *   bouton vert pour l'ouvrir ;
 * · **les lignes du devis vivent DEDANS, et nulle part ailleurs.** *« Un
 *   devis de trois pages, ça va faire trop long sur le planning si c'est
 *   visible tout le temps. »* Fermé, le bandeau tient une ligne. Sa
 *   proposition A du 9 septembre (la liste s'efface à l'ouverture parce
 *   qu'elle devient les cases) n'a plus lieu d'être : il n'y a plus qu'une
 *   liste ;
 * · **le retour part TOUJOURS.** *« Il faut qu'on puisse l'envoyer même si on
 *   ne met pas de photo ou si tout n'est pas coché, parce qu'un chantier de
 *   8 jours, il faut pouvoir faire plusieurs retours d'intervention jour après
 *   jour. »* Le bouton s'appelle donc « Envoyer le retour du jour », il est
 *   toujours actif, et ce que le patron attend encore se lit en gris dessous
 *   — un rappel, plus un verrou (`ceQuiManque`) ;
 * · **une fois parti, on dit OÙ le retrouver.** *« À la place de C'est parti,
 *   marque quelque chose pour qu'on comprenne que c'est à retrouver dans la
 *   catégorie Terminés, dans Retour d'intervention. »* — et sans point entre
 *   les deux (sa remarque du même jour).
 *
 * ───────────────────────────────────────────────────────────────────────────
 * **CE QUI NE SE NÉGOCIE PAS ICI, et qui tient du 8 septembre.**
 *
 * · **aucun montant** — ce composant n'en reçoit aucun ;
 * · **la règle qui dit ce qui manque est PURE** (`src/lib/retour-intervention.ts`) ;
 * · **la case cochée est RONDE** (`test-boutons-arrondis.ts`), remplie du vert
 *   plein — le seul aplat de la fiche, et c'est un fait.
 *
 * ───────────────────────────────────────────────────────────────────────────
 * **POURQUOI IL CHARGE SON PROPRE ÉTAT.** `FeuilleChantier` vit au milieu d'un
 * écran de deux mille cinq cents lignes ; il demande donc ce qu'il lui faut à
 * l'ouverture, en une seule requête. Le dernier retour envoyé pré-coche ses
 * cases : le soir 3, il retrouve ce qu'il a coché le soir 2.
 *
 * ───────────────────────────────────────────────────────────────────────────
 * **LE RETOUR ENVOYÉ SE MODIFIE — sa demande du 25 septembre 2026 :** *« j'ai
 * envoyé un retour sans faire exprès, il faut que je puisse le modifier juste
 * en recliquant sur le bouton 1 retour envoyé ; ça rouvre la même rubrique, je
 * modifie, je renvoie, et ça modifie le retour envoyé, ça n'en envoie pas un
 * deuxième ! »* La barre ouvre le retour du jour, vierge de photos et de mot ;
 * « 1 retour envoyé » rouvre le DERNIER tel qu'il est parti, et le bouton le
 * réécrit (`modifierLeDernierRetour`).
 *
 * **LE JOUR MÊME, ET SEULEMENT LUI** — sa précision du même soir : *« le
 * jour 2 ne doit pas ouvrir le rapport du jour 1 ; lorsque le jour 1 est
 * passé on ne peut plus le modifier »*. Un retour parti avant aujourd'hui
 * n'est plus un bouton : il dit ce qui est parti, et le retour du jour part
 * de la barre (`retourModifiable`). La journée où la fiche est ouverte ne
 * compte pas : le 26, depuis la fiche du 28, le retour du 26 se rouvre.
 *
 * ───────────────────────────────────────────────────────────────────────────
 * **SA PLANCHE A DU 6 NOVEMBRE 2026** (`appli/soignee/fiche-travaux.html`),
 * choisie devant une B plus poussée : *« on garde la A »*. Même place, même
 * ordre, même barre que la fiche de sécurité ; ce qui change se lit mieux :
 * le nom du travail en grand et sa quantité à droite (`enDeuxParts`), des
 * cases de trente points, un trait sous la barre qui se remplit, les photos
 * quatre par rang, la case « À signaler » qui grandit avec le texte (la
 * troisième ligne se cachait), le bouton sur toute la largeur. Un travail
 * fait passe en encre douce : le gris clair d'avant ne se lisait pas au
 * soleil.
 */

/**
 * « COMBIEN D'HEURES ? » — le crédit d'impôt de ses clients, lot 2 (sa planche
 * du 8 novembre 2026, `appli/soignee/credit-d-impot.html`, « Retour du jour »).
 * Une ligne par intervenant que le serveur a retenu pour aujourd'hui
 * (`heuresDuRetour`), deux roulettes natives, et les heures partent avec le
 * retour. `null` : la section n'existe pas, et le retour part comme avant.
 */
type HeuresDuJour = {
  pour: string;
  intervenants: { numero: number; libelle: string; minutes: number }[];
};

/** Le dernier retour parti, tel que la fiche le rouvre pour le modifier. */
type RetourParti = {
  id: string;
  poseLe: string;
  taches: TacheDuRetour[];
  photos: { id: string; storageKey: string }[];
  aSignaler: string | null;
};
export default function TravauxAFaire({
  chantierId,
  lignes,
  retoursEnvoyes,
  dernierRetourLe,
  duDevis: duDevisLu,
  ecriture,
  travauxChanges,
}: {
  chantierId: string;
  /**
   * Les lignes du devis, telles que la fiche les a déjà lues — pour le compte
   * du bandeau fermé (« 4 lignes ») sans une requête de plus.
   */
  lignes: readonly string[];
  /** Combien de retours ce chantier a déjà envoyés, lu avec la feuille. */
  retoursEnvoyes: number;
  /** Quand le dernier est parti, lu avec la feuille — `null` s'il n'y en a aucun. */
  dernierRetourLe: string | null;
  /**
   * Combien des premières lignes viennent du devis : elles ne s'enlèvent pas
   * ici. La liste, elle, se complète toujours, devis ou pas — sa règle du
   * 26 décembre 2026 : *« en aucun cas que ça ne rajoute un travail sur le
   * devis »* ; ce qui s'ajoute ici reste sur la fiche.
   */
  duDevis: number;
  /** Faux pour qui ne fait que lire le planning : ni champ, ni croix. */
  ecriture: boolean;
  /** La liste a changé : la feuille la garde pour la prochaine ouverture. */
  travauxChanges: (liste: TravauxAffiches) => void;
}) {
  const [ouvert, setOuvert] = useState(false);
  const [charge, setCharge] = useState(false);
  const [regles, setRegles] = useState<ReglesDuRetour>({ demande: false, photoExigee: false });
  const [taches, setTaches] = useState<TacheDuRetour[]>(
    lignes.map((libelle) => ({ libelle, faite: false }))
  );
  const [photos, setPhotos] = useState<{ id: string; storageKey: string }[]>([]);
  const [reprises, setReprises] = useState<ReadonlySet<string>>(new Set());
  const [aSignaler, setASignaler] = useState("");
  const [envoyes, setEnvoyes] = useState(retoursEnvoyes);
  // « Retour du jour envoyé » n'est vrai que le temps de la session, et pour le
  // premier ; ensuite c'est le compte qui parle — « 2 retours envoyés », comme
  // sur sa planche —, et en rouvrant la fiche demain, « 1 retour envoyé ».
  const [vientDePartir, setVientDePartir] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [aFaire, setAFaire] = useState<readonly string[]>(lignes);
  // Relu avec la liste, à chaque lecture : la dernière croix sur la main peut
  // rendre la place au brouillon du devis, dont les lignes ne s'enlèvent pas.
  const [duDevis, setDuDevis] = useState(duDevisLu);
  const [dernier, setDernier] = useState<RetourParti | null>(null);
  const [enModification, setEnModification] = useState(false);
  const [dernierLe, setDernierLe] = useState(dernierRetourLe);
  const modifiable = dernierLe !== null && retourModifiable(dernierLe, new Date());
  const [refus, setRefus] = useState<string | null>(null);
  const [rangOuvert, setRangOuvert] = useState<number | null>(null);
  const [heures, setHeures] = useState<HeuresDuJour | null>(null);
  const champ = useRef<HTMLInputElement>(null);
  const mot = useRef<HTMLTextAreaElement>(null);

  // **La case « À signaler » grandit avec ce qu'on écrit** : à deux lignes, la
  // troisième se cachait, et un salarié qui relit ce qu'il envoie ne voyait
  // pas tout. La hauteur suit le texte, y compris celui d'un retour rouvert.
  useEffect(() => {
    const t = mot.current;
    if (!t) return;
    t.style.height = "auto";
    t.style.height = `${t.scrollHeight + 2}px`;
  }, [aSignaler, ouvert, charge]);

  // **Chargé à l'OUVERTURE, pas au montage.** La fiche d'un chantier se déplie
  // souvent sans qu'on aille jusqu'aux travaux : charger d'office ferait une
  // requête par chantier ouvert, sur un réseau de chantier.
  /**
   * Remplir la rubrique pour l'un des deux gestes. **Modifier** reprend le
   * dernier retour tel qu'il est parti : ses cases, ses photos, son mot.
   * **Le retour du jour** repart de ses cases, pas d'un écran vierge qui lui
   * ferait tout recocher ; les photos et le mot, eux, sont ceux du jour — un
   * retour est une preuve datée.
   */
  function remplir(modifier: boolean, parti: RetourParti | null, lignesDuDevis: readonly string[]) {
    setRefus(null);
    if (modifier && parti) {
      setTaches(parti.taches.map((t) => ({ libelle: t.libelle, faite: t.faite })));
      setReprises(new Set(parti.photos.map((p) => p.id)));
      setASignaler(parti.aSignaler ?? "");
      // Une photo du retour retirée du chantier depuis reste montrée : sans
      // elle, il ne pourrait plus la décocher.
      setPhotos((avant) => [...avant, ...parti.photos.filter((p) => !avant.some((a) => a.id === p.id))]);
      return;
    }
    setTaches(casesDuJour(lignesDuDevis, parti?.taches ?? null));
    setReprises(new Set());
    setASignaler("");
  }

  // **Chargé à l'OUVERTURE, pas au montage.** La fiche d'un chantier se déplie
  // souvent sans qu'on aille jusqu'aux travaux : charger d'office ferait une
  // requête par chantier ouvert, sur un réseau de chantier.
  useEffect(() => {
    if (!ouvert || charge) return;
    let vivant = true;
    etatDuRetourAction(chantierId)
      .then((etat) => {
        if (!vivant) return;
        const parti = etat.retour
          ? {
              id: etat.retour.id,
              poseLe: etat.retour.poseLe,
              taches: etat.retour.taches,
              photos: etat.retour.photos,
              aSignaler: etat.retour.aSignaler,
            }
          : null;
        setRegles(etat.regles);
        setHeures(etat.heures);
        setPhotos(etat.photos);
        setEnvoyes(etat.envoyes);
        setAFaire(etat.aFaire);
        setDuDevis(etat.duDevis);
        setDernier(parti);
        setDernierLe(parti?.poseLe ?? null);
        remplir(enModification, parti, etat.aFaire);
        setCharge(true);
      })
      .catch(() => {
        if (vivant) setRefus("Impossible de lire ce chantier pour l'instant.");
      });
    return () => {
      vivant = false;
    };
  }, [ouvert, charge, chantierId, enModification]);

  /** La barre : le retour du jour. Un second appui referme. */
  function basculerLaBarre() {
    if (ouvert) {
      setOuvert(false);
      return;
    }
    setEnModification(false);
    if (charge) remplir(false, dernier, aFaire);
    setOuvert(true);
  }

  /** « 1 retour envoyé » : le rouvrir pour le modifier. Un second appui referme. */
  function rouvrirLeRetour() {
    if (!modifiable) return;
    if (ouvert && enModification) {
      setOuvert(false);
      return;
    }
    setEnModification(true);
    if (charge) remplir(true, dernier, aFaire);
    setOuvert(true);
  }

  const [nouveau, setNouveau] = useState("");
  const [ecritureEnCours, setEcritureEnCours] = useState(false);

  /**
   * Ajouter ou enlever un travail écrit à la main. Le serveur rend la liste
   * entière : c'est elle qui fait foi, et les cases déjà cochées le restent.
   */
  async function changerLesTravaux(geste: () => ReturnType<typeof ajouterTravailAction>) {
    setEcritureEnCours(true);
    setRefus(null);
    const r = await geste();
    setEcritureEnCours(false);
    if (!r.ok) {
      setRefus(r.raison);
      return false;
    }
    setAFaire(r.taches);
    setDuDevis(r.duDevis);
    setTaches((avant) => casesDuJour(r.taches, avant));
    travauxChanges({ taches: r.taches, duDevis: r.duDevis });
    return true;
  }

  async function ajouterLeTravail() {
    const libelle = nouveau.trim();
    if (!libelle || ecritureEnCours) return;
    if (await changerLesTravaux(() => ajouterTravailAction(chantierId, libelle))) setNouveau("");
  }

  // Les travaux ne se changent que sur le retour du jour : modifier celui
  // d'hier ne réécrit pas la liste du chantier.
  const ecrireIci = ecriture && !enModification;
  const faites = taches.filter((t) => t.faite).length;
  const manque = phraseDeCeQuiManque({ taches, photos: reprises.size }, regles);

  async function envoyer() {
    setEnvoi(true);
    setRefus(null);
    const quoi = {
      taches,
      photoIds: [...reprises],
      aSignaler: aSignaler.trim() || null,
      heures: heures ? heures.intervenants.map((i) => ({ numero: i.numero, minutes: i.minutes })) : null,
    };
    const aModifier = enModification && modifiable ? dernier : null;
    const r = aModifier
      ? await modifierLeRetourAction(chantierId, aModifier.id, quoi).then((m) =>
          m.ok ? { ok: true as const, id: aModifier.id } : m
        )
      : await poserLeRetourAction(chantierId, quoi);
    setEnvoi(false);
    // **Le refus s'affiche.** Le 11 août 2026, « Impossible d'enregistrer la
    // note » ne pouvait être expliqué par personne, faute d'avoir laissé le
    // refus arriver jusqu'à l'écran.
    if (!r.ok) {
      setRefus(r.raison);
      return;
    }
    // Ce qui vient de partir est le nouveau dernier : c'est lui qu'un appui
    // sur « 1 retour envoyé » rouvrira, sans relire le chantier.
    const poseLe = aModifier ? aModifier.poseLe : new Date().toISOString();
    setDernierLe(poseLe);
    setDernier({
      id: r.id,
      poseLe,
      taches,
      photos: photos.filter((p) => reprises.has(p.id)),
      aSignaler: quoi.aSignaler,
    });
    // Modifier réécrit le retour : le compte ne bouge pas.
    if (!aModifier) {
      setEnvoyes((n) => n + 1);
      setVientDePartir(true);
    }
    // Les photos et le mot repartent vides pour demain ; les cases restent.
    setReprises(new Set());
    setASignaler("");
    setEnModification(false);
    setOuvert(false);
  }

  /**
   * **Plusieurs photos d'un coup depuis la photothèque** — sa demande du
   * 20 septembre 2026 : *« j'ouvre la photothèque et j'en sélectionne
   * plusieurs »*. Chacune part à son tour et se coche en arrivant ; les bornes
   * viennent de `photos-plafonds.ts` : 10 par ouverture, jamais plus que ce
   * qui reste à cocher sur ce retour, ni que ce qui reste sur le chantier.
   */
  async function ajouterDesPhotos(choisies: File[]) {
    setRefus(null);
    const { retenues, raison } = limiterLaSelection(choisies, {
      parSelection: Math.min(
        PHOTOS_PAR_SELECTION.retour,
        placesRestantes(reprises.size, PHOTOS_MAX_PAR_RETOUR)
      ),
      restantesSurLeChantier: placesRestantes(photos.length, PHOTOS_MAX_PAR_CHANTIER),
    });
    if (raison) setRefus(raison);
    for (const fichier of retenues) {
      const corps = new FormData();
      corps.set("chantierId", chantierId);
      corps.set("fichier", fichier);
      const r = await ajouterPhotoDuRetourAction(corps);
      if (!r.ok) {
        setRefus(r.raison);
        continue;
      }
      setPhotos((avant) => [...avant, { id: r.id, storageKey: r.storageKey }]);
      // Une photo qu'il vient de prendre est une photo qu'il veut montrer :
      // la lui faire cocher ensuite serait un geste de plus, avec des gants.
      setReprises((avant) => new Set([...avant, r.id]));
    }
  }

  /** Cocher une photo déjà là — sous le plafond du retour, et il le dit. */
  function basculer(id: string) {
    const apres = new Set(reprises);
    if (apres.has(id)) {
      apres.delete(id);
      setRefus(null);
    } else {
      const trop = refusDesPhotosDuRetour(apres.size + 1);
      if (trop) {
        setRefus(trop);
        return;
      }
      apres.add(id);
    }
    setReprises(apres);
  }

  // « 6 travaux », plus « 6 lignes » : la fiche ne montre plus que les travaux
  // (`seFaitSurLeChantier`), et c'est son mot à lui.
  const compte =
    taches.length === 0
      ? "aucun travail"
      : faites === 0
        ? `${taches.length} ${taches.length > 1 ? "travaux" : "travail"}`
        : faites === taches.length
          ? "Tout est fait"
          : `${faites} sur ${taches.length} fait${faites > 1 ? "s" : ""}`;
  const avance = taches.length === 0 ? 0 : (100 * faites) / taches.length;

  return (
    <div data-atlas="travaux-a-faire" className="mt-3.5">
      {/* La barre : une seule forme pour le nom, le compte et le chevron. Le
          rayon est sur le CONTENANT, et le bouton emplit toute la barre — la
          poignée est la barre entière, pas un mot dedans. */}
      <div
        className="overflow-hidden rounded-[12px]"
        style={{ background: colors.card, boxShadow: `inset 0 0 0 1px ${colors.line}` }}
      >
        <button
          type="button"
          data-atlas="ouvrir-travaux"
          aria-expanded={ouvert && !enModification}
          onClick={basculerLaBarre}
          className="relative flex min-h-[54px] w-full items-center gap-2.5 pl-4 pr-3.5 text-left"
          style={{ background: voile(colors.plein, 0.16) }}
        >
          <span
            className="min-w-0 flex-1 text-[16px] leading-[1.2]"
            style={{ fontFamily: font.display, color: colors.rust }}
          >
            Travaux à faire
          </span>
          <span
            data-atlas="compte-des-travaux"
            className="flex-none text-[14px] font-bold tabular-nums"
            style={{ color: colors.rust }}
          >
            {compte}
          </span>
          <svg
            width="16"
            height="16"
            viewBox="0 0 20 20"
            fill="none"
            aria-hidden="true"
            className="flex-none transition-transform duration-300"
            style={{ color: colors.rust, transform: ouvert ? "rotate(180deg)" : "none" }}
          >
            <path
              d="M5 8l5 5 5-5"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          {/* Le compte, d'un coup d'œil : un trait qui se remplit à chaque
              travail coché. Il dit la même chose que « 3 sur 6 faits ». */}
          {taches.length > 0 && (
            <span
              aria-hidden="true"
              data-atlas="avance-des-travaux"
              className="absolute inset-x-0 bottom-0 h-[3px]"
              style={{ background: voile(colors.plein, 0.22) }}
            >
              <span
                className="block h-full transition-[width] duration-500 ease-out"
                style={{ width: `${avance}%`, background: colors.plein }}
              />
            </span>
          )}
        </button>

        {/* Le pli : une grille 0fr → 1fr, rien à mesurer, et le contenu
            glisse en s'ouvrant. */}
        <div
          className="grid transition-[grid-template-rows] duration-300"
          style={{ gridTemplateRows: ouvert ? "1fr" : "0fr" }}
        >
          <div className="min-h-0 overflow-hidden px-3.5">
            {ouvert && !charge ? (
              <p className="m-0 py-3 text-[13.5px]" style={{ color: colors.muted }}>
                {refus ?? "Un instant…"}
              </p>
            ) : charge ? (
              <div className="pb-3.5 pt-2.5">
                {taches.length === 0 && !ecrireIci ? (
                  <p className="m-0 text-[14px] leading-[1.5]" style={{ color: colors.inkSoft }}>
                    Aucun travail sur le devis. Vous pouvez quand même poser une photo et un mot.
                  </p>
                ) : (
                  taches.map((t, rang) => {
                    const { quoi, combien } = enDeuxParts(t.libelle);
                    return (
                    <div key={`${t.libelle}-${rang}`} className="relative flex items-center">
                    {/* Le filet commence après la case : il sépare les noms,
                        pas les ronds. */}
                    {rang > 0 && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute left-[44px] right-0 top-0 h-px"
                        style={{ background: colors.lineSoft }}
                      />
                    )}
                    <button
                      type="button"
                      aria-pressed={t.faite}
                      data-atlas="tache-du-retour"
                      onClick={() =>
                        setTaches((avant) =>
                          avant.map((x, i) => (i === rang ? { ...x, faite: !x.faite } : x))
                        )
                      }
                      className="flex min-h-[60px] w-full items-center gap-3.5 py-2.5 text-left"
                    >
                      {/* Trente pixels, et la LIGNE ENTIÈRE est la cible :
                          on vise mal avec des gants, sur un écran sale.
                          RONDE — sa règle du 12 août 2026, la même forme
                          partout (`test-boutons-arrondis.ts`). La coche se
                          TRACE en cochant : le seul mouvement de la fiche. */}
                      <span
                        aria-hidden="true"
                        className="grid h-[30px] w-[30px] flex-none place-items-center rounded-full transition-[background-color,box-shadow] duration-200"
                        style={{
                          backgroundColor: t.faite ? colors.plein : colors.card,
                          color: surPlein,
                          boxShadow: t.faite ? "none" : `inset 0 0 0 1.75px ${colors.vertPale}`,
                        }}
                      >
                        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                          <path
                            d="M3 8.4 6.3 11.7 13 5"
                            stroke="currentColor"
                            strokeWidth="2.6"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeDasharray={22}
                            strokeDashoffset={t.faite ? 0 : 22}
                            className="transition-[stroke-dashoffset] delay-75 duration-300 motion-reduce:transition-none"
                          />
                        </svg>
                      </span>
                      <span
                        className="min-w-0 flex-1 text-[17px] leading-[1.3] [overflow-wrap:anywhere]"
                        style={{ fontFamily: font.display, color: t.faite ? colors.inkSoft : colors.ink }}
                      >
                        {quoi}
                      </span>
                      {combien !== null && (
                        <span
                          className="flex-none whitespace-nowrap text-[14.5px] font-semibold tabular-nums"
                          style={{ color: colors.inkSoft }}
                        >
                          {combien}
                        </span>
                      )}
                    </button>
                    {ecrireIci && rang >= duDevis && (
                      <button
                        type="button"
                        data-atlas="enlever-travail"
                        aria-label={`Enlever ${t.libelle}`}
                        disabled={ecritureEnCours}
                        onClick={() => changerLesTravaux(() => enleverTravailAction(chantierId, rang, t.libelle))}
                        className="-mr-2.5 grid h-11 w-11 flex-none place-items-center rounded-full"
                        style={{ color: colors.muted }}
                      >
                        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                          <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                        </svg>
                      </button>
                    )}
                    </div>
                    );
                  })
                )}

                {/* **Le champ vit sous les lignes qu'il a déjà posées** — sa
                    planche du 7 octobre 2026. Entrée sur le clavier du
                    téléphone ajoute, comme le bouton. */}
                {ecrireIci && (
                  <form
                    data-atlas="ajouter-travail"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void ajouterLeTravail();
                    }}
                    className="mt-1.5 flex items-center gap-2 rounded-[12px] py-1 pl-3.5 pr-1"
                    style={{ background: colors.rustTint, boxShadow: `inset 0 0 0 1px ${colors.lineSoft}` }}
                  >
                    <input
                      type="text"
                      value={nouveau}
                      onChange={(e) => setNouveau(e.target.value)}
                      placeholder="Ajouter un travail"
                      aria-label="Ajouter un travail"
                      enterKeyHint="done"
                      maxLength={TRAVAIL_MAX}
                      className="h-11 min-w-0 flex-1 bg-transparent text-[16px] outline-none"
                      style={{ color: colors.ink }}
                    />
                    <button
                      type="submit"
                      disabled={nouveau.trim() === "" || ecritureEnCours}
                      className="min-h-10 flex-none rounded-full px-3.5 text-[14.5px] disabled:opacity-40"
                      style={{ background: colors.plein, color: surPlein, fontFamily: font.display }}
                    >
                      Ajouter
                    </button>
                  </form>
                )}

                {/* **« Combien d'heures ? », sous les travaux faits** — l'ordre
                    de sa planche. Les roulettes vont de 0 à 24 h, puis de 00 à
                    59 minute par minute (sa règle du 8 novembre 2026, *« il faut
                    pouvoir mettre n'importe quel nombre d'heures »*). */}
                {heures && (
                  <div data-atlas="combien-d-heures" className="mt-4">
                    <span
                      className="text-[13px] font-semibold uppercase tracking-[0.12em]"
                      style={{ color: colors.inkSoft }}
                    >
                      Combien d&apos;heures ?
                    </span>
                    <div className="mt-1">
                      {heures.intervenants.map((i, rang) => {
                        const duree = enHeuresEtMinutes(i.minutes);
                        const poser = (h: number, m: number) => {
                          const total = minutesDe(h, m);
                          if (total === null) return;
                          setHeures((avant) =>
                            avant && {
                              ...avant,
                              intervenants: avant.intervenants.map((x) => (x.numero === i.numero ? { ...x, minutes: total } : x)),
                            }
                          );
                        };
                        // 16 px au moins : en dessous, iOS grossit la page à
                        // l'ouverture de la roulette.
                        const roulette = {
                          backgroundColor: colors.cream,
                          color: colors.ink,
                          boxShadow: `inset 0 0 0 1.5px ${colors.line}`,
                          fontSize: 16,
                        } as const;
                        return (
                          <div
                            key={i.numero}
                            data-atlas="heures-d-un-intervenant"
                            className="relative flex min-h-[64px] items-center gap-2.5 py-2.5"
                          >
                            {rang > 0 && (
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-x-0 top-0 h-px"
                                style={{ background: colors.lineSoft }}
                              />
                            )}
                            <span className="min-w-0 flex-1">
                              <span
                                className="block text-[17px] leading-[1.25] [overflow-wrap:anywhere]"
                                style={{ fontFamily: font.display, color: colors.ink }}
                              >
                                {i.libelle}
                              </span>
                              <span className="mt-0.5 block text-[13.5px]" style={{ color: colors.inkSoft }}>
                                {libelleNumeroIntervenant(i.numero)}
                              </span>
                            </span>
                            <select
                              aria-label={`Heures de ${i.libelle}`}
                              value={duree.heures}
                              onChange={(e) => poser(Number(e.target.value), duree.minutes)}
                              className="min-h-12 flex-none rounded-[10px] px-3 tabular-nums"
                              style={roulette}
                            >
                              {HEURES_PROPOSEES.map((v) => (
                                <option key={v} value={v}>
                                  {libelleHeures(v)}
                                </option>
                              ))}
                            </select>
                            <select
                              aria-label={`Minutes de ${i.libelle}`}
                              value={duree.minutes}
                              onChange={(e) => poser(duree.heures, Number(e.target.value))}
                              className="min-h-12 flex-none rounded-[10px] px-3 tabular-nums"
                              style={roulette}
                            >
                              {MINUTES_PROPOSEES.map((v) => (
                                <option key={v} value={v}>
                                  {libelleMinutes(v)}
                                </option>
                              ))}
                            </select>
                          </div>
                        );
                      })}
                    </div>
                    <p className="m-0 mt-1 text-[13.5px] leading-[1.4]" style={{ color: colors.inkSoft }}>
                      {heures.pour}
                    </p>
                  </div>
                )}

                <div className="mb-2.5 mt-4 flex items-baseline gap-2">
                  <span
                    className="text-[13px] font-semibold uppercase tracking-[0.12em]"
                    style={{ color: colors.inkSoft }}
                  >
                    Photos
                  </span>
                  {/* Le compte n'apparaît qu'avec une photo cochée : sans
                      rien, « 0/10 » annoncerait une règle avant le geste. */}
                  {reprises.size > 0 && (
                    <span
                      className="text-[13px] font-semibold tabular-nums"
                      style={{ color: colors.inkSoft }}
                      data-atlas="compte-photos-retour"
                    >
                      {reprises.size}/{PHOTOS_MAX_PAR_RETOUR}
                    </span>
                  )}
                </div>
                {/* Quatre par rang, carrées : une photo de chantier se
                    reconnaît en grand, pas en timbre-poste. */}
                <div className="grid grid-cols-4 gap-2">
                  {/* **Toucher une vignette l'OUVRE, il ne la décoche plus** —
                      sa capture du 28 septembre 2026 : *« impossible de
                      cliquer pour voir les photos et pouvoir les faire
                      défiler comme on a déjà mis en place »*. Le toucher
                      était pris par la sélection ; il revient à la visionneuse
                      commune, et joindre ou non se choisit DEDANS, photo en
                      grand — comme « Retirer » sur la fiche de sécurité. */}
                  {photos.map((p, i) => {
                    const prise = reprises.has(p.id);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        aria-pressed={prise}
                        aria-label={`Photo ${i + 1} en grand`}
                        data-atlas="photo-du-retour"
                        onClick={() => setRangOuvert(i)}
                        className="aspect-square overflow-hidden rounded-[10px]"
                        style={{
                          opacity: prise ? 1 : 0.45,
                          backgroundColor: colors.rustTint,
                          boxShadow: prise
                            ? `inset 0 0 0 2px ${colors.or}`
                            : `inset 0 0 0 1px ${colors.line}`,
                        }}
                      >
                        <img
                          src={`/api/fichiers/${p.storageKey}`}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => champ.current?.click()}
                    aria-label="Ajouter une photo"
                    data-atlas="ajouter-photo-retour"
                    className="grid aspect-square place-items-center rounded-[10px]"
                    style={{
                      backgroundColor: voile(colors.plein, 0.14),
                      color: colors.rust,
                      boxShadow: `inset 0 0 0 1.5px ${colors.vertPale}`,
                    }}
                  >
                    <svg width="26" height="26" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                      <path d="M10 4v12M4 10h12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                    </svg>
                  </button>
                  {/* **Sans `capture`** : sur un iPhone il IMPOSE l'appareil photo
                      et retire l'accès à la pellicule — celui qui a photographié
                      le matin ne pourrait plus rien joindre l'après-midi. */}
                  <input
                    ref={champ}
                    type="file"
                    accept={ACCEPT_PHOTOS}
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      const choisies = Array.from(e.target.files ?? []);
                      if (choisies.length > 0) void ajouterDesPhotos(choisies);
                      e.target.value = "";
                    }}
                  />
                </div>
                {rangOuvert !== null && photos[rangOuvert] && (
                  <VisionneusePhoto
                    photos={photos.map((p) => `/api/fichiers/${p.storageKey}`)}
                    rang={rangOuvert}
                    onRang={setRangOuvert}
                    onFermer={() => setRangOuvert(null)}
                  >
                    <button
                      type="button"
                      data-atlas="joindre-photo-du-retour"
                      aria-pressed={reprises.has(photos[rangOuvert]!.id)}
                      onClick={() => basculer(photos[rangOuvert]!.id)}
                      className="flex h-11 items-center justify-center rounded-full px-4 text-[11px] font-semibold uppercase"
                      style={{ backgroundColor: voile(surPlein, 0.12), color: colors.orSurEncre, letterSpacing: "0.26em" }}
                    >
                      {reprises.has(photos[rangOuvert]!.id) ? "Ne pas joindre" : "Joindre"}
                    </button>
                  </VisionneusePhoto>
                )}

                <textarea
                  ref={mot}
                  value={aSignaler}
                  onChange={(e) => setASignaler(e.target.value)}
                  placeholder="À signaler, facultatif"
                  data-atlas="a-signaler"
                  rows={2}
                  // **16 px au moins.** En dessous, iOS grossit la page à la mise
                  // au point et l'écran saute sous le doigt.
                  className="mt-4 block min-h-[76px] w-full resize-none overflow-hidden rounded-[10px] px-3.5 py-3 text-[16px] leading-[1.45] outline-none"
                  style={{
                    backgroundColor: voile(colors.or, 0.1),
                    color: colors.ink,
                    boxShadow: `inset 0 0 0 1px ${voile(colors.or, 0.3)}`,
                    caretColor: colors.or,
                  }}
                />

                {/* Toujours actif : il part avec ce qu'il a. Il ne se ferme
                    que le temps de l'envoi — c'est ce qui tient le double appui
                    d'un réseau lent, depuis que l'index unique ne le tient plus
                    (migration 0096). Toute la largeur : sous le pouce. */}
                <button
                  type="button"
                  onClick={() => void envoyer()}
                  disabled={envoi}
                  data-atlas="envoyer-le-retour"
                  className="mt-4 flex min-h-[56px] w-full items-center justify-center rounded-full px-5 text-[17px] font-semibold disabled:opacity-45"
                  style={{ backgroundColor: colors.plein, color: surPlein }}
                >
                  {envoi ? "Un instant…" : enModification ? "Renvoyer le retour" : "Envoyer le retour du jour"}
                </button>

                {/* Ce que le patron attend encore, AVANT l'appui — un rappel,
                    plus un verrou. Et le refus du serveur au même endroit. */}
                {(manque !== "" || refus) && (
                  <p
                    className="mb-0 mt-2.5 text-center text-[14px] leading-[1.45]"
                    style={{ color: refus ? colors.alert : colors.inkSoft }}
                    data-atlas="ce-qui-manque"
                  >
                    {refus ?? manque}
                  </p>
                )}
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* Une fois parti, on dit OÙ le retrouver — et le bandeau reste ouvert
          au lendemain : un chantier de huit jours envoie huit retours. */}
      {/* Le jour même, un appui le rouvre pour le modifier : c'est la seule
          porte vers le retour parti, et elle est là où il le voit. Un autre
          jour, il n'est plus un bouton (`retourModifiable`). */}
      {envoyes > 0 && (
        <button
          type="button"
          data-atlas="retour-envoye"
          data-modifiable={modifiable}
          aria-expanded={modifiable ? ouvert && enModification : undefined}
          disabled={!modifiable}
          onClick={rouvrirLeRetour}
          // La capsule, comme tout ce qu'on appuie (sa règle du 12 août
          // 2026, `test-boutons-arrondis.ts`) : la planche A lui donnait un
          // coin de 12 px, la règle passe avant.
          className="mt-2.5 flex w-full items-center gap-3 rounded-full px-4 py-3 text-left"
          style={{
            backgroundColor: voile(colors.plein, 0.16),
            boxShadow: `inset 0 0 0 1px ${colors.vertPale}`,
          }}
        >
          <span
            aria-hidden="true"
            className="grid h-6 w-6 flex-none place-items-center rounded-full"
            style={{ backgroundColor: colors.plein, color: surPlein }}
          >
            <svg width="14" height="14" viewBox="0 0 12 12" fill="none">
              <path
                d="M2 6.3 4.7 9 10 3"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span className="min-w-0">
            <span
              className="block text-[16px] leading-[1.2]"
              style={{ color: colors.rust, fontFamily: font.display }}
            >
              {vientDePartir && envoyes === 1
                ? "Retour du jour envoyé"
                : `${envoyes} retour${envoyes > 1 ? "s" : ""} envoyé${envoyes > 1 ? "s" : ""}`}
            </span>
            <span className="mt-0.5 block text-[13px] leading-[1.35]" style={{ color: colors.inkSoft }}>
              À retrouver dans Terminés, Retour d&apos;intervention
            </span>
          </span>
        </button>
      )}
    </div>
  );
}
