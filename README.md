<div align="center">

# meow home

### a cozy 3D smart home on a Swiss lake, ruled by a cat, with eyes and ears.

**IoT · computer vision · deep learning · lives at meow.luvr.io**

</div>

---

You live in a little cottage on a lake at sunset with **Ocean**, your smart robot hamster, and **Pearl**, a fluffy white cat. The cottage is a real smart home: every lamp, heater and the cat feeder talk to an ESP32 over MQTT, Ocean runs the house through **Ocean OS**, and now the house can see Pearl at the door and understand her meows.

## What's inside

| Folder | What it is | Course |
|---|---|---|
| [`lake/`](lake) | **The whole thing, one link:** the 3D smart home with Ocean OS, the voice assistant, automations, house cams and ESP32 over MQTT (Wokwi). Its **Senses** tab holds the cat flap camera and the meow translator | IoT + CV + DL |
| [`cv/`](cv) | **Smart cat flap:** a door camera that recognises Pearl and only lets her in | Computer Vision |
| [`dl/`](dl) | **Meow translator:** a CNN that listens to a meow and guesses if the cat is hungry, alone or being brushed | Deep Learning |
| [`lake/senses/`](lake/senses) | The models' files (ONNX cat flap, meows, photos), plus a standalone page for both | CV + DL demo |

## Try it

No build step for the web parts. Serve a folder with any static server:

```
cd lake && python3 -m http.server 8000   # then open http://localhost:8000
```

Tap **Ocean OS**, then the **Senses** tab (or ask Ocean to "check the cat flap"). Pick a visitor or snap a photo of any cat and the flap decides on your device. Play a meow and Ocean acts on it for real: a hungry meow runs the ESP32 feeder over MQTT, a lonely one turns on the lamp and music.

On GitHub Pages it lives at `xaynakive.github.io/meow/lake/`.

## How it fits together

```
cat flap camera ─► MobileNetV2 CNN ─► "is it Pearl?" ─► cat flap opens
                                                       │
mic ─────────────► mel spectrogram ─► CNN ─► hungry / alone / brushing
                                                       │
                                                       ▼
                         Ocean ─► MQTT ─► ESP32 (lights, heater, AC, feeder)
```

## Results

**Smart cat flap** (420 test photos it never saw)

- 86.0% accuracy across 13 classes (12 cat breeds + dogs), top-3 98.3%
- Lets Pearl in 73.3% of the time, keeps other animals out 98.7% of the time
- Pipeline: CLAHE preprocessing → Haar cascade cat-face detection → MobileNetV2 transfer learning → decision threshold 0.6 → Grad-CAM to show what it looked at

**Meow translator** (5-fold cross-validation on 440 meows from 21 cats)

| Model | Cats it never heard | Cats it already knew |
|---|---|---|
| CNN from scratch | 55.4% ± 10.2% | 58.0% ± 7.7% |
| YAMNet transfer learning | 41.6% ± 2.7% | 63.4% ± 4.3% |
| Always guessing "alone" | 50.2% | 50.2% |

Testing on cats the model has never heard is much harder than on familiar voices, so both are reported.

## Tech

three.js · mqtt.js · ESP32 (Wokwi) · TensorFlow / Keras · OpenCV · librosa · ONNX + onnxruntime-web

## Data

- Oxford-IIIT Pet (Parkhi et al., 2012), CC BY-SA 4.0
- CatMeows (Ludovico et al., 2021), Zenodo, DOI 10.5281/zenodo.4008297

Datasets aren't in the repo. See [`cv/README.md`](cv/README.md) and [`dl/README.md`](dl/README.md) for where to download them.

---

<div align="center">made by <a href="https://xayna.dev">xayna</a> ✿</div>
