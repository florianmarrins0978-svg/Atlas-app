"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import EnTeteEcran from "@/components/atlas/EnTeteEcran";
import { usePagePrecedente } from "@/components/atlas/FlecheRetour";
import { oublierCetEcran } from "@/components/atlas/journal-navigateur";
import ChoixCivilite from "@/components/atlas/ChoixCivilite";
import ChampAdresse from "@/components/atlas/ChampAdresse";
import AvisNumeroTva from "@/components/atlas/AvisNumeroTva";
import RegistreSousLeSiret, { lireLaFicheDuClient, useFicheDuRegistre } from "@/components/atlas/RegistreSousLeSiret";
import PrimaryButton from "@/components/atlas/PrimaryButton";
import CocheRonde from "@/components/atlas/reglages/CocheRonde";
import type React from "react";
import { colors, libelleCaps, partDuSiret } from "@/lib/design-tokens";
import { casesDuClient, pastilleVue, type CiviliteClient } from "@/lib/civilite";
import { DEBUT_NUMERO_TVA } from "@/lib/autoliquidation";
import {
  annulerLeRemplissage,
  casesDuRemplissage,
  remplirDepuisLeSiret,
  type CasesDuSiret,
  type FicheDuClientProposee,
  type Remplissage,
} from "@/lib/reprise-du-registre";
import { enregistrerSesCoordonneesAction } from "./actions";

/**
 * SES COORDONNÉES À LUI — l'écran que la porte « Modifier » ouvre.
 *
 * **Sa réponse du 14 septembre 2026 devant les trois places : « la A ».**
 *
 * **Pourquoi ce n'est PAS le formulaire du chantier**, alors que le dépôt
 * refuse deux écrans pour une même saisie (`CLAUDE.md` §3) : celui-là n'écrit
 * pas la même chose. Il porte l'adresse des TRAVAUX et le micro du chantier,
 * et le client y reprend l'adresse du chantier quand il n'en a pas à lui. Le
 * rouvrir ici aurait demandé un chantier qui n'existe pas. Ce qui est commun
 * depuis le 1er novembre 2026, c'est sa MISE EN PAGE.
 *
 * **Pas de photos ici — sa décision du 1er novembre 2026**, une fois l'écran
 * vu dans l'appli : *« ajouter des photos est inutile »*. On y corrige les
 * coordonnées d'un client ; les photos vivent sur ses chantiers.
 *
 * Ce qui est commun reste commun : les pastilles de civilité
 * (`ChoixCivilite`), la case d'adresse et ses suggestions (`ChampAdresse`), la
 * règle d'enregistrement (`mettreAJourClient`). Ce qui est propre à cet écran,
 * c'est l'absence du chantier.
 */
