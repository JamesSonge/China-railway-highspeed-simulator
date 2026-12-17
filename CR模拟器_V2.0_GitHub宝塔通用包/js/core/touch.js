/* ==========================================================================
 * touch.js — 移动端「手势驾驶」与手机界面接管
 * --------------------------------------------------------------------------
 * 交互约定（用户指定 v2）：
 *   · 按住（>280ms 起，持续按住）→ 牵引持续上升 = 持续加速
 *   · 单击                       → 维持原速巡航（把当前速度锁成定速值）
 *   · 双击（两次单击间隔 <300ms） → 紧急制动（最大制动，可停在任意速度）
 *   · 紧急制动中单击             → 立刻在「当前速度」定速，不必停到 0
 *   · 拖动 >14px                 → 环视，不算点击也不算按住
 *   · 暂停键单独放在左侧，横竖屏都固定在左手位置
 * 主控圆盘与 3D 画面都支持同一套手势；桌面默认只在主控圆盘上生效，
 * 不影响鼠标点击监控画面 / 线路图 / 按钮。
 * 所有动作只通过 sim.command() 下发，不直接改 3D 对象。
 * ========================================================================== */
(function (global) {
  const SIM = global.SIM = global.SIM || {};
  const $ = s => document.querySelector(s);
  const HOLD_MS = 130;          // 超过此时长进入「持续加速」
  const DBL_MS = 240;           // 两次单击判定为双击的间隔
  const MOVE_TOL = 14;          // 拖动容差（px）
  const ACCEL_RATE = .95;       // 按住时每秒增加的牵引比例
  const RING = 2 * Math.PI * 44; // 进度环周长

  /* ---------- 设备判定：可用 ?mobile=1 / ?mobile=0 强制覆盖 ---------- */
  SIM.isMobile = function () {
    const q = new URLSearchParams(location.search).get('mobile');
    if (q === '1') return true;
    if (q === '0') return false;
    try {
      if (global.matchMedia && matchMedia('(pointer: coarse)').matches) return true;
    } catch (e) { /* 老浏览器忽略 */ }
    if (/Android|iPhone|iPad|iPod|Mobile|HarmonyOS/i.test(navigator.userAgent)) return true;
    /* 与 CSS 断点对齐：样式表在 max-width:768 收起桌面面板，
     * 这里也必须同步认成「移动布局」，否则 620~768 的窄窗口会两边都不显示（全黑）。 */
    return innerWidth <= 768;
  };

  /* ---------- 通用手势：按下 → 按住加速 / 单击 / 双击 / 拖动放弃 ---------- */
  function attachGesture(el, h) {
    if (!el) return function () {};
    let pid = null, t0 = 0, sx = 0, sy = 0, moved = false, accel = false;
    let holdTimer = null;
    function clearHold() { if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; } }
    function endPress() {
      clearHold();
      el.classList.remove('pressed');
      if (accel && h.onHoldEnd) h.onHoldEnd();
      accel = false; pid = null; moved = false;
    }
    function onDown(e) {
      if (pid !== null) return;              // 同时只认第一个指针，多指手势忽略
      pid = e.pointerId; t0 = performance.now();
      sx = e.clientX; sy = e.clientY; moved = false; accel = false;
      el.classList.add('pressed');
      if (e.cancelable) e.preventDefault();   // 阻止长按弹出系统菜单 / 双击缩放
      try { el.setPointerCapture && el.setPointerCapture(e.pointerId); } catch (err) {}
      if (h.onDown) h.onDown();
      holdTimer = setTimeout(function () {
        if (pid === null || moved) return;
        accel = true;
        if (navigator.vibrate) navigator.vibrate(18);
        if (h.onHoldStart) h.onHoldStart();
      }, HOLD_MS);
    }
    function onMove(e) {
      if (pid === null || e.pointerId !== pid) return;
      if (Math.abs(e.clientX - sx) > MOVE_TOL || Math.abs(e.clientY - sy) > MOVE_TOL) {
        if (!moved) {
          moved = true; clearHold();
          el.classList.remove('pressed');
          if (accel && h.onHoldEnd) h.onHoldEnd();   // 拖动即视为松手，避免牵引卡死
          accel = false;
        }
      }
    }
    function onUp(e) {
      if (pid === null) return;
      if (e && e.pointerId !== undefined && e.pointerId !== pid) return;
      const dt = performance.now() - t0, wasAccel = accel, wasMoved = moved;
      clearHold();
      if (!wasAccel && !wasMoved && dt <= HOLD_MS + 60) {
        if (navigator.vibrate) navigator.vibrate(8);
        if (h.onTap) h.onTap();
      } else if (wasAccel) {
        if (navigator.vibrate) navigator.vibrate(10);
        if (h.onTapEnd) h.onTapEnd();
      }
      endPress();
    }
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', endPress);
    el.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('pointerup', onUp);      // 手指移出元素也能正确收尾
    addEventListener('pointercancel', endPress);
    addEventListener('blur', endPress);
    return endPress;
  }

  /* ---------- 驾驶主控：状态机 + 文案 + 面板展开 ---------- */
  SIM.createTouch = function (cfg) {
    const sim = cfg.sim, cb = cfg.callbacks || {};
    const mobile = SIM.isMobile();
    const pad = $('#drivePad'), btn = $('#padBtn');
    const ring = $('#padProgress'), icon = $('#padIcon'), hold = $('#padHold');
    const title = $('#padTitle'), sub = $('#padSub');
    const pausePad = $('#pausePad');
    const elSpeed = $('#mbSpeed'), elService = $('#mbService'), elState = $('#mbState');
    const elNext = $('#mbNext'), elLimit = $('#mbLimit');
    const elSignal = $('#mbSignal'), elVio = $('#mbVio'), elWx = $('#mbWx');
    if (!pad || !btn) return { update() {}, reset() {}, get armed() { return false; } };

    function applyLayout() {
      const m = SIM.isMobile();
      document.body.classList.toggle('mobile', m);
      document.body.classList.toggle('pad-on', m || new URLSearchParams(location.search).get('pad') === '1');
    }
    applyLayout();
    /* 窗口缩放 / 手机横竖屏切换：重新判定，避免「跨过 768 断点后两边都不显示」 */
    addEventListener('resize', applyLayout);
    addEventListener('orientationchange', () => setTimeout(applyLayout, 120));
    ring.style.strokeDasharray = RING.toFixed(2);
    ring.style.strokeDashoffset = RING.toFixed(2);

    let armed = false;          // 是否已经发车（发过车才显示巡航 / 制动文案）
    let holding = false;        // 手指正按着且处于持续加速
    let idleT = 0;              // 沉浸时圆盘自动淡出
    let lastTapAt = 0;          // 上一次单击时间（双击判定）
    const toast = (t, s, ms) => { if (cb.banner) cb.banner(t, s, ms || 1700); };

    function setProgress(v) {
      v = v < 0 ? 0 : (v > 1 ? 1 : v);
      ring.style.strokeDashoffset = (RING * (1 - v)).toFixed(2);
      btn.classList.toggle('charging', v > .02);
    }
    function wake() {
      idleT = performance.now();
      pad.classList.remove('idle');
    }

    /* 按住 = 持续加速 */
    function onHoldStart() {
      wake();
      const st = sim.state;
      if (st.gameOver) { toast('仿真已结束', '点「复位」重新值乘', 2000); return; }
      if (st.dwellLeft > 0) { toast('乘降作业中', '车门开启，牵引已锁闭', 1600); return; }
      if (st.paused) sim.command('pause');
      holding = true; armed = true;
      if (st.speed < 1) sim.command('throttle', .16);
      else sim.command('throttle', Math.min(1, Math.max(st.throttle, .2)));
      if (st.speed < 3) toast('按住 · 持续加速', '松手保持牵引 · 单击定速 · 双击制动', 2000);
      update();
    }
    function onHoldEnd() {
      holding = false;
      if (sim.state.speed > 5) setProgress(sim.state.throttle);
    }

    /* 单击 → 定速 / 解除紧急制动；双击 → 紧急制动。
     * 单击立即执行，不再等待双击判定窗口；若短时间内第二次点击，
     * doDouble 的紧急制动会覆盖刚才的定速，最终状态仍是紧急制动。 */
    function onTap() {
      wake();
      const now = performance.now();
      if (lastTapAt && now - lastTapAt < DBL_MS) {
        lastTapAt = 0;
        doDouble();
        return;
      }
      lastTapAt = now;
      doSingle();
    }
    function doSingle() {
      const st = sim.state;
      holding = false;
      if (st.gameOver) { toast('仿真已结束', '请复位后重新值乘', 1600); return; }
      if (st.dwellLeft > 0) { toast('乘降作业中', '车门开启，等待乘降结束', 1500); return; }
      if (st.emergency) {
        sim.command('release');
        toast('解除紧急制动 · 定速 ' + Math.round(st.speed) + ' km/h', '双击 = 再次紧急制动', 2000);
        update(); return;
      }
      if (st.speed < 2) {
        armed = true;
        toast('单击 = 定速巡航', '先按住圆盘 / 画面持续加速', 1700);
        return;
      }
      armed = true;
      sim.command('cruise', st.speed);
      toast('定速巡航 ' + Math.round(st.speed) + ' km/h', '双击 = 紧急制动 · 按住 = 再次加速', 1800);
      update();
    }
    function doDouble() {
      const st = sim.state;
      holding = false;
      if (st.gameOver) { toast('仿真已结束', '请复位后重新值乘', 1600); return; }
      if (st.dwellLeft > 0) { toast('乘降作业中', '牵引已锁闭', 1400); return; }
      if (st.speed < 2 && !st.running) { toast('双击 = 紧急制动', '列车尚未运行', 1400); return; }
      armed = true;
      if (st.paused) sim.command('pause');
      sim.command('emergency');
      toast('紧急制动', '单击可在任意速度定速停车', 2000);
      update();
    }

    /* 两套手势：主控圆盘（必有）+ 3D 画面（仅手机，避免干扰桌面点击） */
    const handlers = { onHoldStart, onHoldEnd, onTap, onDown: wake };
    attachGesture(btn, handlers);
    const scene = $('#scene');
    if (mobile && scene) attachGesture(scene, handlers);

    /* 圆盘旁的小按钮 + 左侧独立暂停键 */
    const resetBtn = $('#padReset'), panelBtn = $('#padPanel');
    if (resetBtn) resetBtn.addEventListener('click', () => {
      wake(); armed = false; holding = false; sim.command('reset');
    });
    if (panelBtn) panelBtn.addEventListener('click', () => {
      wake();
      const on = document.body.classList.toggle('mobile-expanded');
      panelBtn.classList.toggle('on', on);
      panelBtn.textContent = on ? '收起' : '面板';
    });
    function togglePause() {
      wake();
      const st = sim.state;
      if (st.gameOver) { toast('仿真已结束', '请复位后重新值乘', 1500); return; }
      if (st.dwellLeft > 0) { toast('乘降作业中', '暂停不可用', 1400); return; }
      sim.command('pause');
      toast(st.paused ? '继续运行' : '仿真暂停',
        st.paused ? '按住 = 加速 · 单击 = 定速' : '左侧暂停键可随时恢复', 1500);
      update();
    }
    if (pausePad) pausePad.addEventListener('click', togglePause);

    /* 复位 / 换车次 / 事故后重置 */
    const clearState = () => { armed = false; holding = false; wake(); update(0); };
    sim.on('reset', clearState);
    sim.on('restart', clearState);
    sim.on('gameover', clearState);
    sim.on('arrive', clearState);

    /* 每 0.1s 刷新圆盘文案与手机状态条 */
    function update(dt) {
      const st = sim.state, snap = sim.snapshot();
      /* 按住期间持续加牵引（真实秒，随帧推进） */
      if (holding) {
        if (st.dwellLeft > 0 || st.gameOver) holding = false;
        else sim.command('throttle', Math.min(1, st.throttle + (dt || .016) * ACCEL_RATE));
      }
      setProgress(st.throttle);

      let mode = 'idle', t = '按住加速', s = '单击定速 · 双击制动', ic = '▶';
      if (st.gameOver) { mode = 'over'; t = '仿真结束'; s = '点「复位」重新值乘'; ic = '!'; }
      else if (st.dwellLeft > 0) { mode = 'dwell'; t = '乘降作业'; s = '车门开启 · 等待 ' + Math.ceil(st.dwellLeft) + 's'; ic = '⌛'; }
      else if (st.paused) { mode = 'paused'; t = '已暂停'; s = '左侧暂停键继续'; ic = '❚❚'; }
      else if (st.emergency && st.speed > .5) { mode = 'stopped'; t = '紧急制动'; s = '单击 = 在任意速度定速'; ic = '!'; }
      else if (holding) { mode = 'running'; t = '持续加速'; s = '牵引 ' + Math.round(st.throttle * 100) + '% · 松手保持'; ic = '▲'; }
      else if (st.cruiseOn) { mode = 'cruise'; t = '定速 ' + Math.round(st.cruiseTarget) + ' km/h'; s = '双击制动 · 按住加速'; ic = '≡'; }
      else if (st.speed < 1.5) { mode = 'idle'; t = armed ? '按住重新加速' : '按住加速'; s = '单击定速 · 双击制动'; ic = '▶'; }
      else { mode = 'running'; t = '牵引 ' + Math.round(st.throttle * 100) + '%'; s = '单击定速 ' + Math.round(st.speed) + ' · 双击制动'; ic = '▶'; }
      if (btn.dataset.mode !== mode) {
        btn.dataset.mode = mode;
        pad.dataset.mode = mode;
        icon.textContent = ic;
        hold.textContent = mode === 'cruise' ? '定速' : (mode === 'paused' ? '暂停' : '按住');
      }
      if (title.textContent !== t) title.textContent = t;
      if (sub.textContent !== s) sub.textContent = s;

      if (pausePad) {
        pausePad.classList.toggle('on', st.paused);
        pausePad.dataset.state = st.paused ? 'paused' : (st.running ? 'run' : 'idle');
      }

      // 沉浸模式下 10 秒无操作把圆盘淡下去，不遮挡全屏画面
      if (document.body.classList.contains('cinema') && performance.now() - idleT > 10000)
        pad.classList.add('idle');

      if (elSpeed) elSpeed.textContent = Math.round(snap.speed);
      if (elService) elService.textContent = (snap.service.tier || snap.service.name) + ' · ' + snap.train.short;
      if (elState) elState.textContent = snap.status;
      if (elNext) elNext.textContent = snap.next.name + ' ' + snap.toNext.toFixed(1) + 'km';
      if (elLimit) elLimit.textContent = snap.limit;
      if (elSignal) {
        elSignal.textContent = snap.signal;
        elSignal.dataset.l = snap.signal;
      }
      if (elVio) elVio.textContent = snap.violations + '/' + snap.maxViolations;
      if (elWx) elWx.textContent = snap.weatherName;
    }
    wake();
    update(0);
    return {
      update,
      hold: onHoldStart,
      tap: doSingle,
      dbl: doDouble,
      reset() { armed = false; holding = false; wake(); },
      get armed() { return armed; },
      isMobile: mobile
    };
  };
})(window);
