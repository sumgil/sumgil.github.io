/*
 * 숨길 (SUMGIL) — 화면
 * 응답은 이 파일의 변수(answers) 안에만 있다. 저장소(localStorage 등)나 네트워크를 쓰지 않는다.
 */
(function () {
  'use strict';
  var D = window.HC_DATA, E = window.HC_ENGINE;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) {
    return String(s).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  };
  var css = function (name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); };
  var inFrame = window.self !== window.top;

  // 설문 순서: 단원 순서대로 문항을 한 줄로 편다
  var FLOW = [];
  D.SECTIONS.forEach(function (s) {
    s.questions.forEach(function (q, k) { FLOW.push({ q: q, sec: s, first: k === 0 }); });
  });

  var answers = {}, at = 0, nick = '', lastText = '', timer = null;

  function show(id) {
    ['intro', 'survey', 'result'].forEach(function (k) { $(k).hidden = k !== id; });
    window.scrollTo(0, 0);
  }

  // ---------- 시작 ----------
  function syncStart() { $('start').disabled = !($('c-age').checked && $('c-med').checked); }
  $('c-age').addEventListener('change', syncStart);
  $('c-med').addEventListener('change', syncStart);
  $('start').addEventListener('click', function () {
    nick = $('nick').value.trim().slice(0, 12);
    at = 0; show('survey'); drawQ();
  });

  // ---------- 한 화면에 한 문항 ----------
  var EXCL = /^(해당 없음|없음|잘 모르겠음)$/;

  function drawQ() {
    var f = FLOW[at], q = f.q, multi = q.type === 'multi', cur = answers[q.id];
    $('bar').style.width = Math.round(at / FLOW.length * 100) + '%';
    $('count').textContent = (at + 1) + ' / ' + FLOW.length;
    var opts = E.optionsOf(q).map(function (o, i) {
      var on = multi ? (cur || []).indexOf(i) >= 0 : cur === i;
      return '<button type="button" class="opt' + (multi ? ' multi' : '') + '" data-i="' + i + '" aria-pressed="' + on + '"><span class="mk"></span>' + esc(o) + '</button>';
    }).join('');
    $('qbox').innerHTML =
      '<p class="sec-label">' + esc(f.sec.title) + '</p>' +
      (f.first && f.sec.intro ? '<p class="sec-intro">' + esc(f.sec.intro) + '</p>' : '') +
      '<h2 class="qtext">' + esc(q.text) + '</h2>' +
      (multi ? '<p class="qhint">해당하는 것을 모두 고른 뒤 "다음"을 누르십시오.</p>' : '') +
      '<div class="opts" role="group">' + opts + '</div>';
    $('next').hidden = !multi && cur === undefined;
    syncNext();
    var first = $('qbox').querySelector('.opt'); if (first && at > 0) first.focus({ preventScroll: true });
  }

  function syncNext() {
    var q = FLOW[at].q, a = answers[q.id];
    $('next').disabled = q.type === 'multi' ? !(a && a.length) : a === undefined;
    $('next').textContent = at === FLOW.length - 1 ? '결과 보기' : '다음';
  }

  function go(step) {
    clearTimeout(timer);
    at += step;
    if (at < 0) { at = 0; show('intro'); return; }
    if (at >= FLOW.length) { at = FLOW.length - 1; showResult(); return; }
    drawQ(); window.scrollTo(0, 0);
  }

  $('qbox').addEventListener('click', function (e) {
    var b = e.target.closest('.opt'); if (!b) return;
    var q = FLOW[at].q, i = Number(b.dataset.i);
    if (q.type === 'multi') {
      var opts = q.options, cur = (answers[q.id] || []).slice(), has = cur.indexOf(i) >= 0;
      cur = has ? cur.filter(function (x) { return x !== i; }) : cur.concat(i);
      if (!has && EXCL.test(opts[i])) cur = [i];
      else if (!has) cur = cur.filter(function (k) { return !EXCL.test(opts[k]); });
      answers[q.id] = cur.sort(function (a, b2) { return a - b2; });
      Array.prototype.forEach.call($('qbox').querySelectorAll('.opt'), function (el) {
        el.setAttribute('aria-pressed', answers[q.id].indexOf(Number(el.dataset.i)) >= 0);
      });
      syncNext();
    } else {
      answers[q.id] = i;
      Array.prototype.forEach.call($('qbox').querySelectorAll('.opt'), function (el) {
        el.setAttribute('aria-pressed', Number(el.dataset.i) === i);
      });
      clearTimeout(timer);
      timer = setTimeout(function () { go(1); }, 260);   // 고르면 잠시 뒤 다음 문항으로
    }
  });
  $('next').addEventListener('click', function () { if (!$('next').disabled) go(1); });
  $('prev').addEventListener('click', function () { go(-1); });

  // ---------- 결과: 보고서 ----------
  function today() { var d = new Date(); return d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일'; }
  function reportNo() {
    var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; };
    var r = new Uint8Array(2); (window.crypto || {}).getRandomValues ? crypto.getRandomValues(r) : (r[0] = 7, r[1] = 42);
    return 'SG-' + String(d.getFullYear()).slice(2) + p(d.getMonth() + 1) + p(d.getDate()) + '-' + ((r[0] << 8 | r[1]).toString(16).toUpperCase().padStart(4, '0'));
  }
  // 받침에 따라 '로' / '으로' (ㄹ 받침은 '로')
  function ro(word) {
    var c = word.charCodeAt(word.length - 1) - 0xac00;
    if (c < 0 || c > 11171) return '(으)로';
    var j = c % 28; return j === 0 || j === 8 ? '로' : '으로';
  }
  function list(items) { return '<ul>' + items.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>'; }
  function card(c) { return '<div class="card"><h4>' + esc(c.title) + '</h4>' + list(c.body) + '</div>'; }
  function name(code) { return D.AREAS.filter(function (a) { return a.code === code; })[0].name; }
  function sheet(n, title, body, cls) {
    return '<section class="sheet' + (cls ? ' ' + cls : '') + '">' + (title ? '<div class="sh"><b>' + n + '</b><h2>' + esc(title) + '</h2></div>' : '') + body + '</section>';
  }

  function showResult() {
    var r = E.evaluate(answers), G = E.GRADE_NAME, W = { focus: 100, with: 66, note: 33, none: 0 };
    var who = nick ? nick + '님' : '회원님', no = reportNo(), h = [], t = [];
    var cnt = { focus: 0, with: 0, note: 0 }; r.areas.forEach(function (a) { cnt[a.grade]++; });

    // 표지
    h.push(sheet('', '', '<p class="kind">숨길 · 구취 원인 연결 분석 리포트</p><h1>' + esc(who) + '의 코칭 리포트</h1>' +
      '<dl class="meta"><dt>작성일</dt><dd>' + today() + '</dd><dt>리포트 번호</dt><dd>' + no + '</dd></dl>', 'cover'));
    t.push('숨길 · ' + who + '의 코칭 리포트', today() + ' · ' + no, '진단이 아닌 생활습관 관리 참고 자료입니다.', '');

    if (r.warnings.length) {
      var w = r.warnings.map(function (x) { return x.text.replace(/\?$/, '') + ' → ' + x.dept + '에서 먼저 확인'; });
      h.push('<section class="sheet alert"><h2>먼저 진료로 확인할 것</h2><p>아래 항목에 "예"라고 답하셨습니다. 생활습관 관리보다 진료가 먼저일 수 있습니다.</p>' + list(w) + '</section>');
      t.push('[먼저 진료로 확인할 것]'); w.forEach(function (x) { t.push('- ' + x); }); t.push('');
    }

    // 1. 한눈에 보기
    var key = [];
    if (r.start) {
      key.push('걸린 영역은 ' + r.areas.length + '곳입니다. 집중 관리 ' + cnt.focus + '곳, 함께 관리 ' + cnt.with + '곳, 참고 ' + cnt.note + '곳입니다.');
      key.push('시작점은 ' + r.start.name + '입니다. 다른 걸린 영역으로 이어지는 연결이 ' + r.start.out + '개로 가장 많아, 여기를 먼저 풀면 다른 곳도 함께 풀릴 가능성이 큽니다.');
      key.push('먼저 할 일은 ' + r.stars.map(function (c) { return c.title; }).join(', ') + '입니다.');
    } else {
      key.push('이번 답에서는 뚜렷하게 걸리는 영역이 없었습니다.');
      key.push('냄새가 걱정된다면 구취 측정을 하는 치과에서 객관적으로 확인해 보십시오.');
    }
    var top3 = r.stars.length ? '<ol class="top3">' + r.stars.map(function (c, i) {
      return '<li><span class="n">' + (i + 1) + '</span><div><strong>' + esc(c.title) + '</strong><p>' + esc(c.body[0]) + (c.body[1] ? ' ' + esc(c.body[1]) : '') + '</p></div></li>';
    }).join('') + '</ol>' : '';
    h.push(sheet('01', '한눈에 보기', '<ul class="key">' + key.map(function (k) { return '<li>' + esc(k) + '</li>'; }).join('') + '</ul>' +
      (top3 ? '<h3 style="margin-top:22px;font-size:17px">먼저 할 3가지</h3>' + top3 : '')));
    t.push('[한눈에 보기]'); key.forEach(function (k) { t.push('- ' + k); }); t.push('');

    // 2. 영역 프로필
    h.push(sheet('02', '영역 프로필', '<div class="rows">' + r.allAreas.map(function (a) {
      var isS = r.start && r.start.code === a.code;
      return '<div class="row' + (a.grade !== 'none' ? ' on' : '') + '"><span' + (isS ? ' class="start"' : '') + '>' + esc(a.name) + '</span><span class="track"><i style="width:' + W[a.grade] + '%"></i></span><span class="g">' + G[a.grade] + '</span></div>';
    }).join('') + '</div><p class="small mute" style="margin:12px 0 0">막대는 점수가 아니라 등급입니다. 문항마다 신호인지 보고, 영역마다 신호를 세어 등급을 정했습니다.</p>'));
    t.push('[영역 프로필]'); r.allAreas.forEach(function (a) { if (a.grade !== 'none') t.push('- ' + a.name + ': ' + G[a.grade]); }); t.push('');

    // 3. 영역별 분석과 실천
    if (r.areas.length) {
      var body = r.areas.map(function (a) {
        var isS = r.start && r.start.code === a.code;
        var outs = r.links.filter(function (l) { return l.from === a.code; }).map(function (l) { return name(l.to); });
        var flow = outs.length ? '<p class="flow">이 영역은 ' + esc(outs.join(', ')) + ro(outs[outs.length - 1]) + ' 이어집니다.</p>' : '';
        var inner = '<p class="small mute" style="margin:0">' + esc(a.blurb) + '</p>' + flow + a.cards.map(card).join('');
        var head = '<h3>' + esc(a.name) + '<span class="chip ' + a.grade + '">' + G[a.grade] + '</span>' + (isS ? '<span class="chip start">시작점</span>' : '') + '</h3>';
        t.push('[' + a.name + ' · ' + G[a.grade] + ']'); a.cards.forEach(function (c) { t.push('- ' + c.title + ': ' + c.body.join(' ')); }); t.push('');
        return a.grade === 'note'
          ? '<div class="area"><details><summary>' + esc(a.name) + ' · 참고</summary>' + inner + '</details></div>'
          : '<div class="area">' + head + inner + '</div>';
      }).join('');
      var help = r.needsHelp ? '<div class="help"><strong>이야기할 곳이 있습니다</strong><p style="margin:4px 0 0">입냄새 걱정이 하루를 크게 차지하고 있다면 혼자 견디지 않아도 됩니다.</p>' +
        list(['정신건강위기상담전화 1577-0199 (24시간)', '자살예방상담전화 109 (24시간)', '청소년상담 1388 (만 24세 이하)']) + '</div>' : '';
      h.push(sheet('03', '영역별 분석과 실천', body + help));
    }

    // 4. 모두에게
    var smell = r.smell.length ? '<h3 style="font-size:17px">고르신 냄새</h3>' + list(r.smell) + '<p class="small mute">냄새만으로 원인을 정할 수는 없습니다. 다른 답과 함께 보십시오.</p>' : '';
    h.push(sheet('04', '기본 관리', smell + r.common.map(card).join('') +
      (r.warnings.length ? '<div class="alert" style="margin-top:14px"><strong>다시 한번</strong><p style="margin:4px 0 0">맨 앞의 "먼저 진료로 확인할 것"은 위의 관리와 별개로 병원에서 먼저 확인하십시오.</p></div>' : '') +
      '<p class="sign">숨길(SUMGIL) 베타 · 리포트 번호 ' + no + ' · 이 리포트는 응답을 바탕으로 정해진 규칙에 따라 자동으로 만들어졌으며, 의료기관의 진단이나 진료를 대신하지 않습니다.</p>'));
    r.common.forEach(function (c) { t.push('- ' + c.title + ': ' + c.body.join(' ')); });

    lastText = t.join('\n');
    $('report').innerHTML = h.join('');
    $('saved').hidden = true;
    show('result');
  }

  // ---------- 저장 ----------
  function say(msg) { $('saved').textContent = msg; $('saved').hidden = false; }
  function openAll(open) {
    var ds = $('report').querySelectorAll('details'), was = [];
    Array.prototype.forEach.call(ds, function (d, i) { was[i] = d.open; d.open = open === undefined ? d.open : open; });
    return function () { Array.prototype.forEach.call(ds, function (d, i) { d.open = was[i]; }); };
  }

  $('save-pdf').addEventListener('click', function () {
    if (inFrame) { say('미리보기 화면에서는 저장이 막혀 있습니다. 실제 사이트에서 다시 눌러 주십시오.'); return; }
    var restore = openAll(true);
    try { window.print(); } catch (e) {}
    setTimeout(restore, 500);
    say('인쇄 창에서 "PDF로 저장"을 고르십시오. 휴대폰에서는 공유 → 인쇄 또는 PDF로 저장할 수 있습니다.');
  });

  $('save-img').addEventListener('click', function () {
    if (inFrame) { say('미리보기 화면에서는 저장이 막혀 있습니다. 실제 사이트에서 다시 눌러 주십시오.'); return; }
    if (!window.html2canvas) { say('이미지 저장을 준비하지 못했습니다. PDF로 저장을 써 주십시오.'); return; }
    var el = $('report'), restore = openAll(true), btn = $('save-img');
    btn.disabled = true; say('이미지를 만들고 있습니다…');
    var w = el.offsetWidth, h = el.offsetHeight, scale = Math.max(1, Math.min(2, Math.sqrt(16000000 / (w * h))));
    window.html2canvas(el, { scale: scale, backgroundColor: css('--soft') || '#ffffff', logging: false }).then(function (canvas) {
      canvas.toBlob(function (blob) {
        if (!blob) { say('이미지를 만들지 못했습니다. PDF로 저장을 써 주십시오.'); return; }
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = 'sumgil-report.png';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
        say('이미지를 저장했습니다. 휴대폰에서는 다운로드 폴더나 파일 앱에서 찾을 수 있습니다.');
      }, 'image/png');
    }).catch(function () { say('이미지를 만들지 못했습니다. PDF로 저장을 써 주십시오.'); })
      .then(function () { restore(); btn.disabled = false; });
  });

  $('copy').addEventListener('click', function () {
    if (!navigator.clipboard) { say('이 브라우저에서는 복사를 쓸 수 없습니다.'); return; }
    navigator.clipboard.writeText(lastText).then(function () { say('복사했습니다. 메모장이나 메신저에 붙여 넣어 보관하십시오.'); },
      function () { say('복사하지 못했습니다.'); });
  });

  $('again').addEventListener('click', function () {
    answers = {}; at = 0; lastText = '';
    $('report').innerHTML = '';
    $('c-age').checked = false; $('c-med').checked = false; $('nick').value = ''; syncStart();
    show('intro');
  });
})();
