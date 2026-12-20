// 불법도박 사이트 매일 자동 수집기
//
// 하는 일 (GitHub Actions 가 하루 한 번 실행):
//   1) 네이버·카카오(다음) 공식 검색 API(+선택: 덕덕고)로 검색어별 결과를 받습니다.
//   2) 결과 사이트와 블로그·커뮤니티 글을 '글자로만' 방문해 본문·링크 속 주소까지 모읍니다.
//   3) 모은 주소를 앱과 같은 분석 엔진(app/src/main/assets/www/engine.js)으로 검사합니다.
//   4) 아직 신고서에 넣지 않은 위험 사이트로 '오늘의 묶음 신고서'를 만들고,
//      위험 높음 사이트로 차단 목록(hosts·AdGuard·도메인 목록)을 갱신합니다.
//
// 사람이 할 일: 매일 만들어지는 신고서를 복사해 신고 기관 양식에 붙여넣기 (자동 접수는 하지 않습니다).

import { createRequire } from 'node:module';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DOMParser } from 'linkedom';

const require = createRequire(import.meta.url);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const E = require(path.join(HERE, '../app/src/main/assets/www/engine.js'));

const CONFIG = JSON.parse(await readFile(path.join(HERE, 'config.json'), 'utf8'));
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(HERE, '../watch-data'));
const NAVER_BASE = process.env.NAVER_API_BASE || 'https://openapi.naver.com';
const KAKAO_BASE = process.env.KAKAO_API_BASE || 'https://dapi.kakao.com';
const DDG_BASE = process.env.DDG_BASE || 'https://html.duckduckgo.com';
const NOW = Date.now();
const DAY = 86_400_000;
const UA = 'Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';
const MAX_BYTES = 1_500_000;

const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const today = (() => { const d = new Date(); const p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; })();

