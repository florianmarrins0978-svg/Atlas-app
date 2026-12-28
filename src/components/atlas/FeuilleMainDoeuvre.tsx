"use client";

import { nombreAccorde } from "@/lib/accord";
import { useLayoutEffect, useRef, useState } from "react";
import BottomSheet from "./BottomSheet";
import IconeTrait from "./IconeTrait";
import PrimaryButton from "./PrimaryButton";
import RepartirLaMainOeuvre from "./RepartirLaMainOeuvre";
import {
  ListeDesPartenaires,
  PartenairePris,
  PastilleMesPartenaires,
  SaMarge,
  SaQuantite,
  SesGars,
} from "./PartenairesDeLaMainOeuvre";
import { CompteurDeFeuille, RangDeFeuille } from "./RangDeLaFeuille";
import { colors, font, voile } from "@/lib/design-tokens";
import { enEuros } from "@/lib/euros";
import { lireUnMontantTape } from "@/lib/import-tarifs";
import { useCaseQuiRefuse, useJusquAuGesteSuivant, type ApresUnRefus } from "./useCaseQuiRefuse";
import { margeEnPourcent } from "@/lib/prix-achat";
import {
  DUREES_MAIN_OEUVRE,
  aLaJournee,
  ligneDeSonEquipe,
  lireLaQuantiteTapee,
  mainDoeuvreAdditionnee,
  morceauDeSaLigne,
  montantDeLaMainOeuvre,
  partenaireALEcran,
  quantiteTapee,
  rangDeLaDuree,
  seCompteEnHommes,
  type ChoixDeMainOeuvre,
  type DonneesMainOeuvre,
  type LigneDeMainOeuvre,
  type PrixDePartenaire,
} from "@/lib/feuille-main-oeuvre";
import { ecrireChoix, lireChoix, repartirMainOeuvre, type QuestionMainOeuvre } from "@/lib/main-oeuvre-dictee";

/**
 * ─── LA FEUILLE « MAIN D'ŒUVRE » — sa planche du 1er novembre 2026 ───────────
 *
 * « + Main d'œuvre » posait une ligne vide où taper un montant. La feuille
 * montre le calcul AVANT d'ajouter : son équipe, avec les hommes et la durée
 * repris de sa dictée et son prix du jour par homme ; ou, par la pastille
 * « Mes partenaires » à droite du titre (son idée du même soir), le prix d'un
 * de ses partenaires, multiplié par sa marge. Les règles sont dans
 * `src/lib/feuille-main-oeuvre.ts`, et l'action les rejoue côté serveur
 * (`ligneDuChoix`).
 *
 * **Le devis et la facture la montent** depuis le 4 novembre 2026 (planche
 * `appli/soignee/facture.html`, page « ts ») : *« le bouton ma TVA, main
 * d'œuvre, est le même qu'à l'ancienne »*. La facture ne la monte que pour
 * poser une ligne : ses lignes ne gardent pas de part de main d'œuvre
 * (`lignes_facture` n'a ni le drapeau ni la part, §459), il n'y a donc rien
 * à répartir, et « Où la mettre » ne s'y montre pas.
 *
 * **Tout s'additionne, sur une seule ligne** — sa demande du 25 décembre
 * 2026 : *« je dois pouvoir cliquer sur la main d'œuvre 2 jours 1 homme, puis
 * passer sur mes partenaires, sélectionner leur prix, ajouter par exemple
 * 2 gars 1 journée ou 1,5 journée, et que tout s'additionne avant de cliquer
 * sur ajouter »*. Son équipe et chaque partenaire pris restent réglés côte à
 * côte, chacun avec sa croix ; le total les additionne, avec la ligne que la
 * pièce porte déjà, par la règle que le serveur rejoue
 * (`mainDoeuvreAdditionnee`). La feuille ne se rouvre donc plus sur cette
 * ligne pour la changer (planche du 18 novembre 2026) : ce qu'elle ajoute
 * s'y additionne. La ligne se corrige sur la pièce, à ses cases.
 */
