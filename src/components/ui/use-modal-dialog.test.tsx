import { fireEvent, render, screen } from "@testing-library/react";
import { Activity } from "react";
import { useModalDialog } from "./use-modal-dialog";

function Modal({
  isOpen,
  onClose,
}: {
  readonly isOpen: boolean;
  readonly onClose: () => void;
}) {
  const dialogProps = useModalDialog(isOpen, onClose);
  return (
    <dialog {...dialogProps} aria-label="Fenêtre">
      <p>Contenu</p>
    </dialog>
  );
}

describe("useModalDialog", () => {
  it("ouvre et ferme la fenêtre selon l'état", () => {
    const onClose = vi.fn();
    const { rerender } = render(<Modal isOpen={false} onClose={onClose} />);
    const dialog = screen.getByRole("dialog", { hidden: true });
    expect(dialog).not.toHaveAttribute("open");
    rerender(<Modal isOpen onClose={onClose} />);
    expect(dialog).toHaveAttribute("open");
    rerender(<Modal isOpen={false} onClose={onClose} />);
    expect(dialog).not.toHaveAttribute("open");
  });

  it("appelle onClose sur un clic sur le fond, pas sur le contenu, et à la fermeture native (Échap)", () => {
    const onClose = vi.fn();
    render(<Modal isOpen onClose={onClose} />);
    const dialog = screen.getByRole<HTMLDialogElement>("dialog");
    fireEvent.click(screen.getByText("Contenu"));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(dialog);
    expect(onClose).toHaveBeenCalledTimes(1);
    // Échap ferme le <dialog> natif, qui émet « close ».
    dialog.close();
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("se ferme quand Next.js met son écran de côté : la page suivante serait inerte", () => {
    const onClose = vi.fn();
    const screenWith = (mode: "visible" | "hidden") => (
      <Activity mode={mode}>
        <Modal isOpen onClose={onClose} />
      </Activity>
    );
    const { rerender } = render(screenWith("visible"));
    const dialog = screen.getByRole("dialog");
    rerender(screenWith("hidden"));
    expect(dialog).not.toHaveAttribute("open");
    expect(onClose).toHaveBeenCalled();
  });
});