export default function SesCoordonnees({
  clientId,
  depart,
  retour,
}: {
  clientId: string;
  depart: {
    nom: string;
    civilite: CiviliteClient | null;
    telephone: string;
    email: string;
    adresse: string;
    siret: string;
    numeroTva: string;
    codeService: string;
    aLEtranger: boolean | null;
    arrosageAutomatique: boolean | null;
    hivernageParNous: boolean | null;
  };
  retour: { href: string; libelle: string };
}) {
  const router = useRouter();
  const precedente = usePagePrecedente();
  const [nom, setNom] = useState(depart.nom);
  const [nomEnFrappe, setNomEnFrappe] = useState(false);
  const [civilite, setCivilite] = useState<CiviliteClient | null>(depart.civilite);
  const [telephone, setTelephone] = useState(depart.telephone);
  const [email, setEmail] = useState(depart.email);
  const [adresse, setAdresse] = useState(depart.adresse);
  const [siret, setSiret] = useState(depart.siret);
  const [numeroTva, setNumeroTva] = useState(depart.numeroTva || DEBUT_NUMERO_TVA);
  const [codeService, setCodeService] = useState(depart.codeService);
  // Trois états : `null` (jamais dit) reste `null` tant qu'on n'y touche pas.
  // Elle montre ce qui est en base, rien ne la coche d'elle-même : la renvoyer
  // telle quelle n'écrit que ce qu'elle a lu.
  const [aLEtranger, setALEtranger] = useState<boolean | null>(depart.aLEtranger);
  // **Une case n'écrit que si on l'a touchée.** Elle ne sait dire que oui ou
  // non, et ce qu'elle montre n'est pas toujours ce qui est en base : la case
  // de l'arrosage se coche d'elle-même pour un devis accepté qui le nomme
  // (`sonArrosage`). La renvoyer telle quelle répondait à sa place à chaque
  // correction d'un téléphone : « non » sur un fait jamais demandé, ou « oui »
  // qu'une acceptation défaite n'aurait plus retiré.
  const [arrosage, setArrosage] = useState<boolean | null>(depart.arrosageAutomatique);
  const [hivernage, setHivernage] = useState<boolean | null>(depart.hivernageParNous);
  // **Ce que le nom dit s'allume pendant qu'il tape**, comme au nouveau
  // chantier (sa règle du 29 décembre 2026 : « SARL » sur « Entreprise », Mr ou
  // Mme touché reste) : `pastilleVue`, sans le mot qu'il est en train d'écrire ;
  // ce qui s'enregistre lit le nom entier.
  const civiliteVue = pastilleVue({ nom, civilite }, nomEnFrappe);
  const civiliteDeLaFiche = pastilleVue({ nom, civilite }, false);
  const cases = casesDuClient(civiliteVue, aLEtranger);
  const [refus, setRefus] = useState<string | null>(null);

  /**
   * LE SIRET QU'IL TAPE REMPLIT SA FICHE — sa demande du 30 décembre 2026
   * (`remplirDepuisLeSiret`, `RegistreSousLeSiret`). Le SIRET déjà sur sa fiche
   * ne la redemande pas : elle se rouvrirait à chaque correction d'un
   * téléphone. Ici l'adresse est la sienne : le registre la remplace, rien ne
   * s'enregistre avant « Enregistrer », et « Annuler » la rend.
   */
  const casesDuSiret = (): CasesDuSiret => ({ nom, civilite, telephone, email, adresse, adresseClient: null, numeroTva });
  function ecrireLesCases(cases: Partial<CasesDuSiret>) {
    if (cases.nom !== undefined) setNom(cases.nom);
    if (cases.civilite !== undefined) setCivilite(cases.civilite);
    if (cases.telephone !== undefined) setTelephone(cases.telephone);
    if (cases.email !== undefined) setEmail(cases.email);
    if (cases.adresse !== undefined) setAdresse(cases.adresse);
    if (cases.numeroTva !== undefined) setNumeroTva(cases.numeroTva);
  }
  const registre = useFicheDuRegistre<FicheDuClientProposee, Remplissage>(lireLaFicheDuClient, {
    aLArrivee: (fiche) => {
      const remplissage = remplirDepuisLeSiret(fiche, casesDuSiret(), civiliteVue);
      ecrireLesCases(casesDuRemplissage(remplissage));
      return remplissage;
    },
    defaire: (remplissage) => ecrireLesCases(annulerLeRemplissage(remplissage, casesDuSiret())),
  });
  function taperLeSiret(v: string) {
    setSiret(v);
    registre.demander(v);
  }
  const [enCours, demarrer] = useTransition();

  function enregistrer() {
    setRefus(null);
    demarrer(async () => {
      const r = await enregistrerSesCoordonneesAction(clientId, {
        nom,
        civilite: civiliteDeLaFiche,
        telephone,
        email,
        adresse,
        siret,
        numeroTva,
        codeService,
        aLEtranger,
        arrosageAutomatique: arrosage === depart.arrosageAutomatique ? undefined : arrosage,
        hivernageParNous: hivernage === depart.hivernageParNous ? undefined : hivernage,
      });
      if (!r.ok) {
        setRefus(r.raison);
        return;
      }
      // **On le repose d'où il vient**, là où sa flèche mène : sa fiche, où il
      // vérifie que la correction a pris, ou la facture dont « Compléter »
      // l'a envoyé chercher le SIRET (`porteDuManque`). Sa fiche, sans journal.
      // Revenir se déclare, comme à la flèche : sans quoi la flèche de la page
      // retrouvée le renverrait ici (`FormulaireNouveauChantier`, le même geste).
      if (precedente) oublierCetEcran(window.location.pathname);
      router.push(precedente ?? retour.href);
    });
  }

  return (
    <div className="pb-[86px]">
      <EnTeteEcran retour={retour} titre="Ses coordonnées" />

      {/* **La mise en page de sa fiche client — sa planche du 1er novembre
          2026** (`appli/soignee/client-coordonnees.html`) : *« la première
          page client, je veux pas y toucher, elle est vraiment bien, tu peux
          te baser là-dessus, même pour le style et la mise en page »*. Donc
          les pastilles, le nom et le téléphone sur une rangée, les numéros
          d'une entreprise côte à côte, des intitulés courts au-dessus, les
          cases de `FormulaireNouveauChantier`. Sans vocal : on corrige une
          fiche, on ne la dicte pas. */}
      <form
        className="flex flex-col gap-3 px-6 pt-4"
        onSubmit={(e) => {
          e.preventDefault();
          enregistrer();
        }}
      >
        <ChoixCivilite valeur={civiliteVue} onChange={setCivilite} sansLegende />

        <div>
          <div aria-hidden="true" className={`mb-1 flex items-end gap-[9px] ${libelleCaps}`} style={{ color: colors.muted }}>
            <span className="min-w-0 flex-1 leading-[1.35]">Nom du client</span>
            <span className="w-[152px] flex-shrink-0 text-right leading-[1.35]">Téléphone</span>
          </div>
          <div className="flex gap-[9px]">
            <div className="min-w-0 flex-1">
              <Case libelle="Nom du client" valeur={nom} onChange={setNom} enFrappe={setNomEnFrappe} placeholder="Bernard" />
            </div>
            {/* Le numéro à largeur FIXE, le nom prend ce qui reste : un nom
                trop long se tronque sans rien coûter, un numéro tronqué ne se
                rappelle pas (la mesure de sa fiche, 152 px). */}
            <div className="w-[152px] flex-shrink-0">
              <Case libelle="Téléphone" valeur={telephone} onChange={setTelephone} placeholder="06 12 34 56 78" type="tel" aDroite />
            </div>
          </div>
        </div>

        {/* **Entreprise : le SIRET et le n° TVA ; Public : le SIRET et le code
            service, sur UNE rangée** — comme sa fiche (`casesDuClient`). Ils
            s'impriment sous le nom du client, sur le devis et la facture.
            Repassé sur Mr ou Mme, ils se cachent sans rien effacer. Le SIRET a
            un peu plus de place (`partDuSiret`). Pas de n° de TVA pour
            une mairie : la sous-traitance ne vaut pas pour elle. Une entreprise
            à l'étranger n'a pas de SIRET (sa réponse A du 27 décembre 2026) :
            sa case part, le n° TVA reste. */}
        {(cases.siret || cases.numeroTva) && (
          <div>
            <div className="flex gap-3">
              {cases.siret && (
                <div className={partDuSiret}>
                  <Intitule>SIRET</Intitule>
                  <Case libelle="SIRET" valeur={siret} onChange={taperLeSiret} placeholder="812 345 678 00021" repere="siret-client" />
                </div>
              )}
              {cases.numeroTva && (
                <div className="min-w-0 flex-1">
                  <Intitule>N° TVA</Intitule>
                  <Case
                    libelle="N° TVA intracommunautaire"
                    valeur={numeroTva}
                    onChange={setNumeroTva}
                    placeholder="FR00812345678"
                    repere="tva-client-fiche"
                  />
                </div>
              )}
              {cases.codeService && (
                <div className="min-w-0 flex-1">
                  <Intitule>Code service</Intitule>
                  <Case libelle="Code service" valeur={codeService} onChange={setCodeService} placeholder="Sur la commande" repere="code-service-client" />
                </div>
              )}
            </div>
            {/* Le numéro tiré du SIRET se PROPOSE, il ne s'écrit jamais seul :
                « Le mettre » est son geste (`AvisNumeroTva`). */}
            {cases.siret && cases.numeroTva && <AvisNumeroTva siret={siret} numeroTva={numeroTva} onMettre={setNumeroTva} />}
            {/* Le registre se lit par le SIRET : sans sa case, à l'étranger, rien à lire. */}
            {cases.siret && <RegistreSousLeSiret etat={registre.pour(siret)} civilite={civiliteVue} onAnnuler={registre.annuler} />}
          </div>
        )}
        {/* **« À l'étranger », sous les numéros** (sa planche
            `appli/soignee/entreprise-a-l-etranger.html`, la A) : la case ronde
            de l'arrosage. Cochée, la case SIRET part, sans rien effacer, et sa
            facture part en PDF (`recoitLaFactureElectronique`). */}
        {cases.aLEtranger && (
          <div className="-mt-1 flex flex-col">
            <Coche libelle="À l'étranger" pris={aLEtranger === true} onClick={() => setALEtranger(aLEtranger !== true)} repere="case-etranger" />
          </div>
        )}

        <div>
          <Intitule>E-mail</Intitule>
          <Case libelle="E-mail" valeur={email} onChange={setEmail} placeholder="bernard@exemple.fr" type="email" />
        </div>
        <div>
          <Intitule>Son adresse</Intitule>
          <ChampAdresse label="Son adresse" placeholder="12 rue des Lilas, Nantes" value={adresse} onChange={setAdresse} sansLibelle />
        </div>

        {/* **Son arrosage, puis son hivernage** (sa planche du 5 novembre
            2026) : la même chose que les deux questions de sa fiche, pour un
            client équipé par un autre, ou une réponse à corriger. La seconde
            case n'existe que sous la première cochée. */}
        <div className="mt-1 flex flex-col">
          <Coche libelle="Arrosage automatique" pris={arrosage === true} onClick={() => setArrosage(arrosage !== true)} repere="case-arrosage" />
          {arrosage === true && (
            <Coche
              libelle="Vous faites son hivernage"
              pris={hivernage === true}
              onClick={() => setHivernage(hivernage !== true)}
              repere="case-hivernage"
            />
          )}
        </div>

        {/* Un refus se lit là où le geste se fait, et il porte sa raison. */}
        {refus && (
          <p role="alert" className="text-[14px] font-semibold" style={{ color: colors.alert }}>
            {refus}
          </p>
        )}

        <div className="mt-2">
          <PrimaryButton onClick={enregistrer} disabled={enCours} pleineLargeur repere="enregistrer-coordonnees">
            {enCours ? "Enregistrement…" : "Enregistrer"}
          </PrimaryButton>
        </div>
      </form>

    </div>
  );
}

