
from pathlib import Path

from ultralytics import YOLO


class ObjectDetector:
    """Reusable YOLO detector for construction-site objects."""

    CLASS_NAMES = {
        0: "Hardhat",
        1: "Mask",
        2: "NO-Hardhat",
        3: "NO-Mask",
        4: "NO-Safety Vest",
        5: "Person",
        6: "Safety Cone",
        7: "Safety Vest",
        8: "machinery",
        9: "vehicle",
    }

    def __init__(self, model_path=None, confidence=0.35, image_size=960):
        project_root = Path(__file__).resolve().parents[2]

        if model_path is None:
            model_path = (
                project_root
                / "runs"
                / "runs"
                / "site-risk"
                / "yolo11n-pilot"
                / "weights"
                / "best.pt"
            )

        self.image_size = image_size
        self.model_path = Path(model_path)

        if not self.model_path.exists():
            raise FileNotFoundError(
                f"YOLO model not found: {self.model_path}"
            )

        self.confidence = confidence
        self.model = YOLO(str(self.model_path))

    def detect(self, image):
        """
        Detect objects in an OpenCV image.

        Returns a list of detections with class,
        confidence and bounding-box coordinates.
        """
        results = self.model.predict(
            source=image,
            conf=self.confidence,
            imgsz=self.image_size,
            device="cpu",
            verbose=False,
        )


        detections = []

        for result in results:
            if result.boxes is None:
                continue

            for box in result.boxes:
                class_id = int(box.cls.item())
                confidence = float(box.conf.item())

                x1, y1, x2, y2 = (
                    float(value)
                    for value in box.xyxy[0].tolist()
                )

                detections.append({
                    "class_id": class_id,
                    "class_name": self.CLASS_NAMES.get(
                        class_id, "Unknown"
                    ),
                    "confidence": round(confidence, 4),
                    "bbox": {
                        "x1": round(x1, 2),
                        "y1": round(y1, 2),
                        "x2": round(x2, 2),
                        "y2": round(y2, 2),
                    },
                })

        return detections
