/**
 * Bande unie tout en haut de l'écran, visible sur iPhone et iPad seulement :
 * elle empêche iOS de flouter la barre du jeu (`.status-band`, `globals.css`).
 */
export function StatusBand() {
  return <div aria-hidden className="status-band" />;
}
