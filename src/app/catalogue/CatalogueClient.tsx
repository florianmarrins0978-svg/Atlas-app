"use client";

import { useState } from "react";
import { champ, Filet, libelleChamp, LigneAjout, PiedDuFormulaire, styleChamp } from "@/components/atlas/reglages/LignesSoignees";
import TiroirDesRetires from "@/components/atlas/TiroirDesRetires";
import { useRetraits } from "@/components/atlas/useRetraits";
import { colors, font } from "@/lib/design-tokens";
import { styleTitreDePaquet } from "@/components/atlas/reglages/Paquet";
import type { CarteCatalogue } from "@/lib/mots-catalogue";
import type { MotPropose } from "@/lib/mots-a-retenir";
import type { Famille } from "@/server/repositories/mots-catalogue";
import { ajouterMotAction, creerEntreeAction, ecarterMotAction, retenirMotProposeAction, retirerMotAction } from "./actions";

/**
 * Le catalogue, et ses mots par-dessus, dans la grammaire de « Mes tarifs »
 * depuis la planche du 30 novembre 2026 (`appli/soignee/mes-prix-et-catalogue.html`).
 * Mêmes mots, même ordre, mêmes gestes : les familles prennent le titre doré
 * d'un paquet, les cartes encadrées une à une deviennent les lignes d'une seule
 * plage, et les ajouts prennent la ligne en or.
 *
 * **Ses mots s'accrochent aux entrées de Cause**, chacun sur sa ligne sous
 * l'entrée (arrangement B de la planche 72, 17 août 2026). C'est ce qui fait
 * qu'une dictée « écime-moi le tilleul » est reconnue comme un élagage, avec les
 * prix et les questions qui vont avec. La ligne et « Retirer » disent qu'ils
 * sont à lui, sans couleur à expliquer (11 octobre 2026). **Rien ne retire un
 * mot de Cause** : il est commun à toutes les entreprises.
 *
 * **Retirer passe par le tiroir des retirés** depuis cette planche : le mot
 * partait sans retour.
 *
 * **Le nom d'une entrée est TOUJOURS en noir**, qu'elle soit à lui ou non (sa
 * règle du 17 août 2026) : deux couleurs de titre dans la même liste se liraient
 * comme deux natures de prestation.
 */
export default function CatalogueClient({
  prestations,
  materiels,
  proposes,
}: {
  prestations: CarteCatalogue[];
  materiels: CarteCatalogue[];
  proposes: MotPropose[];
}) {
  const [cartes, setCartes] = useState<Record<Famille, CarteCatalogue[]>>({ prestation: prestations, materiel: materiels });
  const [paquetDuRetrait, setPaquetDuRetrait] = useState<Famille | null>(null);

  const retraits = useRetraits({
    nom: "mots",
    valider: async (id) => {
      await retirerMotAction(id);
      // La liste vit dans l'état de l'écran : il l'oublie lui-même, sans quoi
      // le mot reviendrait à la fermeture du tiroir (`useRetraits`).
      setCartes((cur) => ({
        prestation: cur.prestation.map((c) => ({ ...c, mesMots: c.mesMots.filter((m) => m.id !== id) })),
        materiel: cur.materiel.map((c) => ({ ...c, mesMots: c.mesMots.filter((m) => m.id !== id) })),
      }));
    },
  });

  function poserLeMot(famille: Famille, carteId: string, mot: { id: string; mot: string }) {
    setCartes((cur) => ({
      ...cur,
      [famille]: cur[famille].map((c) => (c.id === carteId ? { ...c, mesMots: [...c.mesMots, mot] } : c)),
    }));
  }

  const refusDuRetrait = Object.values(retraits.refuses)[0] ?? null;

  return (
    <>
      {refusDuRetrait && (
        <p role="alert" className="mx-[22px] mt-4 text-[14px] font-semibold leading-[1.45]" style={{ color: colors.alert }}>
          {refusDuRetrait}
        </p>
      )}

      <MotsProposes proposes={proposes} onRetenu={(entreeId, mot) => poserLeMot("prestation", entreeId, mot)} />

      {(
        [
          ["prestation", "Prestations", "Nouvelle prestation"],
          ["materiel", "Matériels", "Nouveau matériel"],
        ] as const
      ).map(([famille, titre, nouvelle]) => (
        <div key={famille}>
          <ListeFamille
            famille={famille}
            titre={titre}
            libelleNouvelle={nouvelle}
            cartes={cartes[famille].map((c) => ({ ...c, mesMots: c.mesMots.filter((m) => !retraits.estRetire(m.id)) }))}
            onMotPose={(carteId, mot) => poserLeMot(famille, carteId, mot)}
            onRetirerMot={(id, mot) => {
              setPaquetDuRetrait(famille);
              retraits.retirer(id, `le mot « ${mot} »`);
            }}
            onCree={(entree) =>
              setCartes((cur) => ({
                ...cur,
                [famille]: [...cur[famille], { id: entree.id, nom: entree.mot, motsCommuns: [], mesMots: [], aMoi: true }],
              }))
            }
          />
          {paquetDuRetrait === famille && (
            <div className="mx-[22px]">
              <TiroirDesRetires
                dernier={retraits.dernier}
                nombre={retraits.nombre}
                onAnnuler={retraits.annuler}
                compteARebours={retraits.compteARebours}
                className="mt-3"
              />
            </div>
          )}
        </div>
      ))}
    </>
  );
}

