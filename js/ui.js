/* ==========================================================================
   ui.js — 화면 UI
   평소 보이는 것: 상단 게이지 / 재화 / 좌측 도감 탭 / 우하단 일시정지
   그 외는 전부 필요할 때만 나타난다.
   ========================================================================== */
var G = window.G || (window.G = {});

G.ui = (function () {
  var U = G.util, C = G.C;

  var elMoney, elMoneyVal, elGauge, elGaugeBar, elGaugeText, elSpawnPop, elWordPop,
    elBoardCount, elCountNum, elCountMax, elStatsPop, elCodexShop, elTicketBuys,
    elCodex, elCodexTab, elCodexList, elCodexCount, elCodexTickets, elCodexFoot,
    elSkins, elSkinTab, elSkinsList, elSkinsCount,
    elChip, elToasts, elPauseVeil, elIdleVeil, elPenVeil, elTutVeil, playEl, appEl,
    elTip, elTipText, elDie;

  var penPicking = false;
  var tutStep = 0;
  var tutFromSettings = false;
  var tutOpen = false;

  /* --- 화면 아래 한 줄 ---
     설명문이 아니다. 조작법을 가르치려 들면 튜토리얼과 하는 일이 겹치고,
     무엇보다 읽는 재미가 없다. 여기 적는 것은 만든 사람이 슬쩍 건네는 말이다 —
     알아도 그만이고 몰라도 그만인, 그래서 눈에 띄면 반가운 것들.

     능력 단어의 이름은 적지 않는다. 도감이 못 찾은 단어를 ??? 로 가려 두는데,
     여기서 불러 버리면 그 가림이 무의미해진다 — 대신 "생각보다 쉬운 단어" 처럼
     둘러서 말한다.

     굵은 글씨는 쓰지 않는다. 강조할 대목이 있는 글이 아니라 흘려 읽는 글이다. */
  var TIPS = [
    '그거 아시나요? 글자 타이머는 최소 10초까지만 줄일 수 있습니다.',
    '화면 양쪽 끝의 패널을 아직도 안 열어본건 아니죠?',
    '능력이 있는 단어들은 생각보다 쉬운 단어들이랍니다.',
    "재화 단위인 'w'는 'word'에서 따온 이름입니다.",
    '혹시 이 게임으로 영어를 더 잘하게 되었나요? 감사합니다',
    '사전에 들어 있는 단어는 65,014개입니다. 설마 다 만들어 보시려는 건 아니죠?',
    '두 글자 단어는 일부러 뺐습니다. 그게 되면 다들 긴 단어를 안 만들더군요.',
    '여덟 글자가 한계입니다. 아홉 글자는 다음 기회에.',
    '같은 글자가 보드에 쌓여 있으면 그 글자는 조금 덜 나옵니다. 눈치채셨나요?',
    '글자가 자꾸 돌아다니는 건 버그가 아닙니다. 살아 있어서 그렇습니다.',
    'Q와 Z도 언젠가는 쓸 데가 있습니다. 아마도요.',
    '한글 뜻이 없는 단어도 있습니다. 세상 모든 단어에 번역이 있는 건 아니라서요.',
    '보드를 1분쯤 내버려두면 잠듭니다. 깨우는 건 어렵지 않습니다.',
    '만든 단어의 뜻은 전부 적혀 있습니다. 한 번쯤 읽어 보셨나요?',
    '보드가 비좁다고 느끼신다면, 그건 단어를 더 만들라는 뜻입니다.'
  ];
  var tipI = -1, tipAt = 0, tipFading = false;

  var lastMoneyShown = -1;
  var lastCountShown = -1, lastMaxShown = -1;
  var chipEdge = null;

  function init() {
    appEl = document.getElementById('app');
    playEl = document.getElementById('play');
    elMoney = document.getElementById('money');
    elMoneyVal = elMoney.querySelector('.m-v');
    elGauge = document.getElementById('gauge');
    elGaugeBar = document.querySelector('#gaugeBar i');
    elGaugeText = document.getElementById('gaugeText');
    elBoardCount = document.getElementById('boardCount');
    elCountNum = elBoardCount.querySelector('b');
    elCountMax = elBoardCount.querySelector('span');
    elSpawnPop = document.getElementById('spawnPop');
    elWordPop = document.getElementById('wordPop');
    elCodex = document.getElementById('codex');
    elCodexTab = document.getElementById('codexTab');
    elCodexList = document.getElementById('codexList');
    elCodexCount = document.getElementById('codexCount');
    elCodexTickets = document.getElementById('codexTickets');
    elCodexFoot = document.querySelector('#codex footer');
    elCodexShop = document.getElementById('codexShop');
    elTicketBuys = elCodexShop.querySelector('.tk-buys');
    elSkins = document.getElementById('skins');
    elSkinTab = document.getElementById('skinTab');
    elSkinsList = document.getElementById('skinsList');
    elSkinsCount = document.getElementById('skinsCount');
    elStatsPop = document.getElementById('statsPop');
    elChip = document.getElementById('expandChip');
    elToasts = document.getElementById('toasts');
    elPauseVeil = document.getElementById('pauseVeil');
    elIdleVeil = document.getElementById('idleVeil');
    elPenVeil = document.getElementById('penVeil');
    elTutVeil = document.getElementById('tutVeil');
    elDie = elWordPop.querySelector('.wp-die');
    elTip = document.getElementById('tip');
    elTipText = elTip ? elTip.querySelector('.tip-t') : null;

    window.addEventListener('keydown', onPenKey);
    buildPenKeys();
    document.getElementById('penCancel').addEventListener('click', function (ev) {
      ev.preventDefault();
      cancelPenPick();
    });
    /* 배경 탭은 무시 — 키/취소만 동작 */
    elPenVeil.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); });
    elPenVeil.addEventListener('click', function (ev) { ev.stopPropagation(); });

    /* --- 생성 게이지 / 업그레이드 팝오버 (클릭으로 열고 닫기) --- */
    elGauge.addEventListener('click', function (ev) {
      ev.stopPropagation();
      if (elSpawnPop.classList.contains('hidden')) openSpawnPop();
      else closePopovers();
    });
    document.getElementById('popBuy').addEventListener('click', function (ev) {
      ev.stopPropagation();
      if (G.game.buySpawnUpgrade()) { renderSpawnPop(); }
    });

    /* 보드·UI 밖을 포함한 빈 곳을 두드리면 물결 + 이번 생성 대기 당김 */
    appEl.addEventListener('pointerdown', onBlankNudge);

    elMoney.addEventListener('click', function (ev) {
      ev.stopPropagation();
      if (elStatsPop.classList.contains('hidden')) openStatsPop();
      else closePopovers();
    });
    elCodexTickets.addEventListener('click', function (ev) {
      ev.stopPropagation();
      toggleCodexShop();
    });
    buildTicketButtons();

    /* 팝오버 내부 조작이 "바깥 클릭"으로 오해받지 않도록 pointerdown 을 막는다 */
    ['pointerdown', 'click'].forEach(function (t) {
      elSpawnPop.addEventListener(t, function (ev) { ev.stopPropagation(); });
      elWordPop.addEventListener(t, function (ev) { ev.stopPropagation(); });
      elGauge.addEventListener(t, function (ev) { ev.stopPropagation(); });
      elMoney.addEventListener(t, function (ev) { ev.stopPropagation(); });
      elStatsPop.addEventListener(t, function (ev) { ev.stopPropagation(); });
      elCodexShop.addEventListener(t, function (ev) { ev.stopPropagation(); });
    });
    document.addEventListener('pointerdown', function () { closePopovers(); });

    /* --- 도감: 손잡이를 끌어서 여닫는다 (그냥 누르면 토글) --- */
    elCodexTab.addEventListener('pointerdown', onCodexGrab);
    window.addEventListener('pointermove', onCodexDrag);
    window.addEventListener('pointerup', endCodexDrag);
    window.addEventListener('pointercancel', endCodexDrag);

    document.getElementById('codexClose').addEventListener('click', function (ev) {
      ev.stopPropagation(); toggleCodex(false);
    });
    elCodex.addEventListener('pointerdown', function (ev) {
      ev.stopPropagation();
      if (!elCodexShop.classList.contains('hidden') &&
        !(ev.target.closest && ev.target.closest('#codexShop, #codexTickets'))) {
        elCodexShop.classList.add('hidden');
      }
    });

    /* --- 스킨: 오른쪽 손잡이 --- */
    elSkinTab.addEventListener('pointerdown', onSkinGrab);
    window.addEventListener('pointermove', onSkinDrag);
    window.addEventListener('pointerup', endSkinDrag);
    window.addEventListener('pointercancel', endSkinDrag);
    document.getElementById('skinsClose').addEventListener('click', function (ev) {
      ev.stopPropagation(); toggleSkins(false);
    });
    elSkins.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); });
    elSkinsList.addEventListener('click', onSkinClick);

    /* --- 확장 칩: 보드 가장자리에 마우스가 가면 살짝 나타난다 --- */
    document.addEventListener('pointermove', onPointerMove);
    elChip.addEventListener('click', function (ev) {
      ev.stopPropagation();
      if (G.board.expandCost() === null) return;
      if (G.board.expand()) { updateChip(); }
      else flashChip();
    });

    /* --- 일시정지 --- */
    document.getElementById('pauseBtn').addEventListener('click', function (ev) {
      ev.stopPropagation(); G.game.setPaused(true);
    });
    document.getElementById('resumeBtn').addEventListener('click', function (ev) {
      ev.stopPropagation(); G.game.setPaused(false);
    });
    document.getElementById('optFx').addEventListener('change', function () {
      G.state.opt.fx = this.checked;
      G.fx.setEnabled(this.checked);
    });
    document.getElementById('optSfx').addEventListener('change', function () {
      G.state.opt.sfx = this.checked;
      G.sfx.setEnabled(this.checked);
      if (this.checked) { G.sfx.unlock(); G.sfx.merge(); }
    });
    document.getElementById('optSnapHint').addEventListener('change', function () {
      G.state.opt.snapHint = this.checked;
    });
    document.getElementById('optSkinInteract').addEventListener('change', function () {
      G.state.opt.skinInteract = this.checked;
    });
    document.getElementById('resetBtn').addEventListener('click', function (ev) {
      ev.stopPropagation();
      if (confirm('보드를 모두 지우고 처음부터 다시 시작할까요?')) G.game.hardReset();
    });
    document.getElementById('tutBtn').addEventListener('click', function (ev) {
      ev.stopPropagation();
      showTutorial(true);
    });
    document.getElementById('tutPrev').addEventListener('click', function (ev) {
      ev.stopPropagation();
      setTutStep(tutStep - 1);
    });
    document.getElementById('tutNext').addEventListener('click', function (ev) {
      ev.stopPropagation();
      if (tutStep >= 2) hideTutorial();
      else setTutStep(tutStep + 1);
    });
    document.getElementById('tutDots').addEventListener('click', function (ev) {
      var t = ev.target;
      if (!t || !t.getAttribute) return;
      var i = t.getAttribute('data-i');
      if (i == null) return;
      setTutStep(+i);
    });
    /* 카드 바깥의 어두운 곳을 누르면 그냥 이어서 한다 */
    elPauseVeil.addEventListener('pointerdown', function (ev) {
      ev.stopPropagation();
      if (ev.target === elPauseVeil && !tutOpen) G.game.setPaused(false);
    });
    elTutVeil.addEventListener('pointerdown', function (ev) {
      ev.stopPropagation();
    });

    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') {
        if (tutOpen) { hideTutorial(); return; }
        if (G.game.paused) { G.game.setPaused(false); return; }
        closePopovers(); toggleCodex(false); toggleSkins(false);
      }
      if (ev.key === ' ' && ev.target === document.body) {
        if (tutOpen) return;
        ev.preventDefault(); G.game.setPaused(!G.game.paused);
      }
    });

    renderCodex();
    renderSkins();
  }

  /* ------------------------------------------------------------------
     상단
     ------------------------------------------------------------------ */
  function tick() {
    var m = Math.floor(G.state.money);
    if (m !== lastMoneyShown) {
      lastMoneyShown = m;
      elMoneyVal.textContent = U.num(m);
      if (elSkins && elSkins.classList.contains('open')) renderSkins();
    }
    var n = G.board.count(), max = G.maxEntities(), full = n >= max;
    if (n !== lastCountShown || max !== lastMaxShown) {
      lastCountShown = n; lastMaxShown = max;
      elCountNum.textContent = n;
      elCountMax.textContent = '/' + max;
      elBoardCount.classList.toggle('full', full);
    }

    var left = G.state.spawnTimer;
    var p = U.clamp(1 - left / G.game.spawnInterval(), 0, 1);
    elGaugeBar.style.width = (p * 100).toFixed(1) + '%';
    elGaugeText.textContent = full
      ? '보드가 가득 찼다 — 넓히면 더 둘 수 있다'
      : '다음 글자 ' + U.secs(left);
    if (!elSpawnPop.classList.contains('hidden')) renderSpawnPop();
    if (!elStatsPop.classList.contains('hidden')) renderStatsPop();
    renderCodexShop();
    if (popEnt) renderPayLine();
    if (chipEdge) updateChip();
    tickTip();
  }

  /* ------------------------------------------------------------------
     아래 한 줄 안내 — TIP_PERIOD 마다 다음 줄로 넘어간다.
     프레임이 아니라 벽시계로 재므로 느린 기기에서도 같은 속도로 돈다.
     덮개(일시정지·방치·튜토리얼·PEN)가 떠 있는 동안에는 물린다 —
     둘 다 띄워 둘 이유가 없다.
     ------------------------------------------------------------------ */
  function setTip(i) {
    tipI = i; tipFading = false; tipAt = Date.now();
    elTipText.innerHTML = TIPS[i];
    elTip.classList.add('show');
  }

  function tickTip() {
    if (!elTip || !elTipText) return;

    if (tutOpen || penPicking ||
        !elPauseVeil.classList.contains('hidden') ||
        !elIdleVeil.classList.contains('hidden')) {
      elTip.classList.remove('show');
      return;
    }

    if (tipI < 0) { setTip(0); return; }

    var age = Date.now() - tipAt, hold = C.TIP_PERIOD * 1000;
    if (!tipFading && age > hold) {
      tipFading = true;
      elTip.classList.remove('show');       // 먼저 흐려지고
    } else if (tipFading && age > hold + 270) {
      setTip((tipI + 1) % TIPS.length);     // 다 흐려진 뒤에 갈아 끼운다
    } else if (!tipFading) {
      elTip.classList.add('show');          // 덮개가 걷히면 도로 떠오른다
    }
  }

  /** 생성 게이지가 확 줄었을 때 눈에 띄게 */
  function pulseGauge() {
    elGauge.classList.remove('pulse');
    void elGauge.offsetWidth;
    elGauge.classList.add('pulse');
    setTimeout(function () { elGauge.classList.remove('pulse'); }, 600);
  }

  /** 두드려 당길 때 */
  function flashGaugeNudge() {
    elGauge.classList.add('nudge');
    clearTimeout(elGauge._nudgeT);
    elGauge._nudgeT = setTimeout(function () {
      elGauge.classList.remove('nudge');
    }, 280);
  }

  /** UI·글자가 아닌 빈 곳을 눌렀을 때 */
  function onBlankNudge(ev) {
    if (ev.button != null && ev.button !== 0) return;
    if (G.game.paused || penPicking) return;
    if (G.game.sleeping || (G.board.isClampFrozen && G.board.isClampFrozen())) {
      G.game.reviveBoard();
    }
    var t = ev.target;
    if (t && t.closest) {
      if (t.closest('.ent, #gauge, #money, #pauseBtn, #pauseVeil, #tutVeil, #penVeil, #idleVeil, #codex, #codexTab, #codexShop, #skins, #skinTab, #spawnPop, #statsPop, #wordPop, #expandChip, #toasts, button, input, a, label')) {
        return;
      }
    }
    var ok = G.game.nudgeSpawn();
    spawnTapRipple(ev.clientX, ev.clientY);
    if (ok) flashGaugeNudge();
  }

  function spawnTapRipple(clientX, clientY) {
    var loc = U.screenToApp(clientX, clientY);
    var d = document.createElement('div');
    d.className = 'tap-ripple';
    d.style.left = loc.x + 'px';
    d.style.top = loc.y + 'px';
    appEl.appendChild(d);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 460);
  }

  function bumpMoney() {
    elMoney.classList.remove('bump');
    void elMoney.offsetWidth;
    elMoney.classList.add('bump');
  }

  /** @param small 낱글자처럼 잦은 지급은 작고 옅게 */
  function floatMoney(x, y, amount, small) {
    if (!G.state.opt.fx && small) return;
    var d = document.createElement('div');
    d.className = 'float-money' + (small ? ' small' : '');
    var neg = amount < 0;
    d.textContent = (neg ? '-' : '+') + U.num(Math.abs(amount));   // 단위 없이 숫자만
    if (neg) d.style.color = '#b4544a';
    /* 놀이영역 로컬 좌표에 그대로 둔다 — #app scale 변환을 타면 위치가 어긋난다 */
    d.style.left = x + 'px';
    d.style.top = (y - 20) + 'px';
    playEl.appendChild(d);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 1150);
    if (!neg && !small) bumpMoney();
  }

  var toastQ = 0;
  function toast(html) {
    if (toastQ > 3) return;
    toastQ++;
    var t = document.createElement('div');
    t.className = 'toast';
    t.innerHTML = html;
    elToasts.appendChild(t);
    setTimeout(function () { t.classList.add('out'); }, 2400);
    setTimeout(function () {
      if (t.parentNode) t.parentNode.removeChild(t);
      toastQ--;
    }, 2750);
  }

  /* ------------------------------------------------------------------
     팝오버
     ------------------------------------------------------------------ */
  function openSpawnPop() {
    closePopovers();
    elSpawnPop.classList.remove('hidden');
    elGauge.classList.add('tipoff');     // 창이 떴으면 말풍선까지 겹칠 필요 없다
    renderSpawnPop();
  }

  /* 여기 적는 초는 SPAWN_STEPS 값이 아니라 실제로 기다리는 시간이다 —
     TIME 을 팔았거나 CLOCK 을 세워 두었으면 그만큼 이미 짧아져 있다.
     표에 적힌 값과 게이지가 어긋나 보이는 쪽이 훨씬 헷갈린다 */
  function secs(v) { return (Math.round(v * 10) / 10) + '초'; }

  function renderSpawnPop() {
    var lv = G.state.spawnLevel;
    var cut = C.SPAWN_STEPS[lv] - G.game.spawnInterval();
    var cur = G.game.spawnInterval();
    var isMax = lv >= C.SPAWN_STEPS.length - 1;
    document.getElementById('popCur').textContent = secs(cur);
    var btn = document.getElementById('popBuy');
    if (isMax) {
      document.getElementById('popFrom').textContent = secs(cur);
      document.getElementById('popTo').textContent = '최소';
      document.getElementById('popCost').textContent = '—';
      btn.disabled = true;
      btn.textContent = '더 줄일 수 없음';
    } else {
      var next = Math.max(C.SPAWN_FLOOR, C.SPAWN_STEPS[lv + 1] - cut);
      var cost = C.SPAWN_COSTS[lv];
      document.getElementById('popFrom').textContent = secs(cur);
      document.getElementById('popTo').textContent = secs(next);
      document.getElementById('popCost').textContent = U.money(cost);
      btn.disabled = G.state.money < cost;
      btn.textContent = '단축';
    }
  }

  /* ------------------------------------------------------------------
     힌트권 구매 — 도감 머리글 바로 아래
     ------------------------------------------------------------------ */
  function buildTicketButtons() {
    var html = '';
    for (var i = 0; i < C.TICKET_PACKS.length; i++) {
      html += '<button class="tk-b" data-n="' + C.TICKET_PACKS[i] + '">' +
        '<b>' + C.TICKET_PACKS[i] + '장 사기</b><span></span></button>';
    }
    elTicketBuys.innerHTML = html;
    var bs = elTicketBuys.querySelectorAll('.tk-b');
    for (var k = 0; k < bs.length; k++) {
      bs[k].addEventListener('click', function (ev) {
        ev.stopPropagation();
        buyTickets(+this.dataset.n);
      });
    }
  }

  function toggleCodexShop() {
    if (elCodexShop.classList.contains('hidden')) {
      toggleCodex(true);
      elCodexShop.classList.remove('hidden');
      renderCodexShop();
    } else {
      elCodexShop.classList.add('hidden');
    }
  }

  function renderCodexShop() {
    if (!elCodexShop || elCodexShop.classList.contains('hidden')) return;
    var stepEl = elCodexShop.querySelector('.tk-step');
    if (stepEl) stepEl.textContent = U.money(C.TICKET_STEP);
    var bs = elTicketBuys.querySelectorAll('.tk-b');
    for (var i = 0; i < bs.length; i++) {
      var n = +bs[i].dataset.n, cost = G.ticketPack(n);
      bs[i].querySelector('span').textContent = U.money(cost);
      bs[i].disabled = G.state.money < cost;
    }
  }

  function buyTickets(n) {
    var cost = G.ticketPack(n);
    if (!G.board.spend(cost)) { toast('돈이 부족하다'); return; }
    G.state.tickets += n;
    G.state.ticketsBought += n;
    renderCodexShop();
    renderCodex();
  }

  /* ------------------------------------------------------------------
     통계 — 재화를 누르면 열린다
     ------------------------------------------------------------------ */
  function openStatsPop() {
    closePopovers();
    elStatsPop.classList.remove('hidden');
    elMoney.classList.add('tipoff');
    renderStatsPop();
  }

  function renderStatsPop() {
    if (!elStatsPop || elStatsPop.classList.contains('hidden')) return;
    var perMin = Math.round(G.board.payRate() * (60 / C.PAY_PERIOD));
    elStatsPop.querySelector('.st-play').textContent = U.playTime(G.state.playTime || 0);
    elStatsPop.querySelector('.st-rate').textContent = U.money(perMin);
    elStatsPop.querySelector('.st-total').textContent = U.money(G.state.totalEarned || 0);
    elStatsPop.querySelector('.st-spent').textContent = U.money(G.state.totalSpent || 0);

    var words = G.board.words().slice();
    words.sort(function (a, b) { return b.rate() - a.rate(); });
    var html = '', shown = 0, i, e, r;
    for (i = 0; i < words.length && shown < 1; i++) {
      e = words[i];
      r = e.rate();
      if (!(r > 0)) continue;
      html += '<div class="st-top">' +
        '<b style="color:' + (e.def.color.fg || '') + '">' + e.text + '</b>' +
        '<span>' + U.money(Math.round(r * (60 / C.PAY_PERIOD))) + '/분</span></div>';
      shown++;
    }
    if (!html) html = '<div class="st-empty">아직 버는 단어가 없다</div>';
    elStatsPop.querySelector('.st-tops').innerHTML = html;
  }

  /** 단어를 더블클릭하면 그 단어의 뜻을 보여준다 */
  function showWordPop(ent, cx, cy) {
    closePopovers();
    var d = ent.def;
    var word = ent.text;

    var lv = (ent.data && ent.data.up) || 0;
    elWordPop.querySelector('.wp-name').textContent =
      word + (lv ? ' ' + new Array(lv + 1).join('★') : '');
    elWordPop.querySelector('.wp-name').style.color = d.color.fg;

    popEnt = ent;
    renderPayLine();

    var posEl = elWordPop.querySelector('.wp-pos');
    var baseEl = elWordPop.querySelector('.wp-base');
    var koEl = elWordPop.querySelector('.wp-ko');
    var glossEl = elWordPop.querySelector('.wp-gloss');
    posEl.textContent = '';
    baseEl.textContent = '';
    koEl.textContent = '';
    glossEl.textContent = '뜻을 불러오는 중…';
    glossEl.classList.add('loading');

    var token = ++popToken;
    G.defs.get(word, function (info) {
      if (token !== popToken) return;            // 그 사이 다른 걸 열었다
      glossEl.classList.remove('loading');
      if (!info) {
        glossEl.textContent = '뜻 정보가 없는 단어입니다.';
        return;
      }
      posEl.textContent = info.posKo;
      baseEl.textContent = info.base ? (info.base + ' 의 변화형') : '';
      /* 한글 자료가 없는 단어가 3분의 1쯤 된다. 그 자리를 비워 두면
         화면이 고장난 것처럼 보이므로, 없다고 적어 두고 영어 뜻으로 넘긴다 */
      var ko = G.defs.koText(info);
      koEl.textContent = ko || '한글 뜻 없음';
      koEl.classList.toggle('none', !ko);
      glossEl.textContent = info.gloss;
    });

    var br = elWordPop.querySelector('.wp-break');
    br.onclick = function (ev) {
      ev.stopPropagation();
      if (G.board.get(ent.id)) G.board.explode(ent);
      closePopovers();
    };

    /* BOX — 기본 벌이 없음. 넣은 글자 수와 쌓인 돈만 보여 준다.
       BANK 금고는 만기를 기다리지 않고 원금만 당장 찾을 수 있다. */
    var claim = elWordPop.querySelector('.wp-claim');
    var claimN = 0, claimKind = '';
    if (ent.text === 'BANK') {
      claimN = Math.round(G.state.vault || 0);
      if (claimN > 0) claimKind = 'bank';
    }
    if (ent.text === 'DICE') claimKind = 'dice';

    /* 주사위 면은 주사위일 때만 꺼내 놓는다 */
    elDie.classList.toggle('hidden', claimKind !== 'dice');
    elDie.classList.remove('rolling', 'settled');
    if (claimKind === 'dice') showDie(ent.data.lastPip || 0);

    if (claimKind === 'bank') {
      claim.classList.remove('hidden');
      claim.disabled = false;
      claim.textContent = '찾기 ' + U.money(claimN);
      claim.onclick = function (ev) {
        ev.stopPropagation();
        if (!G.board.get(ent.id)) { closePopovers(); return; }
        var pay = G.behaviors.claimVault(ent);
        if (pay > 0) G.ui.toast('금고에서 <b>' + U.money(pay) + '</b> 을 찾았다 · 이자는 만기까지');
        closePopovers();
      };
    } else if (claimKind === 'dice') {
      /* 금고를 찾는 것과 달리 창을 닫지 않는다 — 구르는 것을 보는 것이
         이 단어의 전부라, 눈금이 멎는 자리까지는 보여 주어야 한다 */
      claim.classList.remove('hidden');
      syncDiceBtn(ent);
      claim.onclick = function (ev) {
        ev.stopPropagation();
        if (!G.board.get(ent.id) || rolling) return;
        rollDieAnim(ent);
      };
    } else {
      claim.classList.add('hidden');
      claim.disabled = false;
      claim.onclick = null;
    }

    elWordPop.classList.remove('hidden');
    var w = elWordPop.offsetWidth, h = elWordPop.offsetHeight;
    var s = U.appScale();
    var aw = window.innerWidth / s, ah = window.innerHeight / s;
    var p = U.screenToApp(cx, cy);
    elWordPop.style.left = U.clamp(p.x - w / 2, 8, aw - w - 8) + 'px';
    elWordPop.style.top = U.clamp(p.y + 22, 8, ah - h - 8) + 'px';
  }
  /* ------------------------------------------------------------------
     주사위 — 패널 안에서 굴린다.
     점 아홉 자리 중 눈금마다 쓰는 자리가 정해져 있다 (가운데는 홀수에만).
     ------------------------------------------------------------------ */
  var DIE_PIPS = {
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8]
  };
  var rolling = false;

  function showDie(pip) {
    var on = DIE_PIPS[pip] || [];
    var dots = elDie.children;
    for (var i = 0; i < dots.length; i++) {
      dots[i].classList.toggle('on', on.indexOf(i) >= 0);
    }
  }

  /** 버튼 글씨를 지금 상태에 맞춘다 — 차례가 아니면 남은 시간을 적는다 */
  function syncDiceBtn(ent) {
    var claim = elWordPop.querySelector('.wp-claim');
    if (!claim || rolling) return;
    if (ent.data.ready) {
      claim.disabled = false;
      claim.textContent = '굴리기';
    } else {
      claim.disabled = true;
      var left = Math.max(0, C.PAY_PERIOD - (ent.data.rollT || 0));
      claim.textContent = '다음 차례까지 ' + Math.ceil(left) + '초';
    }
  }

  /** 눈금을 돌리다 멎게 한다. 결과는 구르기 전에 이미 정해져 있다 */
  function rollDieAnim(ent) {
    var r = G.rollDice(ent);
    if (!r) return;
    rolling = true;
    var claim = elWordPop.querySelector('.wp-claim');
    claim.disabled = true;
    claim.textContent = '구르는 중';
    elDie.classList.remove('settled');
    elDie.classList.add('rolling');

    var ticks = 0;
    var spin = setInterval(function () {
      showDie(1 + Math.floor(Math.random() * C.DICE_FACES));
      if (++ticks >= 11) {
        clearInterval(spin);
        elDie.classList.remove('rolling');
        elDie.classList.add('settled');
        showDie(r.pip);
        rolling = false;
        ent.data.lastPip = r.pip;
        toast('주사위 <b>' + r.pip + '</b> · <b>' + U.money(r.gain) + '</b>');
        if (popEnt === ent) syncDiceBtn(ent);
      }
    }, 62);
  }

  var popToken = 0;
  var popEnt = null;

  /**
   * 벌이 줄 — 지금 이 자리에서 실제로 들어오는 값을 그대로 적는다.
   * 곁에 SUN 이 서면 "16초마다", MOON 이 서면 액수 쪽이 움직인다.
   * 예전에는 그런 단어에 문장 한 줄을 대신 띄웠는데, 정작 궁금한 것은
   * 지금 얼마를 버느냐이므로 숫자를 살려 두고 살아 움직이게 했다.
   */
  function renderPayLine() {
    if (!popEnt) return;
    if (!G.board.get(popEnt.id)) { closePopovers(); return; }

    /* 주사위는 버튼에 남은 시간이 적혀 있어 매 프레임 고쳐 써야 한다 */
    if (popEnt.text === 'DICE') syncDiceBtn(popEnt);

    /* BOX 는 기본 벌이가 없다 — 넣은 글자 수와 쌓인 돈만 */
    if (popEnt.text === 'BOX') {
      var n = ((popEnt.data && popEnt.data.kept) || '').length;
      var slots = G.behaviors.boxSlots(popEnt);
      var stored = Math.round((popEnt.data && popEnt.data.stored) || 0);
      elWordPop.querySelector('.wp-pay').textContent =
        n + '/' + slots + '개 · ' + U.money(stored) + ' 쌓임';
      return;
    }

    var sec = Math.max(1, Math.round(C.PAY_PERIOD / popEnt.haste()));
    var v = popEnt.income();
    /* 실제로 넣어 주는 액수와 같은 식으로 반올림한다 (entity.update) */
    var line = sec + '초마다 ' + U.money(v > 0 ? Math.max(1, Math.round(v)) : 0);
    var worth = popEnt.data && popEnt.data.worth;
    if (worth) line += ' · 값 ' + U.pct(worth);
    elWordPop.querySelector('.wp-pay').textContent = line;
  }

  function closePopovers() {
    popEnt = null;
    elSpawnPop.classList.add('hidden');
    elWordPop.classList.add('hidden');
    elStatsPop.classList.add('hidden');
    elCodexShop.classList.add('hidden');
    elGauge.classList.remove('tipoff');
    elMoney.classList.remove('tipoff');
  }

  /* ------------------------------------------------------------------
     확장 칩
     ------------------------------------------------------------------ */
  var BAND = 52;      // 놀이영역 경계에서 이만큼 안/밖까지가 반응 범위
  var CHIP_GAP = 12;  // 놀이영역 테두리와 칩 사이의 여백

  /** 보드(놀이영역) 가장자리 근처에서만 확장 칩을 보여준다 (드래그 중에는 방해하지 않는다) */
  function onPointerMove(ev) {
    if (G.game.paused || G.drag.current || cdOn || skOn) { hideChip(); return; }
    if (ev.target && ev.target.closest &&
      ev.target.closest('#gauge,#money,#codexTab,#codex,#skinTab,#skins,#pauseBtn,.pop,.token')) {
      hideChip(); return;
    }
    var r = playEl.getBoundingClientRect();
    var x = ev.clientX, y = ev.clientY;
    var s = U.appScale();

    /* 경계에서 너무 멀면(안쪽 깊숙이든 바깥이든) 보여주지 않는다 */
    if (x < r.left - BAND || x > r.right + BAND ||
      y < r.top - BAND || y > r.bottom + BAND) { hideChip(); return; }

    var cand = [
      { e: 'left', d: Math.abs(x - r.left) },
      { e: 'right', d: Math.abs(r.right - x) },
      { e: 'top', d: Math.abs(y - r.top) },
      { e: 'bottom', d: Math.abs(r.bottom - y) }
    ];
    var best = cand[0];
    for (var i = 1; i < cand.length; i++) if (cand[i].d < best.d) best = cand[i];
    if (best.d > BAND) { hideChip(); return; }

    chipEdge = best.e;
    updateChip();       // 글자 수가 바뀌면 칩 폭도 바뀌므로 재기 전에 먼저 채운다

    /* 칩은 반드시 놀이영역 **바깥**에 통째로 놓는다.
       좌표는 #app 레이아웃 기준 (모바일 scale 보정). */
    var hw = (elChip.offsetWidth || 96) / 2 + CHIP_GAP;
    var hh = (elChip.offsetHeight || 30) / 2 + CHIP_GAP;
    var aw = window.innerWidth / s, ah = window.innerHeight / s;
    var rA = {
      left: r.left / s, right: r.right / s,
      top: r.top / s, bottom: r.bottom / s
    };
    var xA = x / s, yA = y / s;

    var cx, cy;
    if (best.e === 'top') { cx = xA; cy = rA.top - hh; }
    else if (best.e === 'bottom') { cx = xA; cy = rA.bottom + hh; }
    else if (best.e === 'left') { cx = rA.left - hw; cy = yA; }
    else { cx = rA.right + hw; cy = yA; }

    /* 화면 밖으로 나가지 않게 하되, 그러다 판 위로 되밀리지는 않게 */
    cx = U.clamp(cx, hw, Math.max(hw, aw - hw));
    cy = U.clamp(cy, hh, Math.max(hh, ah - hh));
    if (best.e === 'top') cy = Math.min(cy, rA.top - hh);
    else if (best.e === 'bottom') cy = Math.max(cy, rA.bottom + hh);
    else if (best.e === 'left') cx = Math.min(cx, rA.left - hw);
    else cx = Math.max(cx, rA.right + hw);

    elChip.style.left = Math.round(cx) + 'px';
    elChip.style.top = Math.round(cy) + 'px';
    elChip.classList.add('show');
  }

  function updateChip() {
    var c = G.board.expandCost();
    if (c === null) {
      elChip.classList.add('max');
      elChip.querySelector('.chip-t').textContent = '최대 크기';
      elChip.querySelector('.chip-c').textContent = '';
      return;
    }
    elChip.classList.remove('max');
    elChip.querySelector('.chip-t').textContent = '확장';
    elChip.querySelector('.chip-c').textContent = U.money(c);
    elChip.classList.toggle('poor', G.state.money < c);
  }

  function hideChip() {
    chipEdge = null;
    elChip.classList.remove('show');
  }

  function flashChip() {
    elChip.animate(
      [{ transform: 'translate(-50%,-50%) scale(1)' },
      { transform: 'translate(-50%,-50%) scale(.93)' },
      { transform: 'translate(-50%,-50%) scale(1)' }],
      { duration: 220 }
    );
  }

  /* ------------------------------------------------------------------
     도감
     ------------------------------------------------------------------ */
  function toggleCodex(open) {
    if (open === undefined) open = !elCodex.classList.contains('open');
    if (open) toggleSkins(false);
    elCodex.classList.toggle('open', open);
    elCodexTab.classList.toggle('open', open);
    if (open) renderCodex();
    else elCodexShop.classList.add('hidden');
  }

  /* 손잡이 드래그 — 서랍이 손가락을 그대로 따라온다 */
  var cdW = 0, cdFrom = 0, cdX = 0, cdOpen = false, cdOn = false, cdMoved = false;

  function onCodexGrab(ev) {
    ev.stopPropagation();
    ev.preventDefault();
    cdOpen = elCodex.classList.contains('open');
    cdW = elCodex.offsetWidth;
    cdFrom = ev.clientX;
    cdX = cdOpen ? cdW : 0;
    cdOn = true;
    cdMoved = false;
    if (!cdOpen) renderCodex();          // 열리기 전에 내용을 채워 둔다
    if (elCodexTab.setPointerCapture) elCodexTab.setPointerCapture(ev.pointerId);
    elCodex.classList.add('dragging');
    elCodexTab.classList.add('dragging');
  }

  function onCodexDrag(ev) {
    if (!cdOn) return;
    var d = (ev.clientX - cdFrom) / U.appScale();
    if (Math.abs(d) > 3) cdMoved = true;
    cdX = U.clamp((cdOpen ? cdW : 0) + d, 0, cdW);
    elCodex.style.transform = 'translateX(calc(-100% + ' + cdX.toFixed(1) + 'px))';
    elCodexTab.style.transform = 'translate(' + cdX.toFixed(1) + 'px,-50%)';
  }

  function endCodexDrag(ev) {
    if (!cdOn) return;
    cdOn = false;
    try {
      if (ev && ev.pointerId != null && elCodexTab.releasePointerCapture) {
        elCodexTab.releasePointerCapture(ev.pointerId);
      }
    } catch (err) { }
    elCodex.classList.remove('dragging');
    elCodexTab.classList.remove('dragging');
    elCodex.style.transform = '';
    elCodexTab.style.transform = '';
    /* 끌지 않고 눌렀다 떼면 그냥 토글, 끌었다면 놓은 위치로 결정한다 */
    toggleCodex(cdMoved ? (cdX > cdW * (cdOpen ? 0.65 : 0.28)) : !cdOpen);
  }

  /* ------------------------------------------------------------------
     스킨 (우측 서랍)
     ------------------------------------------------------------------ */
  function toggleSkins(open) {
    if (!elSkins) return;
    if (open === undefined) open = !elSkins.classList.contains('open');
    if (open) toggleCodex(false);
    elSkins.classList.toggle('open', open);
    elSkinTab.classList.toggle('open', open);
    if (open) renderSkins();
  }

  var skW = 0, skFrom = 0, skX = 0, skOpen = false, skOn = false, skMoved = false;

  function onSkinGrab(ev) {
    ev.stopPropagation();
    ev.preventDefault();
    skOpen = elSkins.classList.contains('open');
    skW = elSkins.offsetWidth;
    skFrom = ev.clientX;
    skX = skOpen ? skW : 0;
    skOn = true;
    skMoved = false;
    if (!skOpen) renderSkins();
    if (elSkinTab.setPointerCapture) elSkinTab.setPointerCapture(ev.pointerId);
    elSkins.classList.add('dragging');
    elSkinTab.classList.add('dragging');
  }

  function onSkinDrag(ev) {
    if (!skOn) return;
    /* 오른쪽 서랍: 왼쪽으로 끌수록 열림 */
    var d = (skFrom - ev.clientX) / U.appScale();
    if (Math.abs(d) > 3) skMoved = true;
    skX = U.clamp((skOpen ? skW : 0) + d, 0, skW);
    elSkins.style.transform = 'translateX(calc(100% - ' + skX.toFixed(1) + 'px))';
    elSkinTab.style.transform = 'translate(' + (-skX).toFixed(1) + 'px,-50%)';
  }

  function endSkinDrag(ev) {
    if (!skOn) return;
    skOn = false;
    try {
      if (ev && ev.pointerId != null && elSkinTab.releasePointerCapture) {
        elSkinTab.releasePointerCapture(ev.pointerId);
      }
    } catch (err) { }
    elSkins.classList.remove('dragging');
    elSkinTab.classList.remove('dragging');
    elSkins.style.transform = '';
    elSkinTab.style.transform = '';
    toggleSkins(skMoved ? (skX > skW * (skOpen ? 0.65 : 0.28)) : !skOpen);
  }

  function renderSkins() {
    if (!elSkinsList || !G.skin) return;
    G.skin.ensureState();
    var list = G.SKINS || [];
    var ownedN = 0;
    var html = '';
    var cur = G.state.skinId || 'plain';
    for (var i = 0; i < list.length; i++) {
      var sk = list[i];
      var got = G.skin.owned(sk.id);
      if (got) ownedN++;
      var on = cur === sk.id;
      var poor = !got && sk.cost > 0 && G.state.money < sk.cost;
      html += '<div class="sk' + (got ? '' : ' locked') + (on ? ' active' : '') +
        (poor ? ' poor' : '') + '" data-id="' + sk.id + '">';
      html += '<div class="sk-preview sk-preview-' + sk.id + '"></div>';
      html += '<div class="sk-mid"><div class="n">' + sk.name + '</div>';
      html += '<div class="d">' + sk.desc + '</div></div>';
      if (on) html += '<div class="sk-act">사용 중</div>';
      else if (got) html += '<div class="sk-act">선택</div>';
      else if (sk.cost <= 0) html += '<div class="sk-act">무료</div>';
      else html += '<div class="sk-act">' + sk.cost + 'w</div>';
      html += '</div>';
    }
    elSkinsList.innerHTML = html;
    if (elSkinsCount) elSkinsCount.textContent = ownedN + ' / ' + list.length;
  }

  function onSkinClick(ev) {
    var row = ev.target.closest && ev.target.closest('.sk');
    if (!row) return;
    ev.stopPropagation();
    var sid = row.getAttribute('data-id');
    if (!sid || !G.skin) return;
    if (G.skin.owned(sid)) {
      if (G.skin.select(sid)) {
        toast(G.skin.catalog().filter(function (s) { return s.id === sid; })[0].name + ' 스킨');
        renderSkins();
        G.save.write();
      }
      return;
    }
    var sk = null;
    var cat = G.SKINS;
    for (var i = 0; i < cat.length; i++) if (cat[i].id === sid) sk = cat[i];
    if (!sk) return;
    if (G.state.money < sk.cost) {
      toast((sk.cost - Math.floor(G.state.money)) + 'w 더 필요하다');
      renderSkins();
      return;
    }
    if (G.skin.buy(sid)) {
      toast(sk.name + ' 스킨을 샀다');
      renderSkins();
      G.save.write();
    }
  }

  /* 설명 안에 나오는 다른 능력 단어 이름은, 아직 못 찾았다면 가려 준다.
     앞뒤가 한글이나 공백이라 \b 로 정확히 그 단어일 때만 잡힌다. */
  var WORD_RE = (function () {
    var ids = G.WORDS.map(function (w) { return w.id; })
      .sort(function (a, b) { return b.length - a.length; });
    return new RegExp('\\b(' + ids.join('|') + ')\\b', 'g');
  })();

  function maskUnknown(text) {
    if (G.TEST_UNLOCK_ALL) return text;
    return text.replace(WORD_RE, function (id) {
      return G.state.discovered[id] ? id : '<i class="q">???</i>';
    });
  }

  function renderCodex() {
    if (!elCodexList) return;
    var found = 0, html = '';

    /* 묶음(생물·무생물·개념)마다 머리글을 하나 세우고 그 아래에 칸을 늘어놓는다.
       한 줄로 서른일곱 칸이 이어지면 어디까지 훑었는지 알 수 없다.
       머리글에는 그 묶음에서 몇 개를 찾았는지만 적는다 — 묶음 자체는 잠긴 칸에도
       보이지만, 어느 단어가 어느 묶음인지는 그 칸 자리로 이미 드러나 있다. */
    G.GROUPS.forEach(function (gname) {
      var mates = G.WORDS.filter(function (w) { return w.group === gname; });
      if (!mates.length) return;
      var gotN = 0;
      mates.forEach(function (w) {
        if (G.TEST_UNLOCK_ALL || G.state.discovered[w.id]) gotN++;
      });
      /* 머리글과 그 아래 칸들을 한 덩어리로 감싼다 — 묶음 색을 여기 한 번만
         걸어 두면 안쪽 칸들이 전부 물려받는다 */
      var gc = (G.GROUP_COLOR || {})[gname] || {};
      html += '<div class="cx-sec" style="--g:' + (gc.fg || 'var(--ink-3)') +
        ';--g-soft:' + (gc.soft || 'rgba(44,42,39,.08)') +
        ';--g-bg:' + (gc.bg || '#faf8f4') +
        ';--g-line:' + (gc.line || 'rgba(44,42,39,.10)') +
        ';--g-hov:' + (gc.hovBg || '#f2f0ec') +
        ';--g-act:' + (gc.actBg || '#ebe8e2') + '">';
      html += '<div class="cx-g">' +
        '<span class="cx-gn">' + gname + '</span>' +
        '<span class="cx-gc">' + gotN + ' / ' + mates.length + '</span></div>';

      mates.forEach(function (w, wi) {
      /* 아래 칸이 위 칸을 덮는다 — 맨 위 카드가 바닥에 깔리고 그 위로
         차곡차곡 포개지는, 손에 쥔 카드를 펼쳐 놓은 모양 */
      var z = wi + 1;
      var got = G.TEST_UNLOCK_ALL || !!G.state.discovered[w.id];
      if (got) found++;
      var hint = G.state.hints[w.id] || 0;
      /* 잠긴 칸은 칸 자체가 버튼이다 — 누르면 다음 단계가 바로 열린다 */
      var open = !got && G.hintTickets(hint) > 0;
      /* 찾은 칸도 누를 수 있다 — 누르면 설명이 수치까지 적힌 쪽으로 바뀐다 */
      var deep = got && !!G.DETAIL[w.id];
      var on = deep && !!cxDeep[w.id];
      html += '<div class="cx' + (got ? '' : ' locked') + (open ? ' askable' : '') +
        (deep ? ' deepable' : '') + (on ? ' deep' : '') +
        (open || deep ? '" data-w="' + w.id : '') + '" style="z-index:' + z + '">';
      html += '<div class="dot" style="--c:' + (got ? w.color.fg : '') + '"></div>';
      html += '<div class="mid">';
      if (got) {
        html += '<div class="n">' + w.id + '</div>';
        html += '<div class="k">' + w.kind + '</div>';
        html += '<div class="d">' +
          maskUnknown(on ? G.DETAIL[w.id] : w.desc) + '</div>';
      } else {
        /* 3단계에서는 앞에서부터 여러 글자가, 1단계에서는 첫 글자만 드러난다.
           드러난 글자는 진하게 — 물음표에 섞여 회색이면 어디까지 열렸는지 안 보인다 */
        var shown = hint >= 3 ? G.hintReveal(w.id.length) : (hint >= 1 ? 1 : 0);
        var mask = '';
        for (var i = 0; i < w.id.length; i++) {
          mask += i < shown ? '<b>' + w.id[i] + '</b>' : '?';
        }
        html += '<div class="n">' + mask + '</div>';
        /* 갈래는 찾아야 보인다 — 묶음 머리글만으로도 이미 크게 좁혀 주고 있어서,
           여기까지 1장에 내주면 힌트가 너무 싸진다 */
        html += '<div class="k">' + w.id.length + ' 글자</div>';
        if (hint >= 2) html += '<div class="d">' + maskUnknown(w.hint) + '</div>';
      }
      html += '</div>';
      /* 값은 줄 오른쪽 끝에 하나만 세워 둔다.
         이름 아래에 한 줄을 더 깔면 서른일곱 칸이 전부 세 줄이 되어 목록이 뭉개진다. */
      if (!got) {
        var need = G.hintTickets(hint);
        if (need) {
          html += '<div class="ask' + (G.state.tickets >= need ? '' : ' poor') + '">' +
            need + '<em>장</em></div>';
        }
      }
      html += '</div>';
      });
      html += '</div>';          /* .cx-sec */
    });
    elCodexList.innerHTML = html;
    elCodexCount.textContent = found + ' / ' + G.WORDS.length;

    var made = Object.keys(G.state.madeWords || {}).length;
    elCodexFoot.innerHTML = made
      ? '그 밖에 만들어 본 단어 <b>' + made + '</b>개 · 사전에 있는 단어라면 무엇이든 만들 수 있다'
      : '보드에서 글자를 끌어다 붙이면 단어가 됩니다.';

    elCodexTickets.querySelector('.ct-n').textContent = G.state.tickets;
    elCodexTickets.classList.toggle('empty', !G.state.tickets);

    var rows = elCodexList.querySelectorAll('.cx[data-w]');
    for (var b = 0; b < rows.length; b++) {
      rows[b].addEventListener('click', function (ev) {
        ev.stopPropagation();
        var id = this.dataset.w;
        if (this.classList.contains('askable')) { spendHint(id); return; }
        cxDeep[id] = !cxDeep[id];
        renderCodex();
      });
    }
  }

  /* 도감에서 수치까지 펼쳐 둔 칸. 여러 칸을 같이 펼쳐 두고 견줄 수 있게 둔다 */
  var cxDeep = {};

  /** 도감 칸을 누르면 다음 단계가 바로 열린다 — 확인 절차를 두지 않는다 */
  function spendHint(id) {
    var lv = G.state.hints[id] || 0;
    var need = G.hintTickets(lv);
    if (!need) return;
    if (G.state.tickets < need) {
      toast('힌트권이 ' + (need - G.state.tickets) + '장 모자라다');
      if (elCodexShop.classList.contains('hidden')) toggleCodexShop();
      else renderCodexShop();
      return;
    }
    G.state.tickets -= need;
    G.state.hints[id] = lv + 1;
    renderCodex();
  }

  function hideIntro() { }

  function showIntro() {
    showTutorial(false);
  }

  var TUT_STEPS = [
    {
      title: '게이지와 보드',
      body: '위 막대는 다음 글자까지 남은 시간입니다. 왼쪽 숫자가 보드 정원이고, 꽉 차면 새 글자는 오지 않습니다.\n\n글자를 끌어 붙이면 단어가 됩니다. 게이지를 눌러 간격을 줄이고, 가장자리에서 보드를 넓히면 정원도 함께 늘어납니다.',
      stage: function () {
        return '' +
          '<div class="tut-demo">' +
            '<div class="tut-mini-gauge">' +
              '<div class="tut-g-count"><b>8</b><span>/20</span></div>' +
              '<div class="tut-g-bar"><i style="width:42%"></i></div>' +
              '<div class="tut-g-text">다음 글자 35초</div>' +
            '</div>' +
            '<div class="tut-mini-play">' +
              '<span class="tut-ch">T</span>' +
              '<span class="tut-ch">E</span>' +
              '<span class="tut-ch">A</span>' +
              '<span class="tut-join">→</span>' +
              '<span class="tut-word">TEA</span>' +
            '</div>' +
            '<div class="tut-up-row">' +
              '<span class="tut-up-chip">생성 단축</span>' +
              '<span class="tut-up-chip">보드 확장</span>' +
            '</div>' +
          '</div>';
      }
    },
    {
      title: '돈',
      body: '오른쪽 위가 지금 가진 w입니다. 보드에 둔 글자와 단어가 20초마다 한 번 법니다.\n\n낱글자는 1w. 3글자 이상 단어는 기본 4w에서, 글자가 하나 늘 때마다 두 배가 됩니다.',
      stage: function () {
        return '' +
          '<div class="tut-demo tut-demo-money">' +
            '<div class="tut-money"><b class="tut-mv">128</b><span class="tut-mu">w</span></div>' +
            '<div class="tut-float">+8w</div>' +
            '<div class="tut-money-hint">20초마다 들어옵니다</div>' +
          '</div>';
      }
    },
    {
      title: '특별 단어',
      body: '영어 사전에 있는 단어라면 거의 다 만들 수 있습니다. 그중 일부만 색이 있고, 저마다 다른 능력을 가집니다.\n\n힌트는 도감에서 살 수 있고, 잘못 붙인 글자는 더블클릭으로 다시 뗄 수 있습니다.',
      stage: function () {
        return '' +
          '<div class="tut-demo tut-demo-special">' +
            '<div class="tut-cloud">' +
              '<span class="tut-mystery">???</span>' +
            '</div>' +
          '</div>';
      }
    }
  ];

  function setTutStep(i) {
    if (i < 0) i = 0;
    if (i > 2) i = 2;
    tutStep = i;
    var step = TUT_STEPS[i];
    var stage = document.getElementById('tutStage');
    var title = document.getElementById('tutTitle');
    var body = document.getElementById('tutBody');
    var prev = document.getElementById('tutPrev');
    var next = document.getElementById('tutNext');
    var dots = document.getElementById('tutDots');
    if (stage) stage.innerHTML = step.stage();
    if (title) title.textContent = step.title;
    if (body) body.textContent = step.body;
    if (prev) prev.disabled = i === 0;
    if (next) next.textContent = i >= 2 ? (tutFromSettings ? '닫기' : '시작하기') : '다음';
    if (dots) {
      var kids = dots.querySelectorAll('i');
      for (var d = 0; d < kids.length; d++) {
        kids[d].classList.toggle('on', d === i);
      }
    }
  }

  function showTutorial(fromSettings) {
    if (!elTutVeil) return;
    tutFromSettings = !!fromSettings;
    tutOpen = true;
    closePopovers();
    if (elIdleVeil) elIdleVeil.classList.add('hidden');
    if (!G.game.paused) G.game.setPaused(true);
    elPauseVeil.classList.add('hidden');
    setTutStep(0);
    elTutVeil.classList.remove('hidden');
  }

  function hideTutorial() {
    if (!elTutVeil) return;
    elTutVeil.classList.add('hidden');
    tutOpen = false;
    G.state.tutorialDone = true;
    G.state.introDone = true;
    G.save.write();
    if (tutFromSettings) {
      elPauseVeil.classList.remove('hidden');
    } else {
      G.game.setPaused(false);
    }
  }

  function setPausedUI(p) {
    if (tutOpen) {
      elPauseVeil.classList.add('hidden');
      return;
    }
    elPauseVeil.classList.toggle('hidden', !p);
  }

  function setIdleUI(on) {
    if (elIdleVeil) elIdleVeil.classList.toggle('hidden', !on || tutOpen);
  }

  /**
   * PEN 을 버렸을 때 — 원하는 알파벳 하나를 고른다.
   * Esc/취소면 펜을 보드에 되돌려 준다 (자리가 있을 때).
   */
  function buildPenKeys() {
    var box = document.getElementById('penKeys');
    if (!box || box.childNodes.length) return;
    for (var i = 0; i < 26; i++) {
      var ch = String.fromCharCode(65 + i);
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'pen-key';
      b.textContent = ch;
      b.setAttribute('data-ch', ch);
      b.addEventListener('click', function (ev) {
        ev.preventDefault();
        pickPenLetter(this.getAttribute('data-ch'));
      });
      box.appendChild(b);
    }
  }

  function openPenPick() {
    if (!elPenVeil) return;
    penPicking = true;
    closePopovers();
    elPenVeil.classList.remove('hidden');
  }

  function closePenPick() {
    penPicking = false;
    if (elPenVeil) elPenVeil.classList.add('hidden');
  }

  /** 유령 penPicking 만 지운다 (PEN 환불 없음 — revive 안전망) */
  function forceClosePen() {
    if (!penPicking) return;
    penPicking = false;
    if (elPenVeil) elPenVeil.classList.add('hidden');
  }

  function cancelPenPick() {
    if (!penPicking) return;
    closePenPick();
    if (G.board.count() < G.maxEntities()) {
      G.board.makeWord('PEN', playEl.clientWidth / 2, playEl.clientHeight / 2);
      toast('<b>PEN</b> 을 되돌렸다');
      return;
    }
    toast('자리가 없어 <b>PEN</b> 을 되돌리지 못했다');
  }

  function pickPenLetter(ch) {
    if (!penPicking) return;
    ch = (ch || '').toUpperCase();
    if (!/^[A-Z]$/.test(ch)) return;
    if (G.board.count() >= G.maxEntities()) {
      toast('보드가 가득 차 있다');
      return;
    }
    closePenPick();
    var L = G.board.spawnLetter(ch);
    G.fx.burst(L.x, L.y, '90,120,160', 16, 90);
    toast('<b>' + ch + '</b> 를 얻었다');
  }

  function onPenKey(ev) {
    if (!penPicking) return;
    if (ev.key === 'Escape') {
      ev.preventDefault();
      cancelPenPick();
      return;
    }
    var ch = (ev.key || '').toUpperCase();
    if (!/^[A-Z]$/.test(ch)) return;
    ev.preventDefault();
    pickPenLetter(ch);
  }

  function syncOptions() {
    document.getElementById('optFx').checked = G.state.opt.fx;
    document.getElementById('optSfx').checked = G.state.opt.sfx !== false;
    document.getElementById('optSnapHint').checked = G.state.opt.snapHint;
    document.getElementById('optSkinInteract').checked = G.state.opt.skinInteract !== false;
  }

  return {
    init: init, tick: tick, toast: toast, floatMoney: floatMoney, pulseGauge: pulseGauge,
    flashGaugeNudge: flashGaugeNudge,
    closePopovers: closePopovers, showWordPop: showWordPop,
    renderCodex: renderCodex, toggleCodex: toggleCodex,
    renderSkins: renderSkins, toggleSkins: toggleSkins,
    setPausedUI: setPausedUI, setIdleUI: setIdleUI,
    openPenPick: openPenPick, closePenPick: closePenPick,
    forceClosePen: forceClosePen,
    get penPicking() { return penPicking; },
    hideIntro: hideIntro, showIntro: showIntro,
    showTutorial: showTutorial, hideTutorial: hideTutorial,
    get tutorialOpen() { return tutOpen; },
    syncOptions: syncOptions, hideChip: hideChip
  };
})();
