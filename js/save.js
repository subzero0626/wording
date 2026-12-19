/* ==========================================================================
   save.js — 자동 저장 / 불러오기 (localStorage)
   자리를 비운 동안 벌었을 액수의 10% 만 돌려준다. 켜 두고 보는 쪽이 언제나 이득이다.
   ========================================================================== */
var G = window.G || (window.G = {});

G.save = (function () {
  /* 재화 규칙이 완전히 바뀌었으므로 v1 저장본은 이어받지 않는다 */
  /* v4: 좌표·방치·입력 고착 수정과 함께 전 유저 세이브를 새로 시작한다 */
  /* v5: 시작 글자(8→10) · 생성 간격(60→40초) · 생성 단축 단계(14→15) ·
         힌트권 값 · 방치 보상이 한꺼번에 바뀌었다. 예전 세이브를 이어받으면
         바뀐 첫 판을 아무도 보지 못한다 — seedBoard 는 새 판에서만 돌고,
         저장된 spawnLevel 이 그대로 살아 생성 간격도 옛날 값으로 남는다.
         그래서 전 유저를 처음부터 다시 시작하게 한다 */
  var KEY = 'letters-board-v5';

  /* 초기화한 뒤에는 다시 쓰지 않는다.
     이게 없으면 새로고침 직전의 beforeunload 가 방금 지운 자리에 현재 판을
     그대로 다시 써 버려서, 초기화가 아무 일도 하지 않은 것처럼 보인다. */
  var wiped = false;

  function newState() {
    return {
      v: 2,
      money: 0,
      totalEarned: 0,
      totalSpent: 0,
      playTime: 0,           // 실제로 보드가 돌아가던 누적 초 (방치·일시정지 제외)
      spawnLevel: 0,
      expandLevel: 0,
      spawnTimer: G.C.SPAWN_STEPS[0],
      timeCut: 0,            // 팔아 없앤 TIME 이 남긴 몫 — 생성 간격에서 영구히 빠진다
      vault: 0,              // BANK 금고에 맡겨 둔 돈 (은행이 타도 남는다)
      vaultT: 0,             // 다음 지급까지 흐른 시간
      discovered: {},
      madeWords: {},
      hints: {},
      tickets: 0,            // 손에 든 힌트권
      ticketsBought: 0,      // 지금까지 산 총 장수 — 다음 장 값이 여기서 나온다
      opt: { fx: true, sfx: true, snapHint: true, skinInteract: true },
      introDone: false,
      tutorialDone: false,
      skinsOwned: { plain: true },
      skinId: 'plain',
      lastTime: Date.now()
    };
  }

  function serialize() {
    var sz = G.board.size();
    var ents = G.board.all().map(function (e) { return e.toJSON(); });
    return {
      state: G.state,
      ents: ents,
      boardW: sz.w,
      boardH: sz.h,
      uid: G.util.currentUid(),
      t: Date.now()
    };
  }

  function write() {
    if (wiped) return false;
    /* 부팅 중 클램프 동결 구간의 좌표는 쓰지 않는다 */
    if (G.board && G.board.isClampFrozen && G.board.isClampFrozen()) return false;
    try {
      G.state.lastTime = Date.now();
      localStorage.setItem(KEY, JSON.stringify(serialize()));
      return true;
    } catch (err) {
      return false;
    }
  }

  function read() {
    try {
      /* 옛 세이브는 이어받지 않는다 — 전 유저 초기화.
         키만 올려도 새 판으로 시작하지만, 버려진 저장본이 브라우저에 계속
         남아 자리를 먹으므로 지나간 판은 지워 둔다 */
      for (var v = 1; v <= 4; v++) {
        try { localStorage.removeItem('letters-board-v' + v); } catch (e1) { }
      }
      var raw = localStorage.getItem(KEY);
      if (!raw) return null;
      var d = JSON.parse(raw);
      if (!d || !d.state) return null;
      return d;
    } catch (err) {
      return null;
    }
  }

  function clear() {
    wiped = true;
    try { localStorage.removeItem(KEY); } catch (err) { }
    /* 예전 키도 같이 지운다 — 키를 올릴 때마다 여기를 고쳐 쓰지 않게 돌려서 */
    for (var v = 1; v <= 4; v++) {
      try { localStorage.removeItem('letters-board-v' + v); } catch (err) { }
    }
  }

  /** 저장된 오브젝트를 보드에 복원.
   *  좌표는 보드 중심 기준(cx,cy)으로 저장한다. #play 가 가운데 고정이라
   *  크기만 달라도 시각적 자리가 유지된다.
   *  예전 세이브(x,y + boardW/H)는 한 번만 center-delta 로 맞춘다.
   *  primeSize / 연속 layout 은 쓰지 않는다 — 그게 매 로드마다 어긋나던 원인.
   */
  function restoreEntities(list, boardW, boardH) {
    if (!list) return;
    var sz = G.board.size();
    var dx = (boardW > 0) ? (sz.w - boardW) / 2 : 0;
    var dy = (boardH > 0) ? (sz.h - boardH) / 2 : 0;
    for (var i = 0; i < list.length; i++) {
      var d = list[i];
      if (d.type === 'word' && d.text === 'WALL') d.text = 'ROCK';
      if (d.type === 'word' && !G.lookupWord(d.text)) continue;
      var x, y;
      if (typeof d.cx === 'number' && typeof d.cy === 'number') {
        x = sz.w / 2 + d.cx;
        y = sz.h / 2 + d.cy;
      } else {
        x = d.x + dx;
        y = d.y + dy;
      }
      var e = new G.Entity(d.type, d.text, x, y);
      e.data = d.data || {};
      e.age = d.age || 0;
      G.board.add(e);
      if (e.data.up) e.setStars(e.data.up);
      if (d.burning) {
        e.burning = true;
        e.burnTime = d.burnTime || 0;
        e.el.classList.add('burning');
      }
    }
  }

  /** 보드에 서 있는 유령 수. 유령은 보는 눈이 없을 때만 일한다 (넷까지만 센다) */
  function ghostCount() {
    var n = 0, list = G.board.all();
    for (var i = 0; i < list.length; i++) {
      if (list[i].type === 'word' && list[i].text === 'GHOST' && !list[i].burning) n++;
    }
    return Math.min(G.C.GHOST_MAX, n);
  }

  /** 자리를 비운 동안 받는 몫. 유령 한 마리마다 조금씩 오른다 */
  function offlineRate() {
    return G.C.OFFLINE_RATE + ghostCount() * G.C.GHOST_OFFLINE;
  }

  /** 자리를 비운 동안의 보상 — 벌었을 액수의 offlineRate() 만큼 */
  function offlineGain(savedAt) {
    var dt = (Date.now() - savedAt) / 1000;
    if (!(dt > 0)) return 0;
    var used = Math.min(dt, G.C.OFFLINE_CAP);
    var perTick = G.board.payRate();
    var gain = Math.round(perTick * (used / G.C.PAY_PERIOD) * offlineRate());
    G.state.money += gain;
    G.state.totalEarned += gain;
    return gain;
  }

  return {
    newState: newState, write: write, read: read, clear: clear,
    restoreEntities: restoreEntities, offlineGain: offlineGain,
    ghostCount: ghostCount
  };
})();
