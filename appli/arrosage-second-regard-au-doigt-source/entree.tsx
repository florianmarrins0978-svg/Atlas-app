/**
 * Planche du second regard : le VRAI écran du plan (`LePlanDuJardin`), sur son
 * jardin de 30 × 22, 20 × 15 et 12 × 12 à 3 bar, au compteur (huit vannes, deux
 * nourrices). Rien n'y est redessiné : seuls la carte d'un réseau et le cadre
 * de l'amenée passent par la planche (`construire.mjs`), pour le geste proposé.
 */
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import LePlanDuJardin from "@/app/paysage/arrosage/LePlanDuJardin";
import type { ParametresPlan } from "@/lib/arrosage/consignes";
import { poser } from "./magasin";

const JARDIN = {
  seau: 10,
  temps: 20,
  pression: 3,
  compteur: "oui",
  zones: [
    { id: 1, type: "gazon", nom: "P1", x: 0, y: 0, L: 30, l: 22 },
    { id: 2, type: "gazon", nom: "P2", x: 32, y: 0, L: 20, l: 15 },
    { id: 3, type: "gazon", nom: "P3", x: 54, y: 0, L: 12, l: 12 },
  ],
  amenee: 10,
  regardVersZone: 6,
  nourrice: { x: 31, y: 6 },
  piquage: { x: 31, y: 0 },
  couronne: 50,
  regards: { ou: "ailleurs", distance: null },
} as unknown as ParametresPlan;

function Planche() {
  const [parametres, setParametres] = useState<ParametresPlan>(JARDIN);
  useEffect(() => {
    poser({ parametres });
  }, [parametres]);
  return <LePlanDuJardin etat={{ reserves: [], sansDessin: null }} parametres={parametres} onParametres={setParametres} />;
}

createRoot(document.getElementById("planche")!).render(<Planche />);
