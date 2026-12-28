
import cv2


class DetectionVisualizer:

    COLORS = {
        "Person": (255, 130, 40),
        "Hardhat": (0, 200, 0),
        "NO-Hardhat": (0, 0, 255),
        "Safety Vest": (220, 180, 0),
        "NO-Safety Vest": (0, 100, 255),
        "Mask": (200, 0, 200),
        "NO-Mask": (0, 0, 180),
        "Safety Cone": (0, 220, 255),
        "machinery": (180, 0, 180),
        "vehicle": (255, 255, 255),
    }

    @classmethod
    def draw(cls, image, detections):

        for detection in detections:
            name = detection["class_name"]
            confidence = detection["confidence"]
            box = detection["bbox"]

            x1, y1 = int(box["x1"]), int(box["y1"])
            x2, y2 = int(box["x2"]), int(box["y2"])

            color = cls.COLORS.get(name, (200, 200, 200))

            label = f"{name} {confidence:.2f}"

            cv2.rectangle(
                image,
                (x1, y1),
                (x2, y2),
                color,
                2
            )

            # Draw readable label background.
            (text_width, text_height), baseline = (
                cv2.getTextSize(
                    label,
                    cv2.FONT_HERSHEY_SIMPLEX,
                    0.55,
                    2
                )
            )

            label_y = max(text_height + 8, y1)

            cv2.rectangle(
                image,
                (x1, label_y - text_height - 8),
                (x1 + text_width + 6, label_y + baseline),
                color,
                -1
            )

            cv2.putText(
                image,
                label,
                (x1 + 3, label_y - 4),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.55,
                (0, 0, 0),
                2
            )

        return image
