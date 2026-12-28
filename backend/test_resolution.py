
import cv2
import glob
from ultralytics import YOLO

model_path = (
    r"runs\runs\site-risk\yolo11n-pilot\weights\best.pt"
)

video_path = glob.glob(
    r"..\datasets\construction-videos\raw\*.mp4"
)[0]

model = YOLO(model_path)

cap = cv2.VideoCapture(video_path)
cap.set(cv2.CAP_PROP_POS_MSEC, 9000)
success, frame = cap.read()
cap.release()

if not success:
    raise RuntimeError("Could not read video frame")

for size in [416, 640, 960]:
    results = model.predict(
        source=frame,
        imgsz=size,
        conf=0.15,
        device="cpu",
        verbose=False
    )

    boxes = results[0].boxes
    annotated = results[0].plot()

    cv2.imwrite(
        f"resolution_{size}.jpg",
        annotated
    )

    print(f"\nResolution: {size}")
    print("Detections:", len(boxes))

    for box in boxes:
        class_id = int(box.cls.item())
        confidence = float(box.conf.item())
        name = model.names[class_id]

        print(f"{name}: {confidence:.3f}")
