# Meow Translator (Deep Learning project)


A CNN that listens to a cat's meow and guesses the situation: brushing, hungry (waiting for food)
or alone (isolated somewhere unfamiliar). Built as Ocean's "ears" in Meow Home.

## Results (5-fold cross-validation)
| Model | New cats (GroupKFold by cat) | Known cats (stratified) |
|---|---|---|
| CNN from scratch (`train_meow.py`) | 55.4% ± 10.2% (macro F1 0.536) | 58.0% ± 7.7% |
| YAMNet transfer learning (`train_meow_yamnet.py`) | 41.6% ± 2.7% | 63.4% ± 4.3% |
| Always guessing "alone" | 50.2% | 50.2% |

## Run
1. `pip install -r requirements.txt`
2. Download CatMeows to `data/raw/meows/dataset/` (one folder above this one):
   https://zenodo.org/records/4008297 (or https://huggingface.co/datasets/zeddez/CatMeows, `dataset.zip`)
3. `python3 train_meow.py` (about 20 minutes on a laptop CPU). Outputs go to `out/`.
4. For the YAMNet experiment, also download the weights to `yamnet/yamnet.h5`:
   https://storage.googleapis.com/audioset/yamnet.h5 , then `python3 train_meow_yamnet.py`.

## Files
- `train_meow.py`: mel spectrograms, CNN, SpecAugment, GroupKFold evaluation, plots, final model
- `train_meow_yamnet.py`: YAMNet embeddings + dense classifier experiment
- `yamnet/`: YAMNet model code from github.com/tensorflow/models (Apache 2.0)
- `outputs/`: plots, `results.json`, held-out predictions per clip, trained model `meow_translator.keras`

Data: CatMeows (Ludovico et al., 2021), Zenodo, DOI 10.5281/zenodo.4008297.
