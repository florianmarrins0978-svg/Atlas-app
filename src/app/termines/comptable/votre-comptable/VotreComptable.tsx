"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { colors, font, surPlein } from "@/lib/design-tokens";
import { ACCES_COMPTABLES_MAX } from "@/lib/acces-comptable";
import Icone, { type NomIcone } from "@/components/atlas/IconeTrait";
import LigneReglage, { styleValeurReglage } from "@/components/atlas/reglages/LigneReglage";
import BottomSheet from "@/components/atlas/BottomSheet";
import CarteChoix from "@/components/atlas/reglages/CarteChoix";
import DemanderPreuve from "@/components/atlas/DemanderPreuve";
import { inviterUnComptableAction, reglerCeQueLeComptableVoitAction, renvoyerLInvitationAction, retirerUnComptableAction } from "./actions";

/**
 * L'ÉCRAN « VOTRE COMPTABLE » : ce que la page a lu, et les trois gestes.
 *
 * Il ne décide de rien : l'état d'une personne (vert, ambre) vient de
 * `etatDeLaPersonne`, la phrase de tête de `situationDesAcces`, et chaque refus
 * du serveur, tel quel.
 *
 * **Inviter demande une preuve récente** : le serveur le dit, la feuille du mot
 * de passe s'ouvre, et l'invitation repart toute seule une fois la preuve
 * posée, avec ce qu'il avait tapé.
 */

export type PersonneALEcran = { id: string; nom: string; email: string; ton: "vert" | "ambre"; texte: string; ouvert: boolean };
export type LigneDuJournal = { fichier: string; qui: string };

const rubrique = "mx-6 mt-7 text-[13px] font-semibold uppercase tracking-[0.14em]";

/** Ce que l'accès ouvre : le dossier en cours seulement quand il le laisse voir. */
function ceQueLAccesOuvre(voitEnCours: boolean): { oui: boolean; texte: string }[] {
  return [
    { oui: true, texte: "Vos dossiers arrêtés, en PDF, Excel et FEC" },
    ...(voitEnCours ? [{ oui: true, texte: "Votre dossier en cours, à regarder" }] : []),
    { oui: false, texte: "Ni vos devis, ni vos chantiers, ni vos fiches clients" },
    { oui: false, texte: "Rien ne se modifie, rien ne s’envoie" },
  ];
}

