/*
 * 입냄새 원인 찾기 (베타) — 판정 엔진
 *
 * 점수를 더하지 않는다. 대신 아래 순서로 판정한다.
 *   1. 문항마다 "신호"인지 본다 (빈도형은 가끔 이상, 예/아니오는 예 등).
 *   2. 영역마다 신호를 세어 3단계 등급(집중 관리 / 함께 관리 / 참고)을 준다.
 *   3. 걸린 영역끼리의 연결을 보고, 나가는 연결이 가장 많은 영역을 시작점으로 고른다.
 *   4. 카드 조건에 맞는 카드를 고르고, 시작점에서 2개 + 입안·목에서 1개를 "먼저 할 3가지"로 뽑는다.
 *   5. 경고 신호(RF)는 등급과 따로, 결과 맨 앞과 맨 끝에 진료 안내로 보여 준다.
 *
 * 브라우저에서는 window.HC_ENGINE, Node에서는 module.exports로 쓴다.
 * 이 파일은 네트워크 요청을 하지 않고 응답을 어디에도 저장하지 않는다.
 */
(function (root) {
  'use strict';

  var D = (typeof module !== 'undefined' && module.exports) ? require('./data.js') : root.HC_DATA;
  var C = (typeof module !== 'undefined' && module.exports) ? require('./cards.js') : root.HC_CARDS;

  var GRADE_RANK = { focus: 3, with: 2, note: 1, none: 0 };
  var GRADE_NAME = { focus: '집중 관리', with: '함께 관리', note: '참고', none: '해당 없음' };

  // 문항 id → 문항
  var Q = {};
  D.SECTIONS.forEach(function (s) { s.questions.forEach(function (q) { Q[q.id] = q; }); });

  function optionsOf(q) {
    if (q.type === 'freq') return D.FREQ;
    if (q.type === 'yn') return D.YN;
    if (q.type === 'test') return D.TEST;
    return q.options;
  }

  // 한 문항의 답이 신호인지, 강한 신호인지
  function signalOf(q, a) {
    var none = { hit: false, strong: false };
    if (a === undefined || a === null) return none;
    switch (q.type) {
      case 'freq': return { hit: a >= 2, strong: a >= 3 };
      case 'yn':
      case 'test': return { hit: a === 0, strong: false };
      case 'single': return {
        hit: (q.hit || []).indexOf(a) >= 0,
        strong: (q.strong || []).indexOf(a) >= 0
      };
      case 'multi': {
        var sel = (a || []).filter(function (i) { return i !== q.none; });
        return { hit: sel.length >= 1, strong: q.strongCount ? sel.length >= q.strongCount : false };
      }
    }
    return none;
  }

  function answerLabel(q, a) {
    var opts = optionsOf(q);
    if (Array.isArray(a)) return a.map(function (i) { return opts[i]; }).join(', ');
    return opts[a];
  }

  /*
   * 등급 규칙 (위에서부터 처음 맞는 것)
   *  집중 관리: 핵심 신호 하나가 강함 · 신호 4개 이상 · 신호 2개 이상이면서 일상 영향이 큼(CO-08 "상당히" 이상)
   *  함께 관리: 신호 2~3개 · 핵심 신호가 하나라도 있음
   *  참고     : 신호 1개
   *  해당 없음: 신호 0개
   */
  function gradeArea(signals, impactHigh) {
    var n = signals.length;
    if (n === 0) return 'none';
    var coreStrong = signals.some(function (s) { return s.core && s.strong; });
    if (coreStrong || n >= 4 || (n >= 2 && impactHigh)) return 'focus';
    var coreHit = signals.some(function (s) { return s.core; });
    if (n >= 2 || coreHit) return 'with';
    return 'note';
  }

  function evaluate(answers) {
    answers = answers || {};
    var ans = function (id) { return answers[id]; };
    var impactHigh = ans('CO-08') >= 2;

    // 1~2. 영역별 신호와 등급
    var areas = {};
    D.AREAS.forEach(function (ar) { areas[ar.code] = { code: ar.code, name: ar.name, blurb: ar.blurb, signals: [] }; });
    Object.keys(Q).forEach(function (id) {
      var q = Q[id];
      if (!q.area || q.area === 'RF') return;
      var s = signalOf(q, ans(id));
      if (s.hit) areas[q.area].signals.push({ id: id, text: q.text, answer: answerLabel(q, ans(id)), core: !!q.core, strong: s.strong });
    });
    Object.keys(areas).forEach(function (k) { areas[k].grade = gradeArea(areas[k].signals, impactHigh); });
    var on = function (code) { return areas[code] && areas[code].grade !== 'none'; };
    var hitCodes = D.AREAS.map(function (a) { return a.code; }).filter(on);

    // 3. 연결과 시작점
    var links = D.LINKS.filter(function (l) { return on(l[0]) && on(l[1]); })
      .map(function (l) { return { from: l[0], to: l[1], text: l[2], evidence: l[3] }; });
    var start = null;
    hitCodes.forEach(function (code) {
      var out = links.filter(function (l) { return l.from === code; });
      var cand = {
        code: code,
        out: out.length,
        rank: GRADE_RANK[areas[code].grade],
        strongOut: out.filter(function (l) { return l.evidence === 'strong'; }).length
      };
      if (!start ||
          cand.out > start.out ||
          (cand.out === start.out && cand.rank > start.rank) ||
          (cand.out === start.out && cand.rank === start.rank && cand.strongOut > start.strongOut)) start = cand;
    });

    // 카드 조건에 넘길 도구
    var tried = (ans('CO-09') || []).map(function (i) { return Q['CO-09'].options[i]; });
    var ctx = {
      ans: ans,
      hit: function (id) { return signalOf(Q[id], ans(id)).hit; },
      strong: function (id) { return signalOf(Q[id], ans(id)).strong; },
      has: function (id, i) { return (ans(id) || []).indexOf(i) >= 0; },
      on: on,
      grade: function (code) { return areas[code] ? areas[code].grade : 'none'; },
      tried: function (label) { return tried.indexOf(label) >= 0; }
    };
    function render(card) {
      return {
        id: card.id, area: card.area, title: card.title, quick: !!card.quick, help: !!card.help,
        body: card.body.map(function (b) { return typeof b === 'function' ? b(ctx) : b; }).filter(Boolean)
      };
    }

    // 4. 영역별 카드 (시작점 → 등급 높은 순 → 영역 순서)
    var order = hitCodes.slice().sort(function (a, b) {
      if (start && a === start.code) return -1;
      if (start && b === start.code) return 1;
      return GRADE_RANK[areas[b].grade] - GRADE_RANK[areas[a].grade];
    });
    order.forEach(function (code) {
      areas[code].cards = C.CARDS.filter(function (c) { return c.area === code && c.when(ctx); }).map(render);
    });

    // 먼저 할 3가지: 시작점에서 2개, 입안·목(OR·TH)에서 바로 할 수 있는 것 1개
    var stars = [];
    if (start) {
      var pick = function (card) { if (card && stars.length < 3 && stars.indexOf(card) < 0) stars.push(card); };
      areas[start.code].cards.filter(function (c) { return !c.help; }).slice(0, 2).forEach(pick);
      var quick = [];
      ['OR', 'TH'].forEach(function (code) {
        if (on(code)) quick = quick.concat(areas[code].cards.filter(function (c) { return c.quick; }));
      });
      if (!quick.length) quick = [render(C.CARDS.filter(function (c) { return c.id === 'OR-tongue'; })[0])];
      quick.filter(function (c) { return !stars.some(function (s) { return s.id === c.id; }); }).slice(0, 1).forEach(pick);
      // 시작점 카드가 2개보다 적으면 다음 영역에서 채운다
      order.slice(1).forEach(function (code) {
        areas[code].cards.forEach(function (c) {
          if (stars.length < 3 && !c.help && !stars.some(function (s) { return s.id === c.id; })) stars.push(c);
        });
      });
    }

    // 5. 경고 신호와 냄새 읽기
    var warnings = Object.keys(Q).filter(function (id) { return Q[id].area === 'RF' && ans(id) === 0; })
      .map(function (id) { return { id: id, text: Q[id].text, dept: Q[id].dept }; });
    var smell = (ans('CO-05') || []).filter(function (i) { return i < C.SMELL_NOTES.length; })
      .map(function (i) { return C.SMELL_NOTES[i]; });

    var common = C.COMMON.filter(function (c) { return c.when(ctx); }).map(render);

    return {
      areas: order.map(function (code) { return areas[code]; }),
      allAreas: D.AREAS.map(function (a) { return areas[a.code]; }),
      start: start ? { code: start.code, name: areas[start.code].name, out: start.out } : null,
      links: links,
      stars: stars,
      warnings: warnings,
      smell: smell,
      common: common,
      needsHelp: areas.PS.grade === 'focus',
      impactHigh: impactHigh
    };
  }

  var engine = { evaluate: evaluate, signalOf: signalOf, gradeArea: gradeArea, optionsOf: optionsOf, GRADE_NAME: GRADE_NAME, QUESTIONS: Q };
  if (typeof module !== 'undefined' && module.exports) module.exports = engine;
  else root.HC_ENGINE = engine;
})(this);
