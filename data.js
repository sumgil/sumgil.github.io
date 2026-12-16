/*
 * 입냄새 원인 찾기 (베타) — 문항·영역·연결 데이터
 *
 * 문항 코드는 "영역-번호" 형식이다 (예: NO-01).
 * 베타는 전체 문항 은행 가운데 모든 사람이 답하는 "확인 문항"만 쓴다.
 * 응답은 이 파일이나 서버 어디에도 저장되지 않는다.
 */
(function (root) {
  'use strict';

  var FREQ = ['전혀 없음', '드물게', '가끔', '자주', '거의 매일'];
  var YN = ['예', '아니오', '잘 모르겠음'];
  var TEST = ['예', '아니오', '해 볼 수 없음'];

  // 냄새가 영향을 받는 영역. RF(경고 신호)는 등급을 매기지 않으므로 여기에 없다.
  var AREAS = [
    { code: 'OR', name: '혀·잇몸·치아', blurb: '입안 자체에서 냄새가 만들어지는 곳' },
    { code: 'NO', name: '코·부비동', blurb: '코막힘과 목 뒤로 넘어가는 콧물' },
    { code: 'TH', name: '목·편도', blurb: '편도결석과 목 안쪽 이물감' },
    { code: 'BR', name: '호흡 습관', blurb: '깨어 있는 동안의 입호흡과 숨 참기' },
    { code: 'SL', name: '수면', blurb: '자는 동안의 입벌림·코골이·수면 시간' },
    { code: 'GI', name: '위장·식습관', blurb: '역류, 가스, 오래 굶는 습관' },
    { code: 'DR', name: '수분·입마름', blurb: '침이 줄어드는 모든 원인' },
    { code: 'PO', name: '자세·호흡근', blurb: '숨쉬기에 영향을 주는 자세' },
    { code: 'PS', name: '냄새 걱정', blurb: '냄새에 대한 걱정과 그로 인한 행동' },
    { code: 'LF', name: '생활습관', blurb: '흡연, 음주, 피로와 스트레스' },
    { code: 'IN', name: '속냄새', blurb: '입안을 깨끗이 해도 날숨에서 나는 냄새' }
  ];

  /*
   * 문항 형식
   *  freq   : 빈도 5단계. "가끔" 이상이면 신호, "자주" 이상이면 강한 빈도.
   *  yn     : 예/아니오/잘 모르겠음. "예"면 신호.
   *  test   : 자가 테스트. "예"면 신호.
   *  single : 단일 선택. hit에 든 선택지면 신호, strong에 든 선택지면 강한 신호.
   *  multi  : 복수 선택. 문항마다 판정 함수를 둔다.
   * core: 그 영역을 가장 잘 보여 주는 "핵심 신호" 문항.
   */
  var SECTIONS = [
    {
      title: '냄새의 특징',
      intro: '언제, 어떤 냄새가, 어떻게 알게 되었는지는 원인을 가르는 가장 강한 단서입니다.',
      questions: [
        { id: 'CO-03', text: '입냄새를 의식한 지 얼마나 되었습니까?', type: 'single',
          options: ['1년 미만', '1~3년', '3~5년', '5~10년', '10년 이상'] },
        { id: 'CO-04', text: '냄새가 가장 심한 때를 모두 고르십시오.', type: 'multi',
          options: ['아침에 일어났을 때', '공복이거나 끼니를 거른 뒤', '식사 후', '말을 오래 한 뒤', '긴장할 때', '운동 뒤', '저녁이나 피곤할 때', '하루 종일 비슷함'] },
        { id: 'CO-05', text: '냄새가 어떤 냄새에 가깝습니까? 아는 만큼만 고르십시오.', type: 'multi',
          options: ['썩은 달걀·하수구', '시큼하거나 토한 듯한', '비릿한 냄새', '콧물·고름 같은', '쿰쿰하고 고약한', '단내·과일·아세톤 같은', '찌린내·암모니아 같은', '잘 모르겠음'] },
        { id: 'CO-06', text: '입냄새를 어떻게 알게 되었습니까?', type: 'multi',
          options: ['다른 사람이 직접 말함', '가족·연인이 말함', '코를 가리거나 피하는 등 다른 사람의 반응', '스스로 냄새를 맡음', '확신은 없지만 걱정됨'] },
        { id: 'CO-08', text: '입냄새 때문에 일상에 지장이 있는 정도는 어느 정도입니까?', type: 'single',
          options: ['거의 없다', '조금 있다', '상당히 있다', '매우 크다'] },
        { id: 'CO-09', text: '지금까지 해 본 것을 모두 고르십시오.', type: 'multi',
          options: ['치과 스케일링', '사랑니 발치', '편도 수술', '혀클리너', '가글', '유산균', '이비인후과 진료', '내과·소화기내과 진료', '한의원', '없음'] },
        { id: 'CO-11', text: '위에서 고른 것들을 해 본 뒤에도 냄새가 그대로였습니까?', type: 'single',
          options: ['대부분 그대로였다', '일부는 나아졌다', '많이 나아졌다', '해 본 것이 없다'] }
      ]
    },
    {
      title: '입안',
      questions: [
        { id: 'OR-01', area: 'OR', core: true, type: 'freq', text: '혀 뒤쪽에 하얗거나 누런 백태가 끼어 있습니까?' },
        { id: 'OR-02', area: 'OR', core: true, type: 'freq', text: '양치할 때 잇몸에서 피가 나거나 잇몸이 붓습니까?' },
        { id: 'OR-03', area: 'OR', type: 'freq', text: '치아 사이에 음식물이 자주 끼거나, 치실을 쓰면 냄새가 납니까?' }
      ]
    },
    {
      title: '코와 목',
      questions: [
        { id: 'NO-01', area: 'NO', core: true, type: 'freq', text: '코가 막히거나 답답합니까?' },
        { id: 'NO-02', area: 'NO', core: true, type: 'freq', text: '콧물이 목 뒤로 넘어가는 느낌이 있습니까?' },
        { id: 'NO-03', area: 'NO', type: 'yn', text: '비염이나 축농증으로 진단받거나 코 때문에 진료를 받은 적이 있습니까?' },
        { id: 'TH-01', area: 'TH', core: true, type: 'freq', text: '목에서 쌀알 같은 하얗거나 노란 알갱이가 나온 적이 있습니까?' },
        { id: 'TH-02', area: 'TH', type: 'freq', text: '목 안쪽에 무언가 걸린 느낌이나 이물감이 있습니까?' },
        { id: 'TH-03', area: 'TH', type: 'single', text: '편도가 붓거나 편도염을 앓은 적이 있습니까?',
          options: ['없음', '한두 번', '1년에 3번 이상', '편도 수술을 받음'], hit: [2] }
      ]
    },
    {
      title: '숨쉬기와 잠',
      questions: [
        { id: 'BR-01', area: 'BR', core: true, type: 'freq', text: '낮에 깨어 있을 때 입이 벌어져 있거나 입으로 숨을 쉽니까?' },
        { id: 'BR-02', area: 'BR', core: true, type: 'freq', text: '집중하거나 긴장할 때 숨을 참거나 멈추는 것을 알아챈 적이 있습니까?' },
        { id: 'BR-03', area: 'BR', core: true, type: 'test', text: '(직접 해 보기) 입을 다물고 코로만 1분 동안 숨을 쉬어 보십시오. 어렵습니까?' },
        { id: 'SL-01', area: 'SL', core: true, type: 'freq', text: '아침에 일어나면 입이 바싹 말라 있습니까?' },
        { id: 'SL-02', area: 'SL', core: true, type: 'single', text: '코를 골거나 입을 벌리고 잔다는 말을 들은 적이 있습니까?',
          options: ['없음', '입을 벌리고 잔다', '코를 곤다', '둘 다', '같이 자는 사람이 없어 모름'], hit: [1, 2, 3], strong: [3] },
        { id: 'SL-03', area: 'SL', type: 'single', text: '하루에 평균 몇 시간 주무십니까?',
          options: ['5시간 미만', '5~6시간', '6~7시간', '7~8시간', '8시간 이상'], hit: [0, 1] }
      ]
    },
    {
      title: '위장과 수분',
      questions: [
        { id: 'GI-01', area: 'GI', core: true, type: 'freq', text: '신물이 올라오거나 가슴이 쓰립니까?' },
        { id: 'GI-02', area: 'GI', type: 'freq', text: '트림이 잦거나 배에 가스가 차고 더부룩합니까?' },
        { id: 'GI-03', area: 'GI', type: 'freq', text: '끼니를 거르거나 오래 굶는 날이 있습니까?' },
        { id: 'DR-01', area: 'DR', core: true, type: 'freq', text: '낮에도 입이 마르거나 침이 끈적합니까?' },
        { id: 'DR-02', area: 'DR', type: 'single', text: '물을 하루에 몇 잔 드십니까? (종이컵 기준)',
          options: ['4잔 미만', '4~6잔', '7잔 이상'], hit: [0] },
        { id: 'DR-03', area: 'DR', type: 'single', text: '지금 꾸준히 드시는 약이 있습니까?', options: ['예', '아니오'], hit: [0] }
      ]
    },
    {
      title: '자세와 생활',
      questions: [
        { id: 'PO-01', area: 'PO', core: true, type: 'multi', text: '자세에 대해 들어 본 말이나 느끼는 것을 모두 고르십시오.',
          options: ['거북목', '턱이 위로 들려 있음', '등이 굽음', '목과 어깨 사이 근육이 뭉치거나 늘 힘이 들어가 있음', '골반 전방경사', '해당 없음'],
          none: 5, strongCount: 2 },
        { id: 'PO-02', area: 'PO', type: 'yn', text: '하루에 6시간 넘게 앉아 있습니까?' },
        { id: 'LF-01', area: 'LF', core: true, type: 'single', text: '담배(전자담배 포함)를 피웁니까?',
          options: ['안 피움', '끊음', '가끔', '매일'], hit: [2, 3], strong: [3] },
        { id: 'LF-02', area: 'LF', core: true, type: 'single', text: '술은 얼마나 자주 드십니까?',
          options: ['안 마심', '한 달에 몇 번', '주 1번', '주 2번', '주 3번 이상'], hit: [3, 4], strong: [4] },
        { id: 'LF-03', area: 'LF', core: true, type: 'freq', text: '요즘 피로나 스트레스가 큰 편입니까?' }
      ]
    },
    {
      title: '냄새 걱정',
      intro: '정답은 없습니다. 지금 느끼는 그대로 고르십시오.',
      questions: [
        { id: 'PS-01', area: 'PS', core: true, type: 'freq', text: '상대가 아무 말도 하지 않았는데, 코를 만지거나 고개를 돌리는 행동이 내 입냄새 때문이라고 느낀 적이 있습니까?' },
        { id: 'PS-02', area: 'PS', core: true, type: 'freq', text: '입냄새 걱정 때문에 사람을 만나거나 말하는 것을 피한 적이 있습니까?' },
        { id: 'PS-03', area: 'PS', core: true, type: 'single', text: '하루에 입냄새를 얼마나 자주 신경 씁니까?',
          options: ['거의 안 씀', '하루 몇 번', '한 시간에 몇 번', '거의 늘'], hit: [1, 2, 3], strong: [2, 3] }
      ]
    },
    {
      title: '속냄새 직접 해 보기',
      intro: '두 가지 모두 지금 바로 해 볼 수 있습니다. 어렵다면 "해 볼 수 없음"을 고르십시오.',
      questions: [
        { id: 'IN-01', area: 'IN', core: true, type: 'test', text: '양치와 혀 클리닝을 막 끝낸 뒤에도 날숨에서 냄새가 납니까?' },
        { id: 'IN-02', area: 'IN', core: true, type: 'test', text: '입을 다물고 코로만 숨을 내쉬어 손바닥에 모아 맡아 보십시오. 냄새가 납니까?' }
      ]
    },
    {
      title: '먼저 확인할 것',
      intro: '아래 항목은 생활습관 코칭보다 진료가 먼저일 수 있는 신호입니다. 해당하면 결과 맨 앞에 진료 안내를 보여 드립니다.',
      questions: [
        { id: 'RF-02', area: 'RF', type: 'yn', text: '최근 3개월 사이 이유 없이 체중이 많이 줄었습니까?', dept: '내과' },
        { id: 'RF-03', area: 'RF', type: 'yn', text: '갈증이 심하고 소변을 자주 보며, 입에서 과일·아세톤 같은 단내가 납니까?', dept: '내과' },
        { id: 'RF-04', area: 'RF', type: 'yn', text: '입이나 몸에서 소변(암모니아) 같은 냄새가 나고 몸이 자주 붓습니까?', dept: '내과' },
        { id: 'RF-05', area: 'RF', type: 'yn', text: '피가 섞인 가래나 콧물이 나오거나, 2주 넘게 낫지 않는 입·목의 헌 곳이나 혹이 있습니까?', dept: '치과 또는 이비인후과' },
        { id: 'RF-06', area: 'RF', type: 'yn', text: '음식을 삼키기 어렵거나 삼킬 때 아픈 상태가 2주 넘게 이어지고 있습니까?', dept: '이비인후과 또는 소화기내과' },
        { id: 'RF-07', area: 'RF', type: 'yn', text: '열이 자주 나거나 기침이 3주 넘게 이어지고 있습니까?', dept: '내과' },
        { id: 'RF-08', area: 'RF', type: 'yn', text: '입냄새가 최근 몇 주 사이에 갑자기 생기거나 갑자기 심해졌습니까?', dept: '치과나 내과' }
      ]
    }
  ];

  /*
   * 연결 지도: 한 영역의 문제가 다른 영역의 문제를 키우는 방향.
   * 근거: strong(연구 근거가 뚜렷함) / moderate(일부 근거) / observed(운영자 관찰, 화면에 등급을 표시하지 않음)
   */
  var LINKS = [
    ['NO', 'BR', '코가 막히면 입으로 숨을 쉬게 됩니다', 'strong'],
    ['NO', 'SL', '코막힘은 코골이와 자는 동안의 입벌림을 키웁니다', 'strong'],
    ['NO', 'TH', '목 뒤로 넘어간 콧물이 목 안쪽에 점액을 남깁니다', 'moderate'],
    ['NO', 'OR', '목 뒤로 넘어간 점액이 혀 뒤쪽 백태가 됩니다', 'moderate'],
    ['BR', 'DR', '입으로 숨을 쉬면 입안이 마릅니다', 'strong'],
    ['BR', 'IN', '숨을 참거나 얕게 쉬면 날숨 자체에서 냄새가 날 수 있습니다', 'observed'],
    ['SL', 'DR', '자는 동안 입을 벌리면 아침 입마름이 커집니다', 'strong'],
    ['DR', 'OR', '침이 줄면 백태와 냄새를 만드는 세균이 늘어납니다', 'strong'],
    ['DR', 'TH', '목이 마르면 편도에 찌꺼기가 쌓이기 쉽습니다', 'observed'],
    ['PS', 'DR', '긴장하면 침이 줄어듭니다', 'strong'],
    ['PS', 'BR', '냄새 걱정에 숨을 참거나 입을 덜 열게 됩니다', 'observed'],
    ['PS', 'SL', '불안은 잠을 얕게 만듭니다', 'moderate'],
    ['PS', 'GI', '불안은 소화에도 영향을 줍니다', 'moderate'],
    ['PS', 'PO', '불안은 어깨와 목의 긴장으로 이어집니다', 'moderate'],
    ['PO', 'BR', '굽은 자세는 숨을 얕게 만듭니다', 'moderate'],
    ['PO', 'GI', '배를 누르는 자세는 역류를 키웁니다', 'moderate'],
    ['PO', 'NO', '턱이 들리거나 목이 앞으로 나온 자세는 코로 숨쉬기를 불편하게 할 수 있습니다', 'observed'],
    ['GI', 'TH', '역류는 목 이물감과 가래를 만듭니다', 'moderate'],
    ['GI', 'DR', '오래 굶으면 침이 줄어듭니다', 'moderate'],
    ['GI', 'OR', '위장 상태가 혀 상태에 영향을 줍니다', 'observed'],
    ['GI', 'SL', '늦은 식사는 밤 역류와 수면을 방해합니다', 'moderate'],
    ['GI', 'IN', '역류·트림·소화 문제로 속에서 냄새가 올라올 수 있습니다', 'moderate'],
    ['LF', 'OR', '흡연은 잇몸과 혀 상태를 나쁘게 합니다', 'strong'],
    ['LF', 'DR', '흡연·음주는 입안을 말립니다', 'strong'],
    ['LF', 'SL', '음주는 코골이와 입벌림을 키웁니다', 'strong'],
    ['LF', 'GI', '술·흡연은 역류를 키웁니다', 'strong'],
    ['LF', 'NO', '흡연은 코를 자극합니다', 'moderate'],
    ['LF', 'PS', '피로와 스트레스는 걱정을 키웁니다', 'moderate'],
    ['LF', 'TH', '체력이 떨어지면 편도염이 잦아집니다', 'moderate'],
    ['OR', 'PS', '실제 냄새와 지적받은 경험이 걱정을 키웁니다', 'strong'],
    ['TH', 'PS', '실제 냄새와 지적받은 경험이 걱정을 키웁니다', 'strong'],
    ['IN', 'PS', '양치를 해도 남는 냄새가 걱정을 키웁니다', 'strong']
  ];

  var data = { FREQ: FREQ, YN: YN, TEST: TEST, AREAS: AREAS, SECTIONS: SECTIONS, LINKS: LINKS };
  if (typeof module !== 'undefined' && module.exports) module.exports = data;
  else root.HC_DATA = data;
})(this);
