import cv2

for index in [0, 1]:
    for name, backend in [("MSMF", cv2.CAP_MSMF), ("DSHOW", cv2.CAP_DSHOW), ("DEFAULT", cv2.CAP_ANY)]:
        cap = cv2.VideoCapture(index, backend)
        ok, frame = cap.read()
        print(f"camera {index} | {name} -> {'OPENED' if ok else 'not available'}")
        cap.release()