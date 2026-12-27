"use client";

import { useState } from "react";
import { colors } from "@/lib/design-tokens";
import ChoixEnRangees from "@/components/atlas/reglages/ChoixEnRangees";
import PlageTon from "@/components/atlas/reglages/PlageTon";
import { reglerExigibiliteAction } from "./actions";
import { laLoiFixeLeRegime, type Exigibilite } from "@/lib/exigibilite-tva";
import type { CeQueLOnFacture } from "@/lib/cadre-de-facturation";

/**
 * Quand la TVA devient exigible — le réglage, dans « Mon entreprise » depuis le
 * 12 septembre 2026.
 *
 * ─── IL A QUITTÉ LE RELEVÉ, ET CE N'EST PAS UN RANGEMENT ─────────────────
 *
 * Sa planche « Ma TVA, une seule logique » (`appli/ma-tva-une-seule-logique.html`,
 * validée le 12 septembre) ne veut plus qu'une logique sur le relevé : un
 * règlement noté, une TVA comptée. Le brief demandait de SUPPRIMER ce choix,
 * qu'il prenait pour « un mode manuel et un mode automatique ». Ce n'en est pas
 * un : encaissements / débits est un régime fiscal, posé le 14 août à sa
 * demande (`docs/QUESTIONS.md`), et le retirer fausserait la TVA de qui a opté
 * pour les débits. Il rejoint donc le rythme ici — deux déclarations faites aux
 * impôts, au même endroit — et ne gêne plus la lecture du relevé.
 *
 * **La phrase d'écart reste**, calculée sur la période COURANTE : c'est elle qui
 * répond à « rien ne se passe » (26 août), et un choix qui ne dit pas ce qu'il
 * change se lit comme une panne.
 *
 *
 * **Sa question du 14 août 2026 :** *« si un client décide de ne pas me payer,
 * je vais avoir des problèmes. »* Il avait raison : pour une prestation de
 * services, la TVA est due **à l'encaissement** (CGI art. 269-2-c), et les
 * débits sont une **option** qui se demande à l'administration.
 *
 * **Ce n'est pas une préférence d'écran, c'est une DÉCLARATION.** D'où la
 * phrase qui accompagne le choix : ce que le patron coche ici doit correspondre
 * à ce que les impôts savent de lui. Le même parti que la périodicité
 * (`RythmeTva`), pour la même raison — Atlas ne devine pas un régime fiscal.
 *
 * ─── RÉÉCRIT LE 26 AOÛT 2026, SUR SES DEUX PHRASES ─────────────────────────
 *
 * *« Quand le client le paye / quand je met la facture. C'est pas clair, on
 * comprend rien. Qu'est-ce que ça signifie ? »* Puis, dans la foulée :
 * *« et lorsque je change entre les deux, rien ne se passe, c'est normal ? »*
 *
 * **Le verbe manquait.** « Quand le client me paie » nomme un instant sans dire
 * ce qui s'y produit — lu seul, cela ressemble à un réglage d'affichage. Le
 * surtitre porte donc le verbe, et chaque ligne répond à « et alors ? ».
 *
 * **Et la seconde plainte n'était PAS un défaut** — contrairement à celle du
 * rythme, le même soir, qui en était un (`ARCHITECTURE.md` §193). Quand toutes
 * les factures d'un mois ont été payées dans le mois, les deux régimes tombent
 * sur le même chiffre : c'est le calcul, pas le cache. Ce qui manquait est la
 * ligne du bas, qui dit ce que le choix change sur le mois affiché — **y
 * compris quand il n'y change rien.** Sans elle, un écran qui ne bouge pas se
 * lit comme une panne.
 *
 * **Ce qui a été ÉCARTÉ, et qu'il ne faut pas reproposer :** un tableau
 * d'exemple (« facture envoyée le 28 août, payée le 12 septembre, déclarée en
 * septembre »). Retenu sur planche puis retiré par le patron le 26 août : il
 * EXPLIQUE, et un écran n'explique pas son propre fonctionnement
 * (`CLAUDE.md` §3). Deux lignes à relire chaque fois qu'il ouvre sa TVA, pour
 * une règle qu'il connaît après l'avoir lue une fois.
 * Planche : `appli/quand-je-reverse-la-tva.html`.
 *
 * **Et la phrase ne suit PAS le doigt** — voir le commentaire qui la précède :
 * elle nomme les deux régimes plutôt que « cette ligne », sans quoi elle
 * devance le grand chiffre du dessus pendant l'aller-retour avec le serveur.
 *
 * ─── CE QU'IL FACTURE DÉCIDE DE LA QUESTION, sa réponse A du 27 décembre 2026 ───
 *
 * Planche `appli/soignee/tva-d-une-vente.html`. La TVA d'une vente de biens
 * est due à sa facture, ou à l'acompte payé avant (CGI, art. 269, 2-a) :
 * « Le mois où mon client me paie » ne se propose plus à qui ne vend que des
 * biens (`laLoiFixeLeRegime`). Une seule rangée, cochée, et ni l'écart ni la
 * phrase du comptable : il n'y a rien à choisir. Le réglage reste écrit tel
 * quel, et revient s'il facture des prestations. Chez qui fait les deux, le
 * choix ne vaut plus que pour ses prestations, et le titre le dit.
 */
