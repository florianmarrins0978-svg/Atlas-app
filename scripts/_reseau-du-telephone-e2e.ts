import type { Page, Request } from "playwright";

/**
 * Les écritures d'un écran, sur le réseau d'un téléphone.
 *
 * **Pourquoi ce module existe.** Le 21 décembre 2026, douze touches rapides sur
 * un pas à pas menaient à 0 h au lieu de 8 h : chaque réponse du serveur
 * remettait à l'écran la valeur de SON geste, et le pas suivant repartait de
 * ce chiffre périmé. Le banc, sur la même machine que le serveur, répond trop
 * vite pour le montrer ; une suite qui veut le voir ralentit les réponses, puis
 * attend qu'aucune écriture ne soit plus en route avant de lire l'écran et la
 * base. Deux suites en ont besoin (les heures des rappels, les compteurs de
 * l'équipe), et l'histoire de la visite guidée, qui rouvre la facture modifiée
 * une fois ses écritures arrivées : écrit une fois, ici.
 *
 * Une écriture, c'est une action serveur : un `POST` envoyé à l'adresse même de
 * l'écran (`chemin`, sans ce qui suit le `?`).
 */
export function ecrituresDeLEcran(page: Page, chemin: string) {
  const estUneEcriture = (r: Request) => r.method() === "POST" && new URL(r.url()).pathname === chemin;
  // Les écritures elles-mêmes, pas leur nombre : une réponse arrivée sans que son
  // départ ait été vu ne fait pas passer le compte sous zéro, et celles qui
  // n'arrivent pas se nomment.
  const enVol = new Map<Request, number>();
  page.on("request", (r) => {
    if (estUneEcriture(r)) enVol.set(r, Date.now());
  });
  const arrivee = (r: Request) => {
    enVol.delete(r);
  };
  page.on("requestfinished", arrivee);
  page.on("requestfailed", arrivee);

  return {
    /** Chaque réponse d'une écriture revient `ms` plus tard, comme sur un téléphone. */
    async ralentir(ms = 300) {
      await page.route(
        (url) => url.pathname === chemin,
        async (route) => {
          if (!estUneEcriture(route.request())) return route.continue();
          const reponse = await route.fetch();
          await new Promise((r) => setTimeout(r, ms));
          await route.fulfill({ response: reponse });
        }
      );
    },

    /**
     * Le calme revenu : plus aucune écriture en route depuis une seconde.
     *
     * **Pas `networkidle`** : Next envoie les actions une à une, et entre deux
     * le réseau se tait un instant. Le premier essai lisait la base une
     * écriture trop tôt (l'écran à 11 h, la base à 10).
     */
    async auCalme() {
      let calme = 0;
      for (let i = 0; i < 150 && calme < 5; i++) {
        await page.waitForTimeout(200);
        calme = enVol.size === 0 ? calme + 1 : 0;
      }
      if (calme < 5) {
        const lesquelles = [...enVol].map(([r, depuis]) => `${r.headers()["next-action"] ?? r.url()} depuis ${Math.round((Date.now() - depuis) / 1000)} s`);
        throw new Error(`des écritures sont encore en route après trente secondes : ${lesquelles.join(", ")}`);
      }
    },
  };
}
