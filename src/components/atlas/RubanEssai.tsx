import Link from "next/link";
import { colors, font, voile } from "@/lib/design-tokens";
import { texteDuRuban, type EtatAcces } from "@/lib/abonnements";
import { PORTE_DE_MON_ENTREPRISE } from "@/lib/mentions-manquantes";

/**
 * LE RUBAN DE L'ESSAI — en tête de l'accueil, et nulle part ailleurs.
 *
 * Sa planche du 10 septembre 2026 (`appli/l-essai-et-ce-qui-est-ferme.html`) :
 * le compteur se pose sur le seul écran qu'il ouvre tous les matins. Une carte
 * posée au milieu se ferait dépasser par les chantiers du jour ; une fenêtre
 * qui s'ouvre se ferme sans être lue.
 *
 * **Or tant que tout va bien, rouge d'alerte à trois jours de la fin, et au
 * 16ᵉ jour.** Rien d'autre ne bouge : ni fenêtre, ni message à écarter — un
 * artisan sur un chantier n'a pas à fermer une boîte pour voir son planning.
 *
 * Les mots viennent de `texteDuRuban` : l'écran n'en décide aucun.
 */
export default function RubanEssai({ etat }: { etat: EtatAcces }) {
  // Un abonnement résilié porte le même ruban que l'essai terminé : même
  // lecture seule, même seul geste pour rouvrir (`etatDeLAcces`).
  const chaud = etat.statut !== "en-cours" || etat.alerte;
  return (
    <LigneDuRuban
      atlas="ruban-essai"
      etat={etat.statut}
      chaud={chaud}
      texte={texteDuRuban(etat)}
      href="/reglages/abonnement"
      atlasDuLien="ruban-essai-sabonner"
      lien="S’abonner"
    />
  );
}

/**
 * CE QUE LA FACTURE CAUSE ATTEND, sous le ruban : sa B du 27 décembre 2026
 * (`appli/soignee/siret-a-l-abonnement.html`). Le même dessin, au ton calme :
 * elle ne compte pas les jours, elle demande une case. Sa phrase et quand elle
 * parle : `phraseDeLaFactureCause`.
 */
export function RubanFactureCause({ texte }: { texte: string }) {
  return (
    <LigneDuRuban
      atlas="ruban-facture-cause"
      chaud={false}
      texte={texte}
      href={PORTE_DE_MON_ENTREPRISE}
      atlasDuLien="ruban-facture-cause-completer"
      lien="Compléter"
    />
  );
}

/** Une ligne du ruban : une phrase, un seul geste, l'or quand rien ne presse. */
function LigneDuRuban(p: {
  atlas: string;
  etat?: string;
  chaud: boolean;
  texte: string;
  href: string;
  atlasDuLien: string;
  lien: string;
}) {
  const teinte = p.chaud ? colors.alert : colors.or;
  return (
    <div
      data-atlas={p.atlas}
      data-etat={p.etat}
      data-ton={p.chaud ? "alerte" : "calme"}
      className="flex items-center justify-between gap-3 px-[26px] py-2.5 text-[13px]"
      style={{ backgroundColor: voile(teinte, 0.1), color: teinte, fontFamily: font.body }}
    >
      <span className="font-medium">{p.texte}</span>
      <Link
        href={p.href}
        data-atlas={p.atlasDuLien}
        className="flex-none font-semibold underline underline-offset-4"
        style={{ color: teinte }}
      >
        {p.lien}
      </Link>
    </div>
  );
}
