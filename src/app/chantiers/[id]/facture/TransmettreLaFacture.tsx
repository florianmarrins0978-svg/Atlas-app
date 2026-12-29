"use client";

import type { CiviliteClient } from "@/lib/civilite";
import type { ObjetDeLAcompte } from "@/lib/facture-d-acompte";
import { useState } from "react";
import PrimaryButton from "@/components/atlas/PrimaryButton";
import { colors } from "@/lib/design-tokens";
import { composerMessageAvoir, composerMessageFacture, composerMessageFactureDAcompte, lienTransmission } from "@/lib/message-client";
import { CANAUX, coordonneeDuCanal, parTelephone, type CanalClient } from "@/lib/canal-client";
import { ouvrableParLeClient, phraseAdresseLocale } from "@/lib/adresse-du-client";
import { useAdressePourLeClient } from "@/lib/use-adresse-client";
import { marquerDepartMessagerie, useRetourDeMessagerie } from "@/lib/depart-messagerie";
import { enregistrerCoordonneeClientAction } from "../export/actions";
import { preparerLienAcquitteAction, preparerLienFactureAction, preparerLienFactureDAcompteAction } from "./actions";

// **« On ne propose que le SMS. »**
//
// Le patron, le 10 août 2026, capture à l'appui (`TODO.md` §8). L'écran de la
// facture prenait le canal de la fiche du client et n'en démordait plus : un
// client sans portable — donc un client sur deux — ne pouvait tout simplement
// pas être facturé. Le devis, lui, offrait le choix depuis le 4 août
// (`TransmettreAuClient.tsx`) ; c'est la même infirmité qui avait été corrigée
// là-bas, et elle est restée ici deux semaines de plus.
//
// **Ce qui est partagé, et pourquoi rien n'est recopié.** Le message part de
// `composerMessageFacture`, l'adresse de `lienTransmission`, la coordonnée
// s'enregistre par `enregistrerCoordonneeClientAction` — la même que l'écran du
// devis. Deux implémentations d'un même geste finissent toujours par diverger,
// et c'est le client qui lit la mauvaise (`CLAUDE.md` §3).
//
// **Le bouton est la capsule, et c'est son choix du 12 août 2026** — « code
// la A », parmi les cinq gestes de
// `docs/maquettes/39-le-bouton-de-la-facture-a-lessai.html` (`TODO.md` §8,
// point 2). Il était le dernier de cet écran dessiné sur place, ce qui l'avait
// fait manquer la décision du 11 août. **Ne pas le repeindre ici** : une action
// principale dessinée à la main échappe à toute décision d'ensemble, et c'est
// par là que le défaut reviendrait.

const LIBELLE: Record<
  CanalClient,
  { bouton: string; bascule: string; lui: string; court: string; champ: string; exemple: string; manque: string; invite: string }
> = {
  sms: {
    // **Sa demande du 24 août 2026 :** *« corrige en envoyer par SMS, retire la
    // flèche »*. « Ouvrir le SMS tout prêt » décrivait le mécanisme — ce qui
    // s'ouvre — au lieu du geste. Et la flèche promettait un écran de plus.
    bouton: "Envoyer par SMS",
    bascule: "Envoyer par SMS",
    // **Les mots de l'avoir** (planche de la facture, 2 novembre 2026) : le
    // plein dit à qui il part, « Lui envoyer par SMS », et l'autre voie se
    // réduit à « Par e-mail » juste dessous. La facture garde les siens.
    lui: "Lui envoyer par SMS",
    court: "Par SMS",
    champ: "Numéro de téléphone",
    exemple: "06 12 34 56 78",
    manque: "n'a pas de numéro enregistré",
    invite: "saisissez-le ci-dessous.",
  },
  email: {
    bouton: "Envoyer par e-mail",
    bascule: "Envoyer par e-mail",
    lui: "Lui envoyer par e-mail",
    court: "Par e-mail",
    champ: "Adresse e-mail",
    exemple: "client@exemple.fr",
    manque: "n'a pas d'adresse e-mail enregistrée",
    invite: "saisissez-la ci-dessous.",
  },
  // WhatsApp écrit au numéro, comme le SMS (sa demande du 15 décembre 2026).
  whatsapp: {
    bouton: "Envoyer par WhatsApp",
    bascule: "Envoyer par WhatsApp",
    lui: "Lui envoyer par WhatsApp",
    court: "Par WhatsApp",
    champ: "Numéro de téléphone",
    exemple: "06 12 34 56 78",
    manque: "n'a pas de numéro enregistré",
    invite: "saisissez-le ci-dessous.",
  },
};

