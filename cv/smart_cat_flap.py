"""Smart cat flap: computer vision for Meow Home's front door.

A camera at the cat flap looks at whoever walks up:
  1. Preprocess the frame (resize, CLAHE contrast boost)            - classic CV
  2. Find the cat's face with a Haar cascade (OpenCV)              - classic CV
  3. Recognise who it is with a CNN (MobileNetV2 transfer learning) - deep CV
     13 classes: the 12 cat breeds in Oxford-IIIT Pet + "dog"
  4. Decide: the flap opens only for the resident cat.
     Pearl, the Meow Home cat, is a Ragdoll, so "Ragdoll" = Pearl.
  5. Grad-CAM shows which pixels the CNN looked at.

Dataset: Oxford-IIIT Pet (Parkhi et al., 2012), CC BY-SA 4.0:
  all 2,400 cat photos (12 breeds x 200) + 400 random dog photos.

Run:  python3 cv/smart_cat_flap.py
Outputs go to cv/out/.
"""

import io
import json
import os
import random

import cv2
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pyarrow.parquet as pq
import tensorflow as tf
from PIL import Image
from sklearn.metrics import classification_report, confusion_matrix
from sklearn.model_selection import train_test_split

HERE = os.path.dirname(os.path.abspath(__file__))
PARQUET = os.path.join(HERE, "..", "data", "raw", "pets", "pets.parquet")
CASCADE = os.path.join(HERE, "models", "haarcascade_frontalcatface_extended.xml")
OUT = os.path.join(HERE, "out")
os.makedirs(OUT, exist_ok=True)

SEED = 42
random.seed(SEED); np.random.seed(SEED); tf.random.set_seed(SEED)
SIZE = 160
RESIDENT = "Ragdoll"          # Pearl
THRESHOLD = 0.60              # confidence needed to open the flap

# ---------- 1. load images ----------
t = pq.read_table(PARQUET).to_pydict()
cats = [i for i, d in enumerate(t["dog"]) if not d]
dogs = [i for i, d in enumerate(t["dog"]) if d]
random.shuffle(dogs)
keep = cats + dogs[:400]

CLASSES = sorted({t["label"][i] for i in cats}) + ["dog"]
labels = np.array([CLASSES.index("dog" if t["dog"][i] else t["label"][i]) for i in keep])


def decode(i):
    img = Image.open(io.BytesIO(t["image"][i]["bytes"])).convert("RGB")
    return np.asarray(img)


def preprocess(rgb):
    """Classic CV step: square resize + CLAHE on the lightness channel."""
    img = cv2.resize(rgb, (SIZE, SIZE), interpolation=cv2.INTER_AREA)
    lab = cv2.cvtColor(img, cv2.COLOR_RGB2LAB)
    lab[..., 0] = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8)).apply(lab[..., 0])
    return cv2.cvtColor(lab, cv2.COLOR_LAB2RGB)


raw = [decode(i) for i in keep]
X = np.stack([preprocess(r) for r in raw]).astype("uint8")
print(f"{len(X)} images, {len(CLASSES)} classes: {CLASSES}")

idx = np.arange(len(X))
tr, te = train_test_split(idx, test_size=0.15, stratify=labels, random_state=SEED)
tr, va = train_test_split(tr, test_size=0.15 / 0.85, stratify=labels[tr], random_state=SEED)
print(f"train {len(tr)} · val {len(va)} · test {len(te)}")

# ---------- 2. model: MobileNetV2 (ImageNet) + new head ----------
base = tf.keras.applications.MobileNetV2(input_shape=(SIZE, SIZE, 3), include_top=False, weights="imagenet")
base.trainable = False
aug = tf.keras.Sequential([
    tf.keras.layers.RandomFlip("horizontal"),
    tf.keras.layers.RandomRotation(0.06),
    tf.keras.layers.RandomZoom(0.1),
], name="augment")

inp = tf.keras.Input((SIZE, SIZE, 3))
h = aug(inp)
h = tf.keras.layers.Rescaling(1 / 127.5, offset=-1)(h)
h = base(h, training=False)
h = tf.keras.layers.GlobalAveragePooling2D()(h)
h = tf.keras.layers.Dropout(0.3)(h)
out = tf.keras.layers.Dense(len(CLASSES), activation="softmax")(h)
model = tf.keras.Model(inp, out, name="smart_cat_flap")


def ds(ix, train):
    d = tf.data.Dataset.from_tensor_slices((X[ix], labels[ix]))
    if train:
        d = d.shuffle(len(ix), seed=SEED)
    return d.batch(32).prefetch(2)


# stage 1: train only the new head
model.compile(optimizer=tf.keras.optimizers.Adam(1e-3), loss="sparse_categorical_crossentropy", metrics=["accuracy"])
h1 = model.fit(ds(tr, True), validation_data=ds(va, False), epochs=8, verbose=2)

