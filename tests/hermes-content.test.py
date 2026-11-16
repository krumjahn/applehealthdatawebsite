from pathlib import Path
import re, json, unittest, xml.etree.ElementTree as ET
ROOT=Path(__file__).resolve().parents[1]
PAGES=['docs/hermes.html','blog/hermes-apple-health.html']
class HermesContent(unittest.TestCase):
 def test_pages_and_local_links(self):
  for name in PAGES:
   s=(ROOT/name).read_text()
   self.assertEqual(len(re.findall('<h1[ >]',s)),1)
   self.assertEqual(s.count('<main '),1)
   self.assertNotIn('Perplexity',s)
   self.assertIn('https://applehealthdata.com/'+name,s)
   for href in re.findall(r'href="([^"]+)"',s):
    if href.startswith('/'):
     p=ROOT/href.split('?')[0].split('#')[0].lstrip('/')
     if p.is_dir():p=p/'index.html'
     self.assertTrue(p.exists(),href)
   for data in re.findall(r'<script type="application/ld\+json">(.*?)</script>',s,re.S):json.loads(data)
 def test_safety_and_availability(self):
  for name in PAGES:
   s=(ROOT/name).read_text()
   for term in ['awaiting review','0.23.1','same Mac','127.0.0.1:8765','model provider','Allow health summaries in Hermes','null','date_unavailable','untested','APPLE_HEALTH_ANALYZER_TOKEN']:
    self.assertIn(term,s)
   self.assertNotIn('data never leaves',s.lower())
 def test_discovery(self):
  urls=[e.text for e in ET.parse(ROOT/'sitemap.xml').iter('{http://www.sitemaps.org/schemas/sitemap/0.9}loc')]
  for name in PAGES:self.assertIn('https://applehealthdata.com/'+name,urls)
  index=json.loads((ROOT/'docs/search-index.json').read_text())
  self.assertTrue(any(x['url']=='/docs/hermes.html' for x in index))
  self.assertIn('hermes-apple-health.html',(ROOT/'blog/index.html').read_text())
  for p in (ROOT/'docs').glob('*.html'):self.assertIn('/docs/hermes.html',p.read_text())
if __name__=='__main__':unittest.main()
