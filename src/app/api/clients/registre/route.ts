import { NextResponse } from "next/server";
import { getCurrentCtx } from "@/server/session-ctx";
import { exigerOuverture } from "@/server/garde-route";
import { verifierLimite } from "@/server/rate-limit";
import { LIMITES } from "@/server/rate-limit/types";
import { ficheDuRegistrePourUnClient, numeroTvaConfirme } from "@/server/registre-entreprises";
import { siretBienForme } from "@/lib/siren";

// Ce que le SIRET d'un client remplit sur sa fiche (sa demande du 30 décembre
// 2026, `remplirDepuisLeSiret`) : la fiche de création et « Ses coordonnées ».
//
// **Une route, pas une action serveur**, comme `/api/adresses` : elle part
// pendant la frappe, et les actions serveur sont sérialisées par Next.js. Elle
// LIT, et n'écrit rien en base : l'écran remplit ses cases, et rien ne
// s'enregistre sans son geste.
//
// **Réservée à qui ouvre la fiche d'un client, et comptée par personne** : trois
// services publics gratuits derrière elle (le registre des entreprises, celui
// de la TVA, l'annuaire de l'administration), qu'un écran ouvert en boucle ne
// doit pas marteler, ni un compte pour tous les autres. Un seuil atteint rend
// « rien » : le SIRET s'enregistre comme avant.
//
// **Deux questions, la fiche puis son n° TVA** (`?tva`) : VIES met cinq à six
// secondes à confirmer un numéro, et le nom et l'adresse n'ont pas à l'attendre
// (`numeroTvaConfirme`). Chacune compte pour une.

export const dynamic = "force-dynamic";

export async function GET(requete: Request) {
  const ctx = await getCurrentCtx();
  const refus = await exigerOuverture(ctx);
  if (refus) return refus;

  const parametres = new URL(requete.url).searchParams;
  const siret = parametres.get("siret") ?? "";
  const tva = parametres.has("tva");
  const rien = tva ? { numeroTva: null } : { fiche: null };
  if (!siretBienForme(siret)) return repondre(rien);
  const limite = await verifierLimite(`registre-client:${ctx.utilisateurId}`, LIMITES.questionSiren);
  if (!limite.autorise) return repondre(rien);

  return repondre(tva ? { numeroTva: await numeroTvaConfirme(siret) } : { fiche: await ficheDuRegistrePourUnClient(siret) });
}

function repondre(corps: object) {
  return NextResponse.json(corps, { headers: { "Cache-Control": "no-store" } });
}
