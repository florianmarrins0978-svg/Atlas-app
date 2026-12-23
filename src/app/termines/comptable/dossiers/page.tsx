import EnTeteEcran from "@/components/atlas/EnTeteEcran";
import BoutonAssistant from "@/components/atlas/BoutonAssistant";
import { colors, font } from "@/lib/design-tokens";
import { checkUp, echeanceProche, tailleEtLignes, tailleLisible } from "@/lib/pour-mon-comptable";
import { getCurrentCtx } from "@/server/session-ctx";
import { listerDossiers } from "@/server/repositories/dossiers-comptables";
import { getEntreprise } from "@/server/repositories/entreprises";
import { nomDuFec } from "@/lib/fec-import";
import { nomDeLExcel } from "@/lib/excel-du-dossier";
import { facturesRecuesLibres, pourLeCheckUp, ticketsLibres, type TicketDeLaLigne } from "@/server/repositories/pour-mon-comptable";
import { cartesDeMonComptable, verificationsDesDossiers, type VerificationDuDossier } from "@/server/repositories/verification-comptable";
import { facturesARapprocher } from "@/server/banque/questions";
import type { FactureARapprocher } from "@/lib/rapprochement-bancaire";
import { carteDeLaLigne, facturesAffichees, type ARegarder } from "../a-regarder";
import MesDossiers, { type DossierAffiche } from "./MesDossiers";
import { jourDeLettre, jourEtMois, jourIso } from "@/lib/jour";
import { periodeDuDossier } from "@/lib/acces-comptable";
import { garderLaPage } from "@/server/garde-page";
import VeilleDesNouvelles from "@/components/atlas/VeilleDesNouvelles";
import { MOT_DE_LA_CONCLUSION, TON_DE_LA_CONCLUSION } from "@/lib/attestation-comptable";
import { etatDuRetour, lignesAReprendre, messageAuComptable } from "@/lib/retour-comptable";

export const dynamic = "force-dynamic";

/**
 * MES DOSSIERS JUSTIFIÉS — écran 5 de `appli/pour-mon-comptable.html`.
 *
 * Ses demandes du 24 octobre 2026 : un menu Année pour retrouver un dossier,
 * le bilan du comptable rangé avec lui, la garde de dix ans DITE en tête, et
 * prévenir trois mois avant qu'un dossier ne soit effacé.
 */
export default async function PageMesDossiers() {
  await garderLaPage();
  const ctx = await getCurrentCtx();
  const aujourdhui = jourIso(new Date());
  const [dossiers, verifications, factures, enAttente, entreprise, cartes] = await Promise.all([listerDossiers(ctx), verificationsDesDossiers(ctx), facturesRecuesLibres(ctx), facturesARapprocher(ctx), getEntreprise(ctx), cartesDeMonComptable(ctx)]);
  const verificationDe = new Map(verifications.map((v) => [v.dossierId, v]));
  // Les tickets encore libres, pour proposer celui du même montant à côté d'un
  // rejet : seulement s'il y a des rejets, la lecture couvre toute la garde.
  const avecRejets = verifications.filter((v) => v.rejets.length > 0);
  const tickets: TicketDeLaLigne[] = avecRejets.length ? await ticketsLibres(ctx, "2000-01-01", aujourdhui) : [];

  const affiches: DossierAffiche[] = dossiers.map((d) => {
    const v = verificationDe.get(d.id);
    return {
      id: d.id,
      nom: periodeDuDossier(d),
      annee: Number(d.au.slice(0, 4)),
      detail: `Rangé le ${jourDeLettre(jourIso(d.arreteLe))}, gardé jusqu’au ${jourDeLettre(d.gardeJusquAu)}`,
      // Ses entrées, comptées par la lecture que vérifie son comptable. Un
      // dossier rangé entre les deux lectures n'a pas encore la sienne : sa
      // taille seule, plutôt qu'un « aucune ligne » faux.
      fichier: v ? tailleEtLignes(d.tailleOctets, v.total) : tailleLisible(d.tailleOctets),
      // Ses deux autres fichiers, rangés avec lui depuis le 24 novembre 2026 ;
      // un dossier d'avant n'a que son PDF, et rien ne se réécrit.
      autres: [
        ...(d.excel ? [{ forme: "excel" as const, nom: nomDeLExcel(nomDuFec(entreprise?.siret ?? null, d.du, d.au)), quoi: "Pour son tableur" }] : []),
        ...(d.fec ? [{ forme: "fec" as const, nom: nomDuFec(entreprise?.siret ?? null, d.du, d.au), quoi: "Pour son logiciel comptable" }] : []),
      ],
      echeance: echeanceProche(d.gardeJusquAu, aujourdhui) ? jourDeLettre(d.gardeJusquAu) : null,
      verification: verificationAffichee(v, tickets, enAttente),
      attestation: attestationAffichee(v),
      retour: retourAffiche(v, d),
      bilans: d.bilans.map((b) => ({ id: b.id, nature: b.nature, nom: b.fichierNom ?? (b.nature === "pdf" ? "Bilan, PDF" : "Bilan, photo"), ajoute: jourDeLettre(jourIso(b.ajouteLe)) })),
    };
  });

  return (
    <div style={{ backgroundColor: colors.cream, color: colors.ink, fontFamily: font.body, minHeight: "100%" }}>
      <div className="pb-16">
        <EnTeteEcran
          retour={{ href: "/termines/comptable", libelle: "Retour au dossier en cours" }}
          action={<BoutonAssistant />}
          actionPlacee="retour"
          assistant={false}
          titre="Mes dossiers justifiés"
        />
        <p className="mx-6 mt-2 text-[15px] leading-[1.45]" style={{ color: colors.inkSoft }}>
          Gardés dix ans avec leur bilan, puis effacés.
        </p>
        {/* **Le travail du comptable arrive sans qu'il recharge** : sa capture du
            27 octobre 2026 montrait « 0 sur 60 » sur une page ouverte avant
            que le comptable ne coche. Le même veilleur que l'accueil relit
            l'écran au retour, puis toutes les trente secondes. */}
        <VeilleDesNouvelles />
        <MesDossiers dossiers={affiches} factures={facturesAffichees(factures)} corriges={cartes} />
      </div>
    </div>
  );
}

