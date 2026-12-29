/** Contexte audio minimal : jsdom n'en a pas. */
class FakeSource {
  buffer: unknown = null;
  onended: (() => void) | null = null;
  readonly connect = vi.fn();
  readonly start = vi.fn();
  readonly stop = vi.fn(() => this.onended?.());
}

class FakeContext {
  static last: FakeContext;
  static initialState = "running";
  state = FakeContext.initialState;
  currentTime = 10;
  readonly destination = {};
  readonly sources: FakeSource[] = [];
  readonly resume = vi.fn(async () => undefined);
  readonly decodeAudioData = vi.fn(async () => ({}));
  constructor() {
    FakeContext.last = this;
  }
  createBufferSource() {
    const source = new FakeSource();
    this.sources.push(source);
    return source;
  }
}

const flush = () => new Promise((resolve) => setTimeout(resolve));

/** Module neuf à chaque test : le contexte audio y est gardé. */
async function freshSounds() {
  vi.resetModules();
  return import("./sounds");
}

describe("sons du jeu", () => {
  const fetchSound = vi.fn();

  beforeEach(() => {
    window.localStorage.clear();
    FakeContext.initialState = "running";
    fetchSound.mockReset();
    fetchSound.mockImplementation(async () => new Response(new Uint8Array(4)));
    vi.stubGlobal("AudioContext", FakeContext);
    vi.stubGlobal("fetch", fetchSound);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("joue un son préparé, au moment demandé", async () => {
    const sounds = await freshSounds();
    sounds.prepareSounds("tear");
    sounds.playSound("tear", 500);
    await flush();
    expect(fetchSound).toHaveBeenCalledExactlyOnceWith("/sounds/tear.mp3");
    expect(FakeContext.last.sources[0]?.start).toHaveBeenCalledWith(10.5);
  });

  it("ne joue rien avant un premier toucher", async () => {
    const sounds = await freshSounds();
    sounds.playSound("album");
    await flush();
    expect(fetchSound).not.toHaveBeenCalled();
  });

  it("réveille un son mis en veille, et n'empile rien pendant la veille", async () => {
    FakeContext.initialState = "suspended";
    const sounds = await freshSounds();
    sounds.prepareSounds();
    expect(FakeContext.last.resume).toHaveBeenCalled();
    sounds.playSound("card");
    await flush();
    expect(FakeContext.last.sources).toHaveLength(0);
  });

  it("se tait quand le son est coupé, et le retient sur l'appareil", async () => {
    const sounds = await freshSounds();
    const listener = vi.fn();
    const unsubscribe = sounds.subscribeMuted(listener);
    sounds.prepareSounds("legendary");
    sounds.playSound("legendary");
    await flush();
    sounds.setMuted(true);
    expect(FakeContext.last.sources[0]?.stop).toHaveBeenCalled();
    expect(listener).toHaveBeenCalled();
    sounds.playSound("legendary");
    await flush();
    expect(FakeContext.last.sources).toHaveLength(1);

    const later = await freshSounds();
    expect(later.isMuted()).toBe(true);
    later.setMuted(false);
    expect(later.isMuted()).toBe(false);
    unsubscribe();
  });

  it("se réveille au son suivant après un appel ou une mise en veille", async () => {
    const sounds = await freshSounds();
    sounds.prepareSounds("card");
    FakeContext.last.state = "interrupted";
    sounds.playSound("card");
    expect(FakeContext.last.resume).toHaveBeenCalledOnce();
    await flush();
    FakeContext.last.state = "running";
    sounds.playSound("card");
    await flush();
    expect(FakeContext.last.sources).toHaveLength(1);
  });

  it("ne superpose pas un son à lui-même", async () => {
    const sounds = await freshSounds();
    sounds.prepareSounds("album", "reward");
    sounds.playSound("album");
    sounds.playSound("reward");
    await flush();
    sounds.playSound("album");
    await flush();
    const [album, reward] = FakeContext.last.sources;
    expect(album?.stop).toHaveBeenCalledWith(10);
    expect(reward?.stop).not.toHaveBeenCalled();
  });

  it("annule un son qui n'a pas commencé, laisse finir les autres", async () => {
    const sounds = await freshSounds();
    sounds.prepareSounds("epic");
    const cancel = sounds.playSound("epic", 800);
    await flush();
    cancel();
    expect(FakeContext.last.sources[0]?.stop).toHaveBeenCalled();

    const leave = sounds.playSound("epic");
    await flush();
    leave();
    expect(FakeContext.last.sources[1]?.stop).not.toHaveBeenCalled();

    sounds.playSound("epic", 800)();
    await flush();
    expect(FakeContext.last.sources).toHaveLength(2);
  });

  it("renonce à un son arrivé trop tard pour l'image", async () => {
    const sounds = await freshSounds();
    sounds.prepareSounds();
    sounds.playSound("rare");
    FakeContext.last.currentTime += 1;
    await flush();
    expect(FakeContext.last.sources).toHaveLength(0);
  });

  it("réessaie un fichier qui n'a pas pu se charger, sans jamais gêner le jeu", async () => {
    fetchSound.mockResolvedValueOnce(new Response(null, { status: 404 }));
    const sounds = await freshSounds();
    sounds.prepareSounds("reward");
    await flush();
    sounds.playSound("reward");
    await flush();
    expect(fetchSound).toHaveBeenCalledTimes(2);
    expect(FakeContext.last.sources).toHaveLength(1);
  });

  it("se passe d'un navigateur sans son, ou qui le refuse", async () => {
    vi.stubGlobal("AudioContext", undefined);
    const without = await freshSounds();
    without.prepareSounds("tear");
    expect(without.playSound("tear")).not.toThrow();

    vi.stubGlobal(
      "AudioContext",
      class {
        constructor() {
          throw new Error("refusé");
        }
      },
    );
    const refused = await freshSounds();
    expect(() => refused.prepareSounds("tear")).not.toThrow();
  });

  it("respecte le mode silencieux de l'iPhone", async () => {
    const audioSession = { type: "auto" };
    Object.defineProperty(navigator, "audioSession", {
      value: audioSession,
      configurable: true,
    });
    const sounds = await freshSounds();
    sounds.prepareSounds();
    expect(audioSession.type).toBe("ambient");
    Reflect.deleteProperty(navigator, "audioSession");
  });
});
