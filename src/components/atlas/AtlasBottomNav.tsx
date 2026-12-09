"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { colors } from "@/lib/design-tokens";
import { cheminAutorise, type Role } from "@/lib/acces-roles";
import { ongletActif, type OngletDeLaBarre } from "@/lib/onglet-actif";

// Le bandeau du bas, refait le 10 août 2026 d'après la version retenue.
//
// **Le trait remplace l'aplat.** Avant : une pilule flottante dont l'onglet
// courant était un bloc vert plein. Désormais un bandeau plein, cerné d'un
// seul cheveu en haut, et un TRAIT D'OR qui glisse d'un onglet à l'autre. Le
// patron a nommé ce mouvement « trait G » : il dépasse légèrement sa cible,
// revient, et le mot choisi monte de deux pixels à sa rencontre.
//
// **Pourquoi c'est mieux qu'un aplat.** Le vert plein était un second bloc de
// couleur sur un écran qui n'en veut qu'un — celui de « Nouveau chantier ». Le
// trait dit où l'on est sans rien peser, et son déplacement dit d'où l'on
// vient : sur un écran ouvert vingt fois par jour, c'est la seule animation qui
// apprenne quelque chose.
//
// **Il n'y a plus d'icônes**, et c'est délibéré : quatre pictogrammes sous
// quatre mots répétaient la même information deux fois. **Cette décision tient
// à cinq onglets** — elle a été reposée le 17 août, et il l'a maintenue.
//
// ══ LE CINQUIÈME ONGLET, 17 août 2026 — et ce qu'il a coûté ══════════════════
//
// Sa question : « je vais créer des outils comme celui-là pour les paysagistes,
// après je ferai la même chose pour les terrasses bois — une catégorie paysage,
// ou on range ça dans les réglages ? » Sa décision : **un onglet « Outils »**.
// Le raisonnement complet, et ce qui a été écarté, sont dans `ARCHITECTURE.md`
// §125 ; les cinq variantes de barre dans `docs/maquettes/76-le-cinquieme-onglet.html`.
//
// **La cinquième colonne ne rentrait PAS sans rien changer, et c'est mesuré :**
// sur un écran de 360 px, une colonne tombe de 89,5 à 71,6 px — or « CHANTIERS »
// en demande 78,8 à 9,5 px / 0,28em. Il débordait de 7,2 px. D'où, le 17 août,
// la lettre à 8,5 px en capitales espacées de 0,14em : sa variante « C ».
//
// ══ LA LETTRE DES BOUTONS, 7 décembre 2026 ═══════════════════════════════════
//
// Sa remarque : *« le bandeau du menu du bas ne correspond pas à la
// typographie de l'application »*. Il avait raison : 8,5 px en capitales était
// le plus petit texte de l'appli, et aucune autre ligne ne parlait ainsi. La
// planche `appli/soignee/barre-du-bas-les-mots.html` a posé deux voix qui
// existent déjà ; il a pris **A en gras** : la lettre de « Vos clients », sans
// capitales ni écart, 13 px, 600 au repos et 700 pour l'onglet où l'on est.
//
// **La place, mesurée à 360 px** (part d'une colonne : 66,4 px) : « Chantiers »
// prend 60,9 px au repos et 62,0 en onglet courant avec Inter, que SF suit de
// près ; Roboto est plus étroite. **Ce qui ne tiendrait pas : DejaVu Sans**,
// la lettre par défaut de certains Linux, à 70,5 px. Aucun téléphone ne la
// sert, et sur ordinateur la barre devient une colonne. Les capitales espacées
// ne reviennent pas pour autant : c'est précisément ce qu'il a refusé.
// `scripts/test-barre-basse-e2e.ts` mesure la barre à 360 px avant chaque
// livraison, plutôt que de refaire confiance à ce commentaire.

const ONGLETS: (OngletDeLaBarre & { label: string })[] = [
  { href: "/", label: "Chantiers" },
  { href: "/planning", label: "Planning" },
  { href: "/termines", label: "Terminés" },
  // **« Outils » — sa demande du 7 décembre 2026**, qui revient sur le
  // « Paysage » du 17 août au soir. L'adresse reste `/paysage` : elle n'est
  // lue par personne, et la changer casserait les liens déjà gardés.
  //
  // L'onglet porte une LISTE : l'arrosage, le diagnostic, les fiches, et
  // demain la terrasse bois. Le nommer « Arrosage » aurait obligé à le
  // renommer au second outil.
  { href: "/paysage", label: "Outils" },
  // « Réglages » depuis que cet écran porte aussi le nombre d'équipes : un
  // onglet nommé « Tarifs » cacherait le réglage qui commande le planning.
  //
  // **Il possède aussi /catalogue** (11 octobre 2026, planche
  // `appli/catalogue-les-mots.html`) : on y arrive depuis « Tarifs &
  // catalogue », mais son adresse n'est pas sous /reglages, et le trait tombait
  // sous « Chantiers ». Pourquoi on déclare plutôt que déplacer :
  // `src/lib/onglet-actif.ts`.
  { href: "/reglages", label: "Réglages", possede: ["/catalogue"] },
];