export default function ExigibiliteTva({
  actuelle,
  vousFacturez,
  periode,
  tvaRetenue,
  tvaAutre,
}: {
  actuelle: Exigibilite;
  /** « Vous facturez », juste en dessous : il décide de ce qui se propose ici. */
  vousFacturez: CeQueLOnFacture | null;
  /** Le mois ou le trimestre affiché, tel qu'il est écrit dans le titre. */
  periode: string;
  /** La TVA collectée de cette période sous le régime ENREGISTRÉ. */
  tvaRetenue: string;
  /** La même, sous l'autre régime. */
  tvaAutre: string;
}) {
  const [choisie, setChoisie] = useState<Exigibilite>(actuelle);
  // « Vous facturez » relit la page : le régime du serveur reprend la main
  // quand il change (une vente le fixe, des prestations le rendent).
  const [actuelleLue, setActuelleLue] = useState(actuelle);
  if (actuelleLue !== actuelle) {
    setActuelleLue(actuelle);
    setChoisie(actuelle);
  }
  const [enCours, setEnCours] = useState(false);

  async function choisir(regime: Exigibilite) {
    if (regime === choisie) return;
    setChoisie(regime);
    setEnCours(true);
    try {
      await reglerExigibiliteAction(regime);
    } catch {
      setChoisie(actuelle);
    } finally {
      setEnCours(false);
    }
  }

  const OPTIONS: { valeur: Exigibilite; titre: string; quoi: string }[] = [
    {
      valeur: "encaissements",
      titre: "Le mois où mon client me paie",
      // **Le titre dit la LOI, la ligne du dessous dit le GESTE** — 9 septembre
      // 2026. Le titre reste ce qui a été déclaré aux impôts ; mais lu seul, il
      // laisse croire qu'Atlas apprend tout seul qu'un virement est arrivé.
      // Elle disait « Une facture pas encore payée n'est pas déclarée » — vrai,
      // et muet sur ce qui la fait entrer.
      quoi: "Elle entre au relevé quand vous la marquez payée.",
    },
    {
      valeur: "debits",
      titre: "Le mois où j'envoie la facture",
      quoi: "Même si le client n'a pas encore payé.",
    },
  ];

  // **La phrase NOMME les deux régimes, elle ne dit jamais « cette ligne ».**
  //
  // Première version écartée, et par un contrôle : elle disait « X avec cette
  // ligne, Y avec l'autre », et suivait le doigt. L'écran coche en effet la
  // ligne avant que le serveur réponde — mais le grand chiffre du dessus, lui,
  // attend la réponse. Pendant cet aller-retour, la phrase annonçait déjà le
  // montant de l'autre régime tandis que « Collectée » portait encore l'ancien :
  // deux chiffres qui se contredisent dans le même écran, ce que `CLAUDE.md`
  // §4 bis interdit — et c'est toute la liste qu'on cesse alors de croire.
  //
  // En nommant les régimes, la phrase ne dépend plus de ce qui est coché : elle
  // reste vraie à chaque instant, y compris au milieu du geste.
  const memeChiffre = tvaRetenue === tvaAutre;
  const siPaye = actuelle === "encaissements" ? tvaRetenue : tvaAutre;
  const siEnvoye = actuelle === "encaissements" ? tvaAutre : tvaRetenue;

  if (laLoiFixeLeRegime(vousFacturez)) {
    return (
      <div className="mt-[18px]" data-atlas="tva-d-une-vente">
        <p className="mb-0.5 text-[14px] font-semibold" style={{ color: colors.inkSoft }}>
          Je reverse ma TVA aux impôts
        </p>
        <ChoixEnRangees
          libelle="Quand ma TVA devient exigible"
          options={[{ valeur: "vente", titre: "Le mois de la facture", quoi: "Ou celui de l'acompte, s'il est payé avant." }]}
          valeur="vente"
          // Rien à choisir : la rangée se lit, et le réglage enregistré n'est pas touché.
          onChoix={() => {}}
        />
      </div>
    );
  }

  return (
    <div className="mt-[18px]">
      {/* Le libellé en toutes lettres, et non plus en petites capitales
          espacées (planche soignée du 26 octobre 2026) : les mots, eux, sont
          ceux qu'il a validés. */}
      <p className="mb-0.5 text-[14px] font-semibold" style={{ color: colors.inkSoft }}>
        {vousFacturez === "les_deux" ? "Je reverse la TVA de mes prestations" : "Je reverse ma TVA aux impôts"}
      </p>
      <ChoixEnRangees
        libelle="Quand ma TVA devient exigible"
        options={OPTIONS}
        valeur={choisie}
        onChoix={choisir}
        enCours={enCours}
      />
      {/* **La ligne qui répond à « rien ne se passe ».** Elle est là même quand
          les deux régimes donnent le même chiffre — c'est ce cas-là, le plus
          fréquent chez lui, qui l'a fait douter de l'application. */}
      {/* **Sur la plage dorée des chiffres** (planche soignée du 26 octobre
          2026) : elle porte deux montants à retenir. Le ton suit les sept
          chartes, Nuit et Sylve comprises ; c'est ce que la plage `rustTint`
          ne savait pas faire le 3 septembre 2026 (1,14 de contraste). */}
      <div className="mt-2.5">
        <PlageTon ton="or" dataAtlas="ecart-des-regimes">
          {memeChiffre ? (
            <>
              Sur <strong>{periode}</strong>, ce choix ne change rien : <strong>{siPaye}</strong>{" "}
              dans les deux cas.
            </>
          ) : (
            <>
              Sur <strong>{periode}</strong> : <strong>{siPaye}</strong>{" "}
              en attendant le paiement,{" "}
              {/* **L'espace est posé À LA MAIN.** Écrit `</strong> dès`, il
                  disparaît à la compilation : l'écran affichait « 1 400,00 €dès
                  l'envoi », vu dans le HTML rendu et pas autrement. */}
              <strong>{siEnvoye}</strong>{" "}
              dès l&apos;envoi.
            </>
          )}
        </PlageTon>
      </div>

      <p className="mx-0.5 mt-2.5 text-[13.5px] leading-[1.45]" style={{ color: colors.inkSoft }}>
        Ce choix doit correspondre à ce que les impôts savent de vous. Dans le doute, votre comptable
        le dit en une phrase.
      </p>
    </div>
  );
}
