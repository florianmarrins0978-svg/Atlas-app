"use client";

import { nombreAccorde } from "@/lib/accord";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { colors, spacing, surPlein, voile } from "@/lib/design-tokens";
import type { Cellule, Feuille } from "@/lib/xlsx";
import ChoixEnMots from "@/components/atlas/reglages/ChoixEnMots";
import VisionneusePdf from "@/app/documents/pdf/VisionneusePdf";
import { arreterDossierAction } from "../actions";

type Vue = "pdf" | "excel" | "fec";

const montant = (v: number) => v.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const jour = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
function valeur(c: Cellule): string {
  if (c.t === "nombre" || c.t === "formule") return montant(c.v);
  if (c.t === "date") return jour(c.v);
  return c.t === "vide" ? "" : c.v;
}
const LETTRES = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
// Les colonnes du FEC qui se lisent à l'écran : le journal, l'écriture, sa
// date, le compte, son intitulé, la pièce, le libellé, le débit et le crédit.
// Les dix-huit partent dans le fichier.
const COLONNES_LUES = [0, 2, 3, 4, 5, 8, 10, 11, 12];

/**
 * Les trois fichiers du dossier avant l'arrêt, chacun avec sa tête (sa planche
 * du 1er décembre 2026) : le PDF dans la visionneuse de Cause, l'Excel en
 * classeur à quatre onglets, le FEC en colonnes. Ce qui se lit ici est ce qui
 * partira : la même composition que l'arrêt (`composerLeDossier`).
 */
