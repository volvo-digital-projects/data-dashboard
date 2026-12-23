"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import data from "./data/youtube-creators.json";
import salesData from "./data/sales-activity-analysis.json";
import vocData from "./data/voc-staff-analysis.json";
import certificationData from "./data/staff-certifications.json";
import staffProfilePhotos from "./data/staff-profile-photos.json";
import YouTubeCommentAnalysis, { commentData } from "./YouTubeCommentAnalysis";
import "./youtube-performance.css";
import { hasYouTubeIncrease } from "./youtube-update";

type Sales = { staff: { name: string; deliveredSales: number; monthlyDeliveredSales: number[] }[] };
type Voc = { employees: { name: string; role: string; jobTitle?: string; years: Record<string, {responses: number; scoreSum: number}> }[] };
const sales = salesData.showrooms as Record<string, Sales>;
const voc = vocData.showrooms as Record<string, Voc>;
const silhouetteForGender = (gender: string) => gender === "여성"
  ? "/staff-profiles/female-human-silhouette.png"
  : "/staff-profiles/neutral-human-silhouette.png";
const profilePhotos = staffProfilePhotos.showrooms as Record<string, { employees: Record<string, { image: string }> }>;
const dealers = ["코오롱", "아주", "에이치", "천하", "아이언", "태영", "아이비"];
const dealerCodes: Record<string, string> = {에이치:"HM", 천하:"CA", 아주:"AJ", 코오롱:"KA", 아이비:"IV", 아이언:"IR", 태영:"TY"};
type SharedVideo = { id: string; title: string; kind: string; views: number; names: string[]; basis: string };
const assignedVideoSummary = (videos: SharedVideo[]) => ({
  count: videos.length,
  viewsSample: videos.length,
  averageViews: videos.length ? Math.round(videos.reduce((sum, video) => sum + video.views, 0) / videos.length) : null,
});
const channelMetricsForCreator = (channel: (typeof data.channels)[number], name: string, shared: boolean) => {
  if (!shared) return channel;
  const assigned = (channel.sharedVideos as SharedVideo[]).filter(video => video.names.includes(name));
  const totalViews = assigned.reduce((sum, video) => sum + video.views, 0);
  return {
    ...channel,
    videoCount: assigned.length,
    viewsSample: assigned.length,
    totalViews,
    averageViews: assigned.length ? Math.round(totalViews / assigned.length) : null,
    long: assignedVideoSummary(assigned.filter(video => video.kind === "long")),
    short: assignedVideoSummary(assigned.filter(video => video.kind === "short")),
  };
};
const employment = (vocData as unknown as { youtubeEmployment?: Record<string, string> }).youtubeEmployment ?? {};
const visibleRoster = data.creators.filter(person => employment[`${person.cdsid}:${person.name}`] !== "retired");
const creators = visibleRoster.map(person => {
  const channel = data.channels.find(channel => channel.id === person.channelId)!;
  const shared = data.creators.filter(staff => staff.channelId === person.channelId).length > 1;
  const staff = sales[person.cdsid]?.staff.filter(staff => staff.name === person.name);
  // Require an unambiguous name + showroom join. Missing data is not zero.
  const result = staff?.length === 1 ? staff[0] : undefined;
  const history = voc[person.cdsid]?.employees.find(staff => staff.name === person.name)?.years;
  const survey = Object.values(history ?? {}).reduce((sum, year) => ({responses: sum.responses + year.responses, scoreSum: sum.scoreSum + year.scoreSum}), {responses:0, scoreSum:0});
  const nameCount = Object.values(sales).flatMap(showroom => showroom.staff).filter(staff => staff.name === person.name).length;
  const certifications = ["Grand", "Advanced", "Certified"].map(level => certificationData.records.filter(record => record.name === person.name && (nameCount === 1 || record.showroom === person.showroom) && record.level === level).length);
  const profileImage = profilePhotos[person.cdsid]?.employees[person.name]?.image;
  const displayImage = profileImage
    ? `${profileImage.replace(/\.webp$/, ".silhouette.webp")}?portrait=${staffProfilePhotos.updatedAt}`
    : silhouetteForGender(person.gender);

  const rosterEmployee = voc[person.cdsid]?.employees.find(employee => employee.name === person.name);
  const isTeamLeader = rosterEmployee?.role === "영업팀장" || rosterEmployee?.jobTitle === "팀장";
  return {...person, channel: channelMetricsForCreator(channel, person.name, shared), image: displayImage, originalImage: profileImage ? `${profileImage}?portrait=${staffProfilePhotos.updatedAt}` : undefined, hasProfilePhoto: Boolean(profileImage),
    delivered: result?.deliveredSales ?? null,
    monthly: result?.monthlyDeliveredSales.length ? result.deliveredSales / result.monthlyDeliveredSales.length : null,
    months: result?.monthlyDeliveredSales ?? [], responses: survey?.responses ?? 0,
    score: survey?.responses ? survey.scoreSum / survey.responses : null,
    hireDate: voc[person.cdsid]?.employees.find(employee => employee.name === person.name)?.hireDate,
    certifications, shared, isTeamLeader,
  };
});
const dealerCounts = Object.fromEntries(dealers.map(name => [name, creators.filter(person => person.dealer === name).length])) as Record<string, number>;
const rankedDealers = [...dealers].sort((a, b) => dealerCounts[b] - dealerCounts[a] || dealers.indexOf(a) - dealers.indexOf(b));
const subscriberChangeOwnerByChannel = new Map<string, string>();
for (const person of visibleRoster) {
  if (!subscriberChangeOwnerByChannel.has(person.channelId)) {
    subscriberChangeOwnerByChannel.set(person.channelId, person.name);
  }
}
const number = (value: number | null) => value === null ? "—" : value.toLocaleString("ko-KR");
const decimal = (value: number | null) => value === null ? "—" : value.toFixed(1);
const changeRate = (current: number, previous: number) => {
  const rate = Math.abs(current - previous) / previous * 100;
  return `${rate > 0 && rate < .1 ? rate.toFixed(2) : rate.toFixed(1)}%`;
};
const subscriberChange = (current: number | null, previous: number | null) => {
  if (current === null || previous === null || previous === 0) return { direction: "—", count: "", rate: "" };
  const difference = current - previous;
  return {
    direction: difference > 0 ? "▲" : difference < 0 ? "▼" : "―",
    count: `${Math.abs(difference).toLocaleString("ko-KR")}명`,
    rate: changeRate(current, previous),
  };
};
const subscriberChangeTone = (current: number | null, previous: number | null) => current === null || previous === null || current === previous ? "neutral" : current > previous ? "positive" : "negative";
const formatDates = (value: string) => value.replace(/(\d{4})[-.]\s*(\d{1,2})[-.]\s*(\d{1,2})\.?/g, (_, year, month, day) => `${year}.${month.padStart(2,"0")}.${day.padStart(2,"0")}`);
const formatCompactDate = (value: string | undefined) => {
  if (!value) return "—";
  const match = value.match(/(\d{4})[-.]\s*(\d{1,2})[-.]\s*(\d{1,2})/);
  return match ? `${match[1].slice(2)}${match[2].padStart(2,"0")}${match[3].padStart(2,"0")}` : value;
};
const activeChannelIds = new Set(visibleRoster.map(person => person.channelId));
const activeChannels = data.channels.filter(channel => activeChannelIds.has(channel.id));
const sumSubscribers = activeChannels.reduce((sum, channel) => sum + (channel.subscribers ?? 0), 0);
const videoTotal = activeChannels.reduce((sum, channel) => sum + channel.long.count + channel.short.count, 0);
const male = creators.filter(person=>person.gender === "남성").length;
const female = creators.filter(person=>person.gender === "여성").length;
const lastChannelUpdate = new Date(data.lastSuccessfulRefreshAt);
const updateLabel = formatDates(new Intl.DateTimeFormat("sv-SE", {timeZone:"Asia/Seoul", year:"numeric", month:"2-digit", day:"2-digit", hour:"2-digit", minute:"2-digit", hour12:false}).format(lastChannelUpdate));
const kstDate = () => new Intl.DateTimeFormat("sv-SE", {timeZone:"Asia/Seoul", year:"numeric", month:"2-digit", day:"2-digit"}).format(new Date());
const changeLabel = (current:number, previous:number|null, unit:string) => previous === null ? "마감 기록 없음" : `${current > previous ? "▲" : current < previous ? "▼" : "―"} ${Math.abs(current-previous).toLocaleString("ko-KR")}${unit} · ${previous === 0 ? (current === 0 ? "0.0%" : "비율 —") : changeRate(current, previous)}`;

