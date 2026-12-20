# Urban Virtue: makes the launch film's sound: the voice (recorded by voice.py), a bed of music
# under it, and the sounds of the film itself (the drop landing, the floods, the presses in the
# studio). Everything but the voice is synthesised here, from nothing: there is no sample and
# no recording in it.
#
#   pip install numpy scipy soundfile
#   python3 tools/launch/audio.py <voice folder> <studio folder> <opening.mp4> <out.wav>
#
# The times in script.json are for an opening four seconds long. The opening's real length is
# read from its file, and everything after it (voice, music, sounds) is moved by the difference,
# as the film is. The whole may not run past a minute: the agreement asks for sixty seconds at most.
#
# The moments it keeps to are in script.json (the same file the film reads) and in the studio
# footage's own studio.json (the moment of each press). It writes 48 kHz stereo; render.mjs
# puts it under the picture. Nobody has to trust the levels by ear: it prints them.

import json
import subprocess
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy import signal

HERE = Path(__file__).resolve().parent
voice_dir = Path(sys.argv[1])
studio_dir = Path(sys.argv[2])
opening_file = Path(sys.argv[3])
out = Path(sys.argv[4])

RATE = 48000
script = json.loads((HERE / "script.json").read_text())
studio = json.loads((studio_dir / "studio.json").read_text())

# How long the opening is, and so how far everything after it moves
probe = subprocess.run(
    ["ffprobe", "-v", "error", "-select_streams", "v:0", "-count_frames", "-show_entries", "stream=nb_read_frames,r_frame_rate", "-of", "json", str(opening_file)],
    capture_output=True, text=True, check=True,
)
stream = json.loads(probe.stdout)["streams"][0]
fps_n, fps_d = (int(v) for v in stream["r_frame_rate"].split("/"))
SHIFT = int(stream["nb_read_frames"]) * fps_d / fps_n - script["opening"]["seconds"]
for flood in script["floods"]:
    flood["at"] += SHIFT
script["studio"]["at"] += SHIFT
script["store"]["pushes"] = [at + SHIFT for at in script["store"]["pushes"]]
script["store"]["gather"] += SHIFT
for line in script["lines"]:
    if line.get("with") != "opening":
        line["at"] += SHIFT
LENGTH = script["length"] + SHIFT
if LENGTH > 60:
    sys.exit(f"The film would run {LENGTH:.1f} s with this opening: it may not run past 60.")
print(f"opening {script['opening']['seconds'] + SHIFT:.2f} s, film {LENGTH:.2f} s")
N = int(LENGTH * RATE)
rng = np.random.default_rng(1763)  # the same sound every time it is made


def t_of(n):
    return np.arange(n) / RATE


def place(bus, sound, at, gain=1.0, pan=0.0):
    """Adds a mono sound to a stereo bus at `at` seconds; pan -1 is left, 1 right."""
    start = int(at * RATE)
    if start >= N or start + len(sound) <= 0:
        return
    sound = sound[: N - start]
    left = np.cos((pan + 1) * np.pi / 4) * np.sqrt(2)
    right = np.sin((pan + 1) * np.pi / 4) * np.sqrt(2)
    bus[start : start + len(sound), 0] += sound * gain * left
    bus[start : start + len(sound), 1] += sound * gain * right


def lowpass(x, hz, order=2):
    sos = signal.butter(order, hz, "low", fs=RATE, output="sos")
    return signal.sosfilt(sos, x, axis=0)


def highpass(x, hz, order=2):
    sos = signal.butter(order, hz, "high", fs=RATE, output="sos")
    return signal.sosfilt(sos, x, axis=0)


def bandpass(x, lo, hi, order=2):
    sos = signal.butter(order, [lo, hi], "band", fs=RATE, output="sos")
    return signal.sosfilt(sos, x, axis=0)


