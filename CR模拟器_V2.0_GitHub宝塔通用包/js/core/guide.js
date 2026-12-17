/* ==========================================================================
 * guide.js — 沿途讲解引擎（骨架）
 * --------------------------------------------------------------------------
 * 目标：列车运行到某个位置时，自动播一条「风土人情 / 工程 / 地理」旁白。
 * 引擎只负责「什么时候播、播多久、播完怎么办」，内容全部来自数据文件：
 *
 *   js/data/guide_<lineId>.js
 *   SIM.registerGuide('jingguang', [
 *     { between:['石家庄','安阳东'], t:.5, title:'…', text:'…', dur:45 },
 *     { at:1204, title:'…', text:'…' }          // 也可以直接给里程
 *   ])
 *
 * 设计要点
 *   1) 锚点优先用 between（两个站之间的比例位置），而不是写死里程：
 *      同一条线不同车次停站不同，写死 50 km 一段会把讲解插在奇怪的地方；
 *      用「区间中点」慢车自动压缩、标杆自动铺开。
 *   2) 讲解不打断驾驶：旁白条可读、可跳过、不弹窗、不抢焦点。
 *   3) 越过锚点 8 km 还没播（跳站 / 加速）就跳过，不补播，避免一次性刷屏。
 *   4) 暂停时计时暂停；复位后可以重看（reset）。
 * ========================================================================== */
(function (global) {
  const SIM = global.SIM = global.SIM || {};

  /* lineId -> 原始条目（未解析锚点） */
  const PACKS = Object.create(null);

  function registerGuide(lineId, items) {
    if (!lineId) return 0;
    PACKS[lineId] = (items || []).slice();
    return PACKS[lineId].length;
  }
  function hasGuide(lineId) { return !!PACKS[lineId]; }
  function listGuides() { return Object.keys(PACKS); }

  /* 一条线可能由多条原始线路拼成（跨线径路）：把各线的讲解包合并。
   * 单条线路仍然只用自己的包。 */
  function packsFor(line) {
    if (!line) return [];
    if (PACKS[line.id]) return [line.id];
    if (line.usedLines && line.usedLines.length) {
      return line.usedLines.filter(id => PACKS[id]);
    }
    return [];
  }
  function hasGuideFor(line) { return packsFor(line).length > 0; }

  /* 把 between 解析成里程；找不到站就丢弃这条（不报错，避免一条坏数据毁整包） */
  function resolve(items, line) {
    const out = [];
    (items || []).forEach(raw => {
      let at = Number(raw.at);
      if (raw.between && raw.between.length === 2) {
        const a = line.stations.find(s => s.name === raw.between[0]);
        const b = line.stations.find(s => s.name === raw.between[1]);
        if (a && b) {
          const t = raw.t == null ? .5 : Math.max(0, Math.min(1, raw.t));
          at = a.km + (b.km - a.km) * t;
        }
      }
      if (!isFinite(at) || at <= 0) return;
      out.push({
        at: +at.toFixed(2),
        title: raw.title || '',
        text: raw.text || '',
        dur: Math.max(8, Number(raw.dur) || 40),
        tag: raw.tag || '',
        src: raw.src || '',          // 资料出处，方便以后核对
        played: false
      });
    });
    out.sort((x, y) => x.at - y.at);
    return out;
  }

  /**
   * 创建一条线路的讲解器。
   * @param {object} line   线路对象（引擎给的合成线也可以，按 line.id 找包）
   * @param {object} opt    { ui:{narrate,hide,progress}, onPlay }
   */
  function createGuide(line, opt) {
    const o = opt || {};
    const ui = o.ui || {};
    /* 跨线径路：合并经过的各线路讲解包，再按本条合成线路的站表解析锚点
     * （不属于本条径路的站名会被 resolve 静默丢弃）。 */
    const packs = packsFor(line);
    let items = [];
    packs.forEach(id => { items = items.concat(resolve(PACKS[id], line)); });
    items.sort((x, y) => x.at - y.at);
    /* 合并后可能出现同一锚点的重复条目（两条线共站），按里程 + 标题去重 */
    items = items.filter((it, i) => i === 0 || it.at !== items[i - 1].at || it.title !== items[i - 1].title);
    let idx = 0, cur = null, left = 0, progAcc = 0, lastKm = line.totalKm > 0 ? 0 : 0;

    function play(it) {
      it.played = true;
      idx++;
      cur = it; left = it.dur; progAcc = 0;
      if (ui.narrate) ui.narrate({ title: it.title, text: it.text, dur: it.dur, tag: it.tag, src: it.src });
      if (o.onPlay) o.onPlay(it);
    }
    function finish() {
      cur = null; left = 0;
      if (ui.hide) ui.hide();
    }

    return {
      /* 每帧调用：km 当前里程、dt 现实秒、paused 是否暂停、speed 当前速度 */
      update(km, dt, paused, speed) {
        if (paused) return;
        lastKm = km;

        /* 正在播：只在倒计时结束后关闭，不因为进站 / 加速而打断 */
        if (cur) {
          left -= dt;
          progAcc += dt;
          if (progAcc >= .1) {                       // 进度条 10 Hz，别每帧写 DOM
            progAcc = 0;
            if (ui.progress) ui.progress(Math.max(0, left / cur.dur));
          }
          if (left <= 0) finish();
          return;
        }
        if (!items.length) return;

        /* 找下一条：越过锚点就播；已经越过 8 km 以上（跳站 / 复位）就跳过 */
        while (idx < items.length) {
          const it = items[idx];
          if (km < it.at) break;
          if (km - it.at > 8) { it.played = true; idx++; continue; }
          /* 停站中不播（乘降时玩家在看站台，播了也没人读） */
          if (speed < 6) break;
          play(it);
          return;
        }
      },
      skip() { if (cur) finish(); },
      /* 复位 / 换端：允许重播 */
      reset() { items.forEach(it => it.played = false); idx = 0; finish(); },
      get playing() { return !!cur; },
      get count() { return items.length; },
      get remaining() { return items.filter(it => !it.played).length; }
    };
  }

  SIM.registerGuide = registerGuide;
  SIM.hasGuideFor = hasGuideFor;
  SIM.hasGuide = hasGuide;
  SIM.listGuides = listGuides;
  SIM.createGuide = createGuide;
})(window);
