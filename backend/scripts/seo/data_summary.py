import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]

base = ROOT / 'data/v1'

# Competitions
comp_dir = base / 'competitions'
comp_count = len(list(comp_dir.rglob('*.json')))
print(f'Competitions: {comp_count}')

# Dogs
dogs_dir = base / 'dogs'
dogs_count = len(list(dogs_dir.rglob('*.json')))
print(f'Dogs: {dogs_count}')

# Shows exhibitions
exhibitions_dir = base / 'shows' / 'exhibitions'
exhibitions_count = len(list(exhibitions_dir.rglob('*.json')))
print(f'Show exhibitions: {exhibitions_count}')

# Donino speed records
speed_file = base / 'donino' / 'speed_records.json'
if speed_file.exists():
    data = json.loads(speed_file.read_text(encoding='utf-8'))
    count = data.get('count', len(data.get('records', [])))
    print(f'Donino speed records: {count}')

# Donino coursing records
coursing_file = base / 'donino' / 'coursing_records.json'
if coursing_file.exists():
    data = json.loads(coursing_file.read_text(encoding='utf-8'))
    count = data.get('count', len(data.get('records', [])))
    print(f'Donino coursing records: {count}')

# Judges
judges_file = base / 'shows' / 'indexes' / 'judges.json'
if judges_file.exists():
    data = json.loads(judges_file.read_text(encoding='utf-8'))
    if isinstance(data, list):
        print(f'Judges: {len(data)}')
    elif isinstance(data, dict):
        print(f'Judges: {len(data.get("judges", []))}')
