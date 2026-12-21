"use client";

import { useState } from "react";
import { colors, font } from "@/lib/design-tokens";
import { MAX_SALARIES, phraseDesSalaries, salariesAffiches } from "@/lib/equipes";
import { suiviDesEcritures } from "@/lib/file-d-ecritures";
import FichePhoto from "@/components/atlas/FichePhoto";
import FicheApprenti from "./FicheApprenti";
import PlageTon from "@/components/atlas/reglages/PlageTon";
import Interrupteur from "@/components/atlas/Interrupteur";
import TeteRonde from "@/components/atlas/TeteRonde";
import {
  basculerApprentissageAction,
  mettreAJourNombreSalariesAction,
  nommerEquipeAction,
  nommerLePatronAction,
  poserPatronSurLesChantiersAction,
  poserPhotoSalarieAction,
  retirerPhotoSalarieAction,
} from "./actions";
import CompteurRond from "./CompteurRond";
import { NUMERO_DU_PATRON, libelleNumeroIntervenant } from "@/lib/services-a-la-personne";
import { phraseDesJoursDEcole, variableEcole, type PeriodeDEcole } from "@/lib/jours-d-ecole";
import type { JourIso } from "@/lib/disponibilites";

/** Un salarié en apprentissage et ses jours d'école à venir (migration 0224). */
type Apprentissage = { oui: boolean; periodes: PeriodeDEcole[] };

/**
 * « Combien de salariés ? » — combien ils sont, et comment ils s'appellent.
 *
 * *Sa demande du 26 août 2026, arrêtée sur la planche 97
 * (`appli/salaries-et-equipes.html`), à laquelle il a répondu **A**.*
 *
 *   *« Il faut avoir un curseur + ou − qui définit le nombre de salariés que
 *     possède l'entreprise et pouvoir affilier des noms. Ceux-là permettront
 *     d'ajouter ces noms au chantier, et plus les équipes A ou B. »*
 *
 * **La règle tient en une phrase : on n'invente jamais un nom, et on ne laisse
 * jamais deux lignes indiscernables.** À zéro salarié il n'y a personne à
 * distinguer — le bloc des noms n'existe pas, et le planning n'écrira rien. Dès
 * un, chaque ligne porte son champ, et un champ vide affiche déjà en gris ce
 * qui sera écrit à sa place.
 *
 * **Le bloc des noms disparaît à zéro, il ne se grise pas.** Le laisser serait
 * un piège : le patron y écrirait un prénom qui n'apparaîtrait nulle part.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * **CE QUE LA PLANCHE 97 LUI A MONTRÉ, ET QU'IL A CHOISI QUAND MÊME.** Un
 * curseur à côté d'une liste de noms crée deux vérités sur la même question :
 * le curseur dit 3, il a écrit 2 noms. La proposition C supprimait le curseur ;
 * il a retenu la A, qui le garde — c'est son appel, et il a été posé.
 *
 * **Ce qui reste de la C, parce qu'il ne faut pas qu'il le découvre au chantier :**
 * l'écart est ÉCRIT sous le compteur. Un salarié annoncé sans nom apparaît
 * quand même sur les chantiers, sous son rang — « Salarié 3 » —, sans quoi
 * ceux qui n'ont pas encore tapé les prénoms de leurs gars ne pourraient plus
 * attribuer un seul chantier.
 * ─────────────────────────────────────────────────────────────────────────────
 */
