"use client";

import { useMemo, useState } from "react";
import { initialesDuClient } from "@/lib/ligne-du-client";
import { clientsProposes, rapprocherClient } from "@/lib/rapprochement-client";
import IconeTrait from "@/components/atlas/IconeTrait";
import ChampAdresse from "@/components/atlas/ChampAdresse";
import { useRouter } from "next/navigation";
import { colors, font, voile } from "@/lib/design-tokens";
import CocheRonde from "@/components/atlas/reglages/CocheRonde";
import { enEuros } from "@/lib/euros";
import { dateAbregee, jourDeLettre } from "@/lib/jour";
import { nombreAccorde } from "@/lib/accord";
import {
  CHAMPS_DU_TABLEAU,
  chantierDeLaLigne,
  cleDuGroupe,
  compteDesClients,
  grouperParClient,
  lignesCorrigees,
  lignesPourLeClient,
  jourDuTableau,
  lireLignes,
  ordreDesDates,
  planDeRangement,
  reconnaitreColonnes,
  reglagesDesDecisions,
  sansLesRetirees,
  type ChampDuTableau,
  type ChoixAdresse,
  type ClientConnu,
  type CorrectionDeLigne,
  type Groupe,
  type LigneLue,
  type Lecture,
  type OrdreDate,
} from "@/lib/import-tableau";
import { lignesDesPdf, type PieceLueDuPdf } from "@/lib/import-pieces";
import { rangerLesPdfAction } from "./actions";

/**
 * IMPORTER UN TABLEAU — l'écran de sa planche du 28 octobre 2026
 * (`appli/soignee/clients-importer.html`, « Le tableau lu » et « Atlas
 * hésite »).
 *
 * **Les libellés ne se montrent que quand Atlas hésite** : *« pourquoi je peux
 * modifier les libellés ? »*, puis *« lorsque Atlas hésite, il faut qu'il nous
 * ressorte les libellés modifiables, seulement quand il hésite »*. Tant qu'une
 * colonne attend, rien d'autre ne s'affiche et rien ne se range.
 *
 * **Zéro erreur sur une adresse** : un client à deux adresses, ou dont la fiche
 * dit une autre adresse, passe en tête avec sa question, et « Ranger » attend.
 *
 * **Les règles ne vivent pas ici** (`src/lib/import-tableau.ts`) : le serveur
 * refait le même plan avec les mêmes fonctions avant de ranger, et refuse ce
 * que l'écran aurait laissé passer.
 *
 * **Les PDF arrivent ici aussi** (sa demande du 31 octobre 2026, *« que ça
 * soit un CSV, Excel ou un PDF, il faut que ça soit la même chose »*) : lus,
 * ils deviennent des lignes (`lignesDesPdf`) et passent par la même règle. Ils
 * n'ont pas de colonnes à vérifier ; un PDF dont on ne sait pas s'il est un
 * devis ou une facture attend sa réponse, un nom illisible se tape.
 *
 * **Ce qui a été lu se corrige avant de ranger** (ses réponses du
 * 21 décembre 2026, planche `appli/soignee/corriger-un-import.html`) : une
 * croix devant une pièce la retire (la facture d'une autre entreprise), un
 * crayon change le nom, l'adresse et le téléphone d'un client. Une seule
 * règle (`lignesCorrigees`), que le serveur rejoue avant de ranger.
 */

/**
 * Combien de clients sans question se montrent d'abord : au-delà, une phrase
 * les compte, et touchée les montre. Chaque pièce doit pouvoir se retirer et
 * chaque client se corriger (§741) ; cachés, le trente et unième n'avait ni
 * croix ni crayon. Le geste est celui des factures en attente
 * (`EnAttenteDePaiement.tsx`) : quelques-uns d'abord, tous sur demande.
 */
const MONTRES = 30;

const nombre = (n: number) => n.toLocaleString("fr-FR");

/** Un tableau (le fichier et ses cellules), ou les PDF lus d'un envoi. */
export type LotAImporter =
  | { quoi: "tableau"; fichier: File; grille: string[][] }
  | { quoi: "pdf"; envoiId: string; nom: string; pieces: PieceLueDuPdf[] };

const SANS_CELLULES: string[][] = [];

