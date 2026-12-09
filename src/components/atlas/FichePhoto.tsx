"use client";

import { useRef, useState } from "react";
import { colors, font, surPlein } from "@/lib/design-tokens";
import { ACCEPT_PHOTOS } from "@/lib/exif";
import BottomSheet from "./BottomSheet";
import TeteRonde from "./TeteRonde";

type Resultat<T> = ({ ok: true } & T) | { ok: false; raison: string };

/**
 * La fiche d'une photo : la tête en grand, trois gestes, et « Annuler ».
 *
 * *Sa réponse B du 27 septembre 2026*, planche `appli/photo-des-salaries.html`,
 * puis *« chaque personne doit pouvoir mettre et changer sa photo de
 * profil »* : la MÊME fiche sert au patron dans Équipe et à chacun dans Mon
 * compte. Seules les deux actions changent, et c'est l'appelant qui les donne.
 *
 * **Deux champs de fichier, et c'est voulu.** « Prendre une photo » porte
 * `capture` et ouvre l'appareil au dos ; « Choisir dans la galerie » ne le
 * porte pas. Un seul champ sans `capture` laisserait iOS proposer les deux,
 * mais Android ouvrirait la galerie seule.
 *
 * **La photo affichée est celle que le serveur a rangée**, jamais l'aperçu
 * local : un fichier refusé (format, taille) ne doit pas paraître posé.
 *
 * **La fiche d'un apprenti porte ses jours d'école sous son nom** (sa planche
 * du 9 décembre 2026, `appli/soignee/apprentie-ecole.html`) : sa ligne entière
 * ouvre la fiche, donc son nom s'y tape (`nomAEcrire`), et ce qui vient sous
 * le nom arrive en `children`. L'import de son calendrier prend la feuille le
 * temps du geste (`aLaPlace`), comme la feuille des documents de véhicule
 * change de contenu sans changer de feuille.
 */
export default function FichePhoto({
  repli,
  nom,
  photo,
  envoyer,
  retirer,
  onPhoto,
  onFermer,
  nomAEcrire,
  children,
  aLaPlace,
}: {
  repli: string | number;
  nom: string;
  photo: string | null;
  envoyer: (fichier: File) => Promise<Resultat<{ photo: string }>>;
  retirer: () => Promise<Resultat<object>>;
  onPhoto: (cle: string | null) => void;
  onFermer: () => void;
  nomAEcrire?: { valeur: string; onEcrire: (v: string) => void };
  children?: React.ReactNode;
  /** Le contenu qui prend la feuille, et où la ramène la poignée. */
  aLaPlace?: { contenu: React.ReactNode; onRefermer: () => void };
}) {
  const [enCours, setEnCours] = useState(false);
  const [refus, setRefus] = useState<string | null>(null);
  const appareil = useRef<HTMLInputElement>(null);
  const galerie = useRef<HTMLInputElement>(null);

  async function poser(fichier: File | undefined) {
    if (!fichier) return;
    setEnCours(true);
    setRefus(null);
    const r = await envoyer(fichier);
    setEnCours(false);
    if (r.ok) onPhoto(r.photo);
    else setRefus(r.raison);
  }

  async function oter() {
    setEnCours(true);
    setRefus(null);
    const r = await retirer();
    setEnCours(false);
    if (r.ok) onPhoto(null);
    else setRefus(r.raison);
  }

  return (
    <BottomSheet open onBackdropClick={aLaPlace ? aLaPlace.onRefermer : enCours ? undefined : onFermer}>
      {aLaPlace ? aLaPlace.contenu : (
      <div data-atlas="fiche-photo" className="flex flex-col items-center">
        <TeteRonde repli={repli} photo={photo} taille={132} />
        {nomAEcrire ? (
          <input
            type="text"
            value={nomAEcrire.valeur}
            placeholder={nom}
            aria-label="Nom"
            data-atlas="nom-dans-la-fiche"
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => nomAEcrire.onEcrire(e.target.value)}
            className="mt-3 block w-full border-0 bg-transparent p-0 text-center text-[22px] leading-[1.2] outline-none"
            style={{ fontFamily: font.display, color: colors.ink }}
          />
        ) : (
          <p className="mt-3 text-[22px] leading-[1.2]" style={{ fontFamily: font.display, color: colors.ink }}>
            {nom}
          </p>
        )}
        {children}

        <input
          ref={appareil}
          type="file"
          accept={ACCEPT_PHOTOS}
          capture="environment"
          className="hidden"
          onChange={(e) => {
            void poser(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <input
          ref={galerie}
          type="file"
          accept={ACCEPT_PHOTOS}
          className="hidden"
          onChange={(e) => {
            void poser(e.target.files?.[0]);
            e.target.value = "";
          }}
        />

        <button
          type="button"
          disabled={enCours}
          onClick={() => appareil.current?.click()}
          className="atlas-plein mt-5 w-full rounded-full py-[15px] text-[15px]"
          style={{ backgroundColor: colors.plein, color: surPlein, fontFamily: font.display }}
        >
          {enCours ? "Un instant…" : "Prendre une photo"}
        </button>
        <button
          type="button"
          disabled={enCours}
          onClick={() => galerie.current?.click()}
          className="mt-2.5 w-full rounded-full py-[15px] text-[15px]"
          style={{ color: colors.ink, boxShadow: `inset 0 0 0 1px ${colors.line}` }}
        >
          Choisir dans la galerie
        </button>
        {photo ? (
          <button
            type="button"
            data-atlas="retirer-photo"
            disabled={enCours}
            onClick={() => void oter()}
            className="mt-1.5 w-full rounded-full py-3 text-[14.5px]"
            style={{ color: colors.alert }}
          >
            Retirer la photo
          </button>
        ) : null}
        {/* « Annuler » en simple mot, comme la feuille de Se déconnecter (sa
            planche Mon compte du 26 octobre 2026, retenue le 29) : la poignée
            et le voile referment aussi, mais rien ne le disait. */}
        <button
          type="button"
          data-atlas="annuler-photo"
          disabled={enCours}
          onClick={onFermer}
          className="mt-1.5 min-h-[48px] w-full px-1 text-[16px] font-semibold"
          style={{ color: colors.inkSoft }}
        >
          Annuler
        </button>
        {refus ? (
          <p role="alert" className="mt-3 text-center text-[13px] leading-[1.5]" style={{ color: colors.alert }}>
            {refus}
          </p>
        ) : null}
      </div>
      )}
    </BottomSheet>
  );
}
