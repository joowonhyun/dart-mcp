const $ = (id) => document.getElementById(id);

// 텍스트는 전부 textContent로 넣는다. 모델 출력을 innerHTML로 넣지 않는다.
const h = (tag, props = {}, ...children) => {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...children.flat().filter((child) => child !== null && child !== undefined && child !== false));
  return el;
};

const SINGLE_COLUMN = matchMedia('(max-width: 860px)');

const TOOL_LABELS = { search_company: '회사 검색', list_disclosures: '공시 목록', get_disclosure: '본문 읽기' };

const formatYmd = (ymd) => `${ymd.slice(0, 4)}.${ymd.slice(4, 6)}.${ymd.slice(6, 8)}`;

const formatCallArgs = ({ name, args }) => {
  if (name === 'search_company') return args.name;
  if (name === 'list_disclosures') return args.from && args.to ? `${formatYmd(args.from)} ~ ${formatYmd(args.to)}` : '최근 30일';
  if (name === 'get_disclosure') return args.rcept_no;
  return JSON.stringify(args);
};

const formatDate = (date) => date.replaceAll('-', '.');

const isUnverified = (value, numbers) => numbers.some((number) => value.includes(number));

const renderTrace = (calls) => {
  $('trace').hidden = calls.length === 0;
  $('traceCount').textContent = `${calls.length}회`;
  $('traceList').replaceChildren(
    ...calls.map((call) =>
      h('li', {}, h('span', {}, h('span', { className: 'tool', textContent: TOOL_LABELS[call.name] ?? call.name }), formatCallArgs(call),
        call.error ? h('span', { className: 'failed', textContent: ` 오류: ${call.error}` }) : null)),
    ),
  );
};

const renderCheck = (numbers) =>
  numbers.length === 0
    ? h('p', { className: 'check' }, h('strong', { textContent: '원문 대조 통과' }), ' 요약에 나온 숫자를 모두 공시 원문에서 찾았습니다.')
    : h('p', { className: 'check warn' }, h('strong', { textContent: '원문에서 찾지 못한 숫자' }), ` ${numbers.join(', ')}. 아래에 표시한 값은 원문 링크에서 확인하세요.`);

const renderDisclosure = (d, index, numbers) =>
  h('article', { className: 'card', style: `--i:${index + 2}` },
    h('div', { className: 'card-head' },
      h('h3', { textContent: d.title }),
      h('time', { dateTime: d.date, textContent: formatDate(d.date) })),
    h('p', { className: 'summary', textContent: d.summary }),
    d.highlights.length > 0 && h('dl', { className: 'figures' },
      d.highlights.map(({ label, value }) =>
        h('div', {},
          h('dt', { textContent: label }),
          h('dd', { textContent: value, className: isUnverified(value, numbers) ? 'unverified' : '', title: isUnverified(value, numbers) ? '원문에서 찾지 못한 숫자가 있습니다' : '' })))),
    h('a', { className: 'source', href: d.url, target: '_blank', rel: 'noreferrer', textContent: 'DART 원문 보기 ↗' }));

const renderReport = ({ report, unverifiedNumbers }) => [
  h('p', { className: 'overview', textContent: report.overview }),
  report.disclosures.length > 0 && renderCheck(unverifiedNumbers),
  ...report.disclosures.map((d, i) => renderDisclosure(d, i, unverifiedNumbers)),
];

const renderError = (message) =>
  h('div', { className: 'error', role: 'alert' },
    h('p', { className: 'error-title', textContent: '요약하지 못했습니다' }),
    h('p', { textContent: message }));

const renderLoading = (seconds) => [
  h('p', { className: 'loading-note', textContent: `공시를 찾아 읽는 중입니다 (${seconds}초)` }),
  ...[0, 1].map(() => h('div', { className: 'skeleton', ariaHidden: 'true' }, h('span'), h('span'), h('span'))),
];

// 한 줄 배치에서는 결과가 입력창과 도구 호출 기록 아래에 있어 화면 밖에 생긴다.
// 결과가 오면 위쪽에 도구 호출 기록이 늘어 결과가 밀리므로, 시작과 끝에 한 번씩 부른다.
const revealResult = () => {
  if (SINGLE_COLUMN.matches) $('result').scrollIntoView({ behavior: 'smooth', block: 'start' });
};

const summarize = async (question) => {
  const started = Date.now();
  const tick = () => $('result').replaceChildren(...renderLoading(Math.floor((Date.now() - started) / 1000)));
  tick();
  const timer = setInterval(tick, 1000);
  revealResult();
  $('submit').disabled = true;
  $('submit').textContent = '요약 중';
  renderTrace([]);
  try {
    const res = await fetch('/api/summarize', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ question }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    $('result').replaceChildren(...renderReport(data).filter(Boolean));
    renderTrace(data.calls);
    $('model').textContent = `모델 ${data.model}`;
  } catch (e) {
    $('result').replaceChildren(renderError(e.message));
  } finally {
    clearInterval(timer);
    $('submit').disabled = false;
    $('submit').textContent = '요약하기';
    revealResult();
  }
};

$('form').addEventListener('submit', (event) => {
  event.preventDefault();
  summarize($('question').value);
});

for (const example of document.querySelectorAll('.example')) {
  example.addEventListener('click', () => {
    $('question').value = example.textContent;
    summarize(example.textContent);
  });
}
