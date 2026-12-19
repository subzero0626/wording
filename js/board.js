/* ==========================================================================
   board.js — 보드(세계) 관리
   오브젝트 목록, 놀이영역 크기/확장, 글자 생성, 충돌 분리, 수입 집계
   ========================================================================== */
var G = window.G || (window.G = {});

G.board = (function () {
  var U = G.util, C = G.C;

  var playEl, layerEl, fxEl, boardEl;
  var ents = [];
  var byId = {};
  var W = 0, H = 0;
  /* 로드 직후 크기가 안정되기 전에는 클램프하지 않는다.
     잠깐 작은 H 로 잘라 내면, 다시 커져도 잘린 좌표는 돌아오지 않고
     매 새로고침마다 글자가 가운데·위로 끌린다. */
  var freezeClamp = false;

  /* ------------------------------------------------------------------
     초기화 / 레이아웃
     ------------------------------------------------------------------ */
  function init() {
    boardEl = document.getElementById('board');
    playEl = document.getElementById('play');
    layerEl = document.getElementById('layer');
    fxEl = document.getElementById('fx');
    G.fx.init(fxEl);
    if (G.skin) {
      G.skin.init(
        document.getElementById('skin'),
        document.getElementById('skinSpace')
      );
    }    layout();
    var resizeT = 0;
    window.addEventListener('resize', function () {
      clearTimeout(resizeT);
      resizeT = setTimeout(function () { layout(); }, 80);
    });
  }

  /**
   * 좁은 화면에서는 #app 전체를 줄여 데스크톱과 같은 비율로 보이게 한다.
   * 레이아웃은 1/scale 만큼 넓어지고, transform 으로 화면에 맞춘다.
   */
  function updateAppScale() {
    var vw = window.innerWidth, vh = window.innerHeight;
    var s = 1;
    if (vw < 820 || vh < 580) {
      s = Math.min(vw / 720, vh / 640);
      s = U.clamp(s, 0.55, 0.9);
    }
    document.documentElement.style.setProperty(
      '--app-scale', (Math.round(s * 1000) / 1000).toFixed(3));
  }

  function available() {
    var bw = boardEl.clientWidth, bh = boardEl.clientHeight;
    var margin = C.BOARD_MARGIN;
    if (U.appScale() < 0.95) margin = Math.round(margin * 0.7);
    return {
      w: Math.max(280, bw - margin * 2 - 44),
      h: Math.max(240, bh - margin * 2 - 46)
    };
  }

  /** 저장본 크기로 내부 좌표 기준만 맞춘다 (글자는 그대로). */
  function primeSize(w, h) {
    if (!(w > 0 && h > 0)) return;
    W = Math.round(w);
    H = Math.round(h);
    playEl.style.width = W + 'px';
    playEl.style.height = H + 'px';
    G.fx.resize(W, H);
    if (G.skin) G.skin.resize(W, H);
  }

  /**
   * #play 는 CSS 로 화면 가운데에 고정된다.
   * 크기 변화는 center-delta. 1px 짜리 노이즈는 무시한다.
   */
  function layout(animateShift, hard) {
    updateAppScale();
    var a = available();
    var s = C.EXPAND_SCALE[Math.min(G.state.expandLevel, C.EXPAND_SCALE.length - 1)];
    var nw = Math.round(a.w * s), nh = Math.round(a.h * s);
    var prevW = W, prevH = H;
    var dw = nw - W, dh = nh - H;

    /* 리사이즈 노이즈 — 엔티티를 건드리지 않고 크기도 유지 */
    if (!animateShift && prevW > 0 && Math.abs(dw) < 2 && Math.abs(dh) < 2) {
      if (hard) return;
      return;
    }

    W = nw; H = nh;
    if (animateShift) playEl.classList.add('anim-size');
    else playEl.classList.remove('anim-size');
    playEl.style.width = W + 'px';
    playEl.style.height = H + 'px';
    G.fx.resize(W, H);
    if (G.skin) G.skin.resize(W, H);

    if (hard) return;

    var resized = ents.length && prevW > 0 && prevH > 0 && (dw || dh);
    if (resized) {
      for (var i = 0; i < ents.length; i++) {
        ents[i].x += dw / 2;
        ents[i].y += dh / 2;
      }
    }
    for (var j = 0; j < ents.length; j++) {
      if (!resized && !freezeClamp) {
        var p = clampPoint(ents[j].x, ents[j].y, ents[j]);
        ents[j].x = p.x; ents[j].y = p.y;
      }
      ents[j].render();
    }
  }

  /** 놀이영역 크기가 두 프레임 연속 같아질 때까지 잰 뒤 콜백. */
  function whenStable(done) {
    var lastW = -1, lastH = -1, stable = 0, guard = 0;
    freezeClamp = true;
    function tick() {
      layout(false, true);
      if (W > 0 && W === lastW && H === lastH) {
        stable++;
        if (stable >= 2) { done(); return; }
      } else {
        stable = 0;
        lastW = W;
        lastH = H;
      }
      if (++guard > 45) { done(); return; }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  /** 부팅 끝 — 동결만 푼다. 좌표를 일괄로 자르지 않는다. */
  function releaseClamp() {
    freezeClamp = false;
  }

  function setFreezeClamp(v) { freezeClamp = !!v; }
  function isClampFrozen() { return freezeClamp; }

  /** 잠든 사이·캡처 누수로 남은 드래그 표시를 전부 지운다 */
  function clearDragFlags() {
    for (var i = 0; i < ents.length; i++) {
      var e = ents[i];
      e.dragging = false;
      if (e.el) {
        e.el.classList.remove('drag', 'selling', 'nomerge');
        try { delete e.el._dragPointerId; } catch (err) { }
      }
    }
  }

  function size() { return { w: W, h: H }; }

  function clampPoint(x, y, ent) {
    if (freezeClamp) return { x: x, y: y };
    if (!(W > 0 && H > 0)) return { x: x, y: y };
    var hw = ent ? ent.w / 2 + 3 : 6, hh = ent ? ent.h / 2 + 3 : 6;
    return {
      x: U.clamp(x, hw, W - hw),
      y: U.clamp(y, hh, H - hh)
    };
  }

  /* ------------------------------------------------------------------
     오브젝트 목록
     ------------------------------------------------------------------ */
  function add(e) {
    ents.push(e);
    byId[e.id] = e;
    layerEl.appendChild(e.el);
    e.measure();              // DOM 에 붙은 뒤 실제 글자 폭을 잰다
    e.render();
    return e;
  }

  function remove(e) {
    var i = ents.indexOf(e);
    if (i >= 0) ents.splice(i, 1);
    delete byId[e.id];
    // 이 오브젝트를 참조하던 상태 정리
    for (var k = 0; k < ents.length; k++) {
      if (ents[k].heldBy === e.id) ents[k].heldBy = null;
      if (ents[k].data && ents[k].data.carry === e.id) ents[k].data.carry = null;
    }
    G.contacts.dropAll(e.id);
    e.destroy();
  }

  function all() { return ents; }
  function get(id) { return byId[id]; }
  /**
   * 정원에 잡히는 수.
   * 오브젝트 하나를 하나로 세면, 자리가 모자랄 때 아무 글자나 둘씩 붙여 세워
   * 두는 것이 곧 확장이 된다 (뜻 없는 CQ 덩어리 하나 = 한 칸). 그러면
   * 확장을 살 이유도, 자리가 모자라다는 긴장도 사라진다.
   * 자리를 돌려주는 것은 **뜻이 있는 단어가 되었을 때**뿐이다 — 뜻 없이 붙여 놓은
   * 덩어리는 붙여 놓았어도 여전히 글자 수만큼 자리를 먹는다.
   */
  function count() {
    var n = 0;
    for (var i = 0; i < ents.length; i++) {
      n += ents[i].type === 'word' ? 1 : ents[i].text.length;
    }
    return n;
  }

  function words() {
    var r = [];
    for (var i = 0; i < ents.length; i++) if (ents[i].type === 'word') r.push(ents[i]);
    return r;
  }

  function loose() {   // 낱글자 + 클러스터
    var r = [];
    for (var i = 0; i < ents.length; i++) if (ents[i].type !== 'word') r.push(ents[i]);
    return r;
  }

  /** 반경 안의 오브젝트 (자기 자신 제외) */
  function near(e, range, filter) {
    var r = [], r2 = range * range;
    for (var i = 0; i < ents.length; i++) {
      var o = ents[i];
      if (o === e) continue;
      if (U.dist2(e.x, e.y, o.x, o.y) > r2) continue;
      if (filter && !filter(o)) continue;
      r.push(o);
    }
    return r;
  }

  function nearest(e, range, filter) {
    var best = null, bd = range * range;
    for (var i = 0; i < ents.length; i++) {
      var o = ents[i];
      if (o === e) continue;
      if (filter && !filter(o)) continue;
      var d = U.dist2(e.x, e.y, o.x, o.y);
      if (d < bd) { bd = d; best = o; }
    }
    return best;
  }

  /** 이 위치가 얼마나 붐비는지 (점프 착지 지점 고르기) */
  function crowdScore(x, y, self) {
    var s = 0;
    var box = { x: x, y: y, w: self.w + 8, h: self.h + 8 };
    for (var i = 0; i < ents.length; i++) {
      var o = ents[i];
      if (o === self) continue;
      var ov = U.overlap(box, o);
      if (ov) s += ov.ox * ov.oy;
    }
    return s;
  }

  /* ------------------------------------------------------------------
     글자 생성
     ------------------------------------------------------------------ */
  function freeSpot(w, h) {
    var best = null;
    for (var i = 0; i < 24; i++) {
      var x = U.rand(w / 2 + 8, W - w / 2 - 8);
      var y = U.rand(h / 2 + 8, H - h / 2 - 8);
      var s = 0;
      for (var j = 0; j < ents.length; j++) {
        var ov = U.overlap({ x: x, y: y, w: w + 14, h: h + 14 }, ents[j]);
        if (ov) s += ov.ox * ov.oy;
      }
      if (!best || s < best.s) best = { x: x, y: y, s: s };
      if (s === 0) break;
    }
    return best;
  }

  function spawnLetter(ch, x, y) {
    ch = ch || G.randomLetter();
    var e = new G.Entity('letter', ch, 0, 0);
    if (x === undefined) {
      var sp = freeSpot(e.w, e.h);
      e.x = sp.x; e.y = sp.y;
    } else {
      var p = clampPoint(x, y, e);
      e.x = p.x; e.y = p.y;
    }
    add(e);
    e.born();
    G.fx.ring(e.x, e.y, { r0: 4, r1: 30, life: .45, c: '150,145,138', lw: 1 });
    return e;
  }

  /** 단어 오브젝트 생성 */
  function makeWord(id, x, y) {
    var e = new G.Entity('word', id, x, y);
    var p = clampPoint(x, y, e);
    e.x = p.x; e.y = p.y;
    add(e);
    return e;
  }

  /**
   * 단어/클러스터를 낱글자로 되돌린다.
   *
   * 정원이 넘치더라도 흩는다 — 잘못 붙인 것을 고칠 길이 막히면 안 된다.
   * 넘친 동안에는 새 글자가 안 나오니 (생성기가 정원을 본다),
   * 합치거나 팔아서 자리를 비우면 다시 돌아온다.
   *
   * @return 흩었으면 true
   */
  function explode(e) {
    var text = e.text, n = text.length;
    var cx = e.x, cy = e.y;
    /* 망치로 두드린 보석은 글자 절반이 깨져 나간다 */
    var keep = (e.data && e.data.worth) ? Math.floor(n / 2) : n;
    var idx = [];
    var i, j, tmp;
    for (i = 0; i < n; i++) idx.push(i);
    if (keep < n) {
      for (i = n - 1; i > 0; i--) {
        j = Math.floor(Math.random() * (i + 1));
        tmp = idx[i]; idx[i] = idx[j]; idx[j] = tmp;
      }
      idx = idx.slice(0, keep);
    }
    remove(e);
    for (i = 0; i < idx.length; i++) {
      var a = (i / Math.max(1, idx.length)) * Math.PI * 2 + U.rand(-.3, .3);
      var d = 26 + n * 5;
      var L = spawnLetter(text[idx[i]], cx + Math.cos(a) * d, cy + Math.sin(a) * d);
      L.vx = Math.cos(a) * 70;
      L.vy = Math.sin(a) * 70;
    }
    G.fx.burst(cx, cy, '160,155,148', keep < n ? 18 : 12, keep < n ? 90 : 70);
    return true;
  }

  /* ------------------------------------------------------------------
     매 프레임
     ------------------------------------------------------------------ */
  function step(dt) {
    var i, e;

    /* 1. 필드 효과 초기화 (SUN/MOON 같은 장 효과가 매 프레임 다시 칠한다) */
    for (i = 0; i < ents.length; i++) {
      e = ents[i];
      e.speedMul = 1;
      e.incomeMul = 1;
      e.payMul = 1;           // SUN 이 당기는 벌이 주기
      e.gearMul = 1;          // 톱니바퀴가 맞물려 얻는 배수
      /* 숯이 지핀 불기운과 상자에 들어앉은 고양이. 다른 장 효과와 달리 짧게
         남겨 두는데, 둘 중 어느 쪽 차례가 먼저 오든 같게 굴리려는 것이다 */
      e.data.stokeT = Math.max(0, (e.data.stokeT || 0) - dt);
      e.stoke = e.data.stokeT > 0 ? C.COAL_STOKE : 1;
      e.data.catT = Math.max(0, (e.data.catT || 0) - dt);
      e.boxMul = e.data.catT > 0 ? C.CAT_BOX : 1;
      e.calm = false;
      e.heldBy = null;
    }

    /* 2. 단어 행동 + 상호작용 */
    G.behaviors.step(dt);

    /* 2.5 해변 스킨 — 바다 낱글자 밀물 */
    if (G.skin && G.skin.step) G.skin.step(dt, ents, W, H);

    /* 3. 개별 업데이트 */
    for (i = 0; i < ents.length; i++) ents[i].update(dt);

    /* 4. 겹침 분리 */
    separate(dt);

    /* 5. 렌더 + 상시 파티클 */
    for (i = 0; i < ents.length; i++) {
      e = ents[i];
      e.render();
      G.fx.ambient(e, dt);
    }
  }

  /** 조합하려고 끌고 온 것을 밀어내면 안 된다 (이게 없으면 붙이려 할 때 도망간다) */
  function isGem(e) {
    return e.type === 'word' && e.def && (e.def.tags || []).indexOf('gem') >= 0;
  }

  function noPush(a, b) {
    if (a.merging || b.merging) return true;
    /* 가게와 보석은 겹쳐 올려 두어야 팔리므로 서로 통과한다 */
    if ((a.text === 'SHOP' && isGem(b)) || (b.text === 'SHOP' && isGem(a))) return true;
    /* KEY→BOX · 글자→BOX 도 올려 두는 동작이라 밀어내면 안 된다 */
    if ((a.text === 'BOX' && (b.text === 'KEY' || b.type === 'letter')) ||
        (b.text === 'BOX' && (a.text === 'KEY' || a.type === 'letter'))) return true;
    if (!a.dragging && !b.dragging) return false;
    if (G.drag.selling) return true;                 // 판매하려고 밖으로 빼는 중
    var drag = a.dragging ? a : b, other = a.dragging ? b : a;
    if (G.drag.snapTarget === other) return true;    // 지금 붙이려는 상대
    /* 장치(FORGE·CRAFT·SHOP·HAMMER) 위에 올리는 중에도 밀지 않는다 */
    if (G.drag.deviceTarget === other) return true;
    return drag.type !== 'word' && other.type !== 'word';  // 글자끼리는 자유롭게 겹친다
  }

  /**
   * 이 둘이 서로를 밀어내기 시작하는 거리.
   * 보통은 글자 상자보다 PUSH_SHRINK 만큼 좁게 잡는다 — 딱 맞게 잡으면
   * 스치기만 해도 서로 비켜서서 보드가 실제보다 빽빽해 보인다.
   * 자석끼리만은 같은 극처럼 굴어 보통 거리의 몇 배로 벌어진다.
   * 벽에는 이 너그러움을 주지 않는다 — 벽은 파고들 수 없어야 벽이다.
   */
  function pushBox(e, other) {
    var mul = (e.type === 'word' && other.type === 'word' &&
      e.text === 'MAGNET' && other.text === 'MAGNET') ? C.MAGNET_PUSH : 1;
    var solid = isSolid(e) || isSolid(other);
    var sx = solid ? 0 : C.PUSH_SHRINK_X;
    var sy = solid ? 0 : C.PUSH_SHRINK_Y;
    return {
      x: e.x, y: e.y,
      w: Math.max(8, e.w * mul - sx),
      h: Math.max(8, e.h * mul - sy)
    };
  }

  /* ------------------------------------------------------------------
     벽 — 지나갈 수 없는 것
     ------------------------------------------------------------------
     ROCK 은 제자리에서 꿈쩍하지 않고, 뛰어다니는 것들이 그 너머로 넘어가지
     못하게 막는다. 밀어내기(separate)만으로는 벽이 되지 않는다 — 점프는
     출발점에서 도착점으로 곧장 이어 붙이는 것이라, 벽 위를 훌쩍 건너뛰어
     반대편에 내려앉아 버리기 때문이다. 그래서 뛸 자리를 고를 때 아예
     "가는 길에 벽이 있는가" 를 묻고, 관성으로 미끄러질 때에도 같은 것을 묻는다.
     들고 옮기는 손만은 막지 않는다. 무엇을 어느 쪽에 둘지 정하는 것이
     이 단어를 세우는 이유인데, 그 결정까지 막으면 벽이 아니라 함정이 된다. */

  function isSolid(e) {
    return e.type === 'word' && e.def && e.def.solid && !e.dragging;
  }

  /** 선분이 사각형과 닿는가 (Liang-Barsky) */
  function segBox(x0, y0, x1, y1, cx, cy, hw, hh) {
    var dx = x1 - x0, dy = y1 - y0, t0 = 0, t1 = 1;
    var p = [-dx, dx, -dy, dy];
    var q = [x0 - (cx - hw), (cx + hw) - x0, y0 - (cy - hh), (cy + hh) - y0];
    for (var i = 0; i < 4; i++) {
      if (p[i] === 0) { if (q[i] < 0) return false; continue; }
      var r = q[i] / p[i];
      if (p[i] < 0) { if (r > t1) return false; if (r > t0) t0 = r; }
      else { if (r < t0) return false; if (r < t1) t1 = r; }
    }
    return true;
  }

  /**
   * (x0,y0) 에서 (x1,y1) 로 가는 길을 벽이 막고 있는가.
   * 이미 벽에 걸쳐 서 있는 것은 그 벽을 무시한다 — 그러지 않으면 어느 쪽으로도
   * 못 가고 영영 붙박인다 (밀어내기가 곧 밖으로 빼 준다).
   */
  function blocked(x0, y0, x1, y1, ent) {
    var hw = ent ? ent.w / 2 : 6, hh = ent ? ent.h / 2 : 6;
    for (var i = 0; i < ents.length; i++) {
      var w = ents[i];
      if (w === ent || !isSolid(w)) continue;
      var bw = w.w / 2 + hw - C.PUSH_SHRINK_X, bh = w.h / 2 + hh - C.PUSH_SHRINK_Y;
      if (segBox(x0, y0, x0, y0, w.x, w.y, bw, bh)) continue;   // 이미 걸쳐 있다
      if (segBox(x0, y0, x1, y1, w.x, w.y, bw, bh)) return true;
    }
    return false;
  }

  /**
   * 한 쪽을 밀어 본다. 벽에 걸려 못 움직였으면 되돌아오는 거리가 0 에 가깝다.
   * @return 실제로 움직인 거리
   */
  function shove(e, dx, dy) {
    var ox = e.x, oy = e.y;
    var p = clampPoint(e.x + dx, e.y + dy, e);
    e.x = p.x; e.y = p.y;
    return Math.abs(e.x - ox) + Math.abs(e.y - oy);
  }

  /** 한 축으로 겹침을 민다. 벽에 먹혀 거의 못 움직였으면 false */
  function pushAxis(a, b, px, py, k, aFixed, bFixed) {
    var want = (Math.abs(px) + Math.abs(py)) * k;
    if (want < 0.01) return true;
    var got;
    if (aFixed) got = shove(b, px * k, py * k);
    else if (bFixed) got = shove(a, -px * k, -py * k);
    else got = shove(a, -px * .5 * k, -py * .5 * k) + shove(b, px * .5 * k, py * .5 * k);
    return got > want * .35;
  }

  /**
   * 구석에 몰려 어느 축으로도 비켜설 수 없을 때 서로 튕겨 낸다.
   * 밀어내기는 벽이 도로 밀어 버리면 아무 일도 못 하지만, 속도를 주면
   * 관성 이동(entity.step)이 구석 밖으로 데리고 나간다.
   * 이미 빠르게 움직이는 중이면 또 밀지 않는다 — 매 프레임 더하면 튀어 나간다.
   */
  function bounceApart(a, b, aFixed, bFixed) {
    var dx = b.x - a.x, dy = b.y - a.y;
    var d = Math.sqrt(dx * dx + dy * dy);
    if (d < 0.5) {            // 완전히 포개졌으면 아무 쪽으로나 갈라 놓는다
      var ang = Math.random() * Math.PI * 2;
      dx = Math.cos(ang); dy = Math.sin(ang); d = 1;
    }
    var sp = C.CORNER_BOUNCE;
    if (!aFixed && Math.abs(a.vx) + Math.abs(a.vy) < sp) {
      a.vx -= dx / d * sp; a.vy -= dy / d * sp;
    }
    if (!bFixed && Math.abs(b.vx) + Math.abs(b.vy) < sp) {
      b.vx += dx / d * sp; b.vy += dy / d * sp;
    }
  }

  function separate(dt) {
    var n = ents.length, i, j, a, b, ov;
    for (i = 0; i < n; i++) {
      a = ents[i];
      if (a.def && a.def.ghost) continue;
      for (j = i + 1; j < n; j++) {
        b = ents[j];
        if (b.def && b.def.ghost) continue;
        if (noPush(a, b)) continue;
        ov = U.overlap(pushBox(a, b), pushBox(b, a));
        if (!ov) continue;
        /* 맞닿아 있을 뿐이면 그냥 둔다. 이 걸러내기가 없으면 파고든 양이
           0 에 가까운 쌍에서도 "밀어도 안 움직인다" 로 읽혀 매 프레임 튕겨
           내고, 가만히 있던 글자가 난데없이 날아간다 */
        var pen = Math.min(ov.ox, ov.oy);
        if (pen < 1) continue;

        var pX = (ov.dx >= 0 ? 1 : -1) * ov.ox;
        var pY = (ov.dy >= 0 ? 1 : -1) * ov.oy;
        var xFirst = ov.ox < ov.oy;

        var aFixed = a.dragging || (a.def && a.def.heavy) || a.jump;
        var bFixed = b.dragging || (b.def && b.def.heavy) || b.jump;
        var k = Math.min(1, dt * 9);

        if (aFixed && bFixed) {
          /* 둘 다 고정이면 보통은 그대로 두지만, 무거운 것끼리 영원히 겹쳐
             있는 것은 막는다 (아주 천천히 서로 비켜난다) */
          if (a.dragging || b.dragging || a.jump || b.jump) continue;
          var kk = Math.min(1, dt * 1.6);
          shove(a, -pX * .5 * kk, -pY * .5 * kk);
          shove(b,  pX * .5 * kk,  pY * .5 * kk);
          continue;
        }

        /* 겹친 양이 적은 축으로 먼저 민다. 구석에서는 그 축이 벽을 향해 있어
           벽이 도로 밀어내므로 아무리 밀어도 안 풀린다 — 그때는 남은 축으로,
           그것마저 막혔으면 서로 튕겨 낸다. 예전에는 이 경우를 보지 않아서
           구석에 몰린 둘이 영영 겹친 채로 서 있었다. */
        var ok = xFirst
          ? pushAxis(a, b, pX, 0, k, aFixed, bFixed)
          : pushAxis(a, b, 0, pY, k, aFixed, bFixed);
        if (!ok) {
          ok = xFirst
            ? pushAxis(a, b, 0, pY, k, aFixed, bFixed)
            : pushAxis(a, b, pX, 0, k, aFixed, bFixed);
        }
        /* 튕겨 내는 것은 정말로 깊이 박혀 있고 어느 쪽으로도 못 빠질 때뿐이다 */
        if (!ok && pen > 3) bounceApart(a, b, aFixed, bFixed);
      }
    }
  }

  /* ------------------------------------------------------------------
     경제
     ------------------------------------------------------------------ */
  /** 보드 전체가 20초에 버는 총액 (표시용) */
  function payRate() {
    var sum = 0;
    for (var i = 0; i < ents.length; i++) sum += ents[i].rate();
    return sum;
  }

  /**
   * 수입 지급. BANK 가 있으면 일부를 금고로 돌린다.
   * 화면에 숫자를 띄우는 것은 부르는 쪽 몫이다 (여기서도 띄우면 두 번 겹친다).
   */
  function earn(amount) {
    if (amount <= 0) return;
    var banks = 0;
    for (var i = 0; i < ents.length; i++) {
      if (ents[i].type === 'word' && ents[i].text === 'BANK' && !ents[i].burning) banks++;
    }
    if (banks) {
      /* 금고가 꽉 차면 더 떼어 가지 않는다 — 맡길 데가 없는데 계속 떼면
         은행이 서 있는 것 자체가 손해가 된다 */
      var room = G.vaultMax(banks) - (G.state.vault || 0);
      if (room > 0) {
        var cut = Math.min(room, amount * G.C.BANK_CUT);
        amount -= cut;
        G.state.vault = (G.state.vault || 0) + cut;
      }
    }
    G.state.money += amount;
    G.state.totalEarned = (G.state.totalEarned || 0) + amount;
  }

  function spend(amount) {
    if (G.state.money < amount) return false;
    G.state.money -= amount;
    G.state.totalSpent = (G.state.totalSpent || 0) + amount;
    return true;
  }

  /* ------------------------------------------------------------------
     확장
     ------------------------------------------------------------------ */
  function expandCost() {
    if (G.state.expandLevel >= C.EXPAND_COSTS.length) return null;
    return C.EXPAND_COSTS[G.state.expandLevel];
  }

  function expand() {
    var c = expandCost();
    if (c === null || !spend(c)) return false;
    G.state.expandLevel++;
    layout(true);
    playEl.classList.remove('expanding');
    void playEl.offsetWidth;
    playEl.classList.add('expanding');
    G.fx.ring(W / 2, H / 2, { r0: 20, r1: Math.max(W, H) * .6, life: .8, c: '90,150,120', lw: 2 });
    G.ui.toast('보드가 넓어졌다');
    return true;
  }

  return {
    init: init, layout: layout, whenStable: whenStable, size: size,
    primeSize: primeSize, releaseClamp: releaseClamp,
    setFreezeClamp: setFreezeClamp, isClampFrozen: isClampFrozen,
    clearDragFlags: clearDragFlags,
    add: add, remove: remove, all: all, get: get, count: count,
    words: words, loose: loose, near: near, nearest: nearest,
    clampPoint: clampPoint, crowdScore: crowdScore, freeSpot: freeSpot,
    spawnLetter: spawnLetter, makeWord: makeWord, explode: explode,
    blocked: blocked,
    step: step, earn: earn, spend: spend, payRate: payRate,
    expandCost: expandCost, expand: expand,
    get el() { return playEl; }
  };
})();
