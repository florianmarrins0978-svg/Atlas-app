import EnTeteEcran from "@/components/atlas/EnTeteEcran";
import { colors, font, libelleCaps } from "@/lib/design-tokens";
import { getCurrentCtx } from "@/server/session-ctx";
import { getRole } from "@/server/autorisation";
import { rubriquesReglages, situationDeLaPlateforme } from "@/lib/rubriques-reglages";
import { versionEtRetard } from "@/server/version-executee";
import { etatDeLaBase } from "@/server/retard-de-la-base";
import { etatVersionLente } from "@/server/etat-banc";
import { panneauVersionLente } from "@/lib/version-lente";
import BoutonMiseAJour from "./BoutonMiseAJour";
import SeDeconnecter from "./SeDeconnecter";
import Sommaire from "./Sommaire";
import PorteDesIdees from "./PorteDesIdees";
import { estEditeur } from "@/server/editeur";
import { nombreDIdeesNouvelles, uneIdeeVientDEtreFaite } from "@/server/repositories/idees";
import { nombreDeFacturesCauseEnAttente } from "@/server/repositories/factures-atlas";
import { nouvellesEnMots } from "@/lib/idees";
import { etatDeLaPorte } from "@/lib/factures-cause";
import { derniereIssueMiseAJour } from "./actions";
import { getEntreprise } from "@/server/repositories/entreprises";
import { liaisonDeLEntreprise } from "@/server/repositories/banque";
import { liaisonPlateforme } from "@/server/repositories/plateforme-facture";
import { plateformesOffertes } from "@/server/plateformes/catalogue";
import { situationDeLaBanque } from "@/lib/ma-banque-en-mots";
import { estBancDEssai } from "@/profil-banc";
import { garderLaPage } from "@/server/garde-page";

export const dynamic = "force-dynamic";

/**
 * Les réglages — un SOMMAIRE, et rien d'autre.
 *
 * **Refondu le 14 août 2026, à sa demande** : *« je veux que tu recrées
 * entièrement la page de réglage »*, d'après une planche qu'il avait envoyée la
 * veille — dix rubriques, une icône chacune. Avant cela, cet écran était une
 * page à défilement où s'empilait tout ce qui n'avait trouvé sa place nulle
 * part : les tarifs, les équipes du planning, la TVA, l'état de l'IA, le
 * téléchargement des données, la version. Chaque nouveau réglage l'allongeait,
 * et l'on finissait par faire défiler quatre écrans pour changer un prix.
 *
 * **Ce qui existait n'a pas été jeté : il a été RANGÉ** (`ARCHITECTURE.md`
 * §96). Chaque bloc est parti dans sa rubrique — les tarifs et les grilles de
 * prix ensemble parce que ce sont deux façons de dire le même prix, la
 * périodicité de TVA avec le régime de TVA parce que les séparer laissait deux
 * réglages fiscaux à deux endroits, les équipes du planning dans le planning.
 *
 * **Ce qui reste ici, et pourquoi.** La version exécutée : elle n'est pas un
 * réglage, c'est la réponse à « est-ce que mes correctifs sont arrivés ». Une
 * capture de cet écran doit y répondre sans qu'on ait à poser la question — la
 * cacher derrière une rubrique reviendrait à la perdre (`CLAUDE.md` §6).
 */
