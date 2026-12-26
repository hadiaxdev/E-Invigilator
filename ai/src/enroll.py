print("ENROLL V2 LOADED")
import face_recognition, numpy as np, os
from PIL import Image, ImageOps
from collections import defaultdict

# Photo names must look like: 263_Hadia_1.jpg  (rollno_name_number.jpg)
PHOTO_DIR = "enroll_photos"
EXTS = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}
MAX_SIDE = 1000            # large phone photos are shrunk so matching is fast

os.makedirs("embeddings", exist_ok=True)
os.makedirs(PHOTO_DIR, exist_ok=True)

print("Looking in:", os.path.abspath(PHOTO_DIR))
all_files = []
for root, _, files in os.walk(PHOTO_DIR):          # also looks inside sub-folders
    for f in files:
        all_files.append(os.path.join(root, f))

print("Files found:", len(all_files))
for p in all_files:
    print("   ", os.path.basename(p))
if not all_files:
    print("The folder is empty. Copy the photos into the folder shown above.")
    raise SystemExit

groups = defaultdict(list)
for path in all_files:
    name = os.path.basename(path)
    stem, ext = os.path.splitext(name)
    if ext.lower() == ".heic":
        print(f"{name} -> HEIC is not supported. Send it again through WhatsApp or convert it to JPG.")
        continue
    if ext.lower() not in EXTS:
        print(f"{name} -> skipped (not a photo)")
        continue
    parts = stem.split("_")
    if len(parts) < 3:
        print(f"{name} -> skipped. Rename it like 263_Hadia_1.jpg (rollno_name_number)")
        continue
    student = parts[0] + "_" + parts[1]               # e.g. 263_Hadia

    img = Image.open(path)
    img = ImageOps.exif_transpose(img).convert("RGB")  # fixes rotated phone photos
    img.thumbnail((MAX_SIDE, MAX_SIDE))
    encs = face_recognition.face_encodings(np.array(img))
    if len(encs) != 1:
        print(f"{name} -> skipped, faces found: {len(encs)} (expected exactly 1)")
        continue
    groups[student].append(encs[0])
    print(f"{name} -> OK")

if not groups:
    print("No usable photos. Check the messages above.")
    raise SystemExit

# Only the averaged embedding is stored (no face images are kept)
for student, encs in groups.items():
    np.save(f"embeddings/{student}.npy", np.mean(encs, axis=0))
    print(f"Saved embedding: {student} | photos used: {len(encs)}")