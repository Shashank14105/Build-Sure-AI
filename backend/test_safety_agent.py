
from app.agents.safety_agent import SafetyAgent

agent = SafetyAgent(confidence_threshold=0.35)

sample_detections = [
    {
        "class_name": "Person",
        "confidence": 0.91,
    },
    {
        "class_name": "NO-Hardhat",
        "confidence": 0.87,
    },
    {
        "class_name": "Safety Vest",
        "confidence": 0.93,
    },
    {
        "class_name": "NO-Safety Vest",
        "confidence": 0.78,
    },
    {
        "class_name": "NO-Mask",
        "confidence": 0.42,
    },
    {
        "class_name": "Hardhat",
        "confidence": 0.89,
    },
]

result = agent.analyze(sample_detections)

print("\n========== SAFETY AGENT TEST ==========")

print("Agent:", result["agent"])
print("Total detections:", result["total_detections"])
print("Person detections:", result["person_detection_count"])
print("PPE violations:", result["ppe_violation_count"])

print("\nViolation Summary:")
print(result["violation_summary"])

print("\nRecommendations:")
for recommendation in result["recommendations"]:
    print("-", recommendation)

print("\nAlert Candidates:")
for alert in result["alert_candidates"]:
    print("-", alert["message"])

print("\n=======================================")
