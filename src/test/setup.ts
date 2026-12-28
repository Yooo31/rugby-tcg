import "@testing-library/jest-dom/vitest";

// Les actions serveur exigent une session et une base : les tests d'écran
// injectent des dépôts en mémoire (`createInMemoryRepositories`) à la place.
vi.mock("@/features/game/server/actions", () => {
  const unavailable = () => {
    throw new Error(
      "Action serveur indisponible en test : injecter des dépôts.",
    );
  };
  return {
    playerCommand: vi.fn(unavailable),
    getLeaderboard: vi.fn(unavailable),
  };
});

// Dans le jeu, `MotionPreferences` charge les animations (`LazyMotion`) pour
// les composants `m.*` (`motion/react-m`). Les tests d'écran s'en passent :
// `m` y reçoit les animations complètes de `motion`, comme sous `LazyMotion`.
vi.mock("motion/react-m", async () => {
  const { motion } = await import("motion/react");
  return { div: motion.div, section: motion.section, canvas: motion.canvas };
});

// Paiement : sans Stripe en test, l'ouverture d'un paiement est refusée.
vi.mock("@/features/payments/server/actions", () => ({
  startCheckout: vi.fn(async () => ({ ok: false, error: "unavailable" })),
}));

vi.mock("@/features/notifications/server/actions", () => ({
  subscribePush: vi.fn(async () => false),
  unsubscribePush: vi.fn(async () => undefined),
}));

// jsdom n'implémente pas les boîtes de dialogue modales : version minimale.
if (
  typeof HTMLDialogElement !== "undefined" &&
  !HTMLDialogElement.prototype.showModal
) {
  HTMLDialogElement.prototype.showModal = function showModal(
    this: HTMLDialogElement,
  ) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.open = false;
    this.dispatchEvent(new Event("close"));
  };
}
