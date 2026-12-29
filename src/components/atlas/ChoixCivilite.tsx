"use client";

import { colors, smallCaps, voile } from "@/lib/design-tokens";
import { PASTILLES_CIVILITE, type CiviliteClient, type CiviliteChoisie } from "@/lib/civilite";

/**
 * « Mr » / « Mme » / « Entreprise », trois pastilles au-dessus du nom.
 *
 * **La troisième depuis le 4 octobre 2026** (`appli/ni-mr-ni-mme.html`, son
 * « Ok ») : une entreprise cliente recevait « Mr. » sur ses devis. Le second
 * appui qui désélectionne reste : ne rien choisir garde la règle d'avant.
 *
 * ───────────────────────────────────────────────────────────────────────────
 * **Le patron, le 13 août 2026 :** *« il faut intégrer une case
 * monsieur-madame. Mais je veux que ça soit sous la forme Mr Mme, en cliquable,
 * on choisit au-dessus du nom. »*
 *
 * Ce que ça répare : le matin même, l'application posait « Mr. » devant tout
 * patronyme nu — sur le devis, et surtout dans le message qui part chez le
 * client. Une cliente lisait donc « Bonjour Mr. Roux ». La civilité était un
 * DÉFAUT ; elle devient une donnée qu'il choisit.
 *
 * ── OÙ ELLE SE CHOISIT, ET OÙ ELLE NE SE CHOISIT PAS ────────────────────────
 *
 * **Ici, et nulle part ailleurs.** Les pastilles avaient d'abord été posées
 * aussi sur l'écran du devis, pour offrir une seconde porte — corriger un
 * client déjà créé. Le patron les y a retirées le jour même : *« il ne faut pas
 * qu'il y ait les pastilles cliquables sur le devis. En gros quand on rentre
 * les informations dans la fiche client, si on clique sur monsieur, sur le
 * devis ça sera marqué monsieur. »*
 *
 * Son raisonnement se tient : le devis est le DOCUMENT, pas la fiche. Il montre
 * ce qui partira, il ne se remplit pas comme un formulaire. Le mot y est donc
 * du texte, écrit devant le nom (`ChampNu`, propriété `prefixe`).
 *
 * **Ce que cela coûte, et qui est assumé :** faute d'écran de fiche client, une
 * civilité choisie de travers ne se corrige plus après la création. Signalé au
 * patron le 13 août 2026 ; à rouvrir le jour où il le demande.
 *
 * ── Trois décisions de dessin, et leur pourquoi ─────────────────────────────
 *
 * - **Rien n'est supposé.** Cocher « Mr » d'avance rendrait son silence
 *   indiscernable d'un choix, et remettrait en base la supposition qu'on vient
 *   justement de retirer. Le composant allume ce que l'écran lui passe, et
 *   l'écran ne passe que ce que le nom dit déjà : « M. Lefort » sur « Mr »,
 *   « SARL Les Tilleuls » sur « Entreprise » (`ficheAOuvrir`, sa réponse A du
 *   27 décembre 2026), à l'ouverture comme pendant la frappe (sa règle du
 *   29 décembre 2026, `pastilleVue`) ; Mr ou Mme touché reste. Un nom de
 *   particulier nu n'allume rien.
 * - **Un second appui DÉSÉLECTIONNE.** Sans cela, une pastille touchée par
 *   erreur ne se reprend plus : il n'existe aucun troisième bouton « ni l'un ni
 *   l'autre » — ce serait trois pastilles là où il en a demandé deux — et la
 *   société est très exactement ce cas-là. **Sauf celle que le nom allume** :
 *   « SARL Leroy » sans pastille est une entreprise sur ses pièces
 *   (`categorieDuClient`), l'éteindre n'en ferait pas autre chose ; Mr ou Mme
 *   la remplace (sa règle du 29 décembre 2026).
 * - **La capsule, comme partout ailleurs** (`ARCHITECTURE.md` §67). Ce sont des
 *   boutons : ils prennent la forme des boutons, sans quoi le contrôle
 *   `test-boutons-arrondis` les refuserait — et il aurait raison.
 *
 * `aria-pressed` plutôt qu'un groupe de boutons radio : deux états, pris et
 * repris, c'est ce que ce rôle décrit. Un lecteur d'écran annonce alors
 * « Mme, non pressé » plutôt qu'un choix obligatoire qui n'existe pas.
 */
