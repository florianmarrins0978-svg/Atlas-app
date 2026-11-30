/**
 * « Le catalogue », PROPOSÉ : le même écran, dans la grammaire des Réglages
 * soignés. Mêmes mots, même ordre, mêmes gestes ; seule la mise en page change :
 * le titre de l'écran reprend le nom du renvoi qui y mène (« Le catalogue »),
 * les familles prennent le titre doré d'un paquet, les cartes encadrées une à
 * une deviennent les lignes d'une seule plage, et retirer un mot passe par le
 * tiroir des retirés (il effaçait sans Annuler).
 *
 * Les refus sont ceux de l'appli : `refusDuMot` et `phraseDuRefus`
 * (`src/lib/mots-catalogue.ts`).
 */
import { useState } from "react";
import EnTeteEcran from "@/components/atlas/EnTeteEcran";
import TiroirDesRetires from "@/components/atlas/TiroirDesRetires";
import { useRetraits } from "@/components/atlas/useRetraits";
import { colors, font } from "@/lib/design-tokens";
import { phraseDuRefus, refusDuMot, motNettoye, type CarteCatalogue } from "@/lib/mots-catalogue";
import type { MotPropose } from "@/lib/mots-a-retenir";
import { champ, Filet, libelleChamp, LigneAjout, PiedDuFormulaire, styleChamp } from "./commun";

type Famille = "prestation" | "materiel";
let compteur = 0;
const nouvelId = () => `planche-${++compteur}`;

