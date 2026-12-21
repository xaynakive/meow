# Pearl's senses

The eyes and ears of meow home. In the full house they live in Ocean OS's **Senses** tab; this folder also works as a standalone page.

- **Cat flap (eyes):** pick a visitor photo or upload your own. The smart cat flap model (MobileNetV2, exported to ONNX) decides on your device whether it's Pearl, and only opens the flap for her.
- **Meows (ears):** tap a meow to hear it. Ocean guesses whether the cat is hungry, alone or being brushed, and says what she'd do about it.

## Run it

```
cd lake/senses && python3 -m http.server 8000   # then open http://localhost:8000
```

## Inside

- `model/smart_cat_flap.onnx.json`: the trained model, stored as base64 inside JSON so any static host serves it
- `ort/`: onnxruntime-web 1.20.1 (WebAssembly)
- `photos/`, `meows/`: sample visitor photos and meows from the two datasets
- Training code: [`../cv`](../cv) and [`../dl`](../dl)

## Credits

- Photos: Oxford-IIIT Pet dataset (Parkhi et al., 2012), CC BY-SA 4.0
- Meows: CatMeows dataset (Ludovico et al., 2021), Zenodo, DOI 10.5281/zenodo.4008297
- Font: Allo, SIL Open Font License
