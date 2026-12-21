"use client";

import { useEffect, useState, useTransition } from "react";
import Image from "next/image";
import { colors, ecranVerrouille, font, voile } from "@/lib/design-tokens";
import {
  etatDuTelephone,
  ligneDuTelephone,
  messageDeLaCarte,
  type HeuresDesRappels,
  type TypeTelephone,
} from "@/lib/notifications-telephone";
import { versCarte } from "@/lib/cartes-de-l-accueil";
import { suiviDesEcritures } from "@/lib/file-d-ecritures";
import Paquet from "@/components/atlas/reglages/Paquet";
import PastilleIcone from "@/components/atlas/reglages/PastilleIcone";
import Trace from "@/components/atlas/reglages/Trace";
import {
  abonnerCeTelephoneAction,
  desabonnerCeTelephoneAction,
  ecrireChoixTelephoneAction,
  ecrireHeuresDesRappelsAction,
  envoyerUnEssaiAction,
} from "./actions";

/**
 * LES NOTIFICATIONS SUR LE TÉLÉPHONE, à l'écran (sa planche du 8 décembre 2026,
 * `appli/soignee/notifications-telephone.html`, codée le 9).
 *
 * **Aucun SMS** : un seul interrupteur, « Notification », sous chaque type. Sa
 * décision du 9 décembre 2026, *« je veux pas qu'ils reçoivent des SMS »*.
 *
 * Deux réglages qui ne vivent pas au même endroit, et c'est voulu :
 *   · « Sur ce téléphone » se règle PAR APPAREIL : c'est le téléphone qui dit
 *     oui à Apple ou à Google, et un patron qui l'autorise sur son téléphone
 *     ne l'autorise pas sur l'ordinateur du bureau ;
 *   · ce qui sonne se règle PAR ENTREPRISE (`entreprises.notifications_telephone`),
 *     comme les rappels : il le choisit une fois. Les heures où la tournée
 *     sonne aussi (`entreprises.rappels_heure_debut` et `_fin`).
 */

/** Ce que le téléphone permet, lu une fois en arrivant sur l'écran. */
type Faits = {
  ios: boolean;
  ecranAccueil: boolean;
  pushPossible: boolean;
  permission: "default" | "granted" | "denied";
  endpoint: string | null;
};

