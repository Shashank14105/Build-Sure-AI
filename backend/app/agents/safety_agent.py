
class SafetyAgent:
    """
    Analyzes YOLO detections for construction PPE violations.

    This is an initial experimental safety agent.
    It does not identify individual workers or associate PPE
    items with specific people.
    """

    def __init__(self, confidence_threshold=0.35):
        self.confidence_threshold = confidence_threshold

        # Initial safety rules.
        self.ppe_rules = {
            "no-hardhat": {
                "violation_type": "Missing Hardhat",
                "severity": "High",
                "recommendation": (
                    "Ensure workers wear approved protective helmets."
                ),
            },
            "no-safety-vest": {
                "violation_type": "Missing Safety Vest",
                "severity": "High",
                "recommendation": (
                    "Ensure workers wear approved high-visibility "
                    "safety vests."
                ),
            },
            "no-mask": {
                "violation_type": "Missing Safety Mask",
                "severity": "Moderate",
                "recommendation": (
                    "Verify respiratory protection requirements "
                    "and provide suitable masks."
                ),
            },
        }

    @staticmethod
    def _get_value(detection, key, default=None):
        """Read a field from either a dictionary or an object."""
        if isinstance(detection, dict):
            return detection.get(key, default)

        return getattr(detection, key, default)

    @staticmethod
    def _normalize_class(class_name):
        """Normalize YOLO class labels."""
        return str(class_name or "").strip().lower().replace("_", "-").replace(" ", "-")

    @staticmethod
    def _normalize_confidence(confidence):
        """Accept confidence in either 0–1 or 0–100 format."""
        if confidence is None:
            return None

        confidence = float(confidence)

        if confidence > 1:
            confidence /= 100

        return max(0.0, min(1.0, confidence))

    def analyze(self, detections):
        """
        Analyze detections and return safety findings,
        alert candidates, and detection statistics.
        """

        violations = []
        alert_candidates = []

        class_counts = {}
        person_detection_count = 0
        positive_ppe_counts = {
            "Hardhat": 0,
            "Safety Vest": 0,
            "Mask": 0,
        }

        total_detections = 0

        for detection in detections:
            class_name = self._get_value(
                detection, "class_name"
            )

            confidence = self._normalize_confidence(
                self._get_value(detection, "confidence")
            )

            timestamp = self._get_value(
                detection,
                "timestamp_seconds",
                self._get_value(detection, "timestamp")
            )

            normalized_class = self._normalize_class(class_name)

            if not normalized_class:
                continue

            total_detections += 1

            class_counts[class_name] = (
                class_counts.get(class_name, 0) + 1
            )

            # Count person detections, not unique workers.
            if normalized_class == "person":
                person_detection_count += 1

            # Track positive PPE detections separately.
            if normalized_class == "hardhat":
                positive_ppe_counts["Hardhat"] += 1

            elif normalized_class == "safety-vest":
                positive_ppe_counts["Safety Vest"] += 1

            elif normalized_class == "mask":
                positive_ppe_counts["Mask"] += 1

            # Check whether the detection represents a PPE violation.
            rule = self.ppe_rules.get(normalized_class)

            if rule is None:
                continue

            if confidence is None:
                continue

            if confidence < self.confidence_threshold:
                continue

            confidence_percentage = round(confidence * 100, 2)

            violation = {
                "violation_type": rule["violation_type"],
                "severity": rule["severity"],
                "confidence": round(confidence, 4),
                "timestamp_seconds": timestamp,
                "recommendation": rule["recommendation"],
                "verification_status": "requires_human_verification",
            }

            violations.append(violation)

            alert_candidates.append({
                "alert_type": "PPE Violation",
                "message": (
                    f"{rule['violation_type']} detected "
                    f"with {confidence_percentage}% model confidence."
                ),
                "severity": rule["severity"],
                "timestamp_seconds": timestamp,
            })

        # Summarize violation types.
        violation_summary = {}

        for violation in violations:
            name = violation["violation_type"]

            violation_summary[name] = (
                violation_summary.get(name, 0) + 1
            )

        recommendations = list({
            violation["recommendation"]: violation["recommendation"]
            for violation in violations
        }.values())

        return {
            "agent": "SafetyAgent",
            "analysis_type": "experimental_safety_analysis",
            "total_detections": total_detections,
            "person_detection_count": person_detection_count,
            "positive_ppe_detections": positive_ppe_counts,
            "ppe_violation_count": len(violations),
            "violation_summary": violation_summary,
            "violations": violations,
            "alert_candidates": alert_candidates,
            "recommendations": recommendations,
            "assessment_status": "requires_human_verification",
        }
