/** `next/navigation` sur une planche : l'adresse de l'écran montré, un routeur qui ne part pas. */
import { direLAdresse } from "../dire";

const parametres = new URLSearchParams(globalThis.location?.search ?? "");
const CHEMIN = parametres.get("ecran") === "catalogue" ? "/catalogue" : "/reglages/prix";

export function usePathname() {
  return CHEMIN;
}

export function useSearchParams() {
  return new URLSearchParams();
}

const routeur = {
  push: (href: string) => direLAdresse(href),
  replace: (href: string) => direLAdresse(href),
  back: () => direLAdresse("/reglages/tarifs"),
  forward: () => undefined,
  refresh: () => undefined,
  prefetch: () => undefined,
};

export function useRouter() {
  return routeur;
}

export function redirect(href: string) {
  direLAdresse(href);
}
