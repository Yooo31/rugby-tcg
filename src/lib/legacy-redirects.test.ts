import {
  getRedirectUrl,
  unstable_getResponseFromNextConfig,
} from "next/experimental/testing/server";
import { LEGACY_REDIRECTS } from "./legacy-redirects";

const SITE = "https://rugby-tcg.test";

/** Où Next.js envoie cette adresse, ou `null` s'il la sert telle quelle. */
async function destination(path: string) {
  const response = await unstable_getResponseFromNextConfig({
    url: `${SITE}${path}`,
    nextConfig: { redirects: async () => [...LEGACY_REDIRECTS] },
  });
  const url = getRedirectUrl(response);
  return url === null
    ? null
    : { status: response.status, path: url.replace(SITE, "") };
}

describe("anciennes adresses", () => {
  it.each([
    ["/boosters", "/"],
    ["/missions", "/"],
    ["/collection", "/classeur"],
    ["/albums", "/classeur"],
    ["/albums/region-bre", "/classeur/region-bre"],
  ])("%s mène à %s, provisoirement", async (from, to) => {
    expect(await destination(from)).toEqual({ status: 307, path: to });
  });

  it("laisse passer les images des sachets et la nouvelle racine", async () => {
    expect(await destination("/boosters/general.webp")).toBeNull();
    expect(await destination("/")).toBeNull();
  });
});