type Props = {
  ouverte: boolean;
  donnees: DonneesMainOeuvre;
  /**
   * La ligne de main d'œuvre déjà sur la pièce, dans la TVA où il a appuyé :
   * ce que la feuille ajoute s'y additionne, et son total la compte. Absente
   * (la facture, un devis sans elle) : la ligne s'ajoute.
   */
  saLigne?: { quantite: string; prixUnitaire: string; unite?: string | null; aChiffrer?: boolean | null; hommesMainDoeuvre?: number | null };
  /**
   * La répartition, quand la pièce sait la garder (le devis) : les travaux de
   * la TVA où il a appuyé qui ont leur prix, et ce qui pose les parts.
   * Absente, la feuille ne propose que la ligne.
   */
  repartition?: {
    /** Avec ce que chaque ligne vaut déjà : sur une ligne, c'est le prix qu'elle garde. */
    travaux: readonly { id: string; libelle: string; montant: string }[];
    onRepartir: (choix: ChoixDeMainOeuvre[], parts: Record<string, number>) => void;
  };
  onValider: (choix: ChoixDeMainOeuvre[]) => void;
  onFermer: () => void;
};

export default function FeuilleMainDoeuvre(props: Props) {
  // Le contenu ne vit que feuille ouverte : chaque ouverture repart de la
  // dictée et de ses tarifs, jamais d'un essai abandonné.
  return (
    <BottomSheet open={props.ouverte} onBackdropClick={props.onFermer}>
      <Contenu {...props} />
    </BottomSheet>
  );
}

const virgule = (n: number | string) => String(n).replace(".", ",");

/** Un partenaire pris dans la feuille, tel qu'il le règle. */
type ReglageDuPartenaire = {
  cle: string;
  prix: PrixDePartenaire;
  quantite: string;
  /** Le cran de la durée, quand il se paie à la journée. */
  rang: number;
  hommes: number;
  margeTapee: string;
};

