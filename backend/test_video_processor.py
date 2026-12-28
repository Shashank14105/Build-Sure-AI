
from pathlib import Path

from app.risk_engine.processing.video_processor import VideoProcessor

video_path = Path(
    "../datasets/construction-videos/raw/42923-434300950.mp4"
)

output_path = Path(
    "../datasets/construction-videos/processed/annotated_test.mp4"
)

processor = VideoProcessor(sample_interval=1.0)

result = processor.process_video(video_path, output_path)

print("\nVIDEO ANALYSIS RESULTS")
print("----------------------")

for key, value in result.items():
    print(f"{key}: {value}")

print("\nVideo processing test completed.")

from app.agents.site_risk_agent import SiteRiskAgent

risk_result = SiteRiskAgent().analyze(result["detections"])

print("\nSITE RISK ANALYSIS")
print("Risk Score:", risk_result["risk_score"])
print("Risk Level:", risk_result["risk_level"])
print("Findings:", risk_result["findings"])
print("Recommendations:", risk_result["recommendations"])