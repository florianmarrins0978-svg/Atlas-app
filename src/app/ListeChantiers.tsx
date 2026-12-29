"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { colors, font } from "@/lib/design-tokens";
import { descenteDeLaPerle } from "@/lib/perle-descente";
import LigneRetirable from "@/components/atlas/LigneRetirable";

/**
 * La date et le fil, à gauche — ce qui ne glisse pas.
 *
 * Séparé du corps de la ligne parce que c'est exactement la distinction que le
 * geste demande : la colonne de gauche est un repère, elle ne bouge pas.
 */
export function JourDuBrin({ jour, mois }: { jour: string; mois: string }) {
  return (
    <>
      {/* Le fil, dessiné ligne par ligne. Posé une seule fois SOUS la liste, il
          disparaissait derrière la couche qui glissait. Bout à bout, les
          segments n'en font qu'un — et depuis que seul le texte glisse, plus
          rien ne passe devant lui. */}
      <span
        aria-hidden="true"
        className="absolute bottom-0 top-0 w-px"
        style={{ left: 47, backgroundColor: colors.line }}
      />
      {/* **11 px et l'encre douce, depuis le 6 septembre 2026.** Sa consigne du
          5 — « des vieux qui ont du mal à se servir de leur téléphone » — a
          grossi le petit texte de l'application le 6 au matin, mais cet écran
          écrit ses tailles à la main : il n'avait pas suivi. Le gris `muted`
          tenait 3,32 de contraste sur le crème, là où un mot en demande 4,5 ;
          `inkSoft` en tient 8,04. */}
      <span
        // **Le jour à 22 px, le mois à 12,5 px espacé de 0,08 em — sa planche du
        // 25 octobre 2026** (`appli/soignee/accueil.html`) : à 0,28 em, « JUIL. »
        // s'étirait plus large que le jour qu'il nomme.
        //
        // **Plus de `row-span-3`** : il date du temps où le nom, le lieu et
        // l'état étaient trois cases de la grille. Ils vivent depuis dans UNE
        // seule (`.atlas-glisse`), et les deux rangées que la date réclamait
        // encore restaient vides sous chaque chantier, 30 px mesurés.
        className="pr-[13px] text-right text-[12.5px] font-semibold uppercase"
        style={{ color: colors.inkSoft, letterSpacing: "0.08em", fontVariantNumeric: "tabular-nums" }}
      >
        <b className="block text-[22px] font-normal leading-none" style={{ color: colors.ink, fontFamily: font.display, letterSpacing: 0 }}>
          {jour}
        </b>
        <span className="mt-1 block">{mois}</span>
      </span>
    </>
  );
}