function Contenu({ donnees, saLigne, repartition, onValider, onFermer }: Props) {
  const travaux = repartition?.travaux ?? [];
  const [vue, setVue] = useState<"calcul" | "liste">("calcul");
  // Son équipe, reprise de sa dictée ; il peut la retirer quand seuls ses
  // partenaires font le travail.
  const [avecEquipe, setAvecEquipe] = useState(true);
  const [hommes, setHommes] = useState(Math.min(20, Math.max(1, donnees.hommes ?? 1)));
  const [rang, setRang] = useState(rangDeLaDuree(donnees.jours));
  const [tarif, setTarif] = useState(donnees.tarifJour ? virgule(Number(donnees.tarifJour)) : "");
  const [partenaires, setPartenaires] = useState<ReglageDuPartenaire[]>([]);
  const prochaineCle = useRef(0);
  // « Où la mettre » : la barre de l'appli, celle d'« Avant de chiffrer »
  // (`RepartirLaMainOeuvre`), et non une seconde barre. Sur une ligne d'abord,
  // comme la planche : répartir est un choix, pas l'habitude.
  const [ou, setOu] = useState(ecrireChoix({ mode: "ligne", parts: {}, retires: [] }));

  // **Le calcul reste à l'écran, juste au-dessus du bouton** : sa demande du
  // 16 décembre 2026, *« quand je fais 2 jours, 2 hommes avec le prix de mes
  // partenaires, ça doit s'afficher »*. La feuille d'un partenaire au temps (sa
  // carte, ses gars, la durée, la marge) dépasse un téléphone, et le pied collé
  // au bas recouvrait le calcul : il ajoutait un montant qu'il ne voyait pas.
  // Le cadré colle donc au-dessus du pied quand la feuille défile, et reste à
  // sa place quand tout tient. La hauteur du pied se MESURE (elle suit ce
  // qu'il porte) : une hauteur recopiée ici divergerait au premier changement.
  const [pied, setPied] = useState<HTMLDivElement | null>(null);
  const [auDessusDuPied, setAuDessusDuPied] = useState(0);
  useLayoutEffect(() => {
    if (!pied) return;
    const mesurer = () => setAuDessusDuPied(pied.offsetHeight + parseFloat(getComputedStyle(pied).bottom));
    mesurer();
    const observateur = new ResizeObserver(mesurer);
    observateur.observe(pied);
    return () => observateur.disconnect();
  }, [pied]);

  // **Une seule phrase de refus pour la feuille, la dernière** (`useCaseQuiRefuse`),
  // et un seul « vient de refuser » pour toutes ses cases : le prix du jour
  // comme la quantité de chaque partenaire éteignent le bouton.
  const [refus, setRefus] = useState<string | null>(null);
  const apresLeRefus = useJusquAuGesteSuivant();
  // **Le prix du jour se lit comme tout montant tapé** (`lireUnMontantTape`,
  // vague 2 des doublons, 17 décembre 2026). Lu comme une quantité, qui retire
  // tout ce qui n'est pas chiffre, « 12/03 » valait 1 203 € le jour et « 1e3 »
  // 13 €. **Et un prix refusé ne devient pas « à chiffrer »** (revue des oublis
  // du lot du prix négatif) : « -50 » se lisait comme une case vide, la ligne
  // partait sans prix, sans un mot. Le bouton s'éteint pendant la frappe ; la
  // case quittée sur un refus reprend ce qu'elle portait, et la phrase vient à
  // la place du calcul (`useCaseQuiRefuse`).
  const lireLeTarif = (v: string) => lireUnMontantTape(v, "un prix");
  const tarifTape = lireLeTarif(tarif);
  const tarifLu = tarifTape.ok ? tarifTape.montant : null;
  const caseTarif = useCaseQuiRefuse({ valeur: tarif, poser: setTarif, lire: lireLeTarif, dire: setRefus, apresLeRefus });

  // Un autre choix retire la phrase : dite en dernier, elle cachait le calcul
  // qui venait de changer (la règle de l'avoir, `ARCHITECTURE.md` §730).
  const changerLePartenaire = (cle: string, change: Partial<ReglageDuPartenaire>) => {
    setRefus(null);
    setPartenaires((liste) => liste.map((r) => (r.cle === cle ? { ...r, ...change } : r)));
  };

  // Chaque morceau, tel que l'écran le chiffre : son équipe, puis chaque partenaire.
  const equipe = avecEquipe
    ? {
        ligne: ligneDeSonEquipe(hommes, DUREES_MAIN_OEUVRE[rang].jours, tarifLu),
        choix: tarifTape.ok
          ? ({ qui: "equipe", hommes, jours: DUREES_MAIN_OEUVRE[rang].jours, tarif: tarifLu } satisfies ChoixDeMainOeuvre)
          : null,
        calcul:
          tarifLu === null
            ? "Sans prix du jour par homme, la ligne arrivera à chiffrer."
            : `${nombreAccorde(hommes, "homme", "hommes")} × ${DUREES_MAIN_OEUVRE[rang].libelle} × ${virgule(Number(tarifLu))} €`,
      }
    : null;
  const deSesPartenaires = partenaires.map((r) => {
    // La marge de la case, relue par la règle de Réglages : « 20 » fait 20 %,
    // vide laisse la ligne à chiffrer. Le serveur relit la même case.
    const alEcran = partenaireALEcran(r.prix, {
      jours: DUREES_MAIN_OEUVRE[r.rang].jours,
      quantite: quantiteTapee(r.quantite),
      hommes: r.hommes,
      margeTapee: r.margeTapee,
    });
    return {
      ligne: alEcran.ligne,
      choix:
        alEcran.ligne === null
          ? null
          : ({
              qui: "partenaire",
              prixId: r.prix.id,
              quantite: alEcran.quantite ?? 0,
              hommes: alEcran.hommes,
              margeTapee: r.margeTapee,
            } satisfies ChoixDeMainOeuvre),
      calcul: alEcran.calcul,
    };
  });
  const morceaux = [...(equipe ? [equipe] : []), ...deSesPartenaires];
  const lignes = morceaux.flatMap((m) => (m.ligne === null ? [] : [m.ligne]));
  const choix = morceaux.every((m) => m.choix !== null) ? morceaux.flatMap((m) => (m.choix ? [m.choix] : [])) : [];
  const nouvelle = lignes.length === morceaux.length ? mainDoeuvreAdditionnee(lignes) : null;
  const montantNouveau = nouvelle?.ok ? montantDeLaMainOeuvre(nouvelle.ligne) : null;

  // Répartir demande un montant : une main d'œuvre « à chiffrer » n'a rien à partager.
  const peutRepartir = repartition !== undefined && travaux.length > 0 && montantNouveau !== null && Number(montantNouveau) > 0;
  const lu = lireChoix(ou);
  const dedans = travaux.filter((t) => !(lu?.retires ?? []).includes(t.id));
  const reparti = peutRepartir && lu?.mode === "reparti" && dedans.length > 0;

  // Sur une ligne, ce qu'il ajoute s'additionne à celle que la pièce porte
  // déjà ; réparti, les parts s'ajoutent aux travaux et sa ligne reste.
  const dejaLa: LigneDeMainOeuvre | null = saLigne && !reparti ? morceauDeSaLigne(saLigne) : null;
  const somme = nouvelle === null ? null : dejaLa === null ? nouvelle : mainDoeuvreAdditionnee([dejaLa, ...lignes]);
  const montant = somme?.ok ? montantDeLaMainOeuvre(somme.ligne) : null;
  const refusDeLaSomme = somme !== null && !somme.ok ? somme.raison : null;
  const pret = choix.length > 0 && somme?.ok === true;

  const question: QuestionMainOeuvre = {
    total: montantNouveau ?? "0",
    detail: "",
    prixJourHomme: tarifLu ?? "",
    travaux: travaux.map((t) => ({ cle: t.id, libelle: t.libelle, part: 0, grille: null, prixSurUneLigne: t.montant })),
    engins: [],
    hommes,
    jours: DUREES_MAIN_OEUVRE[rang].jours,
    // Ses partenaires sont déjà dans la feuille, au-dessus : la barre n'en montre pas.
    partenaires: [],
  };

  // Le calcul en clair, un rang par morceau ; seul, il s'écrit comme avant.
  const rangsDuCalcul = [
    ...morceaux.map((m) => ({ texte: m.calcul, montant: m.ligne === null ? null : montantDeLaMainOeuvre(m.ligne) })),
    ...(dejaLa ? [{ texte: "Déjà sur votre ligne", montant: montantDeLaMainOeuvre(dejaLa) }] : []),
  ];
  const alerte = refus ?? refusDeLaSomme;

  function choisir(p: PrixDePartenaire) {
    setRefus(null);
    setPartenaires((liste) => [
      ...liste,
      { cle: `${p.id}-${prochaineCle.current++}`, prix: p, quantite: "1", rang: rangDeLaDuree(donnees.jours), hommes: 1, margeTapee: margeEnPourcent(p.marge) },
    ]);
    setVue("calcul");
  }
  function reprendreSonEquipe() {
    setAvecEquipe(true);
    setVue("calcul");
  }

  return (
    <div data-atlas="feuille-mo">
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-[26px] leading-tight" style={{ fontFamily: font.display, color: colors.ink }}>
          Main d’œuvre
        </p>
        <PastilleMesPartenaires pris={partenaires.length > 0} onClick={() => setVue(vue === "liste" ? "calcul" : "liste")} />
      </div>

      {vue === "liste" ? (
        <ListeDesPartenaires partenaires={donnees.partenaires} onChoisir={choisir} onMonEquipe={reprendreSonEquipe} />
      ) : (
        <div>
          {avecEquipe && (
            <div role="group" aria-label="Votre équipe" data-atlas="mo-equipe">
              {/* Sa croix n'a de sens qu'à côté d'un partenaire : seule, son
                  équipe est la feuille, et « Annuler » la ferme. */}
              {partenaires.length > 0 && (
                <div className="flex items-center justify-between gap-2.5 pt-1">
                  <p className="text-[17px]" style={{ fontFamily: font.display, color: colors.ink }}>
                    Votre équipe
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setRefus(null);
                      setAvecEquipe(false);
                    }}
                    aria-label="Retirer votre équipe"
                    data-atlas="mo-sans-equipe"
                    className="grid h-11 w-11 flex-none place-items-center rounded-full"
                    style={{ color: colors.inkSoft }}
                  >
                    <IconeTrait nom="croix" taille={20} />
                  </button>
                </div>
              )}
              <RangDeFeuille titre="Hommes" sous={donnees.hommes ? "Repris de votre dictée" : "Votre équipe"}>
                <CompteurDeFeuille
                  nom="Hommes"
                  repere="mo-hommes"
                  valeur={String(hommes)}
                  peutMoins={hommes > 1}
                  moins={() => setHommes((h) => Math.max(1, h - 1))}
                  plus={() => setHommes((h) => Math.min(20, h + 1))}
                />
              </RangDeFeuille>
              <RangDeFeuille titre="Durée" sous={donnees.jours ? "Repris de votre dictée" : "À poser"}>
                <CompteurDeFeuille
                  nom="Durée"
                  repere="mo-duree"
                  valeur={DUREES_MAIN_OEUVRE[rang].libelle}
                  peutMoins={rang > 0}
                  moins={() => setRang((r) => Math.max(0, r - 1))}
                  plus={() => setRang((r) => Math.min(DUREES_MAIN_OEUVRE.length - 1, r + 1))}
                />
              </RangDeFeuille>
              <RangDeFeuille titre="Le jour par homme" sous={donnees.tarifJour ? "Vos tarifs" : "Aucun tarif au jour par homme"}>
                <input
                  inputMode="decimal"
                  {...caseTarif.caseProps}
                  placeholder="à chiffrer"
                  aria-label="Prix du jour par homme, en euros"
                  data-atlas="mo-tarif"
                  className="h-11 w-[104px] rounded-[10px] border-0 px-3 text-right text-[17px] outline-none"
                  style={{ backgroundColor: colors.card, boxShadow: `inset 0 0 0 1.5px ${colors.line}`, color: colors.ink }}
                />
              </RangDeFeuille>
            </div>
          )}

          {partenaires.map((r) => (
            <SonPartenaire
              key={r.cle}
              reglage={r}
              changer={(change) => changerLePartenaire(r.cle, change)}
              retirer={() => {
                setRefus(null);
                setPartenaires((liste) => liste.filter((x) => x.cle !== r.cle));
              }}
              dire={setRefus}
              apresLeRefus={apresLeRefus}
            />
          ))}

          {/* Le fond de la feuille sous le cadré : ce qui défile passe dessous,
              comme sous le pied, au lieu de transparaître dans son voile doré. */}
          <div
            className="sticky z-10 -mx-6 px-6 pt-4"
            style={{
              bottom: auDessusDuPied,
              background: `linear-gradient(to top, ${colors.cream} calc(100% - 16px), ${voile(colors.cream, 0)})`,
            }}
          >
            <div className="rounded-[10px] px-4 py-3.5" style={{ backgroundColor: voile(colors.or, 0.13) }}>
              <div
                className="text-[14.5px] tabular-nums"
                role={alerte !== null ? "alert" : undefined}
                style={{ color: alerte !== null ? colors.alert : colors.inkSoft }}
                data-atlas="mo-calcul"
              >
                {alerte !== null ? (
                  <p>{alerte}</p>
                ) : morceaux.length === 0 ? (
                  <p>Rien à ajouter.</p>
                ) : rangsDuCalcul.length === 1 ? (
                  <p>{rangsDuCalcul[0].texte}</p>
                ) : (
                  rangsDuCalcul.map((rangDuCalcul, i) => (
                    <p key={i} className="flex justify-between gap-3">
                      <span>{rangDuCalcul.texte}</span>
                      <span className="whitespace-nowrap">{rangDuCalcul.montant === null ? "à chiffrer" : enEuros(rangDuCalcul.montant)}</span>
                    </p>
                  ))
                )}
              </div>
              <p
                className="mt-1 text-[28px] leading-tight"
                style={{ fontFamily: font.display, color: colors.ink, fontVariantNumeric: "tabular-nums lining-nums" }}
                data-atlas="mo-total"
              >
                {montant === null ? "à chiffrer" : enEuros(montant)}
                {montant !== null && (
                  <small className="ml-1.5 text-[13px] font-semibold tracking-wide" style={{ fontFamily: font.body, color: colors.inkSoft }}>
                    HT
                  </small>
                )}
              </p>
            </div>
          </div>

          {peutRepartir && (
            <div className="mt-4" data-atlas="mo-ou">
              <RepartirLaMainOeuvre question={question} valeur={ou} onChange={setOu} />
            </div>
          )}

          {/* **Le bouton reste au bas de la feuille, toujours à l'écran** — sa
              plainte du 9 décembre 2026 : *« la main d'œuvre s'affiche avec les
              journées, mais je ne peux pas l'ajouter ; avant c'était
              possible »*. Depuis que la feuille montre les travaux (où la
              mettre, la barre de répartition), le bouton tombait sous eux,
              hors de l'écran d'un téléphone : rien ne disait qu'il fallait
              faire défiler la feuille. Il colle donc au bas de ce qui défile,
              et les travaux glissent dessous. `-bottom-9` et `-mb-9` le posent
              sur la marge basse de `BottomSheet` (`pb-9`), sans quoi le
              contenu passerait visible sous lui ; le dégradé est le fond de la
              feuille, comme le pied du devis. */}
          <div
            ref={setPied}
            className="sticky -bottom-9 z-10 -mx-6 -mb-9 mt-5 px-6 pb-9 pt-4"
            style={{ background: `linear-gradient(to top, ${colors.cream} calc(100% - 16px), ${voile(colors.cream, 0)})` }}
          >
            <PrimaryButton
              disabled={!pret || apresLeRefus.actif}
              repere="mo-valider"
              pleineLargeur
              onClick={() => {
                if (!pret) return;
                if (reparti && montantNouveau !== null && repartition) {
                  // Les parts telles que la barre les montre : la même règle,
                  // que le serveur rejoue avant d'écrire.
                  const parts = repartirMainOeuvre(
                    montantNouveau,
                    dedans.map((t) => t.id),
                    lu?.parts ?? {}
                  );
                  repartition.onRepartir(
                    choix,
                    Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, Number(v)]))
                  );
                } else {
                  onValider(choix);
                }
              }}
            >
              {reparti ? "Répartir la main d’œuvre" : "Ajouter la main d’œuvre"}
            </PrimaryButton>
            <button
              type="button"
              onClick={onFermer}
              className="mt-2 block min-h-[44px] w-full text-center text-[15px] font-semibold"
              style={{ color: colors.inkSoft }}
            >
              Annuler
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Un partenaire pris : sa carte et sa croix, ses gars quand il se paie au
 * temps, sa durée à la journée ou sa quantité, sa marge. Un composant par
 * partenaire, parce que sa case de quantité tient son propre refus
 * (`useCaseQuiRefuse`) ; la phrase et le bouton éteint restent ceux de la
 * feuille (`dire`, `apresLeRefus`).
 */
