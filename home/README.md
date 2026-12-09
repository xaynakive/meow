# meow home

**A cozy 3D pixel smart home on a cliff above a Swiss lake, ruled by a cat.**
IoT semester project (Computer Vision and Deep Learning parts planned) · will live at meow.luvr.io

You're Pearl, a little pixel hamster who lives in a half-timbered chalet with her white cat Mochi. Walk the meadow, watch the sun set into the lake, and step inside: the roof and front wall fade away like a dollhouse. The chalet is a working smart home. The lamps, fairy lights, heater, AC and cat feeder switch from the room itself, from the Apple-Home-style wall tablet, from **meow OS** on the laptop, or by asking **Ocean**, the voice assistant. Every switch goes over MQTT to an ESP32 in Wokwi, which lights real LEDs, turns a servo feeder and sends its DHT22 temperature back.

## Run it

No build step. Serve the `home/` folder with any static server:

```
cd home && python3 -m http.server 8000   # open http://localhost:8000
```

Opening `index.html` straight from disk won't work (browsers block ES modules on `file://`). On GitHub Pages it's at `xaynakive.github.io/meow/home/`.

## Controls (made for people who don't play games)

- **Walk:** drag the circle (mouse or finger), tap where you want to go, or use WASD / arrow keys.
- **Use:** tap a thing and Pearl walks over and uses it, or press the cream **use** button that appears next to something ("turn the lights on", "feed Mochi", "open meow OS"). E or Space also work.
- **Go to:** the pill buttons jump straight to the Garden, Living room, Studio or Sunset cliff (handy for a quick class demo).
- **meow OS:** the laptop on the desk, the phone on the bed, or the laptop button top-right. Esc closes it.
- **Settings** (gear button): sound, pixel look on/off, "hey Ocean".

The camera follows on its own from a 3/4 diorama angle, and pulls back further on phones in portrait.

## The look

Real 3D scenes rendered at about 300 px tall and scaled up with nearest-neighbour pixels, with flat toon shading (a 4-step ramp), lilac/indigo shadows and amber light. The sky is one shader: a gradient, long streaky clouds lit from the sun's side, the sun disc, and a crescent moon with twinkling stars at night. The lake reaches the horizon in every direction, with a glittering sun (or moon) path. Snowy Alps fade into the haze. A soft vignette and film grain sit on top.

- **Time of day** (`state.time`): golden hour, morning, day and night blend over 2 seconds. At night the chalet's windows glow warm, the lantern lights up and fireflies come out.
- **Seasons** (`state.season`): spring has pink blossom trees, hot-pink flowers and falling petals; summer has yellow flowers and fireflies at dusk; autumn has golden grass, orange trees and falling leaves; winter has snow on the meadow and roof, and falling snow.
- **Pearl** is an original pixel-art hamster (pearl-white, apricot patch, pink ears, rosy cheeks, lilac scarf, frangipani), drawn in code in `js/sprites.js`. She's a camera-facing billboard with a soft shadow; she flips to face where she walks, bobs, blinks, and is tinted by the time of day.
- **Mochi** is a small white pixel cat with a lilac outline and pink cheeks. She wanders the house, follows Pearl, naps at night, begs at her bowl when `state.hunger < 25`, and shows a heart when petted. Rename her with `CAT_NAME` in `js/cat.js`.

## How the smart home works (unchanged)

- `js/state.js` holds the shared state. The room drifts toward the outside temperature (spring 19°, summer 35°, autumn 13°, winter 3°). **Heat** runs below the target, **cool** above it, and **auto** picks one with a 0.5° dead-band so the relays don't flicker (`decide()`, mirrored by `decideClimate()` in `esp32/sketch.ino`).
- Every device goes through `command(device, value)` in `js/link.js`, from the room, meow OS or Ocean.
- **MQTT** via broker.hivemq.com: the browser uses `wss://broker.hivemq.com:8884/mqtt`, the ESP32 uses TCP 1883.
  - Commands: `meow/xayna7i/cmd/<lamp|fairy|mode|target|season|feed>`
  - State: `meow/xayna7i/state/<device>`, plus `state/temp` and `state/humidity` every 5 s and `state/online` (last will).
- When the ESP32 is online the house follows its DHT22 reading and relay states.
- **Demo mode:** if the broker can't be reached, everything still works and the MQTT log in meow OS says what the ESP32 would have done.

| Part | Pin | Job |
|---|---|---|
| Yellow LED | GPIO 25 | lamp |
| Pink LED | GPIO 26 | fairy lights |
| Red LED | GPIO 27 | heater relay |
| Blue LED | GPIO 14 | AC relay |
| Servo | GPIO 13 | cat feeder |
| DHT22 | GPIO 15 | room temperature and humidity |

**Wokwi:** new ESP32 project → paste `esp32/sketch.ino`, `esp32/diagram.json`, `esp32/libraries.txt` → ▶.

## meow OS and Ocean

Unchanged from before: glass windows with Windows 98 behaviour, dock, widgets, ShimmerOS themes with their photos and vinyl icons, and the Home, Ocean, House cam, Themes, MQTT log, ESP32 and About apps. Ocean understands lights, warmer/cooler, "set it to 23", feeding the cat, seasons, time of day and music; plug in a trained model later with `meow.ocean.setBrain(async (text, { state }) => ({ reply, actions }))`.

## Files

```
home/
  index.html        page shell, HUD, title, settings
  css/game.css      HUD (dark glass, Instrument Serif / Geist / Geist Mono), vignette, grain
  css/os.css        meow OS
  js/main.js        boot, render loop, HUD, quick travel, glue
  js/world.js       island shape, rooms, collision, quick-travel places
  js/terrain.js     cliffs, meadow, flowers, grass, trees, lake shader, Alps, sailboat, seasons
  js/chalet.js      the chalet, dollhouse cutaway, window glow, lantern, smoke
  js/sky.js         sky shader, lights, fog, time-of-day blends, petals/leaves/snow, fireflies
  js/sprites.js     Pearl and Mochi pixel sprite sheets (drawn in code)
  js/pearl.js       Pearl billboard
  js/cat.js         Mochi behaviour
  js/house.js       furniture, device visuals, interactions
  js/player.js      joystick / tap-to-walk / keys, physics, camera
  js/look.js        toon materials and helpers
  js/icons.js       line SVG icons for the HUD
  js/models.js, js/apartment.js, js/vox.js, js/textures.js   furniture models and particle sprites
  js/state.js, js/link.js, js/os.js, js/ocean.js, js/audio.js  smart home, MQTT, OS, voice, sound
  esp32/            Wokwi sketch, diagram, libraries
```

## Next

Camera app for the CV course (pet detection with COCO-SSD), Ocean trained on a real voice and the meow translator for the DL course, hosting at meow.luvr.io, more rooms.