export type BrinChantier = {
  id: string;
  /**
   * Ce que le glissement fait de la ligne — sa règle du 29 septembre 2026 :
   * *« il doit pouvoir les retirer en les slidant, mais ça ne doit pas
   * impacter le lien cliquable envoyé au client »*.
   *
   * - `supprimer` : un chantier qui n'attend personne, supprimé comme avant ;
   * - `retirer` : un chantier dont le devis attend le client, retiré de la
   *   liste sans rien effacer (`seRetireSansEffacer`) ;
   * - `contrat` : un contrat d'entretien, dont le serveur décide selon son état
   *   (`retirerContratDeLaListe`).
   */
  retrait: "supprimer" | "retirer" | "contrat";
  /** Le nom affiché. */
  nom: string;
  /** Ce que le retrait nomme : « le chantier Haie », « le contrat d'entretien de M. Roux ». */
  quoi: string;
  /** Le quantième, sur deux chiffres : « 26 ». */
  jour: string;
  /** Le mois abrégé, sous le quantième : « juil. ». */
  mois: string;
  lieu: string;
  /**
   * Le lieu est-il le repli « Adresse non renseignée » — donc une CIBLE ?
   *
   * **Sa demande du 17 août 2026 :** *« lorsque s'affiche Adresse non
   * renseignée, je puisse cliquer dessus et que ça m'amène sur la page […] rien
   * de plus, rien de moins »*.
   *
   * La question se tranche au serveur (`lieuEstManquant`), jamais ici : l'écran
   * qui comparerait le texte de son côté referait la règle une seconde fois, et
   * le jour où le repli change de mots la ligne cesserait silencieusement d'être
   * cliquable (`CLAUDE.md` §3).
   */
  lieuManquant?: boolean;
  /** L'état et le nombre de photos, sur une ligne : « Brouillon · 3 photos ». */
  etat: string;
  /**
   * La ligne en clair sous l'état, ou rien : « Envoyé le lundi 10 août. »
   *
   * Sa demande du 13 août 2026, devant la planche des cinq libellés : *« j'aime
   * bien le D, mais en dessous de "devis envoyé" je veux qu'il y ait marqué la
   * date à laquelle on l'a envoyé »*. Elle n'existe que quand un envoi est
   * réellement enregistré — jamais une date approchée (`chantier-etat.ts`).
   */
  precision?: string | null;
  /** Ce chantier attend-il un geste du patron ? Lui seul porte la couleur. */
  attend: boolean;
  /**
   * Où l'on retombe en touchant cette ligne — **l'écran où le travail s'est
   * arrêté**, pas la fiche.
   *
   * Sa demande du 13 août 2026 : *« si je me suis arrêté à l'étape d'envoyer le
   * devis [...] que ça me renvoie à l'étape où je me suis arrêté ».* Le lien
   * est calculé au serveur (`lienDeReprise`) : l'écran ne décide de rien, il
   * suit — même règle partout, et une seule à corriger le jour venu.
   */
  reprise: string;
  /**
   * Compte-t-il dans « Huit en cours » ? Tous les chantiers de la liste n'y
   * entrent pas — un chantier au planning s'affiche sans être compté. Sans ce
   * drapeau, le décompte ne pourrait pas suivre un retrait sans redemander la
   * page au serveur, et il resterait faux le temps du tiroir.
   */
  enCours: boolean;
  /**
   * Présent, ce chantier refuse d'être retiré et le glissement découvre ce
   * motif. Un chantier facturé est le seul cas : sa facture figure au relevé de
   * TVA. Il ne devrait pas apparaître ici — il vit sous « Terminés » — mais le
   * refus est porté par la donnée plutôt que par l'écran, pour qu'il tienne
   * partout où la liste sera reprise.
   */
  refusRetrait?: string;
};

/**
 * La liste des chantiers, posée sur un fil — et le geste qui en retire un.
 *
 * **Le fil, retenu par le patron le 10 août 2026.** Plus aucune carte : un
 * trait vertical traverse la liste et porte les jours, comme une tige. Une
 * liste de chantiers n'est pas un tableau de bord ; ce qui doit se voir, c'est
 * la suite des jours, pas le contenant.
 *
 * **La perle est le seul point de couleur de l'écran**, et elle se tient à
 * mi-hauteur, toujours : elle désigne le chantier qu'on regarde, pas un état.
 * Une couleur qui ne veut rien dire est une couleur en trop — celle-ci veut
 * dire « voici où vous en êtes ».
 *
 * **Le retrait a changé de mécanique le 10 août 2026, au soir.** La corbeille
 * rouge qui se découvrait sous la carte a cédé la place au geste retenu : le
 * texte glisse, « Retirer » se découvre, la ligne tombe, et un tiroir la
 * retient en bas de l'écran. Ce qui n'a pas changé : le glissement reste le
 * geste, et la ligne reste un LIEN — ouvrir un chantier est ce qu'on fait cent
 * fois par jour, contre un retrait de temps en temps.
 *
 * Cet écran ne décide de rien du retrait : il dit quelles lignes sont retirées
 * et laisse `EcranChantiers` tenir le tiroir, parce que le tiroir appartient à
 * l'écran entier et non à la liste.
 */
