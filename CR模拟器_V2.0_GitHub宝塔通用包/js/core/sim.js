/* ==========================================================================
 * sim.js — 统一仿真状态机 / 物理 / 行车规则 / 到站作业
 * --------------------------------------------------------------------------
 * 当前值乘逻辑：
 *   · 本地 12306 车次库匹配真实车次，按本次任务停站表办理客运；
 *   · 车前检查联锁、动车所出库、各办客站对标乘降、终到回库；
 *   · 车型决定 ATP 等级（复兴号 350 / 和谐号 310）；
 *   · 隧道与大桥 250、恶劣天气 200、引导进站 120 的限速与「前 5 秒」预警；
 *   · ATP 超速、未按停车标停车、桥隧/天气超速累计违规，超过 20 次游戏结束；
 *   · 停站乘降作业：开门 → 旅客上下车 → 关门 → 允许发车。
 * 所有 UI 只读 state、只通过 command() 发指令。
 * ========================================================================== */
(function (global) {
  const SIM = global.SIM = global.SIM || {};
  const clamp = SIM.U.clamp;
  const FLEET = SIM.FLEET;

  /* 单一常速：取消倍速档，全程固定 ×12（用户指定，最接近真实观感） */
    const TIME_SCALE = 12;
    const SCALES = [TIME_SCALE];
    /* 停车标（停车位置参照标记）判定：
     *   对标区 ±120 m —— 停在此区间视为精准对标；
     *   冗余区 ±350 m —— 仍在允许冗余内，只提示偏差，不判违规；
     *   超出冗余     —— 判定「未按停车标停车」，计 1 次违规。
     * 国铁实际要求为 ±5 m 量级，此处按游戏化尺度放宽，保证手动驾驶可达。 */
    const STOP_MARK_TOL = 0.12;      // 精准对标：距「动车组停车位置」±120 m
    const STOP_MARK_SLACK = 0.35;    // 允许冗余：±350 m
    const STOP_REMIND = 1.6;         // 距动车组停车位置 1.6 km 起提前播报对标提示（兜底上限）
    /* 进站预警与停车宽限（用户口径）：
     *   · 提前 5 秒预警 —— 预警距离按当前速度换算（speed/3.6 × 5 秒），
     *     不再用固定 1.6 km：慢车 1.6 km 太早、快车又不够。
     *   · 越过停车标后 5 秒内刹停 —— 不判违规（判定为 'late' 晚点对标）。
     *     5 秒换算成距离同样按越标瞬间的车速算，不够 350 m 时用 350 m 兜底。
     *     只有「宽限走完仍未停稳」才判「未按停车标停车」。 */
    const STOP_WARN_SECONDS = 5;
    const STOP_GRACE_SECONDS = 5;
    /* 天气切换后给 10 秒限速冗余：天气一变限速可能立刻下降，
     * 帧级判定会立刻记超速违规，玩家根本来不及减速。 */
    const LIMIT_GRACE_SECONDS = 10;
    const DWELL_SECONDS = 7;        // 乘降作业现实秒
    const WARN_SECONDS = 5;         // 限速前 5 秒提醒

  SIM.createSim = function (line) {
    const spec = line.spec;
    const zones = FLEET.zones(line);
    /* 区间车次的始发里程（如京沪「沪宁城际」由南京南 K1018 始发）：
     * 起始站之前的所有车站视为已越过的历史站，stationIndex / lastStationKm
     * 必须同步前移，否则第一帧会把北京南当成「冲过的停车站」记一次违规。 */
    function seekIndex(km){
      let idx = 0, prev = -999;
      for (let i = 0; i < line.stations.length; i++){
        const s = line.stations[i];
        if (s.km < km - .001) { idx = i + 1; prev = s.km; } else break;
      }
      return { idx: idx, prev: prev };
    }
    const svc0 = FLEET.servicesFor(line)[0] || {};
    const trainId0 = FLEET.defaultTrainFor ? FLEET.defaultTrainFor(line, svc0) : (svc0.defaultTrain || 'cr400af');
    const train0 = FLEET.train(trainId0);
    const startKm0 = line.homeDepot ? 0 : clamp(line.revenueStartKm != null ? line.revenueStartKm : (Number(svc0.startKm) || 0), 0, line.totalKm);
    /* 区间车次终点（如沿海「上海虹桥—苍南」）：不跑到线路终点即算到达 */
    const endKm0 = clamp(line.revenueEndKm != null ? line.revenueEndKm : (Number(svc0.endKm) || line.totalKm), startKm0, line.totalKm);
    const seek0 = seekIndex(startKm0);
    const state = {
      lineId: line.id,
      km: startKm0, startKm: startKm0, endKm: endKm0, speed: 0, accel: 0,
      throttle: 0, brake: 0, emergency: false,
      running: false, paused: false, arrived: false, gameOver: false,
      /* 定速巡航：单击锁定当前速度，牵引 / 制动自动维持 */
      cruiseOn: false, cruiseTarget: 0,
      doorsOpen: false, dwellLeft: 0, dwellStation: null,
      inspectionDone: false, operationPhase: line.homeDepot ? 'depotInspection' : 'stationInspection',
      displayServiceId: line.homeDepot && SIM.DEPOTS ? SIM.DEPOTS.emptyCode(svc0.id) : (svc0.id || ''),
      endDwelled: false, autoStop: false, terminalReverse: !!line.terminalReverse,
      elapsed: 0, timeScale: TIME_SCALE,
      stationIndex: seek0.idx, lastStationKm: seek0.prev,
      signal: 'L5', signalText: '绿灯 · 前方≥3闭塞分区空闲',
      view: 'poster', hud: true, monitor: true, fog: .34,
      quality: 'high', timeIdx: 0,
      refPanel: false, helpPanel: false,
      /* --- 行车 --- */
      serviceId: svc0.id || 'G303',
      trainId: trainId0,
      trainManual: false,
      trainAtp: train0.atp,
      atp: train0.atp,
      atpSeg: '',
      weather: 'clear', weatherLeft: 95, weatherAuto: true,
      limit: 350, limitReason: 'ATP 350 km/h', limitKind: 'atp',
      zoneName: '', zoneKind: '', inZone: false,
      inUnder: false, underName: '',
      guide: false, guideStation: null, crossing: false,
      junctionNow: null, junctionNext: null, wind: 0,
      violations: 0, maxViolations: 20, violationLog: [],
      warnShown: Object.create(null),
      opposite: true, oppositeHold: false,
      stopGraceKm: 0,          // 当前站的停车宽限终点（越过停车标后按 5 秒换算）
      limitGraceLeft: 0,       // 天气切换后的限速冗余剩余（现实秒）
      headway: 300,            // 固定 5 分钟行车间隔（300 仿真秒）
      /* ---------- V0.2 横向 / 站台（第 2 阶段） ----------
       * 列车从「一维 km」升级为 km + lateral + heading：
       *   lateral  横向偏移（世界单位，**局部坐标**；渲染时取 -lateral 进世界）
       *   heading  航向角（弧度，绕 y；由股道中心线切线计算，与渲染姿态共用）
       *   targetPlatform 目标站台（0 起），platformLabel 供 HUD 显示
       * 物理/限速/停站判定仍然只看 km，横向纯视觉，不改行车规则。 */
      targetPlatform: 0, platformLabel: '', platformCount: 0,
      platformYard: '', platformNote: '',
      lateral: 0, heading: 0, lift: 0, platPlan: null,
      trackRole: 'main', trackIndex: 0,
      doorSide: 'left', cars: ((train0.units || [8]).reduce((a, b) => a + b, 0) || 8), hubNow: null
    };
    const listeners = Object.create(null);
    function on(ev, fn) { (listeners[ev] || (listeners[ev] = [])).push(fn); return api; }
    function emit(ev, data) { (listeners[ev] || []).forEach(f => f(data)); }

    /* ---------- 辅助 ---------- */
    function nextStopStation(km) {
      const sts = line.stations;
      for (let i = 0; i < sts.length; i++)
        if (sts[i].km > km + .05 && sts[i].km <= state.endKm + .05 && FLEET.isStop(state.serviceId, sts[i], line)) return sts[i];
      for (let i = sts.length - 1; i >= 0; i--) if (Math.abs(sts[i].km - state.endKm) < .05) return sts[i];
      return sts[sts.length - 1];
    }
    function operationTarget(stopSt){
      if (state.operationPhase === 'depotRunning') return line.revenueStartKm;
      if (state.operationPhase === 'returnRunning') return line.totalKm;
      if (state.operationPhase === 'enroute' || state.operationPhase === 'passengerReady') return stopSt ? stopSt.km : state.endKm;
      return null;
    }
    function requireInspection(){
      if (state.inspectionDone) return true;
      state.throttle=0;state.cruiseOn=false;state.running=false;
      emit('inspectionRequired',{});return false;
    }
    function startDwell(st, phase, seconds){
      state.speed=0;state.throttle=0;state.brake=1;state.running=false;state.cruiseOn=false;
      state.doorsOpen=true;state.dwellStation=st;state.dwellLeft=seconds;state.operationPhase=phase;
      updateLateral(st,0);
      state.stopGraceKm=0;
      const terminal=phase==='terminalDwell',origin=phase==='originBoarding';
      emit('station',{station:st,stop:true,km:state.km,grade:'exact',offset:0,origin,terminal,
        platform:state.targetPlatform+1,platforms:state.platformCount,yard:state.platformYard,
        yardNote:state.platformNote,doorSide:state.doorSide});
      emit('dwellStart',{station:st,seconds,origin,terminal,platform:state.targetPlatform+1,
        platforms:state.platformCount,yard:state.platformYard,cars:state.cars,doorSide:state.doorSide});
    }
    /* 分段 ATP：线路声明 atpSegments:[{from,to,atp,name}]，缺省全线按 spec.maxSpeed */
    function atpSegAt(km){
      const segs = line.atpSegments || [];
      for (let i = 0; i < segs.length; i++)
        if (km >= segs[i].from && km <= segs[i].to) return segs[i];
      return null;
    }
    function nextAtpSeg(km){
      const segs = line.atpSegments || [];
      for (let i = 0; i < segs.length; i++) if (segs[i].from > km + .05) return segs[i];
      return null;
    }
    /* 接口：站内 ±1km 视为「当前接口」，前方 30km 内取最近的一个做预告 */
    function junctionAt(km){
      const js = line.junctions || [];
      for (let i = 0; i < js.length; i++)
        if (km >= js[i].km - 1 && km <= js[i].km + 1) return js[i];
      return null;
    }
    function junctionAhead(km){
      const js = line.junctions || [];
      for (let i = 0; i < js.length; i++) if (js[i].km > km + 1) return js[i];
      return null;
    }
    function applyService(id) {
      const svc = FLEET.service(id, line);
      /* 玩家手动选择过车型后，切换车次时保留该车型（仍需符合新交路的准入规则）；
       * 只有从未手选或新车次不准入时，才回退到车次默认车型。 */
      const manualId = state.trainManual ? state.trainId : '';
      const keepManual = !!(manualId && FLEET.trainRaw(manualId) &&
        (!FLEET.serviceTrainAllowed || FLEET.serviceTrainAllowed(line, svc, manualId)));
      state.serviceId = svc.id;
      /* 区间车次（如沪宁城际）从 startKm 始发；普通车次为 0 */
      state.startKm = line.homeDepot ? 0 : clamp(line.revenueStartKm != null ? line.revenueStartKm : (Number(svc.startKm) || 0), 0, line.totalKm);
      state.endKm = clamp(line.revenueEndKm != null ? line.revenueEndKm : (Number(svc.endKm) || line.totalKm), state.startKm, line.totalKm);
      state.displayServiceId = line.homeDepot && SIM.DEPOTS ? SIM.DEPOTS.emptyCode(svc.id) : svc.id;
      state.trainId = keepManual ? manualId : (FLEET.defaultTrainFor ? FLEET.defaultTrainFor(line, svc) : svc.defaultTrain);
      state.trainAtp = FLEET.train(state.trainId).atp;
      const seg = atpSegAt(state.km);
      state.atp = Math.min(state.trainAtp, seg ? seg.atp : spec.maxSpeed);
      refreshCars();
      emit('service', { service: svc, train: FLEET.train(state.trainId) });
    }
    function applyTrain(id) {
      /* 准入兜底：车型不在本线（或本车次区间）白名单内时直接拒绝，
       * 不改变当前车型，避免「高寒进南方」「250 档上京广」被绕过 UI 选中。 */
      const svc = FLEET.service(state.serviceId, line);
      if (FLEET.serviceTrainAllowed && !FLEET.serviceTrainAllowed(line, svc, id)) {
        emit('trainDenied', { id: id, reason: FLEET.denyReason(line, svc, id) });
        return;
      }
      const t = FLEET.train(id);
      state.trainId = t.id;
      state.trainManual = true;
      state.trainAtp = t.atp;
      const seg = atpSegAt(state.km);
      state.atp = Math.min(t.atp, seg ? seg.atp : spec.maxSpeed);
      refreshCars();
      emit('train', { train: t });
    }
    function refreshCars() {
      const t = FLEET.trainRaw(state.trainId) || FLEET.train(state.trainId);
      const units = (t && t.units) || [8];
      state.cars = units.reduce((a, b) => a + b, 0) || 8;
    }
    /* ======================================================================
     * V0.2 第 2 阶段：随机站台 + 横向/航向
     * ----------------------------------------------------------------------
     * 站台容量：站台 k 中心在 x = 7.2 + 14.8k，到发线在 x = 14.8i。
     * 列车停在第 k 条到发线（x=14.8k）时正好贴第 k+1 站台，所以可用
     * 站台数 = min(plat, 到发线数 - 1)，k 取 0..可用数-1。
     * 枢纽与终点站每次值乘重新随机选台，小站按车次与站名稳定选台。
     * 同一次进站、乘降和出站共用固定计划；完整通过两端咽喉后才回正线。
     * 航向按股道中心线切线计算，与可见钢轨共用同一几何。
     * ====================================================================== */
    const PLAT_PITCH = 14.8;
    const PLAT_APP = 3.4;      // 进站横移起点（km）
    const PLAT_HOLD = .35;     // 距停车标多远就到位（km）
    const PLAT_RETURN = 2.6;   // 出站回正线距离（km）
    function smoothstep(t) { return t * t * (3 - 2 * t); }
    function platCapacity(st) {
      const p = Math.max(0, Math.min(20, Math.round(st && st.plat == null ? 2 : st.plat)));
      const tr = Math.max(2, Math.min(34, Math.round((st && st.tracks) || 4)));
      return Math.max(0, Math.min(p, tr - 2));
    }
    function seed01(str) {
      let h = 2166136261 >>> 0;
      for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 16777619) >>> 0;
      }
      /* 末轮 avalanche：FNV 的低位在短字符串上分布不够散，
       * 会让相邻几站老是抽到同一个站台。打散一次后 0..3 分布明显均匀。 */
      h ^= h >>> 13;
      h = Math.imul(h, 0x5bd1e995) >>> 0;
      h ^= h >>> 15;
      return (h >>> 0) / 4294967296;
    }
    /* ---- 跨线走廊：判断某里程处「从哪条线来 / 往哪条线去」 ----
     * compose 在拼接时写入 corridorSpans（虚拟段 lineId 为空）。
     * 选站台必须用去向线的场：北京西→阳新 在武汉站从京广跨武九，
     * 应进 9–11 站台的普速城际场（19–20 道武九场），而不是京广高速场。 */
    function corridorLineAt(km, dir) {
      const spans = line.corridorSpans || [];
      if (!spans.length) return line.id;
      let id = '';
      if (dir < 0) {
        for (let i = 0; i < spans.length; i++) {
          if (spans[i].to <= km + .05 && spans[i].lineId) id = spans[i].lineId;
        }
      } else {
        for (let i = 0; i < spans.length; i++) {
          if (spans[i].from >= km - .05 && spans[i].lineId) { id = spans[i].lineId; break; }
        }
      }
      return id || line.id;
    }
    function updateLateral(stopSt, dt) {
      let latTarget = 0, headTarget = 0, liftTarget = 0, hubNow = null;
      let plan = state.platPlan;
      const endName = line.odTo || (line.stations[line.stations.length - 1] || {}).name || '';

      /* ---- 进站选到发线：距停车标 35 km 内、且该站办客 ----
       * 先按「去向线 → 到达线」选场（station_yards.js），再在场内随机；
       * 没有场资料的站退回「前 4 座站台」。
       * 计划范围按实际站场咽喉长度计算，避免大站提前变轨或中途跳回正线。
       * 航向仍封顶 ±12.6°。 */
      if (stopSt && stopSt.kind !== 'yard' && FLEET.isStop(state.serviceId, stopSt, line)) {
        const fresh = !plan || plan.name !== stopSt.name || Math.abs(plan.km - stopSt.km) > .01;
        const throatKm=SIM.TRACK_GEOMETRY.throatLength(stopSt)/((line.spec&&line.spec.unitPerKm)||30);
        if (fresh && stopSt.km - state.km < Math.max(35,throatKm+2)) {
          const n = platCapacity(stopSt);
          if (!n) { state.platPlan = null; plan = null; }
          const Y = SIM.STATION_YARDS;
          if (n) {
            const arrL = corridorLineAt(stopSt.km, -1);
            const depL = corridorLineAt(stopSt.km, +1);
            const sel = Y ? Y.pick(stopSt.name, arrL, depL, endName, n) : null;
            let kMin = clamp(sel ? sel.lo + 1 : 1, 1, n);
            let kMax = clamp(sel ? sel.hi + 1 : (n <= 8 ? n : Math.min(n, 4)), kMin, n);
            const hubRandom=stopSt.kind==='hub'||stopSt.kind==='terminal';
            const r = hubRandom?Math.random():seed01(state.serviceId + '|' + stopSt.name + '|' + stopSt.km);
            const k = kMin + Math.min(kMax - kMin, Math.floor(r * (kMax - kMin + 1)));
            const app = Math.max(clamp(4.2 + k * 1.5, 4.2, 16),throatKm+1);
            plan = state.platPlan = {
              name: stopSt.name, km: stopSt.km, target: k, n: n,
              yard: sel ? sel.yard : '', yardShort: sel ? (sel.short || sel.yard) : '',
              note: sel ? sel.note : '', face: sel ? sel.face : null,
              arrLine: arrL, depLine: depL,
              lateral: k * PLAT_PITCH, app: app,
              ret: throatKm+.6
            };
          }
        }
      }
      if (plan && state.km > plan.km + (plan.ret || PLAT_RETURN) + .6) { plan = state.platPlan = null; }

      const pose = SIM.TRACK_GEOMETRY.routeAt(line, state.km, plan);
      state.hubNow = pose.hub;
      state.lateral = pose.lateral;
      state.heading = pose.heading;
      state.lift = pose.lift;
      state.trackRole = pose.trackRole;
      state.trackIndex = pose.trackIndex;
      state.doorSide = 'left';                    // 站台恒在局部 +x；世界镜像后为列车左侧
      state.targetPlatform = plan ? Math.max(0, plan.target - 1) : 0;
      state.platformCount = plan ? plan.n : 0;
      state.platformYard = plan ? (plan.yard || '') : '';
      state.platformNote = plan ? (plan.note || '') : '';
      state.platformLabel = plan
        ? (plan.target + ' 站台 · ' + (state.trackRole === 'siding' ? '到发线' : '正线') + (plan.yardShort ? (' · ' + plan.yardShort) : ''))
        : '';
    }
    function addViolation(type, text) {
      state.violations++;
      state.violationLog.push({ km: +state.km.toFixed(2), type, text });
      if (state.violationLog.length > 20) state.violationLog.shift();
      emit('violation', { type, text, count: state.violations, max: state.maxViolations });
      if (state.violations > state.maxViolations) {
        state.gameOver = true; state.running = false; state.throttle = 0; state.brake = 1;
        state.speed = 0;
        emit('gameover', { count: state.violations, log: state.violationLog.slice() });
      }
    }

    const api = {
      state, on, emit, SCALES, zones,
      get totalKm() { return line.totalKm; },
      get line() { return line; },

      /* ---------- 统一指令入口 ---------- */
      command(cmd, arg) {
        if (state.gameOver && cmd !== 'restart' && cmd !== 'reset') return state;
        switch (cmd) {
          case 'throttle':
            if (!requireInspection()) break;
            if (state.dwellLeft > 0) { emit('dwellBusy', {}); break; }
            if (state.operationPhase === 'complete') break;
            if (state.operationPhase === 'depotReady') state.operationPhase='depotRunning';
            else if (state.operationPhase === 'passengerReady') state.operationPhase='enroute';
            else if (state.operationPhase === 'returnReady') state.operationPhase='returnRunning';
            state.cruiseOn = false;
            state.throttle = clamp(typeof arg === 'number' ? arg : state.throttle + .08, 0, 1);
            if (state.throttle > 0) {
              state.brake = 0; state.emergency = false; state.running = true;
              if (state.paused) state.paused = false;
              if (state.doorsOpen) { state.doorsOpen = false; emit('depart', { km: state.km }); }
              else if (state.speed<.5) emit('depart',{km:state.km});
            }
            break;
          case 'brake':
            state.cruiseOn = false;
            state.brake = clamp(typeof arg === 'number' ? arg : state.brake + .10, 0, 1);
            if (state.brake > 0) { state.throttle = 0; state.emergency = false; }
            break;
          case 'emergency':
            state.cruiseOn = false;
            state.emergency = true; state.throttle = 0; state.brake = 1; emit('emergency', {});
            break;
          /* 解除紧急制动 / 切除牵引，并在当前速度定速（可停在任意速度） */
          case 'release':
            state.emergency = false; state.throttle = 0; state.brake = 0;
            state.cruiseOn = state.speed > 1.5;
            state.cruiseTarget = state.speed;
            emit('cruise', { on:state.cruiseOn, target:state.speed, from:'release' });
            break;
          /* 定速巡航：arg 缺省取当前速度 */
          case 'cruise':
            if (!requireInspection()) break;
            if (state.dwellLeft > 0) { emit('dwellBusy',{}); break; }
            if (state.operationPhase === 'depotReady') state.operationPhase='depotRunning';
            else if (state.operationPhase === 'passengerReady') state.operationPhase='enroute';
            else if (state.operationPhase === 'returnReady') state.operationPhase='returnRunning';
            state.emergency = false; state.brake = 0;
            state.cruiseTarget = clamp(typeof arg === 'number' ? arg : state.speed, 0, spec.maxSpeed);
            state.cruiseOn = state.cruiseTarget > 1.5;
            if (state.cruiseOn) { state.running = true; state.paused = false;
              if (state.doorsOpen && state.speed < .5) state.doorsOpen = false; }
            emit('cruise', { on:state.cruiseOn, target:state.cruiseTarget, from:'tap' });
            break;
          case 'start':
            if (!requireInspection()) break;
            if (state.operationPhase === 'complete') break;
            if (state.dwellLeft > 0) { emit('dwellBusy', {}); break; }
            if (state.operationPhase === 'depotReady') state.operationPhase='depotRunning';
            else if (state.operationPhase === 'passengerReady') state.operationPhase='enroute';
            else if (state.operationPhase === 'returnReady') state.operationPhase='returnRunning';
            state.cruiseOn = false;
            if (!state.running || state.speed < .5) {
              state.running = true; state.emergency = false;
              state.throttle = .72; state.brake = 0;
              if (state.doorsOpen) { state.doorsOpen = false; }
              emit('depart', { km: state.km, phase:state.operationPhase });
              emit('autostart', {});
            } else { state.throttle = 0; state.brake = .85; }
            break;
          case 'inspectionComplete':
            if (state.inspectionDone) break;
            state.inspectionDone=true;state.doorsOpen=false;state.brake=1;state.throttle=0;
            emit('inspectionComplete',{});
            if (line.homeDepot) {
              state.operationPhase='depotReady';
              state.displayServiceId=SIM.DEPOTS?SIM.DEPOTS.emptyCode(state.serviceId):state.serviceId;
            } else {
              const origin=line.stations.reduce((a,s)=>Math.abs(s.km-state.startKm)<Math.abs(a.km-state.startKm)?s:a,line.stations[0]);
              startDwell(origin,'originBoarding',DWELL_SECONDS);
              const oi=line.stations.indexOf(origin);state.stationIndex=oi+1;state.lastStationKm=origin.km;
            }
            break;
          case 'pause': state.paused = !state.paused; emit('pause', { paused: state.paused }); break;
          case 'reset': api.reset(); break;
          case 'restart': api.reset(); break;
          case 'jump': if(requireInspection())api.jumpTo(arg); break;
          /* 倍速已取消，保留指令兼容旧调用但恒定常速 */
          case 'scale': state.timeScale = TIME_SCALE; break;
          case 'service':
            applyService(arg); api.reset(); emit('serviceChanged', {}); break;
          case 'train': applyTrain(arg); break;
          case 'weather':
            state.weather = arg || 'clear'; state.weatherLeft = 95;
            state.limitGraceLeft = LIMIT_GRACE_SECONDS;
            state.warnShown = Object.create(null);
            emit('weather', { weather: FLEET.weather(state.weather) }); break;
          case 'opposite':
            state.opposite = arg == null ? !state.opposite : !!arg; break;
          case 'view': state.view = arg; emit('view', { view: arg }); break;
          case 'toggle':
            if (arg in state && typeof state[arg] === 'boolean') state[arg] = !state[arg];
            emit('toggle', { key: arg, value: state[arg] }); break;
          case 'set': if (arg && typeof arg === 'object') Object.assign(state, arg); break;
        }
        return state;
      },

      reset() {
        /* 复位回到本次车次的始发里程（区间车次不为 0） */
        const sk = clamp(Number(state.startKm) || 0, 0, line.totalKm);
        const seek = seekIndex(sk);
        Object.assign(state, {
          km: sk, speed: 0, accel: 0, throttle: 0, brake: 0, emergency: false,
          cruiseOn: false, cruiseTarget: 0,
          running: false, paused: false, arrived: false, gameOver: false,
          doorsOpen: false, dwellLeft: 0, dwellStation: null,
          inspectionDone: false, operationPhase: line.homeDepot ? 'depotInspection' : 'stationInspection',
          displayServiceId: line.homeDepot && SIM.DEPOTS ? SIM.DEPOTS.emptyCode(state.serviceId) : state.serviceId,
          endDwelled: false, autoStop: false, terminalReverse: !!line.terminalReverse,
          elapsed: 0, stationIndex: seek.idx, lastStationKm: seek.prev,
          signal: 'L5', signalText: '绿灯 · 前方≥3闭塞分区空闲',
          violations: 0, violationLog: [], warnShown: Object.create(null),
          weather: 'clear', weatherLeft: 95, guide: false, guideStation: null,
          stopGraceKm: 0, limitGraceLeft: 0,
          crossing: false, inZone: false, zoneName: '', zoneKind: '',
          junctionNow: null, junctionNext: null, wind: 0,
          targetPlatform: 0, platformLabel: '', platformCount: 0,
          platformYard: '', platformNote: '',
          lateral: 0, heading: 0, lift: 0, platPlan: null, trackRole: 'main', trackIndex: 0, doorSide: 'left', hubNow: null,
          atp: Math.min(state.trainAtp, (atpSegAt(sk) || {}).atp || spec.maxSpeed),
          atpSeg: (atpSegAt(sk) || {}).name || '',
          limit: state.atp, limitReason: 'ATP ' + state.atp + ' km/h', limitKind: 'atp'
        });
        emit('reset', {});
      },

      jumpTo(km) {
        const target = clamp(Number(km) || 0, 0, line.totalKm);
        const idx = line.stations.findIndex(s => s.km > target);
        const prev = SIM.prevStation(line, target);
        const seg = atpSegAt(target);
        const phase = target < line.revenueStartKm - .05 ? 'depotRunning'
          : target > line.revenueEndKm + .05 ? 'returnRunning' : 'enroute';
        Object.assign(state, {
          km: target, speed: Math.min(state.speed, 160), accel: 0,
          throttle: 0, brake: 0, emergency: false, cruiseOn: false, arrived: false,
          running: state.speed > 1, doorsOpen: false, dwellLeft: 0, dwellStation: null,
          operationPhase: phase,
          displayServiceId: phase === 'returnRunning' && SIM.DEPOTS ? SIM.DEPOTS.emptyCode(state.serviceId) : state.serviceId,
          endDwelled: false, autoStop: false, stopGraceKm: 0,
          stationIndex: idx < 0 ? line.stations.length : idx,
          lastStationKm: prev ? prev.km : -999,
          atpSeg: seg ? seg.name : '',
          atp: Math.min(state.trainAtp, seg ? seg.atp : spec.maxSpeed),
          junctionNow: junctionAt(target), junctionNext: junctionAhead(target),
          warnShown: Object.create(null),
          lateral: 0, heading: 0, lift: 0, platPlan: null, targetPlatform: 0, trackRole: 'main', trackIndex: 0,
          platformLabel: '', platformCount: 0, platformYard: '', platformNote: '', hubNow: null
        });
        emit('jump', { km: target });
      },

      /* ---------- 每帧 ---------- */
      step(dt) {
        if (!(dt > 0)) return state;
        if (dt > .12) dt = .12;
        if (state.paused || state.gameOver) return state;
        if (!state.inspectionDone) { updateLateral(nextStopStation(state.km),dt); return state; }

        /* 1. 天气（按现实秒计时，随机切换；兰新按线路天气池抽大风/沙尘） */
        state.weatherLeft -= dt;
        if (state.weatherAuto && state.weatherLeft <= 0) {
          const cur = state.weather;
          let next = FLEET.pickWeather(Math.random, line);
          if (next === cur) next = 'clear';
          state.weather = next; state.weatherLeft = 70 + Math.random() * 90;
          state.warnShown = Object.create(null);
          state.limitGraceLeft = LIMIT_GRACE_SECONDS;
          emit('weather', { weather: FLEET.weather(next), grace: LIMIT_GRACE_SECONDS });
        }
        state.wind = FLEET.weather(state.weather).wind ? 1 : 0;

        /* 2. 乘降作业：停站倒计时（现实秒，不受倍速影响） */
        if (state.dwellLeft > 0) {
          state.cruiseOn = false;
          state.dwellLeft = Math.max(0, state.dwellLeft - dt);
          state.throttle = 0; state.brake = 1; state.speed = 0;
          if (state.dwellLeft === 0) {
            state.doorsOpen = false;
            const phase=state.operationPhase,st=state.dwellStation;
            emit('dwellEnd', { station: st, phase });
            if (phase==='originBoarding') {
              state.operationPhase='passengerReady';state.displayServiceId=state.serviceId;
              emit('originReady',{station:st});
            } else if (phase==='terminalDwell') {
              if (line.returnDepot) {
                state.operationPhase='returnReady';state.displayServiceId=SIM.DEPOTS?SIM.DEPOTS.emptyCode(state.serviceId):state.serviceId;
                emit('returnReady',{station:st,depot:line.returnDepot,serviceId:state.displayServiceId});
              } else {
                state.operationPhase='complete';state.arrived=true;state.running=false;
                emit('arrive',{km:state.km,station:st});
              }
            } else if (phase==='stationDwell') state.operationPhase='enroute';
          }
          return state;
        }

        const d = dt * state.timeScale;
        const secOf = dkm => dkm * 3600 / Math.max(1, state.speed) / Math.max(1, state.timeScale);

        /* 3. 分段 ATP：机车 ATP 与区段 ATP 取低值（徐兰 350→宝兰 250 / 兰新 250） */
        const seg = atpSegAt(state.km);
        state.atpSeg = seg ? seg.name : '';
        state.atp = Math.min(state.trainAtp, seg ? seg.atp : spec.maxSpeed);

        /* 3b. 引导进站 / 跨站判定 */
        const stopSt = nextStopStation(state.km);
        const dStop = stopSt.km - state.km;
        /* V0.2：每帧更新站台横移 / 枢纽联络线姿态（纯视觉，不影响 km 物理） */
        updateLateral(stopSt, dt);
        state.guide = dStop > 0 && dStop < 2.0 && FLEET.isStop(state.serviceId, stopSt, line);
        state.guideStation = state.guide ? stopSt : null;
        const nextAny = SIM.nextStation(line, state.km);
        state.crossing = !!nextAny && nextAny.kind !== 'yard' &&
          !FLEET.isStop(state.serviceId, nextAny, line) && (nextAny.km - state.km) < 3;

        /* 4. 当前限速 */
        const guideLimit = state.guide ? FLEET.LIMIT.GUIDE : null;
        const lim = FLEET.limitAt(state.km, {
          zones, atp: state.atp, weather: state.weather, guide: guideLimit
        });

        /* 4a. 分段降速预告：进入下一 ATP 段前 atpWarnKm（缺省 10km，或 5 秒）
         * 就把目标限速压到下一段值，形成可感知的减速过程，而不是边界处突变。
         * 徐兰 350→250 在 ×12 常速下需要约 16km 制动距离，故该线放大到 25km。 */
        let dropSeg = null;
        const ns = nextAtpSeg(state.km);
        const atpWarnKm = line.atpWarnKm || 10;
        const targetBeforeDrop = operationTarget(stopSt);
        if (ns && ns.atp < state.atp && (targetBeforeDrop == null || ns.from < targetBeforeDrop - .05)) {
          const dkm = ns.from - state.km;
          if (dkm > 0 && (dkm <= atpWarnKm || secOf(dkm) <= WARN_SECONDS)) {
            dropSeg = ns;
            if (ns.atp < lim.limit) {
              lim.limit = ns.atp; lim.kind = 'atpDrop';
              lim.reason = ns.name + ' ' + ns.atp + ' km/h · 前方 ' + dkm.toFixed(1) + ' km 降速';
            }
          }
        }
        state.limit = lim.limit;
        state.limitReason = lim.reason;
        state.limitKind = lim.kind;
        state.inZone = !!lim.zone;
        state.zoneName = lim.zone ? lim.zone.name : '';
        state.zoneKind = lim.zone ? lim.zone.kind : '';

        /* 4b. 地下区段：进入 / 驶出各发一次事件（HUD 横幅、灯光切换用） */
        const ug = SIM.undergroundAt ? SIM.undergroundAt(line, state.km) : null;
        const wasUnder = state.inUnder;
        state.inUnder = !!ug;
        state.underName = ug ? ug.name : '';
        if (state.inUnder !== wasUnder) {
          emit(state.inUnder ? 'underEnter' : 'underExit',
            { name: state.underName, km: state.km, limit: ug ? ug.limit : null });
          /* 进入地下自动开灯由 app 订阅 underEnter 处理，规则层不碰渲染 */
        }

        /* 4c. 线路接口（郑州东 / 徐州东 / 西安北 / 兰州西 / 乌鲁木齐）：
         * 到站前后 1km 播报一次，HUD 常驻显示当前与前方接口。 */
        const jn = junctionAt(state.km);
        const prevJn = state.junctionNow;
        state.junctionNow = jn;
        state.junctionNext = junctionAhead(state.km);
        if (jn && (!prevJn || prevJn.name !== jn.name) && !state.warnShown['j' + jn.km]) {
          state.warnShown['j' + jn.km] = true;
          emit('junction', { junction: jn, km: state.km });
        }

        /* 5. 限速预警：桥隧 / 风区 + 引导进站。
         * 兰新站距极大，按「提前 warnAheadKm 或 5 秒，先到者」触发。 */
        const warnKm = line.warnAheadKm || 0;
        const up = FLEET.upcoming(state.km, { zones, atp: state.atp, weather: state.weather });
        if (up && state.speed > 5) {
          const dkm = up.km - state.km, sec = secOf(dkm);
          const hit = dkm > 0 && (sec <= WARN_SECONDS || (warnKm && dkm <= warnKm));
          if (hit && !state.warnShown['z' + up.km]) {
            state.warnShown['z' + up.km] = true;
            emit('warning', { seconds: Math.max(1, sec), km: up.km, limit: up.limit,
              name: up.name, kind: up.kind, ahead: dkm });
          }
        }
        if (dropSeg && state.speed > 5 && !state.warnShown['a' + dropSeg.from]) {
          state.warnShown['a' + dropSeg.from] = true;
          emit('warning', { seconds: Math.max(1, secOf(dropSeg.from - state.km)),
            km: dropSeg.from, limit: dropSeg.atp, name: dropSeg.name + ' 分段降速',
            kind: 'atpDrop', ahead: dropSeg.from - state.km });
        }
        if (state.guide && state.speed > 5 && !state.warnShown['g' + stopSt.km]) {
          const sec = secOf(dStop);
          if (sec > 0 && sec <= WARN_SECONDS) {
            state.warnShown['g' + stopSt.km] = true;
            emit('warning', { seconds: sec, km: stopSt.km, limit: FLEET.LIMIT.GUIDE,
              name: stopSt.name + '站 引导进站', kind: 'guide', ahead: dStop });
          }
        }

        /* 6. 定速巡航：自动匹配牵引 / 制动，把速度稳在目标值（单击锁定） */
        if (state.cruiseOn) {
          const err = state.cruiseTarget - state.speed;
          const hold = (.0019 * state.speed + .035) / 4.6;   // 抵消基本阻力所需牵引
          if (state.cruiseTarget <= 1.5 || state.speed < .2) {
            state.cruiseOn = false; state.throttle = 0; state.brake = 1;
          } else if (err < -1.2) {
            state.throttle = 0; state.brake = clamp(-err * .012, .05, .72);
          } else if (err > 1.2) {
            state.throttle = clamp(hold + err * .012, 0, 1); state.brake = 0;
          } else {
            state.throttle = clamp(hold, 0, 1); state.brake = 0;
          }
        }

        /* 6b. 终点自动对标停车 ----------
         * 以前的兜底是「剩 1.2 km 就 -2.4 硬顶」，350 km/h 进站根本刹不住，
         * 表现是一头撞进终点站、km 被钳住再滑停。
         * 现在按 v² = 2as 反算：距终点 8 km 内，实时算出「要停住需要多大减速度」，
         * 需要多少就给多少制动（上限 1.7 m/s² 常用制动），
         * 最后 120 m 再收一次口，保证车头压在停车标上。
         */
        const stopKmE = operationTarget(stopSt);
        const dEnd = stopKmE == null ? Infinity : stopKmE - state.km;
        if (dEnd > 0 && dEnd < 9 && state.running && !state.arrived && state.dwellLeft <= 0) {
          /* 目标速度曲线：v_target = √(2·a·s)，a 取 0.85 m/s²（舒适制动）。
           * 只按「临界减速度」硬算会一路 -0.35 死刹，最后 1.7 km 以 23 km/h 爬行；
           * 改成跟曲线走：超了才刹、超得越多刹得越狠，接近目标就松闸。 */
          const vMs = state.speed / 3.6;
          const sM = Math.max(4, dEnd * 1000);
          /* 两段式目标速度：终点前 2 km 会切「引导进站 120」，
           * 所以「到 2 km 处必须已经降到 120」。只跟停车曲线走，
           * 2 km 处目标会从 210 阶跃到 120，实际就是冲进引导区被 ATP 一把刹死。 */
          /* 引导进站限速 120，但判定是「超过 2 km/h 就记违规」，
           * 所以目标压到 116、过渡点提前到 2.2 km，留出制动余量。 */
          /* a 必须按「从 2 km 处的 120 反推到 5.5 km 处刚好 350」来取：
           * a = (97² − 33.3²) / (2×3500) ≈ 1.2 m/s²。
           * 之前取 0.85 时，曲线在 5.5 km 处只到 444 km/h（等于不限制），
           * 350 一路冲到 2 km 才被压到 116，来不及减速，直接触发 ATP 紧刹。 */
          const A_BRAKE = 1.2;
          const VG = 116 / 3.6;
          let vTgt = sM > 2000
            ? Math.sqrt(VG * VG + 2 * A_BRAKE * (sM - 2000))
            : Math.min(VG, Math.sqrt(2 * A_BRAKE * Math.max(2, sM)));

          /* 还要遵守「当前限速」和「前方更低限速」：
           * 跨线径路末端可能接 160 / 80 的联络线，只按停车曲线算会带着 300
           * 冲进 160 区，被 ATP 一把刹停在离终点 1 km 的地方。
           * 这里对前方 12 km 内的降速段做一次预告，按 v²=2as 反推允许速度。 */
          vTgt = Math.min(vTgt, Math.max(30, (state.limit || 350) - 5) / 3.6);
          const segsA = line.atpSegments || (line.spec && line.spec.atpSegments) || [];
          for (let si = 0; si < segsA.length; si++) {
            const sg = segsA[si];
            if (!(sg.from > state.km)) continue;
            const dTo = (sg.from - state.km) * 1000;
            if (dTo > 12000) break;
            const vTo = Math.max(60, sg.atp) / 3.6;
            vTgt = Math.min(vTgt, Math.sqrt(vTo * vTo + 2 * .8 * Math.max(0, dTo)));
            break;
          }
          state.autoStop = true; state.cruiseOn = false;
          /* 系统接管停车期间，ATP 不再插手：
           * 终点前 2 km 限速会从 160/350 一步降到 120，ATP 是「瞬时超 2 就记违规、
           * 超 15 就紧急制动」，一进区就把车钉死在半路。这里刷一个短冗余，
           * 由自动对标自己平滑减到 120 以下（真实 ATP 也是车载设备连续控速）。 */
          if (state.speed > state.limit + 1) state.limitGraceLeft = Math.max(state.limitGraceLeft, 3);
          /* 纯比例控制（每帧重设，不累积）：
           * 之前用 Math.max(state.brake, ...) 累积制动力，一旦给出去就留在那儿，
           * 结果在 2 km 处刹过头掉到 54 km/h，再补牵引又冲上去，来回振荡。
           * 现在按当前速度与目标速度的差直接算制动力，差多少给多少。 */
          const errV = vMs - vTgt;          // >0 超速，<0 低于目标
          if (errV > .2) {
            state.brake = Math.min(1, .22 + errV * .16);
            state.throttle = 0;
          } else if (errV < -3) {
            state.throttle = Math.min(.5, (-errV - 3) * .05);
            state.brake = 0;
          } else {
            state.brake = 0; state.throttle = 0;
          }
          /* 末端 120 m：限速贴站，避免最后一脚刹得太狠或冲过标线 */
          if (dEnd < .12) {
            const vCap = Math.sqrt(2 * 1.2 * Math.max(2, dEnd * 1000));
            if (vMs > vCap) state.brake = 1;
            state.throttle = 0; state.autoStop = true;
          }
          /* 30 m 内、车速 < 2 km/h：视为司机对标微调，直接吸附到停车标，
             否则可能出现「停在标线前 8 米、永远到不了终点」的死锁。 */
          if (dEnd < .03 && state.speed < 2) {
            state.km = stopKmE; state.speed = 0;
          }
          /* 被 ATP 急刹停在半路（速度 0、还没到终点）：自动对标自己补一点牵引起步，
             否则会僵在那儿永远到不了站。 */
          if (state.speed < .5 && dEnd > .05 && !state.emergency) {
            state.throttle = Math.max(state.throttle, .32);
            state.brake = 0;
          }
        } else if (state.autoStop && dEnd > 9) {
          state.autoStop = false;
        }

        /* 7. 物理 */
        let a;
        if (state.emergency) a = -9.2;
        else a = state.throttle * 4.6 - state.brake * 6.4 - .0019 * state.speed - .035;
        const remain = (state.operationPhase==='returnRunning'?line.totalKm:(state.endKm || line.totalKm)) - state.km;
        if (remain < .12) { a = Math.min(a, -2.4); state.throttle = 0; state.brake = Math.max(state.brake, .6); state.cruiseOn = false; }
        const prevSpeed = state.speed;
        state.speed = clamp(state.speed + a * d, 0, spec.maxSpeed);
        state.accel = d > 0 ? (state.speed - prevSpeed) / d : 0;
        if (state.speed < .05) { state.speed = 0; state.accel = 0; }
        state.km += state.speed / 3.6 * d / 1000;
        state.elapsed += d;

        /* 7. ATP / 违规判定（带冷却，避免每帧重复计数）
         * 天气刚切换的 LIMIT_GRACE_SECONDS 内不记违规：
         * 限速是瞬间降下来的，玩家需要时间反应与减速。冗余期内只提示不计数。 */
        state._vCool = Math.max(0, (state._vCool || 0) - dt);
        state.limitGraceLeft = Math.max(0, (state.limitGraceLeft || 0) - dt);
        const over = state.speed - state.limit;
        if (over > 2 && state.limitGraceLeft > 0 && !state.warnShown['lg']) {
          state.warnShown['lg'] = true;
          emit('limitGrace', { left: Math.ceil(state.limitGraceLeft), limit: state.limit, over: Math.round(over) });
        }
        if (over > 2 && state._vCool === 0 && state.emergency === false && state.limitGraceLeft <= 0) {
          state._vCool = 6;
          let type = 'ATP', text = 'ATP 超速 ' + Math.round(over) + ' km/h（限速 ' + state.limit + '）';
          if (state.limitKind === 'tunnel') { type = '桥隧'; text = '隧道内超速 · 限速 ' + state.limit + ' km/h'; }
          else if (state.limitKind === 'underwater') { type = '桥隧'; text = '水下隧道超速 · 限速 ' + state.limit + ' km/h'; }
          else if (state.limitKind === 'underground') { type = '地下段'; text = '地下区段超速 · 限速 ' + state.limit + ' km/h'; }
          else if (state.limitKind === 'bridge') { type = '桥隧'; text = '大桥上超速 · 限速 ' + state.limit + ' km/h'; }
          else if (state.limitKind === 'wind') { type = '风区'; text = '风区超速 · 限速 ' + state.limit + ' km/h'; }
          else if (state.limitKind === 'limit') { type = '限速'; text = '区段限速 ' + state.limit + ' km/h 超速'; }
          else if (state.limitKind === 'weather') { type = '天气'; text = FLEET.weather(state.weather).name + '超速 · 限速 ' + state.limit + ' km/h'; }
          else if (state.limitKind === 'guide') { type = '进站'; text = '引导进站超速 · 限速 ' + state.limit + ' km/h'; }
          else if (state.limitKind === 'atpDrop') { type = '降速'; text = '分段降速超速 · 限速 ' + state.limit + ' km/h'; }
          addViolation(type, text);
          if (over > 15) { state.emergency = true; state.throttle = 0; state.brake = 1; emit('atpBrake', {}); }
        }
        if (state.emergency && state.speed === 0) state.emergency = false;

        /* 8. 逐站事件：停靠办客 / 跨站 / 停车标偏差判定
         * ---------------------------------------------------------------
         * 停站办客（国铁的对标停车要求）：
         *   · 距动车组停车位置 STOP_REMIND 内 → 提前播报目标里程与容差（可提前减速）
         *   · 进入对标带（停车位置 ±STOP_MARK_SLACK）→ 开始判定
         *       |km − 停车标| ≤ 120 m  → 精准对标，零惩罚
         *       |km − 停车标| ≤ 350 m  → 冗余内，允许停靠（仅提示偏差）
         *       > 350 m                → 超出冗余，判定违规
         *   · 未停稳就冲过冗余带       → 未按停车标停车，判定违规
         */
        const stations = line.stations;
        /* 站序越界保护：jumpTo / 外部注入 stationIndex 时可能给出负数或超界，
           直接取 stations[i] 会得到 undefined 并在 st.km 上抛错。 */
        if (state.stationIndex < 0) state.stationIndex = 0;
        for (let i = state.stationIndex; i < stations.length; i++) {
          const st = stations[i];
          if (!st) break;
          if (i === 0 && state.km < .5) { state.stationIndex = 1; state.lastStationKm = 0; continue; }
          const shouldStop = FLEET.isStop(state.serviceId, st, line);
          /* 已冲过该站太远（历史站 / 跳站 / 高速冲过）→ 跳过，不重放。
             判定线取「宽限终点」与「停车位置 + 0.5 km」的较大值，
             保证 5 秒宽限段还没走完时不会提前跳过该站。
             兜底：本应停靠却从没停过（一帧位移跨过整站、或高速直接冲过）时
             在这里补判违规 —— 否则「跳过」会把违规吞掉，玩家冲过站也不扣分。 */
          const skipLine = Math.max(st.km + STOP_MARK_SLACK + .5, state.stopGraceKm || 0);
          if (state.km > skipLine) {
            if (shouldStop && state.lastStationKm < st.km) {
              addViolation('停车位置', '未在动车组停车位置停车 · ' + st.name + '站（越过停车位置 ' +
                Math.round((state.km - st.km) * 1000) + ' m 仍未停稳）');
              emit('station', { station: st, stop: false, missed: true, km: state.km });
            }
            state.lastStationKm = st.km;
            state.stationIndex = i + 1;
            state.stopGraceKm = 0;
            continue;
          }

          /* 不办理客运的站（越行站 / 停办站）：直接跨过 */
          if (!shouldStop) {
            if (state.km >= st.km - .30) {
              emit('station', { station: st, stop: false, cross: true, km: state.km });
              state.lastStationKm = st.km;
              state.stationIndex = i + 1;
            }
            break;
          }

          /* ---- 提前 5 秒预警 ----
           * 预警距离按当前速度换算（不含时间压缩）：speed/3.6 × 5 秒。
           * 慢速时不足 280 m 按 280 m 兜底，避免进站前才提示来不及反应；
           * 上限仍用 STOP_REMIND(1.6km)，防止超高速时预警距离离谱。 */
          const off = Math.abs(state.km - st.km);
          const aheadK = st.km - state.km;
          if (aheadK > 0 && !state.warnShown['m' + st.km]) {
            const mps = Math.max(1, state.speed) / 3.6;
            const warnKm = Math.max(.28, Math.min(STOP_REMIND, mps * STOP_WARN_SECONDS / 1000));
            if (aheadK <= warnKm) {
              state.warnShown['m' + st.km] = true;
              state.stopGraceKm = 0;
              emit('stopMark', {
                station: st, km: st.km, offset: off, ahead: aheadK,
                tol: STOP_MARK_TOL, slack: STOP_MARK_SLACK,
                seconds: Math.max(1, Math.round(aheadK * 1000 / mps))
              });
            }
          }

          /* 尚未进入对标带：继续接近，不作判定 */
          if (state.km < st.km - STOP_MARK_SLACK) break;

          /* ---- 停车判定 ----
           * 只要最终停稳就**不判违规**（越过停车标也算 'late' 晚点对标）。
           * 「未按停车标停车」只在一种情况下计违规：
           *   越过停车标后，走过的距离已超过 5 秒换算的宽限段，仍未停稳。
           * 宽限段在越标那一刻按当时车速定死（speed/3.6 × 5s，最少 350 m），
           * 避免减速过程中宽限距离不断缩短导致判定漂移。 */
          /* 宽限终点：**一越过停车标就定死**（不等超过 350 m 冗余带），
             按越标瞬间的车速换算 5 秒滑行距离，最少用 350 m 冗余兜底。
             若等到超过冗余带才计算，那时车速已被制动拉低，算出的宽限段会
             比已经越过的距离还短，会立刻误判违规。 */
          if (state.km > st.km && !state.stopGraceKm) {
            const mps = Math.max(1, state.speed) / 3.6;
            state.stopGraceKm = st.km + Math.max(STOP_MARK_SLACK, mps * STOP_GRACE_SECONDS / 1000);
          }

          if (state.speed < 3) {
            /* 已停稳：按偏差分级（全部不判违规） */
            let grade = 'exact', note = '';
            if (off > STOP_MARK_SLACK) {
              grade = 'late';
              note = st.name + '站 晚点对标 · 越过动车组停车位置 ' + Math.round(off * 1000) +
                     ' m 后停稳（5 秒宽限内，不判违规）';
            } else if (off > STOP_MARK_TOL) {
              grade = 'slack';
              note = st.name + '站 停车位置偏差 ' + Math.round(off * 1000) + ' m（在 ±' +
                     Math.round(STOP_MARK_SLACK * 1000) + ' m 冗余内，允许）';
            }
            const atOrigin=state.operationPhase==='depotRunning'&&Math.abs(st.km-line.revenueStartKm)<.4;
            const atTerminal=Math.abs(st.km-state.endKm)<.4&&state.operationPhase!=='returnRunning';
            const phase=atOrigin?'originBoarding':(atTerminal?'terminalDwell':'stationDwell');
            startDwell(st,phase,atTerminal?DWELL_SECONDS+3:DWELL_SECONDS);
            if(atTerminal)state.endDwelled=true;
            state.lastStationKm = st.km;
            state.stationIndex = i + 1;
          } else if (state.stopGraceKm && state.km > state.stopGraceKm) {
            /* 宽限段走完仍未停稳 → 未按停车标停车 */
            addViolation('停车位置', '未在动车组停车位置停车 · ' + st.name + '站（越过停车位置 ' +
              Math.round(off * 1000) + ' m，超出 ' + STOP_GRACE_SECONDS + ' 秒宽限）');
            emit('station', { station: st, stop: false, missed: true, km: state.km });
            state.lastStationKm = st.km;
            state.stationIndex = i + 1;
            state.stopGraceKm = 0;
          } else if (state.stopGraceKm) {
            /* 仍在 5 秒宽限内：提示一次，让玩家知道还有余地，不推进站序 */
            if (!state.warnShown['g' + st.km]) {
              state.warnShown['g' + st.km] = true;
              emit('stopGrace', { station: st, km: st.km,
                left: Math.max(0, state.stopGraceKm - state.km) });
            }
          }
          break;   /* 本帧只处理一站，等它停稳或驶离 */
        }

        /* 9. 信号机状态（右上角展示） */
        const dNext = nextAny ? nextAny.km - state.km : remain;
        if (state.gameOver) { state.signal = 'R'; state.signalText = '红灯 · 行车许可收回'; }
        else if (state.dwellLeft > 0) { state.signal = 'L0'; state.signalText = '停车 · 乘降作业中'; }
        else if (state.guide) { state.signal = 'LU'; state.signalText = '绿黄 · 引导进站 ' + (state.guideStation || {}).name; }
        else if (state.speed < 1) { state.signal = 'L0'; state.signalText = '停车 · 待发车'; }
        else if (dNext < 3 || remain < 3) { state.signal = 'U'; state.signalText = '黄灯 · 前方 1 分区空闲'; }
        else if (state.inUnder) { state.signal = 'L5'; state.signalText = '绿灯 · 地下区段 · ' + state.underName; }
        else if (state.inZone) { state.signal = 'LU'; state.signalText = '绿黄 · ' + state.zoneName + ' 限速'; }
        else { state.signal = 'L5'; state.signalText = '绿灯 · 前方≥3闭塞分区空闲'; }

        /* 10. 出入所端点：回库不开客门，停稳后完成本次值乘。 */
        if (state.operationPhase==='returnRunning' && state.km>=line.totalKm-.0001) {
          state.km=line.totalKm;state.speed=0;state.throttle=0;state.brake=1;state.running=false;
          state.doorsOpen=false;state.operationPhase='complete';state.arrived=true;
          emit('stabled',{depot:line.returnDepot,serviceId:state.displayServiceId,km:state.km});
          emit('arrive',{km:state.km,station:state.dwellStation,stabled:true});
        } else if (!line.homeDepot&&!line.returnDepot&&state.km>=state.endKm&&state.operationPhase==='enroute') {
          state.km=state.endKm;
        }
        return state;
      },

      /* ---------- HUD 快照 ---------- */
      snapshot() {
        const next = SIM.nextStation(line, state.km),
              prev = SIM.prevStation(line, state.km),
              seg = SIM.segmentAt(line, state.km),
              biome = SIM.biomeAt(line, state.km),
              st = SIM.stationAt(line, state.km, .45);
        return {
          km: state.km, speed: state.speed, accel: state.accel,
          throttle: state.throttle, brake: state.brake,
          remain: Math.max(0, (state.endKm || line.totalKm) - state.km),
          toNext: Math.max(0, next.km - state.km),
          progress: clamp((state.km - (state.startKm || 0)) /
            Math.max(1, (state.endKm || line.totalKm) - (state.startKm || 0)) * 100, 0, 100),
          next, prev, segment: seg, biome, atStation: st,
          signal: state.signal, signalText: state.signalText,
          limit: state.limit, limitReason: state.limitReason, limitKind: state.limitKind,
          inZone: state.inZone, zoneName: state.zoneName, zoneKind: state.zoneKind,
          guide: state.guide, guideStation: state.guideStation, crossing: state.crossing,
          weather: state.weather, weatherName: FLEET.weather(state.weather).name,
          weatherLimit: FLEET.weather(state.weather).limit,
          service: FLEET.service(state.serviceId, line), train: FLEET.train(state.trainId),
          displayServiceId: state.displayServiceId, inspectionDone: state.inspectionDone, operationPhase: state.operationPhase,
          atp: state.atp, trainAtp: state.trainAtp, atpSeg: state.atpSeg,
          junctionNow: state.junctionNow, junctionNext: state.junctionNext,
          junctions: line.junctions || [], wind: state.wind,
          headway: state.headway || 300, oppositeHold: !!state.oppositeHold,
          /* 沿线气温（°C）：仅高寒线声明 spec.temperature 时有值 */
          temperature: SIM.temperatureAt ? SIM.temperatureAt(line, state.km) : null,
          /* 低温限速：kind==='cold' 的限速区（高寒线专属） */
          coldLimit: state.limitKind === 'cold' ? state.limit : null,
          coldName: state.limitKind === 'cold' ? state.zoneName : '',
          violations: state.violations, maxViolations: state.maxViolations,
          violationLog: state.violationLog, gameOver: state.gameOver,
          dwellLeft: state.dwellLeft, doorsOpen: state.doorsOpen,
          status: statusText(st),
          elapsed: state.elapsed, arrived: state.arrived,
          paused: state.paused, emergency: state.emergency,
          inUnder: state.inUnder, underName: state.underName,
          cruiseOn: state.cruiseOn, cruiseTarget: state.cruiseTarget,
          timeScale: state.timeScale,
          /* V0.2：横向 / 站台 / 枢纽联络线（HUD 与渲染共用） */
          lateral: state.lateral, heading: state.heading, lift: state.lift,
          trackRole: state.trackRole, trackIndex: state.trackIndex,
          targetPlatform: state.targetPlatform, platformLabel: state.platformLabel,
          platformCount: state.platformCount, platformYard: state.platformYard,
          platformNote: state.platformNote, doorSide: state.doorSide,
          cars: state.cars, hubNow: state.hubNow
        };
      }
    };
    function statusText(st) {
      if (!state.inspectionDone) return '车前检查 · 牵引锁闭';
      if (state.operationPhase==='originBoarding'&&state.dwellLeft>0)return '始发上客 · '+Math.ceil(state.dwellLeft)+'s';
      if (state.operationPhase==='terminalDwell'&&state.dwellLeft>0)return '终到乘降 · '+Math.ceil(state.dwellLeft)+'s';
      const phaseText={depotReady:'出库待发',depotRunning:'出库运行 · '+state.displayServiceId,
        originBoarding:'始发上客',passengerReady:'乘降完毕 · 待发',returnReady:'回库待发 · '+state.displayServiceId,
        returnRunning:'回库运行 · '+state.displayServiceId,complete:line.returnDepot?'回库完毕 · 已停妥':'终到完毕 · 已停妥'};
      if (phaseText[state.operationPhase] && state.dwellLeft<=0) return phaseText[state.operationPhase];
      if (state.gameOver) return '行车事故 · 仿真结束';
      if (state.dwellLeft > 0) return '乘降作业 · ' + Math.ceil(state.dwellLeft) + 's';
      if (state.arrived) return '终点到达';
      if (state.paused) return '仿真暂停';
      if (state.emergency && state.speed > 0) return '紧急制动 · 可随时定速';
      if (state.cruiseOn) return '定速巡航 ' + Math.round(state.cruiseTarget) + ' km/h';
      if (state.guide) return '引导进站 · ' + (state.guideStation || {}).name;
      if (state.crossing) return '跨站通过';
      if (state.brake > .05 && state.speed > 0) return '制动减速';
      if (state.speed < 1) return st ? '站台停靠' : '待发车';
      if (st) return state.speed < 3 ? '停靠 ' + st.name + '站' : '通过 ' + st.name + '站';
      if (state.inZone) return (state.zoneKind === 'tunnel' ? '隧道'
        : state.zoneKind === 'bridge' ? '大桥'
        : state.zoneKind === 'wind' ? '风区' : '限速') + '限速运行';
      if (state.accel > .25) return '加速运行';
      return '恒速运行';
    }
    return api;
  };
})(window);
