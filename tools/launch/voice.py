# Urban Virtue: records the launch film's voice, one file for each line, with Kokoro (a speech
# model that runs on this machine: nothing is sent anywhere and nothing is paid for).
#
#   pip install kokoro-onnx soundfile
#   python3 tools/launch/voice.py <models folder> <out folder>
#
# The models folder holds kokoro-v1.0.onnx and voices-v1.0.bin, from the kokoro-onnx project's
# releases on GitHub (model-files-v1.0). The lines are in script.json beside this file, with the
# moment each is spoken; this writes line-1.wav ... and voice.json, which says how long each
# came out. A line is never stretched to fit: the film is cut to the voice.

import json
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

HERE = Path(__file__).resolve().parent
models = Path(sys.argv[1])
out = Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)

script = json.loads((HERE / "script.json").read_text())
kokoro = Kokoro(str(models / "kokoro-v1.0.onnx"), str(models / "voices-v1.0.bin"))

report = []
for i, line in enumerate(script["lines"], 1):
    samples, rate = kokoro.create(line["say"], voice=script["voice"], speed=script["speed"], lang=script["lang"])
    samples = np.asarray(samples, dtype=np.float32)
    # Trim the silence the model leaves at either end, keeping a breath of it
    loud = np.flatnonzero(np.abs(samples) > 0.004)
    lead = int(rate * 0.03)
    samples = samples[max(0, loud[0] - lead) : min(len(samples), loud[-1] + lead * 4)]
    sf.write(out / f"line-{i}.wav", samples, rate)
    # The longest stretch of near silence inside the line: a long one means a word was dropped
    quiet = np.abs(samples) < 0.004
    longest = run = 0
    for q in quiet:
        run = run + 1 if q else 0
        longest = max(longest, run)
    report.append(
        {
            "line": i,
            "say": line["say"],
            "seconds": round(len(samples) / rate, 3),
            "peak": round(float(np.abs(samples).max()), 3),
            "rms": round(float(np.sqrt((samples**2).mean())), 4),
            "longest_silence": round(longest / rate, 3),
        }
    )
    print(report[-1])

(out / "voice.json").write_text(json.dumps({"voice": script["voice"], "rate": rate, "lines": report}, indent=2) + "\n")
