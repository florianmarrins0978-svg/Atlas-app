// Touche chaque bouton et chaque lien visibles d'un état de planche, un à un,
// au milieu de l'écran, comme lui (`CLAUDE.md` §3 bis : chaque bouton fait
// quelque chose, tout toucher avant de donner l'adresse). Un geste répond s'il
// montre un autre état ou s'il dit ce qu'il ferait dans l'appli ; sinon il est
// muet. Un bouton que l'écran couvre (au bord, la barre fixe du bas ; ou le
// « Annuler » d'une ligne retirée, sous la feuille du devis) ne se touche pas
// chez lui non plus : il est compté à part, jamais touché de force.
//
// `revenir()` remontre l'état quand un geste l'a quitté ; `sauf` écarte les
// gestes que le parcours joue lui-même (une mention qui devient un champ).

const etatVu = (page) => page.evaluate(() => document.querySelector("[data-planche]:not([hidden])")?.dataset.planche);
const ditVu = (page) =>
  page.evaluate(() => {
    const d = document.querySelector(".planche-dit");
    return d.classList.contains("visible") ? d.textContent : "";
  });
const nomDu = async (c) => (await c.evaluate((e) => e.getAttribute("aria-label") || e.textContent)).trim().slice(0, 60);

/** @returns {Promise<{ touches: number, muets: string[], couverts: string[] }>} */
export async function toucherTout(page, nom, { revenir, sauf = null }) {
  const tous = page.locator(`[data-planche="${nom}"] :is(button, a)`);
  const total = await tous.count();
  const muets = [], couverts = [];
  let touches = 0;
  for (let i = 0; i < total; i++) {
    if ((await etatVu(page)) !== nom) await revenir();
    await page.evaluate(() => document.querySelector(".planche-dit").classList.remove("visible"));
    const c = tous.nth(i);
    if (!(await c.isVisible())) continue;
    if (sauf && (await c.evaluate((e, s) => e.matches(s), sauf))) continue;
    await c.evaluate((e) => e.scrollIntoView({ block: "center" }));
    const dessus = await c.evaluate((e) => {
      const r = e.getBoundingClientRect();
      const x = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return !!x && (e === x || e.contains(x));
    });
    if (!dessus) {
      couverts.push(`${nom} : ${await nomDu(c)}`);
      continue;
    }
    await c.click();
    await page.waitForTimeout(150);
    touches++;
    if ((await etatVu(page)) === nom && !(await ditVu(page))) muets.push(`${nom} : ${await nomDu(c)}`);
  }
  return { touches, muets, couverts };
}
