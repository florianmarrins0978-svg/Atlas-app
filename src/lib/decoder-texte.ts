/**
 * Le texte d'un fichier, en UTF-8 avec repli Latin-1. Un CSV d'un Excel
 * français ancien, ou un FEC (que l'arrêté permet en ISO 8859-15), est souvent
 * en Latin-1 : lu en UTF-8, « Élagage » deviendrait « �lagage ».
 */
export function decoderTexte(octets: Uint8Array): string {
  const utf8 = new TextDecoder("utf-8", { fatal: false }).decode(octets);
  // Le caractère de remplacement signale un décodage raté : Latin-1 ne peut
  // pas échouer et rend les accents.
  if (!utf8.includes("�")) return utf8;
  return new TextDecoder("latin1").decode(octets);
}
