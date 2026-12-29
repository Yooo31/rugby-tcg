"""Fabrique les sons du jeu dans public/sounds, par synthèse : aucun droit à payer.

Usage : python3 scripts/sounds/generate.py (numpy, scipy et ffmpeg installés).
Le hasard a une graine fixe : relancer sans rien changer redonne les mêmes sons.
"""

import subprocess
from pathlib import Path

import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt

SR = 44100
OUT = Path(__file__).resolve().parents[2] / "public" / "sounds"
rng = np.random.default_rng(2612)


def t(seconds):
    return np.arange(int(SR * seconds)) / SR


def noise(seconds):
    return rng.standard_normal(int(SR * seconds))


def band(x, low, high, order=2):
    return sosfilt(butter(order, [low, high], "bandpass", fs=SR, output="sos"), x)


def low(x, freq, order=2):
    return sosfilt(butter(order, freq, "lowpass", fs=SR, output="sos"), x)


def swell(n, attack, power=2.0):
    """Monte jusqu'à `attack` (0 à 1), puis redescend."""
    x = np.linspace(0, 1, n)
    up = np.clip(x / max(attack, 1e-6), 0, 1)
    down = np.clip((1 - x) / max(1 - attack, 1e-6), 0, 1)
    return np.minimum(up, 1) * down**power


def mix(seconds, *layers):
    """Couches (départ en secondes, volume, son)."""
    out = np.zeros(int(SR * seconds))
    for start, volume, sound in layers:
        i = int(SR * start)
        n = min(len(sound), len(out) - i)
        out[i : i + n] += volume * sound[:n]
    return out


def room(x, seconds=1.2, wet=0.25, tone=5000):
    """Réverbération d'un stade : un bruit qui s'éteint."""
    tail = low(noise(seconds), tone) * np.exp(-5.5 * t(seconds) / seconds)
    tail /= np.sqrt(np.sum(tail**2))
    echo = fftconvolve(x, tail)[: len(x)]
    return x + wet * echo


# --- Matières -------------------------------------------------------------


def bell(freq, seconds, bright=1.0):
    """Cloche claire : partiels légèrement faux, les aigus s'éteignent d'abord."""
    x = t(seconds)
    parts = [(1, 1, 3.2), (2.0, 0.45, 4.6), (2.99, 0.26, 6.5), (4.21, 0.16, 9), (5.43, 0.09, 13)]
    out = sum(
        a * (bright if k > 1 else 1) * np.sin(2 * np.pi * freq * k * x) * np.exp(-d * x / seconds * 1.6)
        for k, a, d in parts
    )
    return out * np.clip(x / 0.004, 0, 1)


def brass(freq, seconds, attack=0.05):
    """Cuivre de tribune : le timbre s'ouvre avec le souffle, trois joueurs pas tout à fait ensemble."""
    x = t(seconds)
    breath = np.clip(x / attack, 0, 1) * np.clip((seconds - x) / 0.18, 0, 1)
    out = np.zeros_like(x)
    for detune, delay in ((-0.0035, 0.0), (0.0, 0.012), (0.004, 0.021)):
        vibrato = 1 + 0.004 * np.sin(2 * np.pi * 5.3 * x + delay * 90) * np.clip(x / 0.4, 0, 1)
        phase = 2 * np.pi * np.cumsum(freq * (1 + detune) * vibrato) / SR
        for k in range(1, 13):
            if freq * k > 12000:
                break
            level = 1 / k**1.05 * breath ** (1 + 0.28 * k)
            out += level * np.sin(k * phase + delay * 50)
    return out / 3


def drum(freq=62, seconds=0.7, hit=1.0):
    """Grosse caisse de bandas."""
    x = t(seconds)
    pitch = freq * (1 + 1.4 * np.exp(-38 * x))
    body = np.sin(2 * np.pi * np.cumsum(pitch) / SR) * np.exp(-6.5 * x)
    skin = band(noise(seconds), 180, 2400) * np.exp(-60 * x)
    return body + 0.35 * hit * skin


