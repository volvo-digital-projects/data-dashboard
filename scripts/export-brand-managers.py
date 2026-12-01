"""Read-only private Brand Manager export. Never export credentials or contacts."""
import json
import os
import runpy
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo
from playwright.sync_api import sync_playwright

helpers = runpy.run_path(str(Path(__file__).with_name('sync-sales-dms-roster.py')))
with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    try:
        page = browser.new_page()
        _, frame = helpers['login_and_open_grid'](page, os.environ['VOLVO_SALES_ID'], os.environ['VOLVO_SALES_PASSWORD'])
        roles = frame.locator('#com_cd option').evaluate_all("xs => xs.map(x=>({label:x.textContent.trim(),value:x.value}))")
        selected = [r for r in roles if '브랜드' in r['label'] or 'brand' in r['label'].lower()]
        if not selected:
            raise RuntimeError('Brand Manager role not found: '+json.dumps([r['label'] for r in roles],ensure_ascii=False))
        status=frame.locator("select[name='resign_type']")
        if status.count(): status.select_option(label='재직자')
        for selector in ('#s_date','#e_date'):
            if frame.locator(selector).count(): frame.locator(selector).fill('')
        helpers['set_page_size'](page)
        records=[]
        for role in selected:
            _,frame=helpers['wait_for_grid'](page)
            frame.locator('#com_cd').select_option(value=role['value'])
            frame.locator('#search').click()
            page.wait_for_timeout(1000)
            _,frame=helpers['wait_for_grid'](page)
            raw=helpers['table_rows'](frame,role['label'])
            if len(raw)>=500: raise RuntimeError('Pagination required; refusing incomplete export')
            for row in raw:
                safe={k:v for k,v in row.items() if k in {'전시장명','전시장','직원명','직원권한','직급','퇴사일자'} or any(t in k for t in ('근무','주중','주말'))}
                records.append(safe)
        out=Path('private-export');out.mkdir(exist_ok=True)
        (out/'brand-managers.json').write_text(json.dumps({'checkedAt':datetime.now(ZoneInfo('Asia/Seoul')).isoformat(),'source':'Sales-DMS 직원등록 / 재직자','roles':[r['label'] for r in selected],'records':records},ensure_ascii=False,indent=2),encoding='utf-8')
        print(f'Private export complete: {len(records)} records; {len(selected)} roles. No credentials exported.')
    finally:
        browser.close()
