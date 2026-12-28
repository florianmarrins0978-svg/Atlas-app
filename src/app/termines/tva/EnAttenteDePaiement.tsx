"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { colors, font } from "@/lib/design-tokens";
import { jourCourt, jourDeLettre, jourNumerique } from "@/lib/jour";
import { enEuros } from "@/lib/euros";
import { especesAuDelaDuPlafond, LIBELLES_MOYEN, MOYENS_PROPOSES, moyenEnTete, type MoyenDePaiement, type MoyenPropose } from "@/lib/acomptes-facture";
import { lireUnMontantTape } from "@/lib/import-tarifs";
import PlafondDesEspeces from "@/components/atlas/PlafondDesEspeces";
import { useCaseQuiRefuse } from "@/components/atlas/useCaseQuiRefuse";
import { visionneuseDeLaFacture } from "@/lib/visionneuse-pdf";
import { noterPaiementAction, remettrePaiementAction, retirerPaiementAction, soldeFactureAction } from "./actions";
import { MarqueAncienIban } from "@/components/atlas/AlerteAncienIban";
import { prevenirAction } from "@/app/prevenir-du-nouvel-iban";
import type { FactureAPrevenir } from "@/server/repositories/factures";
import { confirmerVirementAction } from "@/app/reponses-virements";
import type { VirementSurLaFacture } from "@/lib/virement-en-mots";
import type { ReceptionLisible } from "@/lib/reception-facture";

export type FactureAttendue = {
  id: string;
  numeroCommercial: string;
  dateEmission: string;
  clientNom: string | null;
  totalTtc: string;
  reste: string;
  etat: "en_attente" | "partielle" | "soldee";
  paiements: {
    id: string;
    date: string;
    montant: string;
    moyen: MoyenDePaiement | null;
    origine: "saisi" | "reprise" | "banque";
    /** Sa facture d'acompte (0256) : faite, la croix ne s'offre plus. */
    factureDAcompte: string | null;
  }[];
  /** Les règlements retirés, gardés pour leur trace (migration 0103). */
  retires: { id: string; date: string; montant: string; retireLe: string }[];
};

/**
 * « L'endroit en attente » — sa demande du 14 août 2026, mot pour mot.
 *
 * *« Lorsque la facture part, au lieu qu'elle rentre directement dans le relevé
 * de TVA, elle arrive dans un endroit en attente ; lorsque j'ai reçu le
 * paiement, je retourne sur l'endroit en attente, je clique sur valider, et
 * boum, la facture va directement dans le relevé. »*
 *
 * **Deux portes, et il les a demandées toutes les deux :** « J'ai reçu le
 * paiement » solde en un doigt — c'est le cas de cinquante factures par an —,
 * et « J'ai reçu une partie » ouvre la date et le montant pour un acompte. La
 * seconde ne remplace pas la première : une saisie en deux champs pour un geste
 * qu'on fait cinquante fois serait un impôt sur le temps.
 *
 * **LES DEUX SE DISENT À LA PREMIÈRE PERSONNE — sa planche du 16 septembre
 * 2026 (`appli/le-bouton-payee.html`, « la B »).** Le premier s'appelait
 * « Payée » : un adjectif dans une pastille verte, c'est la forme d'une
 * étiquette d'état, et les utilisateurs lisaient « cette facture est payée »
 * au lieu d'un geste à faire — *« le bouton Payée les induit en erreur »*. Un
 * bouton qui commence par « J'ai » ne peut plus se lire comme un état. Les mots
 * sont les siens, du 14 août : *« lorsque j'ai reçu le paiement, je retourne
 * sur l'endroit en attente, je clique »*.
 *
 * **Ce qui n'y figure pas est aussi important :** aucune facture soldée. Cet
 * écran est une file d'attente, pas un journal — ce qui est réglé a rejoint le
 * relevé, et il est juste au-dessus.
 */
/** Ce que la page montre d'emblée ; le reste se déplie. */
const QUELQUES = 3;