function TitrePaquet({ children }: { children: React.ReactNode }) {
  // Le titre d'un paquet (`Paquet.tsx`), sans sa plage : la liste pose la sienne.
  return (
    <h2
      className="mb-2.5 text-[13px] font-semibold uppercase"
      style={styleTitreDePaquet}
    >
      {children}
    </h2>
  );
}

/**
 * Ce que Cause a entendu et ne connaît pas (sa demande du 17 août 2026).
 *
 * **Cause propose, il n'écrit pas.** Deux boutons, et le « non » est retenu
 * pour toujours (migration 0053). **L'extrait de la dictée est montré** :
 * « écime » seul ne lui dit rien trois semaines plus tard ; « faut m'écimer le
 * tilleul du fond » lui rend la scène, et il tranche en une seconde.
 */
function MotsProposes({
  proposes,
  onRetenu,
}: {
  proposes: MotPropose[];
  onRetenu: (entreeId: string, mot: { id: string; mot: string }) => void;
}) {
  const [restants, setRestants] = useState(proposes);
  const [enCours, setEnCours] = useState<string | null>(null);
  const [refus, setRefus] = useState<Record<string, string>>({});

  if (restants.length === 0) return null;

  async function repondre(p: MotPropose, retenir: boolean) {
    if (enCours) return;
    setEnCours(p.mot);
    try {
      if (retenir) {
        const r = await retenirMotProposeAction(p.entreeId, p.mot);
        if (!r.ok) {
          setRefus((cur) => ({ ...cur, [p.mot]: r.phrase }));
          return;
        }
        // Le mot retenu apparaît sous son entrée tout de suite : sans cela,
        // rien ne prouverait que le « oui » a servi à quelque chose.
        onRetenu(p.entreeId, r.mot);
      } else {
        await ecarterMotAction(p.mot);
      }
      setRestants((cur) => cur.filter((x) => x.mot !== p.mot));
    } finally {
      setEnCours(null);
    }
  }

  return (
    <section className="mx-[22px] mt-7">
      <TitrePaquet>Cause a entendu ces mots</TitrePaquet>
      <ul className="overflow-clip rounded-[6px] px-[18px]" style={{ backgroundColor: colors.card }}>
        {restants.map((p) => (
          <li key={p.mot} className="relative py-4">
            <Filet />
            <span className="block text-[18px] leading-[1.25]" style={{ fontFamily: font.display }}>
              « {p.mot} »
            </span>
            <p className="mt-[3px] text-[14.5px] leading-[1.45]" style={{ color: colors.inkSoft }}>
              Dans votre dictée : « {p.extrait} »
            </p>
            <p className="mt-3 text-[16px] leading-[1.4]">
              Le retenir comme un mot pour <b className="font-semibold">{p.entreeNom}</b> ?
            </p>
            {refus[p.mot] && (
              <p role="alert" className="mt-2 text-[14px] font-semibold leading-[1.45]" style={{ color: colors.alert }}>
                {refus[p.mot]}
              </p>
            )}
            <div className="mt-3 flex items-center gap-5">
              <button
                type="button"
                onClick={() => void repondre(p, true)}
                disabled={enCours === p.mot}
                className="atlas-plein min-h-[48px] rounded-full px-6 text-[16px] font-semibold disabled:opacity-40"
                style={{ backgroundColor: colors.plein, color: colors.card }}
              >
                Oui, retenir
              </button>
              <button
                type="button"
                onClick={() => void repondre(p, false)}
                disabled={enCours === p.mot}
                className="min-h-[48px] text-[16px] font-semibold disabled:opacity-40"
                style={{ color: colors.inkSoft }}
              >
                Non
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Une famille : ses entrées sur une seule plage, et la ligne pour en créer une. */
function ListeFamille({
  famille,
  titre,
  libelleNouvelle,
  cartes,
  onMotPose,
  onRetirerMot,
  onCree,
}: {
  famille: Famille;
  titre: string;
  libelleNouvelle: string;
  cartes: CarteCatalogue[];
  onMotPose: (carteId: string, mot: { id: string; mot: string }) => void;
  onRetirerMot: (id: string, mot: string) => void;
  onCree: (entree: { id: string; mot: string }) => void;
}) {
  /** L'entrée dont le champ est ouvert, ou « nouvelle ». Un seul à la fois. */
  const [ouverte, setOuverte] = useState<string | null>(null);
  const [saisie, setSaisie] = useState("");
  const [refus, setRefus] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);

  const ouvrir = (id: string | null) => {
    setOuverte(id);
    setSaisie("");
    setRefus(null);
  };

  // Les refus sont ceux du serveur, en valeur (`actions.ts`) : un mot que Cause
  // connaît déjà, un mot déjà posé ailleurs, se lisent sous le champ.
  async function poser(carte: CarteCatalogue) {
    if (enCours) return;
    setEnCours(true);
    setRefus(null);
    try {
      const r = await ajouterMotAction(famille, carte.id, saisie);
      if (!r.ok) {
        setRefus(r.phrase);
        return;
      }
      onMotPose(carte.id, r.mot);
      ouvrir(null);
    } finally {
      setEnCours(false);
    }
  }

  async function creer() {
    if (enCours) return;
    setEnCours(true);
    setRefus(null);
    try {
      const r = await creerEntreeAction(famille, saisie);
      if (!r.ok) {
        setRefus(r.phrase);
        return;
      }
      onCree(r.mot);
      ouvrir(null);
    } finally {
      setEnCours(false);
    }
  }

  const phraseDuRefus = refus && (
    <p role="alert" className="mt-2 text-[14px] font-semibold leading-[1.45]" style={{ color: colors.alert }}>
      {refus}
    </p>
  );

  return (
    <section className="mx-[22px] mt-7">
      <TitrePaquet>{titre}</TitrePaquet>
      <ul className="overflow-clip rounded-[6px] px-[18px]" style={{ backgroundColor: colors.card }}>
        {cartes.map((carte) => (
          <li key={carte.id} className="relative pt-4">
            <Filet />
            <span className="block text-[18px] leading-[1.25]" style={{ fontFamily: font.display, color: colors.ink }}>
              {carte.nom}
            </span>
            {carte.motsCommuns.length > 0 && (
              <p className="mt-[3px] text-[14.5px] leading-[1.45]" style={{ color: colors.inkSoft }}>
                Aussi appelé : {carte.motsCommuns.join(", ")}
              </p>
            )}

            <ul data-atlas="mes-mots" className="mt-2 pl-[14px]">
              {carte.mesMots.map((m) => (
                <li key={m.id} className="relative flex min-h-[52px] items-center gap-3">
                  <Filet />
                  <span className="min-w-0 flex-1 text-[16px]" style={{ color: colors.ink }}>
                    {m.mot}
                  </span>
                  <button
                    type="button"
                    aria-label={`Retirer le mot « ${m.mot} »`}
                    onClick={() => onRetirerMot(m.id, m.mot)}
                    className="min-h-[44px] pl-3 text-[15px] font-semibold"
                    style={{ color: colors.inkSoft }}
                  >
                    Retirer
                  </button>
                </li>
              ))}
              {ouverte === carte.id ? (
                <li className="relative pt-4">
                  <Filet />
                  <label className="block">
                    <span className={libelleChamp} style={{ color: refus ? colors.alert : colors.inkSoft }}>
                      Votre mot
                    </span>
                    {/* **Le mot se dit court.** Cause rapproche par inclusion :
                        « écime » attrape « écime-moi le tilleul », « écimage » non.
                        16 px : en dessous, le téléphone zoome sur le champ. */}
                    <input
                      autoFocus
                      value={saisie}
                      placeholder="Par exemple : écime"
                      onChange={(e) => {
                        setSaisie(e.target.value);
                        setRefus(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") void poser(carte);
                      }}
                      aria-label={`Votre mot pour ${carte.nom}`}
                      className={champ}
                      style={styleChamp}
                    />
                  </label>
                  {phraseDuRefus}
                  <PiedDuFormulaire onFermer={() => ouvrir(null)} onAjouter={() => void poser(carte)} enCours={enCours} />
                </li>
              ) : (
                <LigneAjout petit libelle="Ajouter un mot" onClick={() => ouvrir(carte.id)} />
              )}
            </ul>
          </li>
        ))}

        {ouverte === "nouvelle" ? (
          <li className="relative pt-4">
            <Filet />
            <label className="block">
              <span className={libelleChamp} style={{ color: refus ? colors.alert : colors.inkSoft }}>
                {libelleNouvelle}
              </span>
              <input
                autoFocus
                value={saisie}
                placeholder="Son nom"
                onChange={(e) => {
                  setSaisie(e.target.value);
                  setRefus(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void creer();
                }}
                aria-label={libelleNouvelle}
                className={champ}
                style={styleChamp}
              />
            </label>
            {phraseDuRefus}
            <PiedDuFormulaire libelle="Créer" onFermer={() => ouvrir(null)} onAjouter={() => void creer()} enCours={enCours} />
          </li>
        ) : (
          <LigneAjout libelle={libelleNouvelle} onClick={() => ouvrir("nouvelle")} />
        )}
      </ul>
    </section>
  );
}
