import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ToastProvider } from "@/components/ui/toast";
import { makeClub } from "@/test/fixtures";
import { ShareCardButton } from "./ShareCardButton";

describe("ShareCardButton", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    Reflect.deleteProperty(navigator, "canShare");
    Reflect.deleteProperty(navigator, "share");
  });

  async function shareWith(
    response: Response,
    share?: () => Promise<void>,
  ): Promise<void> {
    vi.stubGlobal("fetch", async () => response);
    const user = userEvent.setup();
    if (share)
      Object.assign(navigator, { canShare: () => true, share: vi.fn(share) });
    render(
      <ToastProvider describeError={() => "Une erreur est survenue."}>
        <ShareCardButton
          club={makeClub({ id: "pau", name: "Section Paloise" })}
          rarity="rare"
        />
      </ToastProvider>,
    );
    await user.click(screen.getByRole("button", { name: /Partager/ }));
    await screen.findByRole("button", { name: /Partager/ });
  }

  it("partage l'image avec le téléphone", async () => {
    await shareWith(new Response("image"), async () => {});
    expect(navigator.share).toHaveBeenCalledOnce();
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("télécharge l'image sans partage natif", async () => {
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});
    vi.stubGlobal(
      "URL",
      Object.assign(URL, {
        createObjectURL: () => "blob:image",
        revokeObjectURL: () => {},
      }),
    );
    await shareWith(new Response("image"));
    expect(click).toHaveBeenCalledOnce();
  });

  it("se tait quand le joueur annule", async () => {
    await shareWith(new Response("image"), async () => {
      throw new DOMException("annulé", "AbortError");
    });
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("dit que l'image n'a pas pu être créée", async () => {
    await shareWith(new Response(null, { status: 500 }));
    expect(screen.getByRole("status")).toHaveTextContent(/erreur/);
  });
});