export function useCeTelephone(clePublique: string | null, choixInitial: TypeTelephone[], heuresInitiales: HeuresDesRappels) {
  const [faits, setFaits] = useState<Faits | null>(null);
  const [choix, setChoix] = useState<TypeTelephone[]>(choixInitial);
  const [heures, setHeures] = useState<HeuresDesRappels>(heuresInitiales);
  // Seule la réponse du dernier geste touche l'écran (`suiviDesEcritures`) :
  // des touches rapides sur les heures ne perdent aucun pas. Le choix de ce
  // qui sonne n'en a pas besoin : son interrupteur reste grisé tant que son
  // écriture est en route.
  const [suiviDesHeures] = useState(() => suiviDesEcritures(heuresInitiales));
  const [refus, setRefus] = useState<string | null>(null);
  const [essai, setEssai] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();

  useEffect(() => {
    let vivant = true;
    void lireLeTelephone(clePublique).then((lus) => {
      if (vivant) setFaits(lus);
    });
    return () => {
      vivant = false;
    };
  }, [clePublique]);

  const etat = faits
    ? etatDuTelephone({ cleServeur: clePublique !== null, ...faits, abonne: faits.endpoint !== null })
    : null;

  function allumer() {
    if (!clePublique || !faits) return;
    demarrer(async () => {
      setEssai(null);
      try {
        // **La demande d'abord, et rien avant elle** : l'iPhone ne l'accepte
        // que dans le geste du doigt, et une attente glissée devant la ferait
        // refuser sans un mot.
        const permission = await Notification.requestPermission();
        if (permission !== "granted") {
          setFaits({ ...faits, permission });
          return;
        }
        const enregistrement = await navigator.serviceWorker.register("/sw.js");
        await navigator.serviceWorker.ready;
        const abonnement = await abonnementAvecLaCle(enregistrement, clePublique);
        const r = await abonnerCeTelephoneAction(abonnement.toJSON());
        if (!r.ok) {
          await abonnement.unsubscribe();
          setRefus(r.raison);
          return;
        }
        setRefus(null);
        setFaits({ ...faits, permission, endpoint: abonnement.endpoint });
      } catch (erreur) {
        console.error("[notifications] abonnement impossible", erreur);
        setRefus("Ce téléphone n'a pas pu s'abonner. Réessayez.");
      }
    });
  }

  function couper() {
    if (!faits) return;
    demarrer(async () => {
      setEssai(null);
      try {
        const enregistrement = await navigator.serviceWorker.getRegistration("/");
        const abonnement = await enregistrement?.pushManager.getSubscription();
        const endpoint = abonnement?.endpoint ?? faits.endpoint;
        await abonnement?.unsubscribe();
        const r = endpoint ? await desabonnerCeTelephoneAction(endpoint) : { ok: true as const };
        if (!r.ok) {
          setRefus(r.raison);
          return;
        }
        setRefus(null);
        setFaits({ ...faits, endpoint: null });
      } catch (erreur) {
        console.error("[notifications] désabonnement impossible", erreur);
        setRefus("Impossible de couper pour l'instant. Réessayez.");
      }
    });
  }

  function envoyerUnEssai() {
    const endpoint = faits?.endpoint;
    if (!endpoint) return;
    demarrer(async () => {
      const r = await envoyerUnEssaiAction(endpoint);
      setEssai(r.ok ? "Envoyé." : r.raison);
    });
  }

  function choisir(type: TypeTelephone, allume: boolean) {
    const avant = choix;
    const vise = allume ? [...choix, type] : choix.filter((t) => t !== type);
    setChoix(vise);
    demarrer(async () => {
      const r = await ecrireChoixTelephoneAction(vise);
      if (r.ok) {
        setRefus(null);
        setChoix(r.choix);
      } else {
        setRefus(r.raison);
        setChoix(avant);
      }
    });
  }

  function reglerLesHeures(vise: HeuresDesRappels) {
    setHeures(vise);
    const numero = suiviDesHeures.depart();
    demarrer(async () => {
      const r = await ecrireHeuresDesRappelsAction(vise);
      const ecran = suiviDesHeures.reponse(numero, r.ok ? { ok: true, valeur: r.heures } : { ok: false });
      if (!ecran) return;
      setHeures(ecran.montrer);
      setRefus(r.ok ? null : r.raison);
    });
  }

  return { faits, etat, choix, heures, refus, essai, enCours, allumer, couper, envoyerUnEssai, choisir, reglerLesHeures };
}

export type CeTelephone = ReturnType<typeof useCeTelephone>;

/**
 * Ce que le navigateur dit de lui-même. Rien n'est demandé ici : ouvrir l'écran
 * ne fait apparaître aucune question de l'iPhone, seul l'interrupteur le fait.
 *
 * Un téléphone déjà abonné est redit au serveur à chaque ouverture : un
 * abonnement oublié par le serveur (un appareil retiré, une base restaurée)
 * se rétablit ainsi sans qu'il ait à couper et rallumer.
 */
async function lireLeTelephone(clePublique: string | null): Promise<Faits> {
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
  const ecranAccueil =
    window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const pushPossible = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  const permission = pushPossible ? Notification.permission : "default";
  let endpoint: string | null = null;
  if (pushPossible && permission === "granted" && clePublique) {
    const enregistrement = await navigator.serviceWorker.getRegistration("/");
    const abonnement = await enregistrement?.pushManager.getSubscription();
    if (abonnement && memeCle(abonnement, clePublique)) {
      const r = await abonnerCeTelephoneAction(abonnement.toJSON());
      if (r.ok) endpoint = abonnement.endpoint;
      else console.error("[notifications] abonnement non redit au serveur", r.raison);
    }
  }
  return { ios, ecranAccueil, pushPossible, permission, endpoint };
}

/**
 * L'abonnement de ce téléphone, pris avec la clé de CE serveur. Un abonnement
 * pris avec une autre clé (une installation dont la paire a changé) ne
 * recevrait plus rien : il se refait.
 */
async function abonnementAvecLaCle(enregistrement: ServiceWorkerRegistration, clePublique: string): Promise<PushSubscription> {
  const existant = await enregistrement.pushManager.getSubscription();
  if (existant && memeCle(existant, clePublique)) return existant;
  await existant?.unsubscribe();
  return enregistrement.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: octets(clePublique) });
}

