import { isAndroidDevice, isIosDevice, isOpenedFromIcon } from "./device";

const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15";
const IPAD_AS_MAC =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15";
const ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 7) Chrome/130.0";

describe("appareil", () => {
  it("reconnaît iPhone et iPad, même déguisé en Mac", () => {
    expect(isIosDevice({ userAgent: IPHONE, maxTouchPoints: 5 })).toBe(true);
    expect(isIosDevice({ userAgent: IPAD_AS_MAC, maxTouchPoints: 5 })).toBe(
      true,
    );
    expect(isIosDevice({ userAgent: IPAD_AS_MAC, maxTouchPoints: 0 })).toBe(
      false,
    );
    expect(isIosDevice({ userAgent: ANDROID, maxTouchPoints: 5 })).toBe(false);
  });

  it("reconnaît Android", () => {
    expect(isAndroidDevice({ userAgent: ANDROID })).toBe(true);
    expect(isAndroidDevice({ userAgent: IPHONE })).toBe(false);
  });

  it("reconnaît le jeu ouvert depuis son icône, y compris sur un ancien iPhone", () => {
    expect(isOpenedFromIcon()).toBe(false);
    vi.stubGlobal("navigator", { standalone: true });
    expect(isOpenedFromIcon()).toBe(true);
    vi.unstubAllGlobals();
  });
});
