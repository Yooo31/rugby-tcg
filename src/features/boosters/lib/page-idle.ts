/**
 * Attente maximale d'un moment calme après le chargement, en millisecondes :
 * sur un téléphone toujours occupé, la 3D finit par venir quand même.
 */
export const IDLE_TIMEOUT_MS = 2000;

/** Ce que l'attente lit du navigateur : injectable pour les tests. */
type IdleWindow = Pick<Window, "addEventListener" | "setTimeout"> & {
  readonly document: Pick<Document, "readyState">;
  readonly requestIdleCallback?: Window["requestIdleCallback"];
};

/**
 * Résout une fois la page chargée et le navigateur au calme : ce qui peut
 * attendre (la 3D du sachet) ne dispute pas le processeur au premier affichage
 * ni à la mise en route de l'écran. Safari n'a pas `requestIdleCallback` : il
 * passe juste après le chargement.
 */
export function afterPageIdle(win: IdleWindow = window): Promise<void> {
  return new Promise((resolve) => {
    const whenIdle = () => {
      if (win.requestIdleCallback)
        win.requestIdleCallback(() => resolve(), { timeout: IDLE_TIMEOUT_MS });
      else win.setTimeout(resolve, 0);
    };
    if (win.document.readyState === "complete") whenIdle();
    else win.addEventListener("load", whenIdle, { once: true });
  });
}
