import sys
from pathlib import Path
sys.path.append(str(Path(__file__).resolve().parent))
from gsc_client import get_search_analytics

queries_to_check = [
    'курсинг',
    'рейтинг',
    'выставки собак',
    'судья ркф',
    'протокол',
    'статистика собак',
    'coursing',
    'борзая',
]

for query in queries_to_check:
    print(f'\n=== Query: {query} ===')
    data = get_search_analytics(
        start_date='2026-09-01',
        end_date='2026-12-16',
        dimensions=['query'],
        row_limit=1000
    )
    
    rows = data.get('rows', [])
    matching = [r for r in rows if query.lower() in r['keys'][0].lower()]
    
    if matching:
        matching.sort(key=lambda x: -x['impressions'])
        for r in matching[:10]:
            q = r['keys'][0]
            clicks = r['clicks']
            impr = r['impressions']
            ctr = r['ctr'] * 100
            pos = r['position']
            print(f'{q:50} | {clicks:3} clicks | {impr:3} impr | {ctr:5.1f}% CTR | pos {pos:5.1f}')
    else:
        print('No matching queries found')
