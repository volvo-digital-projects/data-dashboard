import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
const read = name => JSON.parse(readFileSync(new URL(`../app/data/${name}.json`,import.meta.url),'utf8'));
const data=read('youtube-creators');

test('NEW compares any +1 YouTube metric against the last successful update', async()=>{
 const ts = await import('typescript');
 const source=readFileSync(new URL('../app/youtube-update.ts',import.meta.url),'utf8');
 const js=ts.default.transpileModule(source,{compilerOptions:{module:ts.default.ModuleKind.ESNext}}).outputText;
 const {hasYouTubeIncrease}=await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
 const previous={subscribers:10,totalViews:100,videoCount:2,averageViews:50,long:{count:1,averageViews:60},short:{count:1,averageViews:40}};
 assert.equal(hasYouTubeIncrease(previous),false);
 assert.equal(hasYouTubeIncrease({...previous,previousMetrics:previous}),false);
 for(const metric of ['subscribers','totalViews','videoCount','averageViews']) {
  assert.equal(hasYouTubeIncrease({...previous,[metric]:previous[metric]+1,previousMetrics:previous}),true);
  assert.equal(hasYouTubeIncrease({...previous,[metric]:previous[metric]-1,previousMetrics:previous}),false);
 }
 assert.equal(hasYouTubeIncrease({...previous,long:{count:2,averageViews:60},previousMetrics:previous}),true);
 assert.equal(hasYouTubeIncrease({...previous,averageViews:null,previousMetrics:{...previous,averageViews:null}}),false);
 const shared={...previous,sharedVideos:[{names:['A'],kind:'long',views:10},{names:['B'],kind:'short',views:20}]};
 const current={...shared,sharedVideos:[{names:['A'],kind:'long',views:11},{names:['B'],kind:'short',views:20}],previousMetrics:shared};
 assert.equal(hasYouTubeIncrease(current,'A'),true);
 assert.equal(hasYouTubeIncrease(current,'B'),false);
 const css=readFileSync(new URL('../app/youtube-performance.css',import.meta.url),'utf8');
 assert.match(css,/\.yt-format-new/);
 assert.match(css,/background:#d92332;color:#fff/);
 assert.match(css,/\.yt-format-metric\{position:relative\}/);
 assert.match(css,/\.yt-format-new\{position:absolute;left:8px;top:8px;/);
 assert.ok(!css.includes('right:calc(100% + 3px)'));
 assert.ok(!css.includes('tr[data-youtube-new='));
 assert.equal(hasYouTubeIncrease(current,'A','long'),true);
 assert.equal(hasYouTubeIncrease(current,'A','short'),false);
 assert.equal(hasYouTubeIncrease({...previous,subscribers:11,previousMetrics:previous},undefined,'long'),false);
 assert.equal(hasYouTubeIncrease({...previous,short:{count:2,averageViews:40},previousMetrics:previous},undefined,'short'),true);
 const ui=readFileSync(new URL('../app/YouTubePerformance.tsx',import.meta.url),'utf8');
 assert.ok(ui.includes('{newLong && <span className="yt-format-new"'));
 assert.ok(ui.includes('{newShort && <span className="yt-format-new"'));
});

test('Comment panels toggle below the selected creator row without covering it',()=>{
 const source=readFileSync(new URL('../app/YouTubePerformance.tsx',import.meta.url),'utf8');
 assert.ok(source.includes('setDetailOpen(!(detailOpen && selected?.name===name))'));
 assert.equal((source.match(/toggleComments\(person\.name\)/g)??[]).length,3);
 assert.ok(source.includes('<tr className="yt-inline-detail"><td colSpan={11}>'));
 assert.ok(source.includes('data-comment-selected='));
 assert.ok(source.includes('scroller.scrollBy'));
 assert.ok(!source.includes('has-comment-detail'));
});

test('Comment result buttons use an underlined clickable label',()=>{
 const source=readFileSync(new URL('../app/YouTubePerformance.tsx',import.meta.url),'utf8');
 const css=readFileSync(new URL('../app/youtube-performance.css',import.meta.url),'utf8');
 assert.ok(source.includes('<small>댓글분석 결과</small></button>'));
 assert.match(css,/\.yt-cell-comments button small\{text-decoration:underline;text-underline-offset:2px/);
});

test('Monthly sales header has no slash before the cumulative unit',()=>{
 const source=readFileSync(new URL('../app/YouTubePerformance.tsx',import.meta.url),'utf8');
 assert.ok(source.includes('26년 월평균 판매<small>누적 · 대</small>'));
 assert.ok(!source.includes('<small>/ 누적 · 대</small>'));
});

test('Dealer filter labels show the requested dealer abbreviations',()=>{
 const source=readFileSync(new URL('../app/YouTubePerformance.tsx',import.meta.url),'utf8');
 for(const [name,code] of Object.entries({코오롱:'KA',아주:'AJ',천하:'CA',에이치:'HM',태영:'TY',아이언:'IR',아이비:'IV'})){
  assert.ok(source.includes(`${name}:"${code}"`));
 }
 assert.ok(source.includes('<span>{name}({dealerCodes[name]})</span>'));
});

test('Comment reaction headings share matching font-sized SVG faces',()=>{
 const source=readFileSync(new URL('../app/YouTubeCommentAnalysis.tsx',import.meta.url),'utf8');
 const css=readFileSync(new URL('../app/youtube-performance.css',import.meta.url),'utf8');
 assert.match(source,/긍정 반응<ReactionFace positive=\{true\}/);
 assert.match(source,/부정 반응<ReactionFace positive=\{false\}/);
 assert.match(source,/stroke="currentColor"/);
 assert.match(source,/aria-hidden="true"/);
 assert.match(css,/\.yt-reaction-face\{width:calc\(1em \+ 2px\);height:calc\(1em \+ 2px\);flex-shrink:0\}/);
});

test('YouTube staff badges use HM for H Motors',()=>{
 const source=readFileSync(new URL('../app/YouTubePerformance.tsx',import.meta.url),'utf8');
 assert.match(source,/에이치:"HM"/);
 assert.doesNotMatch(source,/에이치:"H"/);
});

test('YouTube comment counts and channel labels share the right cell edge',()=>{
 const css=readFileSync(new URL('../app/youtube-performance.css',import.meta.url),'utf8');
 assert.match(css,/\.yt-cell-comments button\{[^}]*width:100%;text-align:right/);
});

test('Reviewed channels have evidence-backed summaries and new channels remain pending',()=>{
 const editorial=read('youtube-comment-editorial');
 assert.ok(Number.isFinite(Date.parse(editorial.reviewedAt)));
 const pending=editorial.pendingChannels ?? [];
 assert.deepEqual([...Object.keys(editorial.channels),...pending].sort(), data.channels.map(channel=>channel.id).sort());
 assert.ok(pending.every(id=>!editorial.channels[id]));
 for(const review of Object.values(editorial.channels)){
  assert.ok(review.overall.length>10 && review.overall.length<=65);
  assert.ok(!Object.hasOwn(review,'opinion'));
  for(const reactions of [review.positive,review.negative]){
   assert.ok(reactions.length>0 && reactions.length<=4);
   assert.ok(reactions.every(text=>typeof text==='string'&&text.length>5&&text.length<=45));
  }
 }
 const component=readFileSync(new URL('../app/YouTubeCommentAnalysis.tsx',import.meta.url),'utf8');
 for(const label of ['긍정 반응','부정 반응']) assert.ok(component.includes(label));
 assert.doesNotMatch(component, /채널 총평|내 의견|review\.opinion|<a\b|<button\b|<details\b|댓글 원문|원문 확인|자동 키워드|직원 능력 판정/);
});

test('Negative summaries require text-review evidence and never inherit keyword verdicts',()=>{
 const editorial=read('youtube-comment-editorial');
 assert.ok(Number.isFinite(Date.parse(editorial.negativeReview.sourceCheckedAt)));
 assert.equal(editorial.negativeReview.sourceRunId,38835431607);
 assert.equal(editorial.negativeReview.sourceViewerCommentCount,2597);
 for(const review of Object.values(editorial.channels)){
  const evidence=review.negativeEvidence;
  assert.ok(Array.isArray(evidence));
  for(const summary of review.negative){
   if(summary==='명확히 확인된 부정 반응 없음'){
    assert.equal(evidence.length,0);
    continue;
   }
   const source=evidence.find(item=>item.summary===summary);
   assert.ok(source,summary);
   assert.ok(source.sourceIndexes.length>0);
   assert.equal(source.sourceIndexes.length,source.sourceSha256.length);
   assert.ok(source.sourceSha256.every(hash=>/^[a-f0-9]{64}$/.test(hash)));
  }
 }
 const component=readFileSync(new URL('../app/YouTubeCommentAnalysis.tsx',import.meta.url),'utf8');
 assert.match(component,/const verifiedNegative = review\.negative\.filter/);
 assert.match(component,/evidence\.summary === text/);
 assert.match(component,/negative\.map/);
});

test('YouTube roster joins official photos, DMS sales and VOC by showroom and name',()=>{
 const photos=read('staff-profile-photos').showrooms;
 const sales=read('sales-activity-analysis').showrooms;
 const voc=read('voc-staff-analysis').showrooms;
 assert.equal(data.creators.length,19);
 assert.equal(new Set(data.creators.map(p=>`${p.cdsid}:${p.name}`)).size,19);
 for(const p of data.creators){
  const image=photos[p.cdsid]?.employees[p.name]?.image ?? (p.gender==='여성'?'/staff-profiles/female-human-silhouette.png':'/staff-profiles/neutral-human-silhouette.png');
  assert.ok(image, p.name);
  assert.ok(existsSync(new URL(`../public${image}`,import.meta.url)),p.name);
  assert.ok((sales[p.cdsid]?.staff.filter(s=>s.name===p.name).length ?? 0)<=1,'DMS sales showroom/name join must be unambiguous');
  // VOC contains only the current DMS roster; reviewed creators may no longer
  // have a matching entry. Missing history must not be joined across showrooms.
  assert.ok(voc[p.cdsid].employees.filter(s=>s.name===p.name).length<=1,'VOC showroom/name join must be unambiguous');
  assert.ok(['남성','여성','미확인'].includes(p.gender));
  assert.ok(data.channels.some(c=>c.id===p.channelId));
 }
});
test('YouTube roster and channel URLs include the supplied 2026-11-06 replacement',()=>{
 const actual=data.creators.map(p=>[p.dealer,p.showroom,p.name,p.gender,data.channels.find(c=>c.id===p.channelId)?.url]);
 assert.deepEqual(actual.slice(0,17),[
  ['코오롱','서수원','이정훈','남성','https://www.youtube.com/@%EB%B3%BC%EB%B3%B4%EC%99%95%EC%9E%90%EC%9D%B4%EC%A0%95%ED%9B%88'],
  ['코오롱','분당판교','나수연','여성','https://www.youtube.com/@volvo_nasubari'],
  ['코오롱','분당판교','조선별','여성','https://www.youtube.com/@%EB%B3%BC%EB%B3%B4%EB%9F%AC%EA%B0%80%EC%9E%90-g8p'],
  ['코오롱','서초','이규환','남성','https://www.youtube.com/@%EC%9D%B4%EA%B7%9C%ED%99%98-volkyou'],
  ['코오롱','송파','김정호','남성','https://www.youtube.com/@%EB%B3%BC%EB%B3%B4%EA%B9%80%EB%8C%80%EB%A6%AC'],
  ['코오롱','하남','곽지명','여성','https://www.youtube.com/@%EB%B3%BC%EB%B3%B4%EB%9F%AC%EA%B0%80%EC%9E%90-g8p'],
  ['에이치','분당','진주현','남성','https://www.youtube.com/@%EB%B3%BC%EB%B3%B4%EB%B9%85%EB%A7%A8'],
  ['아주','안양','신수경','여성','https://www.youtube.com/@%EB%B3%BC%EB%B3%B4%EA%B3%B5%EC%A3%BC-%EC%8B%A0%EC%88%98%EA%B2%BD%ED%8C%80%EC%9E%A5'],
  ['아주','고양','송민경','여성','https://www.youtube.com/@%EB%B3%BC%EB%B3%B4%EC%86%A1%EB%AF%BC%EA%B2%BD'],
  ['아주','목동','신승희','남성','https://www.youtube.com/@volvogodseunghee'],
  ['아주','목동','박형진','남성','https://www.youtube.com/@%EB%B3%BC%EB%B3%B4PARK'],
  ['천하','용산','박준수','남성','https://www.youtube.com/@volvodesk'],
  ['천하','용산','김명준','남성','https://www.youtube.com/@volvo_kmj'],
  ['천하','동대문','정지윤','여성','https://www.youtube.com/@jjy1220'],
  ['아이언','창원','이유성','남성','https://www.youtube.com/@volvo_91ys'],
  ['아이비','전주','배정우','남성','https://www.youtube.com/@baetzby'],
  ['천하','의정부','김민석','남성','https://www.youtube.com/@%EB%B3%BC%EB%B3%B4%EA%B9%80%EB%AF%BC%EC%84%9D'],
 ]);
});
test('YouTube shared channel is counted once and every video is attributed from reviewed evidence',()=>{
 assert.equal(data.channels.length,18);
 assert.equal(new Set(data.channels.map(c=>c.id)).size,18);
 const pair=data.creators.filter(p=>['조선별','곽지명'].includes(p.name));
 assert.equal(pair[0].channelId,pair[1].channelId);
 const channel=data.channels.find(c=>c.id===pair[0].channelId);
 assert.ok(channel.videoScopeExcludeIds.includes('6u1rmo0xfCQ'));
 assert.ok(!channel.scopeVideoIds.includes('6u1rmo0xfCQ'));
 assert.equal(channel.sharedVideos.length,channel.videoCount);
 const expected=new Map([
  ['zh-E_v-PXFE','곽지명'],['IXy0Iu6kAEI','조선별'],['9O5QGxCcuEw','조선별'],['YxShHQUP5q0','곽지명'],
  ['y2Ak71FfQRU','조선별'],['xKmkfdqbBqs','곽지명'],['cfEB7f4Fe3c','조선별'],['kR3dQMIDRxk','조선별'],
  ['jja3vjYEQ0E','조선별'],['8hSlC0LSlt4','곽지명'],['x_oF8Bf44Us','곽지명'],['OlOHk3EyUL8','조선별'],['P7m_VoT_920','곽지명'],
  ['9oqQx4AptXw','조선별'],['Tctur3oMOXQ','조선별'],['UU1TqzUNSCQ','조선별'],['DVYAR2_3GSo','조선별'],
 ]);
 assert.ok(channel.videoCount>0);
 for(const video of channel.sharedVideos)assert.deepEqual(video.names,[expected.get(video.id)],video.id);
 const counts=channel.sharedVideos.reduce((result,video)=>{result[video.names[0]][video.kind]++;return result;},{조선별:{long:0,short:0},곽지명:{long:0,short:0}});
 for(const name of ['조선별','곽지명'])for(const kind of ['long','short'])assert.ok(counts[name][kind]>0,`${name} ${kind}`);
 for(const v of channel.sharedVideos)for(const name of v.names)assert.ok(pair.some(p=>p.name===name));
 for(const c of data.channels){
  assert.equal(c.long.count+c.short.count,c.videoCount);
  assert.equal(c.long.viewsSample+c.short.viewsSample,c.viewsSample);
  assert.equal(c.viewsSample,c.videoCount);
  assert.ok(c.availableCommentVideos<=c.sampledVideos);
  for(const n of [c.subscribers,c.averageViews,c.totalViews])assert.ok(n===null||Number.isFinite(n)&&n>=0);
 }
});
test('Dealer and gender distribution reconcile to the supplied roster',()=>{
 const counts={};for(const p of data.creators)counts[p.dealer]=(counts[p.dealer]??0)+1;
 assert.deepEqual(counts,{'코오롱':6,'에이치':1,'아주':6,'천하':4,'아이언':1,'아이비':1});
 assert.equal(data.creators.filter(p=>p.gender==='남성').length,11);
 assert.equal(data.creators.filter(p=>p.gender==='여성').length,6);
 assert.equal(data.creators.filter(p=>p.gender==='미확인').length,2);
});
test('Every YouTube channel publishes only the reviewed Volvo automotive scope',()=>{
 for(const channel of data.channels){
  assert.equal(channel.videoBrandFilter,'volvo',channel.title);
  assert.equal(channel.videoContentFilter,'automotive',channel.title);
  assert.equal(channel.scopeVideoIds.length,channel.videoCount,channel.title);
  assert.equal(new Set(channel.scopeVideoIds).size,channel.videoCount,channel.title);
  assert.equal(channel.long.count+channel.short.count,channel.videoCount,channel.title);
 }
});
test('Bae Jeong-woo replaces Kim Yeso and excludes other-brand videos',()=>{
 assert.ok(!data.creators.some(person=>person.name==='김예소'));
 const person=data.creators.find(person=>person.name==='배정우');
 const channel=data.channels.find(channel=>channel.id===person.channelId);
 assert.equal(channel.videoBrandFilter,'volvo');
 assert.equal(channel.scopeVideoIds.length,channel.videoCount);
 assert.ok(channel.videoCount>0);
 assert.equal(channel.long.count+channel.short.count,channel.videoCount);
 assert.ok(channel.totalViews>=0);
 assert.ok(Math.abs(channel.averageViews-(channel.totalViews/channel.videoCount))<=1);
});
test('Lee Yu-seong mixed channel excludes BMW, food and lifestyle videos',()=>{
 const person=data.creators.find(person=>person.name==='이유성');
 const channel=data.channels.find(channel=>channel.id===person.channelId);
 assert.equal(channel.videoBrandFilter,'volvo');
 assert.equal(channel.videoContentFilter,'automotive');
 assert.equal(channel.scopeVideoIds.length,channel.videoCount);
 assert.equal(channel.long.count+channel.short.count,channel.videoCount);
 assert.ok(channel.videoCount>0);
 assert.ok(channel.totalViews>=0);
});
test('Jeong Ji-yoon channel counts Volvo-identifying videos only',()=>{
 const person=data.creators.find(person=>person.name==='정지윤');
 const channel=data.channels.find(channel=>channel.id===person.channelId);
 assert.equal(channel.videoBrandFilter,'volvo');
 assert.equal(channel.scopeVideoIds.length,channel.videoCount);
 assert.equal(channel.long.count+channel.short.count,channel.videoCount);
 assert.ok(channel.videoCount>0);
 assert.ok(channel.totalViews>=0);
});
test('Kim Myeong-jun channel counts Volvo automotive videos only',()=>{
 const person=data.creators.find(person=>person.name==='김명준'&&person.cdsid==='6KR6839');
 const channel=data.channels.find(channel=>channel.id===person.channelId);
 assert.equal(channel.url,'https://www.youtube.com/@volvo_kmj');
 assert.equal(channel.videoBrandFilter,'volvo');
 assert.equal(channel.videoContentFilter,'automotive');
 assert.equal(channel.scopeVideoIds.length,channel.videoCount);
 assert.equal(channel.long.count+channel.short.count,channel.videoCount);
 assert.ok(channel.videoCount>0);
 assert.ok(channel.totalViews>=0);
});
test('Per-channel subscriber changes share the previous-day final close baseline',()=>{
 if(!data.dailyClose.checkedAt){
  assert.equal(data.dailyClose.subscribers,null);
  assert.equal(data.dailyClose.videos,null);
  assert.deepEqual(data.dailyClose.channelSubscribers,{});
  return;
 }
 const baselineIds=Object.keys(data.dailyClose.channelSubscribers);
 assert.ok(baselineIds.length<=data.channels.length);
 assert.equal(new Set(baselineIds).size,baselineIds.length);
 assert.ok(baselineIds.every(id=>data.channels.some(c=>c.id===id)));
 assert.equal(Object.values(data.dailyClose.channelSubscribers).reduce((sum,value)=>sum+value,0),data.dailyClose.subscribers);
 const baselineChannels=data.channels.filter(channel=>Number.isFinite(data.dailyClose.channelSubscribers[channel.id]));
 const totalDelta=baselineChannels.reduce((sum,channel)=>sum+channel.subscribers-data.dailyClose.channelSubscribers[channel.id],0);
 const uniqueCreatorDelta=data.creators.reduce((state,person)=>{
  if(state.seen.has(person.channelId))return state;
  if(!Number.isFinite(data.dailyClose.channelSubscribers[person.channelId]))return state;
  state.seen.add(person.channelId);
  const channel=data.channels.find(channel=>channel.id===person.channelId);
  state.total+=channel.subscribers-data.dailyClose.channelSubscribers[channel.id];
  return state;
 },{seen:new Set(),total:0}).total;
 assert.equal(uniqueCreatorDelta,totalDelta);
});
test('Curated comments retain evidence links without raw author identities or ability scores',()=>{
 for(const item of data.evidence){
  assert.ok(data.creators.some(p=>p.name===item.name));
  const url=new URL(item.url);
  assert.equal(url.hostname,'www.youtube.com');
  assert.equal(url.searchParams.get('v'),item.videoId);
  assert.equal(url.searchParams.get('lc'),item.commentId);
  assert.ok(['positive','suggestion'].includes(item.kind));
  assert.equal(item.author,undefined);
  assert.equal(item.score,undefined);
 }
});

test('Bae comment review uses only Volvo video evidence without invented sentiment',()=>{
 const id='UCTET6Q4mF4cSL1SGXmyQU0Q';
 const channel=data.channels.find(c=>c.id===id);
 const comments=read('youtube-comments').channels[id];
 assert.equal(comments.status,'complete');
 assert.ok(comments.entries.every(e=>channel.scopeVideoIds.includes(e.videoId)));
 assert.ok(channel.videoScopeExcludeIds.every(id=>!channel.scopeVideoIds.includes(id)));
 const review=read('youtube-comment-editorial').channels[id];
 assert.equal(review.sourceRunId,42171356073);
 assert.equal(review.sourceViewerCommentCount,2);
 assert.deepEqual(review.negative,['명확히 확인된 부정 반응 없음']);
 assert.deepEqual(review.negativeEvidence,[]);
 assert.match(review.positive[0],/근거 부족/);
});
