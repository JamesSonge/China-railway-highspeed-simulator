/* ==========================================================================
 * hub.js — 跨线径路：武汉枢纽图 + 线路拼接（OD → 一条可直接驾驶的合成线路）
 * --------------------------------------------------------------------------
 * 【为什么这样做】
 * 引擎（world / sim / camera / HUD）全部是「单线路」模型：一条 line 有
 * stations / biomes / landmarks / atpSegments，世界按 km 铺轨。跨线如果不改
 * 引擎，唯一干净的做法是**在数据层把几段线路拼成一条新线路**（和
 * mirrorLine / shiftLineKm 同一个思路），拼完以后引擎完全不知道有跨线这回事。
 *
 * 【图模型】
 *   节点 = 站名（同名视为同一个物理车站）。边 = 同一条走廊内相邻两站。
 *   因此跨线只可能发生在「被两条走廊共用的车站」上 —— 武汉枢纽里就是
 *   汉口 / 武汉 / 葛店南 / 武昌 / 南湖东 这几个点；其它枢纽（郑州东 / 长沙南 /
 *   西安北 / 石家庄 …）没有跨走廊的共用站，天然保持单线运行。
 *
 * 【武汉枢纽结构（按任务书）】
 *   宁蓉线 ⇄ 京广高铁：汉口 —(丹水池联络线 · 天兴洲大桥)— 武汉   160
 *   武咸 / 武冈 / 武石：断头城际，只到咸宁南 / 黄冈东 / 大冶北
 *   余花联络线 + 南环线：葛店南—武汉东—南湖东—武昌—汉口  160，仅 CRH2A
 *   武仙城际：汉口—仙桃（大福接轨）  200，仅 CRH2A
 *   武西高铁：汉口—西安东 310；西安东—西安北 20 km 联络线 160，接银西场
 *
 * 【对外接口】
 *   HUB.stations()                    全部办客站（分组给「始发 / 终到」下拉）
 *   HUB.key(lineId, name) / parseKey  站点键 'lineId@站名'
 *   HUB.needLines(from,to)            需要先加载的线路 id
 *   HUB.makeRoute(from,to,opt)        → {line, serviceId, note} / {error}
 *   HUB.preset('yanhai_gz')           动卧经广深港终到广州南
 * ========================================================================== */