/**
 * **Les onglets qu'un rôle n'atteint pas ne sont pas dessinés.**
 *
 * Le rôle est résolu au SERVEUR et descendu ici (`src/app/layout.tsx`) : un
 * composant client qui lirait lui-même son rôle lirait une donnée envoyée au
 * navigateur, c'est-à-dire une donnée que le navigateur peut réécrire.
 *
 * **Et le filtre est la MÊME fonction que celle qui refuse** au serveur. Un
 * onglet affiché qui mènerait à un refus se lit comme une panne ; un onglet
 * caché dont l'adresse répondrait quand même serait un mensonge — c'est
 * exactement la faute que ce lot répare, et elle ne doit pas revenir par la
 * barre du bas (`CLAUDE.md` §3).
 *
 * `role` vaut `null` sur les écrans sans session : la barre est alors entière,
 * comme avant ce lot. Elle n'y est de toute façon pas rendue.
 */
export default function AtlasBottomNav({ role = null }: { role?: Role | null }) {
  const pathname = usePathname();

  /**
   * LA BARRE PUBLIE SA HAUTEUR RÉELLE — sa capture du 7 septembre 2026 :
   * *« il y a un trou entre “1 en attente du client” et le menu du bas »*.
   *
   * **Mesuré : 20,3 px de vide.** `--atlas-barre` valait `4.25rem` — 68 px
   * écrits à la main — pour une barre qui en mesure 47,75. Le tiroir du
   * planning se pose à `bottom: var(--atlas-barre)` : il flottait donc vingt
   * pixels au-dessus d'elle, et le trou se voyait sur son écran.
   *
   * **Le défaut n'est pas le chiffre, c'est qu'il soit écrit.** Le fichier
   * qui le porte dit déjà la règle, deux lignes plus bas, pour le bandeau du
   * banc : *« un élément qui change de taille ne se mesure pas dans un
   * fichier »*. Ce bandeau publie la sienne (`BandeauBanc.tsx`) ; la barre
   * ne le faisait pas, et elle a maigri sans que la variable suive.
   *
   * **La valeur du fichier reste**, et c'est délibéré : elle sert au premier
   * rendu, avant que JavaScript ait mesuré quoi que ce soit. Un contenu qui
   * passerait sous la barre pendant deux images se verrait.
   */
  const cadre = useRef<HTMLElement>(null);
  useEffect(() => {
    const racine = document.documentElement;
    // **Rendue à la feuille de style au démontage**, jamais laissée derrière :
    // sur un écran sans barre, une hauteur survivante volerait sa place au
    // contenu pour toujours — c'est la « valeur provisoire qui survit ».
    const rendre = () => racine.style.removeProperty("--atlas-barre");
    const noeud = cadre.current;
    if (!noeud) {
      rendre();
      return;
    }
    // **Ce qu'elle publie, c'est la place qu'elle PREND EN BAS.** Sur
    // ordinateur elle passe à gauche sur toute la hauteur (`globals.css`) :
    // publier sa hauteur réserverait un écran entier de vide sous chaque page.
    // Sa forme se lit sur elle-même (étroite, elle est à gauche), sans recopier
    // ici la largeur d'écran qui en décide.
    const publier = () => {
      const boite = noeud.getBoundingClientRect();
      const enBas = boite.width > window.innerWidth / 2;
      racine.style.setProperty("--atlas-barre", `${enBas ? Math.round(boite.height) : 0}px`);
    };
    publier();
    const oeil = new ResizeObserver(publier);
    oeil.observe(noeud);
    return () => {
      oeil.disconnect();
      rendre();
    };
  }, [pathname, role]);

  // **CETTE BARRE NE SE GARDE PLUS ELLE-MÊME — 17 septembre 2026.** Elle
  // portait, depuis le 5 septembre, un `if (estEcranSansNavigation(pathname))
  // return null` : un rattrapage posé parce que la mise en page racine, elle,
  // décidait au SERVEUR et ne se rejouait pas sur une navigation de lien. Il
  // réparait un sens — la barre d'un écran précédent qui restait sur le devis —
  // et ne pouvait rien pour l'autre : une barre jamais rendue n'a rien à
  // retirer, et c'est ce que le patron a vu en revenant à l'accueil après un
  // envoi (*« le menu du bas disparaît »*).
  //
  // Le choix vit désormais dans `CadreApplication`, qui lit le même chemin
  // courant et ne monte cette barre que là où elle doit être. Le refaire ici
  // serait la seconde copie que `CLAUDE.md` §3 interdit — et la couche qui
  // compensait s'en va avec la racine corrigée (§4 quater).
  const onglets = role === null ? ONGLETS : ONGLETS.filter((o) => cheminAutorise(role, o.href));
  const indexActif = ongletActif(pathname, onglets);

  return (
    <nav
      ref={cadre}
      className="atlas-nav-basse fixed inset-x-0 bottom-0 z-20 mx-auto max-w-md"
      aria-label="Navigation principale"
      style={{ backgroundColor: colors.cream }}
    >
      {/* **Le nombre de colonnes suit le nombre d'onglets**, il n'est plus écrit
          en dur à cinq. Un salarié n'en voit que deux : figées à cinq, ses deux
          mots se seraient serrés dans le tiers gauche de l'écran, et les trois
          colonnes vides auraient ressemblé à un affichage tombé en panne.
          Moins d'onglets élargit les colonnes — la mesure de
          `verifier-barre-basse.mjs` reste donc valable, elle vise le pire cas. */}
      <div
        className="atlas-nav-onglets relative grid px-3.5 pb-2 pt-[18px]"
        // **Des variables, plus des valeurs** : la forme de la barre (une
        // rangée en bas, une colonne à gauche sur ordinateur) se décide dans
        // `globals.css`, et un style en ligne y aurait le dernier mot.
        style={{ "--atlas-onglets": onglets.length, "--atlas-onglet-rang": indexActif } as React.CSSProperties}
      >
        {onglets.map((t, i) => {
          const actif = i === indexActif;
          return (
            <Link
              key={t.href}
              href={t.href}
              aria-current={actif ? "page" : undefined}
              // `relative z-[1]` : le marqueur est rendu APRÈS les liens dans le
              // document. Tant qu'il faisait un trait d'un pixel au ras du bas,
              // l'ordre était sans conséquence ; devenu pastille, il passerait
              // PAR-DESSUS le libellé et le rendrait illisible.
              className={`atlas-nav-onglet relative z-[1] pb-2 text-center text-[13px] leading-[1.25] ${actif ? "font-bold" : "font-semibold"}`}
              style={{
                // Le repli EST la valeur d'aujourd'hui : une charte qui ne dit
                // rien laisse l'encre en place, au caractère près.
                color: actif ? `var(--atlas-onglet-encre, ${colors.ink})` : colors.muted,
                transform: actif ? "translateY(-2px)" : "none",
                transition:
                  "color 320ms cubic-bezier(0.22,0.61,0.36,1), transform 340ms cubic-bezier(0.34,1.4,0.5,1)",
              }}
            >
              {t.label}
            </Link>
          );
        })}

        {/* Le trait. Sa largeur est le CINQUIÈME de la rangée, marges déduites ;
            son déplacement se fait en pourcentage de sa propre largeur, donc il
            reste juste quel que soit l'écran. La courbe dépasse légèrement (1.4
            en troisième point) : c'est ce « G » que le patron a retenu. */}
        {/* **Son apparence suit la charte, son MOUVEMENT jamais.** Sa demande du
            24 août 2026 : « modifie aussi la sélection des catégories, juste
            pour Brume moderne ». Le marqueur devient une pastille sur cette
            charte-là ; partout ailleurs il reste le trait doré, parce que
            chaque variable a pour repli la valeur d'aujourd'hui. Le glissement,
            lui, ne bouge pas : c'est un choix qu'il a déjà fait en le voyant. */}
        <span
          aria-hidden="true"
          // Sa largeur, sa place et sa couleur sont dans `globals.css`
          // (`.atlas-nav-trait`) : elles changent avec la forme de la barre.
          className="atlas-nav-trait pointer-events-none absolute bottom-2 left-3.5 z-0"
        >
          <span className="block" />
        </span>
      </div>
    </nav>
  );
}
