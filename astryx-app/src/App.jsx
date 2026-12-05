import {useEffect, useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Grid} from '@astryxdesign/core/Grid';
import {Section} from '@astryxdesign/core/Section';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Link} from '@astryxdesign/core/Link';
import {Badge} from '@astryxdesign/core/Badge';
import {Button} from '@astryxdesign/core/Button';
import {Banner} from '@astryxdesign/core/Banner';
import {Collapsible} from '@astryxdesign/core/Collapsible';
import {TextInput} from '@astryxdesign/core/TextInput';
import {NumberInput} from '@astryxdesign/core/NumberInput';
import {Selector} from '@astryxdesign/core/Selector';
import {Switch} from '@astryxdesign/core/Switch';
import {Table, pixel, proportional} from '@astryxdesign/core/Table';
import {List} from '@astryxdesign/core/List';
import {ListItem} from '@astryxdesign/core/List';
import {AspectRatio} from '@astryxdesign/core/AspectRatio';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {ApiError, findVideos} from './youtube.js';

const KEY_NAME = 'ttb_youtube_api_key'; // 키는 이 브라우저에만 저장

const PERIODS = [
  {value: '1', label: '1일'},
  {value: '3', label: '3일'},
  {value: '7', label: '7일'},
  {value: '14', label: '14일'},
  {value: '30', label: '30일'},
  {value: '90', label: '90일'},
];

const comma = n => Number(n).toLocaleString('ko-KR');
const ratioText = r =>
  r >= 100 ? `${comma(Math.round(r))}배` : `${r.toLocaleString('ko-KR', {maximumFractionDigits: 1})}배`;
const dateText = iso => {
  const d = new Date(iso);
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
};
const videoUrl = id => `https://www.youtube.com/watch?v=${encodeURIComponent(id)}`;
const channelUrl = id => `https://www.youtube.com/channel/${encodeURIComponent(id)}`;

function readKey() {
  try {
    return localStorage.getItem(KEY_NAME) || '';
  } catch {
    return '';
  }
}