def crowd(seconds, attack, rise=1.0):
    """Tribune qui se lève : des centaines de voix, sans aucun mot."""
    n = int(SR * seconds)
    x = t(seconds)
    out = np.zeros(n)
    for centre, width, level in ((420, 180, 1.0), (760, 260, 0.8), (1250, 420, 0.5), (2600, 900, 0.2)):
        voice = band(noise(seconds), max(80, centre - width), centre + width)
        slow = low(noise(seconds), 9)
        flutter = 1 + 0.3 * slow / np.std(slow)
        out += level * voice / np.std(voice) * flutter
    for _ in range(70):
        f = rng.uniform(190, 480) * (1 + 0.12 * rise * np.clip(x / (attack * seconds + 1e-6), 0, 1))
        wobble = 1 + 0.012 * np.sin(2 * np.pi * rng.uniform(3, 6.5) * x + rng.uniform(0, 6))
        phase = 2 * np.pi * np.cumsum(f * wobble) / SR + rng.uniform(0, 6)
        out += 0.10 * (np.sin(phase) + 0.5 * np.sin(2 * phase) + 0.3 * np.sin(3 * phase)) * swell(n, np.clip(attack + rng.uniform(-0.08, 0.12), 0.02, 0.95), 1.6)
    return out / 4 * swell(n, attack, 1.7)


def whistle(seconds):
    """Sifflet à roulette de l'arbitre."""
    x = t(seconds)
    roll = 0.5 + 0.5 * np.sin(2 * np.pi * 33 * x)
    pitch = 2850 + 130 * roll
    tone = np.sin(2 * np.pi * np.cumsum(pitch) / SR) + 0.35 * np.sin(2 * np.pi * np.cumsum(pitch * 1.31) / SR)
    air = band(noise(seconds), 2200, 5200) * 0.5
    env = np.clip(x / 0.018, 0, 1) * np.clip((seconds - x) / 0.05, 0, 1)
    return (tone * (0.55 + 0.45 * roll) + air) * env


def shimmer(seconds, density, low_note=1800, high_note=5200):
    out = np.zeros(int(SR * seconds))
    for _ in range(int(density * seconds)):
        start = rng.uniform(0, seconds * 0.75)
        ping = bell(rng.uniform(low_note, high_note), 0.45, 0.4) * rng.uniform(0.2, 1)
        i = int(start * SR)
        n = min(len(ping), len(out) - i)
        out[i : i + n] += ping[:n]
    return out


# --- Sons du jeu ----------------------------------------------------------


def tear():
    """Sachet métallisé qu'on déchire : une pluie de petits craquements qui accélère."""
    seconds = 0.95
    x = t(seconds)
    n = len(x)
    grains = np.zeros(n)
    pos = 0.02
    while pos < 0.72:
        length = rng.uniform(0.004, 0.022)
        grain = noise(length) * np.exp(-np.linspace(0, 6, int(SR * length)))
        i = int(pos * SR)
        grains[i : i + len(grain)] += grain * rng.uniform(0.3, 1.0) * (0.45 + 0.75 * pos / 0.72)
        pos += rng.exponential(0.0058 - 0.0035 * pos / 0.72)
    foil = band(grains, 1500, 9500) + 0.5 * band(grains, 500, 1500)
    air = band(noise(seconds), 2500, 8000) * swell(n, 0.7, 3) * 0.12
    pop = drum(150, 0.16, 1.6)
    return room(mix(seconds, (0, 1.0, foil), (0, 1, air), (0.7, 0.55, pop)), 0.35, 0.12)


def card():
    """Carte qu'on retourne : un souffle, puis le claquement du carton."""
    swish = band(noise(0.2), 900, 6000) * swell(int(SR * 0.2), 0.65, 1.5)
    x = t(0.09)
    snap = band(noise(0.09), 700, 5200) * np.exp(-75 * x) + 0.5 * np.sin(2 * np.pi * 210 * x) * np.exp(-60 * x)
    return room(mix(0.42, (0, 0.35, swish), (0.15, 1.0, snap)), 0.25, 0.12)


# La même phrase (sol, do, mi, sol) s'allonge avec la rareté.
G4, C5, E5, G5, C6, E6 = 392.0, 523.25, 659.25, 783.99, 1046.5, 1318.5


def rare():
    return room(mix(1.5, (0, 0.8, bell(G5, 1.0)), (0.09, 1.0, bell(C6, 1.3))), 0.9, 0.3)