/**
 * Où en est son comptable, et ses rejets en cartes de réponse : les mêmes
 * gestes que dans le dossier en cours. Un rejet auquel il répond change la
 * justification de la ligne, qui revient au comptable « corrigée ».
 */
function verificationAffichee(v: VerificationDuDossier | undefined, tickets: TicketDeLaLigne[], enAttente: FactureARapprocher[]): DossierAffiche["verification"] {
  if (!v || !v.suivie) return { texte: null, rejets: [] };
  const rejets = v.rejets.map(({ ligne: l, note }): ARegarder => {
    const choix = checkUp([{ id: l.id, jour: l.jour, montant: l.montant }], tickets.map(pourLeCheckUp)).get(l.id);
    const ids = choix?.genre === "relie" ? [choix.ticketId] : choix?.genre === "choix" ? choix.ticketIds : [];
    return carteDeLaLigne(l, tickets.filter((t) => ids.includes(t.id)), enAttente, note);
  });
  return { texte: `Vérifié par votre comptable : ${v.verifiees} sur ${v.total}`, rejets };
}

/**
 * L'attestation signée, rangée avec son dossier (sa planche du 27 octobre 2026) :
 * la conclusion et le jour. Périmée, elle le dit : un verdict ou une
 * justification ont bougé depuis la signature.
 */
function attestationAffichee(v: VerificationDuDossier | undefined): DossierAffiche["attestation"] {
  const a = v?.attestation;
  if (!a) return null;
  return {
    id: a.id,
    ton: TON_DE_LA_CONCLUSION[a.conclusion],
    detail: `${MOT_DE_LA_CONCLUSION[a.conclusion]}, signée le ${jourEtMois(jourIso(a.signeLe))}`,
    perimee: !a.aJour,
  };
}

/**
 * Le renvoi à corriger du comptable (sa planche du 27 octobre 2026), à la
 * place qu'il occupe : sous son compte. Tant qu'un rejet reste, la demande et
 * son mot ; plus aucun rejet, « Tout est corrigé » et de quoi le prévenir
 * depuis SA messagerie : rien ne part sans son appui.
 */
function retourAffiche(v: VerificationDuDossier | undefined, d: { du: string; au: string }): DossierAffiche["retour"] {
  const r = v?.retour;
  if (!v || !r) return null;
  const etat = etatDuRetour({ renvoyeLe: r.renvoyeLe, attestationSigneeLe: v.attestation?.signeLe ?? null, rejets: v.rejets.length, corrigees: v.corrigees });
  if (etat === "demande") {
    return { etat, titre: `Correction demandée le ${jourEtMois(jourIso(r.renvoyeLe))}`, message: r.message, texte: lignesAReprendre(v.rejets.length) };
  }
  if (etat === "corrige") {
    const m = messageAuComptable(d);
    return { etat, mailto: `mailto:${r.email ?? ""}?subject=${encodeURIComponent(m.objet)}&body=${encodeURIComponent(m.corps)}` };
  }
  return null;
}
