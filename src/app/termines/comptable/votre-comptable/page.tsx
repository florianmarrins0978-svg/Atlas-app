import { redirect } from "next/navigation";
import EnTeteEcran from "@/components/atlas/EnTeteEcran";
import BoutonAssistant from "@/components/atlas/BoutonAssistant";
import { colors, font } from "@/lib/design-tokens";
import { jourIso, jourLisible } from "@/lib/jour";
import { etatDeLaPersonne, situationDesAcces } from "@/lib/acces-comptable";
import { getCurrentCtx } from "@/server/session-ctx";
import { estProprietaire } from "@/server/autorisation";
import { accesDeLEntreprise } from "@/server/repositories/acces-comptables";
import { garderLaPage } from "@/server/garde-page";
import VotreComptable from "./VotreComptable";

export const dynamic = "force-dynamic";

/**
 * VOTRE COMPTABLE — inviter, renvoyer, retirer, et voir ce qui a été
 * téléchargé. Planche `appli/soignee/comptable-acces.html`, son « tu peux
 * coder la planche » du 14 décembre 2026.
 *
 * **Au patron seul**, et la page le revérifie : la facturation ouvre « Pour mon
 * comptable », pas cette porte. Une adresse tapée à la main revient au dossier
 * plutôt que de montrer un écran dont chaque geste serait refusé.
 *
 * **Ce qui n'est pas encore ici** (lot B) : « Ce que votre comptable voit » et
 * les mois en cours. L'accès n'ouvre aujourd'hui que les dossiers arrêtés, et
 * l'écran ne dit rien d'autre.
 */
export default async function PageVotreComptable() {
  await garderLaPage();
  const ctx = await getCurrentCtx();
  if (!(await estProprietaire(ctx))) redirect("/termines/comptable");

  const { personnes, journal } = await accesDeLEntreprise(ctx);
  const jour = (d: Date) => jourIso(d);

  return (
    <div style={{ backgroundColor: colors.cream, color: colors.ink, fontFamily: font.body, minHeight: "100%" }}>
      <div className="pb-16">
        <EnTeteEcran
          retour={{ href: "/termines/comptable", libelle: "Retour à Pour mon comptable" }}
          action={<BoutonAssistant />}
          actionPlacee="retour"
          assistant={false}
          titre="Votre comptable"
        />
        <p className="mx-6 mt-2 text-[15px] leading-[1.45]" style={{ color: colors.inkSoft }} data-atlas="situation-acces">
          {situationDesAcces(personnes)}
        </p>
        <VotreComptable
          personnes={personnes.map((p) => ({ id: p.id, nom: p.nom, email: p.email, ...etatDeLaPersonne(p, jour) }))}
          journal={journal.map((j) => ({ fichier: j.fichier, qui: `${j.nom}, ${jourLisible(jour(j.le))}` }))}
        />
      </div>
    </div>
  );
}
