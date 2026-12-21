"""Re-draw the Grad-CAM figure from the saved model (same test photos as smart_cat_flap.py)."""
import io, os, random
import cv2, numpy as np, pyarrow.parquet as pq, tensorflow as tf
import matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt
from PIL import Image
from sklearn.model_selection import train_test_split
HERE = os.path.dirname(os.path.abspath(__file__)); SEED = 42; random.seed(SEED); SIZE = 160
t = pq.read_table(os.path.join(HERE, "..", "data", "raw", "pets", "pets.parquet")).to_pydict()
cats = [i for i, d in enumerate(t["dog"]) if not d]; dogs = [i for i, d in enumerate(t["dog"]) if d]; random.shuffle(dogs)
keep = cats + dogs[:400]; CLASSES = sorted({t["label"][i] for i in cats}) + ["dog"]
labels = np.array([CLASSES.index("dog" if t["dog"][i] else t["label"][i]) for i in keep])
tr, te = train_test_split(np.arange(len(keep)), test_size=0.15, stratify=labels, random_state=SEED)
def prep(k):
    img = cv2.resize(np.asarray(Image.open(io.BytesIO(t["image"][keep[k]]["bytes"])).convert("RGB")), (SIZE, SIZE), interpolation=cv2.INTER_AREA)
    lab = cv2.cvtColor(img, cv2.COLOR_RGB2LAB); lab[..., 0] = cv2.createCLAHE(2.0, (8, 8)).apply(lab[..., 0]); return cv2.cvtColor(lab, cv2.COLOR_LAB2RGB)
model = tf.keras.models.load_model(os.path.join(HERE, "out", "smart_cat_flap.keras"))
base = model.get_layer("mobilenetv2_1.00_160")
sub = tf.keras.Model(base.input, base.output)
head = tf.keras.Sequential(model.layers[-3:])
def gradcam(img):
    x = (img[None].astype("float32") / 127.5) - 1
    with tf.GradientTape() as tape:
        conv = sub(x, training=False); tape.watch(conv); p = head(conv, training=False); c = int(tf.argmax(p[0])); s = p[:, c]
    g = tape.gradient(s, conv)[0]; cam = tf.nn.relu(tf.reduce_sum(conv[0] * tf.reduce_mean(g, (0, 1)), -1)).numpy()
    cam = cv2.resize(cam / (cam.max() + 1e-8), (SIZE, SIZE)); heat = cv2.applyColorMap((cam * 255).astype("uint8"), cv2.COLORMAP_JET)[..., ::-1]
    return (0.55 * img + 0.45 * heat).astype("uint8"), c
r = CLASSES.index("Ragdoll"); pick = [k for k in te if labels[k] == r][:2] + [k for k in te if labels[k] != r][:4]
fig, axes = plt.subplots(1, 6, figsize=(15, 3.4))
for a, k in zip(axes, pick):
    ov, c = gradcam(prep(k)); a.imshow(ov); a.axis("off"); a.set_title(f"true: {CLASSES[labels[k]]}\npredicted: {CLASSES[c]}", fontsize=9)
fig.suptitle("Grad-CAM: where the CNN looks", y=0.99); fig.subplots_adjust(top=0.78, wspace=0.08)
fig.savefig(os.path.join(HERE, "out", "gradcam.png"), dpi=160, bbox_inches="tight"); print("ok")
