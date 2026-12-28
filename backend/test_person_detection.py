
from pathlib import Path
from ultralytics import YOLO
import cv2

MODEL_PATH = (
    Path(__file__).parent
    / "runs"
    / "runs"
    / "site-risk"
    / "yolo11n-pilot"
    / "weights"
    / "best.pt"
)

OUTPUT_DIR = Path(__file__).parent / "experiments" / "person_detection"
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

CONFIDENCES = [0.15, 0.25, 0.35]
IOU_VALUES = [0.45, 0.60]
IMAGE_SIZE = 960

print("Loading trained YOLO model...")
model = YOLO(str(MODEL_PATH))

# Enter the original image paths when prompted.
image_paths = [
    input("Enter path of electrical substation image: ").strip().strip('"'),
    input("Enter path of aircraft carrier image: ").strip().strip('"')
]

for image_path in image_paths:

    image_path = Path(image_path)

    if not image_path.exists():
        print(f"\nImage not found: {image_path}")
        continue

    print(f"\nTesting image: {image_path.name}")

    image = cv2.imread(str(image_path))

    if image is None:
        print("Could not read image.")
        continue

    for confidence in CONFIDENCES:
        for iou in IOU_VALUES:

            results = model.predict(
                source=image,
                conf=confidence,
                imgsz=IMAGE_SIZE,
                iou=iou,
                device="cpu",
                verbose=False
            )

            result = results[0]
            person_count = 0

            if result.boxes is not None:
                for box in result.boxes:
                    class_id = int(box.cls.item())

                    if class_id == 5:
                        person_count += 1

            annotated = result.plot()

            output_name = (
                f"{image_path.stem}"
                f"_conf{confidence}"
                f"_iou{iou}.jpg"
            )

            output_path = OUTPUT_DIR / output_name
            cv2.imwrite(str(output_path), annotated)

            print(
                f"Confidence: {confidence} | "
                f"IoU: {iou} | "
                f"Person detections: {person_count} | "
                f"Saved: {output_name}"
            )

print("\nExperiment completed.")
print(f"Results folder: {OUTPUT_DIR}")