function SonPartenaire({
  reglage,
  changer,
  retirer,
  dire,
  apresLeRefus,
}: {
  reglage: ReglageDuPartenaire;
  changer: (change: Partial<ReglageDuPartenaire>) => void;
  retirer: () => void;
  dire: (raison: string | null) => void;
  apresLeRefus: ApresUnRefus;
}) {
  // **La quantité d'un partenaire, comme le prix du jour** (le défaut relevé le
  // 19 décembre 2026) : « -5 » restait dans la case une fois quittée.
  const caseQuantite = useCaseQuiRefuse({
    valeur: reglage.quantite,
    poser: (quantite) => changer({ quantite }),
    lire: lireLaQuantiteTapee,
    dire,
    apresLeRefus,
  });
  return (
    // Un groupe nommé par bloc : ses compteurs portent les mêmes noms que ceux
    // de son équipe, et un lecteur d'écran dit à qui ils sont.
    <div className="pt-3" role="group" aria-label={reglage.prix.societeNom} data-atlas={`mo-partenaire-${reglage.prix.id}`}>
      <PartenairePris prix={reglage.prix} onRevenir={retirer} nomDeLaCroix="Retirer ce partenaire" />
      {/* Ses gars, au même endroit et du même compteur que les siens. */}
      {seCompteEnHommes(reglage.prix.unite) && <SesGars hommes={reglage.hommes} onChange={(hommes) => changer({ hommes })} />}
      {aLaJournee(reglage.prix.unite) ? (
        <RangDeFeuille titre="Durée" sous="À poser">
          <CompteurDeFeuille
            nom="Durée"
            repere="mo-duree"
            valeur={DUREES_MAIN_OEUVRE[reglage.rang].libelle}
            peutMoins={reglage.rang > 0}
            moins={() => changer({ rang: Math.max(0, reglage.rang - 1) })}
            plus={() => changer({ rang: Math.min(DUREES_MAIN_OEUVRE.length - 1, reglage.rang + 1) })}
          />
        </RangDeFeuille>
      ) : (
        <SaQuantite prix={reglage.prix} caseProps={caseQuantite.caseProps} />
      )}
      <SaMarge prix={reglage.prix} saisie={reglage.margeTapee} onChange={(margeTapee) => changer({ margeTapee })} />
    </div>
  );
}
