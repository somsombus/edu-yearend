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
  //  - 서버·글꼴 주소에 미리 연결해 두어 첫 요청을 빠르게
  //  - 글꼴(Pretendard)은 따로 받아서, 글꼴이 늦게 와도 화면 표시를 막지 않음
  if (!document.querySelector('link[data-ye]')) {
    var addLink = function (rel, href, cors) {
      var l = document.createElement('link');
      l.rel = rel; l.href = href;
      if (cors) l.crossOrigin = 'anonymous';
      document.head.appendChild(l);
      return l;
    };
    addLink('preconnect', 'https://script.google.com', true);
    addLink('preconnect', 'https://script.googleusercontent.com', true);
    addLink('preconnect', 'https://cdn.jsdelivr.net', true);
    addLink('stylesheet', 'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css', true);
    // 페이지가 ye.js?v=N 으로 불렀으면 ye.css도 같은 버전으로 (예전 파일이 브라우저에 남아 섞이지 않게)
    var VER = (SCRIPT.src.match(/\?[^#]*/) || [''])[0];
    addLink('stylesheet', BASE + 'common/ye.css' + VER).setAttribute('data-ye', '1');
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
          var err = new Error(data.error || '오류가 발생했어요.'); err.server = true;
          err.retry = !!data.retry; // 서버가 잠깐 바쁜 경우(다시 보내면 되는 오류)
          throw err;
        }
        return data;
      }, function (e) {
        clearTimeout(timer);
        var err = new Error('서버에 연결하지 못했어요. 와이파이/데이터를 확인해주세요.'); err.network = true; err.cause = e; throw err;
      });
  }

  /* 네트워크 오류 · 서버가 잠깐 바쁠 때만 재시도 (간격을 무작위로 벌려 다시 몰리지 않게) */
  function apiRetry(action, params, tries) {
    tries = tries || 4;
    return api(action, params).catch(function (e) {
      if ((e.network || e.retry) && tries > 1) {
        return new Promise(function (r) { setTimeout(r, 1200 + Math.random() * 2300); })
          .then(function () { return apiRetry(action, params, tries - 1); });
      }
      throw e;
    });
  }

  /* ---------------- 주기적으로 확인하기 (목록·트리·결과 화면 공용) ----------------
   *  - 응답이 온 뒤에 다음 확인을 예약 → 느린 와이파이에서도 요청이 겹겹이 쌓이지 않음
   *  - 간격을 ±15% 흔들어 30명이 같은 순간에 몰리지 않게
   *  - 화면이 꺼져 있거나 다른 앱을 보는 중에는 쉬고, 돌아오면 바로 확인 */
  function every(fn, ms) {
    var t = null, stopped = false, waiting = false, busy = false;
    function run() {
      if (stopped) return;
      if (document.hidden) { waiting = true; return; }
      busy = true;
      Promise.resolve().then(fn).catch(function () {}).then(function () {
        busy = false;
        if (stopped) return;
        var gap = typeof ms === 'function' ? ms() : ms;
        clearTimeout(t); t = setTimeout(run, Math.round(gap * (0.85 + Math.random() * 0.3)));
      });
    }
    function onVis() { if (!document.hidden && waiting && !stopped) { waiting = false; clearTimeout(t); run(); } }
    document.addEventListener('visibilitychange', onVis);
    run();
    return {
      now: function () { if (!busy && !stopped) { clearTimeout(t); run(); } },
      stop: function () { stopped = true; clearTimeout(t); document.removeEventListener('visibilitychange', onVis); }
    };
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

  /* ---------------- 효과음 (Web Audio로 직접 합성 · 소리 파일 없음) ----------------
   * 휴대폰은 화면을 한 번 터치해야 소리가 켜집니다(브라우저 정책). 음소거 상태는 기기에 저장. */
  var sfx = (function () {
    var ctx = null, master = null, echo = null, lastGood = 0, lastBad = 0;
    var muted = lsGet('ye_mute') === '1';
    function init() {
      if (ctx) return ctx;
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0.55; master.connect(ctx.destination);
      // 오너먼트 종소리용 은은한 메아리
      echo = ctx.createDelay(1); echo.delayTime.value = 0.23;
      var fb = ctx.createGain(); fb.gain.value = 0.32;
      var wet = ctx.createGain(); wet.gain.value = 0.35;
      echo.connect(fb); fb.connect(echo); echo.connect(wet); wet.connect(master);
      return ctx;
    }
    function unlock() {
      var c = init();
      if (c && c.state === 'suspended') c.resume();
    }
    ['pointerdown', 'touchstart', 'keydown'].forEach(function (ev) {
      document.addEventListener(ev, unlock, { capture: true, passive: true });
    });
    function ready() { return !muted && ctx && ctx.state === 'running'; }
    function tone(freq, start, dur, opt) {
      opt = opt || {};
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = opt.type || 'sine';
      o.frequency.setValueAtTime(freq, start);
      if (opt.to) o.frequency.exponentialRampToValueAtTime(opt.to, start + dur);
      var v = opt.vol == null ? 0.3 : opt.vol;
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(v, start + (opt.attack || 0.008));
      g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      o.connect(g); g.connect(master);
      if (opt.echo) g.connect(echo);
      o.start(start); o.stop(start + dur + 0.05);
    }
    // 종(벨) 소리: 맑은 배음을 겹쳐 길게 울림
    function bell(freq, t, vol) {
      [[1, 1, 2.4], [2.0, .45, 1.6], [3.01, .25, 1.1], [4.17, .14, .8], [5.43, .08, .5]].forEach(function (p) {
        tone(freq * p[0], t, p[2], { vol: vol * p[1], attack: 0.004, echo: true });
      });
    }
    var PENTA = [1046.5, 1174.7, 1318.5, 1568.0, 1760.0, 2093.0]; // C6 D6 E6 G6 A6 C7
    var S = {
      tick: function (t) { tone(880, t, 0.12, { vol: 0.25, type: 'triangle' }); },
      go: function (t) { [523.3, 659.3, 784, 1046.5].forEach(function (f, i) { tone(f, t + i * 0.07, 0.35, { vol: 0.22, type: 'triangle' }); }); },
      good: function (t) {
        var now = Date.now(); if (now - lastGood < 55) return; lastGood = now;
        tone(1318.5, t, 0.09, { vol: 0.16, type: 'triangle' }); tone(1975.5, t + 0.045, 0.12, { vol: 0.12, type: 'triangle' });
      },
      bad: function (t) {
        var now = Date.now(); if (now - lastBad < 80) return; lastBad = now;
        tone(220, t, 0.22, { vol: 0.2, type: 'square', to: 140 });
      },
      hurry: function (t) { tone(1200, t, 0.05, { vol: 0.1, type: 'square' }); },
      end: function (t) { [784, 659.3, 523.3].forEach(function (f, i) { bell(f, t + i * 0.16, 0.18); }); },
      chime: function (t, n) {
        var i = n == null ? Math.floor(Math.random() * PENTA.length) : Math.abs(n) % PENTA.length;
        bell(PENTA[i], t, 0.22);
        bell(PENTA[(i + 2) % PENTA.length], t + 0.09, 0.12);
        for (var k = 0; k < 4; k++) tone(PENTA[(i + k) % PENTA.length] * 2, t + 0.16 + k * 0.06, 0.5, { vol: 0.04, echo: true });
      },
      open: function (t) { [659.3, 784, 987.8, 1318.5].forEach(function (f, i) { bell(f, t + i * 0.08, 0.12); }); }
    };

    /* 제작자용 맞춤 소리: YearEndGame.beep({ note: 'C5', dur: 0.15 }) 또는 음 여러 개 배열
     *  note 'C4'~'B7'('C#5' 'Eb4') 또는 freq(Hz) · dur 길이(초) · type 'sine' 'triangle' 'square' 'sawtooth'
     *  vol 0~1 · to 끝 음(미끄러지는 소리) · at 시작 시각(초) · bell 종소리 · echo 메아리
     *  한 번에 8음까지, 1초에 소리 48개까지 (너무 많이 부르면 조용히 건너뜀 → 게임이 느려지지 않게) */
    var NOTE = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };
    var TYPES = { sine: 1, triangle: 1, square: 1, sawtooth: 1 };
    var budget = { t: 0, n: 0 };
    function noteHz(v) {
      if (typeof v === 'number') return v;
      var s = String(v == null ? '' : v).trim();
      if (/^\d+(\.\d+)?$/.test(s)) return Number(s);
      var m = /^([A-Ga-g])(#|b)?(\d)$/.exec(s);
      if (!m) return 0;
      var semi = NOTE[m[1].toUpperCase()] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) - 4) * 12;
      return 440 * Math.pow(2, semi / 12);
    }
    function num(x, lo, hi, def) { x = Number(x); return isFinite(x) ? Math.max(lo, Math.min(hi, x)) : def; }
    function spend(n) {
      var now = Date.now();
      if (now - budget.t > 1000) { budget.t = now; budget.n = 0; }
      if (budget.n + n > 48) return false;
      budget.n += n; return true;
    }
    function beep(list) {
      if (!ready()) return;
      list = Array.isArray(list) ? list.slice(0, 8) : [list || {}];
      var t0 = ctx.currentTime + 0.01;
      for (var i = 0; i < list.length; i++) {
        var o = list[i] || {};
        var f = noteHz(o.note != null ? o.note : o.freq);
        if (!(f >= 40 && f <= 8000)) continue;
        if (!spend(o.bell ? 5 : 1)) return;
        var start = t0 + num(o.at, 0, 3, 0);
        var vol = num(o.vol, 0, 1, 0.5) * 0.4;
        if (vol <= 0) continue;
        if (o.bell) { bell(f, start, vol * 0.6); continue; }
        var to = o.to != null ? noteHz(o.to) : 0;
        tone(f, start, num(o.dur, 0.03, 3, 0.15), {
          type: TYPES[o.type] ? o.type : 'triangle', vol: vol,
          to: to >= 40 && to <= 8000 ? to : 0, echo: !!o.echo
        });
      }
    }

    return {
      play: function (name, arg) {
        if (!ready() || !S[name]) return;
        try { S[name](ctx.currentTime + 0.01, arg); } catch (e) {}
      },
      beep: function (list) { try { beep(list); } catch (e) {} },
      get muted() { return muted; },
      setMuted: function (m) { muted = !!m; lsSet('ye_mute', muted ? '1' : '0'); if (!muted) unlock(); },
      locked: function () { return !ctx || ctx.state !== 'running'; },
      unlock: unlock
    };
  })();

  window.YE = {
    BASE: BASE, SITE_TITLE: YE_SITE_TITLE, auth: auth, api: api, apiRetry: apiRetry, every: every,
    serverNow: serverNow, param: param, esc: esc, goLogin: goLogin,
    gameUrl: gameUrl, hostUrl: hostUrl, ready: ready, rankTable: rankTable, sfx: sfx
  };

  /* =====================================================================
   * 게임 엔진: YearEndGame
   * ===================================================================== */
  var G = {
    cfg: null, gid: '', practice: false, score: 0, playing: false,
    area: null, overlay: null, timeEl: null, scoreEl: null, barEl: null,
    roundId: '', tick: null, pollT: null, wake: null, finishedRound: '', startAt: 0, endAt: 0
  };

  window.YearEndGame = {
    init: function (cfg) { G.cfg = cfg || {}; ready(boot); },
    addScore: function (n) {
      if (!G.playing) return;
      var d = n == null ? 1 : Number(n) || 0;
      G.score = Math.max(0, G.score + d); drawScore();
      if (G.cfg.autoSound !== false) { // init({ autoSound: false }) 이면 점수 소리를 게임이 직접 냄
        if (d > 0) sfx.play('good'); else if (d < 0) sfx.play('bad');
      }
    },
    setScore: function (n) {
      if (!G.playing) return;
      G.score = Math.max(0, Number(n) || 0); drawScore();
    },
    getScore: function () { return Math.floor(G.score); },
    isPlaying: function () { return G.playing; },
    timeLeft: function () { return G.playing ? Math.max(0, (G.endAt - now()) / 1000) : 0; },
    isPractice: function () { return G.practice; },
    /** 엔진 효과음: 'good' 'bad' 'tick' 'chime' 'open' (점수 소리는 addScore가 자동으로 냄) */
    sound: function (name) { if (G.playing) sfx.play(name); },
    /** 맞춤 소리: beep({ note: 'C5' }) · beep([{ note: 'C5' }, { note: 'G5', at: 0.1 }]) — 자세한 옵션은 위 sfx 설명 */
    beep: function (o) { if (G.playing) sfx.beep(o); }
  };

  function now() { return G.practice ? Date.now() : serverNow(); }

  function boot() {
    document.body.classList.add('ye-game');
    G.gid = location.pathname.split('/').pop().replace(/\.html?$/i, '') || 'game';
    G.practice = location.protocol === 'file:' || param('practice') === '1';

    var bar = document.createElement('div');
    bar.className = 'ye-bar';
    bar.innerHTML = '<div class="ye-title"></div><div class="ye-time">60</div><div class="ye-score">0점</div>' +
      '<button class="ye-snd" type="button" aria-label="효과음 켜기/끄기"></button><div class="ye-progress"><i></i></div>';
    document.body.insertBefore(bar, document.body.firstChild);
    bar.querySelector('.ye-title').textContent = (G.practice ? '[연습] ' : '') + (G.cfg.title || '미니게임');
    G.timeEl = bar.querySelector('.ye-time');
    G.scoreEl = bar.querySelector('.ye-score');
    G.barEl = bar.querySelector('.ye-progress i');
    var snd = bar.querySelector('.ye-snd');
    function drawSnd() { snd.textContent = sfx.muted ? '🔇' : '🔊'; }
    snd.addEventListener('click', function () { sfx.setMuted(!sfx.muted); drawSnd(); });
    drawSnd();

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
  /* 0.1초마다 불리므로 바뀐 것만 그림 (게임 화면이 버벅이지 않게) */
  function drawTime(ms) {
    var sec = Math.ceil(Math.max(0, ms) / 1000);
    if (sec !== G.shownSec) { G.shownSec = sec; G.timeEl.textContent = sec; }
    var hurry = G.playing && sec <= 10;
    if (hurry !== G.shownHurry) { G.shownHurry = hurry; G.timeEl.classList.toggle('hurry', hurry); }
    var total = G.endAt - G.startAt || 60000;
    G.barEl.style.transform = 'scaleX(' + Math.max(0, Math.min(1, ms / total)).toFixed(3) + ')';
  }
  function show(html) {
    if (html === G.shown && G.overlay.classList.contains('on')) return; // 같은 내용이면 다시 그리지 않음
    G.shown = html;
    G.overlay.innerHTML = '<div class="ye-box">' + html + '</div>'; G.overlay.classList.add('on');
  }
  function hide() { G.overlay.classList.remove('on'); }
  function howTo() {
    return '<h2>' + esc(G.cfg.title || '미니게임') + '</h2>' +
      (G.cfg.howTo ? '<p class="ye-howto">🎮 ' + esc(G.cfg.howTo) + '</p>' : '') +
      (sfx.locked() && !sfx.muted ? '<p class="ye-sound-hint">🔊 화면을 한 번 터치하면 효과음이 켜져요</p>' : '');
  }
  function practiceTag(x) {
    return x && x.practice ? '<p class="ye-tag">🧪 연습 판 — 순위에 반영되지 않아요</p>' : '';
  }
  /* 다음 확인 예약
   *  - 간격을 ±15% 흔들어 30명의 요청이 같은 순간에 몰리지 않게
   *  - 화면이 꺼져 있거나 다른 앱을 보는 중이면 쉬었다가, 다시 돌아오면 바로 확인 */
  function later(fn, ms) {
    clearTimeout(G.pollT); G.wake = null;
    G.pollT = setTimeout(function () {
      if (document.hidden) { G.wake = fn; return; }
      fn();
    }, Math.round(ms * (0.85 + Math.random() * 0.3)));
  }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden || !G.wake) return;
    var fn = G.wake; G.wake = null; fn();
  });
  function schedule(ms) { later(poll, ms); }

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
      schedule(4000);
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
      show(howTo() + '<p>제작자는 자기 게임에 참여할 수 없어요.<br>게임 진행은 관리자 진행 화면에서 해요.</p>' +
        (info.canHost ? '<a class="ye-btn primary" href="' + hostUrl(G.gid) + '">진행 화면 열기</a>' : '') +
        '<a class="ye-btn" href="?practice=1">연습해 보기</a>');
      return;
    }
    var ph = info.phase;
    if (ph === 'idle') {
      show(howTo() + '<div class="ye-spin"></div><p>아직 접속이 시작되지 않았어요.<br>진행자가 [접속 시작]을 누르면 자동으로 입장합니다.</p>');
      return schedule(4000);
    }
    if (ph === 'open' || ph === 'countdown') {
      if (!info.joinedMe) {
        return apiRetry('join', { gameId: G.gid }, 3).then(handle, function (e) {
          show(howTo() + '<p>' + esc(e.message) + '</p>'); schedule(4000);
        });
      }
      if (ph === 'countdown') return runRound(info);
      show(howTo() + practiceTag(info) + '<p class="ye-ok">✅ ' + esc(info.me) + '님, 입장 완료!</p>' +
        '<div class="ye-spin"></div><p>진행자가 시작하면 모두 함께 시작합니다.</p>' +
        '<p class="ye-muted">현재 ' + info.joinedCount + '명 입장</p>');
      return schedule(3000); // 시작 신호 확인 (시작 버튼 후 8초 카운트다운 안에 모두 알아챔)
    }
    if (ph === 'playing') {
      if (info.joinedMe && !info.submittedMe && G.finishedRound !== info.roundId) return runRound(info); // 새로고침 시 이어하기
      show(howTo() + '<p>이미 게임이 시작되었어요.<br>다음 게임에 참여해주세요!</p>');
      return schedule(5000);
    }
    if (ph === 'ended') {
      if (G.finishedRound === info.roundId) return; // 결과 화면이 따로 갱신 중
      return showRanking(null, true);
    }
    schedule(4000);
  }

  /* ---------- 라운드 진행: 카운트다운 → 플레이 → 종료 ---------- */
  function runRound(info) {
    clearTimeout(G.pollT); G.wake = null;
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
          if (sec <= 3) sfx.play('tick');
          show(howTo() + practiceTag(info) + '<div class="ye-count' + (sec > 3 ? ' ready' : '') + '">' + txt + '</div>');
        }
      } else if (t < G.endAt) {
        if (!G.playing) begin();
        var left = Math.ceil((G.endAt - t) / 1000);
        if (left <= 10 && left !== G.lastLeft) sfx.play('hurry'); // 마지막 10초 째깍
        G.lastLeft = left;
        drawTime(G.endAt - t);
      } else {
        finish();
      }
    }, 100);
  }

  function begin() {
    G.playing = true;
    G.lastLeft = 0;
    hide();
    sfx.play('go');
    try { G.cfg.onStart && G.cfg.onStart(G.area); } catch (e) { console.error('[게임 onStart 오류]', e); }
  }

  function finish() {
    clearInterval(G.tick); G.tick = null;
    var wasPlaying = G.playing;
    G.playing = false;
    drawTime(0);
    if (wasPlaying) {
      sfx.play('end');
      try { G.cfg.onEnd && G.cfg.onEnd(); } catch (e) { console.error('[게임 onEnd 오류]', e); }
    }
    var score = Math.floor(G.score);
    if (G.practice) {
      show('<div class="ye-count end">종료!</div>');
      return setTimeout(function () { practiceIntro(score); }, 1500);
    }
    G.finishedRound = G.roundId;
    show('<div class="ye-count end">종료!</div><p class="ye-big">' + score.toLocaleString() + '점</p><div class="ye-spin"></div><p>점수 전송 중…</p>');
    // 30명이 같은 순간에 끝나므로, 0.3~4초 사이 무작위로 나눠서 전송 (서버 접수 여유: 종료 후 45초)
    setTimeout(function () {
      apiRetry('submit', { gameId: G.gid, roundId: G.roundId, score: score, nx: 1 }) // nx: 투표 안내도 받음
        .then(function (r) { showRanking(r, false); },
          function (e) {
            show('<p class="ye-big">' + score.toLocaleString() + '점</p><p class="ye-err">점수 전송 실패: ' + esc(e.message) + '</p>' +
              '<p class="ye-muted">화면을 진행자에게 보여주세요.</p>');
            setTimeout(function () { showRanking(null, false); }, 6000);
          });
    }, 300 + Math.random() * 3700);
  }

  /* ---------- 결과 · 랭킹 ---------- */
  function showRanking(data, viewer) {
    var startedRound = G.finishedRound;
    var deadline = Date.now() + 45000; // 점수가 모이는 동안만 자주 확인
    function draw(r) {
      var mine = r.mine;
      show((r.practice ? '<h2>🧪 연습 판 결과</h2>' : '<h2>🏁 ' + esc(G.cfg.title || r.game.title) + ' 결과</h2>') +
        (mine ? '<p class="ye-mine">내 점수 <b>' + mine.score.toLocaleString() + '점</b> · <b>' + mine.rank + '위</b> / ' + r.submittedCount + '명</p>'
              : (viewer ? '<p class="ye-muted">이번 판에는 참여하지 않았어요.</p>' : '')) +
        YE.rankTable(r.rows, auth.name, 10) +
        (r.submittedCount < r.joinedCount ? '<p class="ye-muted">점수 집계 중… (' + r.submittedCount + '/' + r.joinedCount + '명)</p>' : '<p class="ye-muted">집계 완료</p>') +
        (r.practice ? '<p class="ye-tag">곧 본 게임이 시작돼요. 이 화면에서 기다리면 자동으로 입장합니다.</p>' : '') +
        nextBox(r));
    }
    /* 다음 게임 안내: 다른 게임 입장이 열리면 버튼 + 5초 뒤 자동 이동 (QR 다시 찍을 필요 없음)
     * 게임이 모두 끝나고 베스트 게임 투표가 열리면 투표 화면으로 (r.next.vote) */
    function nextBox(r) {
      if (r.next && !r.practice) {
        var vote = !!r.next.vote, href = r.next.url ? BASE + r.next.url : gameUrl(r.next.id);
        if (!G.nextT) G.nextT = setTimeout(function () { location.href = href; }, 5000);
        return '<div class="ye-next"><p>' + (vote ? '🗳 <b>베스트 게임 투표</b>가 시작됐어요!' : '🎮 다음 게임 <b>' + esc(r.next.title) + '</b> 입장이 시작됐어요!') + '</p>' +
          '<a class="ye-btn primary" href="' + href + '">' + (vote ? '투표하러 가기 →' : '다음 게임으로 →') + '</a>' +
          '<p class="ye-muted">' + (vote ? '5초 뒤 투표 화면으로 넘어가요' : '5초 뒤 자동으로 입장해요') + '</p></div>';
      }
      return '<p class="ye-muted">다음 게임이 열리면 이 화면에서 자동으로 넘어가요.</p>' +
        '<a class="ye-btn sm" href="' + BASE + 'games.html">게임 목록</a>';
    }
    /* 집계 중에는 3초, 다 모이면 6초마다 확인 (다음 게임 열림도 이때 알아챔) */
    function gap(r) { return r.submittedCount < r.joinedCount && Date.now() < deadline ? 3000 : 6000; }
    function loop() {
      api('ranking', { gameId: G.gid, nx: 1 }).then(function (r) {
        if (r.roundId !== startedRound && startedRound && !viewer) { G.finishedRound = ''; return poll(); } // 새 라운드 시작됨
        if (viewer && r.phase !== 'ended') return poll();
        draw(r);
        later(loop, gap(r));
      }, function () { later(loop, 5000); });
    }
    if (data) { draw(data); later(loop, gap(data)); }
    else loop();
  }
})();
