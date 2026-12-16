import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import EnTeteEcran from "@/components/atlas/EnTeteEcran";
import BoutonTelechargerDocument from "@/components/atlas/BoutonTelechargerDocument";
import Icone from "@/components/atlas/IconeTrait";
import { colors, font, surPlein, voile } from "@/lib/design-tokens";
import { jourIso } from "@/lib/jour";
import { jourComplet } from "@/lib/pour-mon-comptable";
import {
  dossiersDeLExercice,
  enCoursDansLExercice,
  exerciceChoisi,
  exercicesDuClient,
  nomDeLExercice,
  periodeDuDossier,
  situationDeLExercice,
  situationDuDossierEnCours,
  type FormeDuDossier,
} from "@/lib/acces-comptable";
import { nomDuZip } from "@/lib/zip-du-dossier";
import { adresseDeLaNouveaute, situationDeLaNouveaute, type Nouveaute } from "@/lib/passage-du-comptable";
import { clientDuComptable, comptableDeLaSession, passerChezLeClient, piecesDeLExercice, type PieceDeLExercice } from "@/server/repositories/acces-comptables";
import { jetonDeLaSessionComptable } from "@/server/session-comptable";
import { garderLaPage } from "@/server/garde-page";
import SeDeconnecter from "../SeDeconnecter";
import ChercherDansLExercice from "./ChercherDansLExercice";

export const dynamic = "force-dynamic";

export const metadata = { title: "Dossiers arrêtés", robots: { index: false, follow: false } };

const MOT: Record<FormeDuDossier, string> = { pdf: "PDF", excel: "Excel", fec: "FEC" };

/**
 * UN CLIENT : son dossier en cours, s'il le laisse voir (lot B1, sa demande du
 * 15 décembre 2026), puis ses dossiers arrêtés, du plus récent au plus ancien,
 * leurs trois fichiers, le tout en un .zip rangé (`zip/route.ts`), et la
 * vérification ligne à ligne (`verifier/page.tsx`).
 * **Rangés par exercice** (sa planche du 8 décembre,
 * « rangé comme dans son logiciel ») : la ligne sous le nom dit quand il se
 * clôt, et un client de plusieurs exercices les montre au-dessus de ses
 * dossiers, le plus récent choisi. L'exercice vit dans l'adresse
 * (`?exercice=2026`) : un lien gardé rouvre le même. **Sous les exercices,
 * la recherche d'une pièce** sur l'exercice choisi (`ChercherDansLExercice`) :
 * ce qu'elle trouve prend la place des dossiers tant qu'elle écrit. **Au-dessus
 * de tout, ce qui a bougé depuis son passage** (sa planche, « Nouveau depuis
 * votre passage ») : ouvrir cette page note le passage (`passerChezLeClient`).
 *
 * Un accès qui n'est pas à elle, ou retiré, ne se distingue pas d'un accès
 * inventé : la page n'existe pas.
 */
