# The launch film

`demo/launch/urban-virtue-launch.mp4` (1920 x 1080, 60 frames a second, with sound, under a minute) announces the custom blend studio and the new store. It opens on the site's own opening, frame for frame, and grows out of it: a drop of oil falls, and where it lands the next field floods in. `demo/launch/screens/` holds every section of every page of the site at 1920 x 1080.

## Making it again

```bash
pip install numpy scipy soundfile kokoro-onnx
tools/launch/make.sh /tmp/uv-launch demo/opener/opening-desktop.mp4
```

That one command makes everything. The work folder keeps the slow steps (the studio footage, the flacon, the voice), so a second run only remakes the sound and draws the film, about ten minutes. **After the opening is filmed again, run it again**: the opening's length is read from its file, and the voice, the music and every scene after it move to suit. It must be 1920 x 1080 at 60 frames a second. The film may not run past 60 seconds (the agreement's limit): both the sound and the render stop with a message if a longer opening would take it over.

## Photographing the site again

```bash
node tools/launch/capture.mjs                                  # the live site, every page
node tools/launch/capture.mjs --base http://localhost:3100     # another copy of the site
node tools/launch/capture.mjs --only home,drops                # those pages again
node tools/launch/capture.mjs --only home/letters,home/drops   # only the home page's sections with those words in their names
```

A section keeps the number it has in the whole page's order. If sections were added to or taken from a page, photograph the whole page (`--only page`). The bag is photographed with the blend the studio's pictures put in it, so take `custom-studio` with it.

## The parts

- `capture.mjs`: the pictures of the site, each page also whole (`00-full-page.jpg`) with a note of where an email form stands (`00-full-page.json`). The film leaves those stretches out, and shows no email form anywhere.
- `film-studio.mjs`, `film-flacon.mjs`: the studio being used with real presses, and its flacon turning by itself, both filmed frame by frame on `clock.mjs` (nothing is recorded from a screen, so nothing can drop a frame). Putting the blend in the bag sets a cookie and nothing else.
- `script.json`: the voice's lines and every moment the film and the sound keep to, written for a four-second opening.
- `voice.py`: the voice, from Kokoro (`af_heart`), a speech model that runs on the machine. `audio.py`: the music and sounds, synthesised from nothing, mixed under the voice at -14 LUFS.
- `film/`: the film's page (`index.html` the layout, `film.js` the timeline). `render.mjs` draws it; `--stills 5.4,12.5` writes those moments as pictures.

## To know

- The end card gives the address as `urbanvirtue.co`; change it in `film/index.html` if the site launches elsewhere. "47 fragrances" is the live site's count on the day; it is in `film/film.js`.
- The typefaces come from Google Fonts at render time.
- The voice and music were checked by measurement (length, level, silence, spectrum), not by ear.
