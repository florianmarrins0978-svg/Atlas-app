import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import EnTeteEcran from "@/components/atlas/EnTeteEcran";
import EtatEcrit from "@/components/atlas/reglages/EtatEcrit";
import Icone from "@/components/atlas/IconeTrait";
import { colors, font } from "@/lib/design-tokens";
import { estUneRangee, periodeDuDossier, rangsDuDossierEnCours, RANGEES_EN_COURS, situationDeLaRangee, situationDuDossierEnCours } from "@/lib/acces-comptable";
import { comptableDeLaSession, dossierEnCoursDuClient } from "@/server/repositories/acces-comptables";
import { jetonDeLaSessionComptable } from "@/server/session-comptable";
import { garderLaPage } from "@/server/garde-page";
import SeDeconnecter from "../../SeDeconnecter";

export const dynamic = "force-dynamic";

export const metadata = { title: "Dossier en cours", robots: { index: false, follow: false } };

/**
 * LE DOSSIER EN COURS d'un client, chez son comptable. Sa demande du
 * 15 décembre 2026, *« qu'il puisse avoir accès en temps réel au dossier
 * comptable et voir l'évolution, pas seulement au dossier arrêté »*, sur sa
 * planche du 8 décembre (`appli/soignee/comptable-acces.html`, « Les mois en
 * cours ») : « peut encore changer », rangé en Ventes, Achats et frais,
 * Banque, et rien à télécharger avant l'arrêt.
 *
 * Une seule adresse : sans `?rangee`, les trois rangées et ce qu'elles
 * comptent ; avec, ce qu'une rangée porte. Chaque page se relit à l'ouverture
 * (`force-dynamic`) : ce que le patron ajoute, elle le voit en revenant.
 *
 * Un rang qui a sa pièce l'ouvre à côté (`ouvre`, la règle que la route
 * relit) : la photo du ticket, la facture reçue, le PDF de la vente. Un rang
 * sans pièce reste une ligne qui ne promet rien.
 */
export default async function PageDossierEnCours({
  params,
  searchParams,
}: {
  params: Promise<{ acces: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await garderLaPage();
  const { acces } = await params;
  const demandee = (await searchParams).rangee;
  const rangee = estUneRangee(demandee) ? demandee : null;
  const jeton = await jetonDeLaSessionComptable();
  const enCours = await dossierEnCoursDuClient(jeton, acces);
  if (!enCours) {
    if (!(await comptableDeLaSession(jeton))) redirect("/comptable/connexion");
    notFound();
  }
  const auClient = { href: `/comptable/clients/${acces}`, libelle: "Retour au client" };

  if (enCours === "cache") {
    return (
      <Cadre>
        <EnTeteEcran allure="soignee" assistant={false} retour={auClient} action={<SeDeconnecter />} titre="En cours" />
        <p className="mx-[22px] mt-4 text-[15.5px] leading-[1.5]" style={{ color: colors.inkSoft }} data-atlas="en-cours-cache">
          Votre client montre ses dossiers une fois arrêtés.
        </p>
      </Cadre>
    );
  }

  const rangs = rangsDuDossierEnCours(enCours);
  const periode = enCours.du > enCours.au ? situationDuDossierEnCours(enCours) : `${periodeDuDossier(enCours)}.`;

  if (rangee) {
    const nom = RANGEES_EN_COURS.find((r) => r.cle === rangee)!.nom;
    const liste = rangs[rangee];
    return (
      <Cadre>
        <EnTeteEcran
          allure="soignee"
          assistant={false}
          retour={{ href: `/comptable/clients/${acces}/en-cours`, libelle: "Retour au dossier en cours" }}
          action={<SeDeconnecter />}
          titre={nom}
          precision={periode}
        />
        <ul className="mx-[22px] mt-5 rounded-[6px] px-[18px]" style={{ backgroundColor: colors.card }} data-atlas={`rangee-${rangee}`}>
          {liste.length === 0 && (
            <li className="py-4 text-[15px]" style={{ color: colors.inkSoft }}>
              {situationDeLaRangee(rangee, liste)}
            </li>
          )}
          {liste.map((r, i) => {
            const contenu = (
              <>
                <span className="min-w-0 flex-1">
                  <span className="block text-[16px] leading-[1.3]">{r.nom}</span>
                  <span className="mt-0.5 block text-[14px]" style={{ color: r.sansPiece ? colors.carteAmbreTexte : colors.inkSoft }}>
                    {r.situation}
                  </span>
                </span>
                <span className="flex-none whitespace-nowrap text-[15px] tabular-nums" style={{ color: colors.ink }}>
                  {r.montant}
                </span>
              </>
            );
            const forme = "flex min-h-[64px] items-center gap-3 py-2.5";
            return (
              <li key={r.cle} style={i ? { borderTop: `1px solid ${colors.line}` } : undefined} data-atlas="rang">
                {r.ouvre ? (
                  <a href={`/comptable/clients/${acces}/en-cours/piece/${encodeURIComponent(r.ouvre)}`} target="_blank" rel="noopener" className={forme} data-atlas="ouvrir-piece">
                    {contenu}
                  </a>
                ) : (
                  <div className={forme}>{contenu}</div>
                )}
              </li>
            );
          })}
        </ul>
      </Cadre>
    );
  }

  return (
    <Cadre>
      <EnTeteEcran allure="soignee" assistant={false} retour={auClient} action={<SeDeconnecter />} titre="En cours" precision={periode} />
      <p className="mx-[22px] mt-3">
        <EtatEcrit ton="ambre" dataAtlas="peut-encore-changer">
          Peut encore changer
        </EtatEcrit>
      </p>
      <ul className="mx-[22px] mt-5 rounded-[6px] px-[18px]" style={{ backgroundColor: colors.card }} data-atlas="rangees">
        {RANGEES_EN_COURS.map((r, i) => (
          <li key={r.cle} style={i ? { borderTop: `1px solid ${colors.line}` } : undefined}>
            <Link href={`/comptable/clients/${acces}/en-cours?rangee=${r.cle}`} className="flex min-h-[68px] items-center gap-3.5 py-2.5" data-atlas={`ouvrir-${r.cle}`}>
              <span className="inline-flex h-11 w-11 flex-none items-center justify-center rounded-full" style={{ boxShadow: `inset 0 0 0 1px ${colors.line}`, color: colors.or }}>
                <Icone nom={r.icone} taille={21} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[18px] leading-[1.25]" style={{ fontFamily: font.display }}>
                  {r.nom}
                </span>
                <span className="mt-0.5 block text-[14px]" style={{ color: colors.inkSoft }}>
                  {situationDeLaRangee(r.cle, rangs[r.cle])}
                </span>
              </span>
              <span style={{ color: colors.chevron }}>
                <Icone nom="suivant" taille={20} epaisseur={2} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mx-[22px] mt-4 text-[14px] leading-[1.45]" style={{ color: colors.inkSoft }} data-atlas="se-telecharge-arrete">
        Il se télécharge une fois arrêté.
      </p>
    </Cadre>
  );
}

function Cadre({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ backgroundColor: colors.cream, color: colors.ink, fontFamily: font.body, minHeight: "100dvh" }}>
      <div className="mx-auto max-w-[560px] pb-16">{children}</div>
    </div>
  );
}