export default function ProposeCatalogue({
  prestations,
  materiels,
  proposes,
}: {
  prestations: CarteCatalogue[];
  materiels: CarteCatalogue[];
  proposes: MotPropose[];
}) {
  const [cartes, setCartes] = useState<Record<Famille, CarteCatalogue[]>>({ prestation: prestations, materiel: materiels });
  const [restants, setRestants] = useState(proposes);
  const [paquetDuRetrait, setPaquetDuRetrait] = useState<Famille | null>(null);

  const retraits = useRetraits({
    valider: async (id) => {
      setCartes((cur) => ({
        prestation: cur.prestation.map((c) => ({ ...c, mesMots: c.mesMots.filter((m) => m.id !== id) })),
        materiel: cur.materiel.map((c) => ({ ...c, mesMots: c.mesMots.filter((m) => m.id !== id) })),
      }));
    },
  });

  function ajouterMot(famille: Famille, carteId: string, mot: string) {
    setCartes((cur) => ({
      ...cur,
      [famille]: cur[famille].map((c) => (c.id === carteId ? { ...c, mesMots: [...c.mesMots, { id: nouvelId(), mot }] } : c)),
    }));
  }

  return (
    <div style={{ backgroundColor: colors.cream, color: colors.ink, fontFamily: font.body, minHeight: "100%" }}>
      <div className="pb-24">
        <EnTeteEcran
          allure="soignee"
          titre="Le catalogue"
          retour={{ href: "/reglages/tarifs", libelle: "Retour aux tarifs" }}
          precision="Les mots que Cause reconnaît quand vous dictez."
        />

        {restants.length > 0 && (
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
                  <div className="mt-3 flex items-center gap-5">
                    <button
                      type="button"
                      onClick={() => {
                        ajouterMot("prestation", p.entreeId, p.mot);
                        setRestants((cur) => cur.filter((x) => x.mot !== p.mot));
                      }}
                      className="atlas-plein min-h-[48px] rounded-full px-6 text-[16px] font-semibold"
                      style={{ backgroundColor: colors.plein, color: colors.card }}
                    >
                      Oui, retenir
                    </button>
                    <button
                      type="button"
                      onClick={() => setRestants((cur) => cur.filter((x) => x.mot !== p.mot))}
                      className="min-h-[48px] text-[16px] font-semibold"
                      style={{ color: colors.inkSoft }}
                    >
                      Non
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {(
          [
            ["prestation", "Prestations", "Nouvelle prestation"],
            ["materiel", "Matériels", "Nouveau matériel"],
          ] as const
        ).map(([famille, titre, nouvelle]) => (
          <div key={famille}>
            <ListeFamille
              titre={titre}
              libelleNouvelle={nouvelle}
              cartes={cartes[famille].map((c) => ({ ...c, mesMots: c.mesMots.filter((m) => !retraits.estRetire(m.id)) }))}
              tousMesMots={cartes[famille].flatMap((c) => c.mesMots.map((m) => m.mot))}
              onAjouterMot={(carteId, mot) => ajouterMot(famille, carteId, mot)}
              onRetirerMot={(id, mot) => {
                setPaquetDuRetrait(famille);
                retraits.retirer(id, `le mot « ${mot} »`);
              }}
              onCreer={(nom) =>
                setCartes((cur) => ({
                  ...cur,
                  [famille]: [...cur[famille], { id: nouvelId(), nom, motsCommuns: [], mesMots: [], aMoi: true }],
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
                  className="mt-3 mx-0!"
                />
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function TitrePaquet({ children }: { children: React.ReactNode }) {
  // Le titre d'un paquet (`Paquet.tsx`), sans sa plage : la liste pose la sienne.
  return (
    <h2
      className="mb-2.5 text-[13px] font-semibold uppercase"
      style={{ color: colors.or, letterSpacing: "0.12em", fontFamily: font.body, fontWeight: 600 }}
    >
      {children}
    </h2>
  );
}

/** Une famille : ses entrées sur une seule plage, et la ligne pour en créer une. */
function ListeFamille({
  titre,
  libelleNouvelle,
  cartes,
  tousMesMots,
  onAjouterMot,
  onRetirerMot,
  onCreer,
}: {
  titre: string;
  libelleNouvelle: string;
  cartes: CarteCatalogue[];
  tousMesMots: string[];
  onAjouterMot: (carteId: string, mot: string) => void;
  onRetirerMot: (id: string, mot: string) => void;
  onCreer: (nom: string) => void;
}) {
  /** L'entrée dont le champ est ouvert, ou « nouvelle ». Un seul à la fois. */
  const [ouverte, setOuverte] = useState<string | null>(null);
  const [saisie, setSaisie] = useState("");
  const [refus, setRefus] = useState<string | null>(null);

  const ouvrir = (id: string | null) => {
    setOuverte(id);
    setSaisie("");
    setRefus(null);
  };

  function poser(carte: CarteCatalogue) {
    const r = refusDuMot({
      mot: saisie,
      motsDuCommun: carte.motsCommuns,
      mesMotsDeLaFamille: tousMesMots,
      dejaSurCetteEntree: carte.mesMots.length,
    });
    if (r) {
      setRefus(phraseDuRefus(r));
      return;
    }
    onAjouterMot(carte.id, motNettoye(saisie) ?? saisie.trim());
    ouvrir(null);
  }

  function creer() {
    const nom = saisie.trim();
    if (!nom) {
      setRefus("Donnez-lui un nom.");
      return;
    }
    onCreer(nom);
    ouvrir(null);
  }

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

            {/* Ses mots à lui, en retrait sous l'entrée : la ligne et « Retirer »
                disent qu'ils sont à lui, sans couleur à expliquer (11 octobre 2026). */}
            <ul className="mt-2 pl-[14px]">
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
                    {/* Le mot se dit court : Cause rapproche par inclusion, « écime »
                        attrape « écime-moi le tilleul » (`MesMots.tsx`). */}
                    <input
                      autoFocus
                      value={saisie}
                      placeholder="Par exemple : écime"
                      onChange={(e) => {
                        setSaisie(e.target.value);
                        setRefus(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") poser(carte);
                      }}
                      aria-label={`Votre mot pour ${carte.nom}`}
                      className={champ}
                      style={styleChamp}
                    />
                  </label>
                  {refus && (
                    <p className="mt-2 text-[14px] font-semibold leading-[1.45]" style={{ color: colors.alert }}>
                      {refus}
                    </p>
                  )}
                  <PiedDuFormulaire onFermer={() => ouvrir(null)} onAjouter={() => poser(carte)} />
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
                  if (e.key === "Enter") creer();
                }}
                aria-label={libelleNouvelle}
                className={champ}
                style={styleChamp}
              />
            </label>
            {refus && (
              <p className="mt-2 text-[14px] font-semibold leading-[1.45]" style={{ color: colors.alert }}>
                {refus}
              </p>
            )}
            <PiedDuFormulaire libelle="Créer" onFermer={() => ouvrir(null)} onAjouter={creer} />
          </li>
        ) : (
          <LigneAjout libelle={libelleNouvelle} onClick={() => ouvrir("nouvelle")} />
        )}
      </ul>
    </section>
  );
}
