"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import BottomSheet from "@/components/atlas/BottomSheet";
import PrimaryButton from "@/components/atlas/PrimaryButton";
import Paquet from "@/components/atlas/reglages/Paquet";
import IconeTrait from "@/components/atlas/IconeTrait";
import { colors, font } from "@/lib/design-tokens";
import { COULEUR_CATEGORIE } from "@/lib/couleurs-comptable";
import {
  CLES_COMPTA,
  FAMILLES,
  NOM_FAMILLE,
  avisSurLeNumero,
  compteSuggere,
  couleurDe,
  familleDe,
  intituleDuCompte,
  lireNumeroDeCompte,
  nomCategorie,
  numeroDuCompte,
  raisonDu,
  type CleCompta,
  type NumerosChoisis,
  type Situation,
} from "@/lib/categories-comptables";
import { decoderTexte } from "@/lib/decoder-texte";
import { combienDeComptes, lireLesComptesDuFec, rapprocher, type Rapprochement } from "@/lib/numeros-du-comptable";
import { poserNumeroAction, rendreLesNumerosAction, reprendreLesNumerosAction } from "./actions";

/**
 * La liste des numéros, par familles, et la feuille qui en change un.
 *
 * La saisie se relit avec la MÊME règle que le serveur (`lireNumeroDeCompte`) :
 * l'écran dit le refus avant l'appui, le serveur le redit s'il passe quand même.
 */
