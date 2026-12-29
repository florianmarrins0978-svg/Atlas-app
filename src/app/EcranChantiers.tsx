"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { colors, font, texteSituation } from "@/lib/design-tokens";
import { vibrer } from "@/lib/vibration";
import BoutonAssistant from "@/components/atlas/BoutonAssistant";
import TiroirDesRetires from "@/components/atlas/TiroirDesRetires";
import { useRetraits } from "@/components/atlas/useRetraits";
import FormulaireNouveauChantier, { type FermetureDeLaFeuille } from "./chantiers/nouveau/FormulaireNouveauChantier";
import CarteVisite from "./CarteVisite";
import CarteVosPrix from "./CarteVosPrix";
import { supprimerChantierAction } from "./planning/actions";
import { retirerChantierDeLaListeAction, retirerContratDeLaListeAction } from "./actions";
import ListeChantiers, { type BrinChantier } from "./ListeChantiers";

// ─────────────────────────────────────────────────────────────────────────────
// L'écran des chantiers — version retenue par le patron le 10 août 2026.
//
// Il l'a arrêtée après une soirée de maquettes, en nommant ce qu'il gardait :
// la charte Origine, le fil, le trait d'or qui glisse sous les onglets, et
// l'ouverture où « l'écran des chantiers recule et s'assombrit, la feuille
// monte devant lui ».
//
// **Trois choses qu'il a explicitement refusées, et qu'il ne faut pas
// remettre :**
//
//   1. Aucun cheveu dans l'en-tête. **Y COMPRIS celui qui le fermait** : il
//      l'avait demandé le 11 août, il l'a fait retirer le 24 sur planche 95
//      — « une sans le trait gris », puis « code la mienne ». La consigne
//      d'avant disait de le garder ; elle est révoquée par son auteur, et
//      c'est écrit ici pour qu'on ne le remette pas en la citant.
//   2. Aucune boîte autour d'un chantier. Le fil remplace les cartes.
//   3. Aucune couleur qui ne veuille rien dire. L'or ne se pose que sur ce qui
//      attend un geste de lui.
//
// **Ce qui a disparu, et pourquoi ce n'est pas une perte.** La carte « Équipe »
// au pied de la liste : elle menait aux Réglages, qui sont un onglet du bandeau
// — un raccourci vers l'écran d'à côté. Et la cloche de l'en-tête, qui n'avait
// jamais eu de comportement ; les notifications, elles, restent affichées sous
// le titre, là où elles étaient.
//
// **Rien n'est écrit en dur** : noms, dates, états et compteur viennent tous de
// la base. La maquette ne fixe que la présentation.
// ─────────────────────────────────────────────────────────────────────────────

/** Les onze grains d'or projetés à l'appui : leur point d'arrivée, leur taille
 *  et leur retard.
 *
 *  **Ces nombres sont ceux de la maquette retenue**, repris tels quels
 *  (`docs/maquettes/24-le-bouton-retenu.html`). Ils sont volontairement
 *  irréguliers : onze grains à la même distance dessinent une roue de vélo, pas
 *  une gerbe. Le patron a lui-même ramené leur nombre de seize à onze et leur
 *  portée de 58 à 46 px — ne pas les « arrondir ». */
const GRAINS = [
  { x: 7.7, y: -36.9, l: 2.3, t: 9 },
  { x: 17.0, y: -44.8, l: 1.6, t: 43 },
  { x: 34.9, y: -22.6, l: 1.7, t: 22 },
  { x: 35.2, y: 2.1, l: 1.8, t: 0 },
  { x: 35.0, y: 29.0, l: 1.9, t: 34 },
  { x: 9.5, y: 38.0, l: 2.0, t: 13 },
  { x: -18.7, y: 45.7, l: 2.2, t: 47 },
  { x: -36.7, y: 22.4, l: 2.3, t: 26 },
  { x: -36.5, y: -3.1, l: 2.4, t: 5 },
  { x: -45.5, y: -11.3, l: 1.6, t: 39 },
  { x: -25.9, y: -31.2, l: 1.8, t: 18 },
] as const;

