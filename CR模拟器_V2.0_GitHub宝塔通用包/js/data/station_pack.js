/* ==========================================================================
 * station_pack.js — 全路网站点数据包（跨线寻径的底座）
 * --------------------------------------------------------------------------
 * 【这个包是干什么的】
 *   1) 把 21 条线路的每个车站登记成一张全网索引（站名 / 所属线路 / 里程 / 站型），
 *      始发终到搜索框、跨线寻径、枢纽换乘都从这张表里取，不再各处硬编码站名。
 *   2) 统同一物理站的不同写法（沈阳 / 沈阳站），跨线只使用同站节点或
 *      已建模并有数据支撑的联络线；未经核实的同城异站连接不参与寻径。
 *      例如咸宁南是武咸城际尽头站，不与京广高铁咸宁北直接相连。
 *
 * 【对外接口】
 *   SIM.STATION_PACK.index        全站索引（懒构建，见 build()）
 *   SIM.STATION_PACK.build()      强制重建索引
 *   SIM.STATION_PACK.find(kw, n)  关键词检索（站名 / 线路名）
 *   SIM.STATION_PACK.norm(name)   站名归一
 *   SIM.STATION_PACK.virtuals()   虚拟联络清单 [{a,b,km,hub}]
 * ========================================================================== */
