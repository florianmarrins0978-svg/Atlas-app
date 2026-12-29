import { NextResponse } from "next/server";
import { getCurrentCtx } from "@/server/session-ctx";
import { exigerOuverture } from "@/server/garde-route";
import { verifierLimite } from "@/server/rate-limit";
import { LIMITES } from "@/server/rate-limit/types";
import { ficheDuRegistrePourUnClient } from "@/server/registre-entreprises";
import { siretBienForme } from "@/lib/siren";
import type { FicheDuClientProposee } from "@/lib/reprise-du-registre";

// La fiche du registre sous le SIRET d'un client (sa planche du 28 décembre
// 2026, « la A ») : la fiche de création et « Ses coordonnées ».
//
// **Une route, pas une action serveur**, comme `/api/adresses` : elle part
// pendant la frappe, et les actions serveur sont sérialisées par Next.js. Elle
// LIT, et n'écrit rien : rien ne se remplit sans « Reprendre ces informations ».
//
// **Réservée à qui ouvre la fiche d'un client, et comptée par personne** : deux
// services publics gratuits derrière elle (le registre des entreprises et celui
// de la TVA), qu'un écran ouvert en boucle ne doit pas marteler, ni un compte
// pour tous les autres. Un seuil atteint rend « rien » : le SIRET s'enregistre
// comme avant.

export const dynamic = "force-dynamic";

export async function GET(requete: Request) {
  const ctx = await getCurrentCtx();
  const refus = await exigerOuverture(ctx);
  if (refus) return refus;

  const siret = new URL(requete.url).searchParams.get("siret") ?? "";
  if (!siretBienForme(siret)) return repondre(null);
  const limite = await verifierLimite(`registre-client:${ctx.utilisateurId}`, LIMITES.questionSiren);
  if (!limite.autorise) return repondre(null);

  return repondre(await ficheDuRegistrePourUnClient(siret));
}

function repondre(fiche: FicheDuClientProposee | null) {
  return NextResponse.json({ fiche }, { headers: { "Cache-Control": "no-store" } });
}