function GenderDonut() {
  const total = creators.length;
  const maleShare = total ? male / total : 0;
  const femaleShare = total ? female / total : 0;
  const unconfirmed = total - male - female;
  return <svg className="yt-gender-donut" viewBox={`0 0 220 ${unconfirmed ? 90 : 76}`} role="img" aria-label={`전체 ${total}명, 남성 ${male}명 ${(maleShare*100).toFixed(1)}%, 여성 ${female}명 ${(femaleShare*100).toFixed(1)}%, 미확인 ${unconfirmed}명`}>
    <defs>
      <linearGradient id="yt-gender-blue" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#78b7ca"/><stop offset="1" stopColor="#216985"/></linearGradient>
      <linearGradient id="yt-gender-orange" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#f5af79"/><stop offset="1" stopColor="#ec734a"/></linearGradient>
      <mask id="yt-gender-reveal"><circle className="yt-donut-reveal" cx="110" cy="38" r="24" pathLength="100" fill="none" stroke="white" strokeWidth="12" transform="rotate(-90 110 38)"/></mask>
    </defs>
    <g mask="url(#yt-gender-reveal)">
      <circle cx="110" cy="38" r="24" fill="none" stroke="#b7c1c5" strokeWidth="10"/>
      <circle cx="110" cy="38" r="24" pathLength="100" fill="none" stroke="url(#yt-gender-orange)" strokeWidth="10" strokeDasharray={`${femaleShare*100} 100`} strokeDashoffset={-maleShare*100} transform="rotate(-90 110 38)"/>
      <circle cx="110" cy="38" r="24" pathLength="100" fill="none" stroke="url(#yt-gender-blue)" strokeWidth="10" strokeDasharray={`${maleShare*100} 100`} transform="rotate(-90 110 38)"/>
    </g>
    <text x="110" y="34" textAnchor="middle" className="yt-donut-caption">전체</text>
    <text x="110" y="47" textAnchor="middle" className="yt-donut-total">{total}명</text>
    {[{label:"여성",count:female,angle:maleShare*Math.PI*2+femaleShare*Math.PI-Math.PI/2,left:true,color:"#c7764c"},{label:"남성",count:male,angle:maleShare*Math.PI-Math.PI/2,left:false,color:"#287a9d"}].map(item=>{
      const x=110+29*Math.cos(item.angle), y=38+29*Math.sin(item.angle);
      const bendX=110+35*Math.cos(item.angle), bendY=38+35*Math.sin(item.angle);
      const endX=item.left?60:160;
      const iconX = item.left ? endX - 20 : endX;
      const iconY = bendY - 24;
      return <g key={item.label} fill={item.color}><polyline points={`${x},${y} ${bendX},${bendY} ${endX},${bendY}`} fill="none" stroke={item.color} strokeWidth=".8"/><rect className="yt-donut-gender-frame" x={iconX} y={iconY} width="20" height="20" rx="4"/><text className="yt-donut-gender-icon" x={iconX+10} y={iconY+10} textAnchor="middle" dominantBaseline="central">{item.label === "여성" ? "♀" : "♂"}</text><text x={endX} y={bendY+10} textAnchor={item.left?"end":"start"} className="yt-donut-value">{item.count}명 · {(total ? item.count/total*100 : 0).toFixed(1)}%</text></g>;
    })}
    {unconfirmed > 0 && <text x="110" y="85" textAnchor="middle" className="yt-donut-caption">성별 미확인 {unconfirmed}명</text>}
  </svg>;
}

