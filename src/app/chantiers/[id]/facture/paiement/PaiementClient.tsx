"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import IconeTrait, { type NomIcone } from "@/components/atlas/IconeTrait";
import PrimaryButton from "@/components/atlas/PrimaryButton";
import RubanGlissant, { CASE_DU_RUBAN } from "@/components/atlas/RubanGlissant";
import { colors, font } from "@/lib/design-tokens";
import { enEuros, enMontant } from "@/lib/euros";
import { especesAuDelaDuPlafond, LIBELLES_MOYEN, type MoyenDePaiement } from "@/lib/acomptes-facture";
import { lireUnMontantTape } from "@/lib/import-tarifs";
import { useCaseQuiRefuse } from "@/components/atlas/useCaseQuiRefuse";
import PlafondDesEspeces from "@/components/atlas/PlafondDesEspeces";
import { recuLePaiementAction } from "../actions";

const majuscule = (m: string) => m.charAt(0).toUpperCase() + m.slice(1);

/**
 * LE RUBAN « COMMENT » — sa planche du 2 novembre 2026, où il a répondu
 * *« la A »* entre la barre et la liste, après avoir écarté les cartes. Un seul
 * ruban, quatre cases, une icône au-dessus du mot ; la case prise se soulève et
 * son icône passe en or.
 *
 * Les quatre moyens qu'on choisissait déjà au déroulant (`MOYENS_PROPOSES`),
 * dans l'ordre de la planche. « autre » n'y est pas, comme avant : la base
 * l'accepte, mais c'est le nom d'un règlement sans moyen (« règlement »), et
 * aucun écran ne l'a jamais proposé au doigt.
 */
const RUBAN: readonly { moyen: MoyenDePaiement; icone: NomIcone }[] = [
  { moyen: "virement", icone: "banque" },
  { moyen: "cheque", icone: "crayon" },
  { moyen: "especes", icone: "euro" },
  { moyen: "carte", icone: "carte" },
];

/** Les rubriques de la planche : petites capitales, gris doux. */
const rubrique = "mb-2.5 block text-[13px] font-semibold uppercase";
const styleRubrique = { letterSpacing: "0.12em", color: colors.inkSoft } as const;

/**
 * Une case de saisie de la planche (`.case-doc`). Le liseré et l'anneau du
 * focus vivent dans la même propriété : posé en style, le liseré écraserait
 * l'anneau, que seule une classe sait poser au focus.
 */
const caseDoc =
  "block min-h-[52px] w-full rounded-[10px] border-0 px-[15px] py-[13px] text-[16px] outline-none " +
  "shadow-[inset_0_0_0_1.5px_var(--atlas-line)] focus:shadow-[inset_0_0_0_2px_var(--atlas-rust)]";