export default function NumerosDeCompte({ patron, situation, choisis }: { patron: boolean; situation: Situation; choisis: NumerosChoisis }) {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  const [ouverte, setOuverte] = useState<CleCompta | null>(null);
  const [saisie, setSaisie] = useState("");
  const [refus, setRefus] = useState<string | null>(null);
  const [dit, setDit] = useState<string | null>(null);

  const changes = CLES_COMPTA.filter((c) => choisis[c] !== undefined);

  // Le FEC de son comptable : lu dans le téléphone, rien ne part avant « Prendre ces numéros ».
  const fichier = useRef<HTMLInputElement>(null);
  const [fec, setFec] = useState<Rapprochement | null>(null);
  const [choix, setChoix] = useState<Partial<Record<CleCompta, string>>>({});
  const [refusFec, setRefusFec] = useState<string | null>(null);

  async function lireLeFec(f: File | undefined) {
    if (!f) return;
    setDit(null);
    const lu = lireLesComptesDuFec(decoderTexte(new Uint8Array(await f.arrayBuffer())));
    if (!lu.ok) {
      setDit(lu.raison);
      return;
    }
    const r = rapprocher(lu.comptes, situation, choisis);
    if (r.repris.length === 0 && r.aChoisir.length === 0) {
      setDit("Son fichier ne change aucun numéro : ce sont déjà les siens, ou il n'emploie pas ces comptes.");
      return;
    }
    setChoix({});
    setRefusFec(null);
    setFec(r);
  }
  function prendreLesNumeros() {
    if (!fec) return;
    if (fec.aChoisir.some((a) => !choix[a.cle])) {
      setRefusFec(`Choisissez d'abord le compte ${fec.aChoisir.filter((a) => !choix[a.cle]).map((a) => `de « ${nomCategorie(a.cle)} »`).join(" et ")}.`);
      return;
    }
    const numeros: Record<string, string> = { ...choix } as Record<string, string>;
    for (const r of fec.repris) numeros[r.cle] = r.numero;
    demarrer(async () => {
      const r = await reprendreLesNumerosAction(numeros);
      if (!r.ok) {
        setRefusFec(r.raison);
        return;
      }
      setFec(null);
      const n = Object.keys(numeros).length;
      setDit(`${n === 1 ? "Un numéro repris" : `${n} numéros repris`} de son fichier, dans le PDF, l'Excel et le FEC.`);
      router.refresh();
    });
  }

  function ouvrir(cle: CleCompta) {
    setOuverte(cle);
    setSaisie(numeroDuCompte(cle, situation, choisis));
    setRefus(null);
  }
  function enregistrer(valeur: string | null) {
    if (!ouverte) return;
    const cle = ouverte;
    if (valeur !== null) {
      const lu = lireNumeroDeCompte(valeur);
      if (!lu.ok) {
        setRefus(lu.raison);
        return;
      }
    }
    demarrer(async () => {
      const r = await poserNumeroAction(cle, valeur);
      if (!r.ok) {
        setRefus(r.raison);
        return;
      }
      setOuverte(null);
      setDit(`${nomCategorie(cle)} : ${r.numero ?? compteSuggere(cle, situation)}, repris dans le PDF, l'Excel et le FEC.`);
      router.refresh();
    });
  }
  function toutRendre() {
    demarrer(async () => {
      const r = await rendreLesNumerosAction();
      if (!r.ok) {
        setDit(r.raison);
        return;
      }
      setDit("Les numéros proposés sont revenus.");
      router.refresh();
    });
  }

  const lu = ouverte ? lireNumeroDeCompte(saisie) : null;
  const intitule = ouverte && lu?.ok ? (intituleDuCompte(lu.numero) ?? "Absent de la liste de Cause : un numéro du plan de votre comptable.") : null;
  const avis = ouverte && lu?.ok ? avisSurLeNumero(ouverte, lu.numero, situation) : null;

  return (
    <>
      <p className="mx-[22px] mt-1 text-[15.5px] leading-[1.45]" style={{ color: colors.inkSoft }} data-atlas="comptes-situation">
        {changes.length === 0
          ? "Les mêmes dans le PDF, l'Excel et le FEC."
          : `${changes.length === 1 ? "Un numéro changé" : `${changes.length} numéros changés`}, repris dans le PDF, l'Excel et le FEC.`}
      </p>
      {patron && (
        <>
          <button
            type="button"
            onClick={() => fichier.current?.click()}
            className="mx-[22px] mt-4 flex w-[calc(100%-44px)] items-center gap-3.5 rounded-[6px] px-[18px] py-4 text-left"
            style={{ backgroundColor: colors.card }}
            data-atlas="reprendre-du-comptable"
          >
            <span aria-hidden="true" className="grid h-10 w-10 flex-none place-items-center rounded-[12px]" style={{ backgroundColor: colors.carteAmbreFond, color: colors.carteAmbreTexte }}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                <path d="M7 3.5h7l4 4v13H7z" />
                <path d="M14 3.5v4h4M9.5 12.5h6M9.5 16h4" />
              </svg>
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[17px] leading-[1.3]" style={{ fontFamily: font.display }}>
                Reprendre ceux de mon comptable
              </span>
              <span className="mt-[5px] block text-[15px] leading-[1.4]" style={{ color: colors.inkSoft }}>
                Depuis son FEC, un fichier qu&apos;il sort en un clic.
              </span>
            </span>
          </button>
          <input
            ref={fichier}
            type="file"
            accept=".txt,.csv,.fec,text/plain,text/csv,text/tab-separated-values"
            className="hidden"
            onChange={(e) => {
              void lireLeFec(e.target.files?.[0]);
              e.target.value = "";
            }}
            data-atlas="fichier-du-comptable"
          />
        </>
      )}
      {dit && (
        <p className="mx-[22px] mt-3 text-[15px] font-semibold" style={{ color: colors.ink }} role="status" data-atlas="comptes-dit">
          {dit}
        </p>
      )}

      {FAMILLES.map((famille) => {
        const cles = CLES_COMPTA.filter((c) => familleDe(c) === famille);
        return (
          <Paquet key={famille} titre={NOM_FAMILLE[famille]} dataAtlas={`comptes-${famille}`}>
            <ul>
              {cles.map((cle, i) => {
                const numero = numeroDuCompte(cle, situation, choisis);
                const change = choisis[cle] !== undefined;
                const contenu = (
                  <>
                    <i className="inline-block h-2.5 w-2.5 flex-none rounded-full" style={{ backgroundColor: COULEUR_CATEGORIE[couleurDe(cle)] }} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[17px] leading-[1.3]" style={{ fontFamily: font.display }}>
                        {nomCategorie(cle)}
                      </span>
                      {change && (
                        <span className="mt-0.5 block text-[14px]" style={{ color: colors.inkSoft }}>
                          Proposé : {compteSuggere(cle, situation)}
                        </span>
                      )}
                    </span>
                    <span className="flex-none text-[17px] font-bold tabular-nums" style={{ color: colors.orTexte }} data-atlas="numero-du-compte">
                      {numero}
                    </span>
                    {patron && <IconeTrait nom="suivant" taille={18} />}
                  </>
                );
                return (
                  <li key={cle} style={i > 0 ? { boxShadow: `inset 0 1px 0 ${colors.line}` } : undefined}>
                    {patron ? (
                      <button type="button" onClick={() => ouvrir(cle)} className="flex min-h-[56px] w-full items-center gap-3 py-2.5 text-left" data-atlas={`compte-${cle}`}>
                        {contenu}
                      </button>
                    ) : (
                      <div className="flex min-h-[56px] items-center gap-3 py-2.5" data-atlas={`compte-${cle}`}>
                        {contenu}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </Paquet>
        );
      })}

      {patron && changes.length > 0 && (
        <div className="mx-[22px] mt-6">
          <button type="button" disabled={enCours} onClick={toutRendre} className="min-h-[48px] text-[15.5px] font-semibold" style={{ color: colors.orTexte }} data-atlas="rendre-les-numeros">
            Revenir aux numéros proposés
          </button>
        </div>
      )}

      <BottomSheet open={fec !== null} onBackdropClick={() => setFec(null)}>
        {fec && (
          <div data-atlas="feuille-du-comptable">
            <h2 className="text-[26px] leading-[1.15]" style={{ fontFamily: font.display }}>
              Le FEC de votre comptable
            </h2>
            <p className="mt-2 text-[15px] leading-[1.45]" style={{ color: colors.inkSoft }}>
              {fec.repris.length === 1 ? "Un numéro repris" : `${fec.repris.length} numéros repris`}
              {fec.aChoisir.length > 0 ? `, ${fec.aChoisir.length} à choisir` : ""}. Les autres restent ceux de Cause : son fichier ne les emploie pas.
            </p>
            {fec.aChoisir.length > 0 && (
              <>
                <p className="mt-5 text-[13px] font-semibold uppercase tracking-[0.12em]" style={{ color: colors.or }}>
                  À choisir
                </p>
                {fec.aChoisir.map((a) => (
                  <div key={a.cle} className="mt-2 rounded-lg px-4 py-3" style={{ backgroundColor: colors.card }} data-atlas={`a-choisir-${a.cle}`}>
                    <p className="text-[16px]" style={{ fontFamily: font.display }}>
                      {nomCategorie(a.cle)}
                    </p>
                    <p className="mt-0.5 text-[13.5px]" style={{ color: colors.inkSoft }}>
                      {combienDeComptes(a.choix.length)} sous {a.racine} dans son fichier.
                    </p>
                    <div className="mt-2.5 flex flex-col gap-1.5">
                      {a.choix.map((c) => {
                        const oui = choix[a.cle] === c.numero;
                        return (
                          <button
                            key={c.numero}
                            type="button"
                            aria-pressed={oui}
                            onClick={() => {
                              setChoix((avant) => ({ ...avant, [a.cle]: c.numero }));
                              setRefusFec(null);
                            }}
                            className="min-h-10 rounded-full px-[13px] py-2 text-left text-[13.5px] leading-[1.3]"
                            style={{
                              backgroundColor: oui ? colors.ink : "transparent",
                              color: oui ? colors.cream : colors.inkSoft,
                              border: `1px solid ${oui ? colors.ink : colors.line}`,
                            }}
                            data-atlas={`choix-${a.cle}-${c.numero}`}
                          >
                            <b className="tabular-nums">{c.numero}</b> {c.intitule}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </>
            )}
            {fec.repris.length > 0 && (
              <>
                <p className="mt-5 text-[13px] font-semibold uppercase tracking-[0.12em]" style={{ color: colors.or }}>
                  Repris
                </p>
                <ul className="mt-1 rounded-lg px-4" style={{ backgroundColor: colors.card }}>
                  {fec.repris.map((r, i) => (
                    <li key={r.cle} className="flex items-center gap-3 py-2.5" style={i > 0 ? { boxShadow: `inset 0 1px 0 ${colors.line}` } : undefined} data-atlas={`repris-${r.cle}`}>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[16px] leading-[1.3]" style={{ fontFamily: font.display }}>
                          {nomCategorie(r.cle)}
                        </span>
                        {r.intitule && (
                          <span className="mt-0.5 block text-[13.5px]" style={{ color: colors.inkSoft }}>
                            {r.intitule}
                          </span>
                        )}
                      </span>
                      <span className="flex-none text-[16px] font-bold tabular-nums" style={{ color: colors.orTexte }}>
                        {r.numero}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {refusFec && (
              <p role="alert" className="mt-3 text-[15px] font-semibold" style={{ color: colors.alert }}>
                {refusFec}
              </p>
            )}
            <div className="mt-5 grid gap-1">
              <PrimaryButton pleineLargeur disabled={enCours} onClick={prendreLesNumeros} repere="prendre-les-numeros">
                Prendre ces numéros
              </PrimaryButton>
              <button type="button" disabled={enCours} onClick={() => setFec(null)} className="min-h-[48px] text-[15.5px] font-semibold" style={{ color: colors.orTexte }} data-atlas="garder-ceux-de-cause">
                Garder ceux de Cause
              </button>
            </div>
          </div>
        )}
      </BottomSheet>

      <BottomSheet open={ouverte !== null} onBackdropClick={() => setOuverte(null)}>
        {ouverte && (
          <div data-atlas="feuille-compte">
            <h2 className="text-[26px] leading-[1.15]" style={{ fontFamily: font.display }}>
              {nomCategorie(ouverte)}
            </h2>
            <input
              value={saisie}
              onChange={(e) => {
                setSaisie(e.target.value.replace(/\D/g, ""));
                setRefus(null);
              }}
              inputMode="numeric"
              autoComplete="off"
              maxLength={10}
              aria-label={`Numéro de compte, ${nomCategorie(ouverte)}`}
              aria-invalid={lu ? !lu.ok : false}
              className="mt-4 block min-h-[64px] w-full rounded-lg px-4 text-[30px] font-bold tabular-nums tracking-[0.04em]"
              style={{ backgroundColor: colors.card, color: colors.ink, boxShadow: `inset 0 0 0 ${lu && !lu.ok ? 2 : 1.5}px ${lu && !lu.ok ? colors.alert : colors.line}` }}
              data-atlas="saisie-du-compte"
            />
            <p className="mt-2.5 min-h-[22px] text-[15px]" style={{ color: lu && !lu.ok ? colors.alert : colors.inkSoft }} data-atlas="intitule-du-compte">
              {lu && !lu.ok ? lu.raison : avis ? `${intitule} ${avis}` : intitule}
            </p>
            <p className="mt-4 rounded-lg px-4 py-3 text-[15px] leading-[1.45]" style={{ backgroundColor: colors.card, color: colors.ink }}>
              Proposé par Cause : <b>{compteSuggere(ouverte, situation)}</b>
              {intituleDuCompte(compteSuggere(ouverte, situation)) ? `, ${intituleDuCompte(compteSuggere(ouverte, situation))}` : ""}.
              <br />
              {raisonDu(ouverte, situation)}
            </p>
            {refus && (
              <p role="alert" className="mt-3 text-[15px] font-semibold" style={{ color: colors.alert }}>
                {refus}
              </p>
            )}
            <div className="mt-5 grid gap-1">
              <PrimaryButton pleineLargeur disabled={enCours || !lu?.ok} onClick={() => enregistrer(saisie)} repere="enregistrer-le-compte">
                Enregistrer
              </PrimaryButton>
              {saisie !== compteSuggere(ouverte, situation) && (
                <button type="button" disabled={enCours} onClick={() => enregistrer(null)} className="min-h-[48px] text-[15.5px] font-semibold" style={{ color: colors.orTexte }} data-atlas="reprendre-le-propose">
                  Reprendre le numéro proposé
                </button>
              )}
            </div>
          </div>
        )}
      </BottomSheet>
    </>
  );
}
