"use client";

import { useState } from "react";
import { colors, surPlein } from "@/lib/design-tokens";
import ActionBas from "@/components/atlas/reglages/ActionBas";
import DemanderPreuve from "@/components/atlas/DemanderPreuve";
import { remettreLeFichier } from "@/components/atlas/BoutonTelechargerDocument";
import { preuveDejaRecenteAction } from "@/app/reglages/connexion/preuve-actions";
import { messagePreuveExigee, GESTES_SENSIBLES } from "@/lib/preuve-recente";
import Picto from "@/components/atlas/reglages/Picto";

/**
 * « Télécharger mes données » — et la vérification d'identité qui le précède.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * **POURQUOI CE BOUTON N'EST PAS UN LIEN.**
 *
 * `/api/mes-donnees` exige désormais une identité récente (M11) : ce fichier
 * contient toute l'entreprise — clients, prix, factures, photos —, et une
 * session volée ne doit pas suffire à l'emporter.
 *
 * Un lien nu resterait un lien : le navigateur recevrait un refus du serveur et
 * **n'afficherait rien**. Le patron appuierait trois fois, sans savoir. On
 * demande donc l'identité AVANT d'ouvrir l'adresse.
 *
 * **La garde n'est pas ici.** Elle est dans la route, côté serveur, et elle
 * refuse même si l'on ouvre l'adresse à la main. Ce composant évite seulement un
 * refus muet.
 */
export default function BoutonTelecharger({
  nomFichier,
  allure = "plein",
}: {
  nomFichier: string;
  /**
   * « creux » sur l'écran Fermer mon compte : là, le bouton plein du bas est
   * la fermeture, et la copie se propose au-dessus, sans l'imposer (sa
   * décision du 5 novembre 2026). Le même geste, la même preuve.
   */
  allure?: "plein" | "creux";
}) {
  const [demande, setDemande] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  /**
   * **Le fichier est récupéré par la page, jamais suivi par un lien.** Dans
   * l'appli installée, un lien vers le .zip l'ouvrait à la place de l'appli,
   * sans retour possible (sa capture du 24 décembre 2026, sur le dossier d'un
   * client : le même lien nu qu'ici). `remettreLeFichier` le range sous le nom
   * que la route annonce, ou `nomFichier` si elle se tait : la leçon du
   * 7 août (« reglages », sans extension) tient toujours.
   */
  async function laisserPartir() {
    setEnCours(true);
    try {
      setErreur(await remettreLeFichier("/api/mes-donnees", nomFichier));
    } finally {
      setEnCours(false);
    }
  }

  async function auClic() {
    if (enCours) return;
    setErreur(null);
    setEnCours(true);
    try {
      if (await preuveDejaRecenteAction()) {
        await laisserPartir();
        return;
      }
      setDemande(true);
    } finally {
      setEnCours(false);
    }
  }

  const refus = erreur && (
    <p role="alert" className="mt-2 text-center text-[13px]" style={{ color: colors.alert }}>
      {erreur}
    </p>
  );

  return (
    <>
      {/* **La vérification reste HORS de `ActionBas`.** Posée dedans, sa
          feuille hériterait du plan de la colonne fixe (z-10) et passerait
          SOUS la barre du bas (z-20) : le bouton « Continuer » serait couvert,
          et le fichier ne partirait jamais. */}
      {allure === "plein" ? (
        <ActionBas>
          <button
            type="button"
            onClick={auClic}
            data-atlas="telecharger-mes-donnees"
            className="atlas-plein flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-full px-[22px] text-[17px] font-semibold"
            // **`surPlein`, et non `colors.cream`** : sur Nuit et Sylve le vert
            // `plein` devient clair et la crème devient sombre, le mot se
            // perdait dans son bouton (`CLAUDE.md` §3, sept chartes dont deux
            // sombres). `surPlein` est ce qui se pose SUR un aplat, partout.
            style={{ backgroundColor: colors.plein, color: surPlein }}
          >
            <Picto nom="telecharger" />
            {enCours ? "Un instant…" : "Télécharger mes données"}
          </button>
          {/* Dans la barre fixe, à côté du bouton : posé après elle, le
              message tomberait sous la barre du bas, illisible. */}
          {refus}
        </ActionBas>
      ) : (
        <button
          type="button"
          onClick={auClic}
          data-atlas="telecharger-mes-donnees"
          className="flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-full px-[22px] text-[17px] font-semibold"
          style={{ color: colors.ink, boxShadow: `inset 0 0 0 1.5px ${colors.line}` }}
        >
          <Picto nom="telecharger" />
          {enCours ? "Un instant…" : "Télécharger mes données"}
        </button>
      )}
      {allure === "creux" && refus}

      <DemanderPreuve
        ouvert={demande}
        motif={messagePreuveExigee(GESTES_SENSIBLES.exportComplet)}
        onAbandon={() => setDemande(false)}
        onProuve={() => {
          setDemande(false);
          void laisserPartir();
        }}
      />
    </>
  );
}
