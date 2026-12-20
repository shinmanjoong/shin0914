/* 불법도박 신고 — 분석 엔진
 * 안드로이드 앱 화면(index.html)과 매일 자동 수집(automation/collect.mjs)이 함께 씁니다.
 * 브라우저에서는 전역 함수로, Node 에서는 module.exports 로 쓸 수 있습니다.
 * 화면(DOM)에 기대지 않는 코드만 둡니다.
 */
'use strict';
const AGENCIES = [
  { name:'사행산업통합감독위원회 불법사행산업감시신고센터', what:'불법 도박사이트 신고 · 수사의뢰 · 신고 포상금', url:'https://singo.ngcc.go.kr', tel:'1855-0112' },
  { name:'방송통신심의위원회', what:'불법 사이트 접속 차단 요청 (불법·유해정보 신고)', url:'https://www.kocsc.or.kr', tel:'1377' },
  { name:'경찰청 사이버범죄 신고시스템 (ECRM)', what:'운영자 수사 의뢰 · 사기 피해 신고', url:'https://ecrm.police.go.kr', tel:'112' },
];

const KEYWORD_PRESETS = ['바카라','카지노','슬롯','토토','스포츠베팅','파워볼','홀덤','가입코드','첫충','매충','환전','안전놀이터','메이저놀이터','먹튀검증','꽁머니','신규사이트'];

// 불법 정황 단어 사전: [분류, 점수, 단어들]
const RULES = [
  ['충전·환전(현금 베팅)', 4, ['첫충','매충','돌발충전','돌발','충전','환전','입금계좌','출금','페이백','롤링','콤프','무제한 베팅','무제한베팅','꽁머니','보너스머니','입플','입금플러스','지인추천']],
  ['가입 유도', 3, ['가입코드','추천코드','추천인코드','가입 코드','신규가입','안전놀이터','메이저놀이터','먹튀검증','먹튀 없는','먹튀없는','토토사이트','카지노사이트','검증사이트','보증업체','보증금']],
  ['카지노·게임', 3, ['바카라','블랙잭','룰렛','슬롯','홀덤','식보','드래곤타이거','에볼루션','프라그마틱','라이브카지노','온라인카지노','카지노','파워볼','파워사다리','사다리','미니게임','그래프게임','키노','스피드키노','포커']],
  ['스포츠 베팅', 2, ['스포츠베팅','토토','배당','라이브베팅','인플레이','크로스','승무패','핸디캡','언더오버','실시간베팅','단폴','다폴']],
  ['비공식 연락', 1, ['텔레그램','telegram','카톡상담','카카오톡 상담','고객센터 24시','24시간 상담','라인 상담']],
  ['해외 라이선스 표방', 2, ['큐라소','curacao','몰타','malta gaming','필리핀 라이선스','pagcor','해외 라이선스']],
  ['영문 도박 용어', 2, ['casino','baccarat','slot','sportsbook','betting','powerball','evolution gaming']],
];

// 합법 사행사업자 (오탐 방지)
const LEGAL = [
  ['betman.co.kr','스포츠토토 공식 발매 (베트맨)'],
  ['sportstoto.co.kr','스포츠토토 공식'],
  ['kspo.or.kr','국민체육진흥공단'],
  ['dhlottery.co.kr','동행복권 (복권)'],
  ['kra.co.kr','한국마사회 (경마)'],
  ['kcycle.or.kr','경륜'],
  ['kboat.or.kr','경정'],
  ['kangwonland.com','강원랜드'],
  ['high1.com','강원랜드 하이원'],
  ['ngcc.go.kr','사행산업통합감독위원회'],
  ['kcgp.or.kr','한국도박문제예방치유원'],
];
const RISKY_TLDS = ['xyz','top','vip','bet','casino','club','site','online','win','shop','icu','cc','me','live','fun','pro','gg','io','in','asia'];

function fmtTime(ts){ const d=new Date(ts); const p=n=>String(n).padStart(2,'0'); return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; }

