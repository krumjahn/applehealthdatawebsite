from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]


class Dec4GuideLinksTest(unittest.TestCase):
    def test_export_docs_links_format_and_metric_guides(self):
        html = (ROOT / "docs/export-health-data.html").read_text()
        expected = [
            "/export-apple-health-to-excel/",
            "/export-apple-health-to-pdf/",
            "/export-apple-health-heart-rate-data/",
            "/export-apple-health-hrv-data/",
            "/export-apple-health-sleep-data/",
            "/export-apple-health-workout-data/",
        ]
        for path in expected:
            self.assertIn(f'href="{path}"', html)
            target = ROOT / path.strip("/") / "index.html"
            self.assertTrue(target.exists(), f"Missing target file for {path}")

    def test_mac_docs_links_apple_health_on_mac_guide(self):
        html = (ROOT / "docs/mac-app.html").read_text()
        self.assertIn('href="/apple-health-on-mac/"', html)
        self.assertTrue((ROOT / "apple-health-on-mac/index.html").exists())


if __name__ == "__main__":
    unittest.main()
