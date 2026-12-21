"""Meow translator: a CNN that reads a cat's meow and guesses the situation.

Dataset: CatMeows (Ludovico et al., 2021), 440 meows from 21 cats, 8 kHz WAV.
  B = being brushed     -> "brushing"
  F = waiting for food  -> "hungry"
  I = alone somewhere unfamiliar -> "alone"

Pipeline:
  WAV -> trim/pad to 2 s -> log-mel spectrogram (64 x 126) -> small CNN -> 3 classes

Evaluation is done the honest way: cats in the test fold are never seen in
training (GroupKFold by cat id), so the score says how well it works on a
new cat, not on cats it already heard.

Run:  python3 dl/train_meow.py
Outputs go to dl/out/.
"""

import glob
import json
import os
import random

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
DATA = os.path.join(HERE, "..", "data", "raw", "meows", "dataset")
OUT = os.path.join(HERE, "out")
os.makedirs(OUT, exist_ok=True)

SEED = 42
random.seed(SEED); np.random.seed(SEED); tf.random.set_seed(SEED)

SR = 8000
CLIP = 2 * SR              # 2 seconds
N_MELS, N_FFT, HOP = 64, 512, 128
CLASSES = ["brushing", "hungry", "alone"]
CODE = {"B": 0, "F": 1, "I": 2}
EPOCHS, BATCH = 60, 16