(function (global) {
  const SIM = global.SIM = global.SIM || {};

  /* ---------- 站名归一：左边是数据里出现的写法，右边是统一节点名 ----------
   * 京哈线上叫「沈阳站」、沈大线上叫「沈阳」，是同一个月台；
   * 沪昆线写「上海松江」、沿海线写「松江南」，也是同一个站。 */
  const ALIAS = {
    '沈阳站': '沈阳',
    '松江南': '上海松江',
    '广州北': '广州北',
    '天津西': '天津西'
  };

  /* ---------- 同城异站虚拟联络 ----------
   * 只登记「跨线必需、且数据里没有同名共用站」的站对。
   * 大部分枢纽（北京 / 郑州东 / 长沙南 / 西安北 / 兰州西 / 徐州东 / 南京南 /
   * 杭州东 / 广州南 / 深圳北 / 德州东 / 石家庄 / 昆山南 / 上海虹桥 …）两条线
   * 本身就共用同一个站名，属于天然跨线点，不需要在这里登记。 */
  /* 寻径只允许同站换乘和已建模的真实联络线。未核实的同城异站边不参与计算，
   * 尤其不得把尽头站咸宁南直接接入京广高铁咸宁北。 */
  const VIRTUAL = [];

  /* 部分线路数据没写 spec.geo（京哈 / 沈大 / 徐兰 / 兰新），
   * 这里补一份端点经纬度，只为「站点纬度插值」服务（高寒车北京以北判定用）。
   * 数值取两端实际站坐标，线性插值对纬度判定足够准。 */
  const GEO_FALLBACK = {
    jingha:  { lat0: 39.90, lon0: 116.32, lat1: 45.80, lon1: 126.60 },  // 北京西 → 哈尔滨西
    shenda:  { lat0: 41.80, lon0: 123.43, lat1: 38.98, lon1: 121.60 },  // 沈阳 → 大连北
    xulan:   { lat0: 34.26, lon0: 117.19, lat1: 36.07, lon1: 103.83 },  // 徐州东 → 兰州西
    lanxin:  { lat0: 36.07, lon0: 103.83, lat1: 43.83, lon1: 87.62 }    // 兰州西 → 乌鲁木齐
  };

  const SUF = ['东南', '西南', '东北', '西北', '东', '西', '南', '北', '站'];
  function cityOf(name) {
    let s = String(name || '');
    for (let i = 0; i < SUF.length; i++) {
      if (s.length > 2 && s.slice(-SUF[i].length) === SUF[i]) { s = s.slice(0, -SUF[i].length); break; }
    }
    return s;
  }

  function norm(name) { return ALIAS[name] || name; }

  let INDEX = null;

  /* 扫描 SIM.LINES 生成全网索引。数据文件是按需注入的，所以做成懒构建：
   * 第一次调用时若发现线路比上次多，自动重建。 */
  function build() {
    const keys = [], idx = [];
    const lines = SIM.listLines ? SIM.listLines() : Object.keys(SIM.LINES || {}).map(k => SIM.LINES[k]);
    const byNode = Object.create(null);
    (lines || []).forEach(l => {
      if (!l || !l.enabled || l.placeholder || !l.stations || l.virtualLink) return;
      keys.push(l.id);
      const g = (l.spec && l.spec.geo) || GEO_FALLBACK[l.id] || null;
      const tot = l.totalKm || 1;
      l.stations.forEach(st => {
        if (!st || st.kind === 'yard' || st.noService === true) return;
        /* 站点纬度：按线路 geo 两端线性插值。高寒车「北京以北」判定要用它，
         * 也顺便给「同城异站」一个可算的距离依据。 */
        let lat = null, lon = null;
        if (g) {
          const t = Math.max(0, Math.min(1, (st.km || 0) / tot));
          lat = g.lat0 + (g.lat1 - g.lat0) * t;
          lon = g.lon0 + (g.lon1 - g.lon0) * t;
        }
        const node = norm(st.name);
        idx.push({
          lineId: l.id, lineName: l.name, lineSub: l.sub || '',
          name: st.name, node, city: cityOf(st.name),
          km: st.km, kind: st.kind || 'small',
          lat, lon,
          rank: (l.spec && l.spec.maxSpeed) || 200
        });
        if (lat !== null && (!byNode[node] || byNode[node].lat === null)) {
          byNode[node] = { name: node, lat, lon };
        }
      });
    });
    /* 未载入线路的站点：从构建期静态索引补进来。
     * 线路数据是懒加载的，搜索框必须能查到「还没载入」的线路，
     * 否则云上多文件版只能搜到当前这一条线（曾经只搜得到京广）。
     * 已载入的线路用真实数据（带 lat/lon），这里跳过，避免重复。 */
    const loadedIds = Object.create(null);
    keys.forEach(k => { loadedIds[k] = 1; });
    (SIM.STATION_INDEX || []).forEach(row => {
      if (!row || row.length < 5) return;
      const name = row[0], lineId = row[1];
      if (loadedIds[lineId]) return;
      const node = norm(name);
      const slot = SIM.LINES && SIM.LINES[lineId];
      idx.push({
        lineId, lineName: row[2], lineSub: '',
        name, node, city: cityOf(name),
        km: row[3], kind: row[4] || 'small',
        lat: null, lon: null,
        /* 同名站跨多条线时，按线路速度取等级（350 干线优先），
         * 否则「南京南」可能落到沪汉蓉上，径路绕远。 */
        rank: row[5] || (slot && slot.spec && slot.spec.maxSpeed) || 250,
        staticIndex: true
      });
    });

    /* 枢纽站：同一个节点名出现在两条以上线路上 */
    const cnt = Object.create(null);
    idx.forEach(s => { cnt[s.node] = (cnt[s.node] || 0) + 1; });
    /* 站名重复度（同名站在同一条线上只算一次） */
    const seen = Object.create(null);
    idx.forEach(s => {
      const k = s.node + '|' + s.lineId;
      s.dup = !!seen[k];
      seen[k] = 1;
      s.hub = cnt[s.node] > 1;
    });
    INDEX = { builtAt: Date.now(), lines: keys, stations: idx, count: idx.length, byNode };
    PACK.index = INDEX;
    return INDEX;
  }

  /* 关键词检索：站名子串 / 线路名子串；前缀命中优先，其次按枢纽、按里程 */
  function find(kw, limit) {
    const q = String(kw || '').trim();
    const idx = (INDEX || build()).stations;
    if (!q) {
      /* 空关键词：只给枢纽站与始发终到常用站，避免 440 条糊脸 */
      return idx.filter(s => s.hub).slice(0, limit || 40);
    }
    const lo = q.toLowerCase();
    const hit = [];
    idx.forEach(s => {
      const n = s.name.indexOf(q);
      const l = s.lineName.indexOf(q);
      if (n < 0 && l < 0) return;
      let sc = 0;
      if (s.name === q) sc = 100;
      else if (n === 0) sc = 80;
      else if (n > 0) sc = 60;
      else sc = 30;                       // 只命中线路名
      if (s.hub) sc += 8;
      if (s.kind === 'terminal') sc += 4;
      hit.push({ s, sc, n });
    });
    hit.sort((x, y) => (y.sc - x.sc) || (x.n - y.n) || (x.s.km - y.s.km));
    return hit.slice(0, limit || 60).map(h => h.s);
  }

  /* 线路数据是按需注入的，索引必须跟着变：调用方不用关心构建时机 */
  function ensure() {
    const cur = (SIM.listLines ? SIM.listLines() : [])
      .filter(l => l && l.enabled && !l.placeholder && !l.virtualLink).length;
    if (!INDEX || INDEX.lines.length !== cur) build();
    return INDEX;
  }

  function stations() { return ensure().stations; }
  function virtuals() { return VIRTUAL.slice(); }
  function aliases() { return Object.assign({}, ALIAS); }

  const PACK = SIM.STATION_PACK = {
    version: '1.0',
    alias: ALIAS,
    virtual: VIRTUAL,
    index: null,
    build, ensure, find, stations, norm, virtuals, aliases, cityOf,
    summary() {
      const i = ensure();
      return i.lines.length + ' 条线路 / ' + i.count + ' 个办客站 / ' +
        VIRTUAL.length + ' 处虚拟联络 / ' + Object.keys(ALIAS).length + ' 条站名归一';
    }
  };
  global.SIM = SIM;
})(typeof window !== 'undefined' ? window : globalThis);
