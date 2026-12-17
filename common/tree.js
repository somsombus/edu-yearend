/* =====================================================================
 * '눈 내리는 마을' 화면 조각 (로그인·메인·미니게임·한마디 트리 공용)
 *  - 메뉴별 화면: 메인(index.html, 트리 + 메뉴) · 미니게임(games.html, 선물상자) · 한마디 트리(tree.html, 줄기까지 보이는 큰 트리)
 *  - 큰 화면(tree.html?screen=1): heroHTML({page:'screen'}) — 한 화면에 큰 트리 · QR · 크게 보이는 한마디
 *  - TREE_SVG(예전 선 트리)는 이전 버전 tree.html과의 호환용으로만 남겨 둠
 *  - 한마디 트리: 불빛을 누르면 종소리와 함께 한마디가 보임 · ‹ › 로 한마디 넘겨 보기 (메인 트리 불빛은 장식)
 *  - 그림은 모두 SVG 한 번 그리기, 움직임은 transform/opacity만 → 휴대폰 30대가 동시에 봐도 가볍게
 *  - ye.js 다음에 불러옵니다.
 * ===================================================================== */
(function () {
  'use strict';
  var esc = YE.esc, B = YE.BASE;
  var COLORS = { gold: '#F2C46D', ice: '#7FD6E8', rose: '#FF9EB5', mint: '#8EE6B5', snow: '#EEF1FA' };
  var COLOR_NAMES = { gold: '금빛', ice: '하늘빛', rose: '분홍빛', mint: '민트빛', snow: '눈빛' };
  var NICK_KEY = 'ye_tree_nick';

  function color(d) { return COLORS[d] || COLORS.gold; }
  function r1(v) { return Math.round(v * 10) / 10; }
  /* 늘 같은 순서로 나오는 난수 → 모든 휴대폰에서 같은 그림 */
  function rng(seed) { return function () { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }; }

  /* ---------------- 큰 화면용 선 트리 (viewBox 460×500) ---------------- */
  var TREE_SVG =
    '<svg viewBox="0 0 460 500" aria-hidden="true">' +
    '<g fill="none" stroke="#3B5A94" stroke-width="1.2">' +
    '<polyline points="230,40 180,130 140,220 100,310 60,400 400,400 360,310 320,220 280,130 230,40"/>' +
    '<polyline points="180,130 280,130"/><polyline points="140,220 230,200 320,220"/>' +
    '<polyline points="100,310 190,300 270,300 360,310"/><polyline points="230,40 230,200 190,300 150,390"/>' +
    '<polyline points="180,130 230,200 280,130"/><polyline points="230,200 270,300 310,390"/>' +
    '<polyline points="190,300 230,410 270,300"/></g>' +
    '<line x1="230" y1="410" x2="230" y2="472" stroke="#3B5A94" stroke-width="1.2"/>' +
    '<line x1="196" y1="472" x2="264" y2="472" stroke="#3B5A94" stroke-width="1.2"/>' +
    '<g fill="#7FD6E8" opacity=".55">' +
    '<circle cx="180" cy="130" r="2.5"/><circle cx="280" cy="130" r="2.5"/><circle cx="140" cy="220" r="2.5"/>' +
    '<circle cx="320" cy="220" r="2.5"/><circle cx="100" cy="310" r="2.5"/><circle cx="360" cy="310" r="2.5"/>' +
    '<circle cx="60" cy="400" r="2.5"/><circle cx="400" cy="400" r="2.5"/><circle cx="230" cy="200" r="2.5"/>' +
    '<circle cx="230" cy="410" r="2.5"/></g>' +
    '<circle cx="230" cy="40" r="22" fill="#F2C46D" opacity=".18"/>' +
    '<path d="M230 22 L235 35 L249 35 L238 43 L242 57 L230 49 L218 57 L222 43 L211 35 L225 35 Z" fill="#F2C46D"/>' +
    '</svg>';

  var LOGO_SVG = '<svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true"><path d="M18 3 L31 30 H5 Z" fill="none" stroke="#7FD6E8" stroke-width="1.6"/>' +
    '<circle cx="18" cy="3.5" r="2.6" fill="#F2C46D"/><circle cx="13" cy="20" r="1.8" fill="#F2C46D"/><circle cx="23" cy="24" r="1.8" fill="#7FD6E8"/></svg>';

  /* ---------------- 눈 덮인 전나무 ---------------- */
  // 층 하나: 위쪽 반너비 a(yt), 아래쪽 반너비 b(yb), 아래 가장자리는 물결 n개
  function tierPath(cx, yt, a, yb, b, n, dip) {
    var h = yb - yt, w = 2 * b / n;
    var p = 'M' + r1(cx - a) + ' ' + yt + 'L' + r1(cx + a) + ' ' + yt +
      'C' + r1(cx + a + (b - a) * .15) + ' ' + r1(yt + h * .5) + ' ' + r1(cx + b - (b - a) * .25) + ' ' + r1(yb - h * .1) + ' ' + r1(cx + b) + ' ' + yb;
    for (var k = 0; k < n; k++) {
      var x0 = cx + b - k * w, x1 = x0 - w;
      p += 'Q' + r1((x0 + x1) / 2) + ' ' + (yb + dip) + ' ' + r1(x1) + ' ' + yb;
    }
    return p + 'C' + r1(cx - b + (b - a) * .25) + ' ' + r1(yb - h * .1) + ' ' + r1(cx - a - (b - a) * .15) + ' ' + r1(yt + h * .5) + ' ' + r1(cx - a) + ' ' + yt + 'Z';
  }
  // 층 아래 가장자리에 얹힌 눈
  function fringePath(cx, yb, b, n, dip) {
    var w = 2 * b / n, y = yb - 3, p = 'M' + r1(cx + b - 2) + ' ' + y;
    for (var k = 0; k < n; k++) {
      var x0 = cx + b - k * w, x1 = x0 - w;
      p += 'Q' + r1((x0 + x1) / 2) + ' ' + r1(y + dip * .8) + ' ' + r1(k === n - 1 ? x1 + 2 : x1) + ' ' + y;
    }
    return p;
  }
  // tiers: 아래층부터 [yt, a, yb, b, n] — 위층이 아래층 윗부분을 덮도록 아래부터 그림
  function pine(cx, tiers, o) {
    return tiers.map(function (t) {
      return '<path d="' + tierPath(cx, t[0], t[1], t[2], t[3], t[4], o.dip) + '" fill="' + o.fill + '"/>' +
        '<path d="' + fringePath(cx, t[2], t[3], t[4], o.dip) + '" fill="none" stroke="' + o.snow + '" stroke-width="' + o.sw + '" stroke-linecap="round" stroke-linejoin="round"/>';
    }).join('');
  }

  // 전나무 윗부분(층 · 꼬마전구 줄 · 별): 메인 트리와 큰 트리가 같은 모양(꼭대기 230,40 · 밑변 y≈410) → 불빛 자리를 같이 씀
  var PINE_DEFS = '<linearGradient id="svPine" x1="0" y1="0" x2="1" y2="0">' +
    '<stop offset="0" stop-color="#346352"/><stop offset=".55" stop-color="#234A40"/><stop offset="1" stop-color="#16322C"/></linearGradient>' +
    '<radialGradient id="svStar"><stop offset="0" stop-color="#FFE6AE" stop-opacity=".95"/><stop offset=".35" stop-color="#F2C46D" stop-opacity=".35"/>' +
    '<stop offset="1" stop-color="#F2C46D" stop-opacity="0"/></radialGradient>';
  var PINE_TOP =
    pine(230, [[280, 95, 410, 200, 10], [195, 60, 325, 162, 8], [110, 26, 240, 118, 6], [40, 0, 150, 70, 4]],
      { fill: 'url(#svPine)', snow: '#F3EEF3', sw: 5, dip: 14 }) +
    '<g fill="none" stroke="#F7D88E" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="0 10" opacity=".75">' +
    '<path d="M186 128Q230 150 276 126"/><path d="M152 206Q230 236 310 200"/>' +
    '<path d="M118 292Q236 328 348 284"/><path d="M86 378Q230 412 376 370"/></g>' +
    '<circle class="sv-starglow" cx="230" cy="36" r="46" fill="url(#svStar)"/>' +
    '<path d="M230 18L234.4 29.9L247.1 30.4L237.1 38.3L240.6 50.6L230 43.5L219.4 50.6L222.9 38.3L212.9 30.4L225.6 29.9Z" fill="#F6CF6E" stroke="#FFE9B8" stroke-width="1"/>';

  // 메인·로그인 트리 (viewBox 460×500): 아랫부분은 눈 언덕에 묻혀 보임
  var PINE_SVG = '<svg viewBox="0 0 460 500" aria-hidden="true"><defs>' + PINE_DEFS + '</defs>' +
    '<rect x="216" y="396" width="28" height="64" fill="#4A3328"/>' + PINE_TOP + '</svg>';

  // 한마디 트리 화면·큰 화면용 큰 트리 (viewBox 460×520): 줄기와 눈 더미까지 보임
  // 눈 더미는 아래 눈밭과 같은 색이라 트리가 눈밭 위에 서 있는 것처럼 이어짐
  var FULL_VH = 520;
  var FULL_PINE_SVG = '<svg viewBox="0 0 460 ' + FULL_VH + '" aria-hidden="true"><defs>' + PINE_DEFS +
    '<linearGradient id="svTrunk" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6B4A35"/><stop offset="1" stop-color="#3B271E"/></linearGradient></defs>' +
    '<path d="M96 520C124 496 176 482 230 482C284 482 336 496 364 520Z" fill="#F7F3F6"/>' +
    '<path d="M230 482C284 482 336 496 364 520H300C288 504 264 492 230 488Z" fill="#E7E1EB"/>' +
    '<ellipse cx="230" cy="487" rx="46" ry="5" fill="#B9C4D9" opacity=".55"/>' +
    '<path d="M212 402H248L252 490H208Z" fill="url(#svTrunk)"/>' +
    '<path d="M223 434v40M238 448v32" stroke="#2F1F18" stroke-width="2" stroke-linecap="round" opacity=".35"/>' +
    '<path d="M202 490Q230 479 258 490Q250 497 230 497Q210 497 202 490Z" fill="#fff"/>' +
    PINE_TOP + '</svg>';

  // 메인 메뉴 아이콘: 작은 전나무
  var MINI_TREE_SVG = '<svg class="sv-mini" viewBox="0 0 120 120" aria-hidden="true">' +
    '<ellipse cx="60" cy="112" rx="34" ry="5" fill="#2F435E" opacity=".14"/>' +
    '<rect x="55" y="92" width="10" height="20" fill="#5A3D2E"/>' +
    pine(60, [[62, 24, 98, 44, 6], [40, 13, 72, 34, 5], [20, 0, 48, 22, 4]], { fill: '#2C5A4A', snow: '#FFFFFF', sw: 2.6, dip: 6 }) +
    '<circle cx="48" cy="62" r="3.2" fill="#F2C46D"/><circle cx="71" cy="82" r="3.2" fill="#FF9EB5"/><circle cx="64" cy="46" r="2.8" fill="#7FD6E8"/>' +
    '<circle cx="44" cy="86" r="3.2" fill="#8EE6B5"/><circle cx="76" cy="60" r="2.8" fill="#F2C46D"/>' +
    '<path d="M60 5L62.6 12.2H70.2L64.1 16.7L66.4 23.9L60 19.5L53.6 23.9L55.9 16.7L49.8 12.2H57.4Z" fill="#F6CF6E"/></svg>';

  // 선물상자 (미니게임 목록 · 메인 메뉴): 포장지·리본 색은 --wrap · --ribbon
  var WRAPS = [['#C8323C', '#F2C46D'], ['#2F6B57', '#F3E9D2'], ['#33507F', '#F2C46D'], ['#D49A3A', '#B8323A'], ['#76507E', '#F3E9D2'], ['#2D7480', '#F7D58B']];
  var GIFT_SVG = '<svg class="sv-box" viewBox="0 0 140 120" aria-hidden="true">' +
    '<ellipse cx="70" cy="110" rx="48" ry="6" fill="#2F435E" opacity=".16"/>' +
    '<rect class="w" x="30" y="58" width="80" height="50" rx="3"/><rect x="70" y="58" width="40" height="50" fill="#0B1530" opacity=".1"/>' +
    '<rect class="rb" x="64" y="58" width="12" height="50"/>' +
    '<g class="lid"><rect class="w" x="25" y="45" width="90" height="16" rx="3"/><rect x="70" y="45" width="45" height="16" fill="#0B1530" opacity=".12"/>' +
    '<rect class="rb" x="64" y="45" width="12" height="16"/>' +
    '<path d="M27 47q14-5 28-1t30-1 28 2v3q-14-2-28-1t-30 1-28-1z" fill="#fff" opacity=".92"/>' +
    '<path class="rb" d="M70 45C58 28 40 30 48 42c4 5 14 4 22 3z"/><path class="rb" d="M70 45C82 28 100 30 92 42c-4 5-14 4-22 3z"/>' +
    '<circle class="rb" cx="70" cy="44" r="5"/><circle cx="70" cy="44" r="5" fill="#0B1530" opacity=".12"/></g>' +
    '<g class="spark" fill="#F6CF6E"><path d="M22 30l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/><path d="M118 22l1.6 4 4 1.6-4 1.6-1.6 4-1.6-4-4-1.6 4-1.6z"/>' +
    '<path d="M112 54l1.2 3 3 1.2-3 1.2-1.2 3-1.2-3-3-1.2 3-1.2z"/></g></svg>';
  var SPARKS = '<g class="spark" fill="#F6CF6E"><path d="M18 28l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/><path d="M122 20l1.6 4 4 1.6-4 1.6-1.6 4-1.6-4-4-1.6 4-1.6z"/>' +
    '<path d="M124 64l1.2 3 3 1.2-3 1.2-1.2 3-1.2-3-3-1.2 3-1.2z"/></g>';

  /* 투표함 앞면 가운데 금색 트로피 (가운데 x=63)
   * 같은 모양을 진한 금색으로 한 겹 크게 깔아 테두리를 만든 뒤, 그 위에 금색 · 오른쪽 그늘 · 왼쪽 반짝임 */
  var TROPHY_SHAPE = '<rect x="51.5" y="72" width="23" height="3" rx="1.5"/>' +
    '<path d="M52.5 74H73.5V77.5C73.5 83.6 68.8 88 63 88S52.5 83.6 52.5 77.5Z"/>' +
    '<rect x="61" y="87" width="4" height="5.5" rx=".8"/><rect x="59" y="91.6" width="8" height="2.4" rx="1.2"/>' +
    '<rect x="57" y="93.6" width="12" height="3.6" rx="1"/><rect x="54" y="96.8" width="18" height="4.8" rx="1.3"/>';
  var TROPHY_HANDLES = 'M53 76H49.6C47.9 76 47.2 77.5 47.5 79.1C48.2 82.4 51 84 55.5 84M73 76H76.4C78.1 76 78.8 77.5 78.5 79.1C77.8 82.4 75 84 70.5 84';
  var TROPHY = '<g class="trophy">' +
    '<g fill="#BF8A35" stroke="#BF8A35" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round">' + TROPHY_SHAPE +
    '<path d="' + TROPHY_HANDLES + '" fill="none" stroke-width="4.6"/></g>' +
    '<path d="' + TROPHY_HANDLES + '" fill="none" stroke="#F2C46D" stroke-width="2.4" stroke-linecap="round"/>' +
    '<g fill="#F2C46D">' + TROPHY_SHAPE + '</g>' +
    '<g fill="#DCA64C"><path d="M68.4 75H73.5V77.5C73.5 83.6 68.8 88 63 88C66.5 85.3 68.4 81.8 68.4 77.5Z"/>' +
    '<rect x="61" y="88" width="4" height="3.6"/><path d="M65.5 93.6H68A1 1 0 0 1 69 94.6V96.8H65.5Z"/>' +
    '<path d="M65.5 96.8H70.7A1.3 1.3 0 0 1 72 98.1V100.3A1.3 1.3 0 0 1 70.7 101.6H65.5Z"/></g>' +
    '<rect x="52.5" y="72.6" width="21" height="1" rx=".5" fill="#FBE3A8"/>' +
    '<path d="M55.6 77.2C55.6 80.8 56.8 83.4 58.8 85.2" fill="none" stroke="#FFF6DC" stroke-width="1.7" stroke-linecap="round"/></g>';

  /* 베스트 게임 투표함 (viewBox 140×120, 선물상자와 같은 크기): 아이보리 상자 · 빨간 띠 · 호랑가시 · 금색 트로피
   * 투표용지는 투입구 위에서만 보이게 잘라 둠 → 아래로 움직이면 상자 안으로 들어가는 것처럼 보임 */
  var svgUid = 0;
  function ballotSVG() {
    var clip = 'svVote' + (++svgUid);
    return '<svg class="sv-box sv-ballot" viewBox="0 0 140 120" aria-hidden="true">' +
      '<defs><clipPath id="' + clip + '"><rect x="30" y="-40" width="80" height="92.2"/></clipPath></defs>' +
      '<ellipse cx="68" cy="110" rx="50" ry="6" fill="#2F435E" opacity=".16"/>' +
      '<path d="M100 58L112 46V96L100 108Z" fill="#DCCFB9"/>' +
      '<rect x="26" y="58" width="74" height="50" rx="2" fill="#F7EFE2"/>' +
      '<path d="M26 58L38 46H112L100 58Z" fill="#FCF8F1"/>' +
      '<rect x="26" y="58" width="74" height="7" fill="#C8323C"/><path d="M100 58L112 46V53L100 65Z" fill="#A3262F"/>' +
      '<path d="M55 53.5L58.5 50H86.5L83 53.5Z" fill="#3A2C33"/>' +
      '<g clip-path="url(#' + clip + ')"><g class="paper">' +
      '<path d="M60.5 52.5L58.5 20.5L82.5 19L85.5 51.5Z" fill="#fff" stroke="#E2DAE4" stroke-width="1"/>' +
      '<path d="M65 32.5l4.4 4.6 8.4-9.6" fill="none" stroke="#C8323C" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="M65.5 42.5h14M66.5 46.5h9" stroke="#D9D1DD" stroke-width="2" stroke-linecap="round"/></g></g>' +
      '<path d="M55 53.5H83" stroke="#5B4650" stroke-width="1.6" stroke-linecap="round"/>' +
      TROPHY +
      '<path d="M29 67c4-6 12-6 16-2-3 1-4 4-3 7-5-1-9-2-13-5z" fill="#2F6B57"/><path d="M33 65c-2-7 2-13 8-14-1 3 0 6 2 8-4 2-7 4-10 6z" fill="#3E8068"/>' +
      '<circle cx="37.5" cy="66" r="3" fill="#E0434B"/><circle cx="42.5" cy="67" r="2.6" fill="#E0434B"/><circle cx="39.5" cy="70.5" r="2.6" fill="#B8323A"/>' +
      SPARKS + '</svg>';
  }

  /* 선물 뽑기 상자 (viewBox 140×120): 초록 상자 · 금색 띠 · 눈송이 · 위쪽 구멍에 번호표 · 모서리에 산타 모자 */
  var DRAWBOX_SVG = '<svg class="sv-box sv-drawbox" viewBox="0 0 140 120" aria-hidden="true">' +
    '<ellipse cx="68" cy="110" rx="50" ry="6" fill="#2F435E" opacity=".16"/>' +
    '<path d="M100 58L112 46V96L100 108Z" fill="#224D3F"/>' +
    '<rect x="26" y="58" width="74" height="50" rx="2" fill="#2F6B57"/>' +
    '<path d="M26 58L38 46H112L100 58Z" fill="#3E7F69"/>' +
    '<rect x="26" y="58" width="74" height="6" fill="#F2C46D"/><path d="M100 58L112 46V52L100 64Z" fill="#D2A14B"/>' +
    '<ellipse cx="66" cy="52" rx="15" ry="3.6" fill="#15231E"/>' +
    '<g class="tix" font-family="Georgia,serif" font-size="9" font-weight="700" text-anchor="middle" fill="#C8323C">' +
    '<g transform="rotate(-16 59 51)"><rect x="52" y="29" width="14" height="22" rx="2" fill="#FBF4E6"/><text x="59" y="43">7</text></g>' +
    '<g transform="rotate(5 67 51)"><rect x="59.5" y="23" width="15" height="28" rx="2" fill="#fff"/><text x="67" y="39">12</text></g>' +
    '<g transform="rotate(19 75 51)"><rect x="69" y="31" width="13" height="20" rx="2" fill="#F7EBD3"/><text x="75.5" y="44">3</text></g></g>' +
    '<path d="M51 52a15 3.6 0 0 0 30 0z" fill="#15231E"/>' +
    '<g stroke="#F7F3F6" stroke-width="2" stroke-linecap="round" fill="none" opacity=".92"><path d="M63 75v24M52.6 81l20.8 12M52.6 93l20.8-12"/>' +
    '<path d="M59 77.5l4 3 4-3M59 96.5l4-3 4 3"/></g>' +
    '<g class="hat"><path d="M90 44C89 28 99 16 112 13.5C121 12 128 17 130 25C124 22 118 24 115 30C113 34 113 39 114 44Z" fill="#C8323C"/>' +
    '<path d="M112 13.5C121 12 128 17 130 25C126 23 121 23 118 26C117 20 115 16 112 13.5Z" fill="#A3262F"/>' +
    '<rect x="86" y="40" width="32" height="9" rx="4.5" fill="#FBF8FA" transform="rotate(-8 102 44.5)"/>' +
    '<circle cx="130" cy="27" r="5.5" fill="#FBF8FA"/></g>' +
    SPARKS + '</svg>';

  /* 산타 (선물 뽑기 화면 가운데, viewBox 320×360): 산타 옷을 입은 단국대 곰 + 선물 자루
   * 파란 곰(검은 귀 · 하얀 주둥이 · 주황 볼 · 털 결) + 산타 모자 · 빨간 산타 옷 · 검은 허리띠 · 금색 버클
   * 관리자가 누르면 선물 번호를 뽑음 (움직임: 팔 흔들기 · 방울 까딱 · 누르면 '호호호' 점프) */
  var SANTA_SVG = (function () {
    var OL = '#1D1D1F', BL = '#9CB8D6', SH = '#7F9DBF', RD = '#D63B3E', RDD = '#A9262B', W = '#FFFFFF',
      SK = '#F3E3C6', SKD = '#E0C9A2', GD = '#F2C14E', GR = '#4FA36A';
    function ln(d, c, w) { return '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>'; }
    function sh(d, f, s) { return '<path d="' + d + '" fill="' + f + '" stroke="' + OL + '" stroke-width="' + (s || 2.6) + '" stroke-linejoin="round"/>'; }
    function tube(d, c) { return ln(d, OL, 31) + ln(d, c, 26); } // 테두리 있는 굵은 팔 · 소매
    function dot(x, y, r, f) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + f + '" stroke="' + OL + '" stroke-width="2.6"/>'; }
    var BODY = 'M140 56C181 56 199 86 202 122C205 160 214 196 219 236C224 274 214 300 186 304L94 304C66 300 56 274 61 236C66 196 75 160 78 122C81 86 99 56 140 56Z';
    return '<svg class="sv-santa" viewBox="0 0 320 360" aria-hidden="true">' +
      '<defs><clipPath id="sv-santa-coat"><path d="' + BODY + '"/></clipPath></defs>' +
      '<ellipse cx="166" cy="348" rx="132" ry="9" fill="#2F435E" opacity=".18"/>' +
      // 귀 (머리 뒤)
      dot(92, 78, 12, OL) + dot(188, 78, 12, OL) +
      // 오른팔: 자루를 잡음 (몸 뒤에서 나옴 · 빨간 소매 · 흰 소맷단)
      tube('M204 200Q220 222 228 244', RD) + tube('M222 232L227 240', W) +
      // 왼팔: 손 흔들기 (어깨를 축으로 바깥쪽으로 까딱)
      '<g class="arm">' + tube('M84 196Q62 174 52 146', RD) + tube('M55 153L50 143', W) + dot(46, 131, 14, BL) + '</g>' +
      // 다리 (털 그늘 · 발바닥 선)
      sh('M98 286V330Q98 342 110 342H126Q137 342 137 331V286Z', BL) + sh('M145 286V331Q145 342 156 342H172Q184 342 184 330V286Z', BL) +
      '<path d="M99.5 298H135.5V310H99.5ZM146.5 298H182.5V310H146.5Z" fill="' + SH + '"/>' + ln('M161 337q7 3 14 0', OL, 2) +
      // 몸 + 산타 옷 (몸 모양대로 입힘: 빨간 옷 · 흰 앞단 · 검은 허리띠 · 흰 밑단)
      '<path d="' + BODY + '" fill="' + BL + '"/>' +
      '<g clip-path="url(#sv-santa-coat)"><rect x="40" y="150" width="200" height="160" fill="' + RD + '"/>' +
      '<path d="M178 150C206 190 214 250 196 310H240V150Z" fill="' + RDD + '" opacity=".35"/>' +
      '<rect x="133" y="160" width="14" height="130" fill="' + W + '"/><rect x="40" y="242" width="200" height="18" fill="#2A2526"/>' +
      '<rect x="40" y="284" width="200" height="26" fill="' + W + '"/>' + ln('M40 284H240', OL, 2.4) + ln('M40 242H240M40 260H240', OL, 2) + '</g>' +
      '<rect x="128" y="239" width="24" height="24" rx="4" fill="none" stroke="' + GD + '" stroke-width="5"/>' +
      '<path d="' + BODY + '" fill="none" stroke="' + OL + '" stroke-width="2.6"/>' +
      // 선물 자루 (오른쪽): 삐져나온 선물 → 주름진 입구 · 자루 → 빨간 끈 → 자루를 잡은 손
      '<g transform="rotate(-12 241 211)">' + sh('M226 196H256V226H226Z', GR) + '<rect x="238" y="196" width="6" height="30" fill="' + RD + '"/></g>' +
      '<g transform="rotate(10 272 204)">' + sh('M258 190H286V218H258Z', GD) + '<rect x="269" y="190" width="6" height="28" fill="' + RD + '"/></g>' +
      sh('M234 240C226 232 224 222 230 214C236 218 244 218 250 212C256 218 264 218 270 212C276 218 284 218 290 214C296 224 294 234 286 240Z', SK) +
      sh('M232 238C206 258 200 300 210 326C218 342 240 346 262 346C286 346 304 338 310 318C318 292 310 258 288 238Z', SK) +
      '<path d="M292 250C306 270 310 298 304 318C299 332 288 339 272 343C292 326 298 292 292 256Z" fill="' + SKD + '"/>' +
      sh('M229 236Q260 248 291 236L292 246Q260 258 228 246Z', RD, 2.2) + dot(230, 244, 13, BL) +
      // 흰 털 깃
      sh('M70 160Q140 184 210 160L212 177Q140 203 68 177Z', W) +
      // 얼굴: 눈썹 · 눈 · 주황 볼 · 하얀 주둥이 · 코 · 입
      ln('M113 98Q119 92 127 93M153 93Q161 92 167 98', OL, 2.4) +
      '<circle cx="122" cy="108" r="4.6" fill="' + OL + '"/><circle cx="158" cy="108" r="4.6" fill="' + OL + '"/>' +
      '<circle cx="103" cy="128" r="5.5" fill="#F26B21"/><circle cx="177" cy="128" r="5.5" fill="#F26B21"/>' +
      '<path d="M120 129C120 117 130 115 140 119C150 115 160 117 160 129C160 141 151 147 140 147C129 147 120 141 120 129Z" fill="' + W + '"/>' +
      '<path d="M133 124Q140 120 147 124Q146 131 140 133Q134 131 133 124Z" fill="' + OL + '"/>' + ln('M135 138Q140 143 145 138', OL, 2.2) +
      // 산타 모자 (두 귀 사이에 얹음 · 방울은 까딱)
      sh('M106 72C104 44 124 24 152 22C182 20 206 32 222 52C210 50 196 54 188 62C182 66 180 70 178 72Z', RD) +
      '<path d="M152 22C182 20 206 32 222 52C210 50 196 54 188 62C186 46 172 32 152 22Z" fill="' + RDD + '" opacity=".45"/>' +
      '<rect x="100" y="66" width="86" height="20" rx="10" fill="' + W + '" stroke="' + OL + '" stroke-width="2.6" transform="rotate(-3 143 76)"/>' +
      '<g class="pom">' + dot(223, 55, 11, W) + '</g>' +
      '</svg>';
  })();

  // 베스트 게임 우승 트로피
  var CUP_SVG = '<svg class="cup" viewBox="0 0 64 64" aria-hidden="true">' +
    '<path d="M18 10h28v12c0 9-6 16-14 16s-14-7-14-16z" fill="#F2C46D"/><path d="M38 10h8v12c0 9-6 16-14 16 4-3 6-9 6-16z" fill="#D9A84F"/>' +
    '<path d="M18 14h-6c0 8 3 12 9 13M46 14h6c0 8-3 12-9 13" fill="none" stroke="#F2C46D" stroke-width="3.5" stroke-linecap="round"/>' +
    '<path d="M28 38h8v8h-8z" fill="#D9A84F"/><rect x="20" y="46" width="24" height="7" rx="2" fill="#F2C46D"/><rect x="16" y="52" width="32" height="5" rx="2" fill="#C8323C"/>' +
    '<path d="M32 14.5l2.3 4.7 5.2.7-3.8 3.6.9 5.1-4.6-2.4-4.6 2.4.9-5.1-3.8-3.6 5.2-.7z" fill="#fff" opacity=".9"/></svg>';

  // 양옆 배경 전나무 (그라데이션 없이 단색 → id 충돌 없음)
  function sideSVG(cls, fill) {
    return '<svg class="sv-side ' + cls + '" viewBox="0 0 200 420" aria-hidden="true">' +
      '<rect x="92" y="350" width="16" height="70" fill="#2A211C"/>' +
      pine(100, [[236, 46, 372, 98, 7], [160, 32, 290, 84, 6], [86, 16, 210, 62, 5], [14, 0, 128, 40, 4]],
        { fill: fill, snow: '#E9E5EE', sw: 6, dip: 12 }) +
      '</svg>';
  }

  /* ---------------- 먼 산 · 언덕 · 불 켜진 집 (SVG 한 장) ---------------- */
  function tinyPine(x, yb, h) {
    var a = h * .3, b = h * .42;
    return 'M' + r1(x) + ' ' + r1(yb - h) + 'L' + r1(x + a) + ' ' + r1(yb - h * .4) + 'L' + r1(x - a) + ' ' + r1(yb - h * .4) + 'Z' +
      'M' + r1(x) + ' ' + r1(yb - h * .68) + 'L' + r1(x + b) + ' ' + r1(yb) + 'L' + r1(x - b) + ' ' + r1(yb) + 'Z';
  }
  function house(x, yb, w, h) {
    var cx = x + w / 2, rh = w * .58, top = yb - h, ww = Math.round(w * .24), wx = r1(cx - ww / 2), wy = r1(top + h * .28);
    return '<circle cx="' + r1(cx) + '" cy="' + r1(top + h * .4) + '" r="' + r1(w * .8) + '" fill="url(#svWin)"/>' +
      '<rect x="' + x + '" y="' + top + '" width="' + w + '" height="' + h + '" fill="#34476B"/>' +
      '<path d="M' + (x - 7) + ' ' + (top + 2) + 'L' + r1(cx) + ' ' + r1(top - rh) + 'L' + (x + w + 7) + ' ' + (top + 2) + 'Z" fill="#26385A"/>' +
      '<path d="M' + (x - 9) + ' ' + (top + 3) + 'L' + r1(cx) + ' ' + r1(top - rh - 3) + 'L' + (x + w + 9) + ' ' + (top + 3) +
      'L' + (x + w + 3) + ' ' + (top + 5) + 'L' + r1(cx) + ' ' + r1(top - rh + 6) + 'L' + (x - 3) + ' ' + (top + 5) + 'Z" fill="#EEF1F8"/>' +
      '<rect x="' + wx + '" y="' + wy + '" width="' + ww + '" height="' + ww + '" rx="1.5" fill="#FFC96F"/>' +
      '<path d="M' + r1(cx) + ' ' + wy + 'v' + ww + 'M' + wx + ' ' + r1(wy + ww / 2) + 'h' + ww + '" stroke="#34476B" stroke-width="1.5"/>';
  }
  function landSVG() {
    var R = rng(5), i;
    var peaks = [[0, 215], [60, 188], [120, 200], [190, 150], [250, 176], [310, 160], [380, 118], [440, 150], [500, 140], [560, 170],
      [620, 128], [690, 96], [760, 138], [820, 150], [880, 120], [950, 84], [1010, 122], [1070, 140], [1130, 110], [1200, 136],
      [1260, 150], [1330, 104], [1400, 140], [1460, 128], [1530, 160], [1600, 150]];
    var far = 'M0 360L' + peaks.map(function (p) { return p[0] + ' ' + p[1]; }).join('L') + 'L1600 360Z', caps = '';
    for (i = 1; i < peaks.length - 1; i++) { // 높은 봉우리에만 눈 모자
      var p = peaks[i], L = peaks[i - 1], N = peaks[i + 1];
      if (p[1] > 132 || L[1] <= p[1] || N[1] <= p[1]) continue;
      var d = Math.min(10 + (136 - p[1]) * .4, (L[1] - p[1]) * .7, (N[1] - p[1]) * .7);
      var xl = p[0] - d * (p[0] - L[0]) / (L[1] - p[1]), xr = p[0] + d * (N[0] - p[0]) / (N[1] - p[1]);
      caps += 'M' + p[0] + ' ' + p[1] + 'L' + r1(xr) + ' ' + r1(p[1] + d) + 'L' + r1(p[0] + (xr - p[0]) * .45) + ' ' + r1(p[1] + d * .72) +
        'L' + r1(p[0] + (xr - p[0]) * .12) + ' ' + r1(p[1] + d * 1.02) + 'L' + r1(p[0] - (p[0] - xl) * .38) + ' ' + r1(p[1] + d * .7) +
        'L' + r1(xl) + ' ' + r1(p[1] + d) + 'Z';
    }
    function hillY(x) { return 266 + 11 * Math.sin(x / 150 + .6) + 6 * Math.sin(x / 57 + 2.1); }
    var hill = 'M0 360', farTrees = '', nearTrees = '';
    for (i = 0; i <= 1600; i += 25) hill += 'L' + i + ' ' + r1(hillY(i));
    hill += 'L1600 360Z';
    for (var x = 4; x < 1600; x += 8 + R() * 20) { if (R() > .2) farTrees += tinyPine(x, hillY(x) + 4, 14 + R() * 22); }
    [[196, 54], [318, 44], [452, 60], [598, 50], [1000, 56], [1128, 46], [1262, 52], [1420, 66], [1526, 46]]
      .forEach(function (t) { nearTrees += tinyPine(t[0], 309, t[1]); });
    var houses = [[236, 52, 32], [368, 60, 38], [498, 48, 30], [1048, 58, 36], [1178, 50, 32], [1318, 62, 38]]
      .map(function (h) { return house(h[0], 304, h[1], h[2]); }).join('');
    return '<svg class="sv-land" viewBox="0 0 1600 360" preserveAspectRatio="xMidYMax slice" aria-hidden="true">' +
      '<defs><linearGradient id="svFar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#566E95"/><stop offset="1" stop-color="#7B8FB2"/></linearGradient>' +
      '<radialGradient id="svWin"><stop offset="0" stop-color="#FFC56A" stop-opacity=".5"/><stop offset="1" stop-color="#FFC56A" stop-opacity="0"/></radialGradient></defs>' +
      '<path d="' + far + '" fill="url(#svFar)"/><path d="' + caps + '" fill="#DCE4F1" opacity=".9"/>' +
      '<path d="' + hill + '" fill="#465D83"/><path d="' + farTrees + '" fill="#354B70"/>' + houses +
      '<path d="M0 360V306C200 296 420 300 640 306S1080 300 1300 296C1420 294 1520 298 1600 302V360Z" fill="#C9D2E3"/>' +
      '<path d="' + nearTrees + '" fill="#273A59"/></svg>';
  }
  var LAND_SVG = landSVG();
  var SIDE_SVG = sideSVG('l', '#1E3A3B') + sideSVG('r', '#22403F');
  // 눈 언덕 (메인 트리가 서 있는 곳)
  var DUNES_SVG = '<svg class="sv-dunes" viewBox="0 0 1600 80" preserveAspectRatio="none" aria-hidden="true">' +
    '<path d="M0 80V40C150 22 290 20 430 34C560 46 650 30 760 22C860 14 960 20 1060 34C1190 50 1330 26 1460 24C1520 23 1570 28 1600 32V80Z" fill="#E7DFE9"/>' +
    '<path d="M0 80V52C170 38 300 34 470 46C600 55 690 40 800 30C900 22 1010 34 1120 46C1250 58 1400 40 1600 44V80Z" fill="#F7F3F6"/></svg>';

  /* 내리는 눈: 작은 점 여러 개를 transform으로만 움직임 (멀리·가까이 세 겹) */
  function snowHTML() {
    var n = Math.round(Math.max(24, Math.min(56, (window.innerWidth || 400) / 16))), R = rng(3), h = '';
    for (var i = 0; i < n; i++) {
      var near = i % 7 === 0, mid = !near && i % 3 === 0;
      var s = near ? 9 + R() * 6 : mid ? 3.4 + R() * 1.8 : 1.6 + R() * 1.6;
      var t = near ? 7 + R() * 3 : mid ? 10 + R() * 4 : 14 + R() * 8;
      var o = near ? .75 : mid ? .9 : .55 + R() * .3;
      h += '<i' + (near ? ' class="soft"' : '') + ' style="--x:' + r1(R() * 100) + '%;--s:' + r1(s) + 'px;--t:' + r1(t) + 's;--d:-' +
        r1(R() * t) + 's;--dx:' + Math.round((R() - .5) * 70) + 'px;--o:' + o.toFixed(2) + '"></i>';
    }
    return '<div class="sv-snow" aria-hidden="true">' + h + '</div>';
  }

  var ICON = (function () {
    function svg(d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>'; }
    return {
      on: svg('M4 9.5h3.2L12 5.8v12.4l-4.8-3.7H4zM15.6 9.2a4 4 0 0 1 0 5.6M18.2 6.6a7.6 7.6 0 0 1 0 10.8'),
      off: svg('M4 9.5h3.2L12 5.8v12.4l-4.8-3.7H4zM16 9.5l5 5M21 9.5l-5 5'),
      out: svg('M10 4.5H6.5A1.5 1.5 0 0 0 5 6v12a1.5 1.5 0 0 0 1.5 1.5H10M14 8l4 4-4 4M18 12H9'),
      home: svg('M4 11.2L12 4.5l8 6.7M6.5 9.6V19h4.3v-5.2h2.4V19h4.3V9.6'),
      prev: svg('M14.5 6l-6 6 6 6'),
      next: svg('M9.5 6l6 6-6 6')
    };
  })();

  /* 불빛 자리: 트리 윤곽(꼭짓점 230,40 · 밑변 y=400, x 60~400) 안쪽에 고르게 (단위: SVG 좌표)
   * rows 줄, 한 줄 안의 간격 gap → 메인 장식 22자리 · 한마디 트리 70자리 */
  function makeSlots(rows, gap) {
    var list = [];
    for (var k = 0; k < rows; k++) {
      var y = 92 + k * (292 / (rows - 1));
      var half = (y - 40) / 360 * 170 - 26;
      var n = Math.max(1, Math.floor(half * 2 / gap) + 1);
      for (var j = 0; j < n; j++) {
        var x = n === 1 ? 230 : 230 - half + (2 * half) * j / (n - 1);
        list.push({ x: x + (k % 2 ? 6 : -6), y: y });
      }
    }
    var seed = 11; // 고정된 순서로 섞기 → 모든 화면에서 같은 자리
    for (var i = list.length - 1; i > 0; i--) {
      seed = (seed * 9301 + 49297) % 233280;
      var r = Math.floor(seed / 233280 * (i + 1));
      var t = list[i]; list[i] = list[r]; list[r] = t;
    }
    return list;
  }
  var DECO_SLOTS = makeSlots(6, 44);  // 메인 트리 장식 불빛
  var SLOTS = makeSlots(13, 28);      // 한마디 트리 (한마디 하나 = 불빛 하나, 최근 70개)

  /* ---------------- 화면 조각 ---------------- */
  /* 상단 바: (큰 화면) 처음 화면으로 · (메뉴 화면) 홈 버튼 · 로고 · (넓은 화면) 메뉴 · 효과음 · 로그아웃
   * back: 큰 화면의 돌아가기 링크 { href, label } (없으면 처음 화면) */
  function topHTML(page, back) {
    var login = page === 'login', screen = page === 'screen';
    var sub = page === 'games' || page === 'tree' || page === 'vote' || page === 'draw';
    return '<header class="sv-top">' +
      (screen ? '<a class="sv-back" href="' + (back ? back.href : B + 'index.html') + '">' + (back ? back.label : '← 처음 화면') + '</a>' : '') +
      (sub ? '<a class="sv-round sv-home" href="' + B + 'index.html" aria-label="처음 화면" title="처음 화면">' + ICON.home + '</a>' : '') +
      '<a class="sv-brand" href="' + B + 'index.html"><small>단국대학교</small><b>교육혁신원</b></a>' +
      (login || screen ? '' : '<nav class="sv-links">' +
        '<a href="' + B + 'games.html"' + (page === 'games' ? ' class="on"' : '') + '>미니게임</a>' +
        '<a href="' + B + 'tree.html"' + (page === 'tree' ? ' class="on"' : '') + '>한마디 트리</a></nav>') +
      (screen ? '<span class="sv-hint" id="yt-snd-hint" hidden>화면을 한 번 클릭하면 종소리가 켜져요</span>' : '') +
      '<button class="sv-round" id="yt-snd" type="button" aria-label="효과음 끄기">' + ICON.on + '</button>' +
      (login || screen ? '' : '<button class="sv-round" id="yt-out" type="button" aria-label="로그아웃" title="로그아웃">' + ICON.out + '</button>') +
      '</header>';
  }

  /* 행사 이름 (로그인·메인 제목): 작은 '교육혁신원' + 큰 2026 Year “End Game”
   * 낮에 열리는 연말모임이라 '밤·Night' 표현은 쓰지 않음 */
  var EVENT_TITLE = '<span class="org">교육혁신원</span> ' + // 띄어쓰기: 화면 읽기 프로그램용
    '<span class="nm"><i>2026 Year</i> <span class="qt">“</span>End Game<span class="qt">”</span></span>';

  /* 첫 화면: 하늘 · 제목 · 마을 · 트리 · 눈 언덕
   * page: 'login'(불 꺼진 트리 + opt.ground 로그인 칸) | 'main'(트리 + opt.ground 메뉴) | 'games'(마을만 + opt.ground)
   *     | 'tree'(줄기까지 보이는 큰 트리 + 한마디 보기) | 'screen'(프로젝터 큰 화면) */
  function heroHTML(opt) {
    opt = opt || {};
    var page = opt.page || 'main', login = page === 'login', screen = page === 'screen', games = page === 'games';
    var full = page === 'tree' || screen; // 줄기와 눈 더미까지 보이는 큰 트리
    var event = login || page === 'main'; // 행사 이름을 제목으로 쓰는 화면
    var title = games ? '미니게임' : page === 'tree' ? '한마디 트리' : '올해의 한마디 트리';
    var kicker = login ? '' : screen ? 'Light up the tree together' : games ? '<span id="g-eyebrow">Mini Games</span>' :
      page === 'tree' ? 'Message Tree' : 'Welcome, <span id="yt-hello"></span>';
    var sub = login ? '단국대학교 · 2026 연말모임' : screen ? '' :
      games ? '사회자 진행에 맞춰 선물상자가 하나씩 열려요. 게임마다 1위를 가려요.' :
      page === 'tree' ? '반짝이는 불빛을 누르면 한마디가 보여요' : '미니게임을 즐기고, 마지막엔 트리에 한마디를 걸어요';
    var ground = page === 'tree' ?
      '<div class="sv-qbox">' +
      '<button class="sv-round sm" id="yt-prev" type="button" aria-label="이전 한마디">' + ICON.prev + '</button>' +
      '<div class="sv-quote" id="yt-quote" aria-live="polite"><small>반짝이는 장식을 눌러보세요</small><q>올해도 다들 정말 고생 많으셨어요!</q><span>— 운영팀</span></div>' +
      '<button class="sv-round sm" id="yt-next" type="button" aria-label="다음 한마디">' + ICON.next + '</button>' +
      '</div><p class="sv-qpos" id="yt-qpos"></p>' +
      '<div class="sv-ctas"><a class="sv-pill dark" href="#write">한마디 걸기</a><a class="sv-pill light" href="#messages">모든 한마디</a></div>' :
      screen ?
      // 큰 화면: 한마디를 눈밭 위에 크게 (두 줄 높이로 고정 → 글이 바뀌어도 트리가 흔들리지 않음)
      '<div class="sv-quote sv-quote--big" id="yt-quote" aria-live="polite"><small>QR을 찍고 한마디를 걸어주세요</small><q>첫 번째 한마디를 기다리고 있어요</q><span>— 운영팀</span></div>' :
      (opt.ground || '');
    var tree = games ? '' : '<div class="yt-tree sv-tree' + (full ? ' sv-tree--full' : '') + '"' + (login ? '' : ' id="yt-tree"') + '>' +
      (full ? FULL_PINE_SVG : PINE_SVG) + '</div>';
    return '<section class="sv-hero sv-hero--' + page + '">' +
      '<div class="sv-stars" aria-hidden="true"></div>' +
      topHTML(page) +
      '<div class="sv-head">' +
      (kicker ? '<p class="sv-kicker">' + kicker + '</p>' : '') +
      (event ? '<h1 class="sv-title sv-title--event">' + EVENT_TITLE + '</h1>' :
        '<h1 class="sv-title"><span class="the">2026</span>' + title + '</h1>') +
      (sub ? '<p class="sv-sub">' + sub + '</p>' : '') +
      '</div>' +
      '<div class="sv-stage"><div class="sv-aura" aria-hidden="true"></div>' + LAND_SVG + SIDE_SVG + tree + '</div>' +
      '<div class="sv-ground">' + DUNES_SVG + ground + '</div>' +
      // 큰 화면: 오른쪽에 QR 카드 (휴대폰으로 찍으면 한마디 걸기 화면)
      (screen ? '<aside class="sv-qrcard"><div class="ye-qr" id="qr"></div><b>QR 찍고 한마디 걸기</b><p id="yt-big-count"></p></aside>' : '') +
      snowHTML() +
      '</section>';
  }

  /* 베스트 게임 투표 · 선물 뽑기 화면: 같은 하늘·마을·눈밭에 가운데 그림만 바뀜
   * opt: page('vote'|'draw') · screen(프로젝터 큰 화면) · kicker · title · sub · art(가운데 그림) · ground(눈밭 내용) · aside(위에 얹는 카드) */
  function sceneHTML(opt) {
    var screen = !!opt.screen;
    return '<section class="sv-hero sv-scene sv-hero--' + opt.page + (screen ? ' sv-hero--screen' : '') + '">' +
      '<div class="sv-stars" aria-hidden="true"></div>' +
      topHTML(screen ? 'screen' : opt.page, screen ? { href: B + 'games.html', label: '← 미니게임' } : null) +
      '<div class="sv-head">' +
      (opt.kicker ? '<p class="sv-kicker">' + opt.kicker + '</p>' : '') +
      '<h1 class="sv-title"><span class="the">2026</span>' + opt.title + '</h1>' +
      '<p class="sv-sub" id="sc-sub">' + (opt.sub || '') + '</p>' +
      '</div>' +
      '<div class="sv-stage"><div class="sv-aura" aria-hidden="true"></div>' + LAND_SVG + SIDE_SVG + (opt.art || '') + '</div>' +
      '<div class="sv-ground">' + DUNES_SVG + (opt.ground || '') + '</div>' +
      (opt.aside || '') +
      snowHTML() +
      '</section>';
  }

  /* 한마디 걸기 */
  function writeHTML(opt) {
    opt = opt || {};
    var colors = Object.keys(COLORS).map(function (k, i) {
      return '<button type="button" data-c="' + k + '" style="--c:' + COLORS[k] + '" aria-label="' + COLOR_NAMES[k] + ' 불빛"' +
        (i === 0 ? ' class="on"' : '') + '></button>';
    }).join('');
    return '<section class="sv-sec" id="write"><div class="sv-wrap sv-center">' +
      '<p class="sv-kicker dark">Hang your wish on the tree</p>' +
      '<h2 class="sv-h2">올해의 한마디를<br>트리에 걸어주세요</h2>' +
      '<p class="sv-lead">한 해 동안 함께한 동료에게, 혹은 나 자신에게.<br>한마디가 걸릴 때마다 트리에 불이 하나씩 켜집니다.</p>' +
      '<form class="sv-card sv-form" id="yt-form" autocomplete="off">' +
      '<label for="yt-msg">나의 올해의 한마디</label>' +
      '<div class="yt-row"><input class="ye-input" id="yt-msg" name="msg" maxlength="40" placeholder="예) 내년에도 같이 재밌게 일해요" required>' +
      '<button class="sv-pill dark" type="submit">트리에 걸기</button></div>' +
      '<input class="ye-input sv-nick" name="nick" maxlength="10" placeholder="닉네임 (비우면 익명의 산타)" aria-label="닉네임">' +
      '<div class="sv-colors"><span>불빛 색</span><div class="yt-colors" id="yt-colors">' + colors + '</div></div>' +
      '<p class="ye-err" id="yt-err"></p>' +
      '<p class="yt-note" id="yt-count">불러오는 중…</p>' +
      '</form>' +
      '</div></section>';
  }

  function footHTML() { return '<footer class="sv-foot">단국대학교 교육혁신원 · 2026 Year “End Game”</footer>'; }

  /* 작은 닫기 [×] 버튼 (큰 화면 결과 카드 · 선물 명단) */
  var X_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>';
  function closeBtn(id, label) {
    return '<button class="sv-x" id="' + id + '" type="button" aria-label="' + label + '" title="닫기">' + X_ICON + '</button>';
  }

  /* 효과음 켜기/끄기 버튼 (게임 화면의 🔊 버튼과 같은 설정) */
  function bindSound() {
    var b = document.getElementById('yt-snd');
    if (!b || !YE.sfx) return; // (예전 ye.js가 브라우저에 남아 있어도 멈추지 않게)
    function draw() {
      var m = YE.sfx.muted;
      b.innerHTML = m ? ICON.off : ICON.on;
      b.setAttribute('aria-label', m ? '효과음 켜기' : '효과음 끄기');
      b.classList.toggle('off', m);
    }
    b.onclick = function () {
      YE.sfx.setMuted(!YE.sfx.muted); draw();
      if (!YE.sfx.muted) setTimeout(function () { YE.sfx.play('chime', 2); }, 150);
    };
    draw();
  }
  function bindNav(onLogout) {
    ['yt-hello', 'yt-who'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.textContent = YE.auth.name + '님';
    });
    var out = document.getElementById('yt-out');
    if (out) out.onclick = function () { YE.auth.clear(); onLogout ? onLogout() : (location.href = B + 'index.html'); };
    bindSound();
  }

  /* 첫 방문 인사: 선으로 그려지는 트리 (세션당 한 번, 1~2초, 누르면 바로 넘김)
   * 그동안 제목 글꼴을 받아 두어 글꼴이 바뀌며 깜빡이는 것을 가림 */
  var INTRO_SVG = '<svg viewBox="0 0 160 172" aria-hidden="true">' +
    '<path class="ln" pathLength="1" d="M80 25L52 68H64L38 108H55L26 148H134L105 108H122L96 68H108Z"/>' +
    '<path class="ln" pathLength="1" d="M80 148V162M62 162H98"/>' +
    '<path class="ln" pathLength="1" d="M8 166Q44 158 80 164T152 162"/>' +
    '<path class="st" d="M80 7L82.2 12.9L88.6 13.2L83.6 17.2L85.3 23.3L80 19.8L74.7 23.3L76.4 17.2L71.4 13.2L77.8 12.9Z"/></svg>';
  function intro() {
    try {
      if (sessionStorage.getItem('sv_intro')) return;
      sessionStorage.setItem('sv_intro', '1');
      if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    } catch (e) { return; }
    var el = document.createElement('div'), t0 = Date.now(), done = false;
    el.className = 'sv-intro';
    el.innerHTML = INTRO_SVG + '<p>2026 Year “End Game”</p>';
    document.body.appendChild(el);
    function out() {
      if (done) return;
      done = true; el.classList.add('out');
      setTimeout(function () { el.remove(); }, 650);
    }
    el.addEventListener('pointerdown', out);
    var css = document.getElementById('sv-fonts');
    var cssReady = new Promise(function (res) {
      if (!css || css.media === 'all') res(); else { css.addEventListener('load', res); css.addEventListener('error', res); }
    });
    var fonts = cssReady.then(function () {
      if (!document.fonts || !document.fonts.load) return;
      return Promise.all([document.fonts.load('500 40px "Noto Serif KR"', '교육혁신원 올해의 한마디 트리 미니게임'),
        document.fonts.load('500 40px "Playfair Display"', 'End Game“”'), document.fonts.load('italic 400 20px "Playfair Display"', 'Year 2026')]);
    });
    Promise.race([fonts, new Promise(function (res) { setTimeout(res, 1800); })])
      .then(function () { setTimeout(out, Math.max(0, 1300 - (Date.now() - t0))); }, function () { setTimeout(out, 500); });
  }

  /* ---------- 위젯 동작 ---------- */
  function mount(opt) {
    opt = opt || {};
    var tree = document.getElementById('yt-tree');
    var quote = document.getElementById('yt-quote');
    var form = document.getElementById('yt-form');
    var posEl = document.getElementById('yt-qpos');
    var listEl = opt.listEl || null;
    var VH = tree.classList.contains('sv-tree--full') ? FULL_VH : 500; // 트리 그림의 세로 크기 (불빛 위치 계산용)
    var st = { items: [], total: 0, seen: null, color: 'gold', full: false, queue: [], spotT: null, qid: null };

    function indexOfId(id) {
      for (var i = 0; i < st.items.length; i++) if (String(st.items[i].id) === String(id)) return i;
      return -1;
    }
    function drawPos() {
      if (!posEl) return;
      var i = indexOfId(st.qid);
      posEl.textContent = i >= 0 ? (i + 1) + ' / ' + st.items.length : '';
    }
    function showQuote(it, label) {
      if (!quote) return;
      quote.classList.remove('flip'); void quote.offsetWidth; quote.classList.add('flip');
      quote.innerHTML = '<small>' + esc(label || '반짝이는 장식을 눌러보세요') + '</small><q>' + esc(it.msg) + '</q><span>— ' + esc(it.nick) + '</span>';
      Array.prototype.forEach.call(tree.querySelectorAll('.yt-light.on, .yt-light.spot'), function (b) { b.classList.remove('on', 'spot'); });
      var b = tree.querySelector('.yt-light[data-id="' + it.id + '"]');
      if (b) b.classList.add(opt.screen ? 'spot' : 'on');
      st.qid = it.id;
      drawPos();
    }
    /* ‹ › : 걸린 순서대로 한마디 넘겨 보기 (작은 불빛을 누르기 어려울 때) */
    function step(d) {
      if (!st.items.length) return;
      var i = indexOfId(st.qid);
      i = i < 0 ? st.items.length - 1 : (i + d + st.items.length) % st.items.length;
      var it = st.items[i];
      YE.sfx.play('chime', it.id);
      showQuote(it, it.mine ? '나의 한마디' : '트리에 걸린 한마디');
    }
    [['yt-prev', -1], ['yt-next', 1]].forEach(function (p) {
      var b = document.getElementById(p[0]);
      if (b) b.onclick = function () { step(p[1]); };
    });

    tree.addEventListener('pointerdown', function (e) {
      var b = e.target.closest('.yt-light');
      if (!b) return;
      var it = st.items.filter(function (x) { return String(x.id) === b.dataset.id; })[0];
      if (!it) return;
      YE.sfx.unlock();
      YE.sfx.play('chime', it.id);
      showQuote(it, it.mine && !opt.screen ? '나의 한마디' : '트리에 걸린 한마디');
      if (opt.screen) { quote.classList.remove('fresh'); clearInterval(st.spotT); st.spotT = setInterval(spot, 5000); } // 누른 한마디를 5초 동안 보여줌
    });

    function draw(r) {
      st.items = r.items || [];
      st.total = r.total || 0;
      var first = st.seen === null, seen = st.seen || {};
      var S = SLOTS.length, shown = st.items.slice(-S), base = st.total - shown.length, keep = {}, fresh = [];
      shown.forEach(function (it, j) {
        var slot = SLOTS[(base + j) % S];
        keep[it.id] = 1;
        var b = tree.querySelector('.yt-light[data-id="' + it.id + '"]');
        if (!b) {
          b = document.createElement('button');
          b.type = 'button';
          // 처음 그릴 때(opt.intro): 불빛이 하나씩 차례로 켜짐 · 그 뒤 새로 걸린 것: 반짝 등장
          b.className = 'yt-light' + (first ? (opt.intro ? ' intro' : '') : ' new');
          if (first && opt.intro) b.style.setProperty('--i', Math.min(j, 36));
          b.dataset.id = it.id;
          b.setAttribute('aria-label', it.nick + ': ' + it.msg);
          b.style.setProperty('--c', color(it.deco));
          b.style.setProperty('--d', (-(it.id * 0.37) % 2.6).toFixed(2) + 's');
          tree.appendChild(b);
          if (!first && !seen[it.id]) fresh.push(it);
        }
        b.classList.toggle('mine', !!it.mine);
        b.style.left = r1(slot.x / 460 * 100) + '%';
        b.style.top = r1(slot.y / VH * 100) + '%';
      });
      Array.prototype.forEach.call(tree.querySelectorAll('.yt-light'), function (b) { if (!keep[b.dataset.id]) b.remove(); });
      st.items.forEach(function (it) { seen[it.id] = 1; });
      st.seen = seen;
      drawPos();

      var cnt = document.getElementById('yt-count');
      if (cnt) cnt.innerHTML = '지금까지 걸린 한마디 <b>' + st.total + '개</b> · 이름은 비밀, 닉네임으로 걸려요' +
        (r.perUser ? ' · 내 한마디 ' + r.myCount + '/' + r.perUser : '');
      if (opt.onCount) opt.onCount(st.total);

      if (form) {
        st.full = r.myCount >= r.perUser;
        form.querySelector('button[type=submit]').disabled = st.full;
        if (st.full) document.getElementById('yt-err').textContent = '한 사람당 ' + r.perUser + '개까지 걸 수 있어요. 고마워요!';
      }

      if (listEl) {
        var html = st.items.length ? st.items.slice().reverse().map(function (it) {
          return '<li class="' + (it.mine ? 'mine' : '') + '"><i style="--c:' + color(it.deco) + '"></i>' +
            '<div><small>' + esc(it.nick) + (it.mine ? ' · 내 한마디' : '') + '</small>' + esc(it.msg) + '</div></li>';
        }).join('') : '<p class="ye-muted ye-center">아직 걸린 한마디가 없어요. 첫 불을 켜주세요!</p>';
        if (html !== st.listHTML) { st.listHTML = html; listEl.innerHTML = html; } // 바뀐 경우에만 다시 그림
      }

      if (opt.screen) {
        fresh.forEach(function (it) { st.queue.push(it); });
        if (first || fresh.length) spot();
      } else if (first && st.items.length) {
        showQuote(st.items[st.items.length - 1], '가장 최근에 걸린 한마디');
      }
    }

    /* 큰 화면: 새 한마디 먼저, 없으면 무작위로 하나씩 크게 (방금 보인 것은 건너뜀) */
    function spot() {
      if (!st.items.length) return;
      var it = st.queue.shift(), isNew = !!it;
      while (!it || (!isNew && st.items.length > 1 && String(it.id) === String(st.qid))) it = st.items[Math.floor(Math.random() * st.items.length)];
      if (isNew) YE.sfx.play('chime', it.id);
      showQuote(it, isNew ? '✨ 방금 걸린 한마디' : '트리에 걸린 한마디');
      if (quote) quote.classList.toggle('fresh', isNew);
      clearInterval(st.spotT);
      st.spotT = setInterval(spot, 5000);
    }

    if (form) {
      var msgIn = form.msg, nickIn = form.nick, btn = form.querySelector('button[type=submit]');
      try { nickIn.value = localStorage.getItem(NICK_KEY) || ''; } catch (e) {}
      document.getElementById('yt-colors').addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        st.color = b.dataset.c;
        Array.prototype.forEach.call(this.children, function (x) { x.classList.toggle('on', x === b); });
      });
      form.onsubmit = function (e) {
        e.preventDefault();
        var err = document.getElementById('yt-err'), msg = msgIn.value.trim();
        if (!msg) { err.textContent = '한마디를 입력해주세요.'; return; }
        err.textContent = ''; btn.disabled = true; btn.textContent = '거는 중…';
        try { localStorage.setItem(NICK_KEY, nickIn.value.trim()); } catch (e2) {}
        YE.api('treeAdd', { nick: nickIn.value, msg: msg, deco: st.color }).then(function (r) {
          msgIn.value = '';
          draw(r);
          var mine = r.items.filter(function (x) { return x.mine; }).pop();
          if (mine) { YE.sfx.play('chime', mine.id); showQuote(mine, '방금 건 나의 한마디'); }
          toast('트리에 불이 하나 켜졌어요 ✨');
          // 트리가 화면 위로 지나가 있으면 트리로 올라가서 방금 켜진 불빛을 보여 줌
          if (tree.getBoundingClientRect().bottom < 120) window.scrollTo({ top: 0, behavior: 'smooth' });
        }, function (e3) { err.textContent = e3.message; })
          .then(function () { btn.disabled = st.full; btn.textContent = '트리에 걸기'; });
      };
    }

    function load() {
      return YE.api('treeList').then(draw, function (e) {
        var c = document.getElementById('yt-count');
        if (c) c.innerHTML = '<span class="ye-err">' + esc(e.message) + '</span>';
      });
    }
    /* 큰 화면은 5초, 휴대폰은 20초마다 새 한마디 확인 (내가 건 한마디는 바로 보임)
       응답이 온 뒤 다음 확인 · 화면이 꺼져 있으면 쉬었다가 돌아오면 바로 확인 */
    var poller = YE.every(load, opt.screen ? 5000 : 20000);
    return { reload: poller.now, stop: function () { poller.stop(); clearInterval(st.spotT); } };
  }

  /* 메인 트리 장식: 한마디와 상관없이 늘 켜진 불빛 (처음 열 때 하나씩 켜짐 · 누를 수 없음)
   * 한마디는 '한마디 트리' 화면에서 걸고 봄 → 메인은 서버에 한마디를 묻지 않음 */
  function decorate() {
    var tree = document.getElementById('yt-tree');
    if (!tree) return;
    var keys = Object.keys(COLORS), html = '';
    DECO_SLOTS.forEach(function (s, i) {
      html += '<i class="yt-light deco intro" aria-hidden="true" style="left:' + r1(s.x / 460 * 100) + '%;top:' + r1(s.y / 500 * 100) +
        '%;--c:' + COLORS[keys[i % keys.length]] + ';--i:' + i + '"></i>';
    });
    tree.insertAdjacentHTML('beforeend', html);
  }

  function toast(text) {
    var t = document.createElement('div');
    t.className = 'yt-toast'; t.textContent = text;
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 2200);
  }

  /* 색종이: 우승 발표 · 선물 번호 발표 때 한 번 쏟아짐 (6초 뒤 지움 · '동작 줄이기' 기기는 생략) */
  function confetti(n) {
    try { if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return; } catch (e) {}
    var cols = ['#C8323C', '#F2C46D', '#2F6B57', '#FFFFFF', '#7FD6E8', '#FF9EB5'], h = '';
    for (var i = 0; i < (n || 70); i++) {
      var w = 6 + Math.random() * 6, long = Math.random() < .5;
      h += '<i style="left:' + r1(Math.random() * 100) + '%;width:' + r1(w) + 'px;height:' + r1(long ? w * 1.5 : w * .5) + 'px;background:' + cols[i % cols.length] +
        ';--t:' + (2.6 + Math.random() * 2.4).toFixed(2) + 's;--d:' + (Math.random() * 1.4).toFixed(2) + 's;--r:' + Math.round(360 + Math.random() * 540) +
        'deg;--dx:' + Math.round((Math.random() - .5) * 180) + 'px"></i>';
    }
    var box = document.createElement('div');
    box.className = 'sv-confetti'; box.setAttribute('aria-hidden', 'true'); box.innerHTML = h;
    document.body.appendChild(box);
    setTimeout(function () { box.remove(); }, 6500);
  }

  /* 짧은 곡 (ye.js 효과음 엔진으로 합성 · 음소거면 조용)
   * jingle: '징글벨' 첫 소절 (산타를 누를 때) · fanfare: 종소리 팡파르 (발표) */
  function tune(name) {
    var s = YE.sfx;
    if (!s || !s.beep) return;
    var T = 'triangle';
    if (name === 'jingle') {
      s.beep([{ note: 'E5', dur: .18, type: T }, { note: 'E5', at: .2, dur: .18, type: T }, { note: 'E5', at: .4, dur: .36, type: T },
        { note: 'E5', at: .8, dur: .18, type: T }, { note: 'E5', at: 1, dur: .18, type: T }, { note: 'E5', at: 1.2, dur: .36, type: T },
        { note: 'E5', at: 1.6, dur: .18, type: T }, { note: 'G5', at: 1.8, dur: .18, type: T }]);
      s.beep([{ note: 'C5', at: 2, dur: .27, type: T }, { note: 'D5', at: 2.3, dur: .1, type: T }, { note: 'E5', at: 2.4, dur: .7, bell: true }]);
    } else if (name === 'fanfare') {
      s.beep([{ note: 'C5', bell: true }, { note: 'E5', at: .13, bell: true }, { note: 'G5', at: .26, bell: true }, { note: 'C6', at: .44, bell: true, vol: .8 }]);
    }
  }

  window.YETree = {
    heroHTML: heroHTML, writeHTML: writeHTML, footHTML: footHTML, topHTML: topHTML, sceneHTML: sceneHTML,
    navHTML: function (active) { return topHTML(active === 'tree' ? 'tree' : 'main'); }, // 예전 이름
    bindNav: bindNav, bindSound: bindSound, intro: intro, mount: mount, decorate: decorate,
    toast: toast, confetti: confetti, tune: tune, closeBtn: closeBtn,
    TREE_SVG: TREE_SVG, PINE_SVG: PINE_SVG, FULL_PINE_SVG: FULL_PINE_SVG, LOGO_SVG: LOGO_SVG, ICON: ICON,
    GIFT_SVG: GIFT_SVG, WRAPS: WRAPS, MINI_TREE_SVG: MINI_TREE_SVG,
    ballotSVG: ballotSVG, DRAWBOX_SVG: DRAWBOX_SVG, SANTA_SVG: SANTA_SVG, CUP_SVG: CUP_SVG
  };
})();
