const INSECABLE = "\u00a0";
/** Scripts, styles et balises : on n'y touche pas. */
const HORS_TEXTE = /(<(script|style)\b[\s\S]*?<\/\2>|<[^>]*>)/;

/** Un signe double ne commence jamais une ligne : « Votre club ? » reste d'un bloc. */
export function espaces(html: string): string {
  return html
    .split(HORS_TEXTE)
    .filter((_, i) => i % 3 !== 2)
    .map((morceau) =>
      morceau.startsWith("<")
        ? morceau
        : morceau
            .replace(/ ([?!:;»%])/g, `${INSECABLE}$1`)
            .replace(/« /g, `«${INSECABLE}`),
    )
    .join("");
}
