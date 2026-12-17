/* ==========================================================================
 * lines.js — 线路数据注册表（多线路内核）
 * --------------------------------------------------------------------------
 * 本文件只做四件事：
 *   1) 定义通用线路参数模板 DEFAULT_SPEC；
 *   2) 提供 registerLine / getLine / listLines 与空间查询工具；
 *   3) 登记 11 个线路槽位（四纵四横 + 兰新 + 沈大），未接入的 enabled:false，
 *      在选择器里显示「数据接入中」；
 *   4) 真实线路数据放在 js/lines/<id>.js，按 index.html 顺序注册后覆盖占位。
 *
 * 设计约定（见 工程经验与开发规范.txt 第 3 章）：
 *   · 一条线路 = 一个数据文件，禁止把多条线的数据堆进本文件；
 *   · 站点字段 { name, km, plat, tracks, kind, motif, style, terrain }；
 *   · kind 取 terminal / hub / major / small / yard / under（地下站）；
 *   · 线路可选字段：
 *       underground:[{ from, to, limit, name }]   地下区段（自动生成限速区）
 *       services:[{ id, name, kind, stops, defaultTrain, note }]  本线车次
 *   · enabled:false 的线路不参与渲染，选择器里 disabled。
 * ========================================================================== */
(function (global) {
  const SIM = global.SIM = global.SIM || {};

  /* ---------- 通用线路参数 ---------- */
  const DEFAULT_SPEC = {
    maxSpeed: 350,
    gauge: 1.435,
    spacing: 5.0,
    catenary: 'AC 25kV / 50Hz · AT 供电 · 全补偿链形悬挂',
    wireH: 5.3,
    messengerH: 6.9,
    structureH: 1.6,
    poleSpan: 50,
    control: 'CTCS-3',
    track: 'CRTSⅡ 型板式无砟轨道',
    train: 'CR400AF · ATP 350（9 款车型可切换）',
    trainNo: 'G1024',
    unitPerKm: 30          // 场景纵向压缩：1km → 30 世界单位（游戏化示意）
  };

  /* ---------- 缺省地貌（未提供 biomes 的线路兜底） ---------- */
  function defaultBiomes(totalKm) {
    return [{
      from: 0, to: totalKm || 1, id: 'plain', name: '平原 · 田野',
      ground: '#7d8f62', field: ['#9cac60', '#b0b473', '#7d9a56'],
      leaf: ['#42743a', '#568940', '#376a34'], mountain: '#728678',
      sky: '#8fbfe2', treeDensity: 1.0, houseDensity: 1.0, hill: 0.3, water: 0.3
    }];
  }

  /* ---------- 注册表 ---------- */
  const LINES = Object.create(null);
  const ORDER = [];

  /* ---------- 里程平移：给线路前面接一段枢纽前导区 ----------
   * 用途：多始发站。京广要能从「北京」或「北京西」发车、京沪要能从「北京」或「北京南」、
   * 京哈要能从「北京西 / 北京 / 北京朝阳」，做法是在线路最前面插入若干枢纽站，
   * 并把原有站点/地貌/区段/地标/接口/气温/地下段等**全部里程字段**统一后移 offset。
   *
   * 手改几十上百个 km 字段极易漏（漏一个就出现站序错乱或区间断裂），
   * 所以统一在这里做，数据文件只需 registerLine(SIM.shiftLineKm(DEF, offset, heads))。
   *
   * @param {object} def    原线路定义（km 从 0 起）
   * @param {number} offset 后移里程（= 前导区总长，单位 km）
   * @param {Array}  heads  前导站数组（km 保持 0..offset 的原始值）
   */
  function shiftLineKm(def, offset, heads) {
    const off = Number(offset) || 0;
    const fx = v => +((Number(v) || 0) + off).toFixed(3);
    const mvKm = o => Object.assign({}, o, { km: fx(o.km) });
    const mvRange = o => Object.assign({}, o, { from: fx(o.from), to: fx(o.to) });
    const arr = a => Array.isArray(a) ? a : [];
    const spec = Object.assign({}, def.spec || {});
    if (Array.isArray(spec.temperature)) spec.temperature = spec.temperature.map(mvRange);
    if (Array.isArray(spec.atpSegments)) spec.atpSegments = spec.atpSegments.map(mvRange);
    if (Array.isArray(spec.atpWarnKm)) spec.atpWarnKm = spec.atpWarnKm;
    return Object.assign({}, def, {
      totalKm: +((Number(def.totalKm) || 0) + off).toFixed(3),
      stations: arr(heads).concat(arr(def.stations).map(mvKm)),
      biomes: arr(def.biomes).map(mvRange),
      segments: arr(def.segments).map(mvRange),
      underground: arr(def.underground).map(mvRange),
      limitZones: arr(def.limitZones).map(mvRange),
      atpSegments: arr(def.atpSegments).map(mvRange),
      landmarks: arr(def.landmarks).map(mvKm),
      junctions: arr(def.junctions).map(mvKm),
      spec
    });
  }

  function registerLine(line) {
    if (!line || !line.id) throw new Error('registerLine: 缺少 id');
    if (!Array.isArray(line.stations) || !line.stations.length) {
      throw new Error('registerLine: ' + line.id + ' 需要 stations:[{name,km,...}]');
    }
    line.spec = Object.assign({}, DEFAULT_SPEC, line.spec || {});
    line.biomes = line.biomes && line.biomes.length ? line.biomes : defaultBiomes(line.totalKm);
    line.landmarks = line.landmarks || [];
    line.underground = line.underground || [];
    line.segments = line.segments && line.segments.length
      ? line.segments
      : [{ id: 'all', name: line.name || line.id, from: 0, to: line.totalKm, note: '' }];
    line.enabled = line.enabled !== false;
    line.stations = line.stations.slice().sort((a, b) => a.km - b.km);
    // 派生：末站里程 = 全长（数据缺 totalKm 时兜底）
    if (!line.totalKm) line.totalKm = line.stations[line.stations.length - 1].km;
    if (!LINES[line.id]) ORDER.push(line.id);
    LINES[line.id] = line;
    return line;
  }

  /* ---------- 占位槽位（未接入，只用于展示与后续挂载） ---------- */
  function slot(def) {
    const total = def.totalKm || 1;
    LINES[def.id] = Object.assign({
      enabled: false,
      placeholder: true,
      totalKm: total,
      sub: def.sub || '',
      code: def.code || '',
      theme: def.theme || { accent: '#61d6e6', gold: '#f2bf4b', cyan: '#61d6e6' },
      stations: [{ name: '数据接入中', km: 0, plat: 2, tracks: 4, kind: 'small', motif: 'plain', style: '', terrain: '' }],
      biomes: defaultBiomes(total),
      landmarks: [],
      underground: [],
      segments: [],
      signals: null,
      spec: Object.assign({}, DEFAULT_SPEC)
    }, def);
    ORDER.push(def.id);
  }

  /* ---------- 11 个槽位：四纵四横 + 兰新 + 沈大 ----------
   * 里程取《中长期铁路网规划（2008 年调整）》「四纵四横」口径，
   * 与分段里程合计存在差异的线路在 docs/四纵四横_线路提示词.txt 附一 有说明。
   */
  [
    { id:'jinghu',        name:'京沪高铁',   sub:'北京南 → 上海虹桥',     code:'JHH', totalKm:1318 },
    { id:'jingguang',     name:'京广高铁',   sub:'北京西 → 广州南',       code:'JGG', totalKm:2291 },
    { id:'jingha',        name:'京哈高铁',   sub:'北京朝阳 → 哈尔滨西',   code:'JGH', totalKm:1254 },
    { id:'shenda',        name:'沈大高铁',   sub:'沈阳 → 大连北',         code:'SND', totalKm:378  },
    { id:'guangshenggang',name:'广深港高铁', sub:'广州南 → 香港西九龙',   code:'GSG', totalKm:141  },
    { id:'guangzhu',      name:'广珠城际',   sub:'广州南 → 珠海',         code:'GZC', totalKm:116  },
    { id:'xichang',       name:'西长联络线', sub:'北京西 → 北京',         code:'XCL', totalKm:9.4  },
    { id:'yanhai',        name:'沿海客专',   sub:'上海虹桥 → 深圳北',     code:'YHK', totalKm:1623 },
    { id:'xulan',         name:'徐兰高铁',   sub:'徐州东 → 兰州西',       code:'XLK', totalKm:1435 },
    { id:'hukun',         name:'沪昆高铁',   sub:'上海虹桥 → 昆明南',     code:'HKG', totalKm:2252 },
    { id:'qingtai',       name:'青太客专',   sub:'青岛 → 太原南',         code:'QTK', totalKm:884.4 },
    { id:'huhanrong',     name:'沪汉蓉客专', sub:'上海 → 成都东',         code:'HHR', totalKm:1987 },
    { id:'lanxin',        name:'兰新客专',   sub:'兰州西 → 乌鲁木齐',     code:'LXK', totalKm:1776 },
    { id:'jinshan',       name:'金山铁路 · 春申联络线', sub:'上海虹桥 → 金山卫', code:'JSL', totalKm:78.4 }
  ].forEach(slot);

  /* ---------- 查询工具 ---------- */
  function getLine(id) { return LINES[id] || LINES.jingguang; }
  function listLines() { return ORDER.map(k => LINES[k]); }
  function biomeAt(line, km) {
    const bs = line.biomes && line.biomes.length ? line.biomes : defaultBiomes(line.totalKm);
    const k = Math.max(0, Math.min(km, line.totalKm || 1));   // 防越界回绕到最后一个分区
    for (let i = 0; i < bs.length; i++) if (k >= bs[i].from && k < bs[i].to) return bs[i];
    return bs[bs.length - 1];
  }
  function segmentAt(line, km) {
    const ss = line.segments && line.segments.length ? line.segments : [{ name: line.name, from: 0, to: line.totalKm }];
    const k = Math.max(0, Math.min(km, line.totalKm || 1));
    for (let i = 0; i < ss.length; i++) if (k >= ss[i].from && k <= ss[i].to) return ss[i];
    return ss[0];
  }
  function nextStation(line, km) {
    return line.stations.find(s => s.km > km + 0.35) || line.stations[line.stations.length - 1];
  }
  function prevStation(line, km) {
    let p = line.stations[0];
    for (const s of line.stations) { if (s.km <= km) p = s; else break; }
    return p;
  }
  function stationAt(line, km, tol) {
    const t = tol == null ? 0.4 : tol;
    return line.stations.find(s => Math.abs(s.km - km) <= t) || null;
  }
  /* 地下区段判定：返回 { from,to,limit,name } 或 null */
  function undergroundAt(line, km) {
    const u = line.underground || [];
    const k = Math.max(0, Math.min(km, line.totalKm || km));   // 末块中点会越过终点，先夹紧
    for (let i = 0; i < u.length; i++) if (k >= u[i].from && k <= u[i].to) return u[i];
    return null;
  }
  /* ---------- 分段 ATP：京哈用（京沈段 350 / 沈哈段 310） ----------
   * spec.atpSegments = [{ from, to, atp, name }]；
   * 未声明的线路返回 null，规则层退回车型自身 ATP。
   */
  function atpSegmentAt(line, km) {
    const z = line.atpSegments || (line.spec && line.spec.atpSegments) || [];
    if (!z.length) return null;
    const k = Math.max(0, Math.min(km, line.totalKm || km));
    for (let i = 0; i < z.length; i++) if (k >= z[i].from && k <= z[i].to) return z[i];
    return z[z.length - 1];
  }
  /* ---------- 沿线温度：按 spec.temperature 分段插值（°C） ----------
   * spec.temperature = [{ from, to, t }]，供高寒线的低温限速判定使用。
   */
  function temperatureAt(line, km) {
    const arr = (line.spec && line.spec.temperature) || [];
    if (!arr.length) return null;
    const k = Math.max(0, Math.min(km, line.totalKm || km));
    for (let i = 0; i < arr.length; i++) {
      if (k >= arr[i].from && k <= arr[i].to) return arr[i].t;
    }
    return arr[arr.length - 1].t;
  }
  /* ---------- 该站是否办理客运 ----------
   * kind==='yard' 越行站不办客；noService===true 为建成缓开 / 停办客运站。
   */
  function isServiceStation(st) {
    return !!st && st.kind !== 'yard' && st.noService !== true;
  }

  /* ---------- 上行：把线路按里程镜像 ----------
   * 上行 = 从终点往起点开。与其在仿真/相机里到处加 dir 分支（易出错），
   * 不如在数据层把线路镜像一次：站点/地标/地貌/区段/地下段全部翻转里程，
   * 再把车次停站顺序倒过来。这样仿真、世界、相机、HUD 全部沿用原逻辑，
   * 只是「换了一条同形反向的线」，渲染与规则不需要任何 dir 判断。
   */
  function mirrorLine(line) {
    const T = line.totalKm;
    const fm = v => +Math.max(0, Math.min(T, v)).toFixed(3);
    const revKm = o => Object.assign({}, o, { km: fm(T - o.km) });
    const stations = line.stations.map(revKm).sort((a, b) => a.km - b.km);
    const landmarks = (line.landmarks || []).map(revKm);
    const segments = (line.segments || []).map(sg => Object.assign({}, sg, {
      from: fm(T - sg.to), to: fm(T - sg.from)
    })).sort((a, b) => a.from - b.from);
    const underground = (line.underground || []).map(u => Object.assign({}, u, {
      from: fm(T - u.to), to: fm(T - u.from)
    })).sort((a, b) => a.from - b.from);
    const biomes = (line.biomes || []).map(b => Object.assign({}, b, {
      from: fm(T - b.to), to: fm(T - b.from)
    })).sort((a, b) => a.from - b.from);
    /* 可选扩展字段同样要镜像，否则上行时 250 区段 / 风区 / 分段 ATP / 接口
     * 会留在错误的一端（曾出现上行刚起步就被按 K2291 附近的限速区判定）。 */
    const limitZones = (line.limitZones || []).map(z => Object.assign({}, z, {
      from: fm(T - z.to), to: fm(T - z.from)
    })).sort((a, b) => a.from - b.from);
    const srcAtp = line.atpSegments || (line.spec && line.spec.atpSegments) || [];
    const atpSegments = srcAtp.map(sg => Object.assign({}, sg, {
      from: fm(T - sg.to), to: fm(T - sg.from)
    })).sort((a, b) => a.from - b.from);
    const junctions = (line.junctions || []).map(revKm).sort((a, b) => a.km - b.km);
    /* V0.2：枢纽联络线的里程区间同样要镜像（上行时不能留在下行那一端） */
    const hubLinks = (line.hubLinks || []).map(h => Object.assign({}, h, {
      from: fm(T - h.to), to: fm(T - h.from), km: fm(T - h.km)
    })).sort((a, b) => a.from - b.from);
    /* V0.2.1：跨线走廊切片也要镜像，sim 才能在上行时找到正确的到达/去向线 */
    const corridorSpans = (line.corridorSpans || []).map(s => Object.assign({}, s, {
      from: fm(T - s.to), to: fm(T - s.from)
    })).sort((a, b) => a.from - b.from);
    const services = (line.services || []).map(sv => Object.assign({}, sv, {
      stops: sv.stops ? sv.stops.slice().reverse() : null,
      name: (sv.name || '').replace(/·.*$/, '· 上行')
    }));
    /* 分段 ATP 既可能挂在线路上，也可能挂在 spec 上，两处都要带上镜像后的版本 */
    const spec = Object.assign({}, line.spec, srcAtp.length ? { atpSegments } : {});
    const parts = String(line.sub || '').split('→');
    const sub = parts.length === 2 ? (parts[1].trim() + ' → ' + parts[0].trim()) : line.sub;
    return Object.assign({}, line, {
      stations, landmarks, segments, underground, biomes, services,
      limitZones, atpSegments, junctions, hubLinks, corridorSpans, spec, sub,
      up: true,
      direction: '上行 · ' + sub.replace(' → ', ' → ')
    });
  }

  /* ---------- 枢纽共享母题：北京站（bjzhan）----------
   * 北京站是京广 / 京沪 / 京哈三条线共同的跨线始发站（多始发站功能引入），
   * 所以做成跨线路共享母题放在本文件，避免三条线各写一遍。
   * 造型依据：1959 年十大建筑，灰砖立面 + 中央方形钟楼 + 四面钟盘 + 攒尖顶 + 竖向拱窗。
   * 母题扩展点约定：**单参数 ctx**（写双参数会报 stMat is not a function，整线白屏）。
   */
  (function () {
    const EXT = SIM.MOTIF_EXT = SIM.MOTIF_EXT || {};
    const ROOF = SIM.MOTIF_ROOF_EXT = SIM.MOTIF_ROOF_EXT || {};
    ROOF.bjzhan = '#7f847f';
    EXT.bjzhan = function (ctx) {
      const { bd, bl, bh, bx, fx, group, stMat, U, T } = ctx;
      const stone = stMat('#9a9c96', .82, .05);
      const trim  = stMat('#e8e6dd', .74, .06);
      /* 主体两层灰砖立面 */
      U.box(group, bd + 2, bh * .86, bl * .94, bx, bh * .43, 0, stone);
      /* 裙楼基座（深色花岗岩） */
      U.box(group, bd + 3, bh * .20, bl * .98, bx, bh * .10, 0, stMat('#7c7e78', .85, .04));
      /* 檐口 */
      U.box(group, bd + 4, .55, bl * .98, bx, bh * .86 + .2, 0, trim);
      /* 竖向拱窗一排 */
      const winM = stMat('#26323c', .28, .28);
      const n = Math.max(4, Math.floor(bl / 12));
      for (let i = 0; i < n; i++) {
        const z = -bl * .42 + (i + .5) * (bl * .84 / n);
        U.box(group, .5, bh * .34, 3.2, fx - .25, bh * .52, z, winM);
        const arc = new T.Mesh(new T.CylinderGeometry(1.6, 1.6, .5, 12, 1, false, 0, Math.PI), winM);
        arc.rotation.set(0, Math.PI / 2, Math.PI / 2);
        arc.position.set(fx - .25, bh * .52 + bh * .17, z);
        group.add(arc);
      }
      /* 中央钟楼 */
      const tw = bd * .34, th = bh * .62;
      U.box(group, tw, th, tw, bx, bh * .86 + th / 2, 0, stone);
      /* 四面钟盘 */
      const dial = stMat('#f2efe3', .5, .10);
      [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(function (d) {
        const disc = new T.Mesh(new T.CircleGeometry(tw * .26, 16), dial);
        if (d[1] !== 0) {
          disc.position.set(bx, bh * .86 + th * .66, d[1] * tw / 2 + .02 * d[1]);
          if (d[1] < 0) disc.rotation.y = Math.PI;
        } else {
          disc.position.set(bx + d[0] * tw / 2 + .02 * d[0], bh * .86 + th * .66, 0);
          disc.rotation.y = -d[0] * Math.PI / 2;
        }
        group.add(disc);
      });
      /* 攒尖顶 */
      const roof = new T.Mesh(new T.ConeGeometry(tw * .78, th * .42, 4), stMat('#5f6a63', .7, .12));
      roof.rotation.y = Math.PI / 4;
      roof.position.set(bx, bh * .86 + th + th * .21, 0);
      group.add(roof);
    };

    /* ---------- 跨线路复用的母题：potala / lily / peak ----------
     * 这三个母题最初写在 jingha.js，但被 xulan（peak·华山北）与
     * lanxin（potala·西宁 / lily·门源）跨线复用。
     * 线路数据改为懒加载后，打开徐兰/兰新时 jingha.js 并未加载，
     * 母题就注册不上 → 站房退回兜底造型、verify 报「未注册母题」。
     * 因此把跨线共用的母题提到核心层，谁用都在。 */
    ROOF.potala = '#a8564a';
    EXT.potala = function (ctx) {
      const { bd, bl, bh, bx, fx, group, stMat, U } = ctx;
      /* 藏式宫堡：白墙 + 三段收分红顶 + 窗列 */
      const pw = stMat('#e4ded2', .82, .05), pr = stMat('#a8564a', .7, .1);
      U.box(group, bd + 4, 1.2, bl * .98, bx, 1.0, 0, stMat('#8e8577', .9, .04));
      U.box(group, bd + 1, bh * .78, bl * .94, bx, bh * .39, 0, pw);
      for (let k = 0; k < 3; k++)
        U.box(group, bd + 4 - k * 2.2, .7, bl * .94 - k * 8, bx, bh * .80 + k * 2.4, 0, pr);
      const win = stMat('#3a4a58', .4, .2);
      for (let k = -6; k <= 6; k++)
        U.box(group, .12, 1.5, 1.0, fx - .15, bh * .42, k * bl / 13, win);
    };

    ROOF.lily = '#c98a9b';
    EXT.lily = function (ctx) {
      const { bl, bh, bx, group, stMat, T } = ctx;
      /* 百合绽放：花蕊 + 六片外翻花瓣 */
      const lily = stMat('#c98a9b', .66, .08), pale = stMat('#e6cdd6', .7, .05);
      const core = new T.Mesh(new T.CylinderGeometry(1.5, 1.9, 4.2, 8, 1), pale);
      core.position.set(bx, bh + 2.6, 0); group.add(core);
      for (let k = 0; k < 6; k++) {
        const a = k / 6 * Math.PI * 2;
        const pet = new T.Mesh(new T.SphereGeometry(3.6, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), lily);
        pet.scale.set(1, .42, 1.5);
        pet.position.set(bx + Math.cos(a) * 3.4, bh + 1.2, Math.sin(a) * bl * .24);
        pet.rotation.z = Math.cos(a) * .5; pet.rotation.x = -Math.sin(a) * .5;
        group.add(pet);
      }
    };

    ROOF.peak = '#cdd3d6';
    EXT.peak = function (ctx) {
      const { bd, bl, bh, bx, group, stMat, U, T } = ctx;
      /* 三峰折面：白色铝板幕墙，三座金字塔形山峰 + 山脊矮墙 */
      const alu = stMat('#cdd3d6', .42, .30), dark = stMat('#7c858b', .5, .3);
      for (let k = 0; k < 3; k++) {
        const h = 7 + k * 2.6, w = 8 - k * 1.4;
        const pk = new T.Mesh(new T.ConeGeometry(w, h, 4), k === 1 ? dark : alu);
        pk.rotation.y = Math.PI / 4; pk.position.set(bx, bh + h * .5 - 1.2, (k - 1) * bl * .30);
        group.add(pk);
      }
      U.box(group, bd + 4, 1.5, bl * .96, bx, bh + 1.0, 0, alu);
    };
  })();

  SIM.DEFAULT_SPEC = DEFAULT_SPEC;
  SIM.registerLine = registerLine;
  SIM.shiftLineKm = shiftLineKm;
  SIM.mirrorLine = mirrorLine;
  SIM.getLine = getLine;
  SIM.listLines = listLines;
  SIM.LINES = LINES;
  SIM.biomeAt = biomeAt;
  SIM.segmentAt = segmentAt;
  SIM.nextStation = nextStation;
  SIM.prevStation = prevStation;
  SIM.stationAt = stationAt;
  SIM.undergroundAt = undergroundAt;
  SIM.atpSegmentAt = atpSegmentAt;
  SIM.temperatureAt = temperatureAt;
  SIM.isServiceStation = isServiceStation;
})(window);