def epic():
    notes = [(0.0, G4, 0.7), (0.08, C5, 0.8), (0.16, E5, 0.9), (0.24, G5, 1.0), (0.36, C6, 1.1)]
    layers = [(s, v, bell(f, 1.5)) for s, f, v in notes]
    pad = sum(brass(f, 1.3, 0.35) for f in (C5 / 2, G4 / 2, E5 / 2))
    return room(mix(2.2, *layers, (0.2, 0.42, pad), (0.3, 0.18, shimmer(1.5, 22))), 1.3, 0.35)


def fanfare(chord_at):
    """Sonnerie de bandas : trois appels, puis l'accord tenu."""
    calls = [(0.0, G4, 0.13), (0.15, G4, 0.13), (0.30, C5, 0.16)]
    layers = [(s, 0.75, brass(f, d + 0.06, 0.02)) for s, f, d in calls]
    layers += [(chord_at, v, brass(f, 1.7, 0.045)) for f, v in ((C5, 0.75), (E5, 0.7), (G5, 0.7), (C5 / 2, 0.6), (C6, 0.35))]
    return layers


def legendary():
    return room(
        mix(
            3.4,
            (0.0, 1.1, drum()),
            *fanfare(0.48),
            (0.48, 1.3, drum(55, 0.9)),
            (0.40, 0.75, crowd(2.8, 0.22)),
            (0.55, 0.22, shimmer(2.0, 26)),
        ),
        1.6,
        0.3,
    )


def special():
    """Équipe de France : tambours, sonnerie, et tout le stade."""
    roll = [(0.09 * i, 0.35 + 0.06 * i, drum(80, 0.3, 1.4)) for i in range(7)]
    later = [(s + 0.7, v, x) for s, v, x in fanfare(0.48)]
    return room(
        mix(
            4.4,
            *roll,
            *later,
            (1.18, 1.4, drum(52, 1.0)),
            (1.68, 0.9, drum(58, 0.8)),
            (2.18, 1.1, drum(52, 1.0)),
            (0.5, 1.05, crowd(3.8, 0.3, 1.4)),
            (1.3, 0.26, shimmer(2.4, 30)),
        ),
        1.8,
        0.32,
    )


def reward():
    """Lingots qui tombent dans la caisse."""
    clinks = []
    for i, start in enumerate((0.0, 0.055, 0.12, 0.2, 0.31)):
        f = 2350 * (1 + 0.09 * ((i * 2) % 5))
        ping = bell(f, 0.5, 1.6) + 0.5 * bell(f * 1.47, 0.5, 1.2)
        clinks.append((start, 0.5 + 0.12 * i, ping))
    return room(mix(0.95, *clinks), 0.4, 0.15)


def album():
    """Fin du match : coup de sifflet, puis la tribune et la sonnerie."""
    return room(
        mix(
            4.2,
            (0.0, 0.32, whistle(0.18)),
            (0.26, 0.36, whistle(0.55)),
            *[(s + 0.95, v * 0.95, x) for s, v, x in fanfare(0.48)],
            (1.43, 1.2, drum(55, 0.9)),
            (0.75, 0.95, crowd(3.4, 0.28, 1.2)),
        ),
        1.7,
        0.28,
    )


# Volume de crête : une commune reste discrète, une légendaire remplit la pièce.
SOUNDS = {
    "tear": (tear, 0.55),
    "card": (card, 0.45),
    "rare": (rare, 0.5),
    "epic": (epic, 0.62),
    "legendary": (legendary, 0.85),
    "special": (special, 0.9),
    "reward": (reward, 0.4),
    "album": (album, 0.8),
}

if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for name, (make, peak) in SOUNDS.items():
        sound = make()
        sound = np.tanh(sound / np.max(np.abs(sound)) * 1.25)
        fade = min(len(sound), int(SR * 0.08))
        sound[-fade:] *= np.linspace(1, 0, fade)
        sound *= peak / np.max(np.abs(sound))
        subprocess.run(
            ["ffmpeg", "-y", "-loglevel", "error", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-",
             "-codec:a", "libmp3lame", "-b:a", "64k", "-map_metadata", "-1", str(OUT / f"{name}.mp3")],
            input=sound.astype("<f4").tobytes(), check=True,
        )
        print(f"{name}.mp3 : {len(sound) / SR:.2f} s, {(OUT / f'{name}.mp3').stat().st_size / 1024:.1f} Ko")