export default function VosSalaries({
  initialNombreSalaries,
  initialNoms,
  numeros,
  initialPatronSurLesChantiers,
  initialeDuPatron,
  initialNomDuPatron,
  initialApprentis,
  apprentissageOuvert,
  aujourdHui,
  alsaceMoselle,
}: {
  initialNombreSalaries: number;
  /** Ce que la base porte, par rang. Un rang absent est un cas ordinaire. */
  initialNoms: { rang: number; nom: string | null; photo: string | null }[];
  /**
   * Le numéro d'intervenant de chacun, par rang (migration 0178), ou `null`
   * quand l'entreprise n'est pas déclarée aux services à la personne : rien ne
   * s'affiche alors. Un salarié ajouté à l'instant reçoit le sien à la
   * prochaine ouverture de l'écran.
   */
  numeros?: Record<number, number> | null;
  /** « Vous, sur les chantiers » (migration 0216) : il se coche alors avec eux. */
  initialPatronSurLesChantiers: boolean;
  /** L'initiale de son nom, dans le rond : celle que la ligne Accès montre. */
  initialeDuPatron: string;
  /** Le nom qu'il s'est donné sur le planning (migration 0217), vide : « Vous ». */
  initialNomDuPatron: string;
  /** Par rang : en apprentissage, et ses jours d'école à venir (migration 0224). */
  initialApprentis: { rang: number; oui: boolean; periodes: PeriodeDEcole[] }[];
  /**
   * Ses jours d'école sont des absences : sans les absences (un plus
   * d'« Entreprise »), l'interrupteur ne se montre pas, comme la garde de
   * l'action le refuserait.
   */
  apprentissageOuvert: boolean;
  aujourdHui: JourIso;
  /** Les fériés d'Alsace-Moselle ne se touchent pas au calendrier de l'école. */
  alsaceMoselle: boolean;
}) {
  const [nombre, setNombre] = useState(initialNombreSalaries);
  // Seule la réponse du dernier geste touche l'écran (`suiviDesEcritures`) :
  // douze « Un salarié de plus » rapides menaient à 5 au lieu de 12
  // (`scripts/test-compteurs-de-l-equipe-e2e.ts`, 21 décembre 2026).
  const [suiviDuNombre] = useState(() => suiviDesEcritures(initialNombreSalaries));
  const [patron, setPatron] = useState(initialPatronSurLesChantiers);
  const [patronEnCours, setPatronEnCours] = useState(false);
  const [nomDuPatron, setNomDuPatron] = useState(initialNomDuPatron);
  const [patronALaMain, setPatronALaMain] = useState(false);
  // Les noms vivent ici par RANG, pas par identifiant : l'écran montre des
  // lignes qui n'existent pas encore en base, et exiger un identifiant
  // obligerait à créer vingt lignes vides d'avance.
  const [noms, setNoms] = useState<Record<number, string>>(() =>
    Object.fromEntries(initialNoms.map((e) => [e.rang, e.nom ?? ""]))
  );
  const [photos, setPhotos] = useState<Record<number, string | null>>(() =>
    Object.fromEntries(initialNoms.map((e) => [e.rang, e.photo]))
  );
  // Le rang dont la fiche est ouverte : une seule à la fois.
  const [fiche, setFiche] = useState<number | null>(null);
  const [apprentis, setApprentis] = useState<Record<number, Apprentissage>>(() =>
    Object.fromEntries(initialApprentis.map((a) => [a.rang, { oui: a.oui, periodes: a.periodes }]))
  );
  const [basculeEnCours, setBasculeEnCours] = useState<number | null>(null);
  /** Les chantiers d'où ses jours d'école viennent de le retirer : une nouvelle à dire. */
  const [liberes, setLiberes] = useState<{ id: string; nom: string }[]>([]);

  async function basculerApprenti(rang: number, oui: boolean) {
    setApprentis((cur) => ({ ...cur, [rang]: { oui, periodes: oui ? (cur[rang]?.periodes ?? []) : [] } }));
    setBasculeEnCours(rang);
    try {
      const r = await basculerApprentissageAction(rang, oui);
      if (r.ok) setApprentis((cur) => ({ ...cur, [rang]: { oui: r.enApprentissage, periodes: r.enApprentissage ? (cur[rang]?.periodes ?? []) : [] } }));
      else setApprentis((cur) => ({ ...cur, [rang]: { oui: !oui, periodes: cur[rang]?.periodes ?? [] } }));
    } finally {
      setBasculeEnCours(null);
    }
  }

  async function changerNombre(valeur: number) {
    // Borné ici comme au serveur. **Le plancher est zéro**, contrairement aux
    // équipes : un artisan seul n'a personne à cocher.
    const borne = Math.min(MAX_SALARIES, Math.max(0, valeur));
    if (borne === nombre) return;
    setNombre(borne);
    const numero = suiviDuNombre.depart();
    const r = await mettreAJourNombreSalariesAction(borne);
    const ecran = suiviDuNombre.reponse(numero, { ok: true, valeur: r.nombreSalaries });
    if (ecran) setNombre(ecran.montrer);
  }

  const lignes = salariesAffiches(
    Object.entries(noms).map(([rang, nom]) => ({ rang: Number(rang), nom })),
    nombre
  );
  const sansNom = lignes.filter((e) => !(noms[e.rang] ?? "").trim()).length;

  async function basculerPatron(oui: boolean) {
    setPatron(oui);
    setPatronEnCours(true);
    try {
      const r = await poserPatronSurLesChantiersAction(oui);
      setPatron(r.patronSurLesChantiers);
    } finally {
      setPatronEnCours(false);
    }
  }

  return (
    <section className="mx-[22px]" data-atlas="vos-salaries">
      {/* **LE TITRE POSE LA QUESTION — sa réponse A du 8 septembre 2026**
          (planche `appli/deux-compteurs-de-l-equipe.html`), et c'est le même
          geste que sur le compteur du dessus.

          **Ce qu'il répare :** les deux compteurs se suivaient, au dessin
          identique, avec le même chiffre — « 2 » et « 2 ». Deux étiquettes en
          capitales ne les distinguaient pas ; deux questions, si.

          **Les noms vivent dans la plage du compteur** (planche du 26 octobre
          2026) : ce sont ses gens, et la plage dit qu'ils vont ensemble. */}
      <h2
        className="mb-2.5 mt-8 text-[22px] leading-[1.25]"
        style={{ fontFamily: font.display, color: colors.ink, letterSpacing: "-0.005em" }}
      >
        Combien de salariés&nbsp;?
      </h2>

      <div className="rounded-[6px] px-[18px] pb-4 pt-5" style={{ backgroundColor: colors.card }}>
        <CompteurRond
          valeur={nombre}
          plancher={0}
          plafond={MAX_SALARIES}
          libelleMoins="Un salarié de moins"
          libellePlus="Un salarié de plus"
          onChanger={changerNombre}
        />

        <p className="mt-3.5 text-balance text-center text-[15px] leading-[1.5]" style={{ color: colors.inkSoft }}>
          {phraseDesSalaries(nombre)}
        </p>

        {/* **Le patron porte le n° 0** (sa planche du 9 octobre 2026), qu'il
            ait des salariés ou qu'il travaille seul : il est alors le seul
            intervenant de ses attestations. */}
        {/* **« Vous, sur les chantiers » — sa planche du 7 décembre 2026**
            (`appli/soignee/case-patron.html`). Son collègue, qui part
            lui-même sur ses chantiers, n'avait aucune case pour se cocher.
            **En tête des noms, et seulement s'il y a des salariés** : seul, il
            n'y a rien à cocher, et la ligne part avec eux. **Elle est la
            ligne « Vous, n° 0 » d'une entreprise déclarée** : une seule ligne
            pour lui, jamais deux. */}
        {nombre > 0 ? (
          <div
            className="relative mt-3 flex min-h-[64px] items-center gap-3.5 py-3"
            data-atlas="patron-sur-les-chantiers"
          >
            {/* **« Vous » se renomme, comme un salarié** (sa demande du
                7 décembre 2026 : *« si l'utilisateur a envie de mettre son
                prénom plutôt que vous, c'est possible ? Il faut que ça le
                soit »*). Le champ prend la place du mot, et « Vous » reste
                écrit en gris tant qu'il n'a rien tapé : c'est ce que le
                planning écrira. Le rond s'entoure d'or pendant la saisie,
                comme sur les lignes du dessous. */}
            <span
              className="flex-none rounded-full"
              style={{ boxShadow: patronALaMain ? `0 0 0 2px ${colors.or}` : "none", transition: "box-shadow .26s" }}
            >
              <TeteRonde repli={initialeDuPatron} photo={null} taille={44} />
            </span>
            <span className="min-w-0 flex-1">
              <input
                type="text"
                value={nomDuPatron}
                placeholder="Vous"
                aria-label="Votre nom sur le planning"
                data-atlas="nom-du-patron"
                autoComplete="off"
                spellCheck={false}
                enterKeyHint="next"
                onChange={(e) => setNomDuPatron(e.target.value)}
                onFocus={() => setPatronALaMain(true)}
                onBlur={(e) => {
                  setPatronALaMain(false);
                  void nommerLePatronAction(e.target.value);
                }}
                className="block w-full border-0 bg-transparent p-0 outline-none"
                style={{ fontFamily: font.display, fontSize: 18, lineHeight: 1.25, color: colors.ink }}
              />
              <span className="mt-0.5 block text-[14px] leading-[1.4]" style={{ color: colors.inkSoft }}>
                Sur les chantiers
              </span>
            </span>
            {numeros ? <NumeroIntervenant numero={NUMERO_DU_PATRON} /> : null}
            <Interrupteur
              actif={patron}
              libelle="Vous allez sur les chantiers"
              repere="patron-sur-les-chantiers"
              enCours={patronEnCours}
              onChange={(oui) => void basculerPatron(oui)}
            />
          </div>
        ) : numeros ? (
          <div className="mt-3 flex min-h-[56px] items-center gap-3.5" data-atlas="intervenant-patron">
            <span className="min-w-0 flex-1 text-[18px] leading-[1.3]" style={{ fontFamily: font.display, color: colors.ink }}>
              Vous
            </span>
            <NumeroIntervenant numero={NUMERO_DU_PATRON} />
          </div>
        ) : null}

        {nombre > 0 ? (
          <div>
            {lignes.map((e) => (
              <LigneNom
                key={e.rang}
                rang={e.rang}
                apprenti={
                  apprentissageOuvert
                    ? {
                        oui: apprentis[e.rang]?.oui ?? false,
                        phrase: phraseDesJoursDEcole(apprentis[e.rang]?.periodes ?? [], aujourdHui),
                        enCours: basculeEnCours === e.rang,
                        onBasculer: (oui) => void basculerApprenti(e.rang, oui),
                      }
                    : null
                }
                numero={numeros?.[e.rang] ?? null}
                valeur={noms[e.rang] ?? ""}
                photo={photos[e.rang] ?? null}
                onOuvrirFiche={() => setFiche(e.rang)}
                onEcrire={(v) => setNoms((cur) => ({ ...cur, [e.rang]: v }))}
                onPoser={(v) => nommerEquipeAction(e.rang, v)}
              />
            ))}
          </div>
        ) : null}
      </div>

      {/* **L'écart est écrit, et seulement quand il existe.** C'est ce que la
          planche 97 lui a fait toucher du doigt : un compteur qui annonce plus
          de gens qu'il n'y a de noms. Une phrase permanente sous la liste
          serait du bruit ; celle-ci ne parle que lorsqu'il y a quelque chose à
          dire (`CLAUDE.md` §4 ter). */}
      {nombre > 0 && sansNom > 0 ? (
        <p className="mx-0.5 mt-3 text-[14.5px] leading-[1.5]" style={{ color: colors.inkSoft }}>
          {sansNom === 1 ? (
            <>
              Un salarié n&apos;a pas de nom :{" "}
              <span className="font-semibold" style={{ color: colors.ink }}>le chantier le montrera sous son numéro</span>.
            </>
          ) : (
            <>
              {sansNom} salariés n&apos;ont pas de nom :{" "}
              <span className="font-semibold" style={{ color: colors.ink }}>le chantier les montrera sous leur numéro</span>.
            </>
          )}
        </p>
      ) : null}

      {liberes.length > 0 && (
        <div role="status" className="mt-3">
          <PlageTon ton="or" dataAtlas="chantiers-liberes-par-l-ecole">
            Retiré de {liberes.map((c) => c.nom).join(", ")}.
          </PlageTon>
        </div>
      )}

      {fiche !== null && apprentissageOuvert && apprentis[fiche]?.oui ? (
        <FicheApprenti
          rang={fiche}
          nom={noms[fiche] ?? ""}
          photo={photos[fiche] ?? null}
          initialPeriodes={apprentis[fiche]?.periodes ?? []}
          aujourdHui={aujourdHui}
          alsaceMoselle={alsaceMoselle}
          envoyer={(fichier) => {
            const fd = new FormData();
            fd.set("rang", String(fiche));
            fd.set("fichier", fichier);
            return poserPhotoSalarieAction(fd);
          }}
          retirer={() => retirerPhotoSalarieAction(fiche)}
          onPhoto={(cle) => setPhotos((cur) => ({ ...cur, [fiche]: cle }))}
          onValide={(r) => {
            setNoms((cur) => ({ ...cur, [fiche]: r.nom ?? "" }));
            setApprentis((cur) => ({ ...cur, [fiche]: { oui: true, periodes: r.periodes } }));
            setLiberes(r.chantiersLiberes);
            setFiche(null);
          }}
          onFermer={() => setFiche(null)}
        />
      ) : fiche !== null ? (
        <FichePhoto
          repli={fiche}
          nom={(noms[fiche] ?? "").trim() || `Salarié ${fiche}`}
          photo={photos[fiche] ?? null}
          envoyer={(fichier) => {
            const fd = new FormData();
            fd.set("rang", String(fiche));
            fd.set("fichier", fichier);
            return poserPhotoSalarieAction(fd);
          }}
          retirer={() => retirerPhotoSalarieAction(fiche)}
          onPhoto={(cle) => setPhotos((cur) => ({ ...cur, [fiche]: cle }))}
          onFermer={() => setFiche(null)}
        />
      ) : null}
    </section>
  );
}