(function (global) {
  const SIM = global.SIM = global.SIM || {};
  if (!SIM.LINES) return;

  const isServe = st => st && st.kind !== 'yard' && st.noService !== true;

  /* ---------- 走廊清单：每条走廊 = 某条线路上的一段 ----------
   * 全路网 21 条线全部登记（不再是「只有武汉枢纽 + 6 段干线」）。
   * 跨线点来自两类：
   *   a) 天然跨线点 —— 两条 corridors 共用同一个站名（北京 / 郑州东 / 长沙南 /
   *      西安北 / 兰州西 / 徐州东 / 南京南 / 杭州东 / 广州南 / 深圳北 / 德州东 /
   *      石家庄 / 昆山南 / 上海虹桥 / 武汉 / 汉口 / 武昌 / 葛店南 / 汉川 …）；
   *   b) 虚拟联络 —— 同城异站，见 js/data/station_pack.js 的 VIRTUAL。
   * 京广 / 沪汉蓉 仍按武汉切成南北两段，方便动卧线别与限速判定。 */
  const CORRIDORS = [
    /* ---- 干线 / 客专（全线） ---- */
    { id:'jh',    lineId:'jinghu',         from:'北京',     to:'上海虹桥', trunk:true, km:1318 },
    { id:'jg_n',  lineId:'jingguang',      from:'北京',     to:'武汉',     trunk:true, km:1222 },
    { id:'jg_s',  lineId:'jingguang',      from:'武汉',     to:'广州南',   trunk:true, km:1069 },
    { id:'jha',   lineId:'jingha',         from:'北京西',   to:'哈尔滨西', trunk:true, km:1254 },
    { id:'sd',    lineId:'shenda',         from:'沈阳',     to:'大连北', km:378 },
    { id:'hhr_e', lineId:'huhanrong',      from:'上海',     to:'汉口', km:1180 },
    { id:'hhr_w', lineId:'huhanrong',      from:'汉口',     to:'成都东', km:807 },
    { id:'yh',    lineId:'yanhai',         from:'上海虹桥', to:'深圳北', km:1623 },
    /* 广深港必须拆两段：深圳北 是沿海与广深港的换乘点，
       一条「广州南—香港西九龙」的长走廊会让 上海虹桥→广州南 在图上不可达
       （边只连端点，中间经过的深圳北不算节点）。 */
    { id:'gsg_r',  lineId:'guangshenggang', from:'深圳北',   to:'广州南', km:102 },
    { id:'gsg_hk', lineId:'guangshenggang', from:'深圳北',   to:'香港西九龙', km:39 },
    { id:'gzg',   lineId:'guangzhu',       from:'广州南',   to:'珠海', km:116 },
    { id:'xl',    lineId:'xulan',          from:'徐州东',   to:'兰州西', km:1435 },
    { id:'hk',    lineId:'hukun',          from:'上海虹桥', to:'昆明南', km:2252 },
    { id:'qt',    lineId:'qingtai',        from:'青岛',     to:'太原南', km:884 },
    { id:'lx',    lineId:'lanxin',         from:'兰州西',   to:'乌鲁木齐', km:1776 },
    { id:'js',    lineId:'jinshan',        from:'上海南',   to:'金山卫', km:56 },
    /* ---- 2026-11-30 新增枢纽线 ---- */
    { id:'jx',    lineId:'jingxiong',      from:'北京西',   to:'雄安', km:92 },
    { id:'ht',    lineId:'hutong',         from:'上海',     to:'南通西', km:137 },
    { id:'yt',    lineId:'yantong',        from:'南通西',   to:'盐城', km:156 },
    /* ---- 武汉枢纽（真实联络线，走「毛细血管」） ---- */
    { id:'wh_link',      lineId:'wh_link',      from:'汉口',   to:'武汉', km:22 },
    { id:'wh_wuxi',      lineId:'wh_wuxi',      from:'汉口',   to:'西安东', km:711 },
    { id:'xa_link',      lineId:'xa_link',      from:'西安东', to:'西安北', km:20 },
    { id:'wh_xiancheng', lineId:'wh_xiancheng', from:'武昌',   to:'咸宁南', km:91 },
    { id:'wh_wugang',    lineId:'wh_wugang',    from:'武汉',   to:'黄冈东', km:66 },
    { id:'wh_wushi',     lineId:'wh_wushi',     from:'武汉',   to:'阳新', km:108 },
    { id:'wh_yuhua',     lineId:'wh_yuhua',     from:'葛店南', to:'汉口', km:67 },
    { id:'wh_xiantao',   lineId:'wh_xiantao',   from:'汉口',   to:'仙桃', km:88 }
  ];

  /* ---------- 虚拟跨线：同城异站之间的一段「站间联络」 ----------
   * 数据来自 station_pack，不在 SIM.LINES 里注册线路，只在图里加一条边、
   * 在拼接时插一段 160 km/h 的过渡。武汉以外的枢纽全部按这种方式处理。 */
  const VIRTUALS = (SIM.STATION_PACK && SIM.STATION_PACK.virtual) ? SIM.STATION_PACK.virtual.slice() : [];
  VIRTUALS.forEach((v, i) => {
    CORRIDORS.push({
      id: 'vl_' + i, virtual: true, lineId: null,
      from: v.a, to: v.b, km: v.km, hub: v.hub, note: v.note, trunk: false
    });
  });
  const CMAP = Object.create(null);
  CORRIDORS.forEach(c => CMAP[c.id] = c);

  /* 线路 id → 走廊 id 列表（同一条线路被切成多段时用得到） */
  const LINE_CORRIDORS = Object.create(null);
  CORRIDORS.forEach(c => (LINE_CORRIDORS[c.lineId] || (LINE_CORRIDORS[c.lineId] = [])).push(c.id));

  /* ---------- 重点枢纽联络线（V0.2 第 3 阶段 · 轻量） ----------
   * 只做「几何 + 列车姿态」，不改里程与限速：
   *   lateral 最大横向偏移（世界单位，局部 -x，即远离站台/跨到对向一侧）
   *   rise    高架抬升（世界单位）
   * 曲线是示意几何，不是测绘线位；每座枢纽按需加载、最多 3 个 draw call。
   * 同名站（郑州东 / 长沙南 …）走「同站跨线」，同城异站走 VIRTUAL 段。 */
const HUB_LINKS = {
  '北京枢纽': { lateral: 16, rise: 7, style: 'viaduct' },
  '上海枢纽': { lateral: 16, rise: 7, style: 'viaduct' },
  '广州枢纽': { lateral: 15, rise: 6.5, style: 'viaduct' },
  '济南枢纽': { lateral: 14, rise: 6, style: 'viaduct' },
  '天津枢纽': { lateral: 12, rise: 5, style: 'viaduct' },
  '郑州东':   { lateral: 15, rise: 6.5, style: 'viaduct' },
  '武汉':     { lateral: 14, rise: 6, style: 'viaduct' },
  '长沙南':   { lateral: 14, rise: 6, style: 'viaduct' },
  '西安北':   { lateral: 14, rise: 6, style: 'viaduct' },
  '石家庄':   { lateral: 12, rise: 5, style: 'viaduct' },
  '徐州东':   { lateral: 13, rise: 5.5, style: 'viaduct' },
  '南京南':   { lateral: 13, rise: 5.5, style: 'viaduct' },
  '兰州西':   { lateral: 13, rise: 5.5, style: 'viaduct' },
  '深圳北':   { lateral: 12, rise: 5, style: 'viaduct' },
  '广州南':   { lateral: 14, rise: 6, style: 'viaduct' },
  '上海虹桥': { lateral: 15, rise: 6.5, style: 'viaduct' },
  '北京南':   { lateral: 15, rise: 6.5, style: 'viaduct' },
  '北京西':   { lateral: 15, rise: 6.5, style: 'viaduct' }
};
function hubLinkSpec(name) {
  return HUB_LINKS[name] || { lateral: 12, rise: 5, style: 'viaduct' };
}

/* ---------- 工具 ---------- */
  const r3 = v => Math.round(v * 1000) / 1000;
  function lineOf(id) {
    const l = SIM.LINES[id];
    return (l && !l.placeholder && l.enabled) ? l : null;
  }
  function stByName(line, name) {
    for (let i = 0; i < line.stations.length; i++) if (line.stations[i].name === name) return line.stations[i];
    return null;
  }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  /* ---------- 站点键 ---------- */
  function key(lineId, name) { return lineId + '@' + name; }
  function parseKey(k) {
    if (!k) return null;
    const i = String(k).indexOf('@');
    if (i < 0) return null;
    return { lineId: k.slice(0, i), name: k.slice(i + 1) };
  }

  /* 全部办客站：始发终到搜索框的数据源。
   * 优先用 station_pack 的全网索引（带 hub 换乘标记），数据未就绪时退回本地扫描。 */
  function stations() {
    const P = SIM.STATION_PACK;
    if (P) {
      const cur = (SIM.listLines ? SIM.listLines() : [])
        .filter(l => l && l.enabled && !l.placeholder && !l.virtualLink).length;
      if (!P.index || !P.index.stations.length || P.index.lines.length !== cur) P.build();
      if (P.index && P.index.stations.length) {
        return P.index.stations.map(s => ({
          lineId: s.lineId, lineName: s.lineName, sub: s.lineSub,
          name: s.name, km: s.km, kind: s.kind, hub: s.hub, city: s.city
        }));
      }
    }
    const out = [];
    (SIM.listLines ? SIM.listLines() : []).forEach(l => {
      if (!l || l.placeholder || !l.enabled || !l.stations) return;
      l.stations.forEach(st => {
        if (!isServe(st)) return;
        out.push({ lineId: l.id, lineName: l.name, sub: l.sub, name: st.name, km: st.km, kind: st.kind });
      });
    });
    return out;
  }

  /* 某条线路上、里程区间内的站（含端点，按 km 排序） */
  function stationsBetween(line, k0, k1) {
    const a = Math.min(k0, k1), b = Math.max(k0, k1);
    return line.stations.filter(st => st.km >= a - 1e-6 && st.km <= b + 1e-6)
      .sort((x, y) => x.km - y.km);
  }

  /* ---------- 走廊解析：站名 → 里程区间 ---------- */
  function corridorRange(c) {
    const line = lineOf(c.lineId);
    if (!line) return null;
    const A = stByName(line, c.from), B = stByName(line, c.to);
    if (!A || !B) return null;
    return { c, line, kA: A.km, kB: B.km, k0: Math.min(A.km, B.km), k1: Math.max(A.km, B.km) };
  }

  /* ---------- 切片：把一条线路的 [k0,k1] 裁成可拼接的素材 ---------- */
  function sliceLine(line, k0, k1) {
    const sts = stationsBetween(line, k0, k1).map(st => Object.assign({}, st));
    const bio = [];
    (line.biomes || []).forEach(b => {
      const f = Math.max(k0, b.from), t = Math.min(k1, b.to);
      if (t - f > .01) bio.push(Object.assign({}, b, { from: f, to: t }));
    });
    if (!bio.length) bio.push({
      from: k0, to: k1, id:'composed', name:'沿线地貌',
      ground:'#7d8f62', field:['#9cac60','#b0b473','#7d9a56'],
      leaf:['#42743a','#568940','#376a34'], mountain:'#728678',
      sky:'#8fbfe2', treeDensity:1, houseDensity:1, hill:.3, water:.3
    });
    const lms = (line.landmarks || []).filter(l => l.km >= k0 - 1e-6 && l.km <= k1 + 1e-6)
      .map(l => Object.assign({}, l));
    const segs = [];
    (line.segments || []).forEach(sg => {
      const f = Math.max(k0, sg.from), t = Math.min(k1, sg.to);
      if (t - f > .01) segs.push(Object.assign({}, sg, { from: f, to: t }));
    });
    const srcAtp = line.atpSegments || (line.spec && line.spec.atpSegments) || [];
    const atp = [];
    if (srcAtp.length) {
      srcAtp.forEach(sg => {
        const f = Math.max(k0, sg.from), t = Math.min(k1, sg.to);
        if (t - f > .01) atp.push({ from: f, to: t, atp: sg.atp, name: sg.name });
      });
    } else {
      atp.push({ from: k0, to: k1, atp: (line.spec && line.spec.maxSpeed) || 350, name: line.name });
    }
    const ug = (line.underground || []).filter(u => u.to > k0 && u.from < k1)
      .map(u => Object.assign({}, u, { from: Math.max(k0, u.from), to: Math.min(k1, u.to) }));
    const lz = (line.limitZones || []).filter(z => z.to > k0 && z.from < k1)
      .map(z => Object.assign({}, z, { from: Math.max(k0, z.from), to: Math.min(k1, z.to) }));
    const jn = (line.junctions || []).filter(j => j.km >= k0 - 1e-6 && j.km <= k1 + 1e-6)
      .map(j => Object.assign({}, j));
    return { sts, bio, lms, segs, atp, ug, lz, jn, len: k1 - k0 };
  }

  /* ---------- 过江通道策略（用户 2026-11-30 口径）----------
   * 1) 西安/襄阳/宜昌/重庆/上海 方向的干线高铁南下广州（及反向）：汉口—丹水池—武汉（天兴洲）
   * 2) 管内城际（除黄冈/黄石/阳新方向）：汉口—武昌（武汉长江大桥）
   * 3) 黄石 / 阳新 / 大冶方向：一律走天兴洲（同 1）
   * 4) 黄冈方向：慢车（各站停）走长江大桥，快车走天兴洲
   *
   * 实现：寻径时给「不该走的过江边」加 1e4 的惩罚（不是删边），
   * 这样即使另一端不通也能兜底，不会出现「无径路」。
   */
  const WUSHI_DEST = ['黄石北','黄石','大冶北','阳新','鄂州','鄂州东','花湖','华容南'];
  const WUGANG_DEST = ['黄冈东','黄冈','黄冈西','华容东','浠水南','蕲春南','武穴北'];
  const CHENGJI_DEST = ['咸宁南','咸宁东','纸坊东','山坡东','乌龙泉南','土地堂东','贺胜桥东',
                        '横沟桥东','南湖东','汤逊湖','庙山','普安','仙桃','汉川','大福'];

  function viaFor(fromName, toName, tier) {
    const n1 = norm(fromName), n2 = norm(toName);
    const inSet = (set) => set.indexOf(n1) >= 0 || set.indexOf(n2) >= 0;
    if (inSet(WUSHI_DEST)) return 'tianxing';          // 规则 3：黄石/阳新一律天兴洲
    if (inSet(WUGANG_DEST)) return tier === 'local' ? 'bridge' : 'tianxing';  // 规则 4
    if (inSet(CHENGJI_DEST)) return 'bridge';          // 规则 2：其它管内城际走长江大桥
    return 'tianxing';                                 // 规则 1：干线走天兴洲
  }

  /* 过江边识别：两端站名 + 所属走廊 */
  function isBridgeEdge(a, b) {
    return (a === '汉口' && b === '武昌') || (a === '武昌' && b === '汉口');
  }
  function isTianxingEdge(a, b) {
    /* 天兴洲这段在数据里是 汉口—丹水池—武汉，跨江边实际是 丹水池—武汉；
     * 汉口—武汉 一并兜住，避免以后有人把丹水池删掉。 */
    const p = (x, y) => (a === x && b === y) || (a === y && b === x);
    return p('丹水池', '武汉') || p('汉口', '武汉');
  }

  /* ---------- 图：站名节点 + 相邻站边 ---------- */
  const norm = n => (SIM.STATION_PACK && SIM.STATION_PACK.norm) ? SIM.STATION_PACK.norm(n) : n;
  let GRAPH = null;
  /* ==========================================================================
   * 径路代价：速度 + 路程 + 地质复杂度
   * --------------------------------------------------------------------------
   * 只按里程最短会选出「路程短但限速低、桥隧多」的径路（例如沿海的 250 段），
   * 玩家体感是「明明有更快的走法却给我排了慢线」。这里把三件事折算成
   * 同一种单位（等效公里），再加权求和：
   *
   *   cost = km × [ 0.55 × (300 / v) + 0.45 + 0.45 × geo ]
   *
   *   · 0.55 × 300/v  —— 时间项：350 的线系数 0.47，250 的线 0.66，200 的线 0.83
   *   · 0.45          —— 纯路程项：同样速度下，近的仍然更优
   *   · 0.45 × geo    —— 地质项：geo ∈ [0,1]，山区 / 水网 / 桥隧密集加成最多 +45%
   *
   * geo 由该段的地貌参数（hill / water）与桥隧长度占比合成，全部取自线路数据，
   * 不额外编造。
   * ========================================================================== */
  const SPEED_REF = 300, W_TIME = 0.55, W_DIST = 0.45, W_GEO = 0.45;

  /* 该点的允许速度：优先分段 ATP，其次线路设计速度 */
  function segSpeed(line, km) {
    const z = (SIM.atpSegmentAt && SIM.atpSegmentAt(line, km)) || null;
    let v = (z && z.atp) || (line && line.spec && line.spec.maxSpeed) || SPEED_REF;
    if (!(v > 0)) v = SPEED_REF;
    return v;
  }

  /* 地质复杂度 0..1：地形起伏 + 水网 + 桥隧占比 */
  function geoScore(line, kA, kB) {
    if (!line) return .3;
    const k0 = Math.min(kA, kB), k1 = Math.max(kA, kB);
    const b = SIM.biomeAt ? SIM.biomeAt(line, (k0 + k1) / 2) : null;
    const hill = (b && typeof b.hill === 'number') ? b.hill : .25;
    const water = (b && typeof b.water === 'number') ? b.water : .25;
    let geo = .62 * Math.min(1, hill) + .38 * Math.min(1, water);
    /* 桥隧：隧道 / 跨江桥每公里都是地质风险（岩溶、涌水、断层、冲刷） */
    let struct = 0;
    (line.landmarks || []).forEach(lm => {
      if (!(lm.km >= k0 && lm.km <= k1)) return;
      const k = lm.kind;
      if (k === 'tunnel' || k === 'underwater' || k === 'bridge' ||
          k === 'cableBridge' || k === 'archBridge' || k === 'river')
        struct += (lm.length || 200) / 1000;
    });
    const len = Math.max(1, k1 - k0);
    geo += Math.min(.30, struct / len * .55);
    return Math.max(0, Math.min(1, geo));
  }

  /* 单段综合代价（等效公里） */
  function edgeCost(line, kA, kB) {
    const d = Math.abs(kB - kA) || .1;
    const v = Math.max(120, segSpeed(line, (kA + kB) / 2));
    const geo = geoScore(line, kA, kB);
    return d * (W_TIME * (SPEED_REF / v) + W_DIST + W_GEO * geo);
  }

  /* 整条径路的三项指标（设置面板展示用） */
  function routeMetrics(line) {
    const st = (line && line.stations) || [];
    let km = 0, hours = 0, geoW = 0;
    for (let i = 0; i < st.length - 1; i++) {
      const a = st[i].km, b = st[i + 1].km, d = Math.abs(b - a);
      if (!(d > 0)) continue;
      const v = Math.max(80, segSpeed(line, (a + b) / 2));
      km += d; hours += d / v; geoW += geoScore(line, a, b) * d;
    }
    const geo = km > 0 ? geoW / km : 0;
    return {
      km: r3(km), hours: +hours.toFixed(2),
      avg: km > 0 ? Math.round(km / hours) : 0,
      geo: +geo.toFixed(2),
      geoName: geo < .30 ? '低' : (geo < .50 ? '中' : (geo < .68 ? '较高' : '高'))
    };
  }

  function buildGraph() {
    const nodes = Object.create(null);
    const edges = Object.create(null);
    function addNode(name) { if (!nodes[name]) nodes[name] = []; return nodes[name]; }
    CORRIDORS.forEach(c => {
      /* 虚拟跨线：一条边，权重 = 站间联络里程 */
      if (c.virtual) {
        const a = norm(c.from), b = norm(c.to);
        if (a === b) return;
        addNode(a).push({ to: b, w: c.km, dist: c.km, cid: c.id, aKm: 0, bKm: c.km, virtual: true });
        addNode(b).push({ to: a, w: c.km, dist: c.km, cid: c.id, aKm: c.km, bKm: 0, virtual: true });
        return;
      }
      const r = corridorRange(c);
      if (!r) {
        /* 线路数据还没加载（按需懒加载的首帧就是这种情况）：
         * 只用走廊两端建一条粗边，权重取线路名义里程。
         * 这样 needLines / 径路预览在数据到位前也能算出「需要哪些线路」，
         * 数据加载后 graph() 会按加载状态自动重建，换成逐站精边。 */
        const a = norm(c.from), b = norm(c.to);
        if (a !== b) {
          const w = (Number(c.km) || 120) * 1.05;   // 未加载：按 300 km/h 平原估算
          addNode(a).push({ to: b, w: w, dist: w, cid: c.id, aKm: 0, bKm: w, approx: true });
          addNode(b).push({ to: a, w: w, dist: w, cid: c.id, aKm: w, bKm: 0, approx: true });
        }
        addNode(a); addNode(b);
        return;
      }
      const sts = stationsBetween(r.line, r.k0, r.k1);
      for (let i = 0; i < sts.length - 1; i++) {
        const a = norm(sts[i].name), b = norm(sts[i + 1].name);
        if (a === b) continue;
        /* 权重 = 速度 / 路程 / 地质 三合一的等效公里，见上方 edgeCost */
        if (!(Math.abs(sts[i + 1].km - sts[i].km) > 0)) continue;
        const w = edgeCost(r.line, sts[i].km, sts[i + 1].km);
        const dist = Math.abs(sts[i + 1].km - sts[i].km);
        addNode(a).push({ to: b, w, dist, cid: c.id, aKm: sts[i].km, bKm: sts[i + 1].km });
        addNode(b).push({ to: a, w, dist, cid: c.id, aKm: sts[i + 1].km, bKm: sts[i].km });
      }
      addNode(norm(c.from)); addNode(norm(c.to));
    });
    GRAPH = { nodes, edges };
    return GRAPH;
  }
  /* 图依赖「哪些线路的数据已经加载」：懒加载时第一次调用可能只有半张图。
   * 用已加载线路列表做签名，签名变了就重建（全内联单文件版只会建一次）。 */
  let GRAPH_SIG = '\u0000';
  function graph() {
    const L = SIM.LINES || {};
    let sig = '';
    for (const k in L) { const l = L[k]; if (l && l.enabled && !l.placeholder) sig += k + ','; }
    if (!GRAPH || sig !== GRAPH_SIG) { GRAPH = buildGraph(); GRAPH_SIG = sig; }
    return GRAPH;
  }

  /* Dijkstra：按里程最短。规模 ~500 节点，用数组扫描足够（毫秒级）。 */
  function shortestPath(fromName, toName, avoid, distanceOnly) {
    const g = graph();
    const a0 = norm(fromName), b0 = norm(toName);
    const names = Object.keys(g.nodes);
    if (!g.nodes[a0] || !g.nodes[b0]) return null;
    if (a0 === b0) return [];
    const fromName0 = a0, toName0 = b0;
    const dist = Object.create(null), prev = Object.create(null), done = Object.create(null);
    names.forEach(n => dist[n] = Infinity);
    dist[fromName0] = 0;
    for (;;) {
      let u = null, best = Infinity;
      for (let i = 0; i < names.length; i++) {
        const n = names[i];
        if (!done[n] && dist[n] < best) { best = dist[n]; u = n; }
      }
      if (u === null) break;
      if (u === toName0) break;
      done[u] = true;
      const es = g.nodes[u];
      for (let i = 0; i < es.length; i++) {
        const e = es[i];
        let w = distanceOnly ? (e.dist != null ? e.dist : e.w) : e.w;
        if (!distanceOnly && avoid === 'bridge' && isTianxingEdge(u, e.to)) w += 1e4;
        if (!distanceOnly && avoid === 'tianxing' && isBridgeEdge(u, e.to)) w += 1e4;
        const nd = dist[u] + w;
        if (nd < dist[e.to] - 1e-9) { dist[e.to] = nd; prev[e.to] = { from: u, e }; }
      }
    }
    if (!isFinite(dist[toName0])) return null;
    /* 回溯：得到 [站名, 走廊, 该走廊内的起止 km] 的边序列 */
    const chain = [];
    let cur = toName0;
    while (cur !== fromName0) {
      const p = prev[cur];
      if (!p) return null;
      chain.unshift({ from: p.from, to: cur, cid: p.e.cid, fromKm: p.e.aKm, toKm: p.e.bKm });
      cur = p.from;
    }
    return chain;
  }

  /* ---------- 把边序列压成「走廊切片」序列 ---------- */
  function chainToSteps(chain) {
    const steps = [];
    chain.forEach(e => {
      const last = steps[steps.length - 1];
      /* 同一条走廊、方向一致、且首尾相接 → 合并 */
      if (last && last.cid === e.cid && Math.abs(last.kTo - e.fromKm) < 1e-6) {
        last.kTo = e.toKm; last.to = e.to;
      } else {
        steps.push({ cid: e.cid, from: e.from, to: e.to, kFrom: e.fromKm, kTo: e.toKm });
      }
    });
    return steps;
  }

  /* ---------- 拼接 ---------- */
  function compose(steps, opt) {
    const o = opt || {};
    let offset = 0;
    const stations = [], biomes = [], landmarks = [], segments = [], atpSegments = [],
      junctions = [], underground = [], limitZones = [], hubLinks = [], corridorSpans = [];
    let maxSpeed = 0, trunk = false, control = null;
    const usedLines = [];
    const virtualHubs = [];
    let prevRealLine = null;      // 上一段真实线路（判定同站跨线枢纽）

    /* 虚拟跨线段的过渡素材：没有真实线路数据，给一段城市近郊地貌 + 160 限速 */
    const HUB_BIOME = {
      id: 'hubx', name: '枢纽站间联络',
      ground: '#8a8b84', field: ['#9aa083', '#a8ab8f', '#8f9478'],
      leaf: ['#4c6b45', '#5a7a4e', '#415f3c'], mountain: '#7c8781',
      sky: '#93bdd8', treeDensity: .6, houseDensity: 1.5, hill: .12, water: .12
    };

    steps.forEach((sp, idx) => {
      const c = CMAP[sp.cid];
      if (!c) return;
      /* ---- 虚拟跨线：插一段 160 的站间联络，不铺真实联络线几何 ---- */
      if (c.virtual) {
        const len = c.km;
        corridorSpans.push({ from: r3(offset), to: r3(offset + len), lineId: '', cid: c.id,
          name: c.hub, virtual: true });
        biomes.push(Object.assign({}, HUB_BIOME, { from: offset, to: r3(offset + len), name: c.hub }));
        segments.push({ from: offset, to: r3(offset + len), name: c.hub + ' · 站间联络' });
        atpSegments.push({ from: offset, to: r3(offset + len), atp: 160, name: c.hub + ' · 虚拟联络 160' });
        junctions.push({
          km: r3(offset + len / 2), name: c.hub + ' · 虚拟跨线',
          lines: [], note: c.note || '虚拟跨线：站间联络，直连不铺实际线位',
          /* V0.2：这一段改由 buildHubLink 出「高架弯道」几何，
             旧的巨大线路牌/分支桥不再生成，避免与联络线重叠。 */
          noBuild: true
        });
        /* 段两端的站必须落在合成线路上，否则「纯站间联络」的径路会是 0 站、无法驾驶。
         * 相邻真实段一般已经推过同名站，这里按站名去重。 */
        const putSt = (nm, km) => {
          if (!nm) return;
          if (stations.length && stations[stations.length - 1].name === nm) return;
          stations.push({
            name: nm, km: r3(km), kind: 'hub', plat: 4, tracks: 8,
            motif: 'gate', terrain: c.hub, approx: true, virt: true
          });
        };
        putSt(c.from, offset);
        putSt(c.to, offset + len);
        /* V0.2：枢纽联络线地标（高架弯道）。虚拟段两端都是站，曲线让开
         * 其中 1.2 km，避免压到站台；列车侧同一区间做横向/航向动画。 */
        if (len > 3) {
          const spec = hubLinkSpec(c.hub);
          const pad = Math.min(1.4, len * .12);
          hubLinks.push({
            name: c.hub, hub: c.hub, via: 'virtual',
            from: r3(offset + pad), to: r3(offset + len - pad),
            km: r3(offset + len / 2),
            side: -1,
            lateral: spec.lateral, rise: spec.rise, style: spec.style
          });
        }
        if (virtualHubs.indexOf(c.hub) < 0) virtualHubs.push(c.hub);
        prevRealLine = null;          // 虚拟段已单独出联络线，不再叠同站跨线
        offset = r3(offset + len);
        return;
      }
      const r = corridorRange(c);
      if (!r) return;                 // 该段线路数据未加载，拼接时跳过
      const line = r.line;
      const spanStart = offset;
      usedLines.push(line.id);
      const rev = sp.kFrom > sp.kTo;
      const k0 = Math.min(sp.kFrom, sp.kTo), k1 = Math.max(sp.kFrom, sp.kTo);
      const sl = sliceLine(line, k0, k1);
      const mapK = km => {
        const d = rev ? (k1 - km) : (km - k0);
        return r3(offset + d);
      };

      /* 站：反向时倒序 */
      const sts = sl.sts.slice();
      if (rev) sts.reverse();
      /* V0.2：同站跨线 → 枢纽联络线（高架弯道）。
       * 联络线放在跨线站**出站之后**，不压站台、不影响停车对标的 km。
       * 站间距不够 6 km 时不放，避免与下一站咽喉重叠。 */
      if (prevRealLine && prevRealLine !== line.id && sts.length > 1 && sts[0].kind !== 'yard') {
        const gap = Math.abs(sts[1].km - sts[0].km);
        if (gap >= 8) {
          const spec = hubLinkSpec(sts[0].name);
          /* 大站站台/雨棚在世界上很长（±170 单位），联络线必须让到站场之外，
           * 否则会从站台雨棚里穿过去。10 台以上让 8 km，小站让 4.5 km。 */
          const yinfo = SIM.STATION_YARDS && SIM.STATION_YARDS.info(sts[0].name);
          const padKm = ((yinfo && yinfo.plat) || sts[0].plat || 2) >= 10 ? 8 : 4.5;
          const start = r3(offset + Math.min(padKm, Math.max(3, gap * .45)));
          const len = r3(Math.min(clamp(gap * .4, 4, 9), Math.max(3, gap - (start - offset) - 1)));
          const dupe = hubLinks.some(h => h.name === sts[0].name && Math.abs(h.km - (start + len / 2)) < .8);
          if (!dupe) {
            /* 曲线朝「去向场」一侧：从京广场跨到徐兰场（东侧）就往 +x 走，
             * 从京广场跨到太青场（西侧）就往 -x 走。与 sim 的横向动画同符号。 */
            let side = -1;
            const Y = SIM.STATION_YARDS;
            if (Y && Y.yardCenter) {
              const a = Y.yardCenter(sts[0].name, prevRealLine);
              const b = Y.yardCenter(sts[0].name, line.id);
              if (a != null && b != null) side = b >= a ? 1 : -1;
            }
            const nm = id => (SIM.LINES && SIM.LINES[id] && SIM.LINES[id].name) || id || '';
            hubLinks.push({
              name: sts[0].name, hub: (sts[0].name + '枢纽'), via: 'station',
              from: start, to: r3(start + len), km: r3(start + len / 2),
              side: side,
              fromLine: prevRealLine, toLine: line.id,
              fromName: nm(prevRealLine), toName: nm(line.id),
              lateral: spec.lateral, rise: spec.rise, style: spec.style
            });
          }
        }
      }
      prevRealLine = line.id;
      sts.forEach(st => {
        if (stations.length && stations[stations.length - 1].name === st.name) return; // 交点去重
        stations.push(Object.assign({}, st, { km: mapK(st.km) }));
      });

      /* 地貌 / 区段 / ATP / 限速区 / 地下段 / 地标 / 接口：反向时翻转区间 */
      const pushRange = (arr, item, extra) => {
        const f = mapK(item.to !== undefined ? item.to : item.km);
        const t = mapK(item.from !== undefined ? item.from : item.km);
        arr.push(Object.assign({}, item, extra || {}, {
          from: r3(Math.min(f, t)), to: r3(Math.max(f, t))
        }));
      };
      sl.bio.forEach(b => pushRange(biomes, b, { id: b.id || ('b' + offset) }));
      sl.segs.forEach(sg => pushRange(segments, sg, { name: line.name + ' · ' + sg.name }));
      sl.lz.forEach(z => pushRange(limitZones, z, {}));
      sl.ug.forEach(u => pushRange(underground, u, {}));
      /* 分段 ATP：反向也要翻，名称带上线路名，HUD 才看得出跨到哪条线 */
      sl.atp.forEach(a => pushRange(atpSegments, a, {
        name: (a.name && a.name.indexOf(line.name) === 0) ? a.name : (line.name + ' · ' + (a.name || 'ATP'))
      }));
      sl.lms.forEach(l => {
        l = Object.assign({}, l, { km: mapK(l.km) });
        if (l.from !== undefined) { const f = mapK(l.to), t = mapK(l.from); l.from = Math.min(f, t); l.to = Math.max(f, t); }
        landmarks.push(l);
      });
      sl.jn.forEach(j => {
        if (junctions.some(x => Math.abs(x.km - mapK(j.km)) < .5 && x.name === j.name)) return;
        junctions.push(Object.assign({}, j, { km: mapK(j.km) }));
      });

      maxSpeed = Math.max(maxSpeed, (line.spec && line.spec.maxSpeed) || 350);
      if (c.trunk) trunk = true;
      if (line.spec && line.spec.control && !control) control = line.spec.control;
      offset = r3(offset + sl.len);
      corridorSpans.push({ from: r3(spanStart), to: r3(offset), lineId: line.id, cid: c.id,
        name: line.name, virtual: false });
    });

    /* 分段 ATP 补齐：任何空档都不允许退回全线上限速度
     * （拼接时某条走廊的 ATP 段未覆盖整段，会让 sim 的 atpSegAt 返回 null，
     *   进而按 spec.maxSpeed 放行 —— 160 的联络线上跑 350 就是这么来的。） */
    atpSegments.sort((a, b) => a.from - b.from);
    const filledAtp = [];
    let curKm = 0;
    atpSegments.forEach(a => {
      if (a.from > curKm + .01) filledAtp.push({
        from: curKm, to: a.from,
        atp: filledAtp.length ? filledAtp[filledAtp.length - 1].atp : a.atp,
        name: '过渡段'
      });
      filledAtp.push(a);
      curKm = Math.max(curKm, a.to);
    });
    if (curKm < offset - .01) filledAtp.push({
      from: curKm, to: offset,
      atp: filledAtp.length ? filledAtp[filledAtp.length - 1].atp : maxSpeed,
      name: '末端段'
    });
    atpSegments.length = 0;
    filledAtp.forEach(a => atpSegments.push(a));

    /* 首末站定为 terminal：车次三档的「标杆」只停起终点与枢纽 */
    if (stations.length) {
      stations[0] = Object.assign({}, stations[0], { kind: 'terminal' });
      stations[stations.length - 1] = Object.assign({}, stations[stations.length - 1], { kind: 'terminal' });
      junctions.unshift({ km: 0, name: stations[0].name + ' · 始发', lines: [o.subFromLine || ''], note: '本次值乘始发站' });
      junctions.push({ km: stations[stations.length - 1].km, name: stations[stations.length - 1].name + ' · 终到', lines: [''], note: '本次值乘终到站' });
    }

    /* 站间距 → 场景纵向比例：unitPerKm × 最小站距 ≥ 360 世界单位 */
    let minGap = Infinity;
    for (let i = 1; i < stations.length; i++) {
      const g = stations[i].km - stations[i - 1].km;
      if (g > .01 && g < minGap) minGap = g;
    }
    if (!isFinite(minGap)) minGap = 10;
    const unitPerKm = clamp(Math.ceil(360 / minGap), 22, 130);

    /* 地貌兜底：切片首尾必须覆盖 0..totalKm，否则世界层会落到最后一个分区 */
    biomes.sort((a, b) => a.from - b.from);
    if (biomes.length) {
      biomes[0] = Object.assign({}, biomes[0], { from: 0 });
      biomes[biomes.length - 1] = Object.assign({}, biomes[biomes.length - 1], { to: offset });
    }

    const fromName = stations.length ? stations[0].name : '—';
    const toName = stations.length ? stations[stations.length - 1].name : '—';
    const geoA = geoOf(usedLines[0], 0), geoB = geoOf(usedLines[usedLines.length - 1], 1);

    /* 动卧线别（任务书口径）
     *   CRH2E      ：京广高铁 / 沿海高铁
     *   CR400AF-AE ：京广高铁 / 沿海高铁
     *   CRH1E      ：上海—成都（沪汉蓉全线）
     * 判定按「径路里是否含该线别」而不是「整条径路只属于该线别」：
     * 跨线车只要在京广上跑，就属于京广动卧（如 上海—北京西 经宁蓉跨京广）。
     * 沿海径路另有硬约束：动卧一律经广深港终到广州南，终点不是广州南就不排。 */
    const cids = steps.map(s => s.cid);
    const has = (...a) => a.some(x => cids.indexOf(x) >= 0);
    const toName0 = stations.length ? stations[stations.length - 1].name : '';
    let sleeperOk = null, sleeperId = 'D901';
    if (has('yh')) {
      if (toName0 === '广州南') { sleeperOk = ['crh2e', 'cr400afae']; sleeperId = 'D907'; }
    } else if (has('jg_n', 'jg_s')) {
      sleeperOk = ['crh2e', 'cr400afae']; sleeperId = 'D901';
    } else if (has('hhr_e') && has('hhr_w')) {
      sleeperOk = ['crh1e']; sleeperId = 'D305';
    }
    if (o.sleeperOk) { sleeperOk = ['crh2e', 'cr400afae']; sleeperId = 'D907'; }

    const line = {
      id: 'route_' + usedLines.join('_') + '_' + Math.round(offset),
      name: o.name || '跨线径路',
      sub: fromName + ' → ' + toName,
      code: 'XL',
      enabled: true,
      route: true,
      /* 组成这条径路的原始线路 id（讲解器据此合并多条线的讲解包） */
      usedLines: usedLines.slice(),
      totalKm: offset,
      stations, biomes, landmarks, segments, atpSegments, junctions, underground, limitZones,
      hubLinks, corridorSpans,
      services: o.services || null,
      spec: Object.assign({}, SIM.DEFAULT_SPEC, {
        maxSpeed, unitPerKm,
        control: control || 'CTCS-3',
        track: '跨线径路 · 分段按各线标准',
        train: '按线路准入自动匹配车型',
        trainNo: '—',
        geo: { lat0: geoA.lat, lon0: geoA.lon, lat1: geoB.lat, lon1: geoB.lon }
      }),
      rules: {
        cold: false,
        trunk: !!trunk,
        sub300: (atpSegments || []).some(a => (a.atp || 999) < 300),
        link: false
      },
      sleeperOk: sleeperOk,
      sleeperId: sleeperId,
      allowSleeper: sleeperOk,
      virtualHubs: virtualHubs,
      realHub: usedLines.some(id => /^wh_/.test(id)),
      routeNote: o.note || ''
    };
    return line;
  }

  function geoOf(lineId, t) {    const l = lineOf(lineId);
    const g = (l && l.spec && l.spec.geo) || null;
    if (!g) return { lat: 30.6, lon: 114.3 };
    return { lat: g.lat0 + (g.lat1 - g.lat0) * t, lon: g.lon0 + (g.lon1 - g.lon0) * t };
  }

  /* ---------- 湖北省内城际网（只跑 CRH2A 的那几条）的站名集合 ---------- */
  /* 湖北省内站点集合：余花联络线 / 南环线只与省内联通。
   * 全网跨线以后不能只算那 5 条城际线（枣阳、襄阳东这些武西高铁站也在湖北），
   * 改成按站点经纬度判断：线路 geo 两端线性插值出每个站的位置，落在湖北框内即算。 */
  function hubeiStationSet() {
    const out = Object.create(null);
    const inHubei = (lat, lon) => lat >= 29.0 && lat <= 33.3 && lon >= 108.3 && lon <= 116.2;
    (SIM.listLines ? SIM.listLines() : []).forEach(l => {
      if (!l || !l.enabled || l.placeholder || !l.stations) return;
      ['wh_xiancheng', 'wh_wugang', 'wh_wushi', 'wh_yuhua', 'wh_xiantao'].forEach(id => {
        if (l.id === id) l.stations.forEach(st => out[st.name] = 1);
      });
      const g = l.spec && l.spec.geo;
      if (!g) return;
      const tot = l.totalKm || 1;
      l.stations.forEach(st => {
        if (st.kind === 'yard' || st.noService === true) return;
        const t = Math.max(0, Math.min(1, (st.km || 0) / tot));
        const lat = g.lat0 + (g.lat1 - g.lat0) * t;
        const lon = g.lon0 + (g.lon1 - g.lon0) * t;
        if (inHubei(lat, lon)) out[st.name] = 1;
      });
    });
    return out;
  }

  /* ---------- 终到换端 ----------
   * 尽头式车站（北京 / 上海 / 青岛 / 大连 / 香港西九龙）与汉口这类折角枢纽，
   * 列车到站后车头朝站房，必须换端才能折返，作业时间比普通终到更长。
   * 通过式车站（广州南 / 长沙南 / 郑州东）终到可直接折返，不标换端。
   */
  const REVERSE_TERMINALS = ['北京', '北京西', '上海', '青岛', '青岛北', '大连', '香港西九龙', '汉口', '武昌'];
  function terminalNeedsReverse(name) {
    return REVERSE_TERMINALS.indexOf(norm(name)) >= 0;
  }

  /* 默认径路：打开软件时如果没带 OD 参数，用「北京西 → 广州南」这条全网最长的径路，
     一进来就能看到跨线自动分配的效果。找不到京广数据时退回第一条已加载线路的首末站。 */
  function defaultOd() {
    const jg = lineOf('jingguang');
    if (jg) {
      const a = stByName(jg, '北京西'), b = stByName(jg, '广州南');
      if (a && b) return { from: key('jingguang', '北京西'), to: key('jingguang', '广州南') };
    }
    const L = SIM.LINES || {};
    for (const id in L) {
      const l = L[id];
      if (!l || !l.enabled || l.placeholder) continue;
      const serve = (l.stations || []).filter(isServe);
      if (serve.length) return { from: key(id, serve[0].name), to: key(id, serve[serve.length - 1].name) };
    }
    return { from: key('jingguang', '北京西'), to: key('jingguang', '广州南') };
  }

  /* 当前线路对应的始发 / 终到键（设置面板回显用） */
  function odEnds(line) {
    if (!line) return { from: '', to: '' };
    if (line.odFromKey && line.odToKey) return { from: line.odFromKey, to: line.odToKey };
    const serve = line.stations.filter(isServe);
    if (!serve.length) return { from: '', to: '' };
    return { from: key(line.id, serve[0].name), to: key(line.id, serve[serve.length - 1].name) };
  }

  /* ---------- 对外：解析 OD ---------- */
  /* 这条 OD 实际要用到哪几条线路（云上部署版按需载入）。
   * 以前是把全部走廊的线路都算进去（那时只有 11 条，凑合能用）；
   * 现在全路网 21 条，必须按真实径路算，否则永远提示「需要载入」。 */
  function needLines(fromKey, toKey) {
    const ids = Object.create(null);
    const f = parseKey(fromKey), t = parseKey(toKey);
    if (f && f.lineId) ids[f.lineId] = 1;
    if (t && t.lineId) ids[t.lineId] = 1;
    if (f && t && f.name !== t.name) {
      const chain = shortestPath(f.name, t.name);
      if (chain) chain.forEach(e => {
        const c = CMAP[e.cid];
        if (c && c.lineId) ids[c.lineId] = 1;
      });
    }
    return Object.keys(ids);
  }

  function makeRoute(fromKey, toKey, opt) {
    const o = opt || {};
    const f = parseKey(fromKey), t = parseKey(toKey);
    if (!f || !t) return { error: '始发 / 终到站未选择' };
    if (f.lineId === t.lineId && f.name === t.name) return { error: '始发站与终到站相同' };

    /* 同线与跨线共用全路网实际里程最短径路，再统一裁切拼接。
     * distanceOnly 时不施加旧版的过江权重惩罚。 */
    const wushi = WUSHI_DEST.indexOf(norm(f.name)) >= 0 || WUSHI_DEST.indexOf(norm(t.name)) >= 0;
    const effVia = wushi ? 'tianxing' : (o.via || viaFor(f.name, t.name, o.tier));
    const chain = shortestPath(f.name, t.name, effVia, !!o.distanceOnly);
    if (!chain) {
      return { error: '该始发—终到组合暂无可用径路。\n请检查两站是否在同一张线路图上，或换一个相邻枢纽站试试。' };
    }
    const steps = chainToSteps(chain);

    /* 沿海径路：任务书要求「凡是走沿海高铁的动卧，终点一律改广州南，经沿海高铁、
     * 广深港高铁运行」。因此只要径路落在沿海上（不含京广段），末端又是深圳北，
     * 就自动续一段广深港到广州南，动卧才有落脚点。 */
    let retarget = null;
    if (steps.some(s => s.cid === 'yh') && !steps.some(s => s.cid === 'jg_n' || s.cid === 'jg_s')) {
      const last = steps[steps.length - 1];
      const gsg = lineOf('guangshenggang');
      if (last && last.to === '深圳北' && gsg) {
        const sn = stByName(gsg, '深圳北'), gz = stByName(gsg, '广州南');
        if (sn && gz) {
          steps.push({ cid: 'gsg_r', from: '深圳北', to: '广州南', kFrom: sn.km, kTo: gz.km });
          retarget = { lineId: 'guangshenggang', name: '广州南' };
        }
      }
    }

    /* 余花联络线 / 南环线（葛店南—武昌—汉口）：
     * 原来这里是硬拦截（两端都必须在湖北城际网内），导致「咸宁南→上海」直接无径路，
     * 而同样走城际的「仙桃→上海」却能拼出来——口径不一致。
     * V2：径路照拼，车型只受「车型速度 ≥ 线路速度」约束。 */
    const viaYuhua = steps.some(s => s.cid === 'wh_yuhua');

    const line = compose(steps, {
      note: steps.map(s => s.cid).join(' → ') + (viaYuhua ? '（经余花 / 南环过江）' : ''),
      subFromLine: lineOf(steps[0] && CMAP[steps[0].cid].lineId) ? lineOf(CMAP[steps[0].cid].lineId).name : ''
    });
    /* 命名的线路名：只算「占全程 8% 以上」的走廊。
     * 杭州东—杭州南这种两条线并行的短段会被借道，但它不代表整条径路，
     * 不加这一步会出现「上海→广州：沪昆 + 沿海 + 沪昆 + 京广」这种读不懂的名字。 */
    const lenOf = {};
    let lenAll = 0;
    steps.forEach(s => {
      const d = Math.abs((s.kTo || 0) - (s.kFrom || 0));
      const lid = CMAP[s.cid].lineId;
      lenOf[lid] = (lenOf[lid] || 0) + d;
      lenAll += d;
    });
    const names = [];
    steps.forEach(s => {
      const lid = CMAP[s.cid].lineId;
      const l = lineOf(lid);
      if (!l || names.indexOf(l.name) >= 0) return;
      if (lenAll > 0 && (lenOf[lid] || 0) / lenAll < .08) return;
      names.push(l.name);
    });
    line.name = names.length ? names.join(' · ') : '枢纽站间联络';
    line.odRoute = true;
    line.odFrom = f.name;
    line.odTo = retarget ? retarget.name : t.name;
    line.routeNote = steps.map(s => {
      const cc = CMAP[s.cid];
      return (cc.virtual ? ('虚拟联络' + cc.hub) : cc.lineId) + ':' + s.from + '→' + s.to;
    }).join(' | ');

    /* V2：径路不再限定车型（唯一规则是车型速度 vs 线路速度） */
    /* 虚拟跨线标注：武汉以外枢纽都是「直接跨线」，不铺实际联络线位 */
    if (line.virtualHubs && line.virtualHubs.length) {
      line.name += ' · 虚拟跨线（' + line.virtualHubs.join('、') + '）';
    }
    line.odFromKey = fromKey;
    line.odToKey = retarget ? key(retarget.lineId, retarget.name) : toKey;
    const endName = retarget ? retarget.name : t.name;
    line.terminalReverse = terminalNeedsReverse(endName);
    line.reverseAt = line.terminalReverse ? norm(endName) : '';
    if (retarget) {
      line.retargetedTo = retarget.name;
      line.name += ' · 经广深港终到' + retarget.name;
    }
    return {
      line, retargetTo: retarget,
      note: '跨线径路 · ' + r3(line.totalKm) + ' km · ' + names.join(' / ') +
            (line.virtualHubs && line.virtualHubs.length ? '（虚拟跨线：' + line.virtualHubs.join('、') + '）' : '') +
            (retarget ? '（沿海径路，终点按动卧口径改为' + retarget.name + '）' : '')
    };
  }

  /* ---------- 预置径路：沿海动卧经广深港终到广州南 ---------- */
  function preset(id) {
    if (id !== 'yanhai_gz') return { error: '未知预置径路' };
    const yh = lineOf('yanhai'), gsg = lineOf('guangshenggang');
    if (!yh || !gsg) return { error: '沿海 / 广深港数据未就绪' };
    const steps = [
      { cid: 'yh',    from: '上海虹桥', to: '深圳北',  kFrom: 0, kTo: yh.totalKm },
      { cid: 'gsg_r', from: '深圳北',   to: '广州南',  kFrom: 102, kTo: 0 }
    ];
    const line = compose(steps, {
      name: '沿海客专 · 广深港（动卧）', sleeperOk: true,
      services: [
        { id:'D907', name:'动卧 · 上海虹桥→广州南', kind:'express', sleeper:true,
          defaultTrain:'cr400afae',
          stops:['上海虹桥','杭州东','宁波','温州南','福州南','厦门北','深圳北','广州南'],
          note:'动卧 · 沿海夜间铺位车 · 深圳北后经广深港高铁至广州南 · 终到广州南' },
        { id:'D909', name:'动卧 · 上海虹桥→广州南（CRH2E）', kind:'express', sleeper:true,
          defaultTrain:'crh2e',
          stops:['上海虹桥','杭州东','宁波','温州南','福州南','厦门北','深圳北','广州南'],
          note:'动卧 · CRH2E 担当 · 经沿海 + 广深港 · 终到广州南' }
      ],
      note: '动卧经广深港延伸至广州南'
    });
    line.allowSleeper = ['crh2e', 'cr400afae'];
    line.sub = '上海虹桥 → 广州南';
    line.odFromKey = key('yanhai', '上海虹桥');
    line.odToKey = key('guangshenggang', '广州南');
    return { line, serviceId: 'D907', note: '动卧 · 终到广州南（沿海 + 广深港）' };
  }

  SIM.HUB = {
    CORRIDORS, CMAP, VIRTUALS,
    key, parseKey, stations, stationsBetween,
    needLines, makeRoute, preset, odEnds, defaultOd,
    compose, sliceLine, shortestPath, chainToSteps, viaFor,
    edgeCost, geoScore, segSpeed, routeMetrics, terminalNeedsReverse, REVERSE_TERMINALS,
    norm, isHub: n => !!(SIM.STATION_PACK && SIM.STATION_PACK.index &&
      SIM.STATION_PACK.index.stations.some(s => s.node === norm(n) && s.hub)),
    _graph: graph
  };
})(window);