export default function EnAttenteDePaiement({
  factures,
  aPrevenir,
  receptions,
  aujourdHui,
  regime,
  virements = {},
}: {
  factures: FactureAttendue[];
  /**
   * **Le virement que la banque a vu pour cette facture** — sa B du 28 octobre
   * 2026 (`appli/banque-numero-et-termines.html`, « A ou B, dans Terminés ») :
   * les deux boutons restent, remplis de ce que la banque a inscrit, et un
   * paiement rangé ici répond aussi à la carte de l'accueil.
   */
  virements?: Record<string, VirementSurLaFacture | undefined>;
  /**
   * **Ce que le client a fait de chaque facture** — sa demande du 9 septembre
   * 2026, et la réponse à sa question sur le litige.
   *
   * Mis en mots par le SERVEUR (`src/lib/reception-facture.ts`) : une heure
   * calculée sur le téléphone changerait selon l'appareil qui la lit, et une
   * preuve qui change d'heure selon qui la regarde ne prouve rien.
   */
  receptions: Record<string, ReceptionLisible | undefined>;
  /**
   * **Les factures parties avec l'ancien IBAN** — le deuxième des trois
   * endroits qu'il a retenus le 8 septembre 2026. C'est ici qu'il regarde déjà
   * qui n'a pas payé : la marque va donc là, plutôt que dans un écran de plus.
   */
  aPrevenir: FactureAPrevenir[];
  /** Le jour, calculé sur le serveur : le téléphone peut être à l'heure d'ailleurs. */
  aujourdHui: string;
  /** Le régime de ce qu'il facture (`ReleveTva.regime`). */
  regime: "encaissements" | "debits";
}) {
  const [erreur, setErreur] = useState<string | null>(null);
  // **CE QUE LE DOIGT VIENT DE FAIRE S'ÉCRIT — sa demande du 16 septembre
  // 2026 :** *« je veux plutôt avoir cliqué sur payer : Amélie 1392 est
  // rentrée au relevé »*. La facture quitte la liste à la seconde où elle est
  // soldée, et rien ne disait qu'elle était partie AU BON ENDROIT — le relevé
  // est au-dessus, hors de l'écran. La ligne reste tant que la page est
  // ouverte : c'est un état du téléphone, pas de la base.
  const [rentrees, setRentrees] = useState<{ id: string; nom: string; montant: string }[]>([]);
  const [ouverte, setOuverte] = useState<string | null>(null);
  const [enCours, setEnCours] = useState<string | null>(null);
  // **« Payé par », un par facture — sa planche du 9 octobre 2026**
  // (`appli/moyen-de-reglement-termines.html`). Les deux boutons l'emploient :
  // le solde d'un seul appui garde ainsi lui aussi son moyen. Virement d'office,
  // le cas le plus courant ; rien n'est à remplir pour solder. **Celui que la
  // banque écrit d'abord**, quand elle a vu la ligne (« REMISE CHEQUE ») : ce
  // que la case montre est ce qui s'écrit (`moyenDuVirement`).
  const [moyens, setMoyens] = useState<Record<string, MoyenPropose>>({});
  const moyenDe = (id: string): MoyenPropose => moyens[id] ?? virements[id]?.moyenLu ?? "virement";
  // **Quelques factures d'abord, toutes sur demande** — sa planche du
  // 12 septembre 2026 : *« ne pas afficher énormément de factures directement
  // sur la page ; montrer seulement quelques factures récentes, puis un
  // lien »*. Trois, et le lien déplie le reste sur place : une autre page
  // pour la même liste serait un écran de plus à comprendre.
  const [toutes, setToutes] = useState(false);
  const router = useRouter();

  // **Aux débits, cet écran n'a pas lieu d'être** — tout est déjà déclaré à
  // l'émission. Le montrer quand même ferait croire qu'un geste reste à faire.
  // Sauf une prestation partie avant qu'il ne réponde « Des ventes de biens » :
  // elle attend encore son paiement (`regimeDeCeQuiEstFacture`).
  if (regime === "debits" && factures.length === 0) return null;

  async function solder(id: string) {
    setEnCours(id);
    setErreur(null);
    try {
      // Le virement vu par la banque se range LUI-MÊME, et non un paiement
      // tapé à côté : sans quoi l'accueil le reposerait comme une question.
      const v = virements[id];
      const r = v?.enUneFois ? await confirmerVirementAction(v.virementId, id, moyenDe(id)) : await soldeFactureAction(id, aujourdHui, moyenDe(id));
      if (!r.ok) setErreur(r.raison);
      else {
        const f = factures.find((x) => x.id === id);
        if (f) setRentrees((r) => [...r, { id: f.id, nom: f.clientNom ?? "Client", montant: f.reste }]);
        // `soldeFactureAction` a déclaré son écriture ; le virement rangé, lui,
        // laisse l'écran choisir quand se relire (`ReponseVirement.tsx`).
        if (v?.enUneFois) router.refresh();
      }
    } catch {
      // **Ce qui reste ici, c'est l'appel qui n'est jamais revenu** — et rien
      // d'autre depuis le 17 septembre 2026 : une panne de base revient
      // désormais en VALEUR, avec ses mots (`actions.ts`). Cette phrase-là
      // disait « Réessayez » pour tout, y compris pour une base qui ne
      // répondait plus, où réessayer ne donne rien.
      setErreur("Votre espace n’a pas répondu. Réessayez.");
    } finally {
      setEnCours(null);
    }
  }

  return (
    <div className="mt-[34px] px-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[22px]" style={{ color: colors.ink, fontFamily: font.display }}>
          Factures en attente
        </h2>
        <span className="text-[14px] tabular-nums" style={{ color: colors.inkSoft }}>
          {factures.length === 0 ? "rien" : `${factures.length} facture${factures.length > 1 ? "s" : ""}`}
        </span>
      </div>
      {/* **Plus de phrase sous le titre — sa planche du 12 septembre 2026.**
          Elle disait « elles entreront au relevé quand vous appuierez sur
          Payée » ; le bouton qui solde est juste dessous et dit la même chose.
          Un écran n'explique pas son propre fonctionnement (`CLAUDE.md` §3). */}

      {erreur && (
        <p role="alert" className="mt-3 text-[13px]" style={{ color: colors.alert }}>
          {erreur}
        </p>
      )}

      {rentrees.map((r) => (
        /* Ses mots, et pas de tiret : *« à la place du tiret »*. Le montant est
           celui qui vient d'entrer au relevé — le reste dû, pas le total. */
        <p key={r.id} data-atlas="rentree-au-releve" className="mt-3 text-[14px] leading-[1.5]" style={{ color: colors.inkSoft }}>
          {r.nom}, <span className="tabular-nums" style={{ color: colors.inkSoft }}>{euros(r.montant)}</span> est rentrée au
          relevé.
        </p>
      ))}

      {factures.length === 0 ? (
        <p className="mt-4 text-center text-[15px]" style={{ color: colors.inkSoft }}>
          Tout est réglé. Rien n&apos;attend son paiement.
        </p>
      ) : (
        /* **Une plage par facture — sa planche Ma TVA soignée, vue
           « Proposé », et sa remarque du 28 octobre 2026 :** *« tu vois
           l'encadré là pour les factures »*. Les lignes séparées d'un cheveu
           (3 septembre) étaient la vue « Plus loin », qu'il n'a pas prise. */
        <ul className="mt-3 flex flex-col gap-2.5">
          {(toutes ? factures : factures.slice(0, QUELQUES)).map((f) => (
            <li key={f.id} className="rounded-[6px] p-[18px]" style={{ backgroundColor: colors.card }}>
              {/* **La zone du client ouvre la facture envoyée**, sa demande du
                  24 septembre 2026 (`appli/ouvrir-la-facture-depuis-la-tva.html`) :
                  le nom, le numéro, le montant. Les gestes de paiement en
                  dessous gardent le leur, et la marque d'IBAN porte son propre
                  bouton : un bouton dans un lien ne se touche pas sans ouvrir
                  la facture. */}
              <Link
                href={visionneuseDeLaFacture(f)}
                data-atlas="ouvrir-la-facture"
                className="flex items-baseline justify-between gap-3"
              >
                <div className="min-w-0">
                  {/* Le nom et le montant en gras, sa planche du 26 octobre
                      2026 : ce qu'il cherche pour savoir qui doit combien. */}
                  <p className="truncate text-[18px] font-bold" style={{ color: colors.ink, fontFamily: font.display }}>
                    {f.clientNom ?? "Client"}
                  </p>
                  {/* **LA LIGNE RESTE À SA PLACE, ON NE FAIT QUE L'ÉCRIRE PLUS
                      COURT — sa correction du 11 septembre 2026 :** *« il
                      fallait laisser les phrases où elles étaient, juste les
                      modifier »*. Elle avait disparu des factures entamées, au
                      motif que la droite portait la même date ; c'est la date
                      de droite qui est partie, pas celle-ci.

                      Le jour court, comme la trace de réception juste en
                      dessous : une seule façon d'écrire un jour sur cet écran. */}
                  <p className="text-[14.5px] leading-[1.45]" style={{ color: colors.inkSoft }}>
                    {f.numeroCommercial}, émise le {jourCourt(f.dateEmission, aujourdHui)}
                  </p>
                </div>
                <div className="flex-shrink-0 text-right">
                  <p
                    className="text-[19px] font-bold"
                    style={{ color: colors.ink, fontFamily: font.display, fontVariantNumeric: "tabular-nums" }}
                  >
                    {/* Le mot devant le chiffre, et seulement quand un acompte
                        est passé : sur une facture intacte, « reste à payer »
                        et le total disent la même chose. */}
                    {f.etat === "partielle" && (
                      <span className="block text-[13.5px] font-normal" style={{ color: colors.inkSoft, fontFamily: font.body }}>
                        Reste à payer{" "}
                      </span>
                    )}
                    {euros(f.reste)}
                  </p>
                  {/* **UN ACOMPTE PASSÉ SE DIT ICI, ET EN TOUTES LETTRES — sa
                      correction du 11 septembre 2026 :** *« lorsqu'on note un
                      règlement la phrase était à droite, c'est là que je
                      voulais reste à payer »*.

                      « reste sur 1 776,00 € » demandait de deviner que le gros
                      chiffre au-dessus était le solde. La ligne le nomme : sans
                      elle, « 1 476 € » sur une facture de 1 776 € se lit comme
                      une erreur de montant.

                      **Sans sa date — 11 septembre 2026 :** *« à droite retire
                      la date en doré »*. Le jour de la facture est déjà sur la
                      ligne du numéro, à gauche ; c'est le MONTANT entier qu'on
                      vient chercher ici. */}
                  {f.etat === "partielle" && (
                    <p className="whitespace-nowrap text-[13.5px] font-semibold leading-[1.45]" style={{ color: colors.or }}>
                      Sur les {euros(f.totalTtc)}
                    </p>
                  )}
                </div>
              </Link>

              {/* La marque, sous la ligne et avant les gestes de paiement :
                  elle dit quelque chose sur la facture, pas sur son règlement. */}
              <MarqueAncienIban
                facture={aPrevenir.find((p) => p.id === f.id)}
                onPrevenir={prevenirAction}
              />

              {/* **CE QUE LE CLIENT EN A FAIT — sa question du 9 septembre 2026 :**
                  *« en cas de litige, où est-ce que l'utilisateur va rechercher
                  cette info ? »*. Ici, et pas ailleurs : c'est l'écran qu'il
                  ouvre quand il court après l'argent. Même place que la marque
                  ci-dessus, et pour la même raison — cela dit quelque chose sur
                  la facture, pas sur son règlement. */}
              <CeQueLeClientEnAFait reception={receptions[f.id]} facture={visionneuseDeLaFacture(f)} />

              {/* **La banque a vu un virement pour cette facture : on le dit, et
                  les deux boutons restent** (sa B du 28 octobre 2026). */}
              <VuSurLaBanque v={virements[f.id]} />

              {/* **« Payé par » suit la saisie d'un règlement partiel** — sa
                  remarque du 26 octobre 2026 : il a noté une partie par
                  virement sans voir que le moyen se choisissait AU-DESSUS.
                  Ouverte, la saisie le prend avec elle (`SaisieDuReglement`) ;
                  fermée, il reste ici, avant « J'ai reçu le paiement ». Un
                  seul choix pour les deux boutons. */}
              {ouverte !== f.id && (
                <PayeParDeroulant moyen={moyenDe(f.id)} choisir={(m) => setMoyens((t) => ({ ...t, [f.id]: m }))} />
              )}
              {/* « J'ai reçu le paiement » solde d'un appui : l'avertissement
                  vient dès que les espèces sont choisies, avant l'appui. */}
              {ouverte !== f.id && especesAuDelaDuPlafond(moyenDe(f.id), Number(f.reste), f.paiements) && <PlafondDesEspeces marge="mt-3" />}

              {/* **Le bouton vert sur toute la largeur, « J'ai reçu une
                  partie » dessous** — sa planche du 25 octobre 2026, bouts
                  ronds retenus le 26 : une cible au pouce, la même place pour
                  chaque facture. */}
              <div className="mt-2.5 flex flex-col items-stretch gap-1">
                {/* Les suites visent les repères, jamais les mots : c'est le
                    libellé qui vient de changer, et il changera encore. */}
                <button
                  type="button"
                  data-atlas="solder-la-facture"
                  // Un virement qui ne paie qu'une partie ne solde pas d'un
                  // appui : il passe par « J'ai reçu une partie », déjà remplie.
                  disabled={enCours === f.id || virements[f.id]?.enUneFois === false}
                  onClick={() => solder(f.id)}
                  className="atlas-plein min-h-[56px] w-full rounded-full px-5 py-2 text-[17px] font-semibold disabled:opacity-40"
                  style={{ backgroundColor: colors.plein, color: colors.card }}
                >
                  {enCours === f.id ? "…" : "J'ai reçu le paiement"}
                </button>
                <button
                  type="button"
                  data-atlas="noter-un-reglement"
                  onClick={() => setOuverte(ouverte === f.id ? null : f.id)}
                  aria-expanded={ouverte === f.id}
                  className="min-h-[48px] px-2 py-2 text-[16px] font-semibold"
                  style={{ color: colors.rust }}
                >
                  J&apos;ai reçu une partie
                </button>
                {virements[f.id] && ouverte !== f.id && (
                  <p className="text-center text-[14.5px] leading-[1.45]" style={{ color: colors.inkSoft }}>
                    Date et montant de la banque déjà remplis.
                  </p>
                )}
              </div>

              {ouverte === f.id && (
                <SaisieDuReglement
                  facture={f}
                  virement={virements[f.id]}
                  moyen={moyenDe(f.id)}
                  choisirMoyen={(m) => setMoyens((t) => ({ ...t, [f.id]: m }))}
                  aujourdHui={aujourdHui}
                  onErreur={setErreur}
                  onFini={(virementRange) => {
                    setOuverte(null);
                    // Voir `solder` : seul le virement rangé attend qu'on le relise.
                    if (virementRange) router.refresh();
                  }}
                />
              )}

              {(f.paiements.length > 0 || f.retires.length > 0) && (
                <ul className="mt-2.5 flex flex-col gap-1.5">
                  {f.paiements.map((p) => (
                    <li key={p.id} className="flex items-center gap-2 text-[14px]" style={{ color: colors.inkSoft }}>
                      {/* **LA LIGNE ENREGISTRÉE PREND LA FORME DE LA SAISIE —
                          sa demande du 11 septembre 2026 :** *« donc :
                          11/09/2026, le montant qui vient d'être rentré »*, la
                          photo de la saisie à l'appui. Elle s'écrivait
                          « 300,00 € le 11/09 » : les deux mêmes choses, dans
                          l'autre sens et dans un autre format, juste sous les
                          cases qu'on venait de remplir. On relit ce qu'on a
                          tapé à la place où on l'a tapé.
                          L'étiquette de lecture d'écran, elle, garde la date en
                          toutes lettres — dite à voix haute, « 11/09 » ne
                          s'entend pas. */}
                      {/* **« ACOMPTE PAYÉ LE » — sa demande du 11 septembre 2026 :**
                          *« une fois l'acompte enregistré il faut marquer
                          acompte payé le »*. Un jour et un montant posés seuls
                          ne disent pas de quoi ils parlent : c'est la seule
                          ligne de la carte qui raconte un geste passé, et elle
                          se lisait comme une deuxième date d'émission.

                          **Et c'est toujours un acompte, ici.** Un règlement
                          qui solde fait sortir la facture de cet écran : ce qui
                          reste visible est forcément une part.

                          **Ce que la migration a SUPPOSÉ garde ses mots à
                          elle.** Ces règlements-là n'ont jamais été constatés :
                          ils existent pour que le relevé du trimestre passé ne
                          bouge pas. Les dire « payés » ferait passer une
                          supposition pour une observation. */}
                      <span className="flex-1 tabular-nums">
                        {p.origine === "reprise" ? "Supposé réglé le " : "Acompte payé le "}
                        {jourNumerique(p.date)}
                        {p.moyen && p.moyen !== "autre" ? ` par ${LIBELLES_MOYEN[p.moyen]}` : ""}
                      </span>
                      <span className="flex-none tabular-nums" style={{ color: colors.inkSoft }}>
                        {euros(p.montant)}
                      </span>
                      {p.factureDAcompte !== null ? (
                        <span className="h-9 w-9 flex-none" />
                      ) : (
                      <button
                        type="button"
                        aria-label={`Retirer le règlement de ${euros(p.montant)} du ${jourDeLettre(p.date)}`}
                        // **Le refus se MONTRE — 17 septembre 2026.** Il partait
                        // dans le vide : la ligne restait, rien n'apparaissait,
                        // et il réappuyait sur une croix qui ne faisait rien.
                        onClick={async () => {
                          setErreur(null);
                          try {
                            const r = await retirerPaiementAction(p.id);
                            if (!r.ok) return setErreur(r.raison);
                          } catch {
                            setErreur("Votre espace n’a pas répondu. Réessayez.");
                          }
                        }}
                        // 36 px : une cible isolée dans un rang serré, visée du pouce.
                        className="flex h-9 w-9 flex-none items-center justify-center text-[15px]"
                        style={{ color: colors.muted }}
                      >
                        ×
                      </button>
                      )}
                    </li>
                  ))}
                  {/* **LE RETRAIT LAISSE SA TRACE — sa planche du 26 septembre
                      2026 (`appli/retirer-un-acompte.html`, « la B »).** La
                      croix effaçait la ligne : un acompte de juillet retiré en
                      septembre faisait baisser un mois déjà déclaré, et rien ne
                      disait pourquoi. La ligne reste, barrée et datée ; aucun
                      total ne la compte plus (`reglements_retires`). */}
                  {f.retires.map((r) => (
                    <li
                      key={r.id}
                      data-atlas="reglement-retire"
                      className="flex items-center gap-2 text-[14px]"
                      style={{ color: colors.muted }}
                    >
                      <span className="flex-1 tabular-nums line-through">
                        Acompte du {jourCourt(r.date, aujourdHui)}, retiré le {jourCourt(r.retireLe, aujourdHui)}
                      </span>
                      <span className="flex-none tabular-nums line-through">{euros(r.montant)}</span>
                      <button
                        type="button"
                        data-atlas="remettre-le-reglement"
                        aria-label={`Remettre le règlement de ${euros(r.montant)} du ${jourDeLettre(r.date)}`}
                        onClick={async () => {
                          setErreur(null);
                          try {
                            const res = await remettrePaiementAction(r.id);
                            if (!res.ok) return setErreur(res.raison);
                          } catch {
                            setErreur("Votre espace n’a pas répondu. Réessayez.");
                          }
                        }}
                        className="min-h-[44px] flex-none pl-1.5 text-[14px]"
                        style={{ color: colors.or }}
                      >
                        Remettre
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
      {!toutes && factures.length > QUELQUES && (
        <button
          type="button"
          data-atlas="voir-toutes-en-attente"
          onClick={() => setToutes(true)}
          className="mt-2 block min-h-[44px] py-2 text-left text-[14px]"
          style={{ color: colors.or }}
        >
          Voir toutes les factures en attente ({factures.length})
        </button>
      )}
    </div>
  );
}

/**
 * Un acompte : une date, un montant. Rien de plus n'entre au calcul.
 *
 * **LA PLANCHE N° 1, choisie par lui le 11 septembre 2026** — deux cases, et
 * chacune porte son nom au-dessus (`appli/noter-un-reglement.html`). Elles
 * existaient déjà, nues : une date et un nombre posés côte à côte, sans un mot.
 * Le nom vivait dans `aria-label`, donc pour les lecteurs d'écran seulement —
 * invisible à l'œil, et c'est l'œil qui saisit.
 */
function SaisieDuReglement({
  facture,
  virement,
  moyen,
  choisirMoyen,
  aujourdHui,
  onErreur,
  onFini,
}: {
  facture: FactureAttendue;
  virement: VirementSurLaFacture | undefined;
  moyen: MoyenPropose;
  choisirMoyen: (m: MoyenPropose) => void;
  aujourdHui: string;
  onErreur: (m: string | null) => void;
  /** `virementRange` : le virement de la banque s'est rangé, et l'écran doit se relire. */
  onFini: (virementRange: boolean) => void;
}) {
  // **Ce que la banque a inscrit remplit la saisie** — sa B du 28 octobre
  // 2026 : la date et le montant du virement, qu'il n'a plus qu'à relire.
  const parLaBanque = virement && virement.jour >= facture.dateEmission ? virement : undefined;
  const montantDeLaBanque = parLaBanque ? parLaBanque.montantRecu.replace(".", ",") : "";
  const [date, setDate] = useState(
    parLaBanque ? parLaBanque.jour : aujourdHui < facture.dateEmission ? facture.dateEmission : aujourdHui
  );
  // **Sans virement, la case part VIDE — sa demande du 11 septembre 2026 :**
  // *« le montant doit être le chiffre qu'on a écrit »*. Elle arrivait remplie
  // du solde entier, si bien qu'il lisait un chiffre qu'il n'avait pas tapé.
  // Le montant de la banque, lui, est un chiffre lu, pas inventé.
  const [montant, setMontant] = useState(montantDeLaBanque);
  const [enCours, setEnCours] = useState(false);
  // Lu par la règle du serveur (`lireUnMontantTape`, vague 2 des doublons) :
  // sa copie ici grisait le bouton sur « 1 234,56 », que le serveur accepte.
  // Et ce qui se refuse (« -50 ») le dit sous la case, sa demande du
  // 17 décembre 2026 : le bouton s'éteignait sans un mot. Le bouton suit la
  // frappe ; la case quittée sur un refus reprend ce qu'elle portait, et la
  // phrase le dit (`useCaseQuiRefuse`).
  const lu = lireUnMontantTape(montant);
  const [refusDuMontant, setRefusDuMontant] = useState<string | null>(null);
  const caseMontant = useCaseQuiRefuse({ valeur: montant, poser: setMontant, lire: lireUnMontantTape, dire: setRefusDuMontant });
  const recu = lu.ok ? lu.montant : null;
  const rien = recu === null;

  return (
    // Un filet la sépare des deux boutons du dessus, comme sur sa planche.
    <div className="mt-3 flex flex-col gap-2 pt-3" style={{ boxShadow: `inset 0 1px 0 ${colors.line}` }}>
      <PayeParDeroulant moyen={moyen} choisir={choisirMoyen} />
      <div className="flex items-end gap-2">
        <label className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span
            className="text-[14px] font-semibold"
            style={{ color: colors.inkSoft }}
          >
            Payé le
          </span>
          {/* **LE JOUR S'ÉCRIT À LA FRANÇAISE, ET C'EST NOUS QUI L'ÉCRIVONS.**
              Payé le 11 septembre 2026 : sa capture montre « 09/11/2026 » pour
              un 11 septembre. Le champ natif se formate selon la LANGUE DU
              TÉLÉPHONE, pas selon la page — sur le sien, il rend l'ordre
              américain, et il lit novembre.
              Le champ reste natif : lui seul ouvre le rouleau de l'iPhone, et
              le remplacer par trois cases à taper serait un recul. Il est donc
              posé transparent PAR-DESSUS notre propre texte, qui, lui, passe
              par `jourNumerique` — la seule façon d'écrire une date dans ce
              dépôt. */}
          <span className="relative block rounded-[6px]" style={CASE}>
            <span
              aria-hidden
              className="flex items-center justify-between gap-2 px-3 py-2.5"
              style={{ color: colors.ink, fontSize: "16px" }}
            >
              <span className="tabular-nums">{jourNumerique(date)}</span>
              {/* Le calendrier que le champ natif dessinait lui-même : il est
                  redevenu invisible avec lui, et c'est la seule chose qui dit
                  que la case s'ouvre. Il montre une fonction, il ne décore pas
                  (`CLAUDE.md` §3). */}
              <svg width="15" height="16" viewBox="0 0 15 16" fill="none" stroke={colors.muted} strokeWidth="1.3">
                <rect x="1" y="2.5" width="13" height="12" rx="2" />
                <path d="M1 6.5h13M4.5 1v3M10.5 1v3" strokeLinecap="round" />
              </svg>
            </span>
            <input
              type="date"
              value={date}
              min={facture.dateEmission}
              onChange={(e) => setDate(e.target.value)}
              aria-label="Date du paiement"
              className="absolute inset-0 h-full w-full opacity-0"
              style={{ fontSize: "16px" }}
            />
          </span>
        </label>
        <label className="flex flex-none flex-col gap-1.5">
          <span
            className="text-[14px] font-semibold"
            style={{ color: colors.inkSoft }}
          >
            Montant reçu
          </span>
          <input
            {...caseMontant.caseProps}
            inputMode="decimal"
            placeholder="0,00"
            aria-label="Montant reçu, en euros"
            className="w-28 rounded-[6px] border-0 px-3 py-2.5 text-right outline-none"
            style={{ ...CASE, color: colors.ink, fontSize: "16px" }}
          />
        </label>
        <span className="pb-3 text-[13px]" style={{ color: colors.muted }}>
          €
        </span>
      </div>
      {refusDuMontant && (
        <p role="alert" className="m-0 text-[13px]" style={{ color: colors.alert }}>
          {refusDuMontant}
        </p>
      )}
      {especesAuDelaDuPlafond(moyen, recu === null ? null : Number(recu), facture.paiements) && <PlafondDesEspeces marge="" />}
      <button
        type="button"
        // Rien de tapé, rien à enregistrer : le refus se voit AVANT l'appui,
        // plutôt que de revenir en message une seconde plus tard.
        disabled={enCours || rien || caseMontant.vientDeRefuser}
        onClick={async () => {
          setEnCours(true);
          onErreur(null);
          try {
            // Rien de changé à ce que la banque a inscrit : c'est CE virement
            // qui se range, avec le moyen de la case, et la carte de
            // l'accueil reçoit sa réponse.
            const leVirement = parLaBanque && date === parLaBanque.jour && montant === montantDeLaBanque;
            const r = leVirement
              ? await confirmerVirementAction(parLaBanque.virementId, facture.id, moyen)
              : await noterPaiementAction(facture.id, date, montant, moyen);
            if (!r.ok) onErreur(r.raison);
            else onFini(Boolean(leVirement));
          } catch {
            // Voir `solder` plus haut : la panne de base revient en valeur.
            onErreur("Votre espace n’a pas répondu. Réessayez.");
          } finally {
            setEnCours(false);
          }
        }}
        // Un bouton creux sur toute la largeur, sa planche : « J'ai reçu le
        // paiement » reste le seul plein de la facture.
        className="mt-2 min-h-[56px] w-full rounded-full px-5 text-[17px] font-semibold"
        style={
          enCours || rien
            ? { backgroundColor: colors.line, color: colors.inkSoft }
            : { boxShadow: `inset 0 0 0 1.5px ${colors.line}`, color: colors.ink }
        }
      >
        Enregistrer ce règlement
      </button>
      {/* **SIX MOTS, CONTRE DIX-HUIT — sa demande du 11 septembre 2026 :**
          *« la phrase sous Enregistrer ce règlement est trop longue,
          synthétise-la, on comprend rien là »*. Elle expliquait le mécanisme de
          l'acompte ; il n'a pas besoin qu'on lui explique un acompte. Ce qui
          reste est la seule chose qu'il ne peut pas deviner : c'est la part
          REÇUE qui entre au relevé, pas la facture. */}
      <p className="text-[13.5px] leading-snug" style={{ color: colors.inkSoft }}>
        Seule la part reçue entre au relevé.
      </p>
    </div>
  );
}

/**
 * La trace de réception, sous la ligne de la facture.
 *
 * **Aucune décision ici :** la phrase entière — « Ouverte le 11/09 », « Réception
 * confirmée le 11/09 », « Pas encore ouverte. » — se décide dans
 * `src/lib/reception-facture.ts`, parce que le dossier du client la montre
 * aussi et que deux copies finissent toujours par diverger (`CLAUDE.md` §3).
 *
 * Aucun trait doré ici, contrairement à la planche : le liseré ne servait qu'à
 * montrer ce qui s'ajoutait. Sur l'écran, cette ligne est une ligne parmi les
 * autres.
 */
/**
 * Elle fait partie de la zone du client, donc elle ouvre la facture comme le
 * nom au-dessus. Hors de la tabulation : le clavier a déjà ce lien une fois.
 */
function CeQueLeClientEnAFait({ reception, facture }: { reception: ReceptionLisible | undefined; facture: string }) {
  if (!reception) return null;
  return (
    <Link href={facture} tabIndex={-1} className="block text-[14.5px] leading-[1.45]" style={{ color: colors.inkSoft }}>
      {reception.avant}
      {reception.date && <strong style={{ color: colors.ink }}>{reception.date}</strong>}
    </Link>
  );
}

/**
 * Une case à remplir, posée sur la plage de la facture : la couleur de la
 * plage, et un filet qui la dessine, comme le champ de sa planche. Sur le fond
 * crème de la page, sans plage, la case se fondait : « le mot virement n'est
 * pas dans un encadré » (28 octobre 2026).
 */
const CASE = { backgroundColor: colors.card, boxShadow: `inset 0 0 0 1px ${colors.lineSoft}` } as const;

/** Le format de tout le dépôt, espace des milliers comprise (`euros.ts`). */
function euros(montant: string): string {
  return enEuros(Number(montant || "0"));
}

/**
 * « Payé par » : le libellé est à nous, le déroulant natif est posé dessus,
 * transparent — comme « Payé le » juste en dessous, et pour la même raison :
 * lui seul ouvre la roue du téléphone.
 *
 * **Le mot à gauche, le choix à droite, sur une ligne** — sa planche du
 * 25 octobre 2026, retenue le 27 : posé au-dessus, « Payé par » prenait une
 * ligne de plus dans chaque facture, et la saisie d'une partie s'allongeait
 * d'autant.
 */
function PayeParDeroulant({ moyen, choisir }: { moyen: MoyenPropose; choisir: (m: MoyenPropose) => void }) {
  return (
    <label className="mt-3.5 grid grid-cols-[auto_1fr] items-center gap-3" data-atlas="paye-par">
      <span className="text-[14.5px] font-semibold" style={{ color: colors.inkSoft }}>
        Payé par
      </span>
      <span className="relative block rounded-[6px]" style={CASE}>
        <span
          aria-hidden
          className="flex min-h-[48px] items-center justify-between gap-2 px-3.5"
          style={{ color: colors.ink, fontSize: "16px" }}
        >
          <span>{moyenEnTete(moyen)}</span>
          <svg width="12" height="12" viewBox="0 0 20 20" fill="none">
            <path d="M5 8l5 5 5-5" stroke={colors.muted} strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </span>
        <select
          value={moyen}
          onChange={(e) => choisir(e.target.value as MoyenPropose)}
          aria-label="Moyen de paiement"
          data-atlas="moyen-du-reglement"
          className="absolute inset-0 h-full w-full opacity-0"
          style={{ fontSize: "16px" }}
        >
          {MOYENS_PROPOSES.map((m) => (
            <option key={m} value={m}>
              {moyenEnTete(m)}
            </option>
          ))}
        </select>
      </span>
    </label>
  );
}

/** Ce que la banque a vu pour cette facture, au-dessus de ses deux boutons. */
function VuSurLaBanque({ v }: { v: VirementSurLaFacture | undefined }) {
  if (!v) return null;
  return (
    <p data-atlas="virement-sur-la-facture" className="mt-2 text-[14px] leading-[1.45]" style={{ color: colors.orTexte }}>
      {v.vu} {v.raison}
    </p>
  );
}
