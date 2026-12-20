import sys
from pathlib import Path
sys.path.append(str(Path(__file__).resolve().parent))
from gsc_client import list_sitemaps, inspect_url
import json

# Check sitemap index details
sitemaps = list_sitemaps()
print('=== SITEMAPS ===')
print(json.dumps(sitemaps, ensure_ascii=False, indent=2))

# Check a few key pages
print('\n=== KEY PAGES INDEX STATUS ===')
urls_to_check = [
    'https://coursing-stats.ru/',
    'https://coursing-stats.ru/guide/',
    'https://coursing-stats.ru/competitions/',
    'https://coursing-stats.ru/shows/',
    'https://coursing-stats.ru/speed-records/',
]

for url in urls_to_check:
    try:
        result = inspect_url(url)
        ir = result.get('inspectionResult', {}).get('indexStatusResult', {})
        verdict = ir.get('verdict', 'N/A')
        coverage = ir.get('coverageState', 'N/A')
        last_crawl = ir.get('lastCrawlTime', 'N/A')
        print(f'{url}')
        print(f'  Verdict: {verdict}')
        print(f'  Coverage: {coverage}')
        print(f'  Last crawl: {last_crawl}')
        print(f'  Indexed: {verdict == "PASS"}')
        print()
    except Exception as e:
        print(f'{url}: ERROR - {e}')
