/**
 * Korea Plus 블로그: 기존 글 자동 정리 (임시저장으로 되돌리기)
 *
 * - 삭제하지 않습니다. 게시된 글을 "임시저장(초안)" 상태로만 돌립니다.
 * - CUTOFF 날짜 이전에 게시된 글만 대상입니다.
 *   기존 글 115편은 모두 2026-01-31 이전 글이라 전부 해당되고,
 *   새로 올리는 글(2026년 12월 이후)은 건드리지 않습니다.
 * - 먼저 미리보기()로 대상 목록을 확인한 뒤 정리실행()을 돌리세요.
 */

const BLOG_ID = '7766835476438578030';
const CUTOFF = '2026-02-01T00:00:00+09:00'; // 이 시각 이전에 게시된 글만 정리
const API = 'https://www.googleapis.com/blogger/v3/blogs/' + BLOG_ID;

function call_(method, url) {
  const res = UrlFetchApp.fetch(url, {
    method: method,
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
    muteHttpExceptions: true,
  });
  const code = res.getResponseCode();
  if (code >= 300) {
    throw new Error('Blogger API 오류 ' + code + ': ' + res.getContentText());
  }
  return JSON.parse(res.getContentText() || '{}');
}

/** 게시된 글 중 CUTOFF 이전 글 목록 */
function targets_() {
  const out = [];
  let pageToken = '';
  do {
    const url = API + '/posts?status=live&fetchBodies=false&maxResults=100' +
      (pageToken ? '&pageToken=' + encodeURIComponent(pageToken) : '');
    const data = call_('get', url);
    (data.items || []).forEach(function (p) {
      if (new Date(p.published) < new Date(CUTOFF)) out.push(p);
    });
    pageToken = data.nextPageToken || '';
  } while (pageToken);
  return out;
}

/** 1단계: 아무것도 바꾸지 않고 대상만 보여 줍니다. */
function 미리보기() {
  const list = targets_();
  list.forEach(function (p, i) {
    Logger.log((i + 1) + '. ' + p.published.slice(0, 10) + '  ' + p.title);
  });
  Logger.log('정리 대상: ' + list.length + '편 (예상: 115편). 맞으면 정리실행()을 실행하세요.');
}

/** 2단계: 대상 글을 임시저장으로 되돌립니다. */
function 정리실행() {
  const list = targets_();
  let ok = 0;
  const failed = [];
  list.forEach(function (p) {
    try {
      call_('post', API + '/posts/' + p.id + '/revert');
      ok++;
    } catch (e) {
      failed.push(p.title + ' → ' + e.message);
    }
    Utilities.sleep(400); // API에 무리를 주지 않도록 잠깐씩 쉼
  });
  Logger.log('임시저장으로 되돌림: ' + ok + '편 / 대상 ' + list.length + '편');
  if (failed.length) {
    Logger.log('실패 ' + failed.length + '편:\n' + failed.join('\n'));
    Logger.log('실패한 글은 정리실행()을 한 번 더 돌리면 다시 시도합니다.');
  }
}
