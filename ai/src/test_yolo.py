from ultralytics import YOLO
import cv2

model = YOLO("yolov8n.pt")                # downloads automatically the first time
cap = cv2.VideoCapture(0, cv2.CAP_MSMF)   # same backend as monitor.py

while True:
    ok, frame = cap.read()
    if not ok:
        print("Could not read a frame from the camera")
        break
    # 0 = person, 67 = cell phone (COCO classes)
    result = model(frame, classes=[0, 67], conf=0.4, verbose=False)[0]
    cv2.imshow("YOLO test (press ESC to exit)", result.plot())
    if cv2.waitKey(1) == 27:              # ESC
        break

cap.release()
cv2.destroyAllWindows()