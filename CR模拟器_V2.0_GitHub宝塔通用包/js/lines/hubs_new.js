/* ==========================================================================
 * hubs_new.js — 2026-11-30 新增：京张高铁 / 京雄城际 / 沪通铁路（沪苏通）
 * --------------------------------------------------------------------------
 * 目的：把「北京大兴」接进路网，并补沪苏通与省会枢纽联络。
 *       京张 / 崇礼 / 张呼 因与既有高铁网无直通径路（不互通），按用户口径移除。
 *
 * 数据口径：
 *   · 站名、里程取公开资料（京张 174 km / 京雄 92 km / 沪苏通 143 km），
 *     站台规模与小站风格为示意值，标 approx:true 的字段不参与验收断言。
 *   · 两条线都是「新站 + 断头端」，与既有网的连接靠 station_pack 的虚拟联络：
 *       北京北 — 北京        6 km（京张接入北京枢纽，示意）
 *     沪苏通以「上海」为起点（上海东 2027 年才开通，按用户口径不建虚构站）。
 *     北京大兴在京雄线上，天然经北京西接入。
 * ========================================================================== */
(function () {
  if (!window.SIM || !SIM.registerLine) return;

  /* ======================================================================
   * 2. 京雄城际 · 北京西—雄安（92 km，350）
   * ==================================================================== */
  SIM.registerLine({
    id: 'jingxiong',
    name: '京雄城际',
    sub: '北京西 → 雄安',
    code: 'JX',
    enabled: true,
    totalKm: 92,
    trainNo: 'C2701',
    trainType: 'CR400AF · 350 km/h',
    theme: { accent: '#9a6b3f', gold: '#f2bf4b', cyan: '#61d6e6' },
    spec: {
      maxSpeed: 350, control: 'CTCS-3', track: 'CRTSⅢ 型板式无砟',
      unitPerKm: 42,
      geo: { lat0: 39.895, lon0: 116.322, lat1: 39.043, lon1: 115.973 }
    },
    stations: [
      { name: '北京西', motif: 'gate', km: 0, plat: 10, tracks: 20, kind: 'hub',
        style: '10台20线 · 京雄城际始发', terrain: '北京 · 丰台', approx: false },
      { name: '北京大兴', motif: 'glass', km: 33, plat: 2, tracks: 6, kind: 'major',
        style: '2台6线 · 大兴机场地下站', terrain: '北京 · 大兴机场', approx: false },
      { name: '雄安', motif: 'wing', km: 92, plat: 4, tracks: 10, kind: 'terminal',
        style: '4台10线 · 雄安新区', terrain: '保定 · 雄安', approx: false }
    ],
    biomes: [
      { from: 0, to: 40, id: 'bj_south', name: '北京南郊 · 永定河冲积',
        ground: '#7d8f66', field: ['#95a56d', '#a7ae7b', '#84965f'], leaf: ['#45713d', '#558344', '#3a6637'],
        mountain: '#74877b', sky: '#8fbfe2', treeDensity: 1.1, houseDensity: 1.7, hill: .1, water: .4 },
      { from: 40, to: 92, id: 'jizhong', name: '冀中平原 · 白洋淀',
        ground: '#7f9360', field: ['#9cae66', '#b3b273', '#87a05a'], leaf: ['#47743c', '#58893f', '#3b6836'],
        mountain: '#75897c', sky: '#8fbfe2', treeDensity: 1.0, houseDensity: .9, hill: .05, water: .8 }
    ],
    segments: [
      { id: 'jx1', name: '北京西—大兴机场', from: 0, to: 33, opened: '2019-09-26', note: '城区地下段' },
      { id: 'jx2', name: '大兴机场—雄安', from: 33, to: 92, opened: '2020-12-27', note: '350 km/h' }
    ],
    landmarks: [
      { kind: 'tunnel', name: '北京西地下直径段', km: 8, length: 300, limit: 200, note: '（示意）', approx: true },
      { kind: 'bridge', name: '永定河特大桥', km: 25, length: 220, note: '（示意）', approx: true },
      { kind: 'city', name: '大兴机场', km: 33, length: 200, note: '空铁联运枢纽', approx: false }
    ],
    atpSegments: [{ from: 0, to: 33, atp: 200, name: '城区段 200' },
                  { from: 33, to: 92, atp: 350, name: '京雄 350' }],
    junctions: [
      { km: 0, name: '北京西', lines: ['京广高铁', '京哈高铁', '京雄城际'], note: '北京西枢纽（共用站）' },
      { km: 33, name: '北京大兴', lines: ['京雄城际'], note: '大兴机场' },
      { km: 92, name: '雄安', lines: ['京雄城际', '雄商高铁'], note: '断头（雄商 / 雄忻暂未建模）' }
    ]
  });

  /* ======================================================================
   * 3. 沪苏通铁路 · 上海—南通西（137 km，200）
   * ==================================================================== */
  SIM.registerLine({
    id: 'hutong',
    name: '沪苏通铁路',
    sub: '上海 → 南通西',
    code: 'HT',
    enabled: true,
    totalKm: 137,
    trainNo: 'C3801',
    trainType: 'CRH6A · 200 km/h',
    theme: { accent: '#3f9a86', gold: '#f2bf4b', cyan: '#61d6e6' },
    spec: {
      maxSpeed: 200, control: 'CTCS-2', track: '有砟 / 无砟混铺 · 客货共线',
      unitPerKm: 34,
      geo: { lat0: 31.249, lon0: 121.455, lat1: 32.030, lon1: 120.850 }
    },
    stations: [
      { name: '上海', motif: 'gate', km: 0, plat: 12, tracks: 26, kind: 'hub',
        style: '12台26线 · 沪苏通始发', terrain: '上海 · 闸北', approx: false },
      { name: '太仓', motif: 'plain', km: 50, plat: 2, tracks: 4, kind: 'small',
        style: '2台4线 · 太仓港', terrain: '苏州 · 太仓', approx: false },
      { name: '常熟', motif: 'plain', km: 88, plat: 2, tracks: 4, kind: 'small',
        style: '2台4线 · 常熟', terrain: '苏州 · 常熟', approx: false },
      { name: '张家港', motif: 'beam', km: 106, plat: 3, tracks: 6, kind: 'major',
        style: '3台6线 · 张家港', terrain: '苏州 · 张家港', approx: false },
      { name: '南通西', motif: 'wave', km: 137, plat: 4, tracks: 10, kind: 'hub',
        style: '4台10线 · 沪苏通长江大桥北岸', terrain: '南通 · 通州', approx: false }
    ],
    biomes: [
      { from: 0, to: 70, id: 'sh_delta', name: '长江三角洲 · 水网',
        ground: '#7f9360', field: ['#9cae66', '#b3b273', '#87a05a'], leaf: ['#47743c', '#58893f', '#3b6836'],
        mountain: '#75897c', sky: '#8fbfe2', treeDensity: 1.0, houseDensity: 1.8, hill: .03, water: 1.0 },
      { from: 70, to: 137, id: 'jiangbei', name: '江北平原 · 沿江',
        ground: '#7d935e', field: ['#9aad64', '#b0b271', '#859e58'], leaf: ['#46733b', '#57883e', '#3a6735'],
        mountain: '#75897c', sky: '#8fbfe2', treeDensity: 1.0, houseDensity: 1.1, hill: 0, water: .95 }
    ],
    segments: [
      { id: 'ht1', name: '上海—太仓', from: 0, to: 50, opened: '2020-07-01', note: '经安亭西 / 上海西 · 200 km/h' },
      { id: 'ht2', name: '太仓—南通西', from: 50, to: 137, opened: '2020-07-01', note: '沪苏通铁路 · 200 km/h' }
    ],
    landmarks: [
      { kind: 'bridge', name: '沪苏通长江大桥', km: 112, length: 320, limit: 200,
        note: '公铁两用斜拉桥 · 主跨 1092 m', approx: false },
      { kind: 'river', name: '长江 · 南通段', km: 124, length: 200, note: '（示意）', approx: true }
    ],
    atpSegments: [{ from: 0, to: 137, atp: 200, name: '沪苏通 200' }],
    junctions: [
      { km: 0, name: '上海', lines: ['沪苏通铁路', '京沪线', '沪宁城际'], note: '上海站' },
      { km: 50, name: '太仓', lines: ['沪苏通铁路', '沪宁沿江'], note: '太仓站' },
      { km: 137, name: '南通西', lines: ['沪苏通铁路', '盐通高铁'], note: '接盐通高铁（已连通）' }
    ],
    allowTrains: ['crh2a', 'crh6a']
  });

  /* ======================================================================
   * 5. 盐通高铁 · 南通西—盐城（156 km，350）——接沪通断头
   * ==================================================================== */
  SIM.registerLine({
    id: 'yantong', name: '盐通高铁', sub: '南通西 → 盐城', code: 'YT',
    enabled: true, totalKm: 156, trainNo: 'G8281', trainType: 'CR400AF · 350 km/h',
    theme: { accent: '#3f7f9a', gold: '#f2bf4b', cyan: '#61d6e6' },
    spec: { maxSpeed: 350, control: 'CTCS-3', track: 'CRTSⅢ 型板式无砟', unitPerKm: 34,
      geo: { lat0: 32.030, lon0: 120.850, lat1: 33.349, lon1: 120.161 } },
    stations: [
      { name:'南通西', motif:'wave',  km:0,   plat:4, tracks:10, kind:'hub',      style:'4台10线 · 沪苏通 / 盐通', terrain:'南通 · 通州', approx:false },
      { name:'如皋南', motif:'plain', km:35,  plat:2, tracks:4,  kind:'small',    style:'2台4线', terrain:'南通 · 如皋', approx:false },
      { name:'海安',   motif:'plain', km:70,  plat:3, tracks:6,  kind:'major',    style:'3台6线', terrain:'南通 · 海安', approx:false },
      { name:'东台',   motif:'plain', km:110, plat:2, tracks:4,  kind:'small',    style:'2台4线', terrain:'盐城 · 东台', approx:false },
      { name:'盐城',   motif:'wing',  km:156, plat:4, tracks:10, kind:'terminal', style:'4台10线 · 徐盐 / 盐通', terrain:'盐城 · 亭湖', approx:false }
    ],
    biomes: [
      { from:0, to:156, id:'subei', name:'苏北平原 · 滩涂',
        ground:'#7d935e', field:['#9aad64','#b0b271','#859e58'], leaf:['#46733b','#57883e','#3a6735'],
        mountain:'#75897c', sky:'#8fbfe2', treeDensity:.9, houseDensity:1.0, hill:0, water:.9 }
    ],
    segments: [ { id:'yt1', name:'南通西—盐城', from:0, to:156, opened:'2020-12-30', note:'350 km/h' } ],
    landmarks: [ { kind:'bridge', name:'通榆河特大桥', km:60, length:220, note:'（示意）', approx:true } ],
    atpSegments: [ { from:0, to:156, atp:350, name:'盐通 350' } ],
    junctions: [ { km:0, name:'南通西', lines:['沪通铁路','盐通高铁'], note:'沪通断头在此续接' },
                 { km:156, name:'盐城', lines:['盐通高铁','徐盐'], note:'断头（徐盐 / 盐连暂未建模）' } ]
  });

})();