export default function YouTubePerformance({ showOriginalPortraits = false }: { showOriginalPortraits?: boolean } = {}) {
  const [dealer, setDealer] = useState("전체");
  const [selectedName, setSelectedName] = useState("신수경");
  const [entered, setEntered] = useState(false);
  const [sort, setSort] = useState("subscribers");
  const [detailOpen, setDetailOpen] = useState(false);
  const root = useRef<HTMLElement>(null);
  const previousDailyClose = (data as typeof data & { previousDailyClose?: typeof data.dailyClose }).previousDailyClose;
  const dailyClose = [data.dailyClose, previousDailyClose].find(close => close?.date === kstDate()) ?? null;
  const priorSubscribers = dailyClose && activeChannels.every(channel => dailyClose.channelSubscribers[channel.id] !== undefined)
    ? activeChannels.reduce((sum, channel) => sum + dailyClose.channelSubscribers[channel.id], 0) : null;
  const channelVideoClose = (dailyClose as unknown as {channelVideos?: Record<string, number>} | null)?.channelVideos;
  const priorVideos = channelVideoClose && activeChannels.every(channel => channelVideoClose[channel.id] !== undefined)
    ? activeChannels.reduce((sum, channel) => sum + channelVideoClose[channel.id], 0)
    : activeChannels.length === data.channels.length ? dailyClose?.videos ?? null : null;
  const visible = creators.filter(person=>(dealer === "전체" || person.dealer === dealer)).sort((a,b)=>{
    if (sort === "subscribers") return (b.channel.subscribers ?? -1) - (a.channel.subscribers ?? -1);
    if (sort === "views") return (b.channel.averageViews ?? -1) - (a.channel.averageViews ?? -1);
    if (sort === "sales") return (b.monthly ?? -1) - (a.monthly ?? -1);
    if (sort === "voc") return (b.score ?? -1) - (a.score ?? -1);
    return dealers.indexOf(a.dealer)-dealers.indexOf(b.dealer);
  });
  const selected = visible.find(person=>person.name === selectedName) ?? visible[0];
  const toggleComments = (name:string) => {
    setSelectedName(name);
    setDetailOpen(!(detailOpen && selected?.name===name));
  };
  useEffect(()=> {
    if (!root.current || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(entries=>{
      if(entries.some(entry=>entry.isIntersecting)) {setEntered(true); observer.disconnect();}
    }, {threshold: 0.04});
    observer.observe(root.current);
    return ()=>observer.disconnect();
  }, []);

  useEffect(() => {
    const section = root.current;
    const scroller = section?.closest<HTMLElement>(".dealer-analysis-scroll");
    if (!section || !scroller) return;
    const resize = () => section.style.setProperty("--yt-available", `${scroller.clientHeight}px`);
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(scroller);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!detailOpen) return;
    const frame = requestAnimationFrame(() => {
      const row=root.current?.querySelector<HTMLElement>('[data-comment-selected="true"]');
      const scroller=root.current?.closest<HTMLElement>(".dealer-analysis-scroll");
      const panel=root.current?.querySelector<HTMLElement>("#yt-channel-detail");
      if (!row || !scroller || !panel) return;
      const bounds=scroller.getBoundingClientRect(), anchor=row.getBoundingClientRect();
      if (anchor.top<bounds.top+12 || panel.getBoundingClientRect().bottom>bounds.bottom-12) {
        const scale=bounds.height/scroller.offsetHeight || 1;
        scroller.scrollBy({top:(anchor.top-bounds.top-12)/scale,behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [detailOpen, selected?.name]);
  return <section ref={root} className={`youtube-performance yt-compact ${entered ? "has-entered" : ""}`} aria-labelledby="yt-heading">
    <header className="yt-hero">
      <div className="yt-hero-copy">
        <div className="yt-title-row"><h2 id="yt-heading"><svg className="yt-title-icon" viewBox="0 0 24 17" aria-hidden="true"><rect width="24" height="17" rx="4" fill="#ff0033"/><path d="M10 4.5 16 8.5 10 12.5Z" fill="white"/></svg>유튜브 크리에이터 <em>성과 비교</em></h2><span className="yt-update-stamp" title={`${creators.length}명 크리에이터 채널 지표 매일 06·10·14·18시 확인 · 전체 수집 성공 시각 (KST)`}><span aria-hidden="true">◷</span><b>UPDATE</b> {updateLabel} 기준</span></div>
      </div>
      <div className="yt-headline-stats">
        <div className="yt-staff-stat"><div className="yt-staff-total"><div className="yt-gender-summary"><GenderDonut/></div></div></div>
        <div><span className="yt-metric-title">합산 구독자 <i aria-hidden="true">/</i> <em>전일 마지막 수집 대비</em></span><div className="yt-metric-value"><strong>{number(sumSubscribers)}<small>명</small></strong><p className="yt-close-change">{changeLabel(sumSubscribers, priorSubscribers, "명")}</p></div><p>채널 중복 집계 제외 · 구독자 간 중복 가능</p></div>
        <div><span className="yt-metric-title">공개 영상 수 <i aria-hidden="true">/</i> <em>전일 마지막 수집 대비</em></span><div className="yt-metric-value"><strong>{number(videoTotal)}<small>개</small></strong><p className="yt-close-change">{changeLabel(videoTotal, priorVideos, "개")}</p></div><p>롱폼 {activeChannels.reduce((s,c)=>s+c.long.count,0)} · 숏츠 {activeChannels.reduce((s,c)=>s+c.short.count,0)}</p></div>
      </div>
    </header>
    <div className="yt-distribution">
      <div className="yt-section-label"><span>01 / NETWORK</span><h3>딜러사별 크리에이터 분포</h3><p>비율 기준: 첨부 명단의 전체 {creators.length}명</p></div>
      <div className="yt-dealers" aria-label="딜러사 필터">
        {rankedDealers.map(name=>{const count=dealerCounts[name];return <button key={name} type="button" aria-pressed={dealer===name} onClick={()=>setDealer(dealer===name ? "전체" : name)} className={count===0?"is-zero":""}>
          <span>{name}({dealerCodes[name]})</span><strong>{count}<small>명 / {creators.length}</small></strong><em>{(count / creators.length * 100).toFixed(1)}%</em><i aria-hidden="true">{Array.from({length:count},(_,i)=><b key={i}/>)}</i>
        </button>;})}
      </div>
    </div>
    <div className="yt-matrix-heading">
      <div className="yt-filters" aria-label="크리에이터 정렬">{([["subscribers","구독자 많은 순"],["voc","평균 만족도 높은 순"],["sales","월평균 판매 높은 순"],["views","평균 조회 높은 순"]] as const).map(([value,label])=><button key={value} type="button" className="yt-sort-filter" aria-pressed={sort===value} onClick={()=>setSort(value)}>{label}</button>)}</div>
    </div>
    {visible.length ? <div className="yt-table-wrap" tabIndex={0} role="region" aria-label="크리에이터 정량 지표 비교표">
      <table className="yt-comparison-table"><caption className="yt-table-caption">{creators.length}명 채널·상담·판매 정량 지표. 조회수 평균은 공개 표시값 기준 근삿값.</caption><thead><tr>
        <th scope="col">딜러사 / 직원<small>전시장</small></th><th scope="col" className="yt-date-heading"><span>볼보 입사일</span><span>채널 개설일</span></th><th scope="col">인증레벨<small>누적 횟수</small></th><th scope="col">구독자<small>명</small></th><th scope="col">평균 조회수<small>/ 누적 · 회</small></th><th scope="col">총영상<small>롱폼 + 숏폼</small></th><th scope="col">롱폼<small>개수 / 평균 조회</small></th><th scope="col">숏츠<small>개수 / 평균 조회</small></th><th scope="col">고객상담 평균만족도<small>10점 / 회신 수</small></th><th scope="col">26년 월평균 판매<small>누적 · 대</small></th><th scope="col">공개 댓글·답글<small>롱폼 + 숏츠</small></th>
      </tr></thead><tbody>{visible.map((person,index)=>{
        const comments=commentData.channels[person.channelId];
        const showOriginalPhoto = showOriginalPortraits && person.hasProfilePhoto;
        const avatarImage = showOriginalPhoto ? person.originalImage : person.image;
        const priorDaySubscribers=dailyClose?.channelSubscribers[person.channelId] ?? null;
        const subscriberChangeOwner=subscriberChangeOwnerByChannel.get(person.channelId);
        const includesSubscriberChange=subscriberChangeOwner===person.name;
        const subscriberDelta=includesSubscriberChange
          ? subscriberChange(person.channel.subscribers, priorDaySubscribers)
          : {direction:"",count:"합산 제외",rate:""};
        const subscriberDeltaTone=includesSubscriberChange
          ? subscriberChangeTone(person.channel.subscribers, priorDaySubscribers)
          : "neutral";
        const subscriberDeltaTitle=includesSubscriberChange
          ? dailyClose?.checkedAt
            ? `전일 마지막 수집 수집: ${dailyClose.checkedAt}`
            : "전일 마지막 수집 기록 없음"
          : `공동 채널 증감은 ${subscriberChangeOwner} 행에서 한 번만 합산`;


        const updatedChannel = data.channels.find(channel => channel.id === person.channelId)!;
        const newLong = hasYouTubeIncrease(updatedChannel, person.shared ? person.name : undefined, "long");
        const newShort = hasYouTubeIncrease(updatedChannel, person.shared ? person.name : undefined, "short");
        return <Fragment key={person.name}><tr data-comment-selected={detailOpen && selected?.name===person.name ? "true" : undefined} onClick={()=>toggleComments(person.name)} className={`${detailOpen && selected?.name===person.name?"is-selected":""} ${index>0 && visible[index-1].dealer!==person.dealer && sort==="dealer"?"yt-dealer-start":""}`}>
          <th scope="row"><button type="button" className="yt-row-person" aria-expanded={detailOpen && selected?.name===person.name} aria-controls="yt-channel-detail" onClick={event=>{event.stopPropagation();toggleComments(person.name);}}><span className="yt-dealer-code" title={person.dealer}>{dealerCodes[person.dealer]}</span><span className="yt-row-avatar" role="img" aria-label={showOriginalPhoto ? "직원 원본 사진" : person.hasProfilePhoto ? "직원 사진의 검은 실루엣과 흰 셔츠" : `${person.gender} 실루엣`}>{showOriginalPhoto ? <img className="yt-profile-original" src={avatarImage} alt="" loading="lazy" /> : person.hasProfilePhoto ? <><span className="yt-profile-solid-silhouette" style={{ maskImage: `url("${person.image}")`, WebkitMaskImage: `url("${person.image}")` }} /><img className="yt-profile-white-shirt" src={person.image} alt="" loading="lazy" /></> : <img className="yt-fallback-silhouette" src={person.image} alt="" />}</span><span><strong>{person.name}{person.isTeamLeader && <i className="growth-staff-lead-badge" aria-label="팀장" title="팀장">L</i>}</strong><small>/ {person.showroom}{person.shared&&<b title="조선별·곽지명 공동 채널, 채널 지표 중복 합산 금지">공동</b>}</small></span></button></th>
          <td className="yt-dates"><span title="볼보 입사일">{formatCompactDate(person.hireDate)}</span><span title="채널 개설일">{formatCompactDate(person.channel.joined)}</span></td>
          <td className="yt-cert-cell"><span className="yt-certifications" aria-label={`누적 인증 Grand ${person.certifications[0]}회, Advanced ${person.certifications[1]}회, Certified ${person.certifications[2]}회`}>{person.certifications.map((count,i)=><span key={i}>{["G","A","C"][i]}-{count}</span>)}</span></td>
          <td className="yt-subscriber-cell"><strong>{number(person.channel.subscribers)}<i>명</i></strong><small className="yt-subscriber-change" title={subscriberDeltaTitle}><span>전일 대비</span><b className={subscriberDeltaTone}><span className={`yt-subscriber-count${includesSubscriberChange ? "" : " is-excluded"}`}>{includesSubscriberChange&&<i>{subscriberDelta.direction}</i>}<em>{subscriberDelta.count}</em></span>{subscriberDelta.rate&&<><i>·</i><span>{subscriberDelta.rate}</span></>}</b></small></td>
          <td><strong>≈{number(person.channel.averageViews)}</strong><small>{number(person.channel.totalViews)}</small></td>
          <td className="yt-total-videos"><strong>{number(person.channel.long.count + person.channel.short.count)}<i>개</i></strong><small>≈{number(person.channel.averageViews)}회</small></td>
          <td className="yt-format-metric"><strong>{newLong && <span className="yt-format-new" title="직전 업데이트 대비 롱폼 지표 증가">NEW</span>}{person.channel.long.count}<i>개</i></strong><small>≈{number(person.channel.long.averageViews)}회</small></td>
          <td className="yt-format-metric"><strong>{newShort && <span className="yt-format-new" title="직전 업데이트 대비 쇼츠 지표 증가">NEW</span>}{person.channel.short.count}<i>개</i></strong><small>≈{number(person.channel.short.averageViews)}회</small></td>
          <td className="yt-cell-voc"><strong>{decimal(person.score)}<i>점</i></strong><small>{person.responses?`${person.responses}건 회신`:"회신 없음"}</small></td>
          <td className="yt-cell-sales"><strong>{decimal(person.monthly)}<i>대</i></strong><small>누적 {number(person.delivered)}대</small></td>
          <td className="yt-cell-comments"><button type="button" onClick={event=>{event.stopPropagation();toggleComments(person.name);}} aria-expanded={detailOpen && selected?.name===person.name} aria-controls="yt-channel-detail">{comments && comments.status==="complete"?`${number(comments.total)}건`:"수집 대기"}<small>댓글분석 결과</small></button></td>
        </tr>
        {detailOpen && selected?.name===person.name && <tr className="yt-inline-detail"><td colSpan={11}>
          <section id="yt-channel-detail" className="yt-inline-panel" aria-label={`${person.name} 댓글분석 결과`}>
            <header className="yt-inline-panel-heading"><span>{person.name} · 댓글 분석</span><button type="button" onClick={()=>{const trigger=root.current?.querySelector<HTMLButtonElement>('[data-comment-selected="true"] .yt-cell-comments button');setDetailOpen(false);trigger?.focus({preventScroll:true});}} aria-label={`${person.name} 댓글 분석 닫기`}>접기</button></header>
            <YouTubeCommentAnalysis channelId={person.channelId} shared={person.shared}/>
          </section>
        </td></tr>}
        </Fragment>;
      })}</tbody></table>
    </div> : <div className="yt-empty"><strong>{dealer}의 등록 직원이 없습니다.</strong><p>첨부 명단 기준이며 실제 채널 부재를 단정하지 않습니다.</p></div>}
    <details className="yt-method"><summary>데이터 기준과 해석 가이드</summary><ul><li>직원·성별·소속은 제공 명단 기준입니다. 공동 채널은 직원 2명, 채널 1개로 집계하며 구독자는 공동 채널 값, 영상 수·조회수는 영상 설명과 실제 출연 화면으로 확인한 직원별 값입니다. 배정우의 혼합 채널은 르노·현대 등 다른 브랜드 영상을 제외하고 제목에서 Volvo 또는 Volvo 모델이 확인되는 영상만 영상 수·조회수·댓글 집계에 포함합니다. 이유성의 BMW·맛집·일상 혼합 채널도 Volvo 차량·브랜드 내용이 확인되는 영상만 포함합니다. 김명준 채널 역시 같은 Volvo 자동차 콘텐츠 기준으로만 영상 지표를 집계합니다. 공식 사진이 있는 직원은 페이지 2와 같은 프로필 사진을 표시하고, 사진이 없으면 명단의 성별에 맞는 기본 실루엣을 표시합니다.</li><li>구독자·영상·조회는 수집 시점의 공개 스냅샷입니다. 공개 채널 지표는 한국시간 매일 06·10·14·18시에 수집을 예약하며 UPDATE는 마지막 전체 수집 성공 시각입니다. 실행 지연·수집 실패 시 이전 정상값을 유지합니다. 댓글은 같은 네 회차에 API로 수집하며, 기존 채널 해석은 2026년 10월 13일, 배정우 채널 해석은 2026년 11월 6일 댓글을 읽고 작성했습니다. 평균 조회수는 공개 롱폼·숏츠의 표시 조회수를 합산한 영상당 평균으로, 반올림된 공개 수치에 따른 근삿값입니다.</li><li>판매는 직원명·전시장 코드의 단일 일치, 상담 만족도는 2023~2026 누적 VOC 총점÷총 회신 수입니다. 유튜브 활동과 판매의 인과관계나 유튜브 유입 매출을 뜻하지 않습니다.</li></ul></details>
  </section>;
}

