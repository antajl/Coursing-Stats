import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]

exhibitions_dir = ROOT / 'data/v1/shows/exhibitions'
files = list(exhibitions_dir.glob('*.json'))
print(f'Total exhibitions (top level): {len(files)}')

if files:
    sample = files[0]
    data = json.loads(sample.read_text(encoding='utf-8'))
    print(f'Sample file: {sample.name}')
    print(f'Keys: {list(data.keys())[:10]}')
    if 'date' in data:
        print(f'Date: {data["date"]}')
    if 'year' in data:
        print(f'Year: {data["year"]}')