def fade(n, attack, release):
    """An envelope n samples long that rises over `attack` seconds and falls over `release`."""
    env = np.ones(n)
    a = min(n, int(attack * RATE))
    r = min(n, int(release * RATE))
    if a:
        env[:a] = np.sin(np.linspace(0, np.pi / 2, a)) ** 2
    if r:
        env[n - r :] *= np.cos(np.linspace(0, np.pi / 2, r)) ** 2
    return env


def hz(note):
    """The pitch of a note such as "D3" or "Bb2"."""
    names = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}
    semis = names[note[0]]
    rest = note[1:]
    if rest[0] == "b":
        semis -= 1
        rest = rest[1:]
    elif rest[0] == "#":
        semis += 1
        rest = rest[1:]
    return 440.0 * 2 ** ((semis - 9 + (int(rest) - 4) * 12) / 12)


# ---------- The room everything but the voice stands in: a few seconds of decaying noise

def room(seconds=2.6, bright=3800):
    n = int(seconds * RATE)
    tail = rng.standard_normal((n, 2)) * np.exp(-t_of(n) * 6.9 / seconds)[:, None]
    tail = lowpass(highpass(tail, 180), bright)
    tail[: int(0.012 * RATE)] *= np.linspace(0, 1, int(0.012 * RATE))[:, None]
    return tail / np.sqrt((tail**2).sum(axis=0))


ROOM = room()


def in_room(bus, wet):
    out_ = np.empty_like(bus)
    for c in range(2):
        out_[:, c] = signal.fftconvolve(bus[:, c], ROOM[:, c])[:N]
    return bus + out_ * wet


# ---------- The bed: slow chords on a soft pad, a low note under them, a pulse, a plucked figure

def pad_note(freq, seconds, attack=1.4, release=2.2):
    """A soft, slightly moving tone: a few harmonics, each a hair out of tune with itself."""
    n = int(seconds * RATE)
    t = t_of(n)
    tone = np.zeros((n, 2))
    for h in range(1, 7):
        amp = 1.0 / h**1.7
        for c in range(2):
            detune = 1 + (rng.uniform(-1, 1) * 0.0022)
            phase = rng.uniform(0, np.pi * 2)
            drift = 1 + 0.25 * np.sin(2 * np.pi * rng.uniform(0.08, 0.2) * t + phase)
            tone[:, c] += amp * drift * np.sin(2 * np.pi * freq * h * detune * t + phase)
    return tone * fade(n, attack, release)[:, None]


# The harmony, by the second each chord begins: D minor through the announcement and the
# studio, lifting through the store, and coming to rest on D major for the house's card
CHORDS = [
    (0.8, ["D2", "A2", "D3", "F3", "A3"], 0.55),
    (4.7, ["D2", "A2", "F3", "A3", "C4", "E4"], 0.8),
    (7.5, ["Bb1", "F2", "D3", "F3", "A3", "C4"], 0.8),
    (10.3, ["D2", "A2", "F3", "A3", "C4", "E4"], 0.75),
    (14.3, ["Bb1", "F2", "D3", "F3", "A3", "D4"], 0.75),
    (18.3, ["F2", "C3", "F3", "A3", "C4", "E4"], 0.75),
    (22.3, ["C2", "G2", "E3", "G3", "C4", "D4"], 0.75),
    (26.3, ["D2", "A2", "F3", "A3", "D4", "E4"], 0.8),
    (29.1, ["Bb1", "F2", "D3", "F3", "Bb3", "D4", "F4"], 0.95),
    (33.1, ["F2", "C3", "F3", "A3", "C4", "F4", "A4"], 0.95),
    (37.1, ["C2", "G2", "E3", "G3", "C4", "E4", "G4"], 0.95),
    (41.1, ["G2", "D3", "G3", "Bb3", "D4", "F4"], 0.95),
]
# All but the first begin after the opening, and move with its length
CHORDS = [CHORDS[0]] + [(at + SHIFT, notes, gain) for at, notes, gain in CHORDS[1:]]
END = script["floods"][2]["at"]
CHORDS.append((END + 0.1, ["D2", "A2", "D3", "F#3", "A3", "D4", "E4", "A4"], 1.0))

