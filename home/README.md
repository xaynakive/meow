# meow home

**A cozy pixel smart home in Switzerland, ruled by a cat.**
IoT semester project (Computer Vision and Deep Learning parts planned) · lives at meow.luvr.io

You're Pearl, a chibi hamster developer living in a little loft by a Swiss lake with her white cat Mochi. Walk the flower garden, step inside, and the roof lifts off like a dollhouse: an open kitchen, exposed brick, a sofa under tall windows looking at the Alps, and a studio with a coding desk. The apartment is a working smart home. Lamps, fairy lights, heater, AC and the cat feeder switch from the room itself, from the Apple-Home-style wall tablet, from **meow OS** on the laptop, or by asking **Ocean**, the voice assistant. Every switch goes over MQTT to an ESP32 in Wokwi.

## Run it

No build step. Serve the `home/` folder with any static server, or use GitHub Pages:

```
cd home && python3 -m http.server 8000   # then open http://localhost:8000
```

Opening `index.html` straight from disk won't work, because browsers block ES modules on `file://`.

## Controls

Made for people who don't play games:
- **Walk:** drag the circle (mouse or finger), or tap/click where you want to go. Arrow keys / WASD also work.
- **Use:** tap the thing (Pearl walks over and uses it), or the big ✋ button that appears when she's next to something.
- **meow OS:** the laptop, the phone on the bed, or 📱. Esc closes it.
- **⚙** settings: sound, pixel look on/off, "hey Ocean".

The camera follows on its own. Indoors, the roof and front wall hide so you can see the rooms.

Things to use: lamps (floor, desk, bedside), fairy lights, heater, AC, wall tablet, cat feeder, record player, laptop, monitor, phone, bed (nap to the next time of day), fridge, stove, sink, café table, sofa, bookshelf, clock, wardrobe, cat tree, mailbox, sign, pond bench, and Mochi herself (pet her).

Mochi wanders between the sofa, her tower, the radiator, the rug, the kitchen and her bed, naps at night, follows Pearl around, and sits at her bowl meowing when she's hungry.

## meow OS

- PurrSona's drifting wash; 8 themes taken from ShimmerOS. Each theme switches its own **profile picture, polaroid photos, decor stickers and vinyl app icons** (images in `assets/themes/`). Your own profile picture (GIFs too) can override the theme's, and stays in your browser.
- macOS-shaped glass windows, Windows 98 behaviour, start menu with the vertical band, magnifying dock.
- Widgets: clock + calendar, house cam (a real render of the apartment), inside temperature, quick controls, weather, Pearl + Mochi's fullness, now playing, sticky note, polaroid stack.
- Apps: **Home** (Apple Home tiles + detailed controls), **Ocean**, House cam, Themes, MQTT log, ESP32, About.

## Ocean

Type to her, tap 🎙, or turn on "always listen for *hey Ocean*" (Chrome, Edge or Safari). She understands lights, fairy lights, warmer/cooler, "set it to 23", auto, feeding the cat, seasons, time of day, music, the temperature, and opening apps, and she answers out loud.

The rules live in `js/ocean.js` (`ruleBrain`). To plug in a trained model later:

```js
meow.ocean.setBrain(async (text, { state }) => ({
  reply: 'okay!',
  actions: [{ device: 'lamp', value: true }],   // lamp, fairy, mode, target, season, feed, time, radio, open
}));
```

## How the smart home works

- The room drifts toward the outside temperature (spring 19°, summer 35°, autumn 13°, winter 3°, a little cooler at night).
- **Heat** runs until the room reaches the target, **cool** mirrors it, and **auto** picks one with a 0.5° dead-band so the relays don't flicker. The rule is `decide()` in `js/state.js` and `decideClimate()` in `esp32/sketch.ino`.
- When the ESP32 is online, the house uses its DHT22 reading and relay states (this can be switched off in the Home app).
- **MQTT** via broker.hivemq.com: the browser connects over `wss://broker.hivemq.com:8884/mqtt`, the ESP32 over TCP 1883.
  - Commands: `meow/xayna7i/cmd/<lamp|fairy|mode|target|season|feed>`
  - State: `meow/xayna7i/state/<device>`, plus `state/temp` and `state/humidity` every 5 s and `state/online` (last will).
- **Demo mode:** if the broker can't be reached, everything still works and the MQTT log says what the ESP32 would have done.

| Part | Pin | Job |
|---|---|---|
| Yellow LED | GPIO 25 | lamp |
| Pink LED | GPIO 26 | fairy lights |
| Red LED | GPIO 27 | heater relay |
| Blue LED | GPIO 14 | AC relay |
| Servo | GPIO 13 | food feeder |
| DHT22 | GPIO 15 | room temperature and humidity |

**Wokwi:** new ESP32 project → paste `esp32/sketch.ino`, `esp32/diagram.json`, `esp32/libraries.txt` → ▶. Toggle the lamp in the game and the yellow LED lights; drag the DHT22 temperature and the house reacts.

## Tech

- three.js r160, vendored in `vendor/` so it loads without a CDN.
- One voxel grid (72×30×76) meshed into chunks with Minecraft-style ambient occlusion, 16-px procedural pixel textures redrawn per season, and alpha-cut leaves and flowers.
- Furniture and Pearl are built from 1/16-block voxels to match the texture pixels.
- Physics: AABB collision against the grid and furniture boxes, gravity, hop, smooth auto step-up onto one-block ledges, and a third-person camera that stops at walls.
- Sky dome shader, four time-of-day presets that blend, blocky drifting clouds, stars, and falling petals, sparkles, leaves or snow.
- All sound is synthesized with Web Audio, including the radio's music-box tunes.
- mqtt.js 5 in the browser; PubSubClient, DHTesp and ESP32Servo on the board.

```
home/
  index.html        page shell + HUD
  css/game.css      title, HUD, touch controls
  css/os.css        meow OS
  js/main.js        boot, loop, glue
  js/world.js       terrain, sea, pond, cottage, trees
  js/vox.js         blocks, mesher, small-voxel models
  js/textures.js    pixel texture atlas, water, particles
  js/models.js      furniture and props
  js/pearl.js       Pearl
  js/cat.js         Mochi: model + behaviour (rename her in CAT_NAME)
  js/apartment.js   kitchen, coding setup, wall tablet, neon, cat furniture
  js/scenery.js     the lake and the Alps
  js/ocean.js       voice assistant
  js/house.js       placement, device visuals, interactions
  js/player.js      input, physics, camera
  js/sky.js         sky, light, clouds, weather
  js/state.js       smart-home state, climate rule, mood
  js/link.js        MQTT + demo mode
  js/os.js          meow OS
  js/audio.js       synthesized sound
  esp32/            Wokwi sketch, diagram, libraries
```

## Next

- Camera app for the CV course: pet detection with COCO-SSD, then "which pet" by comparing image features.
- Ocean, a voice assistant with a wake word, and the meow translator for the DL course; a "hungry" meow sends `cmd/feed`.
- Host at meow.luvr.io, more rooms (kitchen, garden shed), day/night ambient sounds.