export default function ImporterTableau({
  lot,
  connus,
  pourLeClient = null,
  autreFichier,
  children,
}: {
  lot: LotAImporter;
  connus: ClientConnu[];
  /**
   * L'import part de sa fiche (8 novembre 2026) : ses pièces se présentent
   * sous son nom, et la règle de toujours les range chez lui
   * (`lignesPourLeClient`, la même que le serveur).
   */
  pourLeClient?: ClientConnu | null;
  /** Revenir au choix du fichier. */
  autreFichier: () => void;
  /** Sous la liste : les fichiers d'un envoi de PDF qui ne sont pas partis. */
  children?: React.ReactNode;
}) {
  const router = useRouter();
  const grille = lot.quoi === "tableau" ? lot.grille : SANS_CELLULES;
  const reconnaissance = useMemo(() => reconnaitreColonnes(grille[0] ?? [], grille.slice(1)), [grille]);
  const [colonnes, setColonnes] = useState<Partial<Record<ChampDuTableau, number | null>>>({});
  const [genreFixe, setGenreFixe] = useState<"devis" | "facture" | null>(null);
  const [ordreDate, setOrdreDate] = useState<OrdreDate | null>(null);
  const [choix, setChoix] = useState<Record<string, ChoixAdresse>>({});
  const [corrections, setCorrections] = useState<Record<number, CorrectionDeLigne>>({});
  const [genres, setGenres] = useState<Record<string, "devis" | "facture">>({});
  const [tousMontres, setTousMontres] = useState(false);
  const [envoi, setEnvoi] = useState<{ quoi: "pret" } | { quoi: "en-cours" } | { quoi: "refus"; raison: string }>({ quoi: "pret" });

  const decision = useMemo(
    () => (lot.quoi === "pdf" ? ({ ok: true } as const) : reglagesDesDecisions(grille, { colonnes, ordreDate, genreFixe })),
    [lot.quoi, grille, colonnes, ordreDate, genreFixe]
  );
  const pdf = useMemo(() => {
    if (lot.quoi !== "pdf") return null;
    const lues = lignesDesPdf(lot.pieces, genres);
    return pourLeClient ? { ...lues, lignes: lignesPourLeClient(lues.lignes, pourLeClient) } : lues;
  }, [lot, genres, pourLeClient]);
  const lecture = useMemo<Lecture | null>(() => {
    if (pdf) return { lignes: pdf.lignes, doubles: 0, ignorees: 0 };
    return decision.ok && "reglages" in decision ? lireLignes(grille, decision.reglages) : null;
  }, [pdf, grille, decision]);
  const corrigees = useMemo(() => (lecture ? lignesCorrigees(lecture.lignes, corrections) : []), [lecture, corrections]);
  const restantes = useMemo(() => sansLesRetirees(corrigees, corrections), [corrigees, corrections]);
  // Ce qui se range, et ses questions : les pièces qu'il n'a pas retirées.
  const { groupes, sansNom } = useMemo(() => grouperParClient(restantes, connus, choix), [restantes, connus, choix]);
  // Ce qui se montre : toutes les pièces, à leur place. Retirée, une pièce reste
  // barrée là où elle était : la liste ne bouge pas sous son doigt.
  const affichage = useMemo(() => grouperParClient(corrigees, connus, choix), [corrigees, connus, choix]);
  const plan = useMemo(() => (lecture ? planDeRangement(lecture.lignes, connus, choix, corrections) : null), [lecture, connus, choix, corrections]);
  const compte = compteDesClients(groupes);
  const sansNomRestant = sansNom.filter((l) => !(corrections[l.rang]?.nom ?? "").trim()).length;
  const factures = restantes.filter((l) => l.genre === "facture").length;
  const retiree = (rang: number) => corrections[rang]?.retiree === true;
  const corriger = (rangs: readonly number[], c: CorrectionDeLigne) => {
    // « Laquelle est la sienne » désigne une adresse par sa place dans la liste
    // du client : quand ses pièces, son nom ou son numéro changent, la liste et
    // la fiche retrouvée changent, et sa réponse ne vaut plus (comme quand une
    // colonne change). Un nom tapé sous « Sans nom » ne rejoint aucun client.
    const cles = new Set(corrigees.flatMap((l) => (l.nom !== null && rangs.includes(l.rang) ? [cleDuGroupe(l.nom)] : [])));
    if (c.nom !== undefined && cles.size > 0) cles.add(cleDuGroupe(c.nom));
    if (cles.size > 0) setChoix((x) => Object.fromEntries(Object.entries(x).filter(([k]) => !cles.has(k))));
    setCorrections((x) => {
      const y = { ...x };
      for (const r of rangs) y[r] = { ...y[r], ...c };
      return y;
    });
  };
  // Un PDF retiré part au rangement, même s'il n'attendait que sa réponse
  // « devis ou facture ».
  const rangDuPdf = useMemo(() => new Map([...(pdf?.idDuRang ?? [])].map(([rang, id]) => [id, rang])), [pdf]);
  const pdfRetires = [...rangDuPdf.values()].filter(retiree).length;
  // Chaque PDF a son rang (`lignesDesPdf`), celui qui attend sa réponse aussi.
  const aDire = useMemo(() => (pdf?.sansGenre ?? []).flatMap((p) => {
    const rang = rangDuPdf.get(p.id);
    return rang === undefined ? [] : [{ p, rang }];
  }), [pdf, rangDuPdf]);
  const genresADire = aDire.filter((x) => !retiree(x.rang)).length;

  // La colonne Date retenue, et ce qu'elle porte : de quoi poser la question
  // « 3 avril ou 4 mars ? » sur SA première date ambiguë.
  const colDate = colonnes["Date"] === undefined ? reconnaissance.colonnes["Date"] : (colonnes["Date"] ?? undefined);
  const datesDouteuses = colDate !== undefined && ordreDesDates(grille.slice(1).map((l) => l[colDate] ?? "")) === "doute";
  const exempleDate = datesDouteuses ? grille.slice(1).map((l) => l[colDate!] ?? "").find((v) => jourDuTableau(v, "jma") && jourDuTableau(v, "mja")) : undefined;
  // Des PDF n'ont pas de colonnes : sans cellules, la reconnaissance « hésite »
  // sur chaque champ, et l'écran tombait en dessinant des en-têtes absents.
  const montrerColonnes = lot.quoi === "tableau" && (reconnaissance.hesite.length > 0 || datesDouteuses);

  const aRanger = plan?.ok ? plan.clients.reduce((t, c) => t + c.pieces.length, 0) : 0;
  // Tout retiré : le geste efface ce qu'il a retiré. Un tableau n'a rien
  // gardé avant de ranger, il n'y a rien à effacer.
  const bouton = !decision.ok
    ? decision.manque
    : plan && !plan.ok
      ? `Vérifiez ${plan.adresses} adresse${plan.adresses > 1 ? "s" : ""}`
      : aRanger === 0 && pdfRetires > 0
        ? `Retirer ${nombreAccorde(pdfRetires, "document", "documents", nombre)}`
        : `Ranger ${nombreAccorde(aRanger, "document", "documents", nombre)}`;
  const peutRanger = decision.ok && !!plan?.ok && (aRanger > 0 || pdfRetires > 0) && envoi.quoi !== "en-cours";

  async function ranger() {
    if (!peutRanger) return;
    setEnvoi({ quoi: "en-cours" });
    if (lot.quoi === "pdf") {
      // Ses corrections partent par l'identifiant de leur pièce, jamais par un rang.
      const parId: Record<string, CorrectionDeLigne> = {};
      for (const [rang, c] of Object.entries(corrections)) {
        const id = pdf?.idDuRang.get(Number(rang));
        if (id) parId[id] = c;
      }
      const r = await rangerLesPdfAction(lot.envoiId, { choix, corrections: parId, genres }, pourLeClient?.id ?? null).catch(() => ({
        ok: false as const,
        raison: "Le réseau ne répond pas. Réessayez.",
      }));
      if (!r.ok) {
        setEnvoi({ quoi: "refus", raison: r.raison });
        return;
      }
      // « N documents rangés », et « Annuler » : sur sa fiche quand l'import
      // en part, sur Vos clients sinon (`BandeImport`).
      router.push(pourLeClient ? `/clients/${pourLeClient.id}` : "/clients");
      return;
    }
    const corps = new FormData();
    corps.set("fichier", lot.fichier);
    corps.set("decisions", JSON.stringify({ colonnes, ordreDate, genreFixe, choix, corrections }));
    const r = await fetch("/api/pieces-importees/tableau", { method: "POST", body: corps })
      .then((x) => x.json() as Promise<{ ok: boolean; raison?: string; rangees?: number; dejaLa?: number }>)
      .catch(() => ({ ok: false, raison: "Le réseau ne répond pas. Réessayez." }) as { ok: boolean; raison?: string; rangees?: number; dejaLa?: number });
    if (!r.ok) {
      setEnvoi({ quoi: "refus", raison: r.raison ?? "Le tableau n'a pas pu être rangé. Réessayez." });
      return;
    }
    if (!r.rangees) {
      const deja = r.dejaLa ?? aRanger;
      setEnvoi({ quoi: "refus", raison: deja > 1 ? `Ces ${nombre(deja)} pièces sont déjà dans Cause : rien de nouveau à ranger.` : "Cette pièce est déjà dans Cause : rien de nouveau à ranger." });
      return;
    }
    // « N documents rangés », et « Annuler », sur Vos clients (`BandeImport`).
    router.push("/clients");
    router.refresh();
  }

  const avecQuestion = affichage.groupes.filter((g) => g.conflit);
  const sansQuestion = affichage.groupes.filter((g) => !g.conflit);
  const montres = tousMontres ? sansQuestion : sansQuestion.slice(0, MONTRES);
  const autres = sansQuestion.slice(montres.length);
  const piecesDesAutres = autres.reduce((t, g) => t + g.lignes.length, 0);

  return (
    <section className="mx-[26px] mt-[10px] pb-[110px]" data-atlas="import-tableau">
      <p className="text-[13px] font-semibold uppercase tracking-[0.12em]" style={{ color: colors.muted }}>
        {lot.quoi === "pdf" ? lot.nom : lot.fichier.name}
      </p>
      <p className="mt-[6px] text-[26px] leading-[1.15]" style={{ fontFamily: font.display }}>
        {/* Ce qu'un rangement a laissé revient ici : parfois un seul document, ou un tableau d'une seule ligne (« 1 lignes lues », la revue des oublis du 19 décembre 2026). */}
        {lot.quoi === "pdf"
          ? nombreAccorde(lot.pieces.length, "document lu", "documents lus", nombre)
          : nombreAccorde(grille.length - 1, "ligne lue", "lignes lues", nombre)}
      </p>

      {!lecture && (
        <div className="mt-[12px] flex flex-wrap gap-2" data-atlas="bilan-tableau">
          <Etat ton="ambre">Une colonne à vérifier</Etat>
        </div>
      )}
      {lecture && (
        <div className="mt-[12px] flex flex-wrap gap-2" data-atlas="bilan-tableau">
          <Etat>{nombre(restantes.length - factures)} devis</Etat>
          <Etat>
            {nombre(factures)} facture{factures > 1 ? "s" : ""}
          </Etat>
          {compte.nouveaux > 0 && (
            <Etat ton="vert">
              {nombre(compte.nouveaux)} nouveau{compte.nouveaux > 1 ? "x" : ""} client{compte.nouveaux > 1 ? "s" : ""}
            </Etat>
          )}
          {compte.deja > 0 && (
            <Etat>
              {nombre(compte.deja)} déjà client{compte.deja > 1 ? "s" : ""}
            </Etat>
          )}
          {lecture.doubles > 0 && <Etat>{nombre(lecture.doubles)} en double</Etat>}
          {compte.aVerifier > 0 && (
            <Etat ton="ambre">
              {compte.aVerifier} adresse{compte.aVerifier > 1 ? "s" : ""} à vérifier
            </Etat>
          )}
          {genresADire > 0 && <Etat ton="ambre">{nombre(genresADire)} devis ou facture ?</Etat>}
          {/* Un nom tapé retire sa pièce du compte : elle se range (comme sur la planche). */}
          {sansNomRestant > 0 && <Etat ton="ambre">{nombre(sansNomRestant)} sans nom</Etat>}
          {lecture.ignorees > 0 && (
            <Etat>
              {nombre(lecture.ignorees)} ligne{lecture.ignorees > 1 ? "s" : ""} ni devis ni facture
            </Etat>
          )}
        </div>
      )}

      {montrerColonnes && (
        <>
          <Rubrique>Colonnes</Rubrique>
          <p className="-mt-[4px] mb-[10px] text-[14.5px] leading-[1.45]" style={{ color: colors.inkSoft }}>
            Cause hésite sur une colonne. Vérifiez, et changez ce qui ne va pas.
          </p>
          <div className="rounded-[14px] px-[18px] py-[4px]" style={{ backgroundColor: colors.card }} data-atlas="colonnes-tableau">
            {[...reconnaissance.hesite, ...CHAMPS_DU_TABLEAU.filter((c) => !reconnaissance.hesite.includes(c))].map((champ, rang) => (
              <ChoixDeColonne
                key={champ}
                champ={champ}
                premier={rang === 0}
                hesite={reconnaissance.hesite.includes(champ)}
                candidats={reconnaissance.candidats[champ] ?? []}
                entetes={grille[0]}
                valeurs={grille.slice(1)}
                choisie={colonnes[champ] === undefined ? (reconnaissance.colonnes[champ] ?? null) : colonnes[champ]!}
                repondu={colonnes[champ] !== undefined || (champ === "Type" && genreFixe !== null)}
                genreFixe={champ === "Type" ? genreFixe : null}
                choisir={(v) => {
                  if (champ === "Type" && (v === "devis" || v === "facture")) {
                    setGenreFixe(v);
                    setColonnes((c) => ({ ...c, Type: null }));
                  } else {
                    if (champ === "Type") setGenreFixe(null);
                    setColonnes((c) => ({ ...c, [champ]: v === "" ? null : Number(v) }));
                  }
                  // Une autre colonne change les clients lus : les réponses d'avant
                  // ne valent plus (comme sur la planche).
                  setChoix({});
                }}
              />
            ))}
          </div>
          {datesDouteuses && exempleDate && (
            <div className="mt-[12px] rounded-[14px] px-[16px] pb-[2px] pt-[10px]" style={{ backgroundColor: colors.carteAmbreFond }} data-atlas="ordre-des-dates">
              <p className="text-[14.5px] font-semibold leading-[1.4]" style={{ color: colors.carteAmbreTexte }}>
                « {exempleDate} » se lit comment ?
              </p>
              {(["jma", "mja"] as const).map((o, rang) => (
                <Radio
                  key={o}
                  premier={rang === 0}
                  pris={ordreDate === o}
                  titre={jourDeLettre(jourDuTableau(exempleDate, o)!)}
                  onClick={() => setOrdreDate(o)}
                />
              ))}
            </div>
          )}
        </>
      )}

      {aDire.length > 0 && (
        <div data-atlas="genres-a-dire">
          <Rubrique>Devis ou facture ?</Rubrique>
          <div className="rounded-[14px] px-[16px] py-[2px]" style={{ backgroundColor: colors.card }}>
            {aDire.map(({ p, rang: r }, rang) => {
              const partie = retiree(r);
              return (
                <div
                  key={p.id}
                  className="flex min-h-[64px] flex-wrap items-center justify-between gap-x-3 gap-y-2 py-[10px]"
                  style={{ boxShadow: rang === 0 ? "none" : `inset 0 1px 0 ${colors.line}` }}
                  data-retiree={partie || undefined}
                >
                  <span className="flex min-w-0 items-center gap-[6px]">
                    {!partie && (
                      <button
                        type="button"
                        data-atlas="retirer-piece"
                        aria-label="Retirer cette pièce"
                        onClick={() => corriger([r], { retiree: true })}
                        className="-ml-[10px] grid h-[44px] w-[44px] flex-none place-items-center"
                        style={{ color: colors.muted }}
                      >
                        <IconeTrait nom="croix" />
                      </button>
                    )}
                    <span className="min-w-0" style={partie ? { opacity: 0.4, textDecoration: "line-through" } : undefined}>
                      <span className="block text-[16.5px] leading-[1.25]" style={{ fontFamily: font.display }}>
                        {p.nomLu ?? "Nom illisible"}
                      </span>
                      <span className="block text-[13.5px]" style={{ color: colors.inkSoft }}>
                        {[p.numero ? `n° ${p.numero}` : null, p.jour ? dateAbregee(p.jour) : null, p.montantTtc ? enEuros(p.montantTtc) : null].filter(Boolean).join(", ") || "Rien de lu"}
                      </span>
                    </span>
                  </span>
                  {partie ? (
                    <button type="button" data-atlas="remettre-piece" onClick={() => corriger([r], { retiree: false })} className="min-h-[44px] text-[14.5px] font-semibold" style={{ color: colors.or }}>
                      Remettre
                    </button>
                  ) : (
                    <span className="flex gap-2" role="radiogroup" aria-label="Devis ou facture">
                      {(["devis", "facture"] as const).map((g) => (
                        <button
                          key={g}
                          type="button"
                          role="radio"
                          data-atlas="genre-piece"
                          aria-checked={genres[p.id] === g}
                          onClick={() => setGenres((x) => ({ ...x, [p.id]: g }))}
                          className="min-h-[44px] rounded-full px-5 text-[15px]"
                          style={{ boxShadow: `inset 0 0 0 1px ${colors.line}`, color: colors.ink }}
                        >
                          {g === "devis" ? "Devis" : "Facture"}
                        </button>
                      ))}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {lecture && (
        <div data-atlas="par-client">
          <Rubrique>Par client</Rubrique>
          <div className="rounded-[14px] px-[16px] py-[2px]" style={{ backgroundColor: colors.card }}>
            {[...avecQuestion, ...montres].map((carte, rang) => (
              <ClientLu
                key={carte.cle}
                carte={carte}
                vrai={groupes.find((g) => g.cle === carte.cle)}
                premier={rang === 0}
                choisir={(c) => setChoix((x) => ({ ...x, [carte.cle]: c }))}
                retiree={retiree}
                corriger={corriger}
                connus={connus}
                // Parti de sa fiche, tout se range chez lui : son nom ne se change pas ici.
                modifiable={!pourLeClient}
              />
            ))}
            {affichage.sansNom.map((l, rang) => (
              <SansNomLu
                key={l.rang}
                ligne={l}
                premier={rang === 0 && avecQuestion.length + montres.length === 0}
                illisible={lot.quoi === "pdf"}
                retiree={retiree}
                corriger={corriger}
                tape={corrections[l.rang]?.nom}
              />
            ))}
          </div>
          {autres.length > 0 && (
            <button
              type="button"
              data-atlas="montrer-les-autres"
              onClick={() => setTousMontres(true)}
              className="mt-[14px] block min-h-[44px] text-left text-[14.5px]"
              style={{ color: colors.or }}
            >
              Et {nombreAccorde(autres.length, "autre client", "autres clients", nombre)}, {nombreAccorde(piecesDesAutres, "pièce", "pièces", nombre)}.
            </button>
          )}
          {plan?.ok && plan.aPart > 0 && (
            <p className="mt-[14px] text-[14.5px]" style={{ color: colors.carteAmbreTexte }}>
              {plan.aPart} pièce{plan.aPart > 1 ? "s" : ""} sans adresse d’un nom que vous dites être deux clients : elle{plan.aPart > 1 ? "s ne se rangent" : " ne se range"} pas.
            </p>
          )}
        </div>
      )}

      {envoi.quoi === "refus" && (
        <p role="alert" data-atlas="refus-tableau" className="mt-[18px] text-[15px] leading-[1.55]" style={{ color: colors.alert }}>
          {envoi.raison}
        </p>
      )}

      {/* Des PDF déjà arrivés restent à ranger : choisir un autre fichier les
          laisserait sans écran. */}
      {lot.quoi === "tableau" && (
        <button
          type="button"
          onClick={autreFichier}
          className="mt-[18px] min-h-[44px] text-[15px]"
          style={{ color: colors.inkSoft }}
        >
          Choisir un autre fichier
        </button>
      )}
      {children}

      {/* Le geste, sous le pouce, au-dessus de la barre du bas : la liste peut
          faire dix écrans. Il dit ce qui manque tant que rien ne peut se ranger. */}
      <div
        className="atlas-colonne-fixe z-10 px-[26px] pb-3 pt-3"
        style={{ bottom: "var(--atlas-barre)", backgroundColor: colors.cream, boxShadow: `0 -1px 0 ${colors.line}` }}
      >
        <button
          type="button"
          data-atlas="ranger-tableau"
          disabled={!peutRanger}
          onClick={() => void ranger()}
          className="atlas-plein flex min-h-[54px] w-full items-center justify-center rounded-full text-[18px] disabled:opacity-45"
          style={{ backgroundColor: colors.plein, color: colors.cream, fontFamily: font.display }}
        >
          {envoi.quoi === "en-cours" ? "Rangement…" : bouton}
        </button>
      </div>
    </section>
  );
}

function Rubrique({ children }: { children: React.ReactNode }) {
  return (
    <p className="mb-[10px] mt-[28px] text-[13px] font-semibold uppercase tracking-[0.12em]" style={{ color: colors.or }}>
      {children}
    </p>
  );
}

/** Un point ET un mot, jamais la couleur seule. */
function Etat({ ton, children }: { ton?: "vert" | "ambre"; children: React.ReactNode }) {
  const [fond, encre] =
    ton === "vert"
      ? [colors.carteVertFond, colors.carteVertTexte]
      : ton === "ambre"
        ? [colors.carteAmbreFond, colors.carteAmbreTexte]
        : [voile(colors.ink, 0.06), colors.inkSoft];
  return (
    <span
      className="inline-flex min-h-[28px] items-center gap-[7px] whitespace-nowrap rounded-[14px] px-[11px] text-[13.5px] font-semibold leading-none"
      style={{ backgroundColor: fond, color: encre }}
    >
      <span aria-hidden className="h-[7px] w-[7px] flex-none rounded-full" style={{ backgroundColor: "currentColor" }} />
      {children}
    </span>
  );
}

function Radio({ pris, titre, sous, premier, onClick }: { pris: boolean; titre: string; sous?: string; premier: boolean; onClick: () => void }) {
  return (
    <button type="button" role="radio" aria-checked={pris} onClick={onClick} className="relative flex min-h-[54px] w-full items-start gap-3 py-[10px] text-left">
      {!premier && <span aria-hidden className="absolute left-[34px] right-0 top-0 h-px" style={{ backgroundColor: colors.line }} />}
      <span className="mt-px">
        <CocheRonde pris={pris} />
      </span>
      <span className="min-w-0">
        <span className="block text-[16.5px] leading-[1.25]" style={{ fontFamily: font.display, color: colors.ink }}>
          {titre}
        </span>
        {sous && (
          <span className="mt-0.5 block text-[13.5px] leading-[1.4]" style={{ color: colors.inkSoft }}>
            {sous}
          </span>
        )}
      </span>
    </button>
  );
}

function ChoixDeColonne({
  champ,
  premier,
  hesite,
  candidats,
  entetes,
  valeurs,
  choisie,
  repondu,
  genreFixe,
  choisir,
}: {
  champ: ChampDuTableau;
  premier: boolean;
  hesite: boolean;
  /** Les colonnes entre lesquelles Atlas hésite : la question les nomme. */
  candidats: number[];
  entetes: string[];
  valeurs: string[][];
  choisie: number | null;
  repondu: boolean;
  genreFixe: "devis" | "facture" | null;
  choisir: (valeur: string) => void;
}) {
  const enAttente = hesite && !repondu;
  // La première valeur vraiment lue : la première ligne peut être vide.
  const lue = choisie !== null ? valeurs.map((l) => l[choisie] ?? "").find(Boolean) : undefined;
  // « Date 1 ou Date 2 ? Choisissez. », la phrase de la planche.
  const aide = enAttente
    ? candidats.length > 1
      ? `${candidats.map((i) => entetes[i]).join(" ou ")} ? Choisissez.`
      : "À choisir."
    : genreFixe
      ? "Toutes les lignes."
      : choisie !== null
        ? (lue ?? "Vide dans le tableau")
        : null;
  const valeur = genreFixe ?? (choisie === null ? "" : String(choisie));
  return (
    <div className="relative grid grid-cols-[104px_minmax(0,1fr)] items-center gap-x-3 gap-y-1 py-[10px]">
      {!premier && <span aria-hidden className="absolute left-0 right-0 top-0 h-px" style={{ backgroundColor: colors.line }} />}
      <label
        htmlFor={`colonne-${champ}`}
        className="text-[14.5px]"
        style={{ color: enAttente ? colors.carteAmbreTexte : colors.inkSoft, fontWeight: enAttente ? 700 : 600 }}
      >
        {champ}
      </label>
      <select
        id={`colonne-${champ}`}
        data-atlas={`colonne-${champ}`}
        value={valeur}
        onChange={(e) => choisir(e.target.value)}
        className="min-h-[44px] w-full appearance-none rounded-[10px] border-0 px-3 text-[17px] outline-none"
        style={{
          backgroundColor: colors.cream,
          color: valeur === "" ? colors.inkSoft : colors.ink,
          fontFamily: font.display,
          boxShadow: enAttente ? `inset 0 0 0 2px ${colors.carteAmbreTexte}` : "none",
        }}
      >
        <option value="">{hesite ? "À choisir" : "Pas repris"}</option>
        {champ === "Type" && <option value="devis">Que des devis</option>}
        {champ === "Type" && <option value="facture">Que des factures</option>}
        {entetes.map((e, i) => (
          <option key={i} value={String(i)}>
            {e || `Colonne ${i + 1}`}
          </option>
        ))}
      </select>
      {aide && (
        <small
          // La question passe à la ligne plutôt que de se couper : sur un
          // téléphone de 360, « Choisissez » tombait sous les points.
          className={`col-start-2 pl-3 text-[13.5px] leading-[1.35] ${enAttente ? "" : "truncate"}`}
          style={{ color: enAttente ? colors.carteAmbreTexte : colors.inkSoft, fontWeight: enAttente ? 700 : 400 }}
        >
          {aide}
        </small>
      )}
    </div>
  );
}

function EnTeteClient({
  nom,
  lieu,
  etat,
  manque = false,
  eteint = false,
  action,
}: {
  nom: string;
  lieu: string | null;
  etat: React.ReactNode;
  manque?: boolean;
  /** Toutes ses pièces retirées : il ne se range pas, il reste à sa place. */
  eteint?: boolean;
  /** Au bout du nom : le crayon qui corrige ce qui a été lu. */
  action?: React.ReactNode;
}) {
  return (
    <div className="flex min-h-[64px] items-center gap-3 pb-[6px] pt-[12px]">
      <span
        aria-hidden
        className="grid h-[44px] w-[44px] flex-none place-items-center rounded-full text-[17px]"
        style={{ backgroundColor: colors.rustTint, color: colors.rust, fontFamily: font.display, opacity: eteint ? 0.4 : 1 }}
      >
        {manque ? "?" : initialesDuClient(nom)}
      </span>
      <span className="min-w-0 flex-1" style={{ opacity: eteint ? 0.4 : 1 }}>
        <span className="block text-[18.5px] leading-[1.25]" style={{ fontFamily: font.display, color: manque ? colors.inkSoft : colors.ink }}>
          {nom}
        </span>
        {lieu && (
          <span className="mt-[2px] block truncate text-[14px]" style={{ color: colors.inkSoft }}>
            {lieu}
          </span>
        )}
        {etat && <span className="mt-[6px] block">{etat}</span>}
      </span>
      {action}
    </div>
  );
}

/** Le crayon, de l'or de « Modifier ses coordonnées » (la planche du 21 décembre 2026). */
function Crayon({ ouvrir }: { ouvrir: () => void }) {
  return (
    <button
      type="button"
      data-atlas="changer-client"
      aria-label="Changer le client"
      onClick={ouvrir}
      className="-mr-[10px] grid h-[44px] w-[44px] flex-none place-items-center self-start"
      style={{ color: colors.or }}
    >
      <IconeTrait nom="crayon" />
    </button>
  );
}

type Corriger = (rangs: readonly number[], c: CorrectionDeLigne) => void;

function ClientLu({
  carte,
  vrai,
  premier,
  choisir,
  retiree,
  corriger,
  connus,
  modifiable,
}: {
  /** Le client tel qu'il se montre : toutes ses pièces, retirées comprises. */
  carte: Groupe;
  /** Le même, tel qu'il se range : ses questions et son état viennent de lui. */
  vrai: Groupe | undefined;
  premier: boolean;
  choisir: (c: ChoixAdresse) => void;
  retiree: (rang: number) => boolean;
  corriger: Corriger;
  connus: readonly ClientConnu[];
  modifiable: boolean;
}) {
  const [ouvert, setOuvert] = useState(false);
  // Ce qu'il tape au crayon : la carte dit déjà chez qui il rangera, par la
  // règle du rangement (`rapprocherClient`), comme la planche le montrait.
  const [frappe, setFrappe] = useState<{ nom: string; telephone: string } | null>(null);
  const fermer = () => {
    setOuvert(false);
    setFrappe(null);
  };
  const g = vrai;
  const attend = !!g?.conflit && g.choix === undefined;
  const premiere = (g ?? carte).lignes.find((l) => l.telephone)?.telephone ?? null;
  const vise = ouvert && frappe?.nom.trim() ? rapprocherClient({ nom: frappe.nom, telephone: frappe.telephone }, connus) : null;
  const etat = !g ? null : vise ? (
    vise.type === "reutiliser" ? <Etat>Déjà client, ses pièces s’ajoutent</Etat> : <Etat ton="vert">Nouveau client</Etat>
  ) : attend ? (
    <Etat ton="ambre">Adresse à vérifier</Etat>
  ) : g.deja && g.choix !== "autre" && g.choix !== "deux" ? (
    <Etat>Déjà client, ses pièces s’ajoutent</Etat>
  ) : (
    <Etat ton="vert">{g.choix === "deux" ? `${g.adresses.length} nouveaux clients` : "Nouveau client"}</Etat>
  );
  // L'adresse telle qu'elle apparaît la première fois dans le fichier.
  const lieu = g?.conflit ? premiere : [(g ?? carte).adresses[0]?.lieu, premiere].filter(Boolean).join(", ") || null;
  const autres = g && g.adresses.length > 2 ? "Les autres restent sur ses pièces, comme adresses des chantiers" : "L'autre reste sur ses pièces, comme adresse du chantier";
  return (
    <div data-atlas="client-lu" style={{ boxShadow: premier ? "none" : `inset 0 1px 0 ${colors.line}` }}>
      <EnTeteClient nom={carte.nom} lieu={lieu} etat={etat} eteint={!g} action={modifiable && g && !ouvert ? <Crayon ouvrir={() => setOuvert(true)} /> : null} />
      {ouvert && g && (
        <CorrigerLeClient
          nom={g.nom}
          // Une seule adresse vaut pour toutes ses pièces ; deux, chacune pour les siennes.
          adresses={carte.adresses.length === 1 ? [{ lieu: carte.adresses[0].lieu, rangs: carte.lignes.map((l) => l.rang) }] : carte.adresses}
          telephone={premiere}
          rangs={carte.lignes.map((l) => l.rang)}
          connus={connus}
          suivre={setFrappe}
          corriger={corriger}
          fermer={fermer}
        />
      )}
      {g?.conflit === "deux" && (
        <div className="mb-[12px] ml-[56px] mt-[2px] rounded-[14px] px-[14px] pb-[2px] pt-[10px]" style={{ backgroundColor: colors.carteAmbreFond }} data-atlas="choix-adresse">
          <p className="text-[14.5px] font-semibold leading-[1.4]" style={{ color: colors.carteAmbreTexte }}>
            {g.adresses.length} adresses pour ce nom. Laquelle est la sienne ?
          </p>
          {g.adresses.map((a, k) => (
            <Radio
              key={a.norme}
              premier={k === 0}
              pris={g.choix === k}
              titre={a.lieu}
              sous={`${a.rangs.length} pièce${a.rangs.length > 1 ? "s" : ""}. ${autres}.`}
              onClick={() => choisir(k)}
            />
          ))}
          <Radio
            premier={false}
            pris={g.choix === "deux"}
            titre={`Ce sont ${g.adresses.length} clients différents`}
            sous="Une fiche par adresse, chacune avec ses pièces."
            onClick={() => choisir("deux")}
          />
        </div>
      )}
      {g?.conflit === "fiche" && g.deja && (
        <div className="mb-[12px] ml-[56px] mt-[2px] rounded-[14px] px-[14px] pb-[2px] pt-[10px]" style={{ backgroundColor: colors.carteAmbreFond }} data-atlas="choix-adresse">
          <p className="text-[14.5px] font-semibold leading-[1.4]" style={{ color: colors.carteAmbreTexte }}>
            Sa fiche dit {g.deja.adresse}. Le tableau dit {g.adresses[0].lieu}.
          </p>
          <Radio
            premier
            pris={g.choix === "meme"}
            titre="C'est le même client"
            sous={`Sa fiche garde son adresse. ${g.adresses[0].lieu} reste sur ses pièces, comme adresse du chantier.`}
            onClick={() => choisir("meme")}
          />
          <Radio
            premier={false}
            pris={g.choix === "autre"}
            titre="C'est un autre client"
            sous="Une nouvelle fiche, à l'adresse du tableau."
            onClick={() => choisir("autre")}
          />
        </div>
      )}
      <div className="mb-[12px] ml-[56px]">
        {carte.lignes.map((l, rang) => (
          <PieceRetirable key={l.rang} ligne={l} premiere={rang === 0} chantier={g && !retiree(l.rang) ? chantierDeLaLigne(g, l) : null} retiree={retiree(l.rang)} corriger={corriger} />
        ))}
      </div>
    </div>
  );
}

/**
 * Une pièce dont le nom n'a pas pu se lire : son nom se tape dessous, et son
 * adresse et son numéro se corrigent au crayon, comme ceux d'un client lu.
 */
function SansNomLu({
  ligne: l,
  premier,
  illisible,
  retiree,
  corriger,
  tape,
}: {
  ligne: LigneLue;
  premier: boolean;
  /** Un PDF : le nom était là, mais illisible. Un tableau : la case était vide. */
  illisible: boolean;
  retiree: (rang: number) => boolean;
  corriger: Corriger;
  tape: string | undefined;
}) {
  const [ouvert, setOuvert] = useState(false);
  const partie = retiree(l.rang);
  return (
    <div data-atlas="sans-nom-lu" style={{ boxShadow: premier ? "none" : `inset 0 1px 0 ${colors.line}` }}>
      <EnTeteClient
        nom="Sans nom"
        manque
        eteint={partie}
        lieu={[l.adresse, l.telephone].filter(Boolean).join(", ") || "Sans coordonnées"}
        etat={partie ? null : <Etat ton="ambre">{illisible ? "Nom illisible" : "Nom absent du tableau"}</Etat>}
        action={partie || ouvert ? null : <Crayon ouvrir={() => setOuvert(true)} />}
      />
      {ouvert && !partie && (
        <CorrigerLeClient
          nom={null}
          adresses={[{ lieu: l.adresse, rangs: [l.rang] }]}
          telephone={l.telephone}
          rangs={[l.rang]}
          connus={[]}
          corriger={corriger}
          fermer={() => setOuvert(false)}
        />
      )}
      <div className="mb-[8px] ml-[56px]">
        <PieceRetirable ligne={l} premiere chantier={partie ? null : l.chantier} retiree={partie} corriger={corriger} />
      </div>
      {/* Taper un nom ne redessine rien : redessinée sous le doigt, la
          liste bougeait, et l'appui sur « Ranger » se perdait (vu sur
          la planche, 28 octobre). */}
      {!partie && (
        <input
          data-atlas="nom-ligne"
          value={tape ?? ""}
          onChange={(e) => corriger([l.rang], { nom: e.target.value })}
          placeholder="Nom du client"
          aria-label="Nom du client"
          autoComplete="off"
          enterKeyHint="done"
          className="mb-[14px] ml-[56px] block min-h-[48px] w-[calc(100%-56px)] rounded-[6px] px-[13px] py-[11px] text-[16px]"
          style={{ backgroundColor: colors.cream, color: colors.ink }}
        />
      )}
    </div>
  );
}

/**
 * CE QUI A ÉTÉ LU, CORRIGÉ À LA MAIN : le nom, l'adresse et le numéro du
 * client (sa demande du 21 décembre 2026, *« il faut pouvoir modifier toutes
 * les infos nom adresse num »*). Seul ce qu'il a changé part : une case qu'il
 * n'a pas touchée laisse la lecture. Taper un nom propose les clients qu'il a
 * déjà, par la règle de toute l'appli (`clientsProposes`) : en toucher un
 * reprend son nom et son numéro, et ses pièces s'ajoutent à sa fiche.
 *
 * **Une case par adresse lue.** Deux adresses pour un nom : chacune se
 * corrige sur ses seules pièces, et sa question les départage ensuite ; une
 * seule case les aurait confondues, aucune laissait une adresse mal lue.
 */
function CorrigerLeClient({
  nom,
  adresses,
  telephone,
  rangs,
  connus,
  suivre,
  corriger,
  fermer,
}: {
  /** `null` : un nom illisible, qui se tape sous la pièce. */
  nom: string | null;
  /** Ses adresses lues, chacune avec ses pièces ; aucune : une case vide, pour toutes. */
  adresses: readonly { lieu: string | null; rangs: readonly number[] }[];
  telephone: string | null;
  /** Ses pièces : le nom et le numéro valent pour toutes. */
  rangs: readonly number[];
  connus: readonly ClientConnu[];
  /** Le nom et le numéro à chaque frappe : la carte dit chez qui il rangera. */
  suivre?: (frappe: { nom: string; telephone: string }) => void;
  corriger: Corriger;
  fermer: () => void;
}) {
  const lues = adresses.length > 0 ? adresses : [{ lieu: null, rangs }];
  const [n, setN] = useState(nom ?? "");
  const [a, setA] = useState(() => lues.map((x) => x.lieu ?? ""));
  const [t, setT] = useState(telephone ?? "");
  function taper(nouveau: { nom?: string; telephone?: string }) {
    const frappe = { nom: nouveau.nom ?? n, telephone: nouveau.telephone ?? t };
    setN(frappe.nom);
    setT(frappe.telephone);
    suivre?.(frappe);
  }
  // Les cases de « Ses coordonnées » (`.atlas-case`), celle de l'adresse comprise.
  const proposes = nom === null ? [] : clientsProposes({ nom: n, telephone: t }, connus, 3).filter((c) => !(c.nom === n.trim() && (c.telephone ?? "") === t.trim()));
  function garder() {
    const c: CorrectionDeLigne = {};
    if (nom !== null && n.trim() !== nom) c.nom = n;
    if (t.trim() !== (telephone ?? "")) c.telephone = t;
    if (Object.keys(c).length > 0) corriger(rangs, c);
    lues.forEach((x, k) => {
      if (a[k].trim() !== (x.lieu ?? "")) corriger(x.rangs, { adresse: a[k] });
    });
    fermer();
  }
  return (
    <div className="mb-[12px] ml-[56px] flex flex-col gap-[8px]" data-atlas="corriger-client">
      {nom !== null && (
        <input
          data-atlas="corriger-nom"
          value={n}
          onChange={(e) => taper({ nom: e.target.value })}
          placeholder="Nom du client"
          aria-label="Nom du client"
          autoComplete="off"
          className="atlas-case"
          style={{ color: colors.ink }}
        />
      )}
      {proposes.length > 0 && (
        <div className="flex flex-wrap gap-[8px]">
          {proposes.map((c) => (
            <button
              key={c.id}
              type="button"
              data-atlas="nom-propose"
              onClick={() => taper({ nom: c.nom, telephone: c.telephone ?? undefined })}
              className="min-h-[40px] rounded-full px-[14px] text-[14.5px]"
              style={{ boxShadow: `inset 0 0 0 1px ${colors.line}`, color: colors.ink, fontFamily: font.display }}
            >
              {c.nom}
            </button>
          ))}
        </div>
      )}
      {lues.map((x, k) => (
        <div key={k} data-atlas="corriger-adresse">
          <ChampAdresse
            label="Son adresse"
            placeholder="12 rue des Lilas, Nantes"
            value={a[k]}
            onChange={(v) => setA((avant) => avant.map((w, j) => (j === k ? v : w)))}
            sansLibelle
          />
        </div>
      ))}
      <input
        data-atlas="corriger-telephone"
        value={t}
        onChange={(e) => taper({ telephone: e.target.value })}
        placeholder="06 12 34 56 78"
        aria-label="Téléphone"
        type="tel"
        autoComplete="off"
        className="atlas-case"
        style={{ color: colors.ink }}
      />
      <div className="flex items-center gap-[18px]">
        <button
          type="button"
          data-atlas="valider-client"
          disabled={nom !== null && !n.trim()}
          onClick={garder}
          className="atlas-plein min-h-[44px] rounded-full px-[22px] text-[16px] disabled:opacity-45"
          style={{ backgroundColor: colors.plein, color: colors.cream, fontFamily: font.display }}
        >
          Valider
        </button>
        <button type="button" onClick={fermer} className="min-h-[44px] text-[15px]" style={{ color: colors.inkSoft }}>
          Annuler
        </button>
      </div>
    </div>
  );
}

/**
 * Une pièce lue, et la croix qui la retire avant de ranger (la facture d'une
 * autre entreprise). Dans la marge, sous l'initiale, où rien n'est posé : à
 * droite, elle repoussait le numéro sur deux lignes (la planche). Retirée,
 * elle reste barrée à sa place, et « Remettre » passe dessous.
 */
function PieceRetirable({
  ligne: l,
  premiere,
  chantier,
  retiree,
  corriger,
}: {
  ligne: LigneLue;
  premiere: boolean;
  chantier: string | null;
  retiree: boolean;
  corriger: Corriger;
}) {
  return (
    <div className="relative" style={{ boxShadow: premiere ? "none" : `inset 0 1px 0 ${colors.lineSoft}` }} data-retiree={retiree || undefined}>
      <div style={retiree ? { opacity: 0.4, textDecoration: "line-through" } : undefined}>
        <PieceLue ligne={l} chantier={chantier} />
      </div>
      {retiree ? (
        <button type="button" data-atlas="remettre-piece" onClick={() => corriger([l.rang], { retiree: false })} className="min-h-[44px] text-[14.5px] font-semibold" style={{ color: colors.or }}>
          Remettre
        </button>
      ) : (
        <button
          type="button"
          data-atlas="retirer-piece"
          aria-label="Retirer cette pièce"
          onClick={() => corriger([l.rang], { retiree: true })}
          className="absolute left-[-56px] top-1/2 grid h-[44px] w-[44px] -translate-y-1/2 place-items-center"
          style={{ color: colors.muted }}
        >
          <IconeTrait nom="croix" />
        </button>
      )}
    </div>
  );
}

function PieceLue({ ligne: l, chantier }: { ligne: LigneLue; chantier: string | null }) {
  const ref = `${l.genre === "facture" ? "Facture" : "Devis"}${l.numero ? ` n° ${l.numero}` : ""}`;
  const quand = l.jour ? dateAbregee(l.jour) : "Sans date";
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-[10px] py-[7px]" data-atlas="piece-lue">
      <span className="text-[16px] leading-[1.3]" style={{ fontFamily: font.display, fontVariantNumeric: "lining-nums" }}>
        {l.objet || ref}
      </span>
      {l.montant && (
        <span className="row-span-2 self-center text-[14.5px]" style={{ fontVariantNumeric: "tabular-nums lining-nums" }}>
          {enEuros(l.montant)}
        </span>
      )}
      <span className="col-start-1 text-[13.5px]" style={{ color: colors.inkSoft }}>
        {l.objet ? `${ref}, ${quand}` : quand}
      </span>
      {chantier && (
        <span className="col-start-1 mt-[1px] text-[13.5px]" style={{ color: colors.ink }}>
          Chantier au {chantier}
        </span>
      )}
    </div>
  );
}
