import json
import sys
from datetime import datetime

from pathlib import Path
SCRIPT_DIR = Path(__file__).resolve().parent
sys.path.append(str(SCRIPT_DIR))

from gsc_client import get_search_analytics

# Get all data
data = get_search_analytics(start_date='2026-07-04', end_date='2026-12-16', dimensions=['date'], row_limit=700)

rows = data.get('rows', [])

# Prepare data
dates = []
clicks = []
impressions = []
ctr = []
positions = []

for row in rows:
    date = row['keys'][0]
    dates.append(date)
    clicks.append(row['clicks'])
    impressions.append(row['impressions'])
    ctr.append(row['ctr'] * 100 if row['ctr'] else 0)
    positions.append(row['position'] if row['position'] else 0)

# Calculate max values for scaling
max_clicks = max(clicks) if clicks else 1
max_impressions = max(impressions) if impressions else 1
max_ctr = max(ctr) if ctr else 1
min_position = min([p for p in positions if p > 0]) if positions else 1
max_position = max(positions) if positions else 1

# SVG dimensions
width = 1200
height = 600
padding = 60
chart_width = width - 2 * padding
chart_height = height - 2 * padding
bar_width = chart_width / len(dates) * 0.7

def y_clicks(val):
    return padding + chart_height - (val / max_clicks * chart_height)

def y_impressions(val):
    return padding + chart_height - (val / max_impressions * chart_height)

def y_ctr(val):
    return padding + chart_height - (val / max_ctr * chart_height)

def y_position(val):
    if val == 0:
        return padding + chart_height
    return padding + chart_height - ((val - min_position) / (max_position - min_position) * chart_height)

# Build SVG
svg_parts = []

# Background
svg_parts.append(f'<svg width="{width}" height="{height}" xmlns="http://www.w3.org/2000/svg">')
svg_parts.append(f'<rect width="{width}" height="{height}" fill="#F5F1E8"/>')

# Title
svg_parts.append(f'<text x="{width//2}" y="30" text-anchor="middle" font-family="Arial" font-size="18" font-weight="bold" fill="#1c1917">Google Search Console: CoursingStats (июль 2026 — декабрь 2026)</text>')

# Legend
svg_parts.append(f'<rect x="{padding}" y="45" width="12" height="12" fill="#16a34a"/>')
svg_parts.append(f'<text x="{padding + 20}" y="55" font-family="Arial" font-size="12" fill="#1c1917">Клики</text>')
svg_parts.append(f'<rect x="{padding + 80}" y="45" width="12" height="12" fill="#2563eb"/>')
svg_parts.append(f'<text x="{padding + 100}" y="55" font-family="Arial" font-size="12" fill="#1c1917">Показы</text>')
svg_parts.append(f'<rect x="{padding + 180}" y="45" width="12" height="12" fill="#dc2626"/>')
svg_parts.append(f'<text x="{padding + 200}" y="55" font-family="Arial" font-size="12" fill="#1c1917">CTR %</text>')
svg_parts.append(f'<rect x="{padding + 260}" y="45" width="12" height="12" fill="#7c3aed"/>')
svg_parts.append(f'<text x="{padding + 280}" y="55" font-family="Arial" font-size="12" fill="#1c1917">Позиция (обратная шкала)</text>')

# Draw bars for clicks (green)
for i, (date, click) in enumerate(zip(dates, clicks)):
    x = padding + i * (chart_width / len(dates))
    y = y_clicks(click)
    h = (click / max_clicks * chart_height) if click > 0 else 0
    svg_parts.append(f'<rect x="{x}" y="{y}" width="{bar_width}" height="{h}" fill="#16a34a" opacity="0.6"/>')

# Draw line for impressions (blue)
points_impr = []
for i, (date, impr) in enumerate(zip(dates, impressions)):
    x = padding + i * (chart_width / len(dates)) + bar_width / 2
    y = y_impressions(impr)
    points_impr.append(f"{x},{y}")
if points_impr:
    svg_parts.append(f'<polyline points="{" ".join(points_impr)}" fill="none" stroke="#2563eb" stroke-width="2"/>')

# Draw line for CTR (red)
points_ctr = []
for i, (date, c) in enumerate(zip(dates, ctr)):
    x = padding + i * (chart_width / len(dates)) + bar_width / 2
    y = y_ctr(c)
    points_ctr.append(f"{x},{y}")
if points_ctr:
    svg_parts.append(f'<polyline points="{" ".join(points_ctr)}" fill="none" stroke="#dc2626" stroke-width="2"/>')

# Draw line for position (purple, inverted)
points_pos = []
for i, (date, pos) in enumerate(zip(dates, positions)):
    x = padding + i * (chart_width / len(dates)) + bar_width / 2
    y = y_position(pos)
    points_pos.append(f"{x},{y}")
if points_pos:
    svg_parts.append(f'<polyline points="{" ".join(points_pos)}" fill="none" stroke="#7c3aed" stroke-width="2"/>')

# X-axis labels (show every 10th date)
for i, date in enumerate(dates):
    if i % 10 == 0:
        x = padding + i * (chart_width / len(dates)) + bar_width / 2
        svg_parts.append(f'<text x="{x}" y="{height - 20}" text-anchor="middle" font-family="Arial" font-size="10" fill="#78716c">{date[5:]}</text>')

# Y-axis labels
svg_parts.append(f'<text x="{padding - 10}" y="{padding}" text-anchor="end" font-family="Arial" font-size="10" fill="#78716c">{max_clicks}</text>')
svg_parts.append(f'<text x="{padding - 10}" y="{padding + chart_height}" text-anchor="end" font-family="Arial" font-size="10" fill="#78716c">0</text>')

svg_parts.append('</svg>')

output_file = str(Path(__file__).resolve().parents[3] / 'gsc-chart.svg')
with open(output_file, "w", encoding="utf-8") as f:
    f.write("\n".join(svg_parts))

print(f"График сохранён: {output_file}")