# stage 2: fine-tune the top of MobileNetV2 with a small learning rate
base.trainable = True
for layer in base.layers[:-30]:
    layer.trainable = False
model.compile(optimizer=tf.keras.optimizers.Adam(1e-5), loss="sparse_categorical_crossentropy", metrics=["accuracy"])
h2 = model.fit(ds(tr, True), validation_data=ds(va, False), epochs=6, verbose=2)

# ---------- 3. evaluate on the untouched test set ----------
probs = model.predict(X[te], verbose=0)
pred = probs.argmax(1)
acc = float((pred == labels[te]).mean())
top3 = float(np.mean([labels[te][k] in np.argsort(-probs[k])[:3] for k in range(len(te))]))
print(f"\ntest accuracy {acc:.3f} · top-3 {top3:.3f}")
report = classification_report(labels[te], pred, target_names=CLASSES, digits=3, output_dict=True)
print(classification_report(labels[te], pred, target_names=CLASSES, digits=3))

# cat-flap decisions on the test set: does the door open for Pearl and stay shut for everyone else?
r = CLASSES.index(RESIDENT)
opens = (probs[:, r] >= THRESHOLD)
is_pearl = labels[te] == r
flap = {
    "pearl_let_in": int((opens & is_pearl).sum()), "pearl_total": int(is_pearl.sum()),
    "others_kept_out": int((~opens & ~is_pearl).sum()), "others_total": int((~is_pearl).sum()),
}
flap["pearl_let_in_rate"] = flap["pearl_let_in"] / flap["pearl_total"]
flap["others_kept_out_rate"] = flap["others_kept_out"] / flap["others_total"]
print("cat flap:", flap)

# ---------- 4. Haar cascade face detection ----------
cascade = cv2.CascadeClassifier(CASCADE)
assert not cascade.empty(), "cascade failed to load"


def find_face(rgb):
    gray = cv2.equalizeHist(cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY))
    faces = cascade.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=4, minSize=(40, 40))
    return max(faces, key=lambda f: f[2] * f[3]) if len(faces) else None


cat_test = [k for k in te if labels[k] != CLASSES.index("dog")]
found = sum(find_face(raw[k]) is not None for k in cat_test)
haar_rate = found / len(cat_test)
print(f"Haar cascade found a cat face in {found}/{len(cat_test)} test cat photos ({haar_rate:.1%})")

# ---------- 5. figures ----------
cm = confusion_matrix(labels[te], pred)
fig, ax = plt.subplots(figsize=(8.5, 7.5))
ax.imshow(cm, cmap="Blues")
for i in range(len(CLASSES)):
    for j in range(len(CLASSES)):
        if cm[i, j]:
            ax.text(j, i, cm[i, j], ha="center", va="center", fontsize=8,
                    color="white" if cm[i, j] > cm.max() / 2 else "black")
ax.set_xticks(range(len(CLASSES)), CLASSES, rotation=60, ha="right", fontsize=8)
ax.set_yticks(range(len(CLASSES)), CLASSES, fontsize=8)
ax.set_xlabel("predicted"); ax.set_ylabel("true")
ax.set_title(f"Smart cat flap · test accuracy {acc:.1%}")
fig.tight_layout(); fig.savefig(os.path.join(OUT, "confusion_matrix.png"), dpi=160); plt.close(fig)

fig, axes = plt.subplots(1, 2, figsize=(9, 3.4))
n1 = len(h1.history["accuracy"])
for key, col in (("accuracy", "#9db4ff"), ("val_accuracy", "#ff8fab")):
    axes[0].plot(h1.history[key] + h2.history[key], color=col, label=key)
for key, col in (("loss", "#9db4ff"), ("val_loss", "#ff8fab")):
    axes[1].plot(h1.history[key] + h2.history[key], color=col, label=key)
for a in axes:
    a.axvline(n1 - 0.5, color="#999", ls="--", lw=1); a.set_xlabel("epoch"); a.legend(fontsize=8)
axes[0].set_title("accuracy (dashed line: fine-tuning starts)"); axes[1].set_title("loss")
fig.tight_layout(); fig.savefig(os.path.join(OUT, "training_curves.png"), dpi=160); plt.close(fig)

# preprocessing before/after
k0 = cat_test[0]
fig, axes = plt.subplots(1, 2, figsize=(6, 3.2))
axes[0].imshow(cv2.resize(raw[k0], (SIZE, SIZE))); axes[0].set_title("camera frame")
axes[1].imshow(X[k0]); axes[1].set_title("after CLAHE")
for a in axes: a.axis("off")
fig.tight_layout(); fig.savefig(os.path.join(OUT, "preprocessing.png"), dpi=160); plt.close(fig)