function useIsNarrow() {
  const query = '(max-width: 760px)';
  const [isNarrow, setIsNarrow] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = () => setIsNarrow(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return isNarrow;
}

// 배율 글자: 10배 이상 빨강, 5배 이상 주황 (테마 토큰 색)
function Ratio({value}) {
  const color =
    value >= 10 ? 'var(--color-text-error)' : value >= 5 ? 'var(--color-text-warning)' : undefined;
  return (
    <Text weight="bold" hasTabularNumbers style={color ? {color} : undefined}>
      {ratioText(value)}
    </Text>
  );
}

function Thumb({row, width}) {
  return (
    <a href={videoUrl(row.id)} target="_blank" rel="noopener noreferrer" style={{display: 'block', width}}>
      <AspectRatio ratio={16 / 9} fit="cover">
        <img src={row.thumb} alt="" loading="lazy" style={{borderRadius: 'var(--radius-element)'}} />
      </AspectRatio>
    </a>
  );
}

function Title({row}) {
  return (
    <HStack gap={1} align="center" wrap="wrap">
      <Link href={videoUrl(row.id)} isExternalLink color="primary" weight="semibold">
        {row.title}
      </Link>
      {row.isShort && <Badge variant="red" label="쇼츠" />}
      {row.ratio >= 10 && <Badge variant="error" label="떡상" />}
    </HStack>
  );
}

const columns = [
  {
    key: 'rank',
    header: '순위',
    width: pixel(56),
    align: 'center',
    renderCell: row => <Text color="secondary">{row.rank}</Text>,
  },
  {key: 'thumb', header: '썸네일', width: pixel(168), renderCell: row => <Thumb row={row} width="100%" />},
  {key: 'title', header: '영상 제목', width: proportional(3, {minWidth: 220}), renderCell: row => <Title row={row} />},
  {
    key: 'channel',
    header: '채널 이름',
    width: proportional(1, {minWidth: 120}),
    renderCell: row => (
      <Link href={channelUrl(row.channelId)} isExternalLink color="secondary">
        {row.channel}
      </Link>
    ),
  },
  {key: 'subs', header: '구독자', width: pixel(104), align: 'end', renderCell: row => <Text hasTabularNumbers>{comma(row.subs)}</Text>},
  {key: 'views', header: '조회수', width: pixel(112), align: 'end', renderCell: row => <Text hasTabularNumbers>{comma(row.views)}</Text>},
  {key: 'ratio', header: '배율', width: pixel(88), align: 'end', renderCell: row => <Ratio value={row.ratio} />},
  {key: 'date', header: '올린 날', width: pixel(108), renderCell: row => <Text color="secondary">{dateText(row.date)}</Text>},
];

function ResultList({rows}) {
  return (
    <List hasDividers>
      {rows.map(row => (
        <ListItem
          key={row.id}
          label={<Title row={row} />}
          description={
            <VStack gap={1}>
              <Thumb row={row} width="100%" />
              <Text color="secondary">
                {row.rank}위 · {row.channel} · 구독자 {comma(row.subs)} · 조회수 {comma(row.views)} · {dateText(row.date)}
              </Text>
              <Ratio value={row.ratio} />
            </VStack>
          }
        />
      ))}
    </List>
  );
}

export default function App() {
  const isNarrow = useIsNarrow();
  const [savedKey, setSavedKey] = useState(readKey);
  const [keyDraft, setKeyDraft] = useState('');
  const [isKeyOpen, setIsKeyOpen] = useState(() => !readKey());

  const [keyword, setKeyword] = useState('');
  const [days, setDays] = useState('7');
  const [minViews, setMinViews] = useState(10000);
  const [maxSubs, setMaxSubs] = useState(null);
  const [noLongLive, setNoLongLive] = useState(true);
  const [withShorts, setWithShorts] = useState(true);

  const [message, setMessage] = useState(null); // {status, title, description?}
  const [statusLine, setStatusLine] = useState('');
  const [rows, setRows] = useState(null);
  const [isBusy, setIsBusy] = useState(false);

  function saveKey() {
    const v = keyDraft.trim();
    if (!v) {
      setMessage({status: 'error', title: '키 입력칸이 비어 있어요.'});
      return;
    }
    try {
      localStorage.setItem(KEY_NAME, v);
    } catch {
      setMessage({status: 'error', title: '이 브라우저에 키를 저장할 수 없어요.'});
      return;
    }
    setSavedKey(v);
    setKeyDraft('');
    setIsKeyOpen(false);
    setMessage({status: 'success', title: '키를 저장했어요.'});
  }

  function deleteKey() {
    try {
      localStorage.removeItem(KEY_NAME);
    } catch {
      /* 무시 */
    }
    setSavedKey('');
    setIsKeyOpen(true);
    setMessage({status: 'info', title: '저장된 키를 지웠어요.'});
  }

  async function search() {
    setMessage(null);
    if (!savedKey) {
      setIsKeyOpen(true);
      setMessage({status: 'error', title: '먼저 API 키를 넣어 주세요'});
      return;
    }
    const kw = keyword.trim();
    if (!kw) {
      setMessage({status: 'error', title: '키워드를 넣어 주세요.'});
      return;
    }
    const started = performance.now();
    setIsBusy(true);
    setRows(null);
    setStatusLine('찾는 중…');
    try {
      const result = await findVideos({
        key: savedKey,
        keyword: kw,
        days: Number(days) || 7,
        minViews: Number(minViews) || 0,
        maxSubs: Number.isFinite(maxSubs) ? maxSubs : null,
        noLongLive,
        withShorts,
      });
      const secs = ((performance.now() - started) / 1000).toFixed(1);
      setStatusLine(`영상 ${comma(result.total)}개 중 ${comma(result.rows.length)}개 · 걸린 시간 ${secs}초`);
      if (!result.rows.length) {
        setMessage({status: 'info', title: '조건에 맞는 영상이 없어요. 최소 조회수를 낮추거나 기간을 늘려 보세요'});
      }
      setRows(result.rows.map((r, i) => ({...r, rank: i + 1})));
    } catch (e) {
      setStatusLine('');
      setMessage({
        status: 'error',
        title: `오류: ${e instanceof ApiError ? e.message : String(e?.message || e)}`,
        description: "키가 맞는지, 구글 클라우드에서 YouTube Data API v3를 '사용'으로 켰는지 확인하세요",
      });
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <VStack gap={6} padding={isNarrow ? 3 : 6} maxWidth={1200} style={{marginInline: 'auto'}}>
      <VStack gap={1}>
        <Heading level={1}>10초 떡상 주제 발굴기</Heading>
        <Text color="secondary">키워드를 넣으면 최근에 구독자보다 훨씬 많이 본 유튜브 영상을 찾아 줍니다.</Text>
      </VStack>

      <Section variant="muted" padding={4}>
        <Collapsible
          isOpen={isKeyOpen}
          onOpenChange={setIsKeyOpen}
          trigger={
            <HStack gap={2} align="center">
              <Text weight="semibold">API 키</Text>
              <Badge variant={savedKey ? 'success' : 'warning'} label={savedKey ? '저장됨' : '없음'} />
            </HStack>
          }
        >
          <VStack gap={2} paddingBlockStart={3}>
            <HStack gap={2} align="end" wrap="wrap">
              <TextInput
                type="password"
                label="YouTube Data API v3 키"
                value={keyDraft}
                onChange={setKeyDraft}
                onEnter={saveKey}
                placeholder={savedKey ? '저장된 키가 있어요. 바꾸려면 새 키를 넣고 저장' : '키를 붙여 넣으세요'}
                autoComplete="off"
                width={isNarrow ? '100%' : 420}
              />
              <Button label="저장" variant="primary" onClick={saveKey} />
              <Button label="지우기" variant="ghost" onClick={deleteKey} />
            </HStack>
            <Text type="supporting" color="secondary">
              키는 이 컴퓨터의 이 브라우저에만 저장됩니다. 코드나 파일 안에는 적히지 않습니다.
            </Text>
          </VStack>
        </Collapsible>
      </Section>

      <VStack gap={4}>
        <HStack gap={2} align="end" wrap="wrap">
          <TextInput
            label="키워드"
            value={keyword}
            onChange={setKeyword}
            onEnter={search}
            placeholder="예: 캠핑 요리"
            startIcon="search"
            size="lg"
            enterKeyHint="search"
            width={isNarrow ? '100%' : 520}
          />
          <Button label="찾기" variant="primary" size="lg" onClick={search} isLoading={isBusy} />
        </HStack>

        <Grid columns={{minWidth: 200}} gap={4} align="end">
          <Selector label="기간" options={PERIODS} value={days} onChange={v => setDays(v || '7')} />
          <NumberInput
            label="최소 조회수"
            value={minViews}
            onChange={v => setMinViews(Number.isFinite(v) ? v : 0)}
            min={0}
            step={1000}
            isIntegerOnly
            formatValue={comma}
          />
          <NumberInput
            label="최대 구독자"
            description="빈칸 = 제한 없음"
            value={maxSubs}
            onChange={v => setMaxSubs(Number.isFinite(v) ? v : null)}
            min={0}
            step={1000}
            isIntegerOnly
            hasClear
            placeholder="제한 없음"
            formatValue={comma}
          />
        </Grid>
        <HStack gap={6} wrap="wrap">
          <Switch label="1시간 넘는 라이브 다시보기 빼기" value={noLongLive} onChange={setNoLongLive} />
          <Switch label="쇼츠 포함" value={withShorts} onChange={setWithShorts} />
        </HStack>
      </VStack>

      {message && <Banner status={message.status} title={message.title} description={message.description} />}

      <VStack gap={3}>
        {statusLine && <Text color="secondary">{statusLine}</Text>}
        {rows && rows.length > 0 &&
          (isNarrow ? (
            <ResultList rows={rows} />
          ) : (
            <Table
              data={rows}
              columns={columns}
              idKey="id"
              hasHover
              emptyState={<EmptyState title="결과가 없어요" isCompact />}
            />
          ))}
      </VStack>

      <VStack gap={1}>
        <Text type="supporting" color="secondary">키워드 한 번에 약 200 단위 사용, 무료 하루 한도 10,000 단위</Text>
        <Text type="supporting" color="secondary">
          배율 = 조회수 ÷ 채널 구독자. '쇼츠'는 3분 이하 영상을 쇼츠로 추정한 표시입니다.
        </Text>
      </VStack>
    </VStack>
  );
}