function memeCle(abonnement: PushSubscription, clePublique: string): boolean {
  const cle = abonnement.options.applicationServerKey;
  if (!cle) return false;
  const a = new Uint8Array(cle);
  const b = octets(clePublique);
  return a.length === b.length && a.every((x, i) => x === b[i]);
}

function octets(base64url: string): Uint8Array<ArrayBuffer> {
  const b64 = base64url.replace(/-/g, "+").replace(/_/g, "/");
  const brut = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
  return Uint8Array.from(brut, (c) => c.charCodeAt(0));
}

/** « Sur ce téléphone », en tête de l'écran. */
export function SectionTelephone({ telephone }: { telephone: CeTelephone }) {
  const { etat, faits, enCours, essai } = telephone;
  const allume = etat === "allume";
  // Tant que le téléphone n'a pas été lu, l'écran dit la phrase ordinaire et
  // l'interrupteur attend : il ne promet rien qu'il ne sait pas tenir.
  const ligne = etat ? ligneDuTelephone(etat, faits?.ios ?? false) : ligneDuTelephone("eteint", false);
  const actionnable = !enCours && (etat === "eteint" || etat === "allume");
  return (
    <Paquet titre="Sur ce téléphone">
      <div className="relative pb-4 pt-3" data-atlas="sur-ce-telephone" data-atlas-etat={etat ?? "lecture"}>
        <span aria-hidden className="absolute inset-x-0 -top-px h-px" style={{ backgroundColor: colors.line }} />
        <div className="flex min-h-[48px] items-center gap-3.5">
          {allume ? (
            <PastilleIcone ton="vert">{TRACE_CLOCHE}</PastilleIcone>
          ) : (
            <span
              aria-hidden
              className="grid h-10 w-10 flex-none place-items-center rounded-[12px]"
              style={{ backgroundColor: voile(colors.ink, 0.06), color: colors.inkSoft }}
            >
              {TRACE_CLOCHE}
            </span>
          )}
          <span
            className="min-w-0 flex-1"
            style={{ fontFamily: font.display, fontSize: 18.5, lineHeight: 1.25, color: allume ? colors.ink : colors.inkSoft }}
          >
            Notifications
          </span>
          <Interrupteur
            allume={allume}
            libelle="Notifications sur ce téléphone"
            grise={etat !== null && !actionnable && !enCours}
            desactive={!actionnable}
            onBascule={() => (allume ? telephone.couper() : telephone.allumer())}
          />
        </div>
        <p data-atlas="ligne-telephone" className="mt-2 text-[15px] leading-[1.4]" style={{ color: colors.inkSoft }}>
          {ligne}
        </p>
        {allume && (
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
            <button
              type="button"
              onClick={telephone.envoyerUnEssai}
              disabled={enCours}
              className="h-11 rounded-full px-5 text-[15px] font-semibold disabled:opacity-60"
              style={{ color: colors.ink, boxShadow: `inset 0 0 0 1.5px ${colors.line}` }}
            >
              M&apos;envoyer un essai
            </button>
            {essai && (
              <span role="status" className="text-[14px]" style={{ color: colors.inkSoft }}>
                {essai}
              </span>
            )}
          </div>
        )}
        <p className="mb-1.5 mt-3 flex items-center gap-1.5 text-[13.5px] font-semibold" style={{ color: colors.inkSoft }}>
          <span className="flex" style={{ color: colors.or }}>
            <Trace taille={16} epaisseur={2}>
              {TRACE_CADENAS}
            </Trace>
          </span>
          Sur l&apos;écran verrouillé
        </p>
        <ApercuEcranVerrouille />
      </div>
    </Paquet>
  );
}

/**
 * Sous chaque type, sa notification : « Sur le téléphone », puis un seul
 * interrupteur. Grisé tant que ce téléphone n'a pas dit oui : le régler avant
 * ne ferait rien sonner, et il croirait l'avoir fait.
 */
export function NotificationDuType({
  telephone,
  type,
  nom,
  enLigne = false,
}: {
  telephone: CeTelephone;
  type: TypeTelephone;
  nom: string;
  /** Sous une alerte toujours signalée, la ligne passe sous le nom, sans marge. */
  enLigne?: boolean;
}) {
  const possible = telephone.etat === "allume";
  const allume = telephone.choix.includes(type);
  return (
    <div className={enLigne ? "basis-full" : undefined} data-atlas="notification-du-type" data-type={type}>
      <SurLeTelephone enLigne={enLigne} />
      <span className="flex items-center gap-2.5 text-[15px]" style={{ color: colors.inkSoft }}>
        Notification
        <Interrupteur
          allume={allume}
          libelle={`Notification, ${nom}`}
          grise={!possible}
          desactive={!possible || telephone.enCours}
          onBascule={() => telephone.choisir(type, !allume)}
        />
      </span>
    </div>
  );
}

