/** Le peu que l'on utilise d'opentype.js, livré sans types. */
declare module "opentype.js" {
  interface Trace {
    toPathData(decimales: number): string;
  }
  interface Police {
    readonly unitsPerEm: number;
    getAdvanceWidth(texte: string, taille: number): number;
    charToGlyph(signe: string): { getBoundingBox(): { readonly y2: number } };
    getPath(texte: string, x: number, y: number, taille: number): Trace;
  }
  const opentype: { parse(fichier: ArrayBufferLike): Police };
  export default opentype;
}