export default function ApercuDuDossier({
  du,
  au,
  pdf,
  feuilles,
  nomExcel,
  fec,
  nomFec,
  enAttente,
}: {
  /** Le début demandé, seulement au tout premier dossier. */
  du: string | null;
  au: string;
  pdf: string;
  feuilles: Feuille[];
  nomExcel: string;
  fec: string;
  nomFec: string;
  /** Les lignes qui attendent leur pièce, hors des fichiers (sa demande du 4 décembre 2026). */
  enAttente: number;
}) {
  const router = useRouter();
  const [vue, setVue] = useState<Vue>("pdf");
  const [onglet, setOnglet] = useState(feuilles[0]?.nom ?? "");
  const [enCours, demarrer] = useTransition();
  const [refus, setRefus] = useState<string | null>(null);

  const attend = enAttente > 0;
  const phraseDAttente = `Possible une fois ${enAttente > 1 ? `les ${enAttente} lignes justifiées.` : "la dernière ligne justifiée."}`;

  function ranger() {
    // Le serveur refuserait de toute façon (`arreterLeDossier`) : le dire sans
    // l'appeler, avec la phrase du bouton d'arrêt.
    if (attend) {
      setRefus(phraseDAttente);
      return;
    }
    setRefus(null);
    demarrer(async () => {
      const r = await arreterDossierAction(du, au);
      if (!r.ok) {
        setRefus(r.raison);
        return;
      }
      router.push("/termines/comptable/dossiers");
    });
  }

  const document = { backgroundColor: colors.card, color: colors.ink, boxShadow: `0 6px 18px -6px ${voile(colors.ink, 0.4)}` };
  const trait = `1px solid ${colors.line}`;
  const feuille = feuilles.find((f) => f.nom === onglet) ?? feuilles[0];
  const [tete = [], ...ecritures] = fec.trim().split(/\r?\n/).map((l) => l.split("\t"));

  return (
    <>
      {attend && (
        <div className={`${spacing.pageX} mt-5`}>
          <p role="alert" className="rounded-[12px] px-3.5 py-2.5 text-[15px]" style={{ backgroundColor: colors.carteRougeFond, color: colors.carteRougeTexte }} data-atlas="apercu-en-attente">
            {enAttente > 1 ? `${enAttente} lignes à justifier : elles n’y sont pas encore.` : "1 ligne à justifier : elle n’y est pas encore."}
          </p>
        </div>
      )}
      <div className={`${spacing.pageX} mt-5`}>
        <ChoixEnMots
          libelle="Les trois fichiers"
          valeur={vue}
          onChoix={setVue}
          options={[
            { valeur: "pdf", libelle: "PDF", dataAtlas: "apercu-pdf" },
            { valeur: "excel", libelle: "Excel", dataAtlas: "apercu-excel" },
            { valeur: "fec", libelle: "FEC", dataAtlas: "apercu-fec" },
          ]}
        />
      </div>

      {vue === "pdf" && <VisionneusePdf fichier={pdf} />}

      {vue === "excel" && feuille && (
        <div className="-mb-2 mt-5 overflow-x-auto px-6 pb-4" data-atlas="apercu-classeur">
          <div className="inline-block min-w-full text-[12px] leading-[1.3]" style={document}>
            <div className="flex items-center gap-2 whitespace-nowrap px-2.5 py-[7px] text-[12px] font-semibold" style={{ backgroundColor: colors.carteVertTexte, color: surPlein }}>
              {nomExcel}
            </div>
            <table className="border-collapse whitespace-nowrap">
              <thead>
                <tr>
                  <th style={{ border: trait, backgroundColor: colors.lineSoft }} />
                  {LETTRES.slice(0, feuille.lignes[0]?.length ?? 0).split("").map((l) => (
                    <th key={l} className="px-2 py-[3px] text-center font-normal" style={{ border: trait, backgroundColor: colors.lineSoft }}>
                      {l}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {feuille.lignes.map((r, i) => {
                  const total = r[0]?.t === "texte" && r[0].v === "Total";
                  return (
                    <tr key={i}>
                      <th className="min-w-[26px] px-2 py-[3px] text-center font-normal" style={{ border: trait, backgroundColor: colors.lineSoft }}>
                        {i + 1}
                      </th>
                      {r.map((c, j) => {
                        const nombre = c.t === "nombre" || c.t === "formule";
                        return (
                          <td
                            key={j}
                            className={`px-2 py-[3px] ${nombre ? "text-right tabular-nums" : ""} ${i === 0 || total ? "font-bold" : ""}`}
                            style={{ border: trait, borderTop: total ? `2px solid ${colors.ink}` : trait, color: c.t === "formule" ? colors.carteVertTexte : colors.ink }}
                          >
                            {valeur(c)}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <div role="group" aria-label="Les onglets" className="flex gap-0.5 px-2.5" style={{ backgroundColor: colors.lineSoft, borderTop: trait }}>
              {feuilles.map((f) => {
                const pris = f.nom === feuille.nom;
                return (
                  <button
                    key={f.nom}
                    type="button"
                    aria-pressed={pris}
                    onClick={() => setOnglet(f.nom)}
                    className={`min-h-[40px] px-3.5 text-[12.5px] ${pris ? "font-bold" : ""}`}
                    style={{ backgroundColor: pris ? colors.card : "transparent", color: pris ? colors.carteVertTexte : colors.ink, boxShadow: pris ? `inset 0 -2px 0 ${colors.carteVertTexte}` : "none" }}
                    data-atlas={`onglet-${f.nom}`}
                  >
                    {f.nom}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {vue === "fec" && (
        <div className="-mb-2 mt-5 overflow-x-auto px-6 pb-4" data-atlas="apercu-texte-fec">
          <div className="inline-block min-w-full" style={document}>
            <div className="flex flex-wrap gap-x-3 gap-y-1 px-2.5 py-[7px] text-[12px] font-semibold" style={{ backgroundColor: colors.lineSoft }}>
              {nomFec}
              <span className="font-normal">
                {nombreAccorde(ecritures.length, "ligne", "lignes")}, {tete.length} colonnes
              </span>
            </div>
            <table className="border-collapse whitespace-nowrap text-[11.5px] leading-[1.4]">
              <thead>
                <tr>
                  {COLONNES_LUES.map((i) => (
                    <th key={i} className="px-[9px] py-1 text-left font-bold" style={{ borderBottom: `1px solid ${colors.ink}` }}>
                      {tete[i]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ecritures.map((r, n) => {
                  const debut = n === 0 || r[2] !== ecritures[n - 1]![2];
                  return (
                    <tr key={n} style={{ borderTop: debut && n > 0 ? `1px solid ${colors.line}` : undefined }}>
                      {COLONNES_LUES.map((i) => (
                        <td
                          key={i}
                          className={`px-[9px] py-1 ${i === 11 || i === 12 || i === 4 ? "tabular-nums" : ""} ${i === 11 || i === 12 ? "text-right" : ""} ${i === 4 ? "font-bold" : ""}`}
                          style={{ borderBottom: `1px solid ${colors.lineSoft}`, color: i === 4 ? colors.or : colors.ink }}
                        >
                          {r[i] ?? ""}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {refus && (
        <p role="alert" className="mx-6 mt-4 rounded-[12px] px-3.5 py-2.5 text-[14px]" style={{ backgroundColor: colors.carteRougeFond, color: colors.carteRougeTexte }}>
          {refus}
        </p>
      )}
      <div aria-hidden="true" style={{ height: 96 }} />

      {/* La capsule flottante de la visionneuse (`action-saut-de-page`) : un
          plein et un cerclé, au-dessus des onglets. Elle range les trois
          fichiers ensemble, tels qu'ils viennent d'être vus. */}
      <div className="atlas-colonne-fixe z-[19] px-4" style={{ bottom: "calc(var(--atlas-barre) + 12px)" }}>
        <div className="flex items-center gap-1.5 rounded-full p-2" style={{ background: colors.card, boxShadow: `0 6px 24px ${voile(colors.ink, 0.22)}, 0 0 0 1px ${colors.line}` }}>
          <button
            type="button"
            disabled={enCours}
            aria-disabled={attend}
            onClick={ranger}
            className={`${attend ? "" : "atlas-plein "}min-h-12 min-w-0 flex-[1.3] rounded-full px-2 text-[15px] font-semibold leading-tight disabled:opacity-60`}
            style={attend ? { backgroundColor: colors.lineSoft, color: colors.inkSoft } : { backgroundColor: colors.plein, color: surPlein }}
            data-atlas="arreter-et-ranger"
          >
            {enCours ? "Rangement…" : "Arrêter et ranger"}
          </button>
          <Link
            href="/termines/comptable"
            className="inline-flex min-h-12 min-w-0 flex-1 items-center justify-center rounded-full px-2 text-[15px] font-semibold leading-tight"
            style={{ color: colors.ink, boxShadow: `inset 0 0 0 1.5px ${colors.line}` }}
            data-atlas="apercu-corriger"
          >
            Corriger
          </Link>
        </div>
      </div>
    </>
  );
}
