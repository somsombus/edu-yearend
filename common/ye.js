/* =====================================================================
 * 교육혁신원 연말 미니게임 · 공통 스크립트 (수정 금지 영역)
 *  - 로그인(1회), 서버 통신, 시간 동기화
 *  - 게임 엔진 YearEndGame: 대기실 → 카운트다운 → 60초 플레이 → 자동 종료 → 점수 전송 → 랭킹
 * ===================================================================== */

/* ▼▼▼ 운영진 설정: Apps Script 웹 앱 주소 (배포 후 한 번만 바꾸세요) ▼▼▼ */
var YE_API_URL = 'https://script.google.com/macros/s/AKfycbwBOZaZOf4dWrzezTbP6mIgcz723uap22HbbYgXjkiU8BJeKCJQUxdFvgsqQu08kyAaug/exec';
var YE_SITE_TITLE = '교육혁신원 연말 미니게임';
/* ▲▲▲ 설정 끝 ▲▲▲ */

(function () {
  'use strict';

  var SCRIPT = document.currentScript;
  var BASE = SCRIPT.src.replace(/common\/ye\.js(\?.*)?$/, '');
  var API_URL = window.YE_API_URL_OVERRIDE || YE_API_URL;

  // 공통 스타일 자동 적용
  if (!document.querySelector('link[data-ye]')) {
    var link = document.createElement('link');
    link.rel = 'stylesheet'; link.href = BASE + 'common/ye.css'; link.setAttribute('data-ye', '1');
    document.head.appendChild(link);
  }

  /* ---------------- 저장소 · 로그인 상태 ---------------- */
  function lsGet(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }

  var auth = {
    get token() { return lsGet('ye_token'); },
    get name() { return lsGet('ye_name'); },
    set: function (token, name) { lsSet('ye_token', token); lsSet('ye_name', name); },
    clear: function () { lsDel('ye_token'); lsDel('ye_name'); }
  };

  /* ---------------- 서버 시간 동기화 ---------------- */
  var offset = 0, bestRtt = Infinity;
  function syncClock(serverNow, t0, t1) {
    var rtt = t1 - t0;
    if (rtt < bestRtt) { bestRtt = rtt; offset = serverNow - (t0 + t1) / 2; }
  }
  function serverNow() { return Date.now() + offset; }

  /* ---------------- 서버 통신 ---------------- */
  function api(action, params) {
    var body = { action: action, token: auth.token };
    for (var k in params || {}) body[k] = params[k];
    var t0 = Date.now();
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 20000) : null;
    return fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body),
      redirect: 'follow',
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (res) { return res.json(); })
      .then(function (data) {
        clearTimeout(timer);
        if (data.now) syncClock(data.now, t0, Date.now());
        if (!data.ok) {
          if (data.error === 'LOGIN_REQUIRED') { auth.clear(); goLogin(); }
          var err = new Error(data.error || '오류가 발생했어요.'); err.server = true; throw err;
        }
        return data;
      }, function (e) {
        clearTimeout(timer);
        var err = new Error('서버에 연결하지 못했어요. 와이파이/데이터를 확인해주세요.'); err.network = true; err.cause = e; throw err;
      });
  }

  /* 네트워크 오류일 때만 재시도 */
  function apiRetry(action, params, tries) {
    tries = tries || 4;
    return api(action, params).catch(function (e) {
      if (e.network && tries > 1) {
        return new Promise(function (r) { setTimeout(r, 1200 + Math.random() * 1500); })
          .then(function () { return apiRetry(action, params, tries - 1); });
      }
      throw e;
    });
  }

  /* ---------------- 도우미 ---------------- */
  function param(name) { return new URLSearchParams(location.search).get(name); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function goLogin() {
    if (/\/index\.html$|\/$/.test(location.pathname) && location.href.indexOf(BASE) === 0) return;
    location.href = BASE + 'index.html?next=' + encodeURIComponent(location.href);
  }
  function gameUrl(gid) { return BASE + 'games/' + encodeURIComponent(gid) + '.html'; }
  function hostUrl(gid) { return BASE + 'host.html?game=' + encodeURIComponent(gid); }
  function ready(fn) { if (document.readyState !== 'loading') fn(); else document.addEventListener('DOMContentLoaded', fn); }
  function rankTable(rows, me, limit) {
    limit = limit || 10;
    var shown = rows.slice(0, limit);
    var mine = rows.filter(function (r) { return r.name === me; })[0];
    if (mine && mine.rank > limit) shown = shown.concat([{ gap: true }, mine]);
    if (!shown.length) return '<p class="ye-muted ye-center">아직 기록이 없어요</p>';
    return '<ol class="ye-rank">' + shown.map(function (r) {
      if (r.gap) return '<li class="gap">⋯</li>';
      var medal = r.rank === 1 ? '🥇' : r.rank === 2 ? '🥈' : r.rank === 3 ? '🥉' : r.rank;
      return '<li class="' + (r.name === me ? 'me ' : '') + (r.rank === 1 ? 'first' : '') + '">' +
        '<span class="no">' + medal + '</span><span class="nm">' + esc(r.name) + '</span>' +
        '<span class="sc">' + r.score.toLocaleString() + '점</span></li>';
    }).join('') + '</ol>';
  }

  window.YE = {
    BASE: BASE, SITE_TITLE: YE_SITE_TITLE, auth: auth, api: api, apiRetry: apiRetry,
    serverNow: serverNow, param: param, esc: esc, goLogin: goLogin,
    gameUrl: gameUrl, hostUrl: hostUrl, ready: ready, rankTable: rankTable
  };

  /* =====================================================================
   * 게임 엔진: YearEndGame
   * ===================================================================== */
  var G = {
    cfg: null, gid: '', practice: false, score: 0, playing: false,
    area: null, overlay: null, timeEl: null, scoreEl: null, barEl: null,
    roundId: '', tick: null, pollT: null, finishedRound: '', startAt: 0, endAt: 0
  };

  window.YearEndGame = {
    init: function (cfg) { G.cfg = cfg || {}; ready(boot); },
    addScore: function (n) {
      if (!G.playing) return;
      G.score = Math.max(0, G.score + (n == null ? 1 : Number(n) || 0)); drawScore();
    },
    setScore: function (n) {
      if (!G.playing) return;
      G.score = Math.max(0, Number(n) || 0); drawScore();
    },
    getScore: function () { return Math.floor(G.score); },
    isPlaying: function () { return G.playing; },
    timeLeft: function () { return G.playing ? Math.max(0, (G.endAt - now()) / 1000) : 0; },
    isPractice: function () { return G.practice; }
  };

  function now() { return G.practice ? Date.now() : serverNow(); }

  function boot() {
    document.body.classList.add('ye-game');
    G.gid = location.pathname.split('/').pop().replace(/\.html?$/i, '') || 'game';
    G.practice = location.protocol === 'file:' || param('practice') === '1';

    var bar = document.createElement('div');
    bar.className = 'ye-bar';
    bar.innerHTML = '<div class="ye-title"></div><div class="ye-time">60</div><div class="ye-score">0점</div>' +
      '<div class="ye-progress"><i></i></div>';
    document.body.insertBefore(bar, document.body.firstChild);
    bar.querySelector('.ye-title').textContent = (G.practice ? '[연습] ' : '') + (G.cfg.title || '미니게임');
    G.timeEl = bar.querySelector('.ye-time');
    G.scoreEl = bar.querySelector('.ye-score');
    G.barEl = bar.querySelector('.ye-progress i');

    G.area = document.getElementById('game-area');
    if (!G.area) { G.area = document.createElement('div'); G.area.id = 'game-area'; document.body.appendChild(G.area); }

    G.overlay = document.createElement('div');
    G.overlay.className = 'ye-overlay';
    document.body.appendChild(G.overlay);

    if (G.practice) return practiceIntro();
    if (!auth.token) return goLogin();
    show('<div class="ye-spin"></div><p>연결 중…</p>');
    poll();
  }

  function drawScore() { G.scoreEl.textContent = Math.floor(G.score).toLocaleString() + '점'; }
  function drawTime(ms) {
    var sec = Math.ceil(Math.max(0, ms) / 1000);
    G.timeEl.textContent = sec;
    G.timeEl.classList.toggle('hurry', G.playing && sec <= 10);
    var total = G.endAt - G.startAt || 60000;
    G.barEl.style.width = (Math.max(0, Math.min(1, ms / total)) * 100) + '%';
  }
  function show(html) { G.overlay.innerHTML = '<div class="ye-box">' + html + '</div>'; G.overlay.classList.add('on'); }
  function hide() { G.overlay.classList.remove('on'); }
  function howTo() {
    return '<h2>' + esc(G.cfg.title || '미니게임') + '</h2>' +
      (G.cfg.howTo ? '<p class="ye-howto">🎮 ' + esc(G.cfg.howTo) + '</p>' : '');
  }
  function practiceTag(x) {
    return x && x.practice ? '<p class="ye-tag">🧪 연습 판 — 순위에 반영되지 않아요</p>' : '';
  }
  function schedule(ms) { clearTimeout(G.pollT); G.pollT = setTimeout(poll, ms); }

  /* ---------- 연습 모드 (내 PC에서 파일을 열었을 때 / ?practice=1) ---------- */
  function practiceIntro(lastScore) {
    show(howTo() +
      (lastScore != null ? '<p class="ye-big">' + lastScore.toLocaleString() + '점</p>' : '') +
      '<p class="ye-muted">연습 모드예요. 점수는 저장되지 않아요.</p>' +
      '<button class="ye-btn primary" id="ye-practice">' + (lastScore != null ? '다시 하기' : '연습 시작') + '</button>');
    document.getElementById('ye-practice').onclick = function () {
      var t = Date.now() + 3500;
      runRound({ startAt: t, playMs: 60000, roundId: 'practice' });
    };
  }

  /* ---------- 실전: 서버 상태 확인 ---------- */
  function poll() {
    api('gameInfo', { gameId: G.gid }).then(handle, function (e) {
      if (/등록되지 않은 게임/.test(e.message)) {
        show(howTo() + '<p>아직 게임 목록에 등록되지 않은 게임이에요.</p>' +
          '<a class="ye-btn" href="?practice=1">연습 모드로 해보기</a>');
        return;
      }
      show('<p>' + esc(e.message) + '</p><p class="ye-muted">잠시 후 다시 연결합니다…</p>');
      schedule(3000);
    });
  }

  function handle(info) {
    if (G.playing || G.tick) return; // 진행 중에는 무시
    G.info = info;
    if (info.game && info.game.title) {
      G.cfg.title = G.cfg.title || info.game.title;
      document.querySelector('.ye-title').textContent = G.cfg.title;
    }
    if (info.isCreator) {
      show(howTo() + '<p>제작자는 자기 게임에 참여할 수 없어요.<br>진행 화면에서 게임을 진행해주세요.</p>' +
        '<a class="ye-btn primary" href="' + hostUrl(G.gid) + '">진행 화면 열기</a>' +
        '<a class="ye-btn" href="?practice=1">연습해 보기</a>');
      return;
    }
    var ph = info.phase;
    if (ph === 'idle') {
      show(howTo() + '<div class="ye-spin"></div><p>아직 접속이 시작되지 않았어요.<br>제작자가 [접속 시작]을 누르면 자동으로 입장합니다.</p>');
      return schedule(3000);
    }
    if (ph === 'open' || ph === 'countdown') {
      if (!info.joinedMe) {
        return api('join', { gameId: G.gid }).then(handle, function (e) {
          show(howTo() + '<p>' + esc(e.message) + '</p>'); schedule(3000);
        });
      }
      if (ph === 'countdown') return runRound(info);
      show(howTo() + practiceTag(info) + '<p class="ye-ok">✅ ' + esc(info.me) + '님, 입장 완료!</p>' +
        '<div class="ye-spin"></div><p>제작자가 시작하면 모두 함께 시작합니다.</p>' +
        '<p class="ye-muted">현재 ' + info.joinedCount + '명 입장</p>');
      return schedule(2000);
    }
    if (ph === 'playing') {
      if (info.joinedMe && !info.submittedMe && G.finishedRound !== info.roundId) return runRound(info); // 새로고침 시 이어하기
      show(howTo() + '<p>이미 게임이 시작되었어요.<br>다음 게임에 참여해주세요!</p>');
      return schedule(3000);
    }
    if (ph === 'ended') {
      if (G.finishedRound === info.roundId) return; // 결과 화면이 따로 갱신 중
      return showRanking(null, true);
    }
    schedule(3000);
  }

  /* ---------- 라운드 진행: 카운트다운 → 플레이 → 종료 ---------- */
  function runRound(info) {
    clearTimeout(G.pollT);
    G.roundId = info.roundId;
    G.startAt = info.startAt;
    G.endAt = info.startAt + (info.playMs || 60000);
    G.score = 0; drawScore(); drawTime(G.endAt - G.startAt);
    var lastShown = '';
    G.tick = setInterval(function () {
      var t = now();
      if (t < G.startAt) {
        var sec = Math.ceil((G.startAt - t) / 1000);
        var txt = sec > 3 ? '준비!' : String(sec);
        if (txt !== lastShown) {
          lastShown = txt;
          show(howTo() + practiceTag(info) + '<div class="ye-count' + (sec > 3 ? ' ready' : '') + '">' + txt + '</div>');
        }
      } else if (t < G.endAt) {
        if (!G.playing) begin();
        drawTime(G.endAt - t);
      } else {
        finish();
      }
    }, 100);
  }

  function begin() {
    G.playing = true;
    hide();
    try { G.cfg.onStart && G.cfg.onStart(G.area); } catch (e) { console.error('[게임 onStart 오류]', e); }
  }

  function finish() {
    clearInterval(G.tick); G.tick = null;
    var wasPlaying = G.playing;
    G.playing = false;
    drawTime(0);
    if (wasPlaying) { try { G.cfg.onEnd && G.cfg.onEnd(); } catch (e) { console.error('[게임 onEnd 오류]', e); } }
    var score = Math.floor(G.score);
    if (G.practice) {
      show('<div class="ye-count end">종료!</div>');
      return setTimeout(function () { practiceIntro(score); }, 1500);
    }
    G.finishedRound = G.roundId;
    show('<div class="ye-count end">종료!</div><p class="ye-big">' + score.toLocaleString() + '점</p><div class="ye-spin"></div><p>점수 전송 중…</p>');
    // 동시에 몰리지 않도록 0~1.5초 간격을 두고 전송
    setTimeout(function () {
      apiRetry('submit', { gameId: G.gid, roundId: G.roundId, score: score })
        .then(function (r) { showRanking(r, false); },
          function (e) {
            show('<p class="ye-big">' + score.toLocaleString() + '점</p><p class="ye-err">점수 전송 실패: ' + esc(e.message) + '</p>' +
              '<p class="ye-muted">화면을 진행자에게 보여주세요.</p>');
            setTimeout(function () { showRanking(null, false); }, 6000);
          });
    }, Math.random() * 1500);
  }

  /* ---------- 결과 · 랭킹 ---------- */
  function showRanking(data, viewer) {
    var startedRound = G.finishedRound;
    var deadline = Date.now() + 60000;
    function draw(r) {
      var mine = r.mine;
      show((r.practice ? '<h2>🧪 연습 판 결과</h2>' : '<h2>🏁 ' + esc(G.cfg.title || r.game.title) + ' 결과</h2>') +
        (mine ? '<p class="ye-mine">내 점수 <b>' + mine.score.toLocaleString() + '점</b> · <b>' + mine.rank + '위</b> / ' + r.submittedCount + '명</p>'
              : (viewer ? '<p class="ye-muted">이번 판에는 참여하지 않았어요.</p>' : '')) +
        YE.rankTable(r.rows, auth.name, 10) +
        (r.submittedCount < r.joinedCount ? '<p class="ye-muted">점수 집계 중… (' + r.submittedCount + '/' + r.joinedCount + '명)</p>' : '<p class="ye-muted">집계 완료</p>') +
        (r.practice ? '<p class="ye-tag">곧 본 게임이 시작돼요. 이 화면에서 기다리면 자동으로 입장합니다.</p>' : ''));
    }
    function loop() {
      api('ranking', { gameId: G.gid }).then(function (r) {
        if (r.roundId !== startedRound && startedRound && !viewer) { G.finishedRound = ''; return poll(); } // 새 라운드 시작됨
        if (viewer && r.phase !== 'ended') return poll();
        draw(r);
        clearTimeout(G.pollT);
        G.pollT = setTimeout(loop, Date.now() < deadline ? 2500 : 5000);
      }, function () { clearTimeout(G.pollT); G.pollT = setTimeout(loop, 4000); });
    }
    if (data) { draw(data); clearTimeout(G.pollT); G.pollT = setTimeout(loop, 2500); }
    else loop();
  }
})();
