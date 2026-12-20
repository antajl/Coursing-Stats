import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]

# Check coursing records (not just speed)
coursing_file = ROOT / 'data/v1/donino/coursing_records.json'
if coursing_file.exists():
    data = json.loads(coursing_file.read_text(encoding='utf-8'))
    print('=== COURSING RECORDS (Donino) ===')
    count = data.get('count', len(data.get('records', [])))
    print(f'Count: {count}')
    records = data.get('records', data if isinstance(data, list) else [])
    print(f'Records length: {len(records)}')
    if records:
        breeds = {}
        for r in records:
            breed = r.get('breed', 'unknown')
            breeds[breed] = breeds.get(breed, 0) + 1
        print('\nBreeds breakdown:')
        for breed, count in sorted(breeds.items(), key=lambda x: -x[1])[:10]:
            print(f'  {breed}: {count}')
else:
    print('coursing_records.json not found')

# Check competitions data
print('\n=== COMPETITIONS DATA ===')
comp_file = ROOT / 'data/v1/competitions.json'
if comp_file.exists():
    data = json.loads(comp_file.read_text(encoding='utf-8'))
    print(f'Total competitions: {len(data)}')
    # Count by year
    years = {}
    for c in data:
        year = c.get('date', '')[:4] if c.get('date') else 'unknown'
        years[year] = years.get(year, 0) + 1
    for year in sorted(years.keys()):
        print(f'  {year}: {years[year]}')
else:
    print('competitions.json not found')