export default function VotreComptable({ personnes, journal, voitEnCours }: { personnes: PersonneALEcran[]; journal: LigneDuJournal[]; voitEnCours: boolean }) {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  const [email, setEmail] = useState("");
  const [nom, setNom] = useState("");
  const [refus, setRefus] = useState<string | null>(null);
  const [preuve, setPreuve] = useState<string | null>(null);
  const [autre, setAutre] = useState(false);
  const [aRetirer, setARetirer] = useState<PersonneALEcran | null>(null);
  const [note, setNote] = useState<{ texte: string; ok: boolean } | null>(null);

  // Chaque geste efface la phrase du précédent : laissée là pendant qu'il
  // retire un accès, « Votre comptable voit aussi le dossier en cours. » se
  // lirait comme la réponse au retrait.
  function inviter() {
    setRefus(null);
    setNote(null);
    demarrer(async () => {
      const r = await inviterUnComptableAction({ email, nom });
      if (r.ok) {
        setEmail("");
        setNom("");
        setAutre(false);
        setNote({ texte: r.message, ok: true });
        router.refresh();
      } else if (r.preuveExigee) {
        setPreuve(r.message);
      } else {
        setRefus(r.message);
      }
    });
  }

  function renvoyer(p: PersonneALEcran) {
    setNote(null);
    demarrer(async () => {
      const r = await renvoyerLInvitationAction(p.id);
      setNote({ texte: r.message, ok: r.ok });
    });
  }

  function regler(enCours: boolean) {
    if (enCours === voitEnCours) return;
    setNote(null);
    demarrer(async () => {
      const r = await reglerCeQueLeComptableVoitAction(enCours);
      setNote({ texte: r.message, ok: r.ok });
      if (r.ok) router.refresh();
    });
  }

  function retirer(p: PersonneALEcran) {
    setARetirer(null);
    setNote(null);
    demarrer(async () => {
      const r = await retirerUnComptableAction(p.id);
      // Une invitation jamais ouverte s'ANNULE : personne n'est entré, la phrase
      // de l'accès coupé mentirait.
      setNote({ texte: r.ok && !p.ouvert ? "Invitation annulée." : r.message, ok: r.ok });
      if (r.ok) router.refresh();
    });
  }

  const formulaire = (
    <Invitation email={email} nom={nom} refus={refus} enCours={enCours} onEmail={setEmail} onNom={setNom} onInviter={inviter} />
  );

  return (
    <>
      {note && (
        <p
          role="status"
          className="mx-6 mt-4 rounded-[6px] px-4 py-3 text-[14.5px] font-semibold leading-[1.45]"
          style={note.ok ? { backgroundColor: colors.carteVertFond, color: colors.carteVertTexte } : { backgroundColor: colors.carteRougeFond, color: colors.carteRougeTexte }}
          data-atlas="note-acces"
        >
          {note.texte}
        </p>
      )}

      {personnes.length === 0 ? (
        <>
          <section className="mx-[22px] mt-6" data-atlas="inviter">
            {formulaire}
          </section>
          <h2 className={rubrique} style={{ color: colors.inkSoft, fontFamily: font.body }}>
            Ce que l’accès ouvre
          </h2>
          <ul className="mx-[22px] mt-2.5 rounded-[6px] px-[18px] py-1.5" style={{ backgroundColor: colors.card }} data-atlas="ce-que-l-acces-ouvre">
            {ceQueLAccesOuvre(voitEnCours).map((l) => (
              <li key={l.texte} className="flex min-h-[48px] items-center gap-3 py-1.5 text-[15.5px] leading-[1.4]">
                <span className="flex-none" style={{ color: l.oui ? colors.montantEntree : colors.montantSortie }}>
                  <Icone nom={l.oui ? "coche" : "croix"} taille={19} epaisseur={2} />
                </span>
                {l.texte}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <>
          <ul className="mx-[22px] mt-6 rounded-[6px] px-[18px]" style={{ backgroundColor: colors.card }} data-atlas="personnes">
            {personnes.map((p, i) => (
              <li key={p.id} style={i ? { borderTop: `1px solid ${colors.line}` } : undefined} data-atlas="personne">
                <div className="flex min-h-[64px] items-center gap-3.5 pt-2">
                  <RondIcone nom="personne" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[18px] leading-[1.25]" style={{ fontFamily: font.display }}>
                      {p.nom}
                    </span>
                    <span className="mt-0.5 block truncate text-[14px]" style={{ color: colors.inkSoft }}>
                      {p.email}
                    </span>
                  </span>
                </div>
                <span
                  className="mt-1 inline-flex min-h-[28px] items-center gap-[7px] rounded-[14px] px-[11px] text-[13.5px] font-semibold"
                  style={p.ton === "vert" ? { backgroundColor: colors.carteVertFond, color: colors.carteVertTexte } : { backgroundColor: colors.carteAmbreFond, color: colors.carteAmbreTexte }}
                  data-atlas={`etat-${p.ton}`}
                >
                  <span aria-hidden className="h-[7px] w-[7px] flex-none rounded-full" style={{ backgroundColor: "currentColor" }} />
                  {p.texte}
                </span>
                <div className="flex gap-3 pb-1.5">
                  {!p.ouvert && (
                    <BoutonTexte couleur={colors.or} inerte={enCours} onClick={() => renvoyer(p)} dataAtlas="renvoyer">
                      Renvoyer
                    </BoutonTexte>
                  )}
                  <BoutonTexte couleur={colors.alert} inerte={enCours} onClick={() => (p.ouvert ? setARetirer(p) : retirer(p))} dataAtlas="retirer">
                    {p.ouvert ? "Retirer l’accès" : "Annuler l’invitation"}
                  </BoutonTexte>
                </div>
              </li>
            ))}
          </ul>
          {personnes.length < ACCES_COMPTABLES_MAX && (
            <button
              type="button"
              onClick={() => {
                setRefus(null);
                setAutre(true);
              }}
              className="mx-[22px] mt-4 flex min-h-[52px] w-[calc(100%-44px)] items-center justify-center rounded-full text-[16px] font-semibold"
              style={{ boxShadow: `inset 0 0 0 1.5px ${colors.line}`, color: colors.ink }}
              data-atlas="inviter-une-autre"
            >
              Inviter une autre personne
            </button>
          )}
        </>
      )}

      <h2 className={rubrique} style={{ color: colors.inkSoft, fontFamily: font.body }}>
        Ce que votre comptable voit
      </h2>
      <div className="mx-[22px] mt-2.5 grid grid-cols-2 gap-2.5" data-atlas="ce-que-votre-comptable-voit">
        <CarteChoix pris={voitEnCours} onChoix={() => regler(true)} titre="Tout, au fil des jours" detail="Le dossier en cours aussi, en lecture." dataAtlas="voit-au-fil-des-jours" />
        <CarteChoix pris={!voitEnCours} onChoix={() => regler(false)} titre="Les dossiers arrêtés seulement" detail="Rien avant que vous arrêtiez le dossier." dataAtlas="voit-les-arretes" />
      </div>

      {personnes.some((p) => p.ouvert) && (
        <>
          <h2 className={rubrique} style={{ color: colors.inkSoft, fontFamily: font.body }}>
            Ce qui a été téléchargé
          </h2>
          <ul className="mx-[22px] mt-2.5 rounded-[6px] px-[18px]" style={{ backgroundColor: colors.card }} data-atlas="journal">
            {journal.length === 0 ? (
              <li className="py-4 text-[15px]" style={{ color: colors.inkSoft }}>
                Rien pour l’instant.
              </li>
            ) : (
              journal.map((j, i) => (
                <li key={`${j.fichier}-${i}`} className="flex min-h-[60px] items-center gap-3.5 py-2" style={i ? { borderTop: `1px solid ${colors.line}` } : undefined}>
                  <RondIcone nom="telecharger" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15.5px] leading-[1.35]" style={{ wordBreak: "break-word" }}>
                      {j.fichier}
                    </span>
                    <span className="mt-0.5 block text-[14px]" style={{ color: colors.inkSoft }}>
                      {j.qui}
                    </span>
                  </span>
                </li>
              ))
            )}
          </ul>
        </>
      )}

      <BottomSheet open={autre} onBackdropClick={() => setAutre(false)}>
        <h2 className="mb-4 text-[24px] leading-[1.2]" style={{ fontFamily: font.display }}>
          Inviter une autre personne
        </h2>
        {formulaire}
      </BottomSheet>

      <BottomSheet open={aRetirer !== null} onBackdropClick={() => setARetirer(null)}>
        <h2 className="text-[24px] leading-[1.2]" style={{ fontFamily: font.display }}>
          Retirer l’accès de {aRetirer?.nom} ?
        </h2>
        <p className="mt-2 text-[15.5px] leading-[1.5]" style={{ color: colors.inkSoft }}>
          Plus rien ne s’ouvre pour cette personne, tout de suite. Ce qu’elle a déjà téléchargé reste chez elle.
        </p>
        <button
          type="button"
          onClick={() => aRetirer && retirer(aRetirer)}
          className="atlas-plein mt-6 flex min-h-[56px] w-full items-center justify-center rounded-full text-[17px] font-semibold"
          style={{ backgroundColor: colors.plein, color: surPlein }}
          data-atlas="retirer-oui"
        >
          Retirer l’accès
        </button>
        <button type="button" onClick={() => setARetirer(null)} className="mt-2 flex min-h-[48px] w-full items-center justify-center text-[16px] font-semibold" style={{ color: colors.or }}>
          Garder
        </button>
      </BottomSheet>

      <DemanderPreuve
        ouvert={preuve !== null}
        motif={preuve ?? ""}
        onAbandon={() => setPreuve(null)}
        onProuve={() => {
          setPreuve(null);
          inviter();
        }}
      />
    </>
  );
}

/** Son e-mail, son nom, et le seul bouton plein : la même saisie sur l'écran vide et dans la feuille. */
function Invitation({
  email,
  nom,
  refus,
  enCours,
  onEmail,
  onNom,
  onInviter,
}: {
  email: string;
  nom: string;
  refus: string | null;
  enCours: boolean;
  onEmail: (v: string) => void;
  onNom: (v: string) => void;
  onInviter: () => void;
}) {
  const idEmail = useId();
  const idNom = useId();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onInviter();
      }}
    >
      <div className="overflow-hidden rounded-[6px] px-[18px]" style={{ backgroundColor: colors.card }}>
        <LigneReglage libelle="Son e-mail" htmlFor={idEmail}>
          <input
            id={idEmail}
            style={{ ...styleValeurReglage, caretColor: colors.or }}
            type="email"
            inputMode="email"
            autoComplete="off"
            placeholder="nom@cabinet.fr"
            value={email}
            onChange={(e) => onEmail(e.target.value)}
            data-atlas="invite-email"
          />
        </LigneReglage>
        <LigneReglage libelle="Son nom" htmlFor={idNom}>
          <input
            id={idNom}
            style={{ ...styleValeurReglage, caretColor: colors.or }}
            autoComplete="off"
            placeholder="Prénom Nom"
            value={nom}
            onChange={(e) => onNom(e.target.value)}
            data-atlas="invite-nom"
          />
        </LigneReglage>
      </div>
      {refus && (
        <p className="mt-3 text-[14px] leading-[1.45]" style={{ color: colors.alert }} role="alert" data-atlas="invite-refus">
          {refus}
        </p>
      )}
      <button
        type="submit"
        disabled={enCours}
        className="atlas-plein mt-5 flex min-h-[56px] w-full items-center justify-center rounded-full text-[17px] font-semibold"
        style={{ backgroundColor: colors.plein, color: surPlein, opacity: enCours ? 0.6 : 1 }}
        data-atlas="inviter-bouton"
      >
        {enCours ? "Un instant…" : "Inviter"}
      </button>
    </form>
  );
}

function RondIcone({ nom }: { nom: NomIcone }) {
  return (
    <span className="inline-flex h-11 w-11 flex-none items-center justify-center rounded-full" style={{ boxShadow: `inset 0 0 0 1px ${colors.line}`, color: colors.or }}>
      <Icone nom={nom} taille={21} />
    </span>
  );
}

function BoutonTexte({
  children,
  couleur,
  inerte,
  onClick,
  dataAtlas,
}: {
  children: React.ReactNode;
  couleur: string;
  inerte: boolean;
  onClick: () => void;
  dataAtlas: string;
}) {
  return (
    <button type="button" disabled={inerte} onClick={onClick} className="inline-flex min-h-[48px] items-center px-1 text-[16px] font-semibold" style={{ color: couleur, opacity: inerte ? 0.6 : 1 }} data-atlas={dataAtlas}>
      {children}
    </button>
  );
}
