// 판정 엔진 테스트: node engine.test.js
'use strict';
const assert = require('assert');
const E = require('./engine.js');

// 모든 문항에 "해당 없음"에 가까운 답을 채운 기본 응답
function base() {
  return {
    'CO-03': 0, 'CO-04': [0], 'CO-05': [7], 'CO-06': [4], 'CO-08': 0, 'CO-09': [9], 'CO-11': 3,
    'OR-01': 0, 'OR-02': 0, 'OR-03': 0,
    'NO-01': 0, 'NO-02': 0, 'NO-03': 1, 'TH-01': 0, 'TH-02': 0, 'TH-03': 0,
    'BR-01': 0, 'BR-02': 0, 'BR-03': 1, 'SL-01': 0, 'SL-02': 0, 'SL-03': 3,
    'GI-01': 0, 'GI-02': 0, 'GI-03': 0, 'DR-01': 0, 'DR-02': 2, 'DR-03': 1,
    'PO-01': [5], 'PO-02': 1, 'LF-01': 0, 'LF-02': 0, 'LF-03': 0,
    'PS-01': 0, 'PS-02': 0, 'PS-03': 0, 'IN-01': 1, 'IN-02': 1,
    'RF-02': 1, 'RF-03': 1, 'RF-04': 1, 'RF-05': 1, 'RF-06': 1, 'RF-07': 1, 'RF-08': 1
  };
}
const grade = (r, code) => r.allAreas.find(a => a.code === code).grade;

// 1. 아무 신호가 없으면 걸린 영역도, 시작점도 없다
{
  const r = E.evaluate(base());
  assert.strictEqual(r.areas.length, 0);
  assert.strictEqual(r.start, null);
  assert.strictEqual(r.stars.length, 0);
  console.log('ok 1 - 신호 없음');
}

// 2. 비염 + 입호흡 + 아침 입마름 + 백태: 시작점은 코(NO)
{
  const a = Object.assign(base(), { 'NO-01': 3, 'NO-02': 2, 'BR-01': 3, 'BR-03': 0, 'SL-01': 3, 'OR-01': 2, 'DR-01': 2 });
  const r = E.evaluate(a);
  assert.strictEqual(grade(r, 'NO'), 'focus');   // 핵심 신호(NO-01)가 "자주"
  assert.strictEqual(grade(r, 'OR'), 'with');    // 핵심 신호가 "가끔"
  assert.strictEqual(r.start.code, 'NO');        // NO → BR·SL·OR로 나가는 연결이 가장 많다
  assert.strictEqual(r.stars.length, 3);
  assert.ok(r.stars.some(s => s.area === 'OR' || s.area === 'TH'), '먼저 할 3가지에 입안·목 관리가 하나는 있다');
  console.log('ok 2 - 코가 시작점');
}

// 3. 신호 2개 + 일상 영향이 크면 집중 관리
{
  const a = Object.assign(base(), { 'GI-02': 2, 'GI-03': 2, 'CO-08': 2 });
  const r = E.evaluate(a);
  assert.strictEqual(grade(r, 'GI'), 'focus');
  const a2 = Object.assign(base(), { 'GI-02': 2, 'GI-03': 2, 'CO-08': 1 });
  assert.strictEqual(grade(E.evaluate(a2), 'GI'), 'with');
  console.log('ok 3 - 일상 영향 규칙');
}

// 4. 핵심이 아닌 신호 1개는 참고
{
  const r = E.evaluate(Object.assign(base(), { 'OR-03': 2 }));
  assert.strictEqual(grade(r, 'OR'), 'note');
  console.log('ok 4 - 참고 등급');
}

// 5. 경고 신호는 등급과 따로 진료 안내로 나온다
{
  const r = E.evaluate(Object.assign(base(), { 'RF-06': 0 }));
  assert.strictEqual(r.warnings.length, 1);
  assert.strictEqual(r.warnings[0].id, 'RF-06');
  console.log('ok 5 - 경고 신호');
}

// 6. 자세 문항은 2개 이상 고르면 강한 핵심 신호
{
  assert.strictEqual(grade(E.evaluate(Object.assign(base(), { 'PO-01': [0] })), 'PO'), 'with');
  assert.strictEqual(grade(E.evaluate(Object.assign(base(), { 'PO-01': [0, 1] })), 'PO'), 'focus');
  console.log('ok 6 - 자세 복수 선택');
}

// 7. 금지 표현이 카드에 없다
{
  const C = require('./cards.js');
  const banned = ['치료', '완치', '보장', '무조건', '부작용 없음', '평생'];
  const text = JSON.stringify(C) + C.CARDS.concat(C.COMMON).map(c => c.body.map(String).join(' ')).join(' ');
  banned.forEach(w => assert.ok(text.indexOf(w) < 0, '금지 표현: ' + w));
  console.log('ok 7 - 금지 표현 없음');
}

console.log('모든 테스트 통과');