/** Une case à cocher, la pastille des choix de l'appli (`CocheRonde`). */
function Coche({ libelle, pris, onClick, repere }: { libelle: string; pris: boolean; onClick: () => void; repere: string }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={pris}
      onClick={onClick}
      data-atlas={repere}
      className="flex min-h-[48px] items-center gap-3 text-left text-[16px]"
      style={{ color: colors.ink, WebkitTapHighlightColor: "transparent" }}
    >
      <CocheRonde pris={pris} />
      {libelle}
    </button>
  );
}

/** L'intitulé court au-dessus d'une case, celui de sa fiche client. */
function Intitule({ children }: { children: React.ReactNode }) {
  return (
    <div aria-hidden="true" className={`mb-1 ${libelleCaps}`} style={{ color: colors.muted }}>
      {children}
    </div>
  );
}

/** Une case, celle de sa fiche client : son nom se lit au lecteur d'écran, l'intitulé est au-dessus. */
function Case({
  libelle,
  valeur,
  onChange,
  placeholder,
  type = "text",
  repere,
  aDroite = false,
  enFrappe,
}: {
  libelle: string;
  valeur: string;
  onChange: (v: string) => void;
  placeholder: string;
  type?: "text" | "tel" | "email";
  repere?: string;
  aDroite?: boolean;
  /** Dit quand la case est sous ses doigts, et quand il la quitte. */
  enFrappe?: (dedans: boolean) => void;
}) {
  return (
    <input
      type={type}
      value={valeur}
      placeholder={placeholder}
      aria-label={libelle}
      onChange={(e) => onChange(e.target.value)}
      onFocus={enFrappe && (() => enFrappe(true))}
      onBlur={enFrappe && (() => enFrappe(false))}
      data-atlas={repere}
      className="atlas-case"
      style={{
        color: colors.ink,
        ...(aDroite ? { textAlign: "right" as const, fontVariantNumeric: "tabular-nums" } : null),
      }}
    />
  );
}