export default function EcranChantiers({
  chantiers,
  bandeaux,
  ruban = null,
  lectureSeule = null,
  carteVisite = false,
  carteVosPrix = false,
}: {
  chantiers: BrinChantier[];
  /** Notifications et annonces, rendues par le serveur et posées sous le titre. */
  bandeaux: ReactNode;
  /** Le ruban de l'essai et la ligne de ce qu'attend la facture Cause (SIRET, adresse), tout en haut ; rien pour son Atlas à lui. */
  ruban?: ReactNode;
  /**
   * La phrase à dire sous le bouton ÉTEINT quand l'essai est terminé, `null`
   * sinon. Le serveur refuse de toute façon (`withEntreprise`) ; ici on le dit
   * AVANT le geste, parce qu'un bouton gris sans explication se lit comme une
   * panne — il rappuierait, puis il appellerait.
   */
  lectureSeule?: string | null;
  /** La carte de la visite guidée se propose (une fois par personne, 0194). */
  carteVisite?: boolean;
  /** La carte « Vos prix » se propose : patron, aucun prix, pas remise à plus tard. */
  carteVosPrix?: boolean;
}) {
  const [ouvert, setOuvert] = useState(false);
  // « Plus tard » la cache tout de suite ; le serveur, lui, lit le témoin.
  // Déduite et non recopiée : un prix posé ailleurs l'éteint à la relecture.
  const [prixRemis, setPrixRemis] = useState(false);
  const vosPrix = carteVosPrix && !prixRemis;

  // ── Le geste du bouton ─────────────────────────────────────────────────
  //
  // Une demi-seconde sépare l'appui de la feuille : c'est le temps du tour et
  // de la gerbe. Trois précautions, et aucune n'est décorative :
  //
  //   · un second appui pendant le geste est ignoré — sinon deux feuilles, et
  //     le patron crée deux fois le même chantier ;
  //   · sous « mouvement réduit », la feuille monte TOUT DE SUITE : attendre
  //     une animation qui ne joue pas ferait passer un réglage d'accessibilité
  //     pour une lenteur ;
  //   · les minuteries sont annulées au démontage, sinon React reçoit un
  //     changement d'état sur un écran qui n'existe plus.
  const [anime, setAnime] = useState(false);
  const minuteries = useRef<number[]>([]);
  useEffect(() => {
    const encours = minuteries.current;
    return () => encours.forEach((m) => window.clearTimeout(m));
  }, []);

  function ouvrirAvecLeGeste() {
    if (anime) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setOuvert(true);
      return;
    }
    setAnime(true);
    // 520 ms : la mesure de la maquette retenue. Le tour dure 560 ms, la
    // feuille part donc juste avant qu'il ne s'achève — attendre la fin
    // complète ajoutait un temps mort qui se sentait.
    minuteries.current.push(window.setTimeout(() => setOuvert(true), 520));
    minuteries.current.push(window.setTimeout(() => setAnime(false), 940));
  }

  // Le retrait, et le tiroir qui le retient. L'écriture n'a lieu qu'à la
  // fermeture du tiroir : d'ici là la ligne n'est que masquée, et « Annuler »
  // la rend vraiment — elle n'a jamais quitté l'état de l'écran.
  // **La page se redemande toute seule** : `useRetraits` la rappelle une fois
  // l'écriture faite, ici comme sur les sept autres listes qui suppriment. La
  // recopie qui vivait ici ne tenait que cet écran-ci — et le planning, lui,
  // ne l'avait pas (12 septembre 2026).
  // Chaque ligne dit ce que son glissement fait (`BrinChantier.retrait`) :
  // un devis ou un contrat chez le client se retire sans rien effacer, son
  // lien reste ouvert. **Cette sorte part avec le geste** (`charge`) : la page
  // suivante, qui rejoue un retrait laissé en partant, n'a peut-être plus la
  // ligne, et supprimer faute de mieux effacerait un chantier qu'il ne voulait
  // que retirer de la liste.
  const retraits = useRetraits({
    nom: "chantiers",
    valider: async (id, retrait) => {
      if (retrait === "contrat") return retirerContratDeLaListeAction(id);
      if (retrait === "retirer") return retirerChantierDeLaListeAction(id);
      if (retrait === "supprimer") return supprimerChantierAction(id);
      return { succes: false, erreur: "Ce retrait ne dit plus ce qu'il retire. Glissez la ligne à nouveau." };
    },
  });

  // **Le décompte suit ce qui reste, sans attendre le serveur.** Un « 8 »
  // au-dessus de sept lignes ferait douter que le retrait ait eu lieu.
  // Tous les chantiers de la liste n'y entrent pas : `enCours` le dit ligne par
  // ligne, et c'est la seule façon de recompter juste ici.
  const restants = chantiers.filter((c) => !retraits.estRetire(c.id));
  const compte = restants.filter((c) => c.enCours).length;

  // ── QUAND IL N'A AUCUN CHANTIER, LA PORTE DESCEND D'UN CRAN ──────────────
  //
  // **Sa décision du 10 septembre 2026**, sur la planche qu'il a retenue
  // (`appli/facturer-sans-devis.html`) : *« liste vide : les deux gestes
  // descendent · liste pleine : ils remontent, et "créer un devis" retrouve
  // exactement la place qu'il a aujourd'hui »*.
  //
  // **Et sa place, donnée deux fois le 17 septembre — la première lecture
  // était fausse, et c'est la leçon à garder :**
  //
  //   · *« au 2/3 haut du téléphone »* a été lu « aux deux tiers en partant du
  //     haut », donc à 66 %. Devant la capture : ***« il est trop bas là ! »*** ;
  //   · *« découpe l'écran en 3 parts égales ! En partant du bas, le mets en
  //     haut de la deuxième part »* — le tiers du bas, puis celui du milieu,
  //     dont le haut tombe à **un tiers** de la hauteur en partant du haut.
  //
  // Une fraction s'énonce dans les deux sens ; un écran, non. La capture
  // tranche, et elle se regarde AVANT de livrer (`CLAUDE.md` §10).
  const vide = restants.length === 0;

  // ── « En cours 4 », COLLÉ À LA LISTE — 6 septembre 2026 ──────────────────
  //
  // **Sa remarque, deux fois de suite :** *« mets En cours au-dessus du
  // 4 septembre »*. Je lui avais répondu que c'était fait, mesure à l'appui —
  // et ma mesure ne regardait que l'ORDRE des éléments. La rubrique était posée
  // AVANT les bandeaux : au-dessus dans le marquage, à un demi-écran de
  // distance pour l'œil, parce qu'une notification de trois cents pixels
  // s'intercalait entre elle et la première ligne.
  //
  // Elle vit donc DANS le fil, après les bandeaux, collée à ce qu'elle compte :
  // 27 px entre son bas et le haut de la première date, quel que soit le matin.
  //
  // **La leçon vaut plus que le correctif** : un contrôle qui compare des
  // positions dans l'arbre ne dit rien de ce qu'on voit (`CLAUDE.md` §5).
  //
  // **Le repère `data-atlas="compteur"` voyage avec elle** — `test-dashboard`
  // le lit pour savoir combien de chantiers sont en cours, et lit AUSSI le
  // chiffre à l'écran. Le laisser derrière aurait rendu la suite muette.
  //
  // **11 px et non 9,5** : la consigne du 5 septembre n'avait pas atteint cet
  // écran, qui écrit ses tailles à la main plutôt que par le jeton commun.
  //
  // ── ELLE RESTE À L'ÉCRAN QUAND IL DESCEND — 16 septembre 2026 ────────────
  //
  // **Sa demande, capture à l'appui :** *« quand je descends, le "en cours"
  // disparaît ; il doit rester visible tant qu'il y a des chantiers »*.
  //
  // Elle vit dans le fil depuis le 6 septembre — collée à ce qu'elle compte —,
  // et elle partait donc par le haut au premier geste : passé trois chantiers,
  // il ne restait qu'une suite de dates sans dire combien il en a. `sticky` la
  // cloue au haut du fil, et son point d'ancrage étant le fil entier, elle y
  // reste jusqu'au dernier chantier.
  //
  // **Trois choses qu'elle ne pouvait pas faire sans changer :**
  //
  //   · la marge horizontale devient une MARGE INTÉRIEURE : une bande de
  //     26 px plus étroite laisserait les chantiers passer par ses deux bords ;
  //   · le fond crème est ce qui les masque quand ils passent dessous. Jamais
  //     une couleur en clair — `colors.cream` s'inverse avec les chartes ;
  //   · la marge du haut devient une MARGE INTÉRIEURE elle aussi, et c'est ce
  //     qui la sort du fondu de 18 px du fil (`globals.css`, `.atlas-fil-defile`).
  //     Clouée à `top: 0` sans cela, elle se lirait à demi effacée — présente
  //     pour une mesure, illisible pour lui. Sa place ne bouge pas d'un pixel :
  //     le fond ajouté est celui de l'écran.
  const rubriqueEnCours = (
    <div
      data-atlas="compteur"
      data-compte={compte}
      // **13 px et 0,12 em, le chiffre à 16 px — sa planche du 25 octobre 2026**
      // (`appli/soignee/accueil.html`). À 11 px espacés de 0,28 em, le mot se
      // lisait comme un filet de lettres.
      className="sticky top-0 z-[2] mb-1 flex items-baseline gap-[10px] px-[26px] pt-[14px] text-[13px] font-semibold uppercase"
      style={{ color: colors.inkSoft, letterSpacing: "0.12em", backgroundColor: colors.cream }}
    >
      <span>En cours</span>
      <span
        className="text-[16px] font-bold"
        style={{ color: colors.ink, letterSpacing: "0.02em", fontVariantNumeric: "tabular-nums" }}
      >
        {compte}
      </span>
    </div>
  );

  // **Refermer, c'est demander au formulaire** — 22 septembre 2026. Il tient la
  // saisie : refermer d'ici jetait le client qu'il venait de taper, et la ligne
  // n'arrivait jamais dans « En cours ». Le formulaire enregistre s'il y a
  // quelque chose, puis appelle `onFermer`.
  const feuille = useRef<FermetureDeLaFeuille>(null);

  // Échapper referme, comme partout ailleurs. Sans cela, une personne au
  // clavier se retrouve enfermée dans la feuille.
  useEffect(() => {
    if (!ouvert) return;
    const auClavier = (e: KeyboardEvent) => {
      if (e.key === "Escape") feuille.current?.fermer();
    };
    document.addEventListener("keydown", auClavier);
    return () => document.removeEventListener("keydown", auClavier);
  }, [ouvert]);

  return (
    <div
      className="atlas-ecran"
      style={{ backgroundColor: colors.cream, color: colors.ink, fontFamily: font.body }}
    >
      {/* ── L'écran des chantiers ─────────────────────────────────────────
          Il recule et s'assombrit quand la feuille monte : c'est la profondeur
          qui dit « on est passé au-dessus », pas le voile. */}
      <div
        className="flex min-h-0 flex-1 flex-col"
        style={{
          transformOrigin: "50% 44%",
          transform: ouvert ? "scale(0.93) translateY(-10px)" : "none",
          filter: ouvert ? "brightness(0.78)" : "none",
          transition: "transform 560ms cubic-bezier(0.22,0.61,0.36,1), filter 560ms",
        }}
        // Rendu inerte tant que la feuille est ouverte : sans cela, le doigt
        // peut atteindre un chantier à travers le voile.
        aria-hidden={ouvert || undefined}
        inert={ouvert || undefined}
      >
        {ruban}
        {/* **« ATLAS » A ÉTÉ RETIRÉ LE 6 SEPTEMBRE 2026**, sur la planche
            `appli/l-accueil-a-bout-de-bras.html`, qu'il a retenue.

            C'était le nom de l'application, écrit en haut de l'application
            qu'il vient d'ouvrir. Il coûtait 39 px sur les 596 de son écran, et
            l'accueil n'en montrait aucun chantier sur un matin chargé.

            La marque n'est pas perdue : elle reste dans les Réglages et sur
            l'écran de lancement. **Ne pas la remettre** —
            `scripts/test-accueil-en-tete.ts` la refuse désormais, comme il
            refuse déjà le « Bonjour » et le trait gris. */}

        {/* **« Bonjour … » a été RETIRÉ le 24 août 2026**, sur planche 95, à sa
            demande : *« supprime le bonjour compte »*.

            Ce qu'il voyait n'était pas son prénom mais le mot « Compte » — le
            nom du compte de démonstration, faute de prénom renseigné. Un salut
            qui se trompe de nom vaut moins que pas de salut, et il occupait la
            première ligne de l'écran qu'il ouvre vingt fois par jour.

            **Le prénom n'est plus lu du tout** : le garder pour ne rien en
            faire aurait laissé croire, à la prochaine lecture, qu'il servait
            encore quelque part. */}
        {/* **44 px au-dessus du titre, et non 34 — sa demande du 2 septembre
            2026**, après avoir manipulé la planche d'accueil : *« garde l'air,
            les 44 px, 40 px et 21 px, par contre ne touche à rien d'autre »*.
            Les dix pixels vont AU TITRE, pas à la marque : c'est la première
            ligne qu'il lit, et elle démarrait collée au bord. */}
        <div className="px-[26px] pt-[44px]">
          {/*
            **L'assistant se pose à côté du titre**, comme sur les autres écrans
            — cet accueil ne passe pas par `EnTeteEcran`, la pièce partagée ne
            peut donc pas le poser ici.

            `whitespace-nowrap` sur le titre : « Vos chantiers » ne doit pas se
            replier, et il ne le fait pas — mesuré, il reste sur une ligne avec
            les 44 px du bouton à côté.
          */}
          <div className="flex items-start justify-between gap-4">
            <h1
              // 40 px depuis le 2 septembre 2026, comme la fiche client : le nom
              // de l'écran est ce qu'on lit en premier, et les 44 px au-dessus
              // ne servent à rien si le titre reste au format d'un sous-titre.
              className="mt-3.5 whitespace-nowrap text-[40px] leading-[1.02]"
              style={{ fontFamily: font.display, letterSpacing: "-0.018em" }}
            >
              Vos chantiers
            </h1>
            <div className="mt-3.5 flex-shrink-0">
              <BoutonAssistant />
            </div>
          </div>
          {/* **Le compte ne se dit plus ici, et il ne se dit plus qu'UNE fois.**
              Sa demande du 19 août 2026, capture à l'appui : il lisait le même
              nombre trois fois sur le même écran — « Un en cours » sous le
              titre, « En cours » à gauche de la rubrique, « Un » à sa droite.
              Il reste la rubrique, avec le chiffre collé au mot.

              Le repère `data-atlas="compteur"` a suivi le compte : il vit
              sur la rubrique (`test-dashboard` le lit pour savoir combien de
              chantiers sont en cours). Le laisser sur une ligne supprimée
              aurait rendu la suite muette.

              **Et la rubrique n'est plus ici depuis le 6 septembre 2026** :
              elle est descendue DANS le fil, après les bandeaux, collée à la
              liste qu'elle compte — voir `rubriqueEnCours`, plus haut dans ce
              fichier. */}

          {/* **« La catégorie client n'a pas été créée » — 17 août 2026, au
              soir.** La fiche d'un client existait depuis la veille, mais elle
              ne s'atteignait que depuis un chantier : rien ne menait à SES
              clients. Le lien se pose ici, sous le titre, plutôt que dans un
              cinquième onglet — la barre du bas en porte quatre et le cinquième
              est déjà décidé pour les outils métier (`ARCHITECTURE.md` §125).

              En or, comme le reste de ce bloc : ce qu'on LIT, jamais ce
              qu'on FAIT. L'action de cet écran reste
              « Nouveau chantier », et rien ne doit lui disputer l'œil. */}
          {/* **Deux corrections du 6 septembre 2026**, sur la planche qu'il a
              retenue :

              1. **11 px et non 9,5.** Sa consigne du 5 septembre — « des vieux
                 qui ont du mal à se servir de leur téléphone » — a grossi le
                 petit texte de l'application le 6 au matin, mais l'accueil
                 écrit ses tailles à la main : il n'avait pas suivi.
              2. **Le chevron reste, mais il est DÉCLARÉ.** Il était dessiné en
                 CSS — un carré tourné à 45° —, et c'est pour cela que
                 `scripts/test-aucune-fleche.ts` ne le voyait pas : il cherche
                 des caractères. Une exception qu'un contrôle ne peut pas voir
                 n'est pas une exception, c'est un trou.

                 **Il l'a redemandé le 6 septembre au soir, et sa raison est
                 juste :** *« il faut rajouter un chevron après Vos clients je
                 pense, pour qu'on sache qu'on puisse cliquer dessus »*. C'est
                 le seul mot de cet en-tête qui mène ailleurs — rien d'autre ne
                 le dit. Sa consigne du 25 août visait l'ORNEMENT (« Créer le
                 devis → ») ; celui-ci porte une fonction.

                 Il s'écrit donc avec le caractère « › », que le contrôle SAIT
                 lire, et il est inscrit dans sa liste d'exceptions avec sa
                 raison. Le jour où quelqu'un voudra le retirer, il saura
                 pourquoi il est là.

              **44 px de haut, et la marge négative les reprend à
              l'affichage** : un mot de 11 px ne s'attrape pas sous un pouce
              ganté, et sa cible ne doit pas pour autant décaler la ligne.
              Mesuré à 14 px avant ce lot. */}
          {/* **15,5 px en phrase, et non plus 11 px en capitales — sa planche
              du 25 octobre 2026** (`appli/soignee/accueil.html`, « tu peux
              coder ça »). Le seul chemin vers ses clients se lit d'un coup
              d'œil ; il garde sa place, son or et son chevron. */}
          <Link
            href="/clients"
            className="inline-flex min-h-[44px] items-center text-[15.5px] font-semibold"
            // Les marges sont écrites ici, et non en classes : deux classes de
            // marge sur le même axe (`-my-` puis `mt-`) laissent l'ordre du
            // rendu décider laquelle gagne, ce qui n'est pas une décision.
            // Le mot reste où il était ; seule sa cible grandit autour.
            style={{
              color: colors.or,
              marginTop: -2,
              marginBottom: -6,
            }}
          >
            Vos clients
            {/* **19 px et graisse 700 — sa remarque du 6 septembre au soir :**
                *« il est trop petit le chevron »*. À la taille du libellé
                (11 px), le glyphe « › » de la police du système fait une
                virgule : c'est un signe maigre, et une capitale espacée à
                0,28 em l'écrase. Il porte une fonction — dire que ce mot mène
                ailleurs —, donc il doit se voir.

                L'interlettrage est remis à zéro (à 0,28 em il flottait à cinq
                pixels du mot) et le signe remonte d'un pixel : son centre
                optique tombe alors sur celui des capitales, et non une ligne
                en dessous. Vu en capture, à trois fois la taille.

                **21 px depuis le 25 octobre 2026** : le mot est passé à 15,5 px
                en phrase, et le chevron le suit d'autant. */}
            <span
              aria-hidden="true"
              className="ml-[6px] text-[21px] font-semibold leading-none"
              style={{ position: "relative", top: -1 }}
            >
              ›
            </span>
          </Link>
        </div>

        {/* **LE TRAIT DE L'EN-TÊTE A ÉTÉ RETIRÉ le 24 août 2026**, sur planche
            95 : *« une sans le trait gris »*, puis *« code la mienne »*.

            **C'est bien le trait qu'il avait DEMANDÉ le 11 août**, et c'est
            délibéré des deux côtés — le point 1 de l'en-tête de ce fichier a
            été récrit en conséquence. Ne pas le remettre en citant l'ancienne
            consigne : elle a été révoquée par son auteur, planche à l'appui.

            L'espace suffit désormais à fermer l'en-tête. */}

        {/* ── L'action ───────────────────────────────────────────────────
            **L'aplat vert a été refusé le 11 août 2026** — « ce gros bouton en
            plein milieu, ça ne fait pas très luxe » — et ce qui le remplace a
            été arrêté par le patron après onze maquettes : le mot écrit, un
            anneau d'un cheveu à sa droite qui BAT tant qu'on ne l'a pas touché,
            et à l'appui trois tours avec onze grains d'or, puis la feuille une
            demi-seconde plus tard.

            Toutes les mesures viennent de `docs/maquettes/24-le-bouton-retenu.html`,
            où elles sont chiffrées une à une : il les a resserrées lui-même
            (l'onde d'attente, la taille du rond, le nombre de grains). Ne pas
            les réinventer ici — les deux finiraient par diverger.

            **Le MOT, lui, a grossi le 16 août 2026** — « les capitales, gros et
            très gras », d'après `docs/maquettes/67-le-nouveau-chantier-plus-gros.html` :
            13 px, graisse 800, interlettrage 0,22 em, rond de 42 px. Les
            valeurs vivent dans `globals.css` ; ce fichier-ci ne porte que la
            structure.

            L'action reste un LIEN : sans JavaScript, ou en ouvrant dans un
            nouvel onglet, elle mène à l'écran entier. Le clic ordinaire est
            détourné pour jouer le geste puis faire monter la feuille — la route
            ne disparaît pas, elle change de porte. */}
        {/* **Les deux ressorts qui posent la porte au tiers haut.** Le bloc ne
            change pas de place dans le marquage — il est poussé. Une place
            écrite en dur (un `top: 33%`) l'aurait sorti du fil : les bandeaux
            de ses clients seraient passés dessous, et un écran plus court
            l'aurait fait chevaucher le compteur.

            **Le rapport 2 contre 13 n'est pas un chiffre choisi, il est
            MESURÉ** (`scripts/test-accueil-vide-porte-e2e.ts`, deux points et
            une droite) : l'en-tête au-dessus et « En cours 0 » en dessous ne
            tombent pas dans le tiers, et c'est ce rapport-là qui pose le centre
            de l'anneau à 33,4 % de SON téléphone. La suite mesure la PLACE,
            jamais le rapport — le jour où l'en-tête change de hauteur, c'est
            elle qui le dira. */}
        {/* **La visite guidée, proposée une seule fois** — sa planche du
            23 novembre 2026 (`appli/vente/cause-2-inscription.html`, l'étape
            « L'appli ») et son oui : *« une seule fois au premier accueil ; et
            qu'il puisse, s'il ne veut pas la faire, enlever le bouton »*. Elle
            se pose AVANT le ressort de la porte, comme sur la planche : tant
            qu'elle est là, « Créer un devis » descend d'autant, et revient au
            tiers dès qu'elle part (`test-accueil-vide-porte-e2e.ts` mesure la
            porte sans elle). */}
        {/* **« Vos prix », au-dessus de la visite** : sa planche du
            6 décembre 2026 (`appli/soignee/vos-prix-a-l-accueil.html`). Elle
            descend la porte comme la visite, tant qu'elle est là. */}
        {vosPrix && <CarteVosPrix plusTard={() => setPrixRemis(true)} />}
        {carteVisite && <CarteVisite apresLesPrix={vosPrix} />}
        {vide && <div aria-hidden className="flex-[2]" />}
        <div className="flex flex-col items-center px-[26px] pb-0.5 pt-[12px]">
          <Link
            href="/chantiers/nouveau"
            data-atlas="nouveau-chantier"
            data-geste={anime ? "part" : undefined}
            aria-disabled={lectureSeule ? true : undefined}
            // Éteint, pas retiré : il voit encore par où l'on crée, et la phrase
            // en dessous dit pourquoi ça ne répond pas.
            style={lectureSeule ? { opacity: 0.4, pointerEvents: "none" } : undefined}
            onClick={(e) => {
              if (lectureSeule) {
                e.preventDefault();
                return;
              }
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
              e.preventDefault();
              // **Sa demande du 31 août : un seul bouton pour essayer.** Le
              // retour part AVANT l'ouverture de la feuille, pas après : ce
              // qu'il veut sentir, c'est que l'appui est pris, et une feuille
              // qui monte se voit déjà toute seule.
              //
              // **Sur son iPhone, cela ne fera rien** tant qu'Atlas est servi
              // dans Safari — l'API n'y existe pas (`src/lib/vibration.ts`).
              // C'est délibéré : il a demandé à essayer plutôt qu'à attendre.
              vibrer();
              ouvrirAvecLeGeste();
            }}
            className="atlas-geste-nouveau"
          >
            {/* **La B, la signature** (son choix du 6 octobre 2026,
                `appli/creer-un-devis-trois-boutons.html`) : la phrase en lettres
                de titre, et un signe d'or qui se trace. Le style vit dans
                `globals.css`, « Le bouton Créer un devis ». */}
            <span className="atlas-phrase">Créer un devis</span>
            <span className="atlas-plume">
              <span className="atlas-gerbe" aria-hidden="true">
                {GRAINS.map(({ x, y, l, t }) => (
                  <i
                    key={`${x}-${y}`}
                    style={
                      {
                        "--x": `${x}px`,
                        "--y": `${y}px`,
                        "--l": `${l}px`,
                        "--t": `${t}ms`,
                      } as CSSProperties
                    }
                  />
                ))}
              </span>
              <svg className="atlas-signe" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path className="atlas-trait-h" d="M3 12h18" />
                <path className="atlas-trait-v" d="M12 3v18" />
              </svg>
            </span>
          </Link>
          {lectureSeule && (
            <p data-atlas="lecture-seule" className="mt-2 text-center text-[13px] leading-[1.5]" style={{ color: colors.muted }}>
              {lectureSeule}
            </p>
          )}
        </div>

        {/* **Le mot, puis le chiffre — et plus rien à droite.** Sa demande du
            19 août 2026. Trois choix, tous les trois de lui :

            1. **le nombre en CHIFFRE**, plus en lettres. « Un » à l'autre bout
               de la ligne se lisait comme un mot de plus, pas comme un compte ;
            2. **le chiffre est le seul élément en gras** : c'est lui qu'on
               vient lire, le mot ne fait que le nommer ;
            3. **le mot passe au gris du second plan** — `inkSoft` au lieu de
               `muted`. C'est le **C** de la planche
               (`appli/en-cours-le-chiffre.html`), qu'il a choisi entre trois
               gris ; le B, plus court d'un demi-ton, aurait demandé un jeton de
               plus dans les sept chartes. Jamais une valeur écrite en clair
               ici : elle serait juste sur « Origine » et fausse sur les deux
               chartes sombres. */}
        {vide ? (
          /* **AUCUNE PHRASE QUAND LA LISTE EST VIDE** — sa demande du 25 août
             2026 : *« supprime la phrase "aucun chantier pour l'instant" »*.

             Elle disait deux choses, et les deux étaient déjà à l'écran : que
             la liste est vide — on le voit —, et par où commencer — « CRÉER UN
             DEVIS » et son rond doré sont juste au-dessus. Une phrase qui
             répète ce qu'on voit occupe la place des bandeaux, qui, eux,
             appellent une action.

             Les bandeaux restent : ce sont les réponses de ses clients, et
             elles arrivent justement quand plus aucun chantier n'est en cours. */
          <>
            {/* `flex: 0 1 auto` écrit ici plutôt que dans `globals.css` : le
                fil garde son défilement et son fondu pour le jour où les
                réponses de ses clients s'empilent, mais il cesse de réclamer
                tout l'espace libre — sans quoi les deux ressorts n'en auraient
                aucun à se partager. */}
            <div className="atlas-fil-defile pt-4" style={{ flex: "0 1 auto" }}>
              {bandeaux}
              {rubriqueEnCours}
            </div>
            <div aria-hidden className="flex-[13]" />
          </>
        ) : (
          <div className="atlas-fil-defile pb-3">
            {/* **Les bandeaux défilent AVEC la liste, ils ne la repoussent
                pas.** Posés dans l'en-tête, une notification de trois lignes
                mangeait deux cents pixels : la liste se réduisait à une bande,
                et la perle se retrouvait sous le bord. Le défaut n'était
                visible que sur une capture — la structure semblait juste, et
                les suites étaient vertes. C'est le même défaut qu'en juillet,
                à un autre endroit. */}
            {/* **LES 10 PX DU HAUT SONT PASSÉS DU CADRE AU CONTENU — 16
                septembre 2026.** Une marge intérieure sur le cadre qui défile
                rétrécit la zone où `sticky` peut clouer : « En cours » se
                collait 10 px plus bas que le bord, et les chantiers défilaient
                dans la bande ainsi laissée libre — un fil et des bouts de date
                au-dessus d'un titre censé les couvrir. Mesuré, pas supposé.
                L'air reste le même, il est seulement porté par le contenu :
                c'est déjà la règle de la marge du BAS (`.atlas-tige`,
                `globals.css`), pour exactement la même raison. */}
            <div className="pt-2.5">{bandeaux}</div>
            {rubriqueEnCours}
            <ListeChantiers
              chantiers={chantiers}
              estRetire={retraits.estRetire}
              onRetirer={retraits.retirer}
            />
          </div>
        )}

        {/* Un refus du serveur ramène la ligne : le dire, sinon elle
            réapparaît sans raison apparente. */}
        {Object.entries(retraits.refuses).map(([id, motif]) => (
          <p
            key={id}
            role="alert"
            className={`px-[26px] pb-2 ${texteSituation}`}
            style={{ color: colors.alert }}
          >
            {motif}
          </p>
        ))}

        {/* Le tiroir est le DERNIER enfant de la colonne : il pousse la liste
            vers le haut au lieu de la recouvrir. Posé par-dessus, il masquerait
            la dernière ligne — celle qu'on vient justement de toucher. */}
        <TiroirDesRetires
          className="mx-[26px]"
          dernier={retraits.dernier}
          nombre={retraits.nombre}
          onAnnuler={retraits.annuler}
        />
      </div>

      {/* ── Le voile ──────────────────────────────────────────────────────
          Il assombrit à peine : c'est le recul de l'écran qui porte la
          profondeur. Il sert surtout de cible pour refermer d'un doigt. */}
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        onClick={() => feuille.current?.fermer()}
        className="fixed inset-0 z-[45]"
        style={{
          backgroundColor: "rgba(20,18,14,0.12)",
          opacity: ouvert ? 1 : 0,
          visibility: ouvert ? "visible" : "hidden",
          transition: ouvert
            ? "opacity 460ms, visibility 0s 0s"
            : "opacity 460ms, visibility 0s 460ms",
        }}
      />

      {/* ── La feuille ────────────────────────────────────────────────────
          Elle s'arrête à 60 px du haut : l'écran des chantiers reste visible
          derrière, et l'on sait d'où l'on vient. */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Créer un devis"
        // `fixed`, et non `absolute` : la feuille doit RECOUVRIR le bandeau du
        // bas et la bulle de l'assistant, qui sont fixés au-dessus de l'écran.
        // En absolu elle passait dessous, et sa dernière ligne — celle qui
        // prévient que les coordonnées ne seront plus modifiables — se
        // retrouvait cachée derrière les onglets.
        className="atlas-colonne-fixe bottom-0 top-[60px] z-[50] flex flex-col overflow-hidden"
        style={{
          backgroundColor: colors.cream,
          borderRadius: "26px 26px 0 0",
          boxShadow: "0 -22px 50px rgba(20,18,14,0.22)",
          transform: ouvert ? "translateY(0)" : "translateY(100%)",
          visibility: ouvert ? "visible" : "hidden",
          transition: ouvert
            ? "transform 560ms cubic-bezier(0.22,0.61,0.36,1), visibility 0s 0s"
            : "transform 560ms cubic-bezier(0.22,0.61,0.36,1), visibility 0s 560ms",
        }}
        inert={!ouvert || undefined}
      >
        <div className="min-h-0 flex-1 overflow-y-auto">
          {/* Remonté à la fermeture : le formulaire garde son état tant qu'il
              est monté, et rouvrir une feuille encore remplie de la saisie
              précédente est le meilleur moyen de créer un chantier en double.
              La clé change à chaque ouverture, donc l'état repart à zéro. */}
          {ouvert && (
            <FormulaireNouveauChantier
              enFeuille
              fermeture={feuille}
              onFermer={() => setOuvert(false)}
            />
          )}
        </div>
      </div>
    </div>
  );
}
