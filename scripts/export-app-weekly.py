"""Read-only Hey Volvo weekly aggregate export. Never download customer details."""
import os,json,re,runpy,time
from pathlib import Path
from datetime import date,timedelta,datetime
from zoneinfo import ZoneInfo
from playwright.sync_api import sync_playwright

H=runpy.run_path(str(Path(__file__).with_name('sync-sales-dms-sales.py')))
ORDER='6KR6865 6KR6870 6KR6864 6KR6873 6KR6839 6KR6871 6KR6846 6KR6845 6KR6849 6KR6833 6KR6830 6KR6857 6KR6841 6KR6836 6KR342 6KR6834 6KR6828 6KR6802 6KR6850 6KR6838 6KR6856 6KR6840 6KR6859 6KR6852 6KR6848 6KR6858 6KR6863 6KR6842 6KR6829 6KR6861 6KR6851 6KR6847 6KR6854 6KR6868 6KR6869 6KR6862 6KR6874 6KR6872 6KR6867'.split()
def norm(s):
 s=re.sub(r'[^a-z0-9]','',s.lower()).replace('cheonhaauto','cheonhaa uto'.replace(' ','')).replace('jejuisland','jeju')
 return s.replace('hmotorsbundangseohyeon','hmotorsbundang')
shops=json.loads(Path('app/data/voc-staff-analysis.json').read_text(encoding='utf-8'))['showrooms']
aliases={norm(s['dmsShowroom']):k for k,s in shops.items()}
def report(page):
 for pg in reversed(page.context.pages):
  for f in pg.frames:
   try:
    if 'Delivery 기간' in f.locator('body').inner_text(timeout=1500) and len(H['date_inputs'](f))>=2:return pg,f
   except Exception:pass
 return None
def wait_report(page):
 for _ in range(45):
  if found:=report(page):return found
  page.wait_for_timeout(1000)
 raise RuntimeError('App customer report frame not found')
def number(s):
 s=re.sub(r'[,\s명]','',s)
 if not re.fullmatch(r'\d+',s):raise RuntimeError('Non-numeric aggregate count')
 return int(s)
def aggregate(frame,allow_missing=False,allow_empty=False):
 tables=frame.locator('table').evaluate_all("ts=>ts.map(t=>Array.from(t.rows).map(r=>Array.from(r.cells).map(c=>(c.innerText||'').trim())))")
 for rows in sorted(tables,key=len):
  hi=next((i for i,r in enumerate(rows) if len(r)==4 and '지점명' in r and any('고객' in x and 'Total' in x for x in r) and '앱 가입 고객 수' in r),None)
  if hi is None:continue
  headers=rows[hi]; ni=headers.index('지점명');ti=next(i for i,x in enumerate(headers) if 'Total' in x);ai=headers.index('앱 가입 고객 수');out={};sums=None
  for r in rows[hi+1:]:
   if len(r)!=4:continue
   label=r[ni].strip()
   if label=='합계':sums={'total':number(r[ti]),'registered':number(r[ai])};continue
   if not label:continue
   key=aliases.get(norm(label))
   if not key:raise RuntimeError('Unmapped showroom aggregate label: '+label)
   if key in out:raise RuntimeError('Duplicate showroom: '+key)
   total,registered=number(r[ti]),number(r[ai])
   if registered>total:raise RuntimeError('Registered exceeds total: '+key)
   out[key]={'cdsid':key,'showroom':shops[key]['showroom'],'dealer':shops[key]['dealer'],'systemName':label,'total':total,'registered':registered}
  if not out and sums is None and allow_empty:
   empty_text=' '.join(' '.join(r) for r in rows[hi+1:])
   if re.search(r'없|no\s*(?:data|record)|not\s*found',empty_text,re.I):
    sums={'total':0,'registered':0}
   else:raise RuntimeError('Scoped empty table without explicit no-data message: '+repr(empty_text[:160]))
  if (not allow_missing and set(out)!=set(ORDER)) or sums is None:raise RuntimeError('Expected 39 showrooms plus national total; missing='+','.join(k for k in ORDER if k not in out)+'; sum_present='+str(sums is not None))
  if sum(x['total'] for x in out.values())!=sums['total'] or sum(x['registered'] for x in out.values())!=sums['registered']:raise RuntimeError('National total reconciliation failed')
  return [out[k] for k in ORDER if k in out],sums
 raise RuntimeError('Aggregate table not found')