export default async function PageClientDuComptable({ params, searchParams }: { params: Promise<{ acces: string }>; searchParams: Promise<{ exercice?: string }> }) {
  await garderLaPage();
  const [{ acces }, { exercice: demande }] = await Promise.all([params, searchParams]);
  const jeton = await jetonDeLaSessionComptable();
  const client = await clientDuComptable(jeton, acces);
  if (!client) {
    if (!(await comptableDeLaSession(jeton))) redirect("/comptable/connexion");
    notFound();
  }
  const exercices = exercicesDuClient(client);
  const choisi = exerciceChoisi(demande, exercices);
  const dossiers = choisi === null ? client.dossiers : dossiersDeLExercice(client.dossiers, choisi, client.moisFin);
  const enCours = enCoursDansLExercice(client.enCours, choisi, client.moisFin) ? client.enCours : null;
  const pieces = (await piecesDeLExercice(jeton, acces, choisi)) ?? [];
  const nouveautes = (await passerChezLeClient(jeton, acces)) ?? [];

  return (
    <div style={{ backgroundColor: colors.cream, color: colors.ink, fontFamily: font.body, minHeight: "100dvh" }}>
      <div className="mx-auto max-w-[560px] pb-16">
        <EnTeteEcran allure="soignee" assistant={false} retour={{ href: "/comptable/clients", libelle: "Retour à vos clients" }} action={<SeDeconnecter />} titre={client.entreprise} precision={situationDeLExercice(client)} />
        {exercices.length > 1 && (
          <nav aria-label="L’exercice" className="mx-[22px] mt-5 flex flex-wrap gap-1 rounded-[18px] p-1" style={{ backgroundColor: voile(colors.ink, 0.06) }} data-atlas="exercices">
            {exercices.map((e) => (
              <Link
                key={e}
                href={`/comptable/clients/${acces}?exercice=${e}`}
                aria-current={e === choisi ? "page" : undefined}
                className="flex min-h-[44px] flex-1 items-center justify-center whitespace-nowrap rounded-full px-3 text-[15px] font-semibold"
                style={e === choisi ? { backgroundColor: colors.card, color: colors.ink, boxShadow: `0 1px 2px ${voile(colors.ink, 0.14)}` } : { color: colors.inkSoft }}
                data-atlas={`exercice-${e}`}
              >
                {nomDeLExercice(e, client.moisFin)}
              </Link>
            ))}
          </nav>
        )}
        <Recherche acces={acces} pieces={pieces}>
          {nouveautes.length > 0 && <Nouveau acces={acces} nouveautes={nouveautes} moisFin={client.moisFin} />}
          {enCours && (
            <Link
              href={`/comptable/clients/${acces}/en-cours`}
              className="mx-[22px] mt-5 flex min-h-[68px] items-center gap-3.5 rounded-[6px] px-[18px] py-2.5"
              style={{ backgroundColor: colors.card }}
              data-atlas="en-cours"
            >
              <span className="inline-flex h-11 w-11 flex-none items-center justify-center rounded-full" style={{ boxShadow: `inset 0 0 0 1px ${colors.line}`, color: colors.or }}>
                <Icone nom="calendrier" taille={21} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[18px] leading-[1.25]" style={{ fontFamily: font.display }}>
                  En cours
                </span>
                <span className="mt-0.5 block text-[14px]" style={{ color: colors.inkSoft }}>
                  {situationDuDossierEnCours(enCours)}
                </span>
              </span>
              <span style={{ color: colors.chevron }}>
                <Icone nom="suivant" taille={20} epaisseur={2} />
              </span>
            </Link>
          )}
          {dossiers.length === 0 ? (
            <p className="mx-[22px] mt-4 text-[15.5px] leading-[1.5]" style={{ color: colors.inkSoft }} data-atlas="aucun-dossier">
              Aucun dossier arrêté pour l’instant.
            </p>
          ) : (
            <ul className="mt-5 flex flex-col gap-3" data-atlas="dossiers">
              {dossiers.map((d) => {
                const formes: FormeDuDossier[] = ["pdf", ...(d.excel ? (["excel"] as const) : []), ...(d.fec ? (["fec"] as const) : [])];
                return (
                  <li key={d.id} id={`dossier-${d.id}`} className="mx-[22px] scroll-mt-4 rounded-[6px] px-[18px] py-4" style={{ backgroundColor: colors.card }} data-atlas="dossier">
                    <p className="text-[18px] leading-[1.25]" style={{ fontFamily: font.display }}>
                      {periodeDuDossier(d)}
                    </p>
                    <p className="mt-0.5 text-[14px]" style={{ color: colors.inkSoft }}>
                      Arrêté le {jourComplet(jourIso(d.arreteLe))}
                    </p>
                    <div className="mt-3.5 grid grid-cols-3 gap-2">
                      {formes.map((f) => (
                        <BoutonTelechargerDocument
                          key={f}
                          fichier={`/comptable/clients/${acces}/${d.id}/${f}`}
                          nom={`${periodeDuDossier(d)}.${f === "excel" ? "xlsx" : f === "fec" ? "txt" : "pdf"}`}
                          className="flex min-h-[64px] flex-col items-center justify-center gap-1 rounded-[18px] px-1.5 py-2 text-center text-[14px] font-semibold leading-[1.2]"
                          style={{ boxShadow: `inset 0 0 0 1.5px ${colors.line}`, backgroundColor: colors.card, color: colors.ink }}
                          dataAtlas={`telecharger-${f}`}
                        >
                          <span style={{ color: colors.or }}>
                            <Icone nom="telecharger" taille={20} />
                          </span>
                          {MOT[f]}
                        </BoutonTelechargerDocument>
                      ))}
                    </div>
                    <div className="mt-2">
                      <BoutonTelechargerDocument
                        fichier={`/comptable/clients/${acces}/${d.id}/zip`}
                        nom={nomDuZip(client.entreprise, d)}
                        className="flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-[18px] px-4 text-[15px] font-semibold"
                        style={{ boxShadow: `inset 0 0 0 1.5px ${colors.line}`, color: colors.ink }}
                        dataAtlas="telecharger-zip"
                      >
                        <span style={{ color: colors.or }}>
                          <Icone nom="telecharger" taille={20} />
                        </span>
                        Tout le dossier, rangé
                      </BoutonTelechargerDocument>
                    </div>
                    {/* Valider et rejeter ses lignes, comme par le lien du patron (sa planche, « Vérifier ligne à ligne »). */}
                    <Link
                      href={`/comptable/clients/${acces}/${d.id}/verifier`}
                      className="mt-2 flex min-h-[52px] w-full items-center justify-center rounded-[18px] px-4 text-[15px] font-semibold"
                      style={{ backgroundColor: colors.plein, color: surPlein }}
                      data-atlas="verifier-ligne-a-ligne"
                    >
                      Vérifier ligne à ligne
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Recherche>
      </div>
    </div>
  );
}

/** Ce qui a bougé depuis son passage : chaque ligne mène où cela se lit. */
function Nouveau({ acces, nouveautes, moisFin }: { acces: string; nouveautes: readonly Nouveaute[]; moisFin: number }) {
  return (
    <>
      <h2 className="mx-[22px] mb-2.5 mt-7 text-[13px] font-semibold uppercase tracking-[0.12em]" style={{ color: colors.inkSoft, fontFamily: font.body }}>
        Nouveau depuis votre passage
      </h2>
      <ul className="mx-[22px] rounded-[6px] px-[18px]" style={{ backgroundColor: colors.card }} data-atlas="nouveau">
        {nouveautes.map((n, i) => (
          <li key={n.genre === "en-cours" ? n.genre : `${n.genre}-${n.id}`} style={i ? { borderTop: `1px solid ${colors.line}` } : undefined}>
            <Link href={adresseDeLaNouveaute(acces, n, moisFin)} className="flex min-h-[64px] items-center gap-3 py-2.5" data-atlas={`nouveau-${n.genre}`}>
              <span className="min-w-0 flex-1">
                <span className="block text-[16px] leading-[1.3]">{n.genre === "en-cours" ? "En cours" : periodeDuDossier(n)}</span>
                <span className="mt-0.5 block text-[14px]" style={{ color: colors.inkSoft }}>
                  {situationDeLaNouveaute(n)}
                </span>
              </span>
              <span style={{ color: colors.chevron }}>
                <Icone nom="suivant" taille={20} epaisseur={2} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

/** Le champ ne paraît que s'il a de quoi trouver : un exercice sans aucune pièce ne ferait répondre que « Rien ». */
function Recherche({ acces, pieces, children }: { acces: string; pieces: readonly PieceDeLExercice[]; children: React.ReactNode }) {
  return pieces.length ? (
    <ChercherDansLExercice acces={acces} pieces={pieces}>
      {children}
    </ChercherDansLExercice>
  ) : (
    children
  );
}