pad = np.zeros((N, 2))
low = np.zeros((N, 2))
for i, (at, notes, gain) in enumerate(CHORDS):
    until = CHORDS[i + 1][0] if i + 1 < len(CHORDS) else LENGTH
    seconds = until - at + 2.4
    for j, name in enumerate(notes[1:]):
        note = pad_note(hz(name), seconds)
        start = int(at * RATE)
        chunk = note[: N - start]
        width = (j % 2 * 2 - 1) * 0.25
        pad[start : start + len(chunk), 0] += chunk[:, 0] * gain * (1 - width) * 0.5
        pad[start : start + len(chunk), 1] += chunk[:, 1] * gain * (1 + width) * 0.5
    n = int(seconds * RATE)
    root = np.sin(2 * np.pi * hz(notes[0]) * t_of(n)) * fade(n, 0.9, 2.0)
    place(low, root, at, gain * 0.5)
pad = lowpass(pad, 2300)
pad = highpass(pad, 110)

# The pulse: a soft, low beat from the announcement to the end of the store
BEAT = 0.8
pulse = np.zeros((N, 2))


def thump(depth=1.0):
    n = int(0.34 * RATE)
    t = t_of(n)
    pitch = 46 + 44 * np.exp(-t * 38)
    return np.sin(2 * np.pi * np.cumsum(pitch) / RATE) * np.exp(-t * 13) * depth


beat = 4.74 + SHIFT
k = 0
while beat < END - 0.2:
    strong = k % 4 == 0
    lift = 1.0 if beat >= script["floods"][1]["at"] else 0.75
    place(pulse, thump(), beat, (0.5 if strong else 0.26) * lift)
    beat += BEAT
    k += 1
pulse = lowpass(pulse, 160)


# The plucked figure: a few notes of the scale, each a small bell with an echo
def pluck(freq, seconds=1.6):
    n = int(seconds * RATE)
    t = t_of(n)
    body = np.sin(2 * np.pi * freq * t) * np.exp(-t * 4.2)
    body += 0.32 * np.sin(2 * np.pi * freq * 2.0 * t) * np.exp(-t * 7.5)
    body += 0.12 * np.sin(2 * np.pi * freq * 3.01 * t) * np.exp(-t * 11)
    body[: int(0.004 * RATE)] *= np.linspace(0, 1, int(0.004 * RATE))
    return body


plucks = np.zeros((N, 2))
# (the beat it falls on, counted from 4.74 in halves of a beat; the note)
FIGURE_A = [(0, "A4"), (3, "D5"), (6, "C5"), (8, "A4"), (11, "F4"), (14, "G4")]
FIGURE_B = [(0, "D5"), (2, "F5"), (3, "A5"), (5, "G5"), (6, "F5"), (8, "D5"), (10, "C5"), (11, "A4"), (13, "C5"), (14, "D5")]
bar = 4.74 + SHIFT
flip = 0
while bar < END - 1:
    busy = bar >= script["floods"][1]["at"] - 0.2
    quiet = bar < script["studio"]["at"] - 0.3
    figure = FIGURE_B if busy else FIGURE_A
    for step, name in figure:
        at = bar + step * BEAT / 2
        if at >= END - 0.3:
            continue
        tone = pluck(hz(name))
        gain = (0.2 if busy else 0.15) * (0.7 if quiet else 1.0)
        pan = 0.35 if (step + flip) % 2 else -0.35
        place(plucks, tone, at, gain, pan)
        place(plucks, tone, at + BEAT * 0.75, gain * 0.38, -pan)
        place(plucks, tone, at + BEAT * 1.5, gain * 0.16, pan)
    bar += BEAT * 8
    flip += 1

# ---------- The film's own sounds

fx = np.zeros((N, 2))


