import { act, fireEvent, render, screen } from "@testing-library/react";
import { ToastProvider, useToast } from "./toast";

function Trigger() {
  const toast = useToast();
  return <button onClick={() => toast.confirm("+30 lingots")}>Prendre</button>;
}

describe("ToastProvider", () => {
  afterEach(() => vi.useRealTimers());

  it("s'efface tout seul, et repart de zéro à chaque annonce", () => {
    vi.useFakeTimers();
    render(
      <ToastProvider describeError={String}>
        <Trigger />
      </ToastProvider>,
    );
    const status = screen.getByRole("status");
    fireEvent.click(screen.getByRole("button"));
    act(() => vi.advanceTimersByTime(3000));
    fireEvent.click(screen.getByRole("button"));
    act(() => vi.advanceTimersByTime(3000));
    expect(status).toHaveTextContent("+30 lingots");
    act(() => vi.advanceTimersByTime(1000));
    expect(status).toBeEmptyDOMElement();
  });

  it("revient à la page quand la fenêtre se referme avec l'action", () => {
    vi.useFakeTimers();
    render(
      <ToastProvider describeError={String}>
        <dialog open>
          <Trigger />
        </dialog>
      </ToastProvider>,
    );
    fireEvent.click(screen.getByRole("button"));
    act(() => vi.advanceTimersByTime(0));
    expect(screen.getByRole("alert")).toHaveTextContent("+30 lingots");

    const dialog = screen.getByRole("dialog");
    act(() => {
      fireEvent.click(screen.getByRole("button"));
      dialog.removeAttribute("open");
    });
    act(() => vi.advanceTimersByTime(0));
    expect(screen.getByRole("status")).toHaveTextContent("+30 lingots");
  });
});
