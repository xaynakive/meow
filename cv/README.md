# Smart Cat Flap (Computer Vision project)


A door camera for Meow Home that lets in only Pearl, the resident Ragdoll cat.
Pipeline: resize + CLAHE → Haar cascade cat-face detection → MobileNetV2 transfer learning
(13 classes: 12 cat breeds + dog) → door decision (Pearl ≥ 0.60) → Grad-CAM.

## Results (test set, 420 unseen photos)
- Accuracy 86.0%, top-3 98.3%, macro F1 0.855
- Pearl let in 22 of 30 (73.3%); other cats and dogs kept out 385 of 390 (98.7%)
- Haar cascade found a face in 93 of 360 test cat photos (25.8%)

## Run
1. `pip install -r requirements.txt`
2. Download the Oxford-IIIT Pet images (parquet) to `data/raw/pets/pets.parquet` (one folder above this one):
   https://huggingface.co/datasets/pcuenq/oxford-pets (file `data/train-00000-of-00001-ecc2afb43dedd5e0.parquet`)
3. `python3 smart_cat_flap.py` (about 5 minutes on a laptop CPU). Figures and `results.json` go to `out/`.
4. `python3 make_gradcam_figure.py` redraws the Grad-CAM figure from the saved model.

## Files
- `smart_cat_flap.py`: data loading, preprocessing, Haar detection, training, evaluation, figures
- `make_gradcam_figure.py`: Grad-CAM figure
- `models/haarcascade_frontalcatface_extended.xml`: OpenCV cat face detector (by Joseph Howse)
- `outputs/`: the figures and numbers used in the report (screenshots of the outputs)
- The live demo that runs the exported ONNX model in the browser lives in the smart home: [`../lake`](../lake) (Ocean OS → Senses)

Data: Oxford-IIIT Pet (Parkhi et al., 2012), CC BY-SA 4.0.
