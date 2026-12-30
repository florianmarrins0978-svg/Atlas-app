"use client";

import { useMemo, useState } from "react";
import PrimaryButton from "@/components/atlas/PrimaryButton";
import IconeTrait from "@/components/atlas/IconeTrait";
import RondDore from "@/components/atlas/RondDore";
import { ChampRecherche } from "@/components/atlas/ChampRecherche";
import { colors, font, libelleCaps, smallCaps, surPlein, texteSituation } from "@/lib/design-tokens";
import { heureDite, jourDeLettre, jourEnTitre, jourIso, jourLisible } from "@/lib/jour";
import Signature, { pngDeLaSignature, SignatureDuClient, type Trace } from "@/components/atlas/Signature";
import { TitreAvecRoue } from "@/components/atlas/FiltreDeDate";
import { parFamilles } from "@/lib/prestations-entretien";
import { MINUTES_MAX, PAS_MINUTES, constatDesCoches, empechementEnvoi } from "@/lib/passage-entretien";
import { canalDevine, composerMessageEntretien, lienTransmission } from "@/lib/message-client";
import { ouvrirAdresse } from "@/lib/ouvrir-messagerie";
import { CANAUX, ENVOYER_PAR, NOM_DU_CANAL, coordonneeDuCanal, type CanalClient } from "@/lib/canal-client";
import type { CiviliteChoisie } from "@/lib/civilite";
import {
  cocherLigneAction,
  envoyerFicheAction,
  majPassageAction,
  nommerClientAction,
} from "../actions";
import { marquerDepartMessagerie, useRetourDeMessagerie } from "@/lib/depart-messagerie";
import { adressePourLeClient, ouvrableParLeClient, phraseAdresseLocale } from "@/lib/adresse-du-client";
import { useAdressePourLeClient } from "@/lib/use-adresse-client";

// La fiche qu'il coche sur un chantier — arrangement C, 17 août 2026.
//
// **Ce que cet écran ne fait PAS : décider.** Ce qui se coche quand le client
// est nommé est calculé par le serveur (`cocherCommeLaDerniereFois`), et
// l'écran affiche ce qu'on lui rend. Refaire ce tri ici donnerait deux vérités
// sur une même liste, et elles finiraient par diverger (`CLAUDE.md` §3).

type Ligne = { id: string; famille: string; libelle: string; ordre: number; faite: boolean };

/** Un client de la liste — coordonnées comprises : voir la page. */
type Client = {
  id: string;
  nom: string;
  adresse: string | null;
  telephone: string | null;
  email: string | null;
  civilite: string | null;
  canal: CanalClient | null;
};

export type PassageAffiche = {
  id: string;
  jour: string;
  clientId: string | null;
  clientNom: string | null;
  clientTelephone: string | null;
  clientEmail: string | null;
  clientCivilite: string | null;
  clientCanal: CanalClient | null;
  minutes: number | null;
  tempsVisible: boolean;
  observations: string | null;
  envoyeLe: string | null;
  jeton: string | null;
  /** Signée sur place (migration 0183) : le trait, et le jour (AAAA-MM-JJ). */
  signaturePng: string | null;
  signeeLe: string | null;
  lignes: Ligne[];
};

