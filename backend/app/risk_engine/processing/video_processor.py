
import cv2
from pathlib import Path
from collections import Counter
from app.detection.visualizer import DetectionVisualizer
from app.detection.object_detector import ObjectDetector


class VideoProcessor:
    """Processes construction videos and saves annotated sample frames."""

    def __init__(self, detector=None, sample_interval=1.0):
        self.detector = detector or ObjectDetector()
        self.sample_interval = sample_interval

    def process_video(self, video_path, output_path):
        video_path = Path(video_path)
        output_path = Path(output_path)

        if not video_path.exists():
            raise FileNotFoundError(f"Video not found: {video_path}")

        output_path.parent.mkdir(parents=True, exist_ok=True)

        # Store analysed JPG frames beside the output video.
        frames_dir = output_path.parent / f"{output_path.stem}_frames"
        frames_dir.mkdir(parents=True, exist_ok=True)

        cap = cv2.VideoCapture(str(video_path))

        if not cap.isOpened():
            raise ValueError("Could not open video.")

        fps = cap.get(cv2.CAP_PROP_FPS)
        width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
        height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
        total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))

        if fps <= 0 or width <= 0 or height <= 0:
            cap.release()
            raise ValueError("Invalid video metadata.")

        writer = cv2.VideoWriter(
            str(output_path),
            cv2.VideoWriter_fourcc(*"mp4v"),
            fps,
            (width, height)
        )

        if not writer.isOpened():
            cap.release()
            raise ValueError("Could not create output video.")

        interval = max(1, int(fps * self.sample_interval))

        frame_index = 0
        processed_frames = 0
        detections_count = Counter()
        detection_log = []
        annotated_frames = []

        try:
            while True:
                success, frame = cap.read()

                if not success:
                    break

                if frame_index % interval == 0:
                    detections = self.detector.detect(frame)
                    timestamp = round(frame_index / fps, 2)

                    for detection in detections:
                        detections_count[detection["class_name"]] += 1

                        detection_log.append({
                            "timestamp": timestamp,
                            **detection
                        })

                    frame = DetectionVisualizer.draw(frame, detections)

                    # Save this analysed frame as a JPG.
                    frame_name = f"frame_{timestamp:.2f}s.jpg"
                    frame_path = frames_dir / frame_name

                    if not cv2.imwrite(str(frame_path), frame):
                        raise RuntimeError(
                            f"Could not save analysed frame: {frame_path}"
                        )

                    annotated_frames.append({
                        "timestamp": timestamp,
                        "image": str(frame_path),
                        "detection_count": len(detections)
                    })

                    processed_frames += 1

                # Unprocessed frames remain unannotated.
                writer.write(frame)
                frame_index += 1

        finally:
            cap.release()
            writer.release()

        return {
            "video_name": video_path.name,
            "duration_seconds": round(total_frames / fps, 2),
            "total_frames": total_frames,
            "processed_frames": processed_frames,
            "sample_interval_seconds": self.sample_interval,
            "detections": detection_log,
            "class_counts": dict(detections_count),
            "total_detections": len(detection_log),
            "annotated_video": str(output_path),
            "annotated_frames": annotated_frames,
            "status": "experimental_ai_analysis"
        }
