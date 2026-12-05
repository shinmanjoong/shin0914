// YouTube Data API v3 호출과 결과 계산
const API = 'https://www.googleapis.com/youtube/v3/';

export class ApiError extends Error {}

async function call(endpoint, params, key) {
  const q = new URLSearchParams(params);
  q.set('key', key);
  let res;
  try {
    res = await fetch(API + endpoint + '?' + q.toString());
  } catch {
    throw new ApiError('인터넷에 연결할 수 없어요.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) {
    const e = data.error || {};
    const reason = e.errors?.[0]?.reason ? ` (${e.errors[0].reason})` : '';
    throw new ApiError((e.message || `HTTP ${res.status}`) + reason);
  }
  return data;
}

function chunks(arr, size) {
  const out = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

// ISO 8601 길이(PT1H2M3S, P1DT2H 등) → 초
export function seconds(dur) {
  const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(dur || '');
  if (!m) return 0;
  return (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0);
}

export async function findVideos({key, keyword, days, minViews, maxSubs, noLongLive, withShorts}) {
  // 1) search.list — 최대 2쪽(100개), 1쪽당 100 단위
  const after = new Date(Date.now() - days * 86400000).toISOString().replace(/\.\d{3}Z$/, 'Z');
  const ids = [];
  let pageToken = '';
  for (let page = 0; page < 2; page++) {
    const p = {
      part: 'id', q: keyword, type: 'video', order: 'viewCount',
      publishedAfter: after, regionCode: 'KR', relevanceLanguage: 'ko', maxResults: '50',
    };
    if (pageToken) p.pageToken = pageToken;
    const s = await call('search', p, key);
    for (const it of s.items || []) {
      const id = it.id?.videoId;
      if (id && !ids.includes(id)) ids.push(id);
    }
    pageToken = s.nextPageToken || '';
    if (!pageToken) break;
  }

  // 2) videos.list — 50개씩 한 번에
  let videos = [];
  for (const c of chunks(ids, 50)) {
    const v = await call('videos', {
      part: 'snippet,statistics,contentDetails,liveStreamingDetails', id: c.join(','),
    }, key);
    videos = videos.concat(v.items || []);
  }

  // 3) channels.list — 50개씩 한 번에
  const chIds = [...new Set(videos.map(v => v.snippet?.channelId).filter(Boolean))];
  const subs = {};
  for (const c of chunks(chIds, 50)) {
    const ch = await call('channels', {part: 'statistics', id: c.join(',')}, key);
    for (const it of ch.items || []) {
      const st = it.statistics || {};
      if (st.hiddenSubscriberCount) continue; // 구독자 숨긴 채널 제외
      const n = Number(st.subscriberCount || 0);
      if (n > 0) subs[it.id] = n; // 구독자 0 채널 제외
    }
  }

  // 4) 거르기 + 배율
  const rows = [];
  for (const v of videos) {
    const sn = v.snippet || {};
    const st = v.statistics || {};
    if (sn.liveBroadcastContent && sn.liveBroadcastContent !== 'none') continue; // 지금 라이브·예정 제외
    const sub = subs[sn.channelId];
    if (!sub) continue;
    const views = Number(st.viewCount || 0);
    if (views < minViews) continue;
    if (maxSubs != null && sub > maxSubs) continue;
    const sec = seconds(v.contentDetails?.duration);
    if (noLongLive && v.liveStreamingDetails && sec > 3600) continue;
    const isShort = sec > 0 && sec <= 180;
    if (!withShorts && isShort) continue;
    const th = sn.thumbnails || {};
    rows.push({
      id: v.id,
      title: sn.title || '',
      channel: sn.channelTitle || '',
      channelId: sn.channelId,
      subs: sub,
      views,
      ratio: views / sub,
      date: sn.publishedAt,
      thumb: (th.medium || th.high || th.default || {}).url || '',
      isShort,
    });
  }
  rows.sort((a, b) => b.ratio - a.ratio);
  return {total: ids.length, rows};
}
