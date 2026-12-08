/**
 * Le choix (ou le curseur) dans la case d'une description, en positions dans
 * son texte : c'est ce qui survit quand la case est repeinte (Annuler,
 * Rétablir) ou qu'un geste du bandeau a élargi le choix au mot du curseur.
 *
 * Compté sur le texte des nœuds, sans les retours entre deux lignes : la case
 * repeinte depuis sa forme redonne exactement le même compte.
 */
export type Choix = readonly [number, number];

function position(zone: Node, noeud: Node, decalage: number): number {
  const r = document.createRange();
  r.selectNodeContents(zone);
  r.setEnd(noeud, decalage);
  return r.toString().length;
}

export function choixEnChiffres(zone: HTMLElement): Choix | null {
  const s = getSelection();
  if (!s?.rangeCount || !zone.contains(s.anchorNode)) return null;
  const r = s.getRangeAt(0);
  return [position(zone, r.startContainer, r.startOffset), position(zone, r.endContainer, r.endOffset)];
}

/** Sans choix retenu, le curseur va au bout du texte. */
export function poserChoix(zone: HTMLElement, choix: Choix | null) {
  const fin = zone.textContent?.length ?? 0;
  const [debut, finDuChoix] = choix ?? [fin, fin];
  const trouver = (cible: number): [Node, number] => {
    const marcheur = document.createTreeWalker(zone, NodeFilter.SHOW_TEXT);
    let reste = cible;
    for (let t = marcheur.nextNode() as Text | null; t; t = marcheur.nextNode() as Text | null) {
      if (reste <= t.length) return [t, reste];
      reste -= t.length;
    }
    return [zone, zone.childNodes.length];
  };
  const r = document.createRange();
  r.setStart(...trouver(debut));
  r.setEnd(...trouver(finDuChoix));
  const s = getSelection();
  s?.removeAllRanges();
  s?.addRange(r);
}
