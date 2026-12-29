import {
  readDeviceValue,
  subscribeDeviceValues,
  writeDeviceValue,
} from "./device-storage";

/** Un fichier par son dans `public/sounds`, fabriqué par `scripts/sounds`. */
export type SoundName =
  | "tear"
  | "card"
  | "rare"
  | "epic"
  | "legendary"
  | "special"
  | "reward"
  | "album";

/** Réglage de l'appareil, pas du joueur : on coupe le son d'un téléphone. */
const MUTED_KEY = "rugby-tcg:son-coupe";
const MUTED = "1";

/** Un son arrivé plus tard que ça ne correspond plus à l'image : on s'en passe. */
const MAX_LATE_S = 0.25;

/** Sur iPhone : respecte le mode silencieux et laisse jouer la musique du joueur. */
interface AudioSessionNavigator {
  readonly audioSession?: { type: string };
}

let context: AudioContext | null = null;
const buffers = new Map<SoundName, Promise<AudioBuffer | null>>();
const playing = new Set<AudioBufferSourceNode>();

export function isMuted(): boolean {
  return readDeviceValue(MUTED_KEY) === MUTED;
}

export function setMuted(muted: boolean): void {
  writeDeviceValue(MUTED_KEY, muted ? MUTED : "");
  if (muted) playing.forEach((source) => source.stop());
}

export const subscribeMuted = subscribeDeviceValues;

/**
 * Prépare le son et charge ces fichiers. À appeler pendant un toucher : les
 * navigateurs refusent tout son avant. Sans effet si le son est coupé, absent
 * ou refusé : le jeu se joue très bien sans.
 */
export function prepareSounds(...names: readonly SoundName[]): void {
  if (isMuted()) return;
  try {
    context ??= createContext();
    if (context?.state !== "running")
      void context?.resume().catch(() => undefined);
    names.forEach((name) => void load(name));
  } catch {
    context = null;
  }
}

/**
 * Joue un son, tout de suite ou après `delayMs`. Renvoie de quoi l'annuler tant
 * qu'il n'a pas commencé ; ensuite, il finit de lui-même.
 */
export function playSound(name: SoundName, delayMs = 0): () => void {
  const audio = context;
  if (!audio || isMuted()) return () => {};
  const at = audio.currentTime + delayMs / 1000;
  let source: AudioBufferSourceNode | null = null;
  let isCancelled = false;

  void load(name).then((buffer) => {
    const isTooLate = audio.currentTime > at + MAX_LATE_S;
    if (!buffer || isCancelled || isTooLate || isMuted()) return;
    // Téléphone verrouillé, appel en cours : rien ne s'accumule pour plus tard.
    if (audio.state !== "running") return;
    const started = audio.createBufferSource();
    started.buffer = buffer;
    started.connect(audio.destination);
    started.onended = () => playing.delete(started);
    playing.add(started);
    started.start(Math.max(at, audio.currentTime));
    source = started;
  });

  return () => {
    isCancelled = true;
    if (audio.currentTime < at) source?.stop();
  };
}

function createContext(): AudioContext | null {
  if (typeof AudioContext === "undefined") return null;
  const { audioSession } = navigator as AudioSessionNavigator;
  if (audioSession) audioSession.type = "ambient";
  return new AudioContext();
}

/** Chaque fichier n'est demandé qu'une fois ; un échec se retentera. */
function load(name: SoundName): Promise<AudioBuffer | null> {
  const known = buffers.get(name);
  if (known) return known;
  const loading = fetchSound(name).catch(() => {
    buffers.delete(name);
    return null;
  });
  buffers.set(name, loading);
  return loading;
}

async function fetchSound(name: SoundName): Promise<AudioBuffer | null> {
  const response = await fetch(`/sounds/${name}.mp3`);
  if (!response.ok) throw new Error(`Son introuvable : ${name}`);
  const bytes = await response.arrayBuffer();
  return context ? context.decodeAudioData(bytes) : null;
}
