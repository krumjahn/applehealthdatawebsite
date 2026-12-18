from pathlib import Path
import re
import unittest
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
NS = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}
ORIGIN = "https://applehealthdata.com/"


def url_to_path(url: str) -> Path:
    rel = url[len(ORIGIN):]
    if rel == "" or rel.endswith("/"):
        return ROOT / rel / "index.html"
    return ROOT / rel


class SitemapHygieneTest(unittest.TestCase):
    def setUp(self):
        tree = ET.parse(ROOT / "sitemap.xml")
        self.urls = [loc.text.strip() for loc in tree.findall(".//s:loc", NS)]

    def test_no_duplicate_urls_and_all_files_exist(self):
        self.assertEqual(len(self.urls), len(set(self.urls)))
        for url in self.urls:
            self.assertTrue(url.startswith(ORIGIN), url)
            target = url_to_path(url)
            self.assertTrue(target.exists(), f"Missing target file for {url}: {target}")

    def test_excludes_noindex_and_redirected_urls(self):
        self.assertNotIn("https://applehealthdata.com/docs/convert-tool.html", self.urls)
        self.assertNotIn("https://applehealthdata.com/convert-apple-health-xml/", self.urls)
        for url in self.urls:
            target = url_to_path(url)
            if target.suffix != ".html":
                continue
            html = target.read_text()
            self.assertIsNone(re.search(r'<meta[^>]+content=["\'][^"\']*noindex', html, re.I), url)
            self.assertIsNone(re.search(r'http-equiv=["\']?refresh', html, re.I), url)
            m = re.search(
                r'<link[^>]+rel=["\']canonical["\'][^>]+href=["\']([^"\']+)["\']',
                html,
                re.I,
            ) or re.search(
                r'<link[^>]+href=["\']([^"\']+)["\'][^>]+rel=["\']canonical["\']',
                html,
                re.I,
            )
            self.assertIsNotNone(m, f"Missing canonical on {url}")
            self.assertEqual(m.group(1).strip(), url)

    def test_includes_blog_hub_widget_guide_and_indexable_docs(self):
        for required in [
            "https://applehealthdata.com/blog/",
            "https://applehealthdata.com/blog/ai-native-health-analysis.html",
            "https://applehealthdata.com/apple-health-widget/",
            "https://applehealthdata.com/docs/widgets.html",
            "https://applehealthdata.com/docs/sync-nextcloud.html",
            "https://applehealthdata.com/docs/export-health-data.html",
            "https://applehealthdata.com/docs/mac-app.html",
        ]:
            self.assertIn(required, self.urls)

        for doc in sorted((ROOT / "docs").glob("*.html")):
            html = doc.read_text()
            if re.search(r'<meta[^>]+content=["\'][^"\']*noindex', html, re.I):
                continue
            expected = (
                "https://applehealthdata.com/docs/"
                if doc.name == "index.html"
                else f"https://applehealthdata.com/docs/{doc.name}"
            )
            self.assertIn(expected, self.urls)

    def test_widget_docs_links_to_widget_landing_page(self):
        html = (ROOT / "docs/widgets.html").read_text()
        self.assertIn('href="/apple-health-widget/"', html)
        self.assertTrue((ROOT / "apple-health-widget/index.html").exists())


if __name__ == "__main__":
    unittest.main()
