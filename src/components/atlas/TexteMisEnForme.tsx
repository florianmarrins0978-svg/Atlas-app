import type { CSSProperties } from "react";
import { FAMILLES_MISE_EN_FORME, formeDuLibelle, styleDuBout, type Bloc, type Bout } from "@/lib/mise-en-forme";

/**
 * Les `@font-face` des dix-neuf familles, écrits DEPUIS la liste : les mêmes
 * fichiers que le PDF embarque (`/api/polices`). Un navigateur ne télécharge
 * une famille qu'au premier mot qui l'emploie.
 *
 * `href` et `precedence` : React ne pose la feuille qu'une fois dans la page,
 * quel que soit le nombre de lignes qui la demandent.
 */
const FACES = FAMILLES_MISE_EN_FORME.flatMap((f) =>
  [400, 700].map(
    (graisse) =>
      `@font-face{font-family:"${f.nom}";font-weight:${graisse};font-display:swap;src:url("/api/polices/${f.fichier}-${graisse}.ttf") format("truetype")}`
  )
).join("");

export function PolicesMiseEnForme() {
  return (
    <style href="cause-polices-mise-en-forme" precedence="medium">
      {FACES}
    </style>
  );
}

/**
 * UNE DESCRIPTION TELLE QUE LE DEVIS L'A MISE EN FORME, en lecture : la
 * facture, les travaux en plus. Sa planche du 8 décembre 2026 : ce qu'il a mis
 * en gras sur le devis reste en gras partout où la ligne se relit.
 *
 * **Le texte gagne** (`formeDuLibelle`) : une forme qui ne redonne plus le
 * libellé ne s'applique pas, et la ligne se lit en texte simple, entière.
 *
 * Rendue en éléments, jamais en balises recopiées : la forme n'est qu'une liste
 * de morceaux et de drapeaux (`src/lib/mise-en-forme.ts`).
 */
export function TexteMisEnForme({
  libelle,
  miseEnForme,
  dataAtlas,
}: {
  libelle: string;
  miseEnForme?: unknown;
  dataAtlas?: string;
}) {
  const forme = formeDuLibelle(libelle, miseEnForme);
  if (!forme) {
    return (
      <span data-atlas={dataAtlas} className="whitespace-pre-line break-words">
        {libelle}
      </span>
    );
  }
  const marques = marquesDesBlocs(forme.blocs);
  return (
    <span data-atlas={dataAtlas} className="block break-words" style={{ whiteSpace: "pre-wrap" }}>
      <PolicesMiseEnForme />
      {forme.blocs.map((b, i) => {
        const marque = marques[i];
        return (
          <span key={i} className="relative block" style={marque ? { paddingLeft: "1.55em" } : undefined}>
            {marque && (
              <span aria-hidden="true" className="absolute left-0" style={styleDeLaMarque(b.bouts[0])}>
                {marque}
              </span>
            )}
            {b.bouts.length > 0 ? (
              b.bouts.map((x, j) => (
                <span key={j} style={styleDuBout(x) as CSSProperties}>
                  {x.texte}
                </span>
              ))
            ) : (
              <br />
            )}
          </span>
        );
      })}
    </span>
  );
}

/**
 * La puce ou le numéro de chaque ligne. La numérotation suit celle du PDF :
 * elle continue tant que les lignes numérotées se suivent (`descriptionEnLignes`).
 */
function marquesDesBlocs(blocs: readonly Bloc[]): (string | null)[] {
  let numero = 0;
  return blocs.map((b) => {
    numero = b.liste === "numeros" ? numero + 1 : 0;
    return b.liste === "puces" ? "•" : b.liste === "numeros" ? `${numero}.` : null;
  });
}

/** La puce prend la couleur, la police et la taille du premier mot, comme sur le PDF. */
function styleDeLaMarque(premier: Bout | undefined): CSSProperties | undefined {
  if (!premier) return undefined;
  const { color, fontFamily, fontSize } = styleDuBout(premier);
  return { color, fontFamily, fontSize };
}
