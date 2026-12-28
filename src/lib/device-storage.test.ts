import {
  deviceKey,
  forgetPlayer,
  readDeviceValue,
  subscribeDeviceValues,
  writeDeviceValue,
} from "./device-storage";

const KEY = "rugby-tcg:essai";

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe("réglages gardés sur l'appareil", () => {
  it("retrouve ce qui a été écrit, et prévient les abonnés", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeDeviceValues(listener);
    expect(readDeviceValue(KEY)).toBeNull();

    writeDeviceValue(KEY, "42");
    expect(readDeviceValue(KEY)).toBe("42");
    expect(window.localStorage.getItem(KEY)).toBe("42");
    expect(listener).toHaveBeenCalledTimes(1);

    unsubscribe();
    writeDeviceValue(KEY, "43");
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("suit un changement fait dans un autre onglet", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeDeviceValues(listener);
    window.dispatchEvent(new StorageEvent("storage", { key: KEY }));
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    window.dispatchEvent(new StorageEvent("storage", { key: KEY }));
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("oublie un joueur sans toucher aux autres", () => {
    const [mine, other] = ["Yoan", "Yo"].map((name) =>
      deviceKey("featured-card", name),
    );
    writeDeviceValue(mine!, "1");
    writeDeviceValue(other!, "2");
    forgetPlayer("YOAN");
    expect(readDeviceValue(mine!)).toBeNull();
    expect(readDeviceValue(other!)).toBe("2");
  });

  it("garde la valeur le temps de la visite si le stockage est refusé", () => {
    const refuse = () => {
      throw new DOMException("refusé", "SecurityError");
    };
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(refuse);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(refuse);
    expect(readDeviceValue(KEY)).toBeNull();
    writeDeviceValue(KEY, "42");
    expect(readDeviceValue(KEY)).toBe("42");

    const theirs = deviceKey("binder-seen", "Yoan");
    writeDeviceValue(theirs, "hier");
    forgetPlayer("Yoan");
    expect(readDeviceValue(theirs)).toBeNull();
  });
});