def plink(height=1.0):
    """A drop meeting a surface: a quick rising chirp and a small ring after it."""
    n = int(0.5 * RATE)
    t = t_of(n)
    pitch = (520 + 1250 * (1 - np.exp(-t * 55))) * height
    chirp = np.sin(2 * np.pi * np.cumsum(pitch) / RATE) * np.exp(-t * 30)
    ring = 0.35 * np.sin(2 * np.pi * 1320 * height * t) * np.exp(-t * 9)
    sound = chirp + ring
    sound[: int(0.002 * RATE)] *= np.linspace(0, 1, int(0.002 * RATE))
    return sound


def swell(seconds, lo=140, hi=1100, tail=0.9):
    """A field rising: noise opening upward, and a low note under it."""
    n = int((seconds + tail) * RATE)
    t = t_of(n)
    noise = rng.standard_normal(n)
    # Opened in a few steps, each brighter than the last, and crossed from one to the next
    steps = 6
    opened = np.zeros(n)
    edges = np.linspace(0, n, steps + 1).astype(int)
    for s in range(steps):
        top = lo * 2.2 + (hi - lo * 2.2) * (s / (steps - 1)) ** 1.4
        band = bandpass(noise, lo, top)
        window = np.zeros(n)
        a, b = edges[s], edges[s + 1]
        ramp = max(1, (b - a) // 2)
        window[a:b] = 1
        if s:
            window[a - ramp : a] = np.linspace(0, 1, ramp)
        if s < steps - 1:
            window[b : b + ramp] = np.linspace(1, 0, min(ramp, n - b))[: max(0, min(ramp, n - b))]
        opened += band * window
    rise = np.minimum(1, t / seconds) ** 1.6
    env = rise * np.where(t < seconds, 1, np.exp(-(t - seconds) * 4.5))
    under = 0.26 * np.sin(2 * np.pi * 55 * t) * env
    return opened * env * 0.6 + under


def whoosh(seconds=0.55):
    """Something passing: a short breath of noise, brightest in the middle."""
    n = int(seconds * RATE)
    t = t_of(n)
    noise = bandpass(rng.standard_normal(n), 300, 2600)
    return noise * np.sin(np.pi * t / seconds) ** 2.5


def tick():
    n = int(0.03 * RATE)
    t = t_of(n)
    return np.sin(2 * np.pi * 1900 * t) * np.exp(-t * 190)


def shimmer():
    """The seal: three high notes struck together, ringing."""
    n = int(2.4 * RATE)
    t = t_of(n)
    sound = np.zeros(n)
    for name, amp in (("D5", 1.0), ("A5", 0.7), ("E6", 0.45), ("A6", 0.2)):
        sound += amp * np.sin(2 * np.pi * hz(name) * t) * np.exp(-t * 2.6)
    sound[: int(0.006 * RATE)] *= np.linspace(0, 1, int(0.006 * RATE))
    return sound


# The opening: its own drop lands, and the gold rises
place(fx, plink(), script["opening"]["lands"], 0.5)
place(fx, swell(0.84), script["opening"]["lands"] - 0.02, 0.34)
place(fx, whoosh(0.6), script["opening"]["lift"], 0.16)
# Each flood of the film's own: the drop lands, the field rises
for i, each in enumerate(script["floods"]):
    place(fx, plink(1.0 - 0.06 * i), each["at"], 0.5, 0.0)
    place(fx, swell(0.84), each["at"] - 0.02, 0.36)
# The studio: a tick at each press, a drop as each note goes in, a shimmer at the seal
at0 = script["studio"]["at"]
for press in studio["presses"]:
    place(fx, tick(), at0 + press["at"], 0.16, 0.2)
    if press["name"].startswith("note"):
        place(fx, plink(1.12), at0 + press["at"] + 0.083 + 0.75, 0.3, 0.15)
    if press["name"] == "seal":
        place(fx, shimmer(), at0 + press["at"] + 2.1, 0.2)
# The store: a breath as each beat pushes the last away, and as the pages gather
for at in script["store"]["pushes"] + [script["store"]["gather"]]:
    place(fx, whoosh(), at - 0.05, 0.2, 0.0)
# The announcement's two lines, arriving
place(fx, whoosh(0.5), 4.5 + SHIFT, 0.12)
place(fx, whoosh(0.5), 6.55 + SHIFT, 0.14)
place(fx, whoosh(0.6), 10.0 + SHIFT, 0.16)

# ---------- The voice

voice = np.zeros((N, 2))
for i, line in enumerate(script["lines"], 1):
    samples, rate = sf.read(voice_dir / f"line-{i}.wav", dtype="float64")
    if rate != RATE:
        samples = signal.resample_poly(samples, RATE, rate)
    samples = highpass(samples, 75)
    # Every line to the same loudness, whatever the model gave
    samples *= 0.085 / np.sqrt((samples**2).mean())
    place(voice, samples, line["at"], 1.0)

# ---------- The mix


def db(x):
    return 20 * np.log10(max(float(x), 1e-9))


def level(name, bus):
    """Says how loud a part is by itself, and returns it unchanged."""
    print(f"  {name:8s} rms {db(np.sqrt((bus**2).mean())):6.1f} dBFS   peak {db(np.abs(bus).max()):6.1f} dBFS")
    return bus


# Each part at its own level under the voice. The voice speaks at about -21 dBFS; the bed
# sits some 14 dB under it, and steps back a further 5 dB while it speaks.
print("the parts, before the loudness is set:")
parts = (
    level("voice", in_room(voice, 0.03))
    , level("pad", in_room(pad * 0.034, 0.35))
    , level("low", low * 0.05)
    , level("pulse", pulse * 0.2)
    , level("plucks", in_room(plucks * 0.22, 0.4))
    , level("sounds", in_room(fx * 0.5, 0.25))
)
speech, music = parts[0], sum(parts[1:])

# The house's card: the music holds its chord and fades with the picture
tail = np.ones(N)
last = int(2.6 * RATE)
tail[N - last :] = np.cos(np.linspace(0, np.pi / 2, last)) ** 2
music *= tail[:, None]
music[: int(0.4 * RATE)] *= np.linspace(0, 1, int(0.4 * RATE))[:, None]

# The music steps back under the voice
loud = np.abs(voice).max(axis=1)
attack = np.exp(-1 / (0.04 * RATE))
release = np.exp(-1 / (0.45 * RATE))
follow = np.zeros(N)
held = 0.0
for n in range(N):
    held = max(loud[n], held * (attack if loud[n] > held else release))
    follow[n] = held
follow = lowpass(follow, 6)
duck = 1 - 0.44 * np.clip(follow / 0.12, 0, 1)
mix = speech + music * duck[:, None]

# A soft ceiling, so nothing can clip before the loudness is set
mix = np.tanh(mix * 1.1) / 1.1
raw = out.with_suffix(".raw.wav")
sf.write(raw, mix, RATE, subtype="FLOAT")

# Loudness for anything it will be played on: -14 LUFS, peaks under -1 dBTP (two passes)
target = ["loudnorm=I=-14:TP=-1.2:LRA=11"]
first = subprocess.run(
    ["ffmpeg", "-hide_banner", "-i", str(raw), "-af", target[0] + ":print_format=json", "-f", "null", "-"],
    capture_output=True,
    text=True,
).stderr
found = json.loads(first[first.rindex("{") : first.rindex("}") + 1])
second = (
    target[0]
    + f":measured_I={found['input_i']}:measured_TP={found['input_tp']}:measured_LRA={found['input_lra']}"
    + f":measured_thresh={found['input_thresh']}:offset={found['target_offset']}:linear=true"
)
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(raw), "-af", second, "-ar", str(RATE), "-c:a", "pcm_s16le", str(out)], check=True)
raw.unlink()


final, _ = sf.read(out, dtype="float64")
print("before:", f"{found['input_i']} LUFS, true peak {found['input_tp']} dBTP, range {found['input_lra']} LU")
print("wrote", out, f"{len(final) / RATE:.2f} s", "peak", f"{db(np.abs(final).max()):.1f} dBFS", "rms", f"{db(np.sqrt((final**2).mean())):.1f} dBFS")