export default function TransmettreLaFacture({
  factureId,
  clientId,
  clientNom,
  clientCivilite,
  entrepriseNom,
  modeleMessage,
  numeroFacture,
  echeanceLisible,
  canal,
  jetonInitial = null,
  telephone,
  email,
  origine,
  avoir = null,
  factureDAcompte = null,
  acquittee = false,
  jetonAcquitteInitial = null,
  secondaire = false,
  partieEnPdf = false,
}: {
  factureId: string;
  clientId: string | null;
  clientNom: string;
  clientCivilite: CiviliteClient | null;
  entrepriseNom: string;
  /**
   * Son gabarit de message, écrit dans « Devis & factures ». `null` : Atlas.
   *
   * **`modeleMessage`, jamais `messageClient`** : ce nom est pris ailleurs dans
   * l'application, où il désigne le mot laissé par le CLIENT — l'inverse.
   */
  modeleMessage: string | null;
  numeroFacture: string;
  echeanceLisible: string | null;
  /** Le canal convenu sur la fiche du client — un défaut, jamais une contrainte. */
  canal: CanalClient;
  /** Le lien déjà préparé par l'envoi, s'il existe : évite un second appui. */
  jetonInitial?: string | null;
  /**
   * Partie par « Envoyer en PDF » (sa planche du 15 décembre 2026) : son
   * client l'a, sans qu'aucun lien n'ait été préparé. « Votre client ne l'a
   * pas encore reçue » serait faux ; le bouton, lui, reste : c'est le renvoi.
   */
  partieEnPdf?: boolean;
  telephone: string;
  email: string;
  /** Adresse complète du site, bâtie côté serveur : un chemin seul ne s'ouvre nulle part. */
  origine: string;
  /**
   * **L'avoir à transmettre, quand c'est lui qui part** (24 septembre 2026).
   * Même geste, même lien — celui de la facture, où le client le trouve sous
   * elle. Seuls le message et les mots changent : un second composant d'envoi
   * finirait par diverger de celui-ci (`CLAUDE.md` §3).
   */
  avoir?: { numero: string } | null;
  /**
   * **La facture d'acompte à transmettre** (migration 0256, sa décision du
   * 22 décembre 2026 : « par le même chemin qu'une facture normale »).
   * `factureId` est alors le sien, et son lien est à elle
   * (`/factures/acompte/<jeton>`) : elle naît avant la facture des travaux.
   */
  factureDAcompte?: ObjetDeLAcompte | null;
  /**
   * **La facture est entièrement réglée : c'est l'exemplaire acquitté qui
   * part** (sa demande du 23 octobre 2026, `appli/facture-acquittee.html`).
   * Même numéro, même papier, le tampon en plus, sur un lien à lui : le lien
   * d'origine continue de servir la facture telle que le client l'a reçue.
   */
  acquittee?: boolean;
  /** Le lien d'exemplaire acquitté qui vaut encore (`jetonAcquitteVivant`). */
  jetonAcquitteInitial?: string | null;
  /**
   * **Les capsules cèdent le plein** — sa planche de la facture du 2 novembre
   * 2026 : une facture envoyée et encore due a « Il m'a payé » pour bouton
   * plein, et le renvoi passe dessous. Un écran n'a qu'un seul plein ; c'est la
   * même capsule, creuse (`PrimaryButton`, `secondaire`). L'écran de l'avoir,
   * lui, garde son plein : l'envoi y est le geste.
   */
  secondaire?: boolean;
}) {
  // **Qui marque le départ monte le retour.** Il vivait seulement dans
  // `FactureClient` : l'écran « C'est fait » de l'avoir, qui porte ce composant
  // sans lui, marquait le départ et laissait le patron revenir sur un écran
  // identique. Sa demande du 25 septembre 2026 : *« une fois envoyé il faut
  // revenir sur la page d'accueil »*. Sur la facture, les deux écoutes
  // coexistent sans se gêner : la première efface la marque, la seconde ne
  // trouve plus rien.
  useRetourDeMessagerie("/");
  const [canalChoisi, setCanalChoisi] = useState<CanalClient>(canal);
  // Le numéro sert au SMS ET à WhatsApp : saisi pour l'un, il vaut pour l'autre.
  const [coordonnees, setCoordonnees] = useState({ telephone, email });
  const [saisie, setSaisie] = useState("");
  // **Jamais `useState(jetonInitial)` — le piège coûte un appui.**
  //
  // L'envoi arrête la facture, ce qui MONTE ce composant (avec `jetonInitial`
  // encore nul), puis rafraîchit l'écran. Un état initialisé une fois ignore la
  // valeur qui arrive ensuite : l'écran redemandait donc de préparer un lien
  // déjà prêt. On dérive, pour que la prop rafraîchie soit lue.
  const [jetonLocal, setJeton] = useState<string | null>(null);
  const [jetonAcquitteLocal, setJetonAcquitte] = useState<string | null>(null);
  const jeton = acquittee ? (jetonAcquitteLocal ?? jetonAcquitteInitial) : (jetonLocal ?? jetonInitial);
  // Un seul geste pour les deux liens : seule la porte change.
  const preparer = factureDAcompte ? preparerLienFactureDAcompteAction : acquittee ? preparerLienAcquitteAction : preparerLienFactureAction;
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  const autres = CANAUX.filter((c) => c !== canalChoisi);
  const destinataire = coordonneeDuCanal(canalChoisi, coordonnees);
  // L'adresse du navigateur dès qu'il a la main (`use-adresse-client.ts`).
  const adresseSite = useAdressePourLeClient(origine);

  /** L'adresse que le client ouvre : celle de la facture, ou celle de sa facture d'acompte. */
  const lienDe = (j: string) => `${adresseSite}/factures/${factureDAcompte ? "acompte/" : ""}${j}`;
  const lienFacture = jeton ? lienDe(jeton) : null;
  const quoi = avoir ? "avoir" : factureDAcompte ? "facture-d-acompte" : "facture";
  /** Les mots courts de l'avoir valent aussi pour la facture d'acompte : son écran n'a qu'elle à envoyer. */
  const motsCourts = avoir !== null || factureDAcompte !== null;

  /** Le message, pour la facture ou pour l'avoir : écrit une fois, lu aux deux départs. */
  function message(lien: string) {
    if (factureDAcompte) {
      return composerMessageFactureDAcompte({ clientCivilite, clientNom, entrepriseNom, numero: numeroFacture, paie: factureDAcompte, lien });
    }
    return avoir
      ? composerMessageAvoir({ clientCivilite, clientNom, entrepriseNom, numeroAvoir: avoir.numero, numeroFacture, lien })
      : composerMessageFacture({ clientCivilite, clientNom, entrepriseNom, modele: modeleMessage, numeroFacture, echeanceLisible, lien, acquittee });
  }

  /**
   * L'adresse `sms:` ou `mailto:`, destinataire compris.
   *
   * Portée par un vrai lien plutôt que par `window.location.href` : elle devient
   * alors lisible dans la page, donc vérifiable. Un message qui s'ouvre sans
   * destinataire ne se voit sinon que dans la messagerie du patron — trop tard.
   */
  function adresse(cible: string, canalCible: CanalClient = canalChoisi): string {
    if (!lienFacture) return "";
    return lienTransmission({
      canal: canalCible,
      destinataire: cible,
      message: message(lienFacture),
    });
  }

  /** Prépare le lien, ou retrouve celui qui existe déjà. Rend le jeton, ou rien. */
  async function preparerLien(canalVoulu: CanalClient): Promise<string | null> {
    const r = await preparer(factureId, canalVoulu);
    if (!r.succes) {
      setErreur(r.erreur);
      return null;
    }
    if (acquittee) setJetonAcquitte(r.jeton);
    else setJeton(r.jeton);
    return r.jeton;
  }

  async function envoyer() {
    setEnCours(true);
    setErreur(null);
    try {
      const pret = await preparerLien(canalChoisi);
      // **L'exemplaire acquitté part dans le même appui** : sa planche n'a
      // qu'un bouton, « Envoyer la facture acquittée ». Préparer puis
      // redemander d'appuyer serait un geste de trop pour un seul envoi.
      if (pret && acquittee && destinataire) {
        marquerDepartMessagerie(quoi, clientNom);
        window.location.assign(
          lienTransmission({ canal: canalChoisi, destinataire, message: message(lienDe(pret)) })
        );
      }
    } catch {
      setErreur("Le lien de la facture n'a pas pu être préparé.");
    } finally {
      setEnCours(false);
    }
  }

  async function basculer(autre: CanalClient) {
    setCanalChoisi(autre);
    setSaisie("");
    setErreur(null);
    // Le lien ne change pas de jeton — c'est le registre qui doit dire par où
    // la facture part réellement. Sans cela, une facture envoyée par courriel
    // resterait inscrite « SMS » pour toujours.
    if (jeton) {
      try {
        await preparer(factureId, autre);
      } catch {
        // Le patron n'a rien à faire de cet échec : son message part quand même,
        // et le canal enregistré n'est qu'une trace. Le taire vaut mieux que
        // l'alarmer sur ce qui ne l'empêche de rien.
      }
    }
  }

  async function enregistrerEtOuvrir() {
    const valeur = saisie.trim();
    if (!valeur) return;
    setEnCours(true);
    setErreur(null);
    try {
      // Conservée sur la fiche du client, pas seulement pour cet envoi : la
      // ressaisir au chantier suivant serait le même geste perdu deux fois.
      // Et il n'existe aucun autre écran pour la renseigner — renvoyer le
      // patron « sur la fiche du client » l'enverrait vers une porte fermée.
      if (clientId) await enregistrerCoordonneeClientAction(clientId, canalChoisi, valeur);
      setCoordonnees((c) => (parTelephone(canalChoisi) ? { ...c, telephone: valeur } : { ...c, email: valeur }));
      setSaisie("");
      const jetonPret = jeton ?? (await preparerLien(canalChoisi));
      if (!jetonPret) return;
      // La coordonnée vient d'être saisie : aucun lien de la page ne la portait
      // encore. On en fabrique un et on le déclenche — `location.assign` plutôt
      // qu'une écriture sur `location.href`, que le lint interdit à raison.
      marquerDepartMessagerie(quoi, clientNom);
      window.location.assign(
        lienTransmission({
          canal: canalChoisi,
          destinataire: valeur,
          message: message(lienDe(jetonPret)),
        })
      );
    } catch {
      setErreur("La coordonnée n'a pas pu être enregistrée. Réessayez.");
    } finally {
      setEnCours(false);
    }
  }

  // **Le même refus que sur le devis et la fiche** (`ARCHITECTURE.md` §169).
  // Sur l'origine plutôt que sur le lien : celui-ci se prépare à l'appui, et
  // laisser composer d'abord pour refuser ensuite arrêterait une facture pour
  // rien. Ici la facture est déjà émise — c'est le message qu'on barre.
  if (!ouvrableParLeClient(adresseSite)) {
    return (
      <p className="text-center text-[13px] leading-[1.6]" style={{ color: colors.rust }} data-refus>
        {phraseAdresseLocale(avoir ? "votre avoir" : factureDAcompte ? "votre facture d’acompte" : "votre facture")}
      </p>
    );
  }

  return (
    <>
      {lienFacture && destinataire ? (
        <>
          {/* Même geste que pour le devis : on retient le départ vers la
              messagerie, et le retour ramène à l'accueil avec un mot
              (`src/lib/annonce-transmission.ts`). La phrase diffère — une
              facture n'attend pas de réponse.

              **La capsule, choisie par le patron le 12 août 2026** parmi les
              cinq gestes de `docs/maquettes/39-le-bouton-de-la-facture-a-lessai.html`.
              Ce bouton était le dernier de l'écran à être dessiné SUR PLACE —
              un aplat à 4 px de rayon — et c'est pour cela qu'il avait manqué
              la décision du 11 août (« la capsule, partout »). Il passe donc
              par `PrimaryButton`, jamais par un dessin recopié ici : c'est très
              exactement le défaut qu'on répare, et le repeindre à la main le
              ferait revenir au prochain changement de charte. */}
          <PrimaryButton pleineLargeur
            href={adresse(destinataire)}
            onClick={() => marquerDepartMessagerie(quoi, clientNom)}
            repere={`transmission-${canalChoisi}`}
            secondaire={secondaire}
          >
            {acquittee ? "Envoyer la facture acquittée" : motsCourts ? LIBELLE[canalChoisi].lui : LIBELLE[canalChoisi].bouton}
          </PrimaryButton>
          {/* **Le destinataire et le lien qui vivaient ici sont RETIRÉS** — sa
              demande du 24 août 2026 : *« pareil sous ouvrir le SMS tout prêt »*,
              après *« tout ce qui est en gris, supprime »*.

              Ce qu'on perd, et qu'il faut savoir avant de le rétablir : il ne
              voit plus À QUI le message part avant d'ouvrir sa messagerie. Sa
              messagerie le lui montre juste après, et il peut encore reculer —
              rien n'est envoyé par Atlas. C'est son arbitrage, pas un oubli. */}
        </>
      ) : lienFacture ? (
        <p className="text-center text-[13px]" style={{ color: colors.muted }}>
          {/* La phrase entière par canal, et non des morceaux recollés : « pas
              d'adresse e-mail enregistré — saisissez-le » cumulait deux fautes
              d'accord. Le patron relève ce genre de chose, et il a raison. */}
          {clientNom || "Ce client"} {LIBELLE[canalChoisi].manque}
          {/* Une virgule, pas un tiret : sa règle du 22 septembre 2026 (`CLAUDE.md` §3). */}
          {clientId ? `, ${LIBELLE[canalChoisi].invite}` : "."}
        </p>
      ) : (
        <>
          {!motsCourts && !acquittee && !partieEnPdf && (
            <p className="mb-3 text-center text-[13px]" style={{ color: colors.muted }}>
              Votre client ne l&apos;a pas encore reçue.
            </p>
          )}
          <PrimaryButton pleineLargeur disabled={enCours} onClick={envoyer} secondaire={secondaire}>
            {enCours
              ? "Préparation…"
              : avoir
                ? "Envoyer l'avoir au client"
                : factureDAcompte
                  ? "Envoyer la facture d’acompte au client"
                : acquittee
                  ? "Envoyer la facture acquittée"
                  : "Envoyer la facture au client"}
          </PrimaryButton>
        </>
      )}

      {lienFacture && !destinataire && clientId && (
        <div className="mt-3 flex flex-col gap-2">
          <input
            value={saisie}
            onChange={(e) => setSaisie(e.target.value)}
            inputMode={parTelephone(canalChoisi) ? "tel" : "email"}
            placeholder={LIBELLE[canalChoisi].exemple}
            aria-label={LIBELLE[canalChoisi].champ}
            className="w-full rounded-[4px] border-0 px-4 py-3 outline-none"
            style={{ backgroundColor: colors.cream, color: colors.ink, fontSize: "16px" }}
          />
          <PrimaryButton pleineLargeur onClick={enregistrerEtOuvrir} disabled={enCours || saisie.trim() === ""} secondaire={secondaire}>
            {enCours ? "Enregistrement…" : "Enregistrer et ouvrir le message"}
          </PrimaryButton>
        </div>
      )}

      {/* ── L'AUTRE VOIE, collée sous la première ──────────────────────────
          Sa demande du 24 août 2026 : *« corrige envoyé par e-mail en gras
          doré, colle-le sous envoyer par SMS »*.

          **ET IL ENVOIE POUR DE BON, il ne bascule plus.** C'est la condition
          pour que ce libellé soit vrai : appeler un bouton « Envoyer par
          e-mail » alors qu'il se contente d'intervertir deux boutons, c'est un
          écran qui ment — il appuie, rien ne s'ouvre, et il appuie encore.
          Quand le client a l'adresse, ce lien ouvre le courriel tout prêt,
          exactement comme la capsule au-dessus fait pour le SMS.

          **Sans coordonnée, il bascule encore** — et c'est le seul cas où il le
          doit : c'est ainsi que le champ de saisie apparaît, et sans lui la
          voie serait fermée pour toujours. */}
      {/* **Une voie par autre canal**, à la même place et du même dessin,
          depuis l'arrivée de WhatsApp (15 décembre 2026) : il y en a deux. */}
      {autres.map((autre) =>
        lienFacture && coordonneeDuCanal(autre, coordonnees) ? (
          <a
            key={autre}
            href={adresse(coordonneeDuCanal(autre, coordonnees), autre)}
            onClick={() => {
              marquerDepartMessagerie(quoi, clientNom);
              // Le registre doit dire par où la facture est REELLEMENT partie.
              // L'échec ne le concerne pas : son message part quand même.
              void preparer(factureId, autre).catch(() => undefined);
            }}
            data-bascule-canal={autre}
            className="mt-2 block w-full text-center text-[15px] font-bold"
            style={{ color: colors.or }}
          >
            {motsCourts ? LIBELLE[autre].court : LIBELLE[autre].bascule}
          </a>
        ) : (
          <button
            key={autre}
            type="button"
            onClick={() => basculer(autre)}
            data-bascule-canal={autre}
            className="mt-2 block w-full text-center text-[15px] font-bold"
            style={{ color: colors.or }}
          >
            {motsCourts ? LIBELLE[autre].court : LIBELLE[autre].bascule}
          </button>
        )
      )}

      {erreur && (
        <p role="alert" className="mt-2 text-center text-[13px]" style={{ color: colors.alert }}>
          {erreur}
        </p>
      )}
    </>
  );
}
