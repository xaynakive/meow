# luvr home

**A cozy 3D pixel smart house, ruled by a hamster.**
IoT semester project (Computer Vision and Deep Learning parts planned) · first piece of luvr.io

You play as Pearl, a pearl-white voxel hamster, in a pastel block world: a blossom garden by the sea, a pond with a wooden bridge, hills all around, and a pink-roofed cottage with a living room and a bedroom. You walk it like any normal 3D game. The house is a working smart home: the lamps, fairy lights, heater, AC and food feeder switch from inside the game or from Pearl's laptop, which runs **luvr OS**. Every switch goes over MQTT to an ESP32 in Wokwi, which lights real LEDs, turns a servo feeder and sends its DHT22 reading back.

## Run it

No build step. Serve the `home/` folder with any static server, or use GitHub Pages:

```
cd home && python3 -m http.server 8000   # then open http://localhost:8000
```

Opening `index.html` straight from disk won't work, because browsers block ES modules on `file://`.

## Controls

| | Laptop | Phone |
|---|---|---|
| walk | WASD / arrows | left thumb (joystick appears where you touch) |
| look | mouse (click to capture), or drag | swipe on the right side |
| run / hop | Shift / Space | run toggle / hop button |
| use things | E | use button |
| camera | V toggles first/third person, scroll zooms | 👁 button |
| luvr OS | the laptop or phone in the bedroom, or Tab anywhere | 📱 button |
| pause / close OS | Esc | ❚❚ button |

Things to use: the floor lamp, bedside lamp, fairy lights, heater, AC, thermostat, food bowl, boombox, laptop, phone, bed (nap to the next time of day), hamster wheel, bookshelf, sofa, tea, wall clock, wardrobe, mailbox, sign and pond bench.

Pearl reacts to the house: a ❄️ bubble when it's cold, 💧 when it's hot, zzz in the dark at night, 🍪 when she's hungry, ♥ after food.

## luvr OS

- PurrSona's drifting mint wash with two blurred blobs, plus 8 themes (PurrSona, lavender, rose, blush, pearl, sky, sage, night).
- macOS-shaped rounded glass windows, Windows 98 behaviour: beveled _ □ × buttons, a coloured title bar on the active window only, beveled checkboxes, radios, sliders and tabs, a start menu with the vertical "luvrOS" band.
- macOS dock with hover magnify and open-app dots.
- Widgets: clock + calendar, house cam (a real render of the 3D house), inside temperature, quick controls, outside weather, Pearl's mood and fullness, now playing, sticky note.
- Apps: Home, House cam, Themes (and your own profile picture, GIFs included, kept in your browser only), MQTT log, ESP32 (Wokwi files with Copy buttons), About.
- On a phone (or from Pearl's phone in the game) the same OS lays out as a phone screen.

## How the smart home works

- The room drifts toward the outside temperature (spring 19°, summer 35°, autumn 13°, winter 3°, a little cooler at night).
- **Heat** runs until the room reaches the target, **cool** mirrors it, and **auto** picks one with a 0.5° dead-band so the relays don't flicker. The rule is `decide()` in `js/state.js` and `decideClimate()` in `esp32/sketch.ino`.
- When the ESP32 is online, the house uses its DHT22 reading and relay states (this can be switched off in the Home app).
- **MQTT** via broker.hivemq.com: the browser connects over `wss://broker.hivemq.com:8884/mqtt`, the ESP32 over TCP 1883.
  - Commands: `luvr/xayna7i/cmd/<lamp|fairy|mode|target|season|feed>`
  - State: `luvr/xayna7i/state/<device>`, plus `state/temp` and `state/humidity` every 5 s and `state/online` (last will).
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
  css/os.css        luvr OS
  js/main.js        boot, loop, glue
  js/world.js       terrain, sea, pond, cottage, trees
  js/vox.js         blocks, mesher, small-voxel models
  js/textures.js    pixel texture atlas, water, particles
  js/models.js      furniture and props
  js/pearl.js       Pearl
  js/house.js       placement, device visuals, interactions
  js/player.js      input, physics, camera
  js/sky.js         sky, light, clouds, weather
  js/state.js       smart-home state, climate rule, mood
  js/link.js        MQTT + demo mode
  js/os.js          luvr OS
  js/audio.js       synthesized sound
  esp32/            Wokwi sketch, diagram, libraries
```

## Next

- Camera app for the CV course: pet detection with COCO-SSD, then "which pet" by comparing image features.
- Ocean, a voice assistant with a wake word, and the meow translator for the DL course; a "hungry" meow sends `cmd/feed`.
- Host at home.luvr.io, more rooms (kitchen, garden shed), day/night ambient sounds.
