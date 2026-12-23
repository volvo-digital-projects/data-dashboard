import importlib.util
import json
import os
from pathlib import Path

root = Path.cwd()
spec = importlib.util.spec_from_file_location('roster', root / 'scripts/sync-sales-dms-roster.py')
roster = importlib.util.module_from_spec(spec)
spec.loader.exec_module(roster)
rows = roster.collect_dms_rows(os.environ['VOLVO_SALES_ID'], os.environ['VOLVO_SALES_PASSWORD'])
payload = json.loads((root / 'app/data/voc-staff-analysis.json').read_text())
creators = json.loads((root / 'app/data/youtube-creators.json').read_text())['creators']
creators += [
    {'name': '김동호', 'showroom': '목동', 'cdsid': '6KR6846', 'channelId': 'UCbjGKJHxhLgx6QJIn2KlLWg'},
    {'name': '최찬', 'showroom': '일산', 'cdsid': '6KR6845', 'channelId': 'UCmvwjVK4cy3iMuyYF6cu2qQ'},
]
statuses = roster.youtube_employment(payload, rows, creators)
for person in creators:
    showroom = payload['showrooms'][person['cdsid']]['dmsShowroom']
    matches = [r for r in rows if r.get('직원명') == person['name'] and r.get('전시장명') == showroom]
    print(json.dumps({'name': person['name'], 'showroom': person['showroom'], 'status': statuses[f"{person['cdsid']}:{person['name']}"], 'records': [{'role': r.get('직원권한'), 'hireDate': r.get('입사일자'), 'resignedAt': r.get('퇴사일자')} for r in matches]}, ensure_ascii=False))
spec = importlib.util.spec_from_file_location('comments', root / 'scripts/refresh-youtube-comments.py')
comments = importlib.util.module_from_spec(spec)
spec.loader.exec_module(comments)
api = comments.Api(os.environ['YOUTUBE_API_KEY'])
for person in creators[-2:]:
    result = comments.collect_channel(api, person['channelId'])
    print(json.dumps({'newComments': {person['channelId']: result}}, ensure_ascii=False))