export default function PaiementClient({
  chantierId,
  factureId,
  reste,
  aujourdHui,
  dejaRecus,
}: {
  chantierId: string;
  factureId: string;
  reste: string;
  aujourdHui: string;
  /** Les règlements déjà notés : leurs espèces comptent dans le plafond. */
  dejaRecus: readonly { moyen: MoyenDePaiement | null; montant: string }[];
}) {
  const router = useRouter();
  const [moyen, setMoyen] = useState<MoyenDePaiement>("cheque");
  const [numero, setNumero] = useState("");
  const [date, setDate] = useState(aujourdHui);
  // Déjà rempli de ce qui reste, écrit comme un montant (« 2 026,40 ») : sa
  // planche, « le montant en grand, déjà rempli de ce qui reste ».
  const [montant, setMontant] = useState(enMontant(reste));
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);

  // « Tout le reste » et le plafond des espèces lisent le montant par la règle
  // du serveur (`lireUnMontantTape`) ; le texte tapé part tel quel, et le
  // serveur le lit pareil.
  const lecture = lireUnMontantTape(montant);
  const lu = lecture.ok ? lecture.montant : null;
  const toutLeReste = lu !== null && Number(lu) === Number(reste);
  // **Sa réponse du 18 décembre 2026 :** *« Oui un nombre négatif ne doit pas
  // passer »*. « -50 » quitté restait écrit, et ne se refusait qu'à l'appui,
  // par la phrase d'une case vide. Quitté, il se dit à la place de l'erreur,
  // et la case reprend ce qu'elle portait en y entrant (`useCaseQuiRefuse`).
  const caseMontant = useCaseQuiRefuse({ valeur: montant, poser: setMontant, lire: lireUnMontantTape, dire: setErreur });
  const rang = Math.max(0, RUBAN.findIndex((r) => r.moyen === moyen));

  async function noter() {
    setEnCours(true);
    setErreur(null);
    // Le refus (montant qui dépasse, date d'avant la facture) vient de la règle
    // du serveur, `refusDuPaiement` : l'écran ne la recopie pas.
    const r = await recuLePaiementAction(factureId, {
      date,
      montant,
      moyen,
      numero: moyen === "cheque" ? numero : null,
    });
    if (!r.succes) {
      setErreur(r.erreur);
      setEnCours(false);
      return;
    }
    // **Retour à Terminés, devant sa case** — sa demande du 25 septembre 2026 :
    // *« une fois validé, on quitte la page de la facture et on retourne sur
    // Terminés »*. La planche ramenait à la facture ; c'est lui qui tranche.
    router.push(`/termines?chantier=${chantierId}`);
  }

  return (
    <div className="px-[22px] pb-10 pt-5" data-atlas="paiement-saisie">
      <p id="paiement-comment" className={rubrique} style={styleRubrique}>
        Comment
      </p>
      <RubanGlissant nombre={RUBAN.length} rang={rang} aria-labelledby="paiement-comment" repere="paiement-moyen">
        {RUBAN.map(({ moyen: m, icone }) => {
          const pris = m === moyen;
          return (
            <button
              key={m}
              type="button"
              aria-pressed={pris}
              onClick={() => setMoyen(m)}
              className={`${CASE_DU_RUBAN} flex min-h-[74px] flex-col items-center justify-center gap-[5px] text-[13.5px] font-semibold transition-colors duration-200 motion-reduce:transition-none`}
              style={{ color: pris ? colors.ink : colors.inkSoft }}
              data-atlas={`paiement-moyen-${m}`}
            >
              <span className="transition-colors duration-200 motion-reduce:transition-none" style={{ color: pris ? colors.or : undefined }}>
                <IconeTrait nom={icone} taille={22} />
              </span>
              {majuscule(LIBELLES_MOYEN[m])}
            </button>
          );
        })}
      </RubanGlissant>

      {moyen === "cheque" && (
        <div className="mt-4">
          <label htmlFor="numero-cheque" className={rubrique} style={styleRubrique}>
            N° de chèque
          </label>
          <input
            id="numero-cheque"
            inputMode="numeric"
            autoComplete="off"
            placeholder="Facultatif"
            value={numero}
            onChange={(e) => setNumero(e.target.value)}
            className={caseDoc}
            style={{ backgroundColor: colors.card, color: colors.ink }}
            data-atlas="paiement-numero"
          />
        </div>
      )}

      <div className="mt-4">
        <label htmlFor="date-paiement" className={rubrique} style={styleRubrique}>
          Le
        </label>
        <input
          id="date-paiement"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className={caseDoc}
          style={{ backgroundColor: colors.card, color: colors.ink }}
        />
      </div>

      <div className="mt-4">
        <label htmlFor="montant-paiement" className={rubrique} style={styleRubrique}>
          Combien
        </label>
        {/* La grande case des feuilles du devis (planche) : serif 40, le « € »
            à droite, le pavé de chiffres, au lieu de la petite case d'avant. */}
        <div
          className="flex h-[68px] items-baseline justify-end gap-2 rounded-[14px] px-[18px] shadow-[inset_0_0_0_1.5px_var(--atlas-line)] focus-within:shadow-[inset_0_0_0_2px_var(--atlas-rust)]"
          style={{ backgroundColor: colors.card }}
        >
          <input
            id="montant-paiement"
            inputMode="decimal"
            autoComplete="off"
            {...caseMontant.caseProps}
            className="h-full min-w-0 flex-1 border-0 bg-transparent text-right outline-none"
            style={{ fontFamily: font.display, fontSize: 40, lineHeight: "68px", color: colors.ink, fontVariantNumeric: "tabular-nums lining-nums" }}
            data-atlas="paiement-montant"
          />
          <span aria-hidden="true" style={{ fontFamily: font.display, fontSize: 26, lineHeight: 1, color: colors.inkSoft }}>
            €
          </span>
        </div>
        <button
          type="button"
          aria-pressed={toutLeReste}
          onClick={() => {
            // Le reste dû remplace ce qui avait été refusé : la phrase du
            // refus ne parle plus de ce que la case montre.
            setErreur(null);
            setMontant(enMontant(reste));
          }}
          className="mt-2 inline-flex min-h-[44px] items-center rounded-full px-4 text-[14.5px] font-semibold active:scale-[0.98]"
          style={{ color: colors.ink, boxShadow: toutLeReste ? `inset 0 0 0 2px ${colors.ink}` : `inset 0 0 0 1.5px ${colors.line}` }}
          data-atlas="paiement-tout-le-reste"
        >
          Tout le reste, {enEuros(reste)}
        </button>
      </div>

      {especesAuDelaDuPlafond(moyen, lu === null ? null : Number(lu), dejaRecus) && <PlafondDesEspeces />}

      {erreur && (
        <p className="mt-4 text-center text-[13.5px]" style={{ color: colors.alert }} role="alert">
          {erreur}
        </p>
      )}
      <div className="mt-7">
        <PrimaryButton pleineLargeur onClick={noter} disabled={enCours || caseMontant.vientDeRefuser} repere="paiement-noter">
          C&apos;est noté
        </PrimaryButton>
      </div>
    </div>
  );
}