function normalizeUrl(raw){
  let s = String(raw||'').trim().replace(/[)\]}>.,'"]+$/,'');
  if(!s) return null;
  if(!/^https?:\/\//i.test(s)) s = 'http://' + s;
  try{
    const u = new URL(s);
    if(!/^https?:$/.test(u.protocol)) return null;
    if(!u.hostname.includes('.') && !/^\d+\.\d+\.\d+\.\d+$/.test(u.hostname)) return null;
    u.hash='';
    return u.toString();
  }catch(e){ return null; }
}
function hostOf(url){ try{ return new URL(url).hostname.replace(/^www\./,'').toLowerCase(); }catch(e){ return ''; } }
function legalMatch(host){ return LEGAL.find(([d]) => host===d || host.endsWith('.'+d)); }

function domainFlags(host){
  const f=[]; if(!host) return f;
  const parts=host.split('.'); const tld=parts[parts.length-1]; const name=parts.length>1?parts[parts.length-2]:host;
  if(/^\d+\.\d+\.\d+\.\d+$/.test(host)) f.push(['IP 주소로만 운영',3]);
  if(/\d{2,}/.test(name)) f.push(['도메인에 숫자 포함 (차단 회피용 번호 도메인 의심)',2]);
  if(RISKY_TLDS.includes(tld) && !host.endsWith('.co.kr')) f.push([`'.${tld}' 해외 도메인`,1]);
  if(/(toto|casino|bet|slot|bacca|power|sports|vip|win|777|888)/i.test(name)) f.push(['도박 연상 도메인 이름',2]);
  if(name.length>=12 && /[a-z]\d|\d[a-z]/i.test(name)) f.push(['무작위로 보이는 긴 도메인',1]);
  return f;
}

// 한국어로 된 사이트만 신고 대상으로 삼습니다. (false 로 바꾸면 모든 언어)
const KOREAN_ONLY = true;

