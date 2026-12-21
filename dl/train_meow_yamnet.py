"""Meow translator v2: transfer learning from YAMNet.

v1 (train_meow.py) trained a small CNN from scratch on 440 meows. With so little
data it barely beats always guessing "alone" on cats it has never heard.

v2 reuses YAMNet, a MobileNet-style CNN that Google trained on AudioSet
(2 million YouTube clips, 521 sound classes, including "Meow" and "Purr").
Like VGG16 for images, its inner layers already know what sounds look like.
We keep YAMNet frozen, turn each meow into a 1024-number embedding per
0.48 s frame, pool them (mean + max), and train a small dense network on top.

Two evaluations, both honest about what they measure:
  * new cats   - GroupKFold by cat: test cats are never heard in training
  * known cats - StratifiedKFold: the home device has heard this cat before
                 (that is how Meow Home would really be used with Pearl)

Run:  python3 dl/train_meow_yamnet.py
Outputs go to dl/out/.
"""

import glob
import json
import os
import random
import sys

import librosa
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import soundfile as sf
import tensorflow as tf
from sklearn.metrics import classification_report, confusion_matrix
from sklearn.model_selection import GroupKFold, StratifiedKFold
from sklearn.utils.class_weight import compute_class_weight

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "yamnet"))
import params as yamnet_params  # noqa: E402
import yamnet as yamnet_model   # noqa: E402

DATA = os.path.join(HERE, "..", "data", "raw", "meows", "dataset")
OUT = os.path.join(HERE, "out")
os.makedirs(OUT, exist_ok=True)
SEED = 42
random.seed(SEED); np.random.seed(SEED); tf.random.set_seed(SEED)
CLASSES = ["brushing", "hungry", "alone"]
CODE = {"B": 0, "F": 1, "I": 2}

# ---------- 1. YAMNet embeddings ----------
p = yamnet_params.Params()
yam = yamnet_model.yamnet_frames_model(p)
yam.load_weights(os.path.join(HERE, "yamnet", "yamnet.h5"))
yam_classes = yamnet_model.class_names(os.path.join(HERE, "yamnet", "yamnet_class_map.csv"))

files = sorted(glob.glob(os.path.join(DATA, "*.wav")))
feats, yam_top = [], []
for f in files:
    y, sr = sf.read(f, dtype="float32")
    y, _ = librosa.effects.trim(y, top_db=30)
    y = librosa.resample(y, orig_sr=sr, target_sr=16000)
    if len(y) < 16000:                      # YAMNet needs about a second of audio
        y = np.pad(y, (0, 16000 - len(y)))
    scores, emb, _ = yam(y)
    emb = emb.numpy()
    feats.append(np.concatenate([emb.mean(0), emb.max(0)]))
    yam_top.append(yam_classes[int(scores.numpy().mean(0).argmax())])
X = np.stack(feats).astype("float32")
y = np.array([CODE[os.path.basename(f)[0]] for f in files])
groups = np.array([os.path.basename(f).split("_")[1] for f in files])
meow_like = float(np.mean([t in ("Meow", "Cat", "Purr", "Caterwaul", "Domestic animals, pets", "Animal") for t in yam_top]))
print(f"{len(X)} clips -> {X.shape[1]} features. YAMNet's own top label is cat-related for {meow_like:.0%} of clips")


# ---------- 2. classifier head ----------
def build():
    m = tf.keras.Sequential([
        tf.keras.Input((X.shape[1],)),
        tf.keras.layers.Normalization(),
        tf.keras.layers.Dropout(0.3),
        tf.keras.layers.Dense(128, activation="relu"),
        tf.keras.layers.Dropout(0.5),
        tf.keras.layers.Dense(len(CLASSES), activation="softmax"),
    ], name="meow_translator_v2")
    m.compile(optimizer=tf.keras.optimizers.Adam(1e-3), loss="sparse_categorical_crossentropy", metrics=["accuracy"])
    return m


def run(splitter, name, **kw):
    accs, yt, yp = [], [], []
    for tr, te in splitter.split(X, y, **kw):
        tf.keras.backend.clear_session()
        m = build()
        m.layers[0].adapt(X[tr])
        cw = dict(enumerate(compute_class_weight("balanced", classes=np.arange(3), y=y[tr])))
        m.fit(X[tr], y[tr], epochs=80, batch_size=16, class_weight=cw, verbose=0)
        pr = m.predict(X[te], verbose=0).argmax(1)
        accs.append(float((pr == y[te]).mean())); yt += list(y[te]); yp += list(pr)
    yt, yp = np.array(yt), np.array(yp)
    rep = classification_report(yt, yp, target_names=CLASSES, digits=3, output_dict=True)
    print(f"\n[{name}] accuracy {np.mean(accs):.3f} ± {np.std(accs):.3f}  macro-F1 {rep['macro avg']['f1-score']:.3f}")
    print(classification_report(yt, yp, target_names=CLASSES, digits=3))
    return {"fold_accuracy": accs, "mean_accuracy": float(np.mean(accs)), "std_accuracy": float(np.std(accs)),
            "macro_f1": rep["macro avg"]["f1-score"], "report": rep, "confusion_matrix": confusion_matrix(yt, yp).tolist()}


new_cats = run(GroupKFold(n_splits=5), "new cats", groups=groups)
known_cats = run(StratifiedKFold(n_splits=5, shuffle=True, random_state=SEED), "known cats")

# ---------- 3. figure ----------
fig, axes = plt.subplots(1, 2, figsize=(9, 4))
for a, (title, res) in zip(axes, (("new cats (never heard)", new_cats), ("known cats", known_cats))):
    cm = np.array(res["confusion_matrix"])
    a.imshow(cm, cmap="Purples")
    for i in range(3):
        for j in range(3):
            a.text(j, i, cm[i, j], ha="center", va="center", color="white" if cm[i, j] > cm.max() / 2 else "black")
    a.set_xticks(range(3), CLASSES); a.set_yticks(range(3), CLASSES)
    a.set_xlabel("predicted"); a.set_ylabel("true")
    a.set_title(f"{title}\naccuracy {res['mean_accuracy']:.1%}")
fig.suptitle("Meow translator v2 (YAMNet transfer learning)")
fig.tight_layout(); fig.savefig(os.path.join(OUT, "confusion_matrix_yamnet.png"), dpi=160); plt.close(fig)

# ---------- 4. final model on everything, for the demo ----------
tf.keras.backend.clear_session()
final = build()
final.layers[0].adapt(X)
final.fit(X, y, epochs=80, batch_size=16,
          class_weight=dict(enumerate(compute_class_weight("balanced", classes=np.arange(3), y=y))), verbose=0)
final.save(os.path.join(OUT, "meow_translator_v2_head.keras"))

json.dump({"clips": len(X), "features": int(X.shape[1]), "yamnet_cat_related_top_label": meow_like,
           "majority_baseline": float(np.bincount(y).max() / len(y)),
           "new_cats": new_cats, "known_cats": known_cats, "head_params": int(final.count_params())},
          open(os.path.join(OUT, "results_yamnet.json"), "w"), indent=2)
print("saved to", OUT)