/* ───────── 페이지 가져오기 (앱의 PageFetcher 와 같은 규칙) ───────── */
const cache = new Map();
async function fetchPage(url) {
  if (cache.has(url)) return cache.get(url);
  const out = { ok: false, requestedUrl: url, redirects: [] };
  try {
    let current = url;
    for (let hop = 0; hop <= 5; hop++) {
      if (!/^https?:\/\//i.test(current)) throw new Error('http/https 주소가 아님');
      out.redirects.push(current);
      const res = await fetch(current, {
        redirect: 'manual',
        signal: AbortSignal.timeout(15_000),
        headers: { 'User-Agent': UA, 'Accept': 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5', 'Accept-Language': 'ko-KR,ko;q=0.9' },
      });
      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get('location');
        await res.body?.cancel();
        if (!loc) throw new Error('이동할 주소가 없는 리다이렉트');
        current = new URL(loc, current).toString();
        continue;
      }
      const buf = await readLimited(res);
      out.ok = true;
      out.status = res.status;
      out.finalUrl = current;
      out.html = decode(buf, res.headers.get('content-type') || '');
      break;
    }
    if (!out.ok) throw new Error('리다이렉트가 너무 많음');
  } catch (e) {
    out.ok = false;
    out.error = `${e.name}: ${e.cause?.code || e.message}`;
  }
  cache.set(url, out);
  return out;
}
async function readLimited(res) {
  if (!res.body) return new Uint8Array();
  const reader = res.body.getReader();
  const chunks = []; let size = 0;
  while (size < MAX_BYTES) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value); size += value.length;
  }
  reader.cancel().catch(() => {});
  const all = new Uint8Array(size); let o = 0;
  for (const c of chunks) { all.set(c, o); o += c.length; }
  return all;
}
function decode(bytes, contentType) {
  const re = /charset\s*=\s*["']?([A-Za-z0-9_-]+)/i;
  let cs = (contentType.match(re) || [])[1];
  if (!cs) cs = (new TextDecoder('latin1').decode(bytes.slice(0, 4096)).match(re) || [])[1];
  try { return new TextDecoder(cs || 'utf-8').decode(bytes); } catch { return new TextDecoder('utf-8').decode(bytes); }
}

/* ───────── HTML 읽기 (앱의 htmlToText / pageLinks 와 같은 내용) ───────── */
function parse(html, base) {
  const doc = new DOMParser().parseFromString(`<!DOCTYPE html><html>${html || ''}</html>`, 'text/html');
  const title = (doc.querySelector('title')?.textContent || '').trim().slice(0, 120);
  const metas = [...doc.querySelectorAll('meta')]
    .filter(m => /^(description|keywords)$/i.test(m.getAttribute('name') || '') || /^og:(title|description)$/i.test(m.getAttribute('property') || ''))
    .map(m => m.getAttribute('content') || '').join(' ');
  const alts = [...doc.querySelectorAll('img[alt],[title]')].map(e => e.getAttribute('alt') || e.getAttribute('title') || '').join(' ');
  const links = [];
  doc.querySelectorAll('a[href]').forEach(a => { const u = E.unwrapLink(a.getAttribute('href'), base); if (u) links.push(u); });
  const hasPassword = !!doc.querySelector('input[type=password]');
  doc.querySelectorAll('script,style,noscript').forEach(e => e.remove());
  // 조각 HTML 이면 linkedom 의 body 가 비어 있으므로 문서 전체의 글자를 씁니다.
  const body = doc.documentElement?.textContent || doc.body?.textContent || '';
  const tg = links.some(h => /t\.me\/|telegram/i.test(h));
  return { title, text: [title, metas, alts, body].join(' ').replace(/\s+/g, ' '), links, hasPassword, tg };
}

/* ───────── 검색 ───────── */
async function getJson(url, headers) {
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${(await res.text()).slice(0, 120)}`);
  return res.json();
}
const stripTags = s => String(s || '').replace(/<[^>]+>/g, ' ');

async function searchNaver(q, stats) {
  const id = process.env.NAVER_CLIENT_ID, secret = process.env.NAVER_CLIENT_SECRET;
  if (!id || !secret) { stats.naver = '키 없음 (건너뜀)'; return []; }
  const headers = { 'X-Naver-Client-Id': id, 'X-Naver-Client-Secret': secret };
  const out = [];
  for (const kind of ['webkr', 'blog', 'cafearticle']) {
    try {
      const j = await getJson(`${NAVER_BASE}/v1/search/${kind}.json?query=${encodeURIComponent(q)}&display=${Math.min(CONFIG.naverPerQuery, kind === 'webkr' ? 30 : 100)}&start=1`, headers);
      for (const it of j.items || []) out.push({ url: it.link, text: stripTags(`${it.title} ${it.description}`), via: `네이버 ${kind === 'webkr' ? '웹' : kind === 'blog' ? '블로그' : '카페'} 검색 "${q}"` });
    } catch (e) { stats.errors.push(`네이버 ${kind} "${q}": ${e.message}`); }
  }
  return out;
}
async function searchKakao(q, stats) {
  const key = process.env.KAKAO_REST_API_KEY;
  if (!key) { stats.kakao = '키 없음 (건너뜀)'; return []; }
  const headers = { Authorization: `KakaoAK ${key}` };
  const out = [];
  for (const kind of ['web', 'blog', 'cafe']) {
    try {
      const j = await getJson(`${KAKAO_BASE}/v2/search/${kind}?query=${encodeURIComponent(q)}&size=${Math.min(CONFIG.kakaoPerQuery, 50)}&page=1`, headers);
      for (const d of j.documents || []) out.push({ url: d.url, text: stripTags(`${d.title} ${d.contents}`), via: `다음 ${kind === 'web' ? '웹' : kind === 'blog' ? '블로그' : '카페'} 검색 "${q}"` });
    } catch (e) { stats.errors.push(`카카오 ${kind} "${q}": ${e.message}`); }
  }
  return out;
}
async function searchDdg(q, stats) {
  if (!CONFIG.useDuckDuckGo) return [];
  const url = `${DDG_BASE}/html/?q=${encodeURIComponent(q)}&kl=kr-kr`;
  const r = await fetchPage(url);
  if (!r.ok) { stats.errors.push(`덕덕고 "${q}": ${r.error}`); return []; }
  const p = parse(r.html, url);
  const out = p.links.filter(l => { const h = E.hostOf(l); return h && !(E.isInfra(h) && !E.isSource(h)); })
    .map(l => ({ url: l, text: '', via: `덕덕고 검색 "${q}"` }));
  out.push({ url: null, text: p.text, via: `덕덕고 검색 "${q}" 결과 글 속 주소` });
  return out;
}

/* ───────── 동시 실행 도우미 ───────── */
async function pmap(items, n, fn) {
  let i = 0;
  const worker = async () => { while (i < items.length) { const k = i++; await fn(items[k], k); } };
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, worker));
}

/* ───────── 검사 ───────── */
async function inspect(url) {
  const host = E.hostOf(url);
  const r = await fetchPage(url);
  let rec;
  if (r.ok) {
    const finalHost = E.hostOf(r.finalUrl || url);
    const p = parse(r.html, r.finalUrl || url);
    rec = E.analyze({ url, host, text: `${p.text} ${finalHost}`, title: p.title,
      extra: { hasPassword: p.hasPassword, tg: p.tg, redirected: finalHost && finalHost !== host, lang: E.htmlLang(r.html) } });
    Object.assign(rec, { finalUrl: r.finalUrl, httpStatus: r.status, fetched: true });
    if (finalHost && finalHost !== host && !E.legalMatch(host)) rec.domainFlags.push(...E.domainFlags(finalHost).map(d => `${d[0]} (이동한 주소)`));
  } else {
    rec = E.analyze({ url, host, text: host, title: '', extra: { skipLang: true } });
    Object.assign(rec, { fetched: false, fetchError: r.error });
  }
  rec.checkedAt = NOW;
  return rec;
}

/* ───────── 메인 ───────── */
async function main() {
  await mkdir(path.join(DATA_DIR, 'reports'), { recursive: true });
  await mkdir(path.join(DATA_DIR, 'blocklist'), { recursive: true });
  const stateFile = path.join(DATA_DIR, 'sites.json');
  const state = existsSync(stateFile) ? JSON.parse(await readFile(stateFile, 'utf8')) : { sites: {} };
  const stats = { errors: [], searchHits: 0, visited: 0, collected: 0, checked: 0, foreign: 0 };

  // 1) 검색
  log('1단계: 검색');
  const hits = [];
  for (const q of CONFIG.queries) {
    const batch = (await Promise.all([searchNaver(q, stats), searchKakao(q, stats), searchDdg(q, stats)])).flat();
    hits.push(...batch);
  }
  stats.searchHits = hits.filter(h => h.url).length;
  log(`  검색 결과 ${stats.searchHits}건`);

  // 후보 주소 모으기
  const found = new Map(); // host → { url, via }
  const add = (url, via) => {
    let h; try { h = E.hostOf(url); } catch { return; }
    if (!h || !E.validHost(h) || E.isInfra(h) || E.isSource(h) || E.legalMatch(h)) return;
    if (found.has(h) || found.size >= CONFIG.maxTargets) return;
    const origin = E.normalizeUrl(new URL(url).origin);
    if (origin) found.set(h, { url: origin, via });
  };
  const pages = new Map(); // 방문할 결과 페이지 url → via
  for (const h of hits) {
    if (h.text) E.extractUrls(h.text).forEach(u => add(u, `${h.via} 결과 요약 속 주소`));
    if (!h.url) continue;
    const host = E.hostOf(h.url);
    if (!host || (E.isInfra(host) && !E.isSource(host))) continue;
    if (!pages.has(h.url)) pages.set(h.url, h.via);
  }

  // 2) 결과 페이지 방문해 주소 모으기
  log('2단계: 결과 페이지 방문');
  const visit = [...pages.entries()].slice(0, CONFIG.maxResultPages);
  await pmap(visit, CONFIG.concurrency, async ([url, via]) => {
    const host = E.hostOf(url);
    if (!E.isSource(host)) add(url, via);
    const r = await fetchPage(url);
    stats.visited++;
    if (!r.ok) return;
    const p = parse(r.html, r.finalUrl || url);
    const fh = E.hostOf(r.finalUrl || url);
    if (fh !== host && !E.isSource(fh)) add(r.finalUrl, `${via} → 자동 이동`);
    const src = `${via} → ${host} ${E.isSource(host) ? '게시글' : '페이지'} 속 주소`;
    E.extractUrls(p.text).slice(0, 40).forEach(u => add(u, src));
    p.links.filter(l => { const lh = E.hostOf(l); return lh && lh !== host && lh !== fh; }).slice(0, 60).forEach(l => add(l, src));
  });

  // 최근에 위험으로 판정된 곳은 살아 있는지 다시 확인
  for (const [h, s] of Object.entries(state.sites)) {
    if (found.size >= CONFIG.maxTargets) break;
    if ((s.level === 'high' || s.level === 'mid') && NOW - (s.lastAlive || s.firstSeen) < CONFIG.blocklistKeepDays * DAY && !found.has(h)) {
      found.set(h, { url: s.url, via: s.foundVia, recheck: true });
    }
  }
  stats.collected = found.size;
  log(`  방문 ${stats.visited}곳, 검사할 주소 ${found.size}개`);

  // 3) 검사
  log('3단계: 검사');
  const newly = [];
  await pmap([...found.entries()], CONFIG.concurrency, async ([h, f]) => {
    const rec = await inspect(f.url);
    stats.checked++;
    if (rec.level === 'foreign') stats.foreign++;
    const prev = state.sites[h];
    const alive = rec.fetched && rec.httpStatus < 400;
    const strong = rec.level === 'high' || rec.level === 'mid';
    if (!prev && !strong) return; // 정황 없는 곳은 저장하지 않음
    const s = prev || { host: h, url: f.url, firstSeen: NOW, foundVia: f.via };
    s.lastChecked = NOW;
    s.alive = alive;
    if (alive) s.lastAlive = NOW;
    // 정황이 약해져도(차단·주소 변경) 이전 증거는 남김
    if (strong || !prev) {
      Object.assign(s, { url: f.url, level: rec.level, score: rec.score, title: rec.title, finalUrl: rec.finalUrl,
        httpStatus: rec.httpStatus, hits: rec.hits, signs: rec.signs, domainFlags: rec.domainFlags, checkedAt: NOW, evidenceAt: NOW });
      if (!s.foundVia) s.foundVia = f.via;
    }
    state.sites[h] = s;
    if (strong && !s.reportedAt) newly.push(s);
  });

  // 4) 오늘의 묶음 신고서
  log('4단계: 신고서·차단 목록 작성');
  const order = { high: 0, mid: 1 };
  newly.sort((a, b) => order[a.level] - order[b.level] || b.score - a.score);
  const reportList = newly.map(s => ({ ...s, checkedAt: s.evidenceAt, url: s.url }));
  const bundles = chunk(reportList, 20);
  let reportMd = `# ${today} 불법 도박사이트 묶음 신고서\n\n`;
  reportMd += `오늘 새로 확인된 위험 사이트 **${newly.length}곳** (위험 높음 ${newly.filter(s => s.level === 'high').length} · 주의 ${newly.filter(s => s.level === 'mid').length})\n\n`;
  if (!newly.length) reportMd += '오늘은 새로 신고할 사이트가 없습니다.\n';
  bundles.forEach((b, i) => {
    reportMd += `## 신고서 ${i + 1}/${bundles.length}\n\n아래 상자 내용을 그대로 복사해 신고 양식에 붙여넣으세요.\n\n\`\`\`\n${E.bulkReportText(b)}\n\`\`\`\n\n`;
  });
  reportMd += `## 신고처\n\n${E.AGENCIES.map(a => `- **${a.name}** — ${a.what} · ${a.url} · ☎ ${a.tel}`).join('\n')}\n\n`;
  reportMd += `## 사이트별 상세\n\n${reportList.map(s => `<details><summary>${s.host} (${E.LEVEL_TXT[s.level]})</summary>\n\n\`\`\`\n${E.reportText(s)}\n\`\`\`\n</details>`).join('\n\n')}\n`;
  reportMd += `\n---\n검색 결과 ${stats.searchHits}건 · 방문 ${stats.visited}곳 · 검사 ${stats.checked}곳 · 한국어 아님(제외) ${stats.foreign}곳 · 누적 위험 사이트 ${Object.values(state.sites).filter(s => s.level === 'high' || s.level === 'mid').length}곳\n`;
  if (stats.naver || stats.kakao) reportMd += `\n⚠ ${[stats.naver && `네이버 API ${stats.naver}`, stats.kakao && `카카오 API ${stats.kakao}`].filter(Boolean).join(' · ')}\n`;
  if (stats.errors.length) reportMd += `\n<details><summary>오류 ${stats.errors.length}건</summary>\n\n${stats.errors.slice(0, 50).map(e => `- ${e}`).join('\n')}\n</details>\n`;

  for (const s of newly) s.reportedAt = NOW;
  await writeFile(path.join(DATA_DIR, 'reports', `${today}.md`), reportMd);
  await writeFile(path.join(DATA_DIR, 'reports', 'latest.md'), reportMd);

  // 5) 차단 목록
  const block = Object.values(state.sites)
    .filter(s => CONFIG.blocklistLevels.includes(s.level) && NOW - (s.lastAlive || s.firstSeen) < CONFIG.blocklistKeepDays * DAY)
    .map(s => s.host).filter(h => !/^\d+(\.\d+){3}$/.test(h)).sort();
  const head = `# 불법 도박 의심 사이트 차단 목록 (자동 생성 ${today}, ${block.length}곳)\n# 자동 판정이라 오탐이 있을 수 있습니다.\n`;
  await writeFile(path.join(DATA_DIR, 'blocklist', 'domains.txt'), head + block.join('\n') + '\n');
  await writeFile(path.join(DATA_DIR, 'blocklist', 'hosts.txt'), head + block.flatMap(h => [`0.0.0.0 ${h}`, `0.0.0.0 www.${h}`]).join('\n') + '\n');
  await writeFile(path.join(DATA_DIR, 'blocklist', 'adguard.txt'), head.replace(/^#/gm, '!') + block.map(h => `||${h}^`).join('\n') + '\n');

  state.lastRun = { at: NOW, ...stats, errors: stats.errors.length, newReports: newly.length, blocklist: block.length };
  await writeFile(stateFile, JSON.stringify(state, null, 1));
  await writeFile(path.join(DATA_DIR, 'summary.json'), JSON.stringify({ date: today, newReports: newly.length, blocklist: block.length, ...stats, errors: stats.errors.length }));
  log(`완료: 새 신고 대상 ${newly.length}곳, 차단 목록 ${block.length}곳`);
}

function chunk(a, n) { const out = []; for (let i = 0; i < a.length; i += n) out.push(a.slice(i, i + n)); return out; }

await main();