# Haar detections
shown = [k for k in cat_test if find_face(raw[k]) is not None][:6]
fig, axes = plt.subplots(1, len(shown), figsize=(2.6 * len(shown), 2.8))
for a, k in zip(axes, shown):
    img = raw[k].copy(); x, y, w, hgt = find_face(img)
    cv2.rectangle(img, (x, y), (x + w, y + hgt), (255, 105, 180), max(2, img.shape[1] // 120))
    a.imshow(img); a.set_title(CLASSES[labels[k]], fontsize=9); a.axis("off")
fig.suptitle("Haar cascade cat face detection")
fig.tight_layout(); fig.savefig(os.path.join(OUT, "face_detection.png"), dpi=160); plt.close(fig)


# Grad-CAM
def gradcam(img_u8):
    x = tf.convert_to_tensor(img_u8[None].astype("float32"))
    x = tf.keras.layers.Rescaling(1 / 127.5, offset=-1)(x)
    last = base.get_layer("out_relu")
    sub = tf.keras.Model(base.input, [last.output, base.output])
    head = tf.keras.Sequential([model.layers[-3], model.layers[-2], model.layers[-1]])
    with tf.GradientTape() as tape:
        conv, feat = sub(x, training=False)
        tape.watch(conv)
        p = head(conv, training=False)
        c = tf.argmax(p[0])
        score = p[:, c]
    g = tape.gradient(score, conv)[0]
    w = tf.reduce_mean(g, axis=(0, 1))
    cam = tf.nn.relu(tf.reduce_sum(conv[0] * w, axis=-1)).numpy()
    cam = cv2.resize(cam / (cam.max() + 1e-8), (SIZE, SIZE))
    heat = cv2.applyColorMap((cam * 255).astype("uint8"), cv2.COLORMAP_JET)[..., ::-1]
    return (0.55 * img_u8 + 0.45 * heat).astype("uint8"), int(c)


ragdolls = [k for k in te if labels[k] == r][:2]
others = [k for k in te if labels[k] != r][:4]
fig, axes = plt.subplots(1, 6, figsize=(15, 3))
for a, k in zip(axes, ragdolls + others):
    overlay, c = gradcam(X[k])
    a.imshow(overlay); a.axis("off")
    a.set_title(f"true {CLASSES[labels[k]]}\npred {CLASSES[c]}", fontsize=8)
fig.suptitle("Grad-CAM: where the CNN looks")
fig.tight_layout(); fig.savefig(os.path.join(OUT, "gradcam.png"), dpi=160); plt.close(fig)


# door-camera decisions, the way Meow Home would show them
def door_card(k):
    p = probs[list(te).index(k)]
    c = int(p.argmax())
    ok = p[r] >= THRESHOLD
    img = cv2.resize(raw[k], (320, 320)).copy()
    bar = (46, 160, 120) if ok else (224, 86, 107)
    cv2.rectangle(img, (0, 270), (320, 320), bar, -1)
    who = "Pearl" if c == r else ("a dog" if CLASSES[c] == "dog" else f"visitor ({CLASSES[c]})")
    msg = "Welcome home, Pearl" if ok else f"Flap stays shut: {who}"
    cv2.putText(img, msg, (10, 300), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 255), 1, cv2.LINE_AA)
    cv2.putText(img, f"{p[r]:.0%} Pearl", (10, 22), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (255, 255, 255), 2, cv2.LINE_AA)
    return img


pick = [k for k in te if labels[k] == r][:2] + [k for k in te if CLASSES[labels[k]] in ("Siamese", "Bengal")][:1] \
    + [k for k in te if CLASSES[labels[k]] == "dog"][:1]
fig, axes = plt.subplots(1, len(pick), figsize=(3.2 * len(pick), 3.3))
for a, k in zip(axes, pick):
    a.imshow(door_card(k)); a.axis("off")
fig.suptitle("Smart cat flap decisions (test photos)")
fig.tight_layout(); fig.savefig(os.path.join(OUT, "cat_flap_decisions.png"), dpi=160); plt.close(fig)

# ---------- 6. save ----------
model.save(os.path.join(OUT, "smart_cat_flap.keras"))
json.dump({
    "images": len(X), "classes": CLASSES, "split": {"train": len(tr), "val": len(va), "test": len(te)},
    "test_accuracy": acc, "test_top3": top3, "report": report, "confusion_matrix": cm.tolist(),
    "cat_flap": flap, "resident": RESIDENT, "threshold": THRESHOLD,
    "haar_face_found_rate": haar_rate, "haar_face_found": found, "haar_cat_test_total": len(cat_test),
    "params_total": int(model.count_params()),
    "history": {k: h1.history[k] + h2.history[k] for k in h1.history},
}, open(os.path.join(OUT, "results.json"), "w"), indent=2)
print("saved to", OUT)