export default function ChoixCivilite({
  valeur,
  onChange,
  fige = false,
  sansLegende = false,
}: {
  valeur: CiviliteChoisie;
  onChange: (v: CiviliteClient | null) => void;
  /** Un devis parti ne se modifie plus : les pastilles s'affichent, éteintes. */
  fige?: boolean;
  /**
   * **Sur l'écran du devis, l'étiquette s'efface** — vu en capture le 13 août
   * 2026, et c'est le genre de défaut qu'aucun contrôle ne dit. Cet écran est
   * « à l'image du papier » : tous ses champs sont nus, sans libellé, pour
   * qu'il se lise comme le document qui sortira. Une étiquette en petites
   * capitales au milieu du bloc « Client » y ressemble à un formulaire collé
   * sur une lettre.
   *
   * Le groupe garde son nom pour qui n'écoute pas l'écran : `aria-label`
   * remplace la légende, il n'y a pas de trou d'accessibilité.
   */
  sansLegende?: boolean;
}) {
  return (
    <fieldset
      className={sansLegende ? "flex flex-col" : "flex flex-col gap-1.5"}
      aria-label={sansLegende ? "Civilité du client" : undefined}
    >
      {!sansLegende && (
        <legend className={smallCaps} style={{ color: colors.muted }}>
          Civilité (facultatif)
        </legend>
      )}
      {/* **UN SEUL RAIL, AU TON DES CASES — sa planche « A », 6 décembre 2026**
          (`appli/soignee/fiche-client-plus-jolie.html`, *« tu peux coder la
          A »*). Quatre pastilles cernées côte à côte se lisaient comme quatre
          boutons de plus sur un écran qui en porte déjà ; posées dans une même
          gouttière, elles se lisent comme UN choix. Le rail prend le ton des
          cases (`rustTint`), la pastille choisie se lève sur la plage
          (`card`), avec l'ombre et le filet d'or.

          **Le filet d'or reste, et c'est toujours la règle du 22 août** : un
          fond seul se perd au soleil, sur un chantier ; le contour PRIS est or,
          jamais vert, parce que c'est un choix fait et non un geste.

          **Les colonnes se partagent la ligne, au contenu près** : « Entreprise »
          garde sa largeur, les trois autres se répartissent le reste. Ce
          composant sert aussi « Ses coordonnées » (`SesCoordonnees.tsx`) : un
          même choix ne se dessine pas de deux façons (`CLAUDE.md` §3). */}
      <div
        className="grid gap-[2px] rounded-full p-[3px]"
        style={{
          gridTemplateColumns: `repeat(${Object.keys(PASTILLES_CIVILITE).length}, minmax(max-content, 1fr))`,
          backgroundColor: colors.rustTint,
        }}
      >
        {(Object.keys(PASTILLES_CIVILITE) as CiviliteClient[]).map((cle) => {
          const actif = valeur === cle;
          return (
            <button
              key={cle}
              type="button"
              disabled={fige}
              aria-pressed={actif}
              data-atlas={`civilite-${cle}`}
              // Un second appui rend le choix : voir l'en-tête.
              onClick={() => onChange(actif ? null : cle)}
              // 38 px dans une gouttière de 3 px : le rail fait 44 px, très
              // exactement la cible tactile minimale, et la hauteur des cases.
              className="min-h-[38px] rounded-full px-[10px] text-[15px] transition-[background-color,box-shadow,color] duration-200 ease-out disabled:opacity-50"
              style={{
                backgroundColor: actif ? colors.card : "transparent",
                color: actif ? colors.ink : colors.inkSoft,
                boxShadow: actif ? `0 1px 3px ${voile(colors.ink, 0.12)}, inset 0 0 0 1px ${colors.or}` : "none",
              }}
            >
              {/* « Mr », sans point, comme il l'a écrit. Le point n'apparaît
                  que devant le nom (`CIVILITES`), là où il se lit comme une
                  abréviation et non comme une étiquette. */}
              {PASTILLES_CIVILITE[cle]}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
