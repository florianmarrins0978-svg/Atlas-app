"use client";

import { useMemo, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { variableDeLEtat } from "@/lib/couleurs-planning";
import { colors, font, surPlein, voile } from "@/lib/design-tokens";
import { grilleDuMois, moisDecale, JOURS_COURTS, MOIS_LONGS, type CaseMois } from "@/lib/mois";
import { etatDemi, MOT_ETAT, partDeLaBarre, type EtatDemi } from "@/lib/planning-jour";
import { axeDuGeste, pasDuGlissement, type AxeDuGeste } from "@/lib/glissement";
import type { JourIso } from "@/lib/disponibilites";
import { nomDuFerie } from "@/lib/jours-feries";
import { COULEURS_DU_FERIE } from "@/components/atlas/PastilleFerie";
import {
  fondDesJoursDEcole,
  premiersJoursDEcole,
  quiEstALEcole,
  variableEcole,
  variableTexteEcole,
} from "@/lib/jours-d-ecole";

/**
 * LE MOIS AVEC SA CHARGE — le calendrier du planning, extrait pour être
 * employé partout où il faut choisir un jour.
 *
 * ───────────────────────────────────────────────────────────────────────────
 * **Pourquoi ce fichier existe, et pourquoi il ne doit pas se dédoubler.**
 *
 * Sa demande du 22 août 2026 : *« lorsqu'on clique sur "Choisir la date" et que
 * le calendrier s'affiche pour proposer une date au client, on devrait avoir le
 * visuel du calendrier qui se trouve dans la catégorie planning, avec la
 * possibilité de cliquer sur les jours pour voir quels chantiers y sont déjà
 * affectés — comme ça on peut savoir si oui ou non on peut rajouter des clients
 * sur les jours. »* Validé sur planche le même jour
 * (`appli/choisir-la-date.html`, planche 91) : *« cette maquette est parfaite,
 * tu peux coder ça trait pour trait, ne change rien »*.
 *
 * L'écran d'envoi montrait jusque-là un calendrier NU : des ronds, et les jours
 * impossibles simplement éteints. Il refusait un jour **sans jamais dire
 * pourquoi ni ce qui s'y trouvait** — impossible de juger si l'on pouvait
 * quand même s'y glisser.
 *
 * **Ce dessin vivait dans `PlanningClient`, et il en sort d'un bloc.** Le
 * recopier aurait donné deux calendriers qui divergent au premier réglage —
 * exactement ce que `CLAUDE.md` §3 interdit, et le prix serait lourd : deux
 * écrans qui se suivent ne peindraient plus la même journée.
 *
 * ─── Quatre choix de sa planche, et aucun n'est décoratif ─────────────────
 *
 *   1. les jours des autres mois DISPARAISSENT — ils ne portaient rien, et six
 *      cases de chiffres gris se lisent quand même ;
 *   2. les cases sont carrées et espacées : le doigt vise 44 px, et l'œil
 *      sépare les semaines sans un seul trait ;
 *   3. le week-end est une colonne TEINTÉE, pas un chiffre pâle — la teinte se
 *      voit du coin de l'œil ;
 *   4. aujourd'hui porte un cercle d'or, et un retour apparaît dès qu'on s'en
 *      éloigne : sans lui, on se perd à trois mois.
 * ───────────────────────────────────────────────────────────────────────────
 */

/** Ce qu'une demi-journée porte — la forme rendue par `occupationDemi`. */
export type OccupationLue = { pris: readonly unknown[]; charge: number };

export type Curseur = { annee: number; mois: number };

export default function MoisCharge({
  curseur,
  setCurseur,
  aujourdHui,
  jourTouche,
  onToucherJour,
  occupationDe,
  jourRetenu,
  jourRetenus,
  jourRetenusSeconde,
  semaineLue,
  volet,
  voletDetache = false,
  reperePrefixe = "",
  sousLaLegende,
  alsaceMoselle = false,
  signeDuJour,
  ecoleDuJour,
}: {
  curseur: Curseur;
  setCurseur: (maj: (c: Curseur) => Curseur) => void;
  aujourdHui: JourIso;
  /** Le jour REGARDÉ — celui dont la fiche s'ouvre dessous. */
  jourTouche: JourIso | null;
  onToucherJour: (jour: JourIso) => void;
  occupationDe: (jour: JourIso, demi: "matin" | "apres_midi") => OccupationLue;
  /**
   * Les jours RETENUS, peints en plein.
   *
   * **Distinct de `jourTouche`, et il doit le rester** : au planning on touche
   * une journée pour l'ouvrir sans rien retenir. Sur l'écran d'envoi, depuis sa
   * demande du 25 août 2026 — *« je dois pouvoir sélectionner les jours juste
   * en les touchant, pas besoin de cliquer sur proposer »* —, le même doigt
   * fait les deux ; mais c'est L'ÉCRAN qui l'a décidé, pas le calendrier. Un
   * calendrier qui retiendrait de lui-même le ferait aussi au planning, où
   * cela n'a aucun sens.
   */
  jourRetenu?: JourIso | null;
  /**
   * Les jours du chantier proposés au client — peints « le chiffre entouré »,
   * son choix du 17 septembre 2026 (planche `appli/deux-jours-pas-colles.html`,
   * « je choisis la B ») : la case reste papier, le chiffre est dans un cercle
   * plein. `jourRetenu`, lui, garde la case entière : c'est le jour visé au
   * planning, et il ne l'a pas fait changer.
   */
  jourRetenus?: readonly JourIso[];
  /** La seconde proposition, dans l'or de l'application — la cliente choisit entre les deux. */
  jourRetenusSeconde?: readonly JourIso[];
  /**
   * LE LUNDI DE LA SEMAINE QUE LIT LA LISTE DU BAS — teintée dans le mois.
   *
   * **Sa maquette du 3 septembre 2026.** Le planning porte deux navigations :
   * le mois vise, la semaine lit. Toucher un jour du mois amenait déjà la liste
   * sur sa semaine, mais l'inverse ne disait rien — changer de semaine laissait
   * le mois muet, et rien à l'écran ne montrait D'OÙ venait la liste.
   *
   * **Absente ailleurs, et c'est voulu** : l'écran d'envoi n'a pas de liste en
   * dessous, donc aucune semaine à désigner. Sans cette valeur, le mois est
   * exactement celui d'avant, au pixel.
   */
  semaineLue?: JourIso | null;
  /**
   * CE QUI SE DÉPLIE SOUS LA SEMAINE DU JOUR TOUCHÉ.
   *
   * **Sa maquette du 3 septembre 2026, et c'est le cœur du changement.** La
   * fiche d'une journée était rendue SOUS le calendrier entier : il a fallu un
   * `scrollIntoView` pour la ramener sous le doigt, après deux « rien ne
   * s'ouvre quand je touche un jour ». Rendue ici, elle s'ouvre à la place même
   * de la case — le remède n'a plus lieu d'être.
   *
   * **Le calendrier ne décide de rien de son contenu** : il ouvre une place et
   * dit quel jour. Ce qu'on y écrit reste à l'écran qui l'emploie, sans quoi ce
   * composant partagé se mettrait à connaître les chantiers.
   */
  volet?: (jour: JourIso, colonne: string | null) => ReactNode;
  /**
   * LE VOLET PASSE SOUS LE MOIS ENTIER — sa demande du 17 septembre 2026.
   *
   * *« Faire en sorte que le planning apparaisse entier au-dessus de
   * Mr Linotte pour choisir un jour facilement. »* Pendant qu'il choisit un
   * jour d'accueil, la fiche coincée entre deux semaines lui cachait la
   * moitié du mois — sur sa capture, dix jours étaient SOUS elle, dont celui
   * qu'il visait.
   *
   * **Deux effets, et le second n'avait pas été vu :** le volet ne dépend plus
   * de la semaine affichée, donc il SURVIT au mois tourné — or tourner le mois
   * est exactement ce qu'il fait pour atteindre son jour. Le repli qu'il avait
   * fallu écrire sous le calendrier pour ce seul cas n'a plus lieu d'être.
   *
   * **Il n'y a alors plus de colonne à viser** : `volet` reçoit `null`, et
   * c'est la fiche qui décide de ne pas dessiner sa pointe — descendue sous le
   * mois, elle désignerait la case d'à côté.
   */
  voletDetache?: boolean;
  /** Préfixe des repères `data-atlas`, quand deux mois cohabitent sur un écran. */
  reperePrefixe?: string;
  /**
   * Ce qui se pose juste sous la légende : sur le planning, « Couleurs »
   * (sa demande du 29 septembre 2026). L'écran d'envoi n'y met rien.
   */
  sousLaLegende?: ReactNode;
  /**
   * L'entreprise est-elle en Alsace ou en Moselle ? Deux fériés de plus
   * (`src/lib/jours-feries.ts`). Faux par défaut : la liste nationale.
   */
  alsaceMoselle?: boolean;
  /**
   * UN SIGNE À CÔTÉ DU NUMÉRO DU JOUR — sur le planning, la goutte d'un
   * hivernage posé (sa demande du 6 novembre 2026 : *« même bien qu'elle soit
   * sur le mois à côté du jour »*). Le calendrier ne sait pas ce qu'il montre :
   * l'écran le lui donne, jour par jour. Sans lui, la case est celle d'avant.
   */
  signeDuJour?: (jour: JourIso) => ReactNode;
  /**
   * LES APPRENTIS À L'ÉCOLE CE JOUR-LÀ — sa planche du 9 décembre 2026
   * (`appli/soignee/apprentie-ecole.html`). La case se peint à leur couleur,
   * comme le férié, et la légende les nomme. Le calendrier ne sait pas qui est
   * apprenti : l'écran le lui donne, jour par jour (`rangsALEcole`). Sans lui,
   * la case est celle d'avant.
   */
  ecoleDuJour?: (jour: JourIso) => readonly { rang: number; nom: string }[];
}) {
  const retenus = useMemo(
    () => new Set([...(jourRetenus ?? []), ...(jourRetenusSeconde ?? []), ...(jourRetenu ? [jourRetenu] : [])]),
    [jourRetenus, jourRetenusSeconde, jourRetenu]
  );
  // Ce qui se peint en cercle plutôt qu'en case entière, et de quelle couleur.
  const entoures = useMemo(
    () =>
      new Map<string, "premiere" | "seconde">([
        ...(jourRetenus ?? []).map((j) => [j, "premiere"] as const),
        ...(jourRetenusSeconde ?? []).map((j) => [j, "seconde"] as const),
      ]),
    [jourRetenus, jourRetenusSeconde]
  );

  const dAujourdHui = new Date(`${aujourdHui}T12:00:00Z`);
  const surLeMois =
    dAujourdHui.getUTCFullYear() === curseur.annee && dAujourdHui.getUTCMonth() === curseur.mois;

  /**
   * ─── POUSSER LE MOIS DU DOIGT — sa demande du 11 septembre 2026 ──────────
   *
   * *« Ce qui serait bien c'est de pouvoir déplacer les mois du planning en
   * slidant soit à droite soit à gauche »*, puis, dans la foulée : *« en plus
   * des 2 flèches »*. Planche `appli/glisser-les-mois.html`, variante A retenue
   * — *« le mois suit le doigt »*.
   *
   * **Les deux flèches ne bougent pas d'un pixel**, et ce n'est pas une
   * politesse : `PRODUCT.md` interdit qu'un geste caché porte une fonction à lui
   * seul, parce que ceux qui s'en serviront ne sont pas à l'aise avec un
   * téléphone. Le glissement est un raccourci pour qui le connaît.
   *
   * **Trois mois sont dessinés, un seul se touche.** Les deux voisins ne sont
   * là que pour se montrer pendant le geste : ils sont `aria-hidden` et hors
   * d'atteinte du doigt comme du clavier. Une case qu'on pourrait toucher à
   * moitié sortie de l'écran, c'est une journée ouverte par erreur.
   *
   * **La règle du geste vit dans `src/lib/glissement.ts`** (`CLAUDE.md`
   * §4 sexies) : de quel côté part le doigt, et combien de mois il fait
   * franchir. Elle s'éprouve sans navigateur ; ici il ne reste que le dessin.
   */
  const hublot = useRef<HTMLDivElement | null>(null);
  const debut = useRef<{ x: number; y: number } | null>(null);
  const axe = useRef<AxeDuGeste>(null);
  /** Le pas qu'on est en train de rejoindre — non nul le temps de l'animation. */
  const enVol = useRef<-1 | 0 | 1>(0);
  const [dx, setDx] = useState(0);
  const [anime, setAnime] = useState(false);
  /**
   * La largeur mesurée AU MOMENT DE LA PRISE, pas pendant le rendu.
   *
   * Lire `clientWidth` au fil du rendu ferait dépendre l'affichage d'une mesure
   * du navigateur à chaque image ; et la largeur ne change pas sous le doigt.
   */
  const [largeurVue, setLargeurVue] = useState(0);

  /**
   * Le mois ÉCRIT EN TITRE pendant le geste — celui qui occupe le plus de place.
   *
   * Sans lui, on voit octobre arriver sous le doigt pendant que l'en-tête dit
   * encore septembre : deux vérités à deux centimètres, sur l'écran qui sert
   * justement à savoir où l'on est. Trouvé en regardant la planche, pas en la
   * relisant.
   */
  const moisEcrit = moisDecale(curseur, dx === 0 ? 0 : pasDuGlissement(dx, largeurVue, 0.5));

  /** Ce que fait le rail quand il a fini de rejoindre sa place. */
  const poser = (pas: -1 | 0 | 1) => {
    enVol.current = 0;
    // **Le mois change ET le rail se recentre dans le MÊME rendu** : les pixels
    // sont identiques, donc rien ne saute. Couper la transition ici est ce qui
    // empêche le rail de rejouer le trajet à l'envers.
    setAnime(false);
    setDx(0);
    if (pas !== 0) setCurseur((c) => moisDecale(c, pas));
  };

  const saisir = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    // **Le rail ne glisse que sous un doigt posé SUR lui.** Une feuille montée
    // sous `<body>` depuis une fiche du jour reste dans son arbre React, et
    // ses appuis remontent jusqu'ici : le curseur de « Salarié absent ? »,
    // glissé de côté, faisait tourner les mois et refermait la feuille
    // (27 octobre 2026).
    if (!(e.target instanceof Node) || !e.currentTarget.contains(e.target)) return;
    // Une bascule en cours : on ne reprend pas le rail au vol, sinon le mois
    // qu'on croit tenir n'est plus celui qui arrivera.
    if (enVol.current !== 0) return;
    debut.current = { x: e.clientX, y: e.clientY };
    axe.current = null;
    setLargeurVue(hublot.current?.clientWidth ?? 0);
    setAnime(false);
  };

  const suivre = (e: PointerEvent<HTMLDivElement>) => {
    if (!debut.current) return;
    const ecartX = e.clientX - debut.current.x;
    const ecartY = e.clientY - debut.current.y;
    if (!axe.current) {
      const trouve = axeDuGeste(ecartX, ecartY);
      if (!trouve) return;
      axe.current = trouve;
      // **Un doigt qui descend rend la main à la page.** Le calendrier vit au
      // milieu d'un écran qui se fait défiler ; le retenir bloquerait la page
      // sous le doigt de celui qui voulait seulement lire plus bas.
      if (trouve === "bas") {
        debut.current = null;
        return;
      }
      // Le doigt peut sortir du calendrier sans que le geste s'interrompe.
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    setDx(ecartX);
  };

  const lacher = (e: PointerEvent<HTMLDivElement>) => {
    const parti = debut.current;
    debut.current = null;
    if (!parti || axe.current !== "cote") return;
    const pas = pasDuGlissement(e.clientX - parti.x, largeurVue);
    const cible = -pas * largeurVue;
    // **Rien à parcourir : on pose tout de suite.** Sans cette porte, aucune
    // transition ne partirait, `enVol` resterait armé, et le calendrier
    // refuserait le geste suivant — une panne muette, la pire espèce.
    if (cible === dx) {
      poser(pas);
      return;
    }
    enVol.current = pas;
    setAnime(true);
    setDx(cible);
  };

  /**
   * LES TROIS MOIS, DESSINÉS UNE FOIS.
   *
   * **Ils se gardent en mémoire, et c'est ce qui rend le geste fluide.** Sans
   * cela, chaque pixel parcouru redessinerait cent vingt-six cases — sur le
   * téléphone d'un artisan, le mois se mettrait à traîner derrière le doigt.
   * Ici, glisser ne change qu'un `transform` et le mot du titre.
   */
  const panneaux = useMemo(
    () =>
      [-1, 0, 1].map((pas) => {
        const cur = moisDecale(curseur, pas);
        const milieu = pas === 0;
        const cases = grilleDuMois(cur.annee, cur.mois);
        /**
         * Le mois en rangées de sept, lundi en tête.
         *
         * `grilleDuMois` rend toujours des semaines COMPLÈTES — c'est sa
         * garantie, et elle est éprouvée (`test-calendrier.ts`) : ce découpage
         * ne peut donc pas rendre de rangée bancale, et chaque rangée commence
         * bien un lundi. C'est ce qui permet de reconnaître la semaine lue à son
         * seul premier jour.
         */
        const semaines = Array.from({ length: cases.length / 7 }, (_, i) =>
          cases.slice(i * 7, i * 7 + 7)
        );
        return (
          <div
            key={`${cur.annee}-${cur.mois}`}
            // **Le repère ne vit que sur le mois du milieu.** Les suites
            // cherchent un jour DANS `grille-mois` et changent de mois tant
            // qu'elles ne l'y trouvent pas : le poser sur les voisins leur
            // ferait viser une case hors de l'écran.
            data-atlas={milieu ? `${reperePrefixe}grille-mois` : undefined}
            aria-hidden={milieu ? undefined : true}
            className="flex w-1/3 flex-none flex-col gap-1"
            style={milieu ? undefined : { pointerEvents: "none" }}
          >
            {semaines.map((semaine) => {
              const rang = milieu
                ? semaine.findIndex((c) => !c.horsMois && c.jour === jourTouche)
                : -1;
              const lue = milieu && semaineLue && semaine[0].jour === semaineLue;
              return (
                <div key={semaine[0].jour}>
                  <div
                    data-atlas={milieu ? "semaine-du-mois" : undefined}
                    data-lue={lue ? "1" : undefined}
                    className="grid grid-cols-7 gap-1 rounded-[12px]"
                    style={lue ? { background: voile(colors.rustTint, 0.72) } : undefined}
                  >
                    {semaine.map((c) =>
                      caseDuJour(c, cur.mois, milieu, {
                        retenus,
                        entoures,
                        jourTouche,
                        aujourdHui,
                        occupationDe,
                        onToucherJour,
                        alsaceMoselle,
                        signeDuJour,
                        ecoleDuJour,
                      })
                    )}
                  </div>
                  {/* ─── LA FICHE SE RATTACHE À LA CASE ────────────────────────
                      **Sa correction du 4 septembre 2026 :** *« lorsque je clique
                      sur un jour, le client doit être rattaché ; or là, il est
                      juste en dessous »*.

                      **Le calendrier donne la COLONNE, il ne dessine pas la
                      pointe.** Elle appartient à la fiche — qui se rattache aussi
                      sous une ligne des planifiés, où ce composant n’existe pas.
                      Deux pointes écrites à deux endroits auraient divergé au
                      premier ajustement (`CLAUDE.md` §3). */}
                  {volet && !voletDetache && rang >= 0 && jourTouche &&
                    volet(jourTouche, `${((rang + 0.5) / 7) * 100}%`)}
                </div>
              );
            })}

            {/* ─── LE VOLET DÉTACHÉ, SOUS LA DERNIÈRE SEMAINE ──────────────
                **Sur le panneau du MILIEU seulement** : les trois mois
                cohabitent côte à côte, et la fiche s'y dessinerait trois fois
                — celles des voisins portant `pointerEvents: none`, il en
                toucherait une qui ne répond pas.

                **Dedans et non après le carrousel**, mesuré sur son écran : la
                fenêtre prend la hauteur du plus GRAND des trois mois, et un
                mois de six semaines à côté d'un mois de cinq laissait 56 px de
                blanc entre le 30 et la fiche. Rendue à l'intérieur, elle
                regonfle le mois courant, qui redevient le plus grand.

                **Et elle survit au mois tourné** : le glissement recentre,
                `jourTouche` ne bouge pas, donc elle est redessinée dans le
                nouveau panneau du milieu. C'est tout l'objet du détachement. */}
            {volet && voletDetache && milieu && jourTouche && volet(jourTouche, null)}
          </div>
        );
      }),
    [
      curseur,
      jourTouche,
      semaineLue,
      volet,
      voletDetache,
      retenus,
      entoures,
      aujourdHui,
      occupationDe,
      onToucherJour,
      reperePrefixe,
      alsaceMoselle,
      signeDuJour,
      ecoleDuJour,
    ]
  );

  // La légende de l'école ne nomme que les apprentis qui ont un jour d'école
  // dans le mois montré : un repère sans case à désigner serait du bruit.
  const legendeEcole = useMemo(() => {
    if (!ecoleDuJour) return [];
    const jours = grilleDuMois(curseur.annee, curseur.mois)
      .filter((c) => !c.horsMois)
      .map((c) => c.jour);
    const noms = new Map<number, string>();
    const premiers = premiersJoursDEcole(jours, (j) =>
      ecoleDuJour(j).map((a) => {
        noms.set(a.rang, a.nom);
        return a.rang;
      })
    );
    return premiers.map((p) => ({ rang: p.rang, nom: noms.get(p.rang) ?? "", premier: Number(p.premier.slice(8)) }));
  }, [curseur, ecoleDuJour]);

  return (
    <div>
      <div className="flex items-center justify-between gap-2.5">
        <Fleche
          libelle="Mois précédent"
          signe="‹"
          onClick={() => setCurseur((c) => moisDecale(c, -1))}
        />
        <div className="flex-1 text-center">
          <b
            data-atlas={`${reperePrefixe}mois-titre`}
            // **Le mois dans la police des titres** — sa planche du 14 octobre
            // 2026 : c'est la seule ligne en gras sans empattement de l'écran.
            className="block text-[21px] font-normal leading-[1.2]"
            style={{ color: colors.ink, fontFamily: font.display, fontVariantNumeric: "lining-nums" }}
          >
            {/* Capitale au mois, comme un titre — sa planche du 25 octobre 2026. */}
            {MOIS_LONGS[moisEcrit.mois].charAt(0).toLocaleUpperCase("fr") + MOIS_LONGS[moisEcrit.mois].slice(1)} {moisEcrit.annee}
          </b>
        </div>
        <Fleche
          libelle="Mois suivant"
          signe="›"
          onClick={() => setCurseur((c) => moisDecale(c, 1))}
        />
      </div>

      <div
        className="mb-1.5 mt-3 grid grid-cols-7 gap-1 text-center text-[12.5px] font-semibold uppercase"
        style={{ letterSpacing: "0.08em", color: colors.inkSoft }}
        aria-hidden="true"
      >
        {JOURS_COURTS.map((j, i) => (
          <span key={`${j}-${i}`} style={i >= 5 ? { color: voile(colors.ink, 0.3) } : undefined}>
            {j}
          </span>
        ))}
      </div>

      {/* ─── LA FENÊTRE OÙ LE MOIS GLISSE ──────────────────────────────────
          **Ce n'était qu'une grille de quarante-deux cases jusqu'au 3 septembre
          2026.** Elle est découpée en semaines pour une seule raison : la fiche
          d'une journée s'ouvre désormais ENTRE deux rangées, à la place de la
          case touchée (`volet`). Une grille d'un bloc ne sait pas faire ça —
          l'insertion aurait glissé les cases suivantes d'un cran.

          **La géométrie ne bouge pas d'un pixel** : mêmes sept colonnes, même
          écart de 4 px entre les cases comme entre les rangées. L'écran d'envoi,
          qui ne passe ni `volet` ni `semaineLue`, rend exactement ce qu'il
          rendait.

          `touch-action: pan-y` laisse le doigt faire défiler la page vers le
          bas : c'est le navigateur qui s'en charge, et lui seul le fait sans
          saccade. */}
      <div ref={hublot} className="overflow-hidden" style={{ touchAction: "pan-y" }}>
        <div
          className="flex w-[300%] items-start"
          style={{
            transform: `translateX(calc(-33.3333% + ${dx}px))`,
            transition: anime ? "transform 260ms cubic-bezier(.22,.61,.36,1)" : undefined,
          }}
          onPointerDown={saisir}
          onPointerMove={suivre}
          onPointerUp={lacher}
          onPointerCancel={() => {
            debut.current = null;
            if (dx !== 0) {
              enVol.current = 0;
              setAnime(true);
              setDx(0);
            }
          }}
          onTransitionEnd={(e) => {
            if (e.target !== e.currentTarget || e.propertyName !== "transform") return;
            poser(enVol.current);
          }}
        >
          {panneaux}
        </div>
      </div>

      {/* Le retour n'existe QUE si l'on s'est éloigné : un bouton toujours là
          se lit comme une action à faire. */}
      {!surLeMois && (
        <button
          type="button"
          data-atlas={`${reperePrefixe}retour-aujourdhui`}
          onClick={() =>
            setCurseur(() => ({
              annee: dAujourdHui.getUTCFullYear(),
              mois: dAujourdHui.getUTCMonth(),
            }))
          }
          className="mx-auto mt-3 block border-0 bg-transparent text-[11px] font-semibold uppercase"
          style={{ letterSpacing: "0.18em", color: colors.or }}
        >
          ← Aujourd’hui
        </button>
      )}

      {/* **« Couleurs » à côté de la légende, et non plus dessous — sa planche
          du 25 octobre 2026** (`appli/soignee/planning.html`) : c'est elle
          qu'il change. */}
      <Legende aCote={sousLaLegende} ecole={legendeEcole} />
    </div>
  );

}

/**
 * UNE CASE DU MOIS — sortie du corps du calendrier le 11 septembre 2026.
 *
 * **Elle y était imbriquée, et cela empêchait de garder les trois mois en
 * mémoire** : une fonction déclarée dans un composant se recrée à chaque
 * rendu, donc la mise en mémoire qui rend le glissement fluide n’aurait jamais
 * tenu. Écrite ici, elle est la même d’un rendu à l’autre — et ce qu’elle lit
 * arrive par ses arguments, au lieu d’être pris dans la portée alentour.
 */
function caseDuJour(
  c: CaseMois,
  mois: number,
  milieu: boolean,
  lu: {
    retenus: ReadonlySet<string>;
    entoures: ReadonlyMap<string, "premiere" | "seconde">;
    jourTouche: JourIso | null;
    aujourdHui: JourIso;
    occupationDe: (jour: JourIso, demi: "matin" | "apres_midi") => OccupationLue;
    onToucherJour: (jour: JourIso) => void;
    alsaceMoselle: boolean;
    signeDuJour?: (jour: JourIso) => ReactNode;
    ecoleDuJour?: (jour: JourIso) => readonly { rang: number; nom: string }[];
  }
) {
  const { retenus, entoures, jourTouche, aujourdHui, occupationDe, onToucherJour, alsaceMoselle, signeDuJour, ecoleDuJour } = lu;
  // ─── LE FÉRIÉ, EN BLEU — sa réponse du 5 novembre 2026 ─────────────────
  // *« on doit quand même pouvoir les proposer, mais il faut une couleur
  // particulière pour qu'on les voie d'un coup d'œil »*, et le bleu choisi sur
  // sa planche (`appli/soignee/jours-feries.html`). La case reste TOUCHABLE et
  // ses barres restent : seuls son fond et son chiffre changent. Le bleu n'est
  // pris par rien d'autre ici, ni les quatre états, ni l'or d'aujourd'hui.
  // Il passe AVANT le week-end : un 1er novembre qui tombe un dimanche est
  // d'abord la Toussaint.
  const ferie = nomDuFerie(c.jour, alsaceMoselle);
  // ─── L'ÉCOLE, À LA COULEUR DE CHAQUE APPRENTI — 9 décembre 2026 ─────────
  // Comme le férié : seuls le fond et le chiffre changent, la case reste
  // touchable et ses barres restent. Le férié l'emporte, le week-end n'est
  // jamais peint (`rangsALEcole`). Plusieurs le même jour : une bande chacun,
  // et le chiffre en encre, qu'aucune des couleurs ne revendique.
  const ecole = c.horsMois || ferie ? [] : (ecoleDuJour?.(c.jour) ?? []);
  const fondEcole = fondDesJoursDEcole(ecole.map((a) => a.rang));
  const signe = c.horsMois ? null : (signeDuJour?.(c.jour) ?? null);
  // « La B » : la case reste papier, le chiffre est entouré. Vert pin pour la
  // première proposition ; pour la seconde, l'or DE TEXTE de la charte
  // (`orTexte`, détaché à 4,5 de la plage sur les huit chartes) — l'or nu ne
  // tient pas le contraste avec le crème, ni avec l'encre sur Nuit et Sylve.
  const entoure = entoures.get(c.jour) ?? null;
  const caseEntiere = retenus.has(c.jour) && !entoure;
  // **Un jour passé s'éteint** — sa planche du 14 octobre 2026 : on voit d'un
  // coup d'œil où l'on en est dans le mois. Le chiffre prend le gris du
  // week-end, les barres pâlissent sans changer de couleur : une couleur
  // choisie aux Réglages reste la sienne. Un jour retenu ou entouré garde son
  // dessin, c'est un choix en cours.
  const passe = c.jour < aujourdHui && !retenus.has(c.jour) && !entoure;
    return c.horsMois ? (
      <span key={c.jour} data-atlas={milieu ? "creux" : undefined} style={{ aspectRatio: "1 / 1.06" }} />
    ) : (
      <button
              key={c.jour}
              type="button"
              data-jour={c.jour}
              // Le nom du férié, à part de `data-etat` : un férié reste
              // « regardable » ou « passé », comme n'importe quel jour.
              data-ferie={ferie ?? undefined}
              data-ecole={ecole.length ? ecole.map((a) => a.rang).join(" ") : undefined}
              // **Un voisin se regarde, il ne se touche pas.** Il n'est là que
              // pour se montrer pendant le geste : ni le doigt ni le clavier ne
              // doivent l'atteindre, sinon une journée s'ouvre par erreur.
              tabIndex={milieu ? undefined : -1}
              // **L'état de la case, lisible par une suite.** Il ne dit pas si
              // le serveur acceptera ce jour — lui seul le sait — mais ce que
              // la case EST : retenue pour le client, un week-end, un jour
              // passé, ou une journée qu'on peut aller regarder.
              //
              // **« week-end » DÉCRIT, il n'interdit pas.** Sa règle du 23 août
              // 2026 : *« le samedi et le dimanche, l'utilisateur doit pouvoir
              // le proposer ; s'il a des salariés qui font des extras, il doit
              // pouvoir sélectionner ces deux jours »*. La case reste donc
              // touchable — elle l'était déjà — et seule sa teinte le distingue
              // d'un mardi.
              data-etat={
                retenus.has(c.jour)
                  ? "retenu"
                  : c.weekEnd
                    ? "week-end"
                    : c.jour < aujourdHui
                      ? "passe"
                      : "regardable"
              }
              aria-pressed={c.jour === jourTouche}
              // **L'état reste ANNONCÉ, même s'il ne s'écrit plus.** La planche
              // a retiré les mots de la case — c'est la couleur qui parle —,
              // mais une couleur ne se lit pas à voix haute.
              aria-label={`${c.numero} ${MOIS_LONGS[mois]}${ferie ? `, férié, ${ferie}` : ""}${
                ecole.length ? `, ${quiEstALEcole(ecole.map((a) => a.nom))}` : ""
              }, matin : ${ditLaBarre(
                occupationDe(c.jour, "matin")
              )}, après-midi : ${ditLaBarre(occupationDe(c.jour, "apres_midi"))}`}
              onClick={() => onToucherJour(c.jour)}
              className="flex flex-col items-center justify-center gap-1 rounded-[10px] border-0 p-0"
              style={{
                aspectRatio: "1 / 1.06",
                background: caseEntiere
                  ? colors.rust
                  : entoure
                    ? colors.rustTint
                    : c.jour === jourTouche
                    ? colors.rustTint
                    : ferie
                      ? COULEURS_DU_FERIE.fond
                      : fondEcole
                        ? fondEcole
                        : c.weekEnd
                          ? voile(colors.ink, 0.035)
                          : "transparent",
                boxShadow:
                  c.jour === jourTouche
                    ? `inset 0 0 0 1.5px ${colors.ink}`
                    : c.jour === aujourdHui
                      ? `inset 0 0 0 1.5px ${colors.or}`
                      : "none",
                WebkitTapHighlightColor: "transparent",
              }}
            >
              {/* Le signe du jour se pose À CÔTÉ du numéro. Sans signe, le
                  numéro reste seul dans la case (`contents`), au pixel près. */}
              <span className={signe ? "flex items-center gap-[3px]" : "contents"}>
              <span
                className="text-[17px] leading-none"
                data-entoure={entoure ?? undefined}
                style={{
                  fontFamily: font.display,
                  // **Les chiffres sur une même ligne** — sa planche du
                  // 14 octobre 2026 (`appli/planning-epure.html`). Playfair
                  // dessine par défaut des chiffres « à l'ancienne » : 3, 4, 5,
                  // 7 et 9 descendent sous la ligne, et le mois sautait d'une
                  // case à l'autre.
                  fontVariantNumeric: "lining-nums tabular-nums",
                  ...(entoure
                    ? {
                        width: 25,
                        height: 25,
                        borderRadius: 999,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        background: entoure === "seconde" ? colors.orTexte : colors.rust,
                      }
                    : null),
                  color: entoure
                    ? surPlein
                    : caseEntiere
                    ? surPlein
                    : c.jour === aujourdHui
                      ? colors.or
                      : ferie
                        ? COULEURS_DU_FERIE.texte
                        : ecole.length === 1
                          ? `var(${variableTexteEcole(ecole[0].rang)})`
                          : ecole.length > 1
                            ? colors.ink
                            : c.weekEnd || passe
                              ? voile(colors.ink, 0.42)
                              : colors.ink,
                  fontWeight: c.jour === aujourdHui || ferie || ecole.length ? 600 : 400,
                }}
              >
                {c.numero}
              </span>
              {signe}
              </span>
              <MarqueDuJour
                matin={occupationDe(c.jour, "matin")}
                apres={occupationDe(c.jour, "apres_midi")}
                cache={c.weekEnd}
                surFondPlein={caseEntiere}
                eteinte={passe}
              />
            </button>
    );
}

/** Ce que dit une barre, en toutes lettres — pour qui n'emploie pas ses yeux. */
function ditLaBarre(o: OccupationLue): string {
  const etat = etatDemi(o);
  // « libre » se dit à voix haute là où la légende écrit « rien » : une phrase
  // lue n'est pas une étiquette. Le reste suit `MOT_ETAT`, pour que la voix et
  // la couleur ne se mettent pas à nommer différemment le même état.
  if (etat === "libre") return "libre";
  if (etat === "plein") return MOT_ETAT.plein;
  if (etat === "dela") return `${Math.round(o.charge * 100)} % de vos équipes`;
  return `${o.pris.length} chantier${o.pris.length > 1 ? "s" : ""}`;
}

/**
 * La couleur d'un état : celle que l'entreprise a choisie, sinon celle de
 * l'apparence.
 *
 * **Le choix arrive par une variable CSS** (`variablesDesEtats`,
 * `src/lib/couleurs-planning.ts`), posée par `CouleursDesEtats` au-dessus de
 * l'écran. Sans elle, le repli est la couleur d'avant le 29 septembre 2026, au
 * pixel près : c'est ce qui fait que rien ne bouge tant qu'il n'a rien choisi.
 */
export function fondDeLEtat(etat: EtatDemi): string {
  const repli =
    etat === "dispo" ? colors.vertPale : etat === "plein" ? colors.rust : etat === "dela" ? colors.bordeaux : "transparent";
  return `var(${variableDeLEtat(etat)}, ${repli})`;
}

/**
 * Le petit carré d'un état : la légende, la pastille de la fiche du jour, celle
 * de la journée regardée à l'envoi.
 *
 * **Écrit une fois.** Trois écrans le recopiaient, chacun avec son propre cas
 * « rien » ; une couleur de « rien » choisie ne serait arrivée que sur ceux
 * qu'on aurait pensé à retoucher. « rien » garde son filet : blanc sur blanc,
 * le carré disparaîtrait.
 */
export function styleDuCarre(etat: EtatDemi): CSSProperties {
  return etat === "libre"
    ? { background: `var(${variableDeLEtat("libre")}, ${colors.card})`, boxShadow: `inset 0 0 0 1px ${colors.line}` }
    : { background: fondDeLEtat(etat) };
}

/**
 * Les deux barres sous le chiffre : le matin dessus, l'après-midi dessous.
 *
 * **Sa question du 21 août : « comment tu vas faire s'il y a dix équipes ? »**
 * Trois états ne tenaient pas : avec dix équipes, « il reste de la place »
 * couvre une équipe prise comme neuf. La barre se REMPLIT donc à la
 * proportion — deux prises sur dix, c'est un cinquième de barre.
 */
export function MarqueDuJour({
  matin,
  apres,
  cache,
  surFondPlein = false,
  eteinte = false,
}: {
  matin: OccupationLue;
  apres: OccupationLue;
  cache?: boolean;
  /** Sur un jour retenu, peint en vert plein : le creux des barres s'éclaircit. */
  surFondPlein?: boolean;
  /** Un jour passé : les barres pâlissent, leurs couleurs ne changent pas. */
  eteinte?: boolean;
}) {
  const barre = (o: OccupationLue, quoi: string) => {
    const etat = etatDemi(o);
    return (
      <i
        key={quoi}
        data-demi={quoi}
        data-etat={etat}
        className="flex h-[6px] overflow-hidden rounded-[2px]"
        style={
          surFondPlein
            ? { background: voile(surPlein, 0.22) }
            : { background: colors.card, boxShadow: `inset 0 0 0 1px ${colors.line}` }
        }
      >
        <span
          data-atlas="seg"
          className="h-full"
          // « rien » se peint sur toute la barre : c'est la journée libre qui
          // prend sa couleur. Sans couleur choisie, il reste transparent.
          style={{ width: etat === "libre" ? "100%" : `${partDeLaBarre(o.charge)}%`, background: fondDeLEtat(etat) }}
        />
      </i>
    );
  };
  return (
    <span
      data-atlas="marque"
      className="flex w-[24px] flex-col gap-[2.5px]"
      style={{ visibility: cache ? "hidden" : "visible", opacity: eteinte ? 0.5 : undefined }}
    >
      {barre(matin, "matin")}
      {barre(apres, "apres_midi")}
    </span>
  );
}

/**
 * Le chevron qui feuillette : le mois ici, les sept jours au planning.
 *
 * **Écrit une fois.** Le planning en portait une copie exacte pour ses sept
 * jours ; retirer le rond d'un seul côté (sa demande du 15 octobre 2026 : *« retire
 * les gros ronds autour des flèches comme pour le mois »*) aurait laissé deux
 * flèches différentes à trois centimètres l'une de l'autre.
 */
export function Fleche({ libelle, signe, onClick }: { libelle: string; signe: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={libelle}
      onClick={onClick}
      // **Plus de rond autour du chevron** — sa planche du 14 octobre 2026.
      // La cible garde ses 42 px : seul le dessin s'en va.
      className="h-[42px] w-[42px] flex-shrink-0 cursor-pointer rounded-full border-0 bg-transparent text-[22px] leading-none"
      style={{
        color: colors.muted,
        WebkitTapHighlightColor: "transparent",
      }}
    >
      {signe}
    </button>
  );
}

/**
 * La légende : quatre états, puis la POSITION.
 *
 * **Les deux derniers rectangles sont vides tous les deux** — sa correction du
 * 21 août : *« le rectangle du matin, mets-le blanc comme celui de
 * l'après-midi »*. Rempli, le premier se lisait comme un cinquième état, juste
 * après « au-delà » ; il ne dit rien de la charge, seulement où est le matin.
 */
export function Legende({
  aCote,
  ecole = [],
}: {
  aCote?: ReactNode;
  /** Un repère par apprenti à l'école dans le mois : son premier jour, son nom. */
  ecole?: readonly { rang: number; nom: string; premier: number }[];
} = {}) {
  const carre = (etat: EtatDemi) => (
    <i
      data-atlas="carre"
      data-etat={etat}
      className="block h-[10px] w-[10px] flex-shrink-0 rounded-[3px]"
      style={styleDuCarre(etat)}
    />
  );
  // **Les mots viennent de `MOT_ETAT`** depuis le 31 août 2026 : le réglage des
  // chantiers menés en même temps affiche « complet » lui aussi, et deux
  // rédactions du même mot finiraient par diverger sur deux écrans qui ne se
  // lisent jamais ensemble.
  const mots: EtatDemi[] = ["libre", "dispo", "plein", "dela"];
  return (
    // **Deux lignes lisibles, et non plus une de 9 px — sa planche du
    // 25 octobre 2026** : les quatre états à 13 px en encre douce, puis le matin
    // et l'après-midi, et ce qui se pose à côté (« Couleurs » au planning).
    <div data-atlas="legende" className="mt-3.5">
    <div
      className="flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1.5 text-[13px]"
      style={{ color: colors.inkSoft }}
    >
      {mots.map((etat) => (
        <span key={etat} className="flex flex-shrink-0 items-center gap-[6px] whitespace-nowrap">
          {carre(etat)} {MOT_ETAT[etat]}
        </span>
      ))}
    </div>
    <div className="mt-0.5 flex min-h-[44px] flex-wrap items-center justify-center gap-x-[22px] gap-y-1">
      <span
        data-atlas="legende-position"
        className="flex flex-shrink-0 items-center gap-[8px] whitespace-nowrap"
      >
        <span className="flex w-[24px] flex-shrink-0 flex-col justify-center gap-[2.5px] self-stretch">
          {["matin", "apres_midi"].map((d) => (
            <i
              key={d}
              className="flex h-[6px] rounded-[2px]"
              style={{ background: colors.card, boxShadow: `inset 0 0 0 1px ${colors.line}` }}
            />
          ))}
        </span>
        <span className="flex flex-col gap-[2.5px] leading-none">
          <b className="text-[12.5px] font-semibold leading-[1.15]" style={{ color: colors.inkSoft }}>
            matin
          </b>
          <b className="text-[12.5px] font-semibold leading-[1.15]" style={{ color: colors.inkSoft }}>
            après-midi
          </b>
        </span>
      </span>
      {/* « 11 férié » : la case bleue du mois, en petit, et son mot. Sans elle,
          un bleu nouveau arriverait dans le mois sans que rien ne le nomme. */}
      <span data-atlas="legende-ferie" className="flex flex-shrink-0 items-center gap-[7px] whitespace-nowrap">
        <b
          className="flex h-[26px] w-[26px] items-center justify-center rounded-[7px] text-[14px] font-semibold"
          style={{
            fontFamily: font.display,
            fontVariantNumeric: "lining-nums",
            background: COULEURS_DU_FERIE.fond,
            color: COULEURS_DU_FERIE.texte,
          }}
        >
          11
        </b>
        <span className="text-[13px] font-semibold" style={{ color: colors.inkSoft }}>
          férié
        </span>
      </span>
      {/* « 14 Léa », « 16 Jean » : la case de chaque apprenti, en petit, et
          son nom, comme le férié se nomme. Sans eux, une couleur arriverait
          dans le mois sans que rien ne dise à qui elle est. */}
      {ecole.map((a) => (
        <span
          key={a.rang}
          data-atlas="legende-ecole"
          data-rang={a.rang}
          className="flex flex-shrink-0 items-center gap-[7px] whitespace-nowrap"
        >
          <b
            className="flex h-[26px] w-[26px] items-center justify-center rounded-[7px] text-[14px] font-semibold"
            style={{
              fontFamily: font.display,
              fontVariantNumeric: "lining-nums",
              background: `var(${variableEcole(a.rang)})`,
              color: `var(${variableTexteEcole(a.rang)})`,
            }}
          >
            {a.premier}
          </b>
          <span className="text-[13px] font-semibold" style={{ color: colors.inkSoft }}>
            {a.nom}
          </span>
        </span>
      ))}
      {aCote}
    </div>
    </div>
  );
}