/** Le petit titre doré de ce qui se règle pour le téléphone, sous une ligne. */
export function SurLeTelephone({ enLigne = false }: { enLigne?: boolean }) {
  return (
    <p
      className={`mb-1.5 ${enLigne ? "" : "mt-3 "}flex items-center gap-1.5 text-[13.5px] font-semibold`}
      style={{ color: colors.inkSoft }}
    >
      <span className="flex" style={{ color: colors.or }}>
        <Trace taille={16} epaisseur={2}>
          {TRACE_TELEPHONE}
        </Trace>
      </span>
      Sur le téléphone
    </p>
  );
}

/** Le même interrupteur que les rappels : 32 px de haut, 52 de large, sous le pouce. */
function Interrupteur({
  allume,
  libelle,
  grise,
  desactive,
  onBascule,
}: {
  allume: boolean;
  libelle: string;
  grise: boolean;
  desactive: boolean;
  onBascule: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={allume}
      aria-label={libelle}
      disabled={desactive}
      onClick={onBascule}
      className="relative h-8 w-[52px] flex-none rounded-full transition-colors"
      style={{ backgroundColor: allume ? colors.plein : voile(colors.ink, 0.18), opacity: grise ? 0.45 : 1 }}
    >
      <span
        aria-hidden="true"
        className="absolute top-[3px] h-[26px] w-[26px] rounded-full transition-all"
        style={{ backgroundColor: colors.card, left: allume ? 23 : 3 }}
      />
    </button>
  );
}

/**
 * Ce que l'écran verrouillé affichera : la notification d'une réponse de
 * client, mise en mots par la règle même qui l'enverra (`versCarte`, puis
 * `messageDeLaCarte`). Le chantier et le client, jamais ce que le client a
 * écrit. **Aucun nom inventé** : une carte d'exemple qui dirait « M. Faucher »
 * ferait chercher quel client porte ce nom, comme l'aperçu des rappels.
 */
const EXEMPLE = messageDeLaCarte(
  versCarte({
    envoiId: "apercu",
    chantierId: "apercu",
    chantierNom: "Le chantier",
    reponse: "correction",
    responduAt: null,
    dateRetenue: null,
    dateContreProposee: false,
    precisionClient: null,
    joursSouhaites: null,
    datePlanifiee: null,
  }),
  "le client"
);

function ApercuEcranVerrouille() {
  return (
    <div className="rounded-[14px] p-2.5" style={{ background: ecranVerrouille.fond }} data-atlas="apercu-ecran-verrouille">
      <div
        className="flex items-start gap-[9px] rounded-[16px] px-[11px] pb-2.5 pt-[9px]"
        style={{ backgroundColor: ecranVerrouille.bulle, color: ecranVerrouille.texte, fontFamily: ecranVerrouille.police }}
      >
        <Image src="/icones/icone-192.png" alt="" width={32} height={32} className="flex-none rounded-[8px]" />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-2">
            <strong className="min-w-0 flex-1 text-[13.5px] font-semibold leading-[1.3]">{EXEMPLE.titre}</strong>
            <span className="flex-none text-[12px]" style={{ color: ecranVerrouille.heure }}>
              maintenant
            </span>
          </span>
          <span className="block text-[13.5px] leading-[1.3]">{EXEMPLE.corps}</span>
        </span>
      </div>
    </div>
  );
}

// Les tracés de la planche (`appli/scripts/notifications-telephone/composer.mjs`),
// recopiés et non redessinés.
const TRACE_CLOCHE = (
  <Trace>
    <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z" />
    <path d="M10 20.5a2.2 2.2 0 0 0 4 0" />
  </Trace>
);
const TRACE_CADENAS = (
  <>
    <rect x="5" y="10.5" width="14" height="10" rx="2" />
    <path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3" />
  </>
);
const TRACE_TELEPHONE = (
  <>
    <rect x="7" y="3" width="10" height="18" rx="2.2" />
    <path d="M11 17.5h2" />
  </>
);