# ---------- data ----------
def load_clip(path):
    y, sr = sf.read(path, dtype="float32")
    if y.ndim > 1:
        y = y.mean(axis=1)
    assert sr == SR
    y, _ = librosa.effects.trim(y, top_db=30)
    if len(y) >= CLIP:                      # centre crop
        s = (len(y) - CLIP) // 2
        y = y[s:s + CLIP]
    else:                                   # centre pad
        p = CLIP - len(y)
        y = np.pad(y, (p // 2, p - p // 2))
    return y


def to_mel(y):
    m = librosa.feature.melspectrogram(y=y, sr=SR, n_fft=N_FFT, hop_length=HOP, n_mels=N_MELS)
    m = librosa.power_to_db(m, ref=np.max)
    return ((m + 80.0) / 80.0).astype("float32")   # roughly 0..1


files = sorted(glob.glob(os.path.join(DATA, "*.wav")))
waves = np.stack([load_clip(f) for f in files])
X = np.stack([to_mel(w) for w in waves])[..., None]
y = np.array([CODE[os.path.basename(f)[0]] for f in files])
groups = np.array([os.path.basename(f).split("_")[1] for f in files])   # cat id
print(f"{len(files)} clips, {len(set(groups))} cats, input {X.shape[1:]}, per class {np.bincount(y)}")


# ---------- model ----------
def augment(x):
    """SpecAugment-style: random time shift plus one time mask and one frequency mask."""
    x = tf.roll(x, shift=tf.random.uniform([], -12, 12, dtype=tf.int32), axis=1)
    t0 = tf.random.uniform([], 0, 126 - 16, dtype=tf.int32)
    f0 = tf.random.uniform([], 0, N_MELS - 8, dtype=tf.int32)
    tm = tf.concat([tf.ones([t0]), tf.zeros([16]), tf.ones([126 - t0 - 16])], 0)
    fm = tf.concat([tf.ones([f0]), tf.zeros([8]), tf.ones([N_MELS - f0 - 8])], 0)
    return x * tm[None, :, None] * fm[:, None, None]


def build_model():
    inp = tf.keras.Input(shape=X.shape[1:])
    h = inp
    for f in (16, 32, 64):
        h = tf.keras.layers.Conv2D(f, 3, padding="same", use_bias=False)(h)
        h = tf.keras.layers.BatchNormalization()(h)
        h = tf.keras.layers.ReLU()(h)
        h = tf.keras.layers.MaxPooling2D(2)(h)
        h = tf.keras.layers.Dropout(0.15)(h)
    h = tf.keras.layers.GlobalAveragePooling2D()(h)
    h = tf.keras.layers.Dense(64, activation="relu")(h)
    h = tf.keras.layers.Dropout(0.4)(h)
    out = tf.keras.layers.Dense(len(CLASSES), activation="softmax")(h)
    m = tf.keras.Model(inp, out, name="meow_translator")
    m.compile(optimizer=tf.keras.optimizers.Adam(1e-3),
              loss="sparse_categorical_crossentropy", metrics=["accuracy"])
    return m


def dataset(Xa, ya, train):
    ds = tf.data.Dataset.from_tensor_slices((Xa, ya))
    if train:
        ds = ds.shuffle(len(Xa), seed=SEED).map(lambda a, b: (augment(a), b))
    return ds.batch(BATCH)


def weights(ya):
    w = compute_class_weight("balanced", classes=np.arange(len(CLASSES)), y=ya)
    return dict(enumerate(w))


# ---------- 5-fold cross-validation, unseen cats in every test fold ----------
gkf = GroupKFold(n_splits=5)
fold_acc, all_true, all_pred, histories = [], [], [], []
oof = {}  # held-out prediction for every clip, from the fold where its cat was unseen
for k, (tr, te) in enumerate(gkf.split(X, y, groups)):
    tf.keras.backend.clear_session()
    m = build_model()
    h = m.fit(dataset(X[tr], y[tr], True), validation_data=dataset(X[te], y[te], False),
              epochs=EPOCHS, class_weight=weights(y[tr]), verbose=0)
    pr = m.predict(X[te], verbose=0)
    p = pr.argmax(1)
    for i, probs_i in zip(te, pr):
        oof[os.path.basename(files[i])] = {"true": CLASSES[y[i]], "cat": str(groups[i]),
                                           "probs": [round(float(v), 4) for v in probs_i]}
    acc = float((p == y[te]).mean())
    fold_acc.append(acc); all_true += list(y[te]); all_pred += list(p); histories.append(h.history)
    print(f"fold {k + 1}: test cats {sorted(map(str, set(groups[te])))}  accuracy {acc:.3f}")

all_true, all_pred = np.array(all_true), np.array(all_pred)
majority = float(np.bincount(y).max() / len(y))
print(f"\ncross-validated accuracy {np.mean(fold_acc):.3f} ± {np.std(fold_acc):.3f} "
      f"(always guessing 'alone' would score {majority:.3f})")
report = classification_report(all_true, all_pred, target_names=CLASSES, digits=3, output_dict=True)
print(classification_report(all_true, all_pred, target_names=CLASSES, digits=3))

# ---------- second view: cats the device has already heard ----------
known_acc, kt, kp = [], [], []
for tr, te in StratifiedKFold(n_splits=5, shuffle=True, random_state=SEED).split(X, y):
    tf.keras.backend.clear_session()
    m = build_model()
    m.fit(dataset(X[tr], y[tr], True), epochs=EPOCHS, class_weight=weights(y[tr]), verbose=0)
    p = m.predict(X[te], verbose=0).argmax(1)
    known_acc.append(float((p == y[te]).mean())); kt += list(y[te]); kp += list(p)
known_report = classification_report(kt, kp, target_names=CLASSES, digits=3, output_dict=True)
print(f"known-cat accuracy {np.mean(known_acc):.3f} ± {np.std(known_acc):.3f}")
print(classification_report(kt, kp, target_names=CLASSES, digits=3))

# ---------- plots ----------
cm = confusion_matrix(all_true, all_pred)
fig, ax = plt.subplots(figsize=(4.6, 4))
ax.imshow(cm, cmap="Blues")
for i in range(3):
    for j in range(3):
        ax.text(j, i, cm[i, j], ha="center", va="center", color="white" if cm[i, j] > cm.max() / 2 else "black")
ax.set_xticks(range(3), CLASSES); ax.set_yticks(range(3), CLASSES)
ax.set_xlabel("predicted"); ax.set_ylabel("true")
ax.set_title("Meow translator · unseen cats (5-fold)")
fig.tight_layout(); fig.savefig(os.path.join(OUT, "confusion_matrix.png"), dpi=160); plt.close(fig)

fig, axes = plt.subplots(1, 2, figsize=(9, 3.4))
for h in histories:
    axes[0].plot(h["accuracy"], color="#9db4ff", lw=1); axes[0].plot(h["val_accuracy"], color="#ff8fab", lw=1)
    axes[1].plot(h["loss"], color="#9db4ff", lw=1); axes[1].plot(h["val_loss"], color="#ff8fab", lw=1)
axes[0].set_title("accuracy (blue train, pink unseen cats)"); axes[1].set_title("loss")
for a in axes: a.set_xlabel("epoch")
fig.tight_layout(); fig.savefig(os.path.join(OUT, "training_curves.png"), dpi=160); plt.close(fig)

fig, axes = plt.subplots(1, 3, figsize=(10, 2.8))
for c, a in enumerate(axes):
    i = int(np.where(y == c)[0][0])
    a.imshow(X[i, ..., 0], origin="lower", aspect="auto", cmap="magma")
    a.set_title(f"{CLASSES[c]} meow"); a.set_xlabel("time"); a.set_ylabel("mel bin")
fig.tight_layout(); fig.savefig(os.path.join(OUT, "spectrograms.png"), dpi=160); plt.close(fig)

# ---------- final model on all cats, for the demo ----------
tf.keras.backend.clear_session()
final = build_model()
final.fit(dataset(X, y, True), epochs=EPOCHS, class_weight=weights(y), verbose=0)
final.save(os.path.join(OUT, "meow_translator.keras"))
final.summary(print_fn=lambda s: open(os.path.join(OUT, "model_summary.txt"), "a").write(s + "\n"))

json.dump({
    "clips": len(files), "cats": len(set(groups)), "classes": CLASSES,
    "per_class": np.bincount(y).tolist(),
    "fold_accuracy": fold_acc, "mean_accuracy": float(np.mean(fold_acc)), "std_accuracy": float(np.std(fold_acc)),
    "majority_baseline": majority, "report": report, "confusion_matrix": cm.tolist(),
    "known_cats": {"fold_accuracy": known_acc, "mean_accuracy": float(np.mean(known_acc)),
                   "std_accuracy": float(np.std(known_acc)), "report": known_report,
                   "confusion_matrix": confusion_matrix(kt, kp).tolist()},
    "params": int(final.count_params()),
    "settings": {"sr": SR, "clip_s": 2, "n_mels": N_MELS, "n_fft": N_FFT, "hop": HOP, "epochs": EPOCHS, "batch": BATCH},
}, open(os.path.join(OUT, "results.json"), "w"), indent=2)
json.dump(oof, open(os.path.join(OUT, "heldout_predictions.json"), "w"))
print("saved to", OUT)