export default async function ReglagesPage() {
  await garderLaPage();
  const ctx = await getCurrentCtx();
  // **Le nom de l'entreprise sert à la carte qui ouvre le sommaire, et à la
  // feuille de déconnexion**, qui nomme d'où l'on sort. Lu ici plutôt que dans le composant : un écran
  // n'interroge pas la base, il affiche ce qu'on lui donne (`CLAUDE.md` §4
  // sexies), et cette lecture-ci part avec les deux autres au lieu d'ajouter un
  // aller-retour.
  const [role, etatVersion, entreprise, liaison, plateforme, editeur, ideeFaite] = await Promise.all([
    getRole(ctx),
    // **Hors espace d'essai, aucune version à l'écran** — sa demande du
    // 6 décembre 2026 : *« il n'y a pas ça dans les applis »*. Elle sert à
    // vérifier qu'un correctif est arrivé sur SON banc ; un artisan n'en fait
    // rien, et l'application en ligne la donne déjà au journal de livraison.
    estBancDEssai() ? versionEtRetard() : null,
    getEntreprise(ctx),
    liaisonDeLEntreprise(ctx),
    liaisonPlateforme(ctx),
    estEditeur(ctx),
    uneIdeeVientDEtreFaite(ctx),
  ]);
  // Le compte n'est lu qu'une fois sûr que c'est l'éditeur : `withEditeur`
  // refuserait tout autre compte, et une ligne qui n'est pas la sienne ne se
  // calcule pas.
  const nouvelles = editeur ? nouvellesEnMots(await nombreDIdeesNouvelles(ctx)) : null;
  const facturesEnAttente = editeur ? etatDeLaPorte(await nombreDeFacturesCauseEnAttente(ctx)) : null;
  const version = etatVersion?.ligne ?? null;

  // **LA BASE PORTE-T-ELLE LE SCHÉMA QUE CE CODE ATTEND ? — sa panne du
  // 13 septembre 2026.** *« Plus rien ne fonctionne ! »* : « Planning » et
  // « Terminés » par terre, « Chantiers » debout, et cet écran-ci — celui où il
  // vient demander « est-ce que j'ai les corrections ? » — répondait « à jour »
  // sans rien savoir de sa base, restée trois migrations en arrière.
  //
  // Chargé en séquence plutôt qu'avec les trois autres : la mesure n'a de sens
  // que sur le banc, et un `Promise.all` l'aurait faite partout
  // (`src/server/retard-de-la-base.ts` dit pourquoi elle s'arrête là).
  const base = estBancDEssai() ? await etatDeLaBase() : null;

  // Le rôle décide de ce que le SERVEUR rend, pas de ce que la feuille de style
  // cache : ce qu'un membre n'a pas le droit de voir ne sort pas d'ici
  // (`docs/QUESTIONS.md` §10).
  //
  // **Ma banque n'y entre que reliée, et chez le patron seul** : l'écran est à
  // lui (`estProprietaire` dans `reglages/banque/page.tsx`), et ce qu'un autre
  // rôle n'ouvre pas ne doit pas sortir d'ici, pas même le nom de la banque.
  // **Facture électronique, de même, chez le patron seul** et seulement si une
  // plateforme se relie (`ARCHITECTURE.md` §555).
  const ensembles = rubriquesReglages(
    role,
    role === "proprietaire" && liaison ? { situation: situationDeLaBanque(liaison.banque, liaison.luLe, new Date()) } : null,
    role === "proprietaire" && plateformesOffertes().length > 0
      ? { situation: plateforme ? situationDeLaPlateforme(plateforme.nom, plateforme.etat) : null }
      : null
  );

  return (
    <div style={{ backgroundColor: colors.cream, color: colors.ink, fontFamily: font.body, minHeight: "100%" }}>
      <div className="pb-24">
        {/* Plus de surtitre doré sous le titre depuis sa planche du 25 octobre
            2026 : la carte de l'entreprise, juste dessous, dit déjà où l'on est. */}
        <EnTeteEcran titre="Réglages" />

        <Sommaire ensembles={ensembles} paquets nomEntreprise={entreprise?.nom ?? null} />

        {/* **Sous Moi, au-dessus de Se déconnecter** : sa planche du
            5 novembre 2026, « Une idée pour l'appli ». Pour tous les rôles. */}
        <PorteDesIdees editeur={editeur ? { nouvelles, facturesEnAttente } : null} ideeFaite={ideeFaite} />

        {/* **Un écran court dit pourquoi il est court.** Sans cette phrase, le
            salarié lit une application amputée et va demander au patron de
            « lui ouvrir les droits ». Elle était sur la planche du 14 août, et
            l'oublier en codant l'aurait rendue introuvable.

            **Elle a perdu « vous voyez le planning et vos chantiers » le
            30 août 2026, et c'est une correction.** Écrite pour le salarié,
            elle est devenue fausse le jour où le rôle « Facturation » est né —
            lui voit les clients, les devis et les factures, pas des chantiers
            au planning. Énumérer par rôle aurait fait une seconde liste des
            droits, qui vieillit (`CLAUDE.md` §3) ; ce qui reste est vrai des
            trois, et plus court, ce qu'il demande.

            **Elle est passée en `inkSoft` le 5 septembre 2026.** C'est la SEULE
            phrase qu'un salarié lit sur cet écran, et elle lui évite justement
            d'aller demander qu'on « lui ouvre les droits » : en `muted` elle
            tenait 3,3 de contraste, donc elle se sautait. */}
        {role !== "proprietaire" && (
          <p
            className="mx-[26px] mt-[30px] border-t pt-[18px] text-[12px] leading-[1.75]"
            style={{ borderColor: colors.line, color: colors.inkSoft }}
          >
            Le reste de l&apos;entreprise n&apos;est pas ici, et ce n&apos;est pas un écran amputé : les
            tarifs, les coordonnées bancaires et les documents appartiennent au patron.
          </p>
        )}

        {/* **LA SORTIE CLÔT LES RUBRIQUES, ET PASSE AVANT LA VERSION.** Le bloc
            ci-dessous n'est pas un réglage : c'est le pied de page technique,
            qui répond à « est-ce que mes correctifs sont arrivés ». Poser la
            déconnexion après lui l'aurait rangée derrière du texte qu'on ne lit
            pas, et un geste qu'on ne trouve pas n'existe pas.

            **Aucune garde de rôle**, et ce n'en est pas un oubli : sortir de
            son propre compte n'appartient pas à l'entreprise. Un salarié doit
            pouvoir fermer sa session sur le téléphone qu'il rend le soir. */}
        <SeDeconnecter nomEntreprise={entreprise?.nom ?? null} />

        {/* **Les deux pages qu'il a acceptées, relisibles une fois connecté** :
            sa demande du 28 décembre 2026, *« Connecte les deux pages »*. Seule
            la porte y menait (`src/app/bienvenue/page.tsx`), avec les mêmes
            mots. Pour tous les rôles : chacun les a acceptées en entrant. Elles
            s'ouvrent dans la fenêtre de l'appli, et leur « Retour » ramène ici
            (`public/retour.js`). */}
        <nav aria-label="Documents légaux" className="mx-[26px] mt-[18px] text-[14px]" style={{ color: colors.inkSoft }}>
          <a href="/conditions-utilisation.html" className="flex min-h-[44px] items-center underline underline-offset-2">
            Conditions d’utilisation
          </a>
          <a href="/confidentialite.html" className="flex min-h-[44px] items-center underline underline-offset-2">
            Politique de confidentialité
          </a>
        </nav>

        {/* La version exécutée, en bas et discrète.
            Elle existe pour une raison précise : le patron a réessayé, un jour
            plus tard, des correctifs livrés la veille, sur un espace de travail
            qui n'avait jamais récupéré le code neuf. Rien à l'écran ne le lui
            disait, et trois échanges ont été perdus à chercher un défaut déjà
            corrigé. Une capture de cet écran répond désormais à la question.

            Le dernier mot de la ligne est la BRANCHE, et il est là depuis le
            11 août au soir : ce jour-là un travail livré sur une branche n'est
            jamais arrivé jusqu'à lui, dont l'espace suit `main`. Il a lu une
            date de la même heure — les deux avançaient en parallèle — et conclu
            qu'il avait tout. La date ne mentait pas ; elle ne suffisait pas. */}
        {etatVersion && (
          <div className="mx-[26px] mt-[30px] border-t pt-[18px]" style={{ borderColor: colors.line }}>
            <p className={`mb-[6px] ${libelleCaps}`} style={{ color: colors.inkSoft }}>
              Version
            </p>
            <p className="text-[13px]" style={{ color: colors.inkSoft }}>
              {version ?? "inconnue, cette installation n'annonce pas sa version."}
            </p>

            {/* **LE CAS QUI LUI A COÛTÉ UNE SOIRÉE, dit en toutes lettres.**

                Le 21 août 2026 : *« Ça n'a pas marché, j'ai encore l'ancienne
                version. Pourtant j'ai rechargé les mises à jour. »* Les deux
                étaient vrais — le code neuf était bien arrivé sur le disque, et
                le serveur exécutait bien celui de la veille. La ligne ci-dessus
                lisait le disque : elle confirmait la mise à jour à l'instant
                précis où elle aurait dû avertir que rien de neuf n'était servi.

                En or, comme tout ce qui attend un geste de lui (`CLAUDE.md`) —
                et il y a bien un geste à faire : rouvrir l'espace de travail. */}
            {etatVersion.enRetard && (
              <div className="mt-3 py-1 pl-[15px]" style={{ borderLeft: `1px solid ${colors.or}` }}>
                <p className="text-[13px]" style={{ color: colors.ink }}>
                  Du code plus récent est déjà là, mais l&apos;application exécute encore la
                  version ci-dessus : elle a été construite avant.
                </p>
                <p className="mt-1 text-[12px]" style={{ color: colors.muted }}>
                  En attente : {etatVersion.enAttente}. Arrêtez puis rouvrez l&apos;espace de
                  travail. Il se reconstruira au démarrage.
                </p>
              </div>
            )}

            {/* **LA BASE, quand elle n'a pas suivi — sa panne du 13 septembre
                2026.** Une base en retard ne rend pas l'application vieille : elle
                en fait TOMBER des écrans, au hasard de la colonne qu'ils touchent.
                Ce soir-là il a lu « Impossible de charger le planning » et un
                numéro de six chiffres, et il a conclu — légitimement — que
                l'application était cassée.

                **Rien ne s'affiche quand tout concorde.** Une ligne « base à
                jour » de plus sur cet écran serait du bruit les 364 autres jours
                (`CLAUDE.md` §3, le moins de mots possible) ; elle n'apparaît que
                lorsqu'il y a un geste à faire.

                En or, comme tout ce qui attend un geste de lui — et le geste est
                juste en dessous, le même bouton. Il n'efface aucune donnée
                (`CLAUDE.md` §4 septies). */}
            {base && !base.accordee && (
              <div className="mt-3 py-1 pl-[15px]" style={{ borderLeft: `1px solid ${colors.or}` }}>
                <p className="text-[13px]" style={{ color: colors.ink }}>
                  {base.manquantes.length > 0
                    ? `La base a ${base.manquantes.length} version(s) de retard sur l'application : certains écrans ne s'afficheront pas.`
                    : `La base est en avance sur l'application : certains écrans ne s'afficheront pas.`}
                </p>
                <p className="mt-1 text-[12px]" style={{ color: colors.muted }}>
                  Touchez « Chercher les dernières corrections » : rien ne sera effacé.
                </p>
              </div>
            )}

            {/* Dit en toutes lettres, parce que « main » tout seul ne veut rien
                dire pour lui : le dernier mot est la branche suivie, et un travail
                livré ailleurs n'arrivera JAMAIS ici, quelle que soit la date.

                **Sur le banc d'essai SEULEMENT**, comme le bouton ci-dessous. Une
                application déployée n'a pas de dépôt : sa version vient de la
                chaîne de livraison et ne porte aucune branche
                (`src/server/version-executee.ts`). Cette phrase y serait donc du
                jargon, et un jargon FAUX — le pire des deux. */}
            {estBancDEssai() && (
              <p className="mt-1 text-[12px]" style={{ color: colors.muted, opacity: 0.85 }}>
                Le dernier mot est la branche suivie. Un correctif livré sur une autre
                branche n&apos;arrivera pas ici, même en cherchant les corrections.
              </p>
            )}

            {/* **La version LENTE se dit, parce qu'elle explique ses propres
                pannes.** Le 12 août 2026, le patron photographie « An unexpected
                response was received from the server. » — et sa pile d'appel
                commence par `.next/dev` : son banc servait la version lente, où
                chaque écran se compile au premier appel pendant que le relais de
                GitHub abandonne au bout d'une minute. Ce panneau était donc le
                symptôme de cet état-là, que rien à l'écran n'annonçait.

                **Et il promettait de trop — corrigé le 20 août 2026.** Sa phrase
                se terminait par « la version rapide prend le relais dès que la
                construction aboutit ». Ce soir-là, elle n'aboutissait pas et
                n'allait jamais aboutir : son veilleur était tombé, et c'est lui
                qui construit. Le panneau lui demandait d'attendre quelque chose
                qui n'arriverait pas. Ce qu'il a le droit de promettre vit
                désormais dans `src/lib/version-lente.ts`. */}
            {estBancDEssai() && process.env.NODE_ENV !== "production" && (
              <p className="mt-3 text-[12px] leading-snug" style={{ color: colors.alert }}>
                Vous êtes sur la <b>version lente</b>, celle qui se construit encore.{" "}
                {panneauVersionLente(etatVersionLente()).phrase}
              </p>
            )}

            {/* Sur le banc d'essai seulement, et pour le PROPRIÉTAIRE seulement :
                une application déployée ne va pas chercher son propre code, ce
                serait une porte d'entrée, et tirer du code n'est pas un geste de
                salarié.

                **Ceci ne protège rien à soi seul, et c'est voulu :** la garde qui
                compte est dans `mettreAJourApplicationAction`, qui refuse un
                membre même appelée directement. Cacher le bouton évite seulement
                de proposer à quelqu'un un geste qu'on lui refusera.

                `estBancDEssai()` plutôt que la variable en direct : c'est la
                seule fonction qui décide de ce qu'est un banc, et l'action
                emploie la même (`src/profil-banc.ts`). */}
            {estBancDEssai() && role === "proprietaire" && (
              <BoutonMiseAJour derniereIssue={await derniereIssueMiseAJour()} />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
