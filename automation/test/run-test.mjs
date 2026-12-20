// 네트워크 없이 collect.mjs 전체 흐름을 시험합니다. fetch 를 가짜 응답으로 바꿔 끼웁니다.
import { mkdtemp, readFile, readdir } from 'node:fs/promises';
import os from 'node:os'; import path from 'node:path'; import assert from 'node:assert/strict';

const GAMBLE = '<title>777 카지노</title><body>바카라 슬롯 라이브카지노 첫충 20% 매충 환전 무제한 가입코드 필수 <a href="https://t.me/x">텔레그램</a><input type=password></body>';
const b64 = s => Buffer.from(s).toString('base64').replace(/=+$/, '');
const routes = [
  [/openapi\.naver\.com\/v1\/search\/webkr/, () => json({ items: [
    { link: 'https://blog.naver.com/u/1', title: '<b>후기</b>', description: '신규 사이트' },
    { link: 'http://casino-aa1.com/', title: '카지노', description: '' },
    { link: 'https://intl-casino.bet/', title: 'casino', description: '' },
    { link: 'https://www.betman.co.kr/', title: '베트맨', description: '' } ] })],
  [/openapi\.naver\.com/, () => json({ items: [] })],
  [/dapi\.kakao\.com\/v2\/search\/web/, () => json({ documents: [ { url: 'https://mt-verify.net/list', title: '먹튀검증', contents: '주소 power-33.xyz 공지' } ] })],
  [/dapi\.kakao\.com/, () => json({ documents: [] })],
  [/duckduckgo/, () => html(`<a href="//duckduckgo.com/l/?uddg=https%3A%2F%2Fslot-99.vip%2F&rut=x">slot</a><a href="https://www.bing.com/ck/a?u=a1${b64('https://news.example.com/')}">뉴스</a>`)],
  [/blog\.naver\.com\/u\/1/, () => html('신규 win-8282.com 가입코드 1004 <a href="https://www.facebook.com/sharer">공유</a> jquery.min.js')],
  [/mt-verify\.net/, () => html('검증업체 abc-777.com <a href="https://toto-55.top/">토토</a> <a href="https://www.betman.co.kr">합법</a>')],
  [/casino-aa1\.com\/$/, () => new Response('', { status: 302, headers: { location: 'http://casino-aa2.com/' } })],
  [/casino-aa2\.com|slot-99\.vip|abc-777\.com|toto-55\.top|win-8282\.com/, () => html(GAMBLE)],
  [/intl-casino\.bet/, () => html('<html lang="en"><title>Intl Casino</title><body>Welcome to the best online casino. Play baccarat, slot, live casino, sportsbook betting and powerball. Fast deposit and withdraw 24/7. 바카라 첫충 환전 Telegram support. Join now with bonus code and enjoy betting every day with thousands of players worldwide.</body></html>')],
  [/news\.example\.com/, () => html('<title>뉴스</title>오늘 날씨 맑음')],
  [/euc-kr\.test/, () => new Response(new Uint8Array([0xb9,0xd9,0xc4,0xab,0xb6,0xf3]), { headers: { 'content-type': 'text/html; charset=euc-kr' } })],
];
function json(o) { return new Response(JSON.stringify(o), { headers: { 'content-type': 'application/json' } }); }
function html(s) { return new Response(s, { headers: { 'content-type': 'text/html; charset=utf-8' } }); }
const seen = [];
globalThis.fetch = async (url, opts = {}) => {
  url = String(url); seen.push(url);
  if (/naver\.com\/v1/.test(url)) assert.equal(opts.headers['X-Naver-Client-Id'], 'test-id');
  if (/dapi\.kakao/.test(url)) assert.equal(opts.headers.Authorization, 'KakaoAK test-key');
  const r = routes.find(([re]) => re.test(url));
  if (!r) throw Object.assign(new TypeError('fetch failed'), { cause: { code: 'ENOTFOUND' } });
  return r[1]();
};

process.env.DATA_DIR = await mkdtemp(path.join(os.tmpdir(), 'gw-'));
process.env.NAVER_CLIENT_ID = 'test-id'; process.env.NAVER_CLIENT_SECRET = 'x'; process.env.KAKAO_REST_API_KEY = 'test-key';
await import('../collect.mjs?run=1');

const D = process.env.DATA_DIR;
const state = JSON.parse(await readFile(path.join(D, 'sites.json'), 'utf8'));
const hosts = Object.keys(state.sites).sort();
console.log('저장된 위험 사이트:', hosts);
for (const h of ['casino-aa1.com', 'slot-99.vip', 'abc-777.com', 'toto-55.top', 'win-8282.com']) assert.ok(hosts.includes(h), h + ' 누락');
for (const h of ['intl-casino.bet', 'betman.co.kr', 'blog.naver.com', 'facebook.com', 'news.example.com', 'mt-verify.net', 'jquery.min.js']) assert.ok(!hosts.includes(h), h + ' 가 들어가면 안 됨');
assert.equal(state.sites['casino-aa1.com'].finalUrl, 'http://casino-aa2.com/');
const report = await readFile(path.join(D, 'reports', 'latest.md'), 'utf8');
assert.match(report, /불법 온라인 도박사이트 일괄 신고/);
assert.match(report, /발견 경로: 네이버 웹 검색 "바카라 가입코드"/);
const block = await readFile(path.join(D, 'blocklist', 'adguard.txt'), 'utf8');
assert.match(block, /\|\|abc-777\.com\^/);
assert.doesNotMatch(block, /intl-casino/);
assert.match(report, /한국어 아님\(제외\) 1곳/);
console.log('\n--- 신고서 앞부분 ---\n' + report.split('\n').slice(0, 22).join('\n'));

// 두 번째 실행: 이미 신고서에 넣은 사이트는 다시 넣지 않아야 함
await import('../collect.mjs?run=2');
const report2 = await readFile(path.join(D, 'reports', 'latest.md'), 'utf8');
assert.match(report2, /오늘은 새로 신고할 사이트가 없습니다/);
console.log('\n2회차: 중복 신고 없음 확인 ✔');
console.log('모든 시험 통과 ✔  (파일:', (await readdir(D)).join(', '), ')');