// <html lang="..."> 값을 꺼냅니다.
function htmlLang(html){ const m=String(html||'').slice(0,5000).match(/<html[^>]*\blang\s*=\s*["']?([A-Za-z-]+)/i); return m?m[1].toLowerCase():''; }

// 글자 중 한글 비율로 한국어 사이트인지 판단합니다.
// 영어 단어는 한 단어에 글자가 여럿이라 영문자는 1/3 로 셉니다.
function koreanCheck(text, lang=''){
  const t=String(text||'');
  const hangul=(t.match(/[\uAC00-\uD7A3]/g)||[]).length;
  const latin=(t.match(/[A-Za-z]/g)||[]).length;
  const other=(t.match(/[\u0E00-\u0E7F\u3040-\u30FF\u4E00-\u9FFF\u0400-\u04FF\u0600-\u06FF\u1E00-\u1EFF]/g)||[]).length;
  const ratio = hangul / Math.max(1, hangul + latin/3 + other);
  const langKo = /^ko\b/.test(lang);
  // 글자가 적은 로그인 화면도 한글이 대부분이면 한국어로 봅니다.
  // 다른 언어 글자가 더 많을 때만 '한국어 아님'으로 판단합니다.
  const korean = langKo ? (hangul>=5 && ratio>=0.3) : (hangul>=5 && ratio>=0.5);
  return { korean, hangul, ratio:Math.round(ratio*100), lang };
}

function analyze({url, host, text, title, extra={}}){
  const lower = (text||'').toLowerCase();
  const hits=[]; let score=0;
  for(const [cat,w,words] of RULES){
    const found = [...new Set(words.filter(k => lower.includes(k.toLowerCase())))];
    if(found.length){
      const s = Math.min(w*found.length, w*3);
      score+=s; hits.push({cat, words:found.slice(0,8), s});
    }
  }
  const dflags = domainFlags(host);
  dflags.forEach(([,s])=>score+=s);
  const signs=[];
  if(extra.hasPassword && /가입|코드|추천/.test(text||'')){ signs.push('로그인·가입코드를 요구하는 폐쇄형 사이트'); score+=2; }
  if(extra.tg){ signs.push('텔레그램 링크로 상담 유도'); score+=1; }
  if(extra.redirected){ signs.push('다른 주소로 자동 이동 (차단 회피 의심)'); score+=1; }

  const legal = legalMatch(host);
  const cats = hits.map(h=>h.cat);
  const combo = cats.includes('충전·환전(현금 베팅)') && (cats.includes('카지노·게임') || cats.includes('스포츠 베팅'));
  if(combo){ score+=4; signs.push('게임 + 현금 충전·환전 조합 (불법 도박의 핵심 정황)'); }

  let level;
  if(legal) level='legal';
  else if(score>=14 || (combo && score>=10)) level='high';
  else if(score>=6) level='mid';
  else level='low';

  // 한국어 판정은 실제 페이지 글자(또는 붙여넣은 글)가 있을 때만 합니다.
  const ko = extra.skipLang ? null : koreanCheck(text, extra.lang||'');
  if(KOREAN_ONLY && ko && !ko.korean && (level==='high' || level==='mid')){
    signs.push(`한국어 사이트가 아님 (한글 ${ko.ratio}%${ko.lang?`, lang=${ko.lang}`:''}) → 신고 대상에서 제외`);
    level='foreign';
  }
  return { url, host, title:title||'', score, level, hits, domainFlags:dflags.map(d=>d[0]), signs, legal: legal?legal[1]:'', korean: ko };
}

const LEVEL_TXT = { high:'위험 높음', mid:'주의', low:'정황 적음', legal:'합법 사업자', foreign:'해외(제외)' };

const BAD_TLD = new Set(['js','ts','py','md','sh','rb','go','cs','gz','db','css','html','htm','php','asp','jsp','png','jpg','jpeg','gif','webp','svg','ico','json','xml','txt','pdf','zip','exe','apk','mp4','mp3','woff','woff2','ttf','map','min','do','aspx','cgi']);
function validHost(h){
  const parts=h.split('.'); const tld=parts[parts.length-1];
  if(/^\d+(\.\d+){3}$/.test(h)) return true;
  if(BAD_TLD.has(tld) || /\d/.test(tld) || tld.length>12) return false;
  return parts.every(x=>x.length && x.length<64 && !/^-|-$/.test(x));
}
function extractUrls(text){
  const re = /\b((?:https?:\/\/)?(?:[a-z0-9-]+\.)+[a-z]{2,}(?::\d+)?(?:\/[^\s<>"'，、]*)?|(?:https?:\/\/)?\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?(?:\/[^\s<>"']*)?)/gi;
  const out = new Map();
  for(const m of (text||'').matchAll(re)){
    const u = normalizeUrl(m[1]); if(!u) continue;
    const h = hostOf(u);
    if(!h || isInfra(h) || isSource(h)) continue;
    if(!validHost(h)) continue;
    if(!out.has(h)) out.set(h,u);
  }
  return [...out.values()];
}

function evidenceLines(r){
  const L=[];
  r.hits.forEach(h=>L.push(`${h.cat}: ${h.words.join(', ')}`));
  r.signs.forEach(s=>L.push(s));
  r.domainFlags.forEach(s=>L.push(s));
  return L;
}
function reportText(r){
  const lines = [
    '[불법 온라인 도박사이트 신고]','',
    `■ 사이트 주소: ${r.url}`,
  ];
  if(r.finalUrl && hostOf(r.finalUrl)!==r.host) lines.push(`■ 접속 시 이동한 주소: ${r.finalUrl}`);
  lines.push(`■ 확인 일시: ${fmtTime(r.checkedAt)}`);
  if(r.foundVia) lines.push(`■ 발견 경로: ${r.foundVia}`);
  if(r.title) lines.push(`■ 페이지 제목: ${r.title}`);
  if(r.httpStatus) lines.push(`■ 접속 상태: HTTP ${r.httpStatus}`);
  lines.push('■ 확인된 불법 정황:');
  evidenceLines(r).forEach(l=>lines.push(`  - ${l}`));
  if(r.evidenceText) lines.push('■ 광고 문구 원문:', '  '+r.evidenceText);
  if(r.lastCheckNote) lines.push(`■ 재확인: ${fmtTime(r.lastCheckedAt)} ${r.lastCheckNote}`);
  if(r.memo) lines.push(`■ 신고자 메모: ${r.memo}`);
  lines.push('', '위 사이트는 허가받지 않은 온라인 도박(사행행위)을 제공·광고하는 것으로 보여 차단 및 수사를 요청합니다.');
  return lines.join('\n');
}
function bulkReportText(list){
  const head=['[불법 온라인 도박사이트 일괄 신고]', `작성 일시: ${fmtTime(Date.now())} · 총 ${list.length}건`, ''];
  const body=list.map((r,i)=>{
    const ev=evidenceLines(r).slice(0,4).join(' / ');
    return `${i+1}. ${r.url}${r.finalUrl&&hostOf(r.finalUrl)!==r.host?` (→ ${r.finalUrl})`:''}\n   확인: ${fmtTime(r.checkedAt)} · 위험도 ${LEVEL_TXT[r.level]}\n   정황: ${ev||'-'}`;
  });
  return [...head, ...body, '', '위 사이트들은 허가받지 않은 온라인 도박을 제공·광고하는 것으로 보여 차단 및 수사를 요청합니다.'].join('\n');
}

// 검색엔진·포털 자체의 주소 (수집 대상 아님)
const INFRA = ['google.','gstatic.com','googleusercontent.com','googleapis.com','googletagmanager.com','doubleclick.net','bing.com','microsoft.com','msn.com','live.com','duckduckgo.com',
  'naver.com','naver.net','pstatic.net','daum.net','daumcdn.net','kakao.com','kakaocdn.net','kakaocorp.com','youtube.com','youtu.be','apple.com','w3.org','schema.org',
  'cloudflare.com','jsdelivr.net','jquery.com','wikipedia.org','namu.wiki','wikimedia.org','go.kr','or.kr','ac.kr','creativecommons.org','gravatar.com','wp.com','wordpress.org',
  'facebook.net','fbcdn.net','addthis.com','sharethis.com','disqus.com','gmail.com','yahoo.com','amazonaws.com','github.com','githubusercontent.com'];
// 방문해서 글 속 주소를 모으지만, 그 자체는 신고 대상이 아닌 곳 (블로그·카페·커뮤니티·SNS)
const SOURCES = ['blog.naver.com','m.blog.naver.com','post.naver.com','cafe.naver.com','kin.naver.com','tistory.com','blog.daum.net','cafe.daum.net','brunch.co.kr','velog.io',
  'medium.com','blogspot.com','wordpress.com','x.com','twitter.com','t.me','instagram.com','facebook.com','threads.net','dcinside.com','fmkorea.com','ruliweb.com','clien.net',
  'theqoo.net','ppomppu.co.kr','inven.co.kr','82cook.com','mlbpark.donga.com','bobaedream.co.kr','instiz.net','pann.nate.com','linkedin.com','pinterest.com','reddit.com','quora.com'];
const isInfra = h => INFRA.some(d => d.endsWith('.') ? h.startsWith(d)||h.includes('.'+d) : (h===d || h.endsWith('.'+d)));
// naver.com 은 INFRA 이지만 blog/cafe/post/kin 은 방문 대상
const isSource = h => SOURCES.some(d => h===d || h.endsWith('.'+d));

function decodeB64Url(v){ try{ return atob(v.replace(/-/g,'+').replace(/_/g,'/')); }catch(e){ return ''; } }
// 검색엔진의 "돌아가기 링크"를 실제 주소로 풀어 줍니다.
function unwrapLink(href, base){
  let u; try{ u=new URL(href, base); }catch(e){ return null; }
  if(!/^https?:$/.test(u.protocol)) return null;
  for(const k of ['uddg','url','q','u','target','r','dest']){
    let v=u.searchParams.get(k); if(!v) continue;
    if(k==='u' && /^a1/.test(v)) v=decodeB64Url(v.slice(2));   // 빙
    if(/^https?:\/\//i.test(v)) { try{ return new URL(v).toString(); }catch(e){} }
  }
  return u.toString();
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { KOREAN_ONLY, htmlLang, koreanCheck, AGENCIES, KEYWORD_PRESETS, RULES, LEGAL, RISKY_TLDS, fmtTime, normalizeUrl, hostOf, legalMatch,
    domainFlags, analyze, LEVEL_TXT, BAD_TLD, validHost, extractUrls, evidenceLines, reportText, bulkReportText,
    INFRA, SOURCES, isInfra, isSource, decodeB64Url, unwrapLink };
}