with sync_playwright() as p:
 browser=p.chromium.launch(headless=True);page=browser.new_page()
 try:
  H['login'](page,os.environ['VOLVO_SALES_ID'],os.environ['VOLVO_SALES_PASSWORD'])
  for menu in ['Sales Funnel Management','판매관리','계약서 관리','고객 앱 가입 현황']:
   if report(page):break
   H['click_visible_text'](page,menu)
  pg,f=wait_report(page)
  # Select the visible period mode before entering the requested delivery dates.
  period=f.get_by_text('기간',exact=True)
  if period.count() and period.first.is_visible():period.first.click()
  weeks=[]
  for i in range(10):
   start=date(2026,9,27)+timedelta(days=7*i);end=start+timedelta(days=6)
   for attempt in range(3):
    try:
     pg,f=wait_report(page);inputs=H['date_inputs'](f)
     inputs[0].fill(start.isoformat());inputs[1].fill(end.isoformat())
     assert inputs[0].input_value()==start.isoformat() and inputs[1].input_value()==end.isoformat()
     H['visible_control'](f,'검색').click(timeout=20000)
     pg.wait_for_timeout(2500);pg,f=wait_report(page)
     tab=f.get_by_text('집계표',exact=True)
     if tab.count() and tab.first.is_visible():tab.first.click();pg.wait_for_timeout(700)
     rows,sums=aggregate(f,allow_missing=True)
     pg.wait_for_timeout(500);rows2,sums2=aggregate(f,allow_missing=True)
     if rows!=rows2:raise RuntimeError('Aggregate table not stable')
     missing=[k for k in ORDER if k not in {r['cdsid'] for r in rows}]
     if missing:
      print('Missing aggregate rows require individual zero verification: '+','.join(missing),flush=True)
     for key in missing:
      selects=f.locator('select');chosen=None;original=None
      for si in range(selects.count()):
       options=selects.nth(si).locator('option').evaluate_all("xs=>xs.map(x=>({label:x.textContent.trim(),value:x.value,selected:x.selected}))")
       option=next((o for o in options if aliases.get(norm(o['label']))==key),None)
       if option:
        chosen=selects.nth(si);original=next(o['value'] for o in options if o['selected']);chosen.select_option(value=option['value']);break
      if chosen is None:raise RuntimeError('Cannot verify absent showroom via branch selector: '+key)
      H['visible_control'](f,'검색').click(timeout=20000);pg.wait_for_timeout(1800);pg,f=wait_report(page)
      tab=f.get_by_text('집계표',exact=True)
      if tab.count() and tab.first.is_visible():tab.first.click();pg.wait_for_timeout(500)
      scoped,scoped_sum=aggregate(f,allow_missing=True,allow_empty=True)
      if scoped_sum!={'total':0,'registered':0} or any(x['total'] or x['registered'] for x in scoped):raise RuntimeError('Absent row not verified zero: '+key)
      rows.append({'cdsid':key,'showroom':shops[key]['showroom'],'dealer':shops[key]['dealer'],'systemName':shops[key]['dmsShowroom'],'total':0,'registered':0,'zeroVerified':'전시장 개별 조회 합계 0 확인'})
      f.locator('select').nth(si).select_option(value=original)
     if missing:
      H['visible_control'](f,'검색').click(timeout=20000);pg.wait_for_timeout(1500);pg,f=wait_report(page)
     rows=sorted(rows,key=lambda x:ORDER.index(x['cdsid']))
     if len(rows)!=39:raise RuntimeError('Incomplete week')
     dates=H['date_inputs'](f)
     if dates[0].input_value()!=start.isoformat() or dates[1].input_value()!=end.isoformat():raise RuntimeError('Date filter changed')
     weeks.append({'start':start.isoformat(),'end':end.isoformat(),'week':40+i,'rows':rows,'national':sums})
     print(f'Validated week {40+i}: 39 showrooms; totals reconciled',flush=True);break
    except Exception:
     if attempt==2:raise
     pg.wait_for_timeout(1500)
  dest=Path('private-export');dest.mkdir(exist_ok=True)
  (dest/'hey-volvo-weekly.json').write_text(json.dumps({'checkedAt':datetime.now(ZoneInfo('Asia/Seoul')).isoformat(),'source':'Sales-DMS / 고객 앱 가입 현황 / 집계표','dateBasis':'Delivery 기간 / 일요일~토요일','order':ORDER,'weeks':weeks},ensure_ascii=False,indent=2),encoding='utf-8')
 finally:browser.close()