export default function ListeChantiers({
  chantiers,
  estRetire,
  onRetirer,
}: {
  chantiers: BrinChantier[];
  estRetire: (id: string) => boolean;
  onRetirer: (id: string, libelle: string, retrait: BrinChantier["retrait"]) => void;
}) {
  // La mention « Adresse non renseignée » navigue par le routeur : elle vit
  // DANS le lien de la ligne et ne peut donc pas être une ancre elle-même.
  const router = useRouter();
  const perle = useRef<HTMLSpanElement>(null);

  // **La descente sur le dernier jour, et rien d'autre.** Le maintien à
  // mi-hauteur reste du CSS (`position: sticky`) : le navigateur suit le doigt
  // mieux que nous, y compris pendant l'élan. Ce qu'il ne sait pas faire, c'est
  // faire descendre la perle pendant que le contenu monte — le pourquoi est
  // dans `src/lib/perle-descente.ts`. On ne calcule donc que ce supplément, et
  // on le passe au CSS par une variable plutôt qu'en écrivant une position :
  // si ce code ne tourne pas, la perle reste au milieu, ce qui est encore juste.
  useEffect(() => {
    const point = perle.current;
    const cadre = point?.closest<HTMLElement>(".atlas-fil-defile");
    const tige = point?.parentElement;
    if (!point || !cadre || !tige) return;

    let prevu = 0;
    const placer = () => {
      prevu = 0;
      // La DERNIÈRE ligne encore debout : une ligne retirée se referme à zéro
      // de hauteur avant de disparaître, et viser celle-là ferait plonger la
      // perle sur un chantier qui n'existe plus.
      const lignes = [...tige.querySelectorAll<HTMLElement>(".atlas-ligne")].filter(
        (l) => l.offsetHeight > 0,
      );
      const derniere = lignes[lignes.length - 1];
      if (!derniere) return;
      const boite = cadre.getBoundingClientRect();
      const descente = descenteDeLaPerle({
        milieuDuDernier: derniere.getBoundingClientRect().top + derniere.offsetHeight / 2,
        milieuDuCadre: boite.top + boite.height / 2,
        restantADefiler: cadre.scrollHeight - cadre.clientHeight - cadre.scrollTop,
        // Tout le chemin possible, et pas seulement ce qui reste : sans lui, la
        // plongée démarrait avant le départ sur une liste qui défile à peine.
        hauteurADefiler: cadre.scrollHeight - cadre.clientHeight,
      });
      point.style.setProperty("--atlas-perle-descente", `${Math.round(descente)}px`);
    };

    // Une image par image, jamais plus : le défilement tire des dizaines
    // d'événements par seconde, et mesurer à chacun ferait saccader ce qu'on
    // essaie de rendre fluide.
    const auGeste = () => {
      if (prevu) return;
      prevu = requestAnimationFrame(placer);
    };

    placer();
    cadre.addEventListener("scroll", auGeste, { passive: true });
    window.addEventListener("resize", auGeste);
    // La liste change de hauteur sans que rien ne défile : une ligne retirée se
    // referme, un bandeau tombe, le clavier du téléphone s'ouvre. Sans cela, la
    // perle garderait la descente calculée pour la liste d'avant.
    const veille = new ResizeObserver(auGeste);
    veille.observe(tige);
    veille.observe(cadre);

    return () => {
      if (prevu) cancelAnimationFrame(prevu);
      cadre.removeEventListener("scroll", auGeste);
      window.removeEventListener("resize", auGeste);
      veille.disconnect();
    };
  }, [chantiers]);

  return (
    <div className="atlas-tige mx-[26px]">
      {/* **LA PERLE SUIT LE DOIGT — elle ne désigne plus le chantier qui
          attend.** C'est la version que le patron a retenue sur maquette, et
          l'application avait gardé l'ancienne intention : la perle était posée
          devant le premier chantier en attente, si bien qu'elle apparaissait
          n'importe où — tout en bas de l'écran chez lui, le 11 août 2026, parce
          que c'est là que se trouvait le chantier à corriger.

          Un repère qui change de place à chaque liste ne s'apprend pas. Celui-ci
          est à mi-hauteur : ce qu'il montre, c'est le chantier qu'on regarde.
          Posée en PREMIER enfant du fil, sa position naturelle est le haut —
          au-dessus du point d'accroche — si bien que `sticky` la descend à
          mi-hauteur dès le premier pixel, et l'y maintient.

          **Une seule exception, demandée par le patron :** sur les derniers
          pixels de défilement, elle quitte le milieu et plonge sur le dernier
          jour. C'est la seule chose que `sticky` ne sache pas faire, et c'est le
          rôle de la variable `--atlas-perle-descente` posée plus haut.

          Ce que cela coûte, dit franchement : le chantier dont le devis est
          revenu n'a plus de point de couleur. Il garde son libellé en bronze
          (« Correction demandée »), et c'est le compromis assumé de la maquette
          (`docs/INTEGRER-ORIGINE.md` §3).

          Un fragment, jamais un `div` : la perle doit être fille DIRECTE du
          fil. Enfermée dans un conteneur d'une ligne de haut, elle ne pourrait
          s'accrocher que sur cette ligne-là. */}
      <span className="atlas-perle" aria-hidden="true" ref={perle}>
        <span
          className="absolute block h-[7px] w-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{
            left: 47,
            top: 23,
            backgroundColor: colors.or,
            boxShadow: `0 0 0 4px ${colors.cream}`,
          }}
        />
      </span>
      {chantiers.map((c) => (
        <LigneRetirable
          key={c.id}
          libelle={c.quoi}
          retiree={estRetire(c.id)}
          onRetirer={() => onRetirer(c.id, c.quoi, c.retrait)}
          refus={c.refusRetrait}
          avant={<JourDuBrin jour={c.jour} mois={c.mois} />}
          // 21 px, et non 17 : sa demande du 2 septembre 2026. Le fil porte
          // jusqu'à cinq chantiers, chacun sur quatre lignes — quatre pixels de
          // plus entre deux, et l'œil cesse de les lire comme un pavé.
          //
          // **14 et 16 px depuis sa planche du 25 octobre 2026**, qu'il a fait
          // coder : l'état écrit en phrase et non plus en capitales espacées
          // sépare déjà deux chantiers, et l'air gagné fait entrer le premier
          // dans l'écran un matin où un client a répondu.
          className="relative grid grid-cols-[47px_1fr] gap-x-[26px] pb-[16px] pt-[14px]"
        >
          {/* Ce qui glisse : le nom, le lieu, l'état. Le fil et la date
              restent en place — une ligne qui part d'un bloc coupe le nom en
              plein mot et laisse le fil traverser les lettres. */}
          {/* Ce qui glisse : le nom, le lieu, l'état. Le fil et la date
              restent en place — une ligne qui part d'un bloc coupe le nom en
              plein mot et laisse le fil traverser les lettres. */}
          <Link href={c.reprise} className="atlas-brin block">
            <h2 className="truncate text-[20px] font-normal leading-[1.2]" style={{ fontFamily: font.display }}>
              {c.nom}
            </h2>
            {c.lieuManquant ? (
              /* **LA MENTION MÈNE AILLEURS QUE LA LIGNE — et ce n'est PAS un
                 second lien.** Sa demande du 17 août 2026 : *« lorsque
                 s'affiche Adresse non renseignée, je puisse cliquer dessus »*.
                 Le reste de la ligne garde sa reprise : il a dit « dessus ».

                 **UNE LIGNE = UN SEUL `<a>`, ET C'EST UN INVARIANT DE CE
                 DÉPÔT.** La première version coupait le lien en trois — c'était
                 du HTML valide, et trois suites sont tombées d'un coup :
                 `test-dashboard` compte `a.atlas-brin`, `test-suivi-devis`
                 remonte à `ancestor::a[1]` pour lire l'état, `test-transcription`
                 clique au milieu de `.atlas-ligne`. Aucune n'avait tort : la
                 ligne EST un lien, et ce qu'on lit dedans doit rester dedans.

                 Un `<span>` est donc posé dans l'ancre — contenu de phrasé,
                 parfaitement légal, contrairement à un `<a>` imbriqué — et il
                 détourne le geste. La navigation est celle du routeur, la même
                 que celle d'un lien. */
              <span
                role="link"
                tabIndex={0}
                data-atlas="lieu-manquant"
                data-href={`/chantiers/${c.id}/coordonnees`}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  router.push(`/chantiers/${c.id}/coordonnees`);
                }}
                onKeyDown={(e) => {
                  if (e.key !== "Enter" && e.key !== " ") return;
                  e.preventDefault();
                  e.stopPropagation();
                  router.push(`/chantiers/${c.id}/coordonnees`);
                }}
                /* **44 px depuis le 6 septembre 2026**, et non 34. Les 34 px
                   étaient déjà une correction du 17 août — ils ne suffisaient
                   toujours pas : c'est une CIBLE, et elle mène ailleurs que le
                   reste de la ligne.

                   Le trait est sur le MOT — porté par la cible, il se posait
                   dix pixels plus bas et se lisait comme un trait perdu (vu en
                   capture, le 17 août). **Il est plein et non pointillé** : à
                   14 px, un pointillé se lit comme une faute d'orthographe
                   soulignée, pas comme un lien. */
                className="inline-flex min-h-[44px] max-w-full items-center text-[15px]"
                style={{ color: colors.alert, marginTop: -5, marginBottom: -5 }}
              >
                <span
                  className="truncate"
                  style={{ borderBottom: `1px solid ${colors.alert}`, paddingBottom: 1 }}
                >
                  {c.lieu}
                </span>
              </span>
            ) : (
              /* 14 px et l'encre douce — 6 septembre 2026. C'est l'adresse
                 qu'il tape dans son GPS : à 11,5 px dans un gris à 3,32 de
                 contraste, elle ne se lisait pas au soleil. */
              <p className="mt-[4px] truncate text-[15px]" style={{ color: colors.inkSoft }}>
                {c.lieu}
              </p>
            )}
            {/* **12 px, et l'interlettrage descendu de 0,28 à 0,14 em.**
                Trouvé en CAPTURE, par aucun contrôle : à 12 px et 0,28 em,
                « DEVIS PRÊT À ENVOYER, 3 PHOTOS » passait à la ligne et
                laissait « PHOTOS » seul en dessous — un état qui se replie se
                lit comme deux états. C'est l'espacement des onglets du bas.

                **L'or ne change pas**, et c'est sa décision du 6 septembre :
                *« tout ce qui est en doré foncé, mets-le en doré, celui de
                l'appli »*. Il tient 2,77 de contraste sur le crème, là où un
                mot en demande 4,5 ; il le sait, le chiffre lui a été donné, et
                c'est son écran. `orTexte` (4,59) existe dans
                `design-tokens.ts` le jour où il changera d'avis. */}
            <p
              // **En phrase, 15 px en demi-gras — sa planche du 25 octobre 2026**
              // (`appli/soignee/accueil.html`) : en capitales espacées de
              // 12 px, l'état se lisait lettre à lettre. L'or reste le sien.
              //
              // **Un repère, comme la précision juste en dessous** : la suite qui
              // vérifie l'or le trouvait par ses capitales, et c'est l'écriture
              // qui vient de changer, pas la règle (`CLAUDE.md` §5 bis).
              data-atlas="etat-chantier"
              className="mt-[6px] text-[15px] font-semibold leading-[1.3]"
              style={{ color: c.attend ? colors.or : colors.inkSoft }}
            >
              {c.etat}
            </p>
            {c.precision && (
              /* En clair, et non en petites capitales : deux lignes espacées
                 à 0.28em se liraient comme un pavé. L'œil doit accrocher
                 l'état, puis lire la date s'il la cherche. */
              <p
                // **Un repère, parce que le TEXTE a déjà changé une fois.** La
                // ligne disait « Envoyé le lundi 10 août. » jusqu'au
                // 6 septembre ; il a fait retirer le verbe, et la suite qui le
                // cherchait rougit depuis sur un écran juste (`CLAUDE.md`
                // §5 bis). Ce qu'un contrôle doit tenir, c'est qu'une date
                // existe sous l'état — pas les mots qui l'accompagnent.
                data-atlas="precision-chantier"
                className="mt-[3px] truncate text-[14.5px]"
                style={{ color: colors.inkSoft }}
              >
                {c.precision}
              </p>
            )}
          </Link>
        </LigneRetirable>
      ))}
    </div>
  );
}
