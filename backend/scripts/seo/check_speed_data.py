import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]

speed_file = ROOT / 'data/v1/donino/speed_records.json'
data = json.loads(speed_file.read_text(encoding='utf-8'))
print(f'Count: {data.get("count")}')
print(f'Source: {data.get("source")}')
records = data.get('records', [])
print(f'Records length: {len(records)}')
if records:
    print(f'Sample record: {json.dumps(records[0], ensure_ascii=False, indent=2)}')
    breeds = {}
    for r in records:
        breed = r.get('breed', 'unknown')
        breeds[breed] = breeds.get(breed, 0) + 1
    print(f'\nBreeds breakdown:')
    for breed, count in sorted(breeds.items(), key=lambda x: -x[1])[:10]:
        print(f'  {breed}: {count}')