/**
 * Une ligne : le rond du rang (ou sa photo), puis le champ qui occupe tout le
 * reste.
 *
 * **Le champ fait 18 px, jamais moins de 16.** En dessous de 16, Safari zoome à la
 * mise au point et l'écran saute sous le doigt — le patron le vit à chaque
 * saisie sur son téléphone.
 *
 * Le placeholder EST le repli : ce qui sera écrit à sa place est sous les yeux
 * avant d'être subi.
 */
function LigneNom({
  rang,
  apprenti,
  numero,
  valeur,
  photo,
  onOuvrirFiche,
  onEcrire,
  onPoser,
}: {
  rang: number;
  /**
   * « En apprentissage » (sa planche du 9 décembre 2026) : son interrupteur
   * au bout de la ligne, et, allumé, ses jours d'école dessous. `null` : la
   * ligne d'avant, sans interrupteur.
   */
  apprenti: {
    oui: boolean;
    phrase: string | null;
    enCours: boolean;
    onBasculer: (oui: boolean) => void;
  } | null;
  /** Son numéro d'intervenant, ou `null` : pas déclarée, ou pas encore tiré. */
  numero: number | null;
  valeur: string;
  photo: string | null;
  onOuvrirFiche: () => void;
  onEcrire: (v: string) => void;
  onPoser: (v: string) => Promise<unknown>;
}) {
  const [aLaMain, setALaMain] = useState(false);
  // **Allumée, TOUTE la ligne ouvre la fiche** (sa demande du 9 décembre
  // 2026 : *« une fois qu'on l'allume, il faut qu'on puisse cliquer pas que
  // sur le rond, sur toute la ligne »*). Son nom ne se tape plus ici : il se
  // change dans la fiche, sous le rond.
  const ouverte = apprenti?.oui ?? false;
  // Un `div`, plus un `label` : le rond est devenu un bouton, et un `label`
  // qui contient deux commandes envoie l'appui à la PREMIÈRE, donc toucher le
  // nom aurait ouvert la fiche au lieu du champ.
  return (
    <div
      className={apprenti ? "relative py-3" : "relative"}
      onClick={ouverte ? onOuvrirFiche : undefined}
      style={ouverte ? { cursor: "pointer" } : undefined}
      data-atlas={apprenti ? `ligne-salarie-${rang}` : undefined}
    >
      {/* Le filet part du nom, pas du rond (planche du 26 octobre 2026) : les
          ronds se lisent comme une colonne de numéros. **Chaque ligne a le
          sien** depuis que « Vous » les précède toujours (migration 0216). */}
      <span aria-hidden className="absolute left-[58px] right-0 top-0 h-px" style={{ backgroundColor: colors.line }} />
      <div className={apprenti ? "flex min-h-[44px] items-center gap-3.5" : "flex min-h-[64px] items-center gap-3.5"}>
        {/* **Le rond du rang ouvre la fiche** (sa réponse B du 27 septembre
            2026). Il reste à la place du numéro : sans photo, il montre le même
            chiffre en or qu'avant. 44 px, la taille d'un doigt. **Le champ en
            main l'entoure d'or** : on voit quelle ligne on écrit. */}
        <button
          type="button"
          data-atlas="ouvrir-fiche-salarie"
          aria-label={`Photo du salarié ${rang}`}
          onClick={(e) => {
            // La ligne allumée l'ouvrirait une seconde fois.
            e.stopPropagation();
            onOuvrirFiche();
          }}
          className="flex-none rounded-full"
          style={{ boxShadow: aLaMain ? `0 0 0 2px ${colors.or}` : "none", transition: "box-shadow .26s" }}
        >
          <TeteRonde repli={rang} photo={photo} taille={44} />
        </button>
        <span className="min-w-0 flex-1">
          <input
            type="text"
            value={valeur}
            placeholder={`Salarié ${rang}`}
            aria-label={`Nom du salarié ${rang}`}
            autoComplete="off"
            spellCheck={false}
            readOnly={ouverte}
            enterKeyHint={rang >= MAX_SALARIES ? "done" : "next"}
            onChange={(e) => onEcrire(e.target.value)}
            onFocus={() => setALaMain(true)}
            onBlur={(e) => {
              setALaMain(false);
              if (!ouverte) void onPoser(e.target.value);
            }}
            className="block w-full border-0 bg-transparent p-0 outline-none"
            style={{
              fontFamily: font.display,
              fontSize: 18,
              lineHeight: 1.3,
              color: colors.ink,
              pointerEvents: ouverte ? "none" : undefined,
            }}
          />
          {apprenti ? (
            <span className="mt-0.5 block text-[14px] leading-[1.4]" style={{ color: colors.inkSoft }}>
              En apprentissage
            </span>
          ) : null}
        </span>
        {numero !== null && <NumeroIntervenant numero={numero} />}
        {apprenti ? (
          <span onClick={(e) => e.stopPropagation()} className="flex-none">
            <Interrupteur
              actif={apprenti.oui}
              libelle={`Salarié ${rang} en apprentissage`}
              repere={`apprenti-${rang}`}
              enCours={apprenti.enCours}
              onChange={apprenti.onBasculer}
            />
          </span>
        ) : null}
      </div>
      {/* Sous l'interrupteur, pas à côté : « À l'école du 14 au 18 décembre »
          se coupait en deux sur un téléphone (la planche). */}
      {ouverte ? (
        <span
          className="mt-0.5 flex items-center gap-[7px] pl-[58px] text-[14px] leading-[1.4]"
          data-atlas={`ecole-de-${rang}`}
          style={apprenti?.phrase ? { color: colors.inkSoft } : { color: colors.or, fontWeight: 600 }}
        >
          {apprenti?.phrase ? (
            <i
              aria-hidden
              className="block flex-shrink-0"
              style={{ width: 10, height: 10, borderRadius: 3, background: `var(${variableEcole(rang)})` }}
            />
          ) : null}
          {apprenti?.phrase ?? "Ajouter ses jours d’école"}
        </span>
      ) : null}
    </div>
  );
}

/**
 * « n° 3 », au bout de la ligne : le numéro d'intervenant de l'attestation
 * fiscale. **Jamais le rang** (il se renumérote quand on retire un salarié),
 * jamais le numéro de sécurité sociale (migration 0178).
 */
function NumeroIntervenant({ numero }: { numero: number }) {
  return (
    <span
      className="flex-none text-[14px]"
      data-atlas="numero-intervenant"
      style={{ color: colors.inkSoft, fontVariantNumeric: "tabular-nums lining-nums" }}
    >
      {libelleNumeroIntervenant(numero)}
    </span>
  );
}