export default function FicheChantierClient({
  passage,
  clients,
  origine,
  entrepriseNom,
  modeleMessage,
}: {
  passage: PassageAffiche;
  clients: Client[];
  /** `https://…`, bâtie par le serveur — jamais lue depuis `window` (voir la page). */
  origine: string;
  entrepriseNom: string;
  /**
   * Son gabarit de message, écrit dans « Devis & factures ». `null` : Atlas.
   *
   * **`modeleMessage`, jamais `messageClient`** : ce nom est pris ailleurs dans
   * l'application, où il désigne le mot laissé par le CLIENT — l'inverse.
   */
  modeleMessage: string | null;
}) {
  const [lignes, setLignes] = useState(passage.lignes);
  const [clientId, setClientId] = useState(passage.clientId);
  const [clientNom, setClientNom] = useState(passage.clientNom);
  /**
   * **Les coordonnées vivent en ÉTAT, pas dans les props.**
   *
   * La fiche s'ouvre sans client : `passage.clientTelephone` est alors vide, et
   * le rester après qu'il a nommé quelqu'un ferait ouvrir un message sans
   * destinataire — qu'il ne découvrirait que dans Messages. Elles suivent donc
   * le client choisi.
   */
  const [telephone, setTelephone] = useState(passage.clientTelephone);
  const [email, setEmail] = useState(passage.clientEmail);
  const [civilite, setCivilite] = useState(passage.clientCivilite);
  const [minutes, setMinutes] = useState(passage.minutes);
  /**
   * Le temps paraît-il sur le compte rendu du client ? — sa demande du 22 août.
   *
   * **Il ne gouverne QUE la page du client.** La durée reste enregistrée : elle
   * lui dit ce qu'a coûté un chantier, et la perdre en masquant l'obligerait à
   * la ressaisir au passage suivant (migration `0060`).
   */
  const [tempsVisible, setTempsVisible] = useState(passage.tempsVisible);
  const [jour, setJour] = useState(passage.jour);
  const [observations, setObservations] = useState(passage.observations ?? "");
  const [envoyeLe, setEnvoyeLe] = useState(passage.envoyeLe);
  const [jeton, setJeton] = useState(passage.jeton);
  /**
   * LA SIGNATURE DU CLIENT, S'IL EST LÀ — sa demande du 17 novembre 2026 :
   * *« si le client est là, ils lui font signer ; s'il n'est pas là, ils ne
   * lui font pas signer »*. Jamais obligatoire : un cadre vide laisse partir
   * la fiche comme avant. Le trait vit dans `trace` (la toile se vide quand le
   * téléphone tourne) ; une fois partie, la fiche montre ce qui a été signé.
   */
  const [trace, setTrace] = useState<Trace>([]);
  const [signature, setSignature] = useState(
    passage.signaturePng && passage.signeeLe ? { png: passage.signaturePng, jour: passage.signeeLe } : null
  );
  const [phrase, setPhrase] = useState<string | null>(null);
  // **Un CONSTAT n'est pas un refus, et ne se peint pas en rouge.** « 3 prestations
  // cochées, celles du dernier chantier » est le résultat attendu du geste : le dire en rouge,
  // au bas de l'écran, au-dessous du bouton, le ferait lire comme une panne
  // — et il chercherait ce qu'il a cassé. Il se dit là où le changement a eu
  // lieu, sous le nom du client, du même gris que le reste.
  //
  // **On garde les lignes reprises, jamais la phrase** : la phrase se refait à
  // chaque coche (`constatDesCoches`, 24 septembre 2026).
  const [reprises, setReprises] = useState<ReadonlySet<string> | null>(null);
  const [choixOuvert, setChoixOuvert] = useState(false);
  /**
   * Par quoi le rapport part — **sa demande du 20 août 2026** : *« sous le nom
   * du client, il doit y avoir la mention envoyé par, avec le choix soit SMS
   * soit par email »*.
   *
   * Le défaut vient de SA fiche client, comme pour le devis : c'est un choix du
   * client, pas un réglage de l'application. Il reste changeable ici — il
   * change d'avis au moment d'envoyer, pas au moment de créer la fiche.
   */
  // À défaut de canal convenu, celui que ses coordonnées désignent
  // (`canalDevine`), et l'e-mail quand il n'en a aucune, comme la facture.
  const [canal, setCanal] = useState<CanalClient>(
    passage.clientCanal ?? canalDevine({ telephone: passage.clientTelephone, email: passage.clientEmail }) ?? "email"
  );
  const [recherche, setRecherche] = useState("");

  const parti = envoyeLe !== null;

  // L'adresse du navigateur dès qu'il a la main, celle du serveur au premier
  // rendu — sans effet, donc sans rendu en cascade (`use-adresse-client.ts`).
  const adressePublique = useAdressePourLeClient(origine);
  const familles = useMemo(() => parFamilles(lignes), [lignes]);
  const constat = constatDesCoches(lignes, reprises);

  const empechement = empechementEnvoi({
    clientId,
    lignes,
    envoyeLe: envoyeLe ? new Date(envoyeLe) : null,
    canal,
    telephone,
    email,
  });

  async function cocher(ligne: Ligne) {
    if (parti) return;
    const faite = !ligne.faite;
    // **L'écran bouge d'abord, le serveur suit.** Sous un gant, un retard d'un
    // demi-seconde entre l'appui et la coche se lit comme un appui manqué —
    // et il appuie une seconde fois, qui décoche.
    setLignes((cur) => cur.map((l) => (l.id === ligne.id ? { ...l, faite } : l)));
    const r = await cocherLigneAction(passage.id, ligne.id, faite);
    if (!r.ok) {
      setLignes((cur) => cur.map((l) => (l.id === ligne.id ? { ...l, faite: !faite } : l)));
      setPhrase(r.phrase);
    }
  }

  async function poserMinutes(valeur: number | null) {
    setMinutes(valeur);
    const r = await majPassageAction(passage.id, { minutes: valeur });
    if (!r.ok) setPhrase(r.phrase);
  }

  async function poserJour(voulu: string) {
    const avant = jour;
    setJour(voulu);
    const r = await majPassageAction(passage.id, { jour: voulu });
    if (!r.ok) {
      setJour(avant);
      setPhrase(r.phrase);
    }
  }

  async function basculerTemps() {
    if (parti) return;
    const voulu = !tempsVisible;
    // L'écran bouge d'abord, le serveur suit — comme les coches, et pour la
    // même raison : sous un gant, un demi-seconde d'attente se lit comme un
    // appui manqué, et il rappuie.
    setTempsVisible(voulu);
    const r = await majPassageAction(passage.id, { tempsVisible: voulu });
    if (!r.ok) {
      setTempsVisible(!voulu);
      setPhrase(r.phrase);
    }
  }

  async function choisirClient(c: Client) {
    setChoixOuvert(false);
    setRecherche("");
    const r = await nommerClientAction(passage.id, c.id);
    if (!r.ok) {
      setPhrase(r.phrase);
      return;
    }
    setClientId(c.id);
    setClientNom(c.nom);
    // Ses coordonnées, sa civilité et son canal arrivent avec lui : sans cela,
    // l'écran resterait sur celles d'un passage ouvert sans client, c'est-à-dire
    // aucune, et le message dirait « Mr. » à une cliente (16 décembre 2026).
    setTelephone(c.telephone);
    setEmail(c.email);
    setCivilite(c.civilite);
    setCanal(c.canal ?? canalDevine(c) ?? "email");
    // **Le serveur rend les lignes cochées, l'écran les affiche.** Refaire les
    // coches ici donnerait deux vérités sur une même liste.
    setLignes(r.lignes);
    setReprises(new Set(r.reprises));
  }

  /**
   * Figer le rapport **et ouvrir sa messagerie dans la foulée**.
   *
   * *Sa demande du 20 août 2026 : « quand on clique sur enregistrer et envoyer
   * […] ça ouvre tout de suite soit le SMS, soit l'e-mail […] pas comme là où
   * ça nous ouvre d'abord une autre page ».* C'est le même geste que sur le
   * devis depuis le 18 août, et pour la même raison : le rapport est prêt, le
   * message est prêt, il n'y a plus rien à demander.
   *
   * **L'écran figé reste derrière, et ce n'est pas un oubli.** L'ouverture part
   * d'une continuation asynchrone — le rapport doit d'abord exister en base
   * pour avoir une adresse — et un navigateur peut refuser une navigation vers
   * `sms:` qui ne suit pas immédiatement le doigt, sans un mot. S'il refuse, le
   * patron retrouve le bouton ; s'il accepte, il ne le voit qu'au retour.
   */
  useRetourDeMessagerie("/paysage/fiche");

  async function envoyer() {
    const points = trace.reduce((n, t) => n + t.length, 0);
    const png = points > 0 ? pngDeLaSignature(trace) : null;
    const r = await envoyerFicheAction(passage.id, canal, png ? { png, points } : null);
    if (!r.ok) {
      setPhrase(r.phrase);
      return;
    }
    if (png) setSignature({ png, jour: jourIso(new Date()) });
    const jetonNeuf = r.lien.split("/").pop() ?? null;
    setEnvoyeLe(new Date().toISOString());
    setJeton(jetonNeuf);
    if (!jetonNeuf) return;

    const destinataire = coordonneeDuCanal(canal, { telephone, email });
    if (!destinataire) return;

    // **LE LIEN NE PART PAS S'IL NE MÈNE NULLE PART — sa capture du 24 août
    // 2026 : « Connexion au serveur impossible. »** Le client avait ouvert le
    // SMS de sa fiche et atterri sur `localhost`, c'est-à-dire sur son propre
    // téléphone. Le rapport existait, son jeton était bon ; c'est l'adresse qui
    // ne désignait qu'une machine.
    //
    // **Le refus vient APRÈS le figeage, et c'est délibéré.** Le rapport est
    // enregistré — son jeton vaut depuis n'importe quelle adresse, et le lui
    // refuser l'obligerait à recocher toute sa fiche pour une raison qui n'a
    // rien à voir avec son chantier. Ce qu'on lui épargne, c'est le message
    // mort ; ce qu'on lui garde, c'est son travail.
    // **L'adresse vient du NAVIGATEUR quand elle est bonne** — sa capture du
    // 25 août 2026 : le serveur ne voyait que `localhost:3000` derrière le
    // tunnel de son espace, et le refus tombait sur une adresse pourtant
    // publique (`adressePourLeClient`).
    const adresse = adressePourLeClient(origine);
    if (!ouvrableParLeClient(adresse)) {
      setPhrase(phraseAdresseLocale("votre rapport"));
      return;
    }

    const message = composerMessageEntretien({
      clientNom: clientNom ?? "",
      clientCivilite: (civilite ?? undefined) as CiviliteChoisie | undefined,
      entrepriseNom,
      modele: modeleMessage,
      lien: `${adresse}/entretien/${jetonNeuf}`,
      // La facture du passage, quand son contrat l'envoie avec le compte rendu.
      lienFacture: r.facture?.ok ? `${adresse}${r.facture.lien}` : null,
    });
    // **Une facture qui devait partir et ne part pas se DIT**, et la fiche
    // reste ouverte au retour pour qu'il le lise : sinon il la croirait
    // envoyée avec le compte rendu.
    if (r.facture && !r.facture.ok) {
      setPhrase(r.facture.phrase);
      ouvrirAdresse(lienTransmission({ canal, destinataire, message }), canal);
      return;
    }
    // **Au retour de la messagerie, la fiche se ferme** — sa demande du
    // 22 septembre 2026 : *« je dois arriver sur la page précédente avec une
    // petite mention qui dit que la fiche a bien été envoyée »*. Marqué APRÈS
    // le figeage : ce qu'annonce le bandeau est déjà vrai en base. Et si le
    // navigateur refuse d'ouvrir la messagerie, la page ne se cache jamais,
    // donc rien ne se déclenche.
    marquerDepartMessagerie("fiche", clientNom ?? "");
    ouvrirAdresse(lienTransmission({ canal, destinataire, message }), canal);
  }

  const clientsFiltres = clients.filter((c) =>
    recherche.trim() === ""
      ? true
      : c.nom.toLowerCase().includes(recherche.trim().toLowerCase())
  );

  return (
    <div
      className="pb-12"
      style={{ backgroundColor: colors.cream, color: colors.ink, fontFamily: font.body }}
      data-atlas="fiche-chantier"
    >
      <section className="mx-[26px] mt-[20px]">
        {/* **Le jour se choisit ICI, et plus sur la liste** — sa demande du
            24 septembre 2026 : *« le jeudi 24 septembre doit apparaître
            lorsque je clique sur Créer une fiche, dans la création, pas en
            dehors »*. Même dessin que celui de la liste (`TitreAvecRoue`), à
            la place de la ligne qui disait le jour. Parti chez le client, le
            jour ne bouge plus : c'est la date qu'il a lue. */}
        {parti ? (
          <p className="text-[13px] font-semibold" style={{ color: colors.ink }}>
            {jourLisible(jour)}
          </p>
        ) : (
          <div className="flex">
            <TitreAvecRoue titre={jourEnTitre(jour)} jour={jour} choisir={poserJour} dataAtlas="jour-du-passage" />
          </div>
        )}

        {/* ─── LE PONT VERS LE CLIENT — arrangement C ─────────────────────────
            En HAUT et non au bas de la fiche : c'est la première chose qu'il
            sait en arrivant chez quelqu'un, et la dernière qu'on veut lui
            réclamer une fois qu'il a tout coché.

            **« + Ajouter un client », en gros, doré, centré** — sa demande du
            22 septembre 2026, qui remplace « + C'est pour quel client ? » et
            retire la phrase grise « Facultatif… » dessous. L'or est celui de
            « + Ajouter une prestation » (`colors.or`). */}
        {clientId ? (
          <>
            {/* **Planche du 11 octobre 2026** (`appli/fiche-de-chantier-remplir.html`,
                version Corrigé) : le nom en 21 px, « Changer » en petites
                capitales sur 44 px, au bout de la ligne, et les phrases grises
                en inkSoft. Ce qui se touche se touche avec des gants ; ce qui
                se lit se lit au soleil.

                **Dans une carte au rond doré depuis sa planche A du
                17 novembre 2026** (`appli/fiche-de-chantier-ouverte-soignee.html`) :
                la langue de la liste des fiches qu'il a choisie le 9 (D et B).
                Le constat descend sous le nom, DANS la carte : il dit ce que le
                choix du client vient de cocher. */}
            <div
              className="mt-[16px] flex min-h-[84px] items-center gap-[16px] rounded-[14px] py-[14px] pl-[16px] pr-[8px]"
              style={{ backgroundColor: colors.card }}
            >
              <RondDore>
                <IconeTrait nom="personne" taille={24} epaisseur={1.6} />
              </RondDore>
              <span className="min-w-0 flex-1">
                <span className="block text-[21px] leading-[1.2]" style={{ fontFamily: font.display, color: colors.ink }}>
                  {clientNom}
                </span>
                {constat && !parti && (
                  <span className="mt-[3px] block text-[15px] leading-[1.35]" style={{ color: colors.inkSoft }}>
                    {constat}
                  </span>
                )}
              </span>
              {!parti && (
                <button
                  type="button"
                  onClick={() => setChoixOuvert(true)}
                  className={`min-h-[44px] flex-none pl-[12px] pr-[8px] ${libelleCaps}`}
                  style={{ color: colors.rust }}
                >
                  Changer
                </button>
              )}
            </div>
            {!parti && (
              <ChoixDuCanal canal={canal} setCanal={setCanal} telephone={telephone} email={email} />
            )}
          </>
        ) : (
          !parti && (
            // **Sa carte au rond doré, planche A du 17 novembre 2026** : gros
            // et doré comme le 22 septembre, mais plus centré, la même carte
            // que « Composer ma fiche » sur la liste.
            <button
              type="button"
              data-atlas="pont-client"
              onClick={() => setChoixOuvert(true)}
              className="mt-[16px] flex min-h-[84px] w-full items-center gap-[16px] rounded-[14px] px-[16px] py-[14px] text-left"
              style={{ backgroundColor: colors.card, color: colors.or }}
            >
              <RondDore>
                <IconeTrait nom="plus" taille={24} epaisseur={1.6} />
              </RondDore>
              <span className="text-[21px] leading-[1.2]" style={{ fontFamily: font.display }}>
                Ajouter un client
              </span>
            </button>
          )
        )}
      </section>

      {choixOuvert && (
        <ChoixDuClient
          clients={clientsFiltres}
          recherche={recherche}
          setRecherche={setRecherche}
          fermer={() => setChoixOuvert(false)}
          choisir={choisirClient}
        />
      )}

      {/* ─── LES PRESTATIONS ────────────────────────────────────────────────── */}
      {/* Lignes et cases un peu plus hautes : planche du 11 octobre 2026,
          moins d'appuis ratés sous un gant.

          **Une carte par famille, sa planche A du 17 novembre 2026** : le nom
          de la famille en noir gras au-dessus (il était en encre douce depuis
          le 11 octobre), comme « En cours » sur la liste ; les lignes dans la
          carte, séparées d'un filet qui part après la case ; la case arrondie
          à 8 px et la coche au trait. */}
      <section className="mx-[26px] mt-[30px]">
        {familles.map((groupe) => (
          <div key={groupe.famille} className="mt-[22px] first:mt-0">
            <h2 className={smallCaps} style={{ color: colors.ink, fontWeight: 700 }}>
              {groupe.famille}
            </h2>
            <div className="mt-[12px] overflow-hidden rounded-[14px]" style={{ backgroundColor: colors.card }}>
              {groupe.lignes.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  disabled={parti}
                  onClick={() => cocher(l)}
                  aria-pressed={l.faite}
                  data-atlas="prestation"
                  className="group relative flex min-h-[56px] w-full items-center gap-[14px] px-[14px] py-[12px] text-left"
                >
                  <span
                    aria-hidden="true"
                    className="absolute left-[52px] right-0 top-0 h-px group-first:hidden"
                    style={{ backgroundColor: colors.line }}
                  />
                  <span
                    aria-hidden="true"
                    className="flex h-[24px] w-[24px] items-center justify-center rounded-[8px]"
                    style={{
                      flex: "none",
                      backgroundColor: l.faite ? colors.rust : "transparent",
                      boxShadow: l.faite ? "none" : `inset 0 0 0 1.5px ${colors.chevron}`,
                      color: colors.card,
                    }}
                  >
                    {l.faite && <IconeTrait nom="coche" taille={15} epaisseur={2.4} />}
                  </span>
                  <span
                    className="min-w-0 flex-1 text-[16.5px] leading-[1.3]"
                    style={{ color: l.faite ? colors.ink : colors.inkSoft }}
                  >
                    {l.libelle}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </section>

      {/* ─── LE TEMPS PASSÉ, À LA MOLETTE ───────────────────────────────────── */}
      <section className="mx-[26px] mt-[30px]">
        {/* **L'état s'écrit en toutes lettres, à gauche du curseur.** Un
            interrupteur nu se décode ; cet écran se regarde avec un gant, entre
            deux chantiers. Et le mot est CONTRE son curseur : posé à droite, il
            se rattacherait au titre de la section suivante. */}
        <div className="flex items-center justify-between gap-3">
          <h2 className={smallCaps} style={{ color: colors.ink, fontWeight: 700 }}>
            Temps passé
          </h2>
          <button
            type="button"
            data-atlas="temps-visible"
            aria-pressed={tempsVisible}
            aria-label="Montrer le temps passé sur le retour d'intervention du client"
            disabled={parti}
            onClick={basculerTemps}
            className="flex min-h-[44px] items-center gap-2 disabled:opacity-40"
          >
            <span className={smallCaps} style={{ color: tempsVisible ? colors.rust : colors.muted }}>
              {tempsVisible ? "Visible" : "Masqué"}
            </span>
            <span
              aria-hidden="true"
              className="relative block h-[26px] w-[44px] rounded-full transition-colors"
              // **Allumé, il est VERT** : le vert plein de l'application
              // (`plein`, celui de « Créer une fiche »), sa demande du
              // 22 septembre 2026. La pastille posée dessus prend `surPlein`,
              // lisible sur les sept chartes.
              style={
                tempsVisible
                  ? { backgroundColor: colors.plein }
                  : { backgroundColor: colors.rustTint, boxShadow: `inset 0 0 0 1px ${colors.line}` }
              }
            >
              <span
                className="absolute left-[3px] top-[3px] block h-[20px] w-[20px] rounded-full transition-transform"
                style={{
                  backgroundColor: tempsVisible ? surPlein : colors.card,
                  boxShadow: "0 1px 3px rgba(20,18,14,0.28)",
                  transform: tempsVisible ? "translateX(18px)" : "none",
                }}
              />
            </span>
          </button>
        </div>
        <MoletteDuree minutes={minutes} figee={parti} poser={poserMinutes} />
        {/* La phrase qu'il a dictée le 23 août, mot pour mot. Elle n'existe que
            masqué : un écran qui commente un réglage au repos est du bruit. */}
        {!tempsVisible && (
          <p className={`mt-[9px] ${texteSituation}`} style={{ color: colors.inkSoft }}>
            Votre client ne le verra pas sur son retour d&apos;intervention.
          </p>
        )}
      </section>

      {/* ─── LES OBSERVATIONS ───────────────────────────────────────────────── */}
      <section className="mx-[26px] mt-[26px]">
        <h2 className={smallCaps} style={{ color: colors.ink, fontWeight: 700 }}>
          Observations
        </h2>
        <textarea
          value={observations}
          disabled={parti}
          onChange={(e) => setObservations(e.target.value)}
          onBlur={async () => {
            const r = await majPassageAction(passage.id, { observations: observations || null });
            if (!r.ok) setPhrase(r.phrase);
          }}
          rows={3}
          placeholder="Ce que le client doit savoir : une haie à reprendre, un arrosage coupé…"
          // 16 px : en dessous, l'iPhone agrandit la page dès qu'on touche le
          // champ (planche du 11 octobre 2026, `styleChampPlage`).
          className="mt-[12px] w-full rounded-[14px] px-[16px] py-[14px] text-[16px] leading-[1.5] outline-none"
          style={{ backgroundColor: colors.card, color: colors.ink }}
        />
      </section>

      {/* ─── LA SIGNATURE DU CLIENT ──────────────────────────────────────────
          Sa planche du 17 novembre 2026 : la toile de la fiche de sécurité,
          sous les observations, tant que la fiche n'est pas partie. Partie :
          ce qui a été signé, ou rien du tout, jamais « Non signé ». */}
      {!parti && (
        <section className="mx-[26px] mt-[26px]" data-atlas="signature-client">
          <h2 className={smallCaps} style={{ color: colors.ink, fontWeight: 700 }}>
            Signature du client
          </h2>
          <div className="mt-[12px]">
            <Signature trace={trace} onTrace={setTrace} />
          </div>
        </section>
      )}
      {parti && signature && (
        <section className="mx-[26px] mt-[26px]" data-atlas="signature-client">
          <h2 className={smallCaps} style={{ color: colors.ink, fontWeight: 700 }}>
            Signature du client
          </h2>
          <SignatureDuClient png={signature.png} phrase={`Signée sur place, le ${jourDeLettre(signature.jour)}.`} />
        </section>
      )}

      {/* ─── L'ENVOI ────────────────────────────────────────────────────────── */}
      <section className="mx-[26px] mt-[32px]">
        {/* **La date d'envoi est pour LUI** — sa demande du 22 septembre
            2026 : *« ça, c'est à garder seulement pour l'utilisateur dans
            l'appli, supprime-le pour le client »*. Elle a quitté la page du
            client pour venir ici. */}
        {envoyeLe && (
          <p className="mb-[14px] text-center text-[13.5px]" style={{ color: colors.inkSoft }} data-atlas="envoye-le">
            Envoyé le{" "}
            {jourDeLettre(jourIso(new Date(envoyeLe)))} à {heureDite(new Date(envoyeLe))}.
          </p>
        )}
        {parti ? (
          <RapportParti
            lien={jeton ? `${adressePublique}/entretien/${jeton}` : ""}
            clientNom={clientNom}
            entrepriseNom={entrepriseNom}
            clientCivilite={civilite}
            canal={canal}
            telephone={telephone}
            email={email}
          />
        ) : (
          <>
            {/* Sur toute la largeur, comme « Créer une fiche » (planche A du
                17 novembre 2026). */}
            <PrimaryButton repere="envoyer-fiche" pleineLargeur disabled={empechement !== null} onClick={envoyer}>
              Enregistrer et envoyer
            </PrimaryButton>
            {/* **Le bouton éteint DIT pourquoi.** Un bouton gris muet passe pour
                cassé, et il appuie trois fois avant d'abandonner. */}
            {empechement && (
              <p
                className="mt-[12px] text-center text-[13.5px] leading-[1.6]"
                style={{ color: colors.inkSoft }}
              >
                {empechement}
              </p>
            )}
          </>
        )}

        {/* **Jamais deux fois le même refus.** Sa capture du 25 août 2026 le
            montrait écrit en double : `RapportParti` porte déjà celui de
            l'adresse une fois le rapport figé, et celui-ci restait de la
            tentative d'avant. Deux fois la même phrase, c'est un écran qui
            paraît cassé. */}
        {phrase && !(parti && phrase === phraseAdresseLocale("votre rapport")) && (
          <p
            className="mt-[14px] text-center text-[12.5px] leading-[1.6]"
            style={{ color: colors.alert }}
          >
            {phrase}
          </p>
        )}
      </section>
    </div>
  );
}

/**
 * « Envoyé par » — **sa demande du 20 août 2026**, sous le nom du client.
 *
 * **Une pastille par canal, pas une liste déroulante.** Il y a trois réponses
 * possibles (SMS, e-mail, WhatsApp depuis le 15 décembre 2026), et il choisit
 * d'un pouce, sur un chantier : dérouler pour choisir entre trois est un geste
 * de plus pour rien. C'est aussi la forme que l'écran du devis emploie déjà
 * pour changer de canal.
 *
 * **Ce qui manque se DIT, et ne se cache pas.** Un canal sans coordonnée reste
 * proposé — il sait peut-être que le numéro est ailleurs —, mais il porte la
 * mention, et le bouton d'envoi s'éteint avec sa phrase
 * (`empechementEnvoi`). Le masquer laisserait croire à une panne.
 */
function ChoixDuCanal({
  canal,
  setCanal,
  telephone,
  email,
}: {
  canal: CanalClient;
  setCanal: (c: CanalClient) => void;
  telephone: string | null;
  email: string | null;
}) {
  const cases = CANAUX.map((valeur) => ({
    valeur,
    mot: NOM_DU_CANAL[valeur],
    coordonnee: coordonneeDuCanal(valeur, { telephone, email }),
  }));

  return (
    <div className="mt-[14px] flex flex-wrap items-center gap-[8px]" data-atlas="choix-du-canal">
      <span className={`mr-[4px] ${smallCaps}`} style={{ color: colors.inkSoft, flex: "none" }}>
        Envoyé par
      </span>
      {cases.map((c) => {
        const actif = canal === c.valeur;
        return (
          <button
            key={c.valeur}
            type="button"
            aria-pressed={actif}
            data-canal={c.valeur}
            onClick={() => setCanal(c.valeur)}
            // 44 px de haut, la mesure d'un pouce ganté : planche du
            // 11 octobre 2026. Les 34 px d'avant se manquaient sur un chantier.
            className="inline-flex min-h-[44px] items-center rounded-full px-[16px] text-[14px] leading-none"
            style={{
              flex: "none",
              // Le vert des boutons depuis le 4 septembre 2026 : la pastille
              // retenue est un aplat qu'on appuie, pas un liseré d'état.
              backgroundColor: actif ? colors.plein : "transparent",
              color: actif ? colors.card : colors.inkSoft,
              border: `1px solid ${actif ? colors.plein : colors.line}`,
            }}
          >
            {c.mot}
            {!c.coordonnee && (
              <span style={{ opacity: 0.85 }}>, absent</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/**
 * La molette du temps — **sa décision du 16 août : « la A »**.
 *
 * Deux listes natives. Sur son iPhone, c'est EXACTEMENT la molette qu'il
 * connaît : celle du réveil, celle de l'agenda. Aucune imitation ne rendra la
 * friction d'un vrai tambour, et une molette dessinée par nous serait une
 * molette de plus à apprendre. Les autres propositions, et pourquoi elles ont
 * été écartées : `docs/maquettes/65-choisir-l-heure.html`.
 *
 * **Une molette ne peut produire qu'une valeur juste** : il n'y a rien à
 * refuser, donc rien à expliquer. C'est ce qui la sépare d'un champ de saisie.
 */
function MoletteDuree({
  minutes,
  figee,
  poser,
}: {
  minutes: number | null;
  figee: boolean;
  poser: (valeur: number | null) => void;
}) {
  const heures = minutes === null ? 0 : Math.floor(minutes / 60);
  const reste = minutes === null ? 0 : minutes % 60;

  // **Une seule carte pour les deux, séparées d'un filet** : sa planche A du
  // 17 novembre 2026. Ce sont toujours les listes natives qu'il a choisies.
  const style = {
    backgroundColor: "transparent",
    color: colors.ink,
    border: "none",
    fontFamily: font.display,
  };

  return (
    <div className="mt-[12px] flex items-stretch overflow-hidden rounded-[14px]" style={{ backgroundColor: colors.card }}>
      <select
        aria-label="Heures"
        disabled={figee}
        value={heures}
        onChange={(e) => poser(Number(e.target.value) * 60 + reste)}
        className="min-h-[56px] flex-1 px-[16px] text-[19px] outline-none"
        style={style}
      >
        {Array.from({ length: MINUTES_MAX / 60 + 1 }, (_, h) => (
          <option key={h} value={h}>
            {h} h
          </option>
        ))}
      </select>
      <select
        aria-label="Minutes"
        disabled={figee}
        value={reste}
        onChange={(e) => poser(heures * 60 + Number(e.target.value))}
        className="min-h-[56px] flex-1 px-[16px] text-[19px] outline-none"
        style={{ ...style, borderLeft: `1px solid ${colors.line}` }}
      >
        {Array.from({ length: 60 / PAS_MINUTES }, (_, i) => i * PAS_MINUTES).map((m) => (
          <option key={m} value={m}>
            {String(m).padStart(2, "0")}
          </option>
        ))}
      </select>
    </div>
  );
}

/**
 * Le choix du client — **on le retrouve, on ne le retape pas**.
 *
 * La catégorie client existe depuis le 16 août : ressaisir un nom déjà connu
 * fabriquerait un second « Martins » que rien ne rapprocherait du premier, et
 * le passage suivant ne retrouverait plus son historique.
 */
function ChoixDuClient({
  clients,
  recherche,
  setRecherche,
  fermer,
  choisir,
}: {
  clients: Client[];
  recherche: string;
  setRecherche: (v: string) => void;
  fermer: () => void;
  choisir: (c: Client) => void;
}) {
  return (
    <section className="mx-[26px] mt-[16px]" data-atlas="choix-du-client">
      <div
        className="rounded-[18px] px-[16px] py-[14px]"
        style={{ backgroundColor: colors.card, border: `1px solid ${colors.line}` }}
      >
        <div className="flex items-center justify-between gap-3">
          <span className={smallCaps} style={{ color: colors.muted }}>
            Pour qui ?
          </span>
          <button
            type="button"
            onClick={fermer}
            className="text-[12px] underline"
            style={{ color: colors.muted }}
          >
            Fermer
          </button>
        </div>

        <ChampRecherche
          valeur={recherche}
          onChange={setRecherche}
          placeholder="Chercher un client"
          ariaLabel="Chercher un client"
          dataAtlas="chercher-client-de-la-fiche"
          className="mt-[10px]"
        />

        {clients.length === 0 ? (
          <p className="mt-[12px] text-[12.5px] leading-[1.6]" style={{ color: colors.muted }}>
            Aucun client à ce nom. Vos clients se créent au fil des devis.
          </p>
        ) : (
          <div className="mt-[6px] max-h-[240px] overflow-y-auto">
            {clients.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => choisir(c)}
                className="flex min-h-[46px] w-full items-center border-b py-[10px] text-left"
                style={{ borderColor: colors.line }}
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] leading-[1.25]">{c.nom}</span>
                  {c.adresse && (
                    <span className="mt-[2px] block text-[11.5px]" style={{ color: colors.muted }}>
                      {c.adresse}
                    </span>
                  )}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

/**
 * Ce qu'il voit une fois le rapport figé — **et le message à envoyer**.
 *
 * **Aucun fournisseur d'envoi, et c'est un choix** (`docs/A-FAIRE.md` §5, sa
 * décision du 3 août) : le message part de SA messagerie et de SON numéro. Le
 * client reçoit un texte de son artisan, pas d'un robot inconnu.
 */
function RapportParti({
  lien,
  clientNom,
  clientCivilite,
  entrepriseNom,
  canal: choisi,
  telephone,
  email,
}: {
  /** Adresse complète du rapport, bâtie par le serveur. */
  lien: string;
  clientNom: string | null;
  clientCivilite: string | null;
  entrepriseNom: string;
  /** Ce qu'il a choisi sous le nom du client : « envoyé par SMS », par e-mail ou par WhatsApp. */
  canal: CanalClient;
  telephone: string | null;
  email: string | null;
}) {
  // **Le message et l'adresse `sms:`/`mailto:` viennent du module commun.**
  // Les refaire ici donnerait deux façons d'écrire au client de l'artisan, et
  // c'est là que se logent les défauts payés : un numéro espacé qui ouvre un
  // SMS sans destinataire, un lien collé au texte qui n'est pas cliquable
  // (`src/lib/message-client.ts`).
  //
  // **LE CANAL EST CELUI QU'IL A CHOISI — corrigé le 24 août 2026**, sur sa
  // demande : *« envoyer par SMS si on a sélectionné SMS, sinon envoyer par
  // email si on a sélectionné email »*. Cet écran le déduisait des coordonnées
  // du client — « un téléphone existe, donc ce sera un SMS » —, et le bouton
  // annonçait alors un canal que personne n'avait demandé. Chez un client qui a
  // les deux, choisir l'e-mail juste au-dessus ne changeait rien ici.
  //
  // **Il retombe sur ce qui EXISTE, et seulement là.** Le canal choisi sans
  // coordonnée n'ouvrirait qu'un message sans destinataire — le refus d'envoi
  // le barre avant (`empechementEnvoi`), mais un rapport figé hier se rouvre
  // aujourd'hui sur une fiche client qui a pu changer.
  const disponible = (c: CanalClient) => coordonneeDuCanal(c, { telephone, email });
  const canal: CanalClient = disponible(choisi)
    ? choisi
    : disponible("sms")
      ? "sms"
      : "email";
  const message = composerMessageEntretien({
    clientNom: clientNom ?? "",
    clientCivilite: (clientCivilite ?? undefined) as CiviliteChoisie | undefined,
    entrepriseNom,
    lien,
  });
  const destinataire = disponible(canal);

  // **Deux paragraphes gris ont été RETIRÉS le 24 août 2026, à sa demande** :
  // *« Ce rapport est figé en gris supprime, et tout ce qui est en gris en
  // dessous supprime également »*. La phrase sur la preuve de passage et
  // l'adresse du rapport recopiée en toutes lettres sous le bouton.
  //
  // **Ce n'était pas de l'ornement, et c'est ce qui rend le retrait sûr :**
  // l'état figé se lit déjà sans elles — les cases ne se cochent plus, la
  // molette ne tourne plus, et le bouton dit « Envoyer ». Une phrase qui répète
  // ce que l'écran montre déjà occupe la place de ce qu'il vient chercher.
  //
  // **L'adresse en clair SURVIT à un seul endroit** : le client sans téléphone
  // ni e-mail. Là, elle n'est pas un doublon du bouton — elle EST le seul
  // moyen de transmettre le rapport, et la retirer laisserait un rapport figé
  // sans aucune issue.
  // **Le même refus que sur le geste d'envoi, et il doit être ici AUSSI.** Un
  // rapport figé se rouvre : le bouton se retouche des jours plus tard, depuis
  // l'adresse du moment. Ne garder le contrôle que sur le premier envoi
  // laisserait passer exactement le second.
  if (!ouvrableParLeClient(lien)) {
    return (
      <p className="text-center text-[13px] leading-[1.6]" style={{ color: colors.rust }} data-refus>
        {phraseAdresseLocale("votre rapport")}
      </p>
    );
  }

  return (
    <div>
      {destinataire ? (
        <PrimaryButton
          repere={`ouvrir-${canal}-fiche`}
          href={lienTransmission({ canal, destinataire, message })}
          onClick={() => marquerDepartMessagerie("fiche", clientNom ?? "")}
        >
          {ENVOYER_PAR[canal]}
        </PrimaryButton>
      ) : (
        // **Ni téléphone ni courriel : le dire, et donner le lien quand même.**
        // Un écran qui n'offrirait rien laisserait un rapport figé sans moyen
        // de le transmettre — et il n'aurait aucun moyen de savoir pourquoi.
        <>
          <p className="text-center text-[12.5px] leading-[1.6]" style={{ color: colors.muted }}>
            Ce client n&apos;a ni téléphone ni e-mail dans sa fiche. Copiez le lien ci-dessous.
          </p>
          {lien && (
            <p
              className="mt-[14px] break-all text-center text-[11.5px] leading-[1.6]"
              style={{ color: colors.muted }}
            >
              {lien}
            </p>
          )}
        </>
      )}
    </div>
  );
}
