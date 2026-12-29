import { render, screen } from "@testing-library/react";
import { adminData } from "@/data/server";
import { requireAdmin } from "./guard";
import { AdminSitePage, waitlistExportResponse } from "./site-page";

vi.mock("server-only", () => ({}));
vi.mock("./guard", () => ({ requireAdmin: vi.fn(async () => ({})) }));
vi.mock("./actions", () => ({
  handleSiteRequestAction: vi.fn(),
  deleteSiteRequestAction: vi.fn(),
  leaveWaitlistAction: vi.fn(),
}));
vi.mock("@/data/server", () => ({
  adminData: { siteOverview: vi.fn(), listWaitlist: vi.fn() },
}));

const createdAt = new Date("2026-12-28T10:00:00Z");
const entry = {
  email: "lea@test.fr",
  consentVersion: "v1",
  source: null,
  createdAt,
};
const request = {
  id: "00000000-0000-4000-8000-000000000001",
  kind: "club",
  organisation: "AS Tournefeuille",
  name: "Léa",
  role: "Présidente",
  topic: "logo",
  email: "lea@club.fr",
  message: "",
  handledAt: null,
  createdAt,
};

describe("ce que le site a reçu", () => {
  it("montre les demandes ; on ne supprime que celles traitées", async () => {
    vi.mocked(adminData.siteOverview).mockResolvedValueOnce({
      waitlist: 42,
      sources: [
        { source: "tiktok", entries: 30, players: 5 },
        { source: null, entries: 12, players: 1 },
      ],
      pending: 7,
      latest: [entry],
      requests: [
        request,
        {
          ...request,
          id: "2",
          kind: "partner",
          topic: null,
          role: null,
          message: "Bonjour",
          handledAt: createdAt,
        },
      ],
    });
    render(await AdminSitePage());
    expect(screen.getByText("42")).toBeInTheDocument();
    expect(screen.getByRole("row", { name: "tiktok 30 5" })).toBeVisible();
    expect(screen.getByRole("row", { name: "Inconnue 12 1" })).toBeVisible();
    expect(screen.getByText(/plus anciennes, sur 7/)).toBeInTheDocument();
    expect(screen.getByText(/autoriser notre logo/)).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Supprimer" })).toHaveLength(
      1,
    );
    expect(screen.getByRole("button", { name: "Rouvrir" })).toBeInTheDocument();
  });

  it("dit quand il n'y a rien", async () => {
    vi.mocked(adminData.siteOverview).mockResolvedValueOnce({
      waitlist: 0,
      sources: [],
      pending: 0,
      latest: [],
      requests: [],
    });
    render(await AdminSitePage());
    expect(screen.getByText("Aucune demande.")).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("n'exporte les adresses qu'à un administrateur, sans cache", async () => {
    vi.mocked(requireAdmin).mockRejectedValueOnce(new Error("introuvable"));
    await expect(waitlistExportResponse()).rejects.toThrow("introuvable");
    expect(adminData.listWaitlist).not.toHaveBeenCalled();

    vi.mocked(adminData.listWaitlist).mockResolvedValueOnce([entry]);
    const response = await waitlistExportResponse();
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.text()).toContain("lea@test.fr");
  });
});
