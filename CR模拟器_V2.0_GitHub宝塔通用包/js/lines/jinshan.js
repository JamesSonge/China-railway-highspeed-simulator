/* ==========================================================================
 * js/lines/jinshan.js — 金山铁路（上海南 → 金山卫，56.4 km）
 * --------------------------------------------------------------------------
 * 【为什么单独成线】
 *   口径修正（2026-11-30）：金山铁路正线起点是上海南，不是上海虹桥。
 *   引出金山铁路。真实拓扑是「上海南为尽头式车站」：虹桥方向列车经上海南
 *   联络线进上海南后折角，再经莘庄—春申出站去金山卫。单走廊引擎无法在同一
 *   条线里表现折角折返，因此本线把这段按「虹桥 → 春申所 → 上海南 → 金山卫」
 *   的线性里程展开，作为一条独立可选线路；沪昆正线本身仍保持 54 站不掺支线。
 *
 * 【事实基线】
 *   上海南联络线：上海南—春申线路所，双线 7.99 km，设计/运营 160 km/h，
 *     2025-01-05 通车（沪昆高铁、沪苏湖高铁接入上海南）。
 *   金山铁路：上海南—金山卫 56.4 km，9 座车站，设计最高 160 km/h，
 *     2012-09-28 开通；上海南—新桥四线，新桥—金山卫双线。
 *   本线里程：上海南 K0 → 春申 K10 → 金山卫 K56.4；与虹桥的换乘走 station_pack 的虚拟联络（20 km）。
 *   上海南—金山卫 = 56.4 km，与公开里程一致；虹桥—上海南 22 km 为
 *   七宝—春申所 + 7.99 km 联络线的示意合计。
 *
 * 【本线专属机制】
 *   1) atpSegments：0–22 联络线 160，22–78.4 金山铁路 200。
 *   2) unitPerKm=72：最小站间距 5 km × 72 = 360 世界单位，满足站房不互相
 *      插入的硬约束（v2 规范第 5 节）。
 *   3) 车型：车型库无 CRH6A/CRH2A 市域动车，用 CR400AF 系列代跑并注明示意。
 *   4) 3 个车次：S101 直达 / S103 各站停 / S105 大站停；真实金山铁路以
 *      上海南为起点，本线为串联虹桥—上海南—金山卫而把虹桥纳入停站。
 * ========================================================================== */
(function (global) {
  const SIM = global.SIM = global.SIM || {};

  const STATIONS = [
    { name:'上海南', km:0, plat:6, tracks:13, kind:'major', motif:'crane',
      style:'6台13线 · 圆形伞状屋面 · 金山铁路起点', terrain:'徐汇—闵行城区 · 上海', approx:true },
    { name:'莘庄', km:5, plat:3, tracks:6, kind:'major', motif:'fins',
      style:'3台6线 · 铁路/地铁/公交综合枢纽（2024 改造）', terrain:'闵行城区 · 莘庄', approx:true },
    { name:'春申', km:10, plat:2, tracks:4, kind:'small', motif:'tile',
      style:'线侧式小站 · 江南瓦顶 · 2台4线（原金山铁路春申站）', terrain:'松江新桥 · 春申', approx:true },
    { name:'新桥', km:15, plat:2, tracks:4, kind:'small', motif:'stone',
      style:'线侧式站房 · 石构檐口 · 2台4线', terrain:'松江新桥 · 新桥', approx:true },
    { name:'车墩', km:22, plat:2, tracks:4, kind:'small', motif:'classic',
      style:'老上海影视城 · 古典檐口 · 2台4线', terrain:'松江车墩 · 车墩', approx:true },
    { name:'叶榭', km:30, plat:2, tracks:4, kind:'small', motif:'eave3',
      style:'江南水乡重檐 · 2台4线', terrain:'松江叶榭 · 黄浦江上游', approx:true },
    { name:'亭林', km:39, plat:2, tracks:4, kind:'small', motif:'que',
      style:'亭林遗址 · 汉阙双阙 · 2台4线', terrain:'金山亭林 · 亭林', approx:true },
    { name:'金山园区', km:48, plat:2, tracks:4, kind:'small', motif:'portal',
      style:'现代园区门框 · 2台4线（原阮巷站）', terrain:'金山工业区 · 金山园区', approx:true },
    { name:'金山卫', km:56.4, plat:3, tracks:4, kind:'terminal', motif:'wave',
      style:'3台4线 · 杭州湾海防波浪檐口 · 金山铁路终点', terrain:'杭州湾北岸 · 金山卫', approx:false }
  ];

  const BIOMES = [
    { from:0, to:23, id:'songjiang', name:'松江新城 · 圩田水网',
      ground:'#7f9464', field:['#aab168','#94aa61','#b9b873','#7f9c58'],
      leaf:['#497b3d','#5b8a45','#3d6d37'], mountain:'#7c9184',
      sky:'#93c1e4', treeDensity:0.95, houseDensity:1.15, hill:0.1, water:0.9 },
    { from:23, to:56.4, id:'hangzhouwan', name:'杭州湾北岸 · 滨海平原',
      ground:'#84906a', field:['#a9ad6a','#95a463','#b8b675','#83945c'],
      leaf:['#46763c','#588544','#3a6735'], mountain:'#7a8a7c',
      sky:'#9cc8e6', treeDensity:0.8, houseDensity:0.7, hill:0.05, water:1.3 }
  ];

  const LANDMARKS = [
    { kind:'bridge', name:'黄浦江特大桥', km:27, length:110,
      note:'金山铁路跨黄浦江 · 松浦大桥下游新建桥（景观示意）', approx:true },
    { kind:'river', name:'杭州湾 · 金山海岸', km:54, length:80,
      note:'杭州湾北岸 · 金山卫站进站前（景观示意）', approx:true }
  ];

  const SEGMENTS = [
    { id:'jinshan', name:'金山铁路', from:0, to:56.4, opened:'2012-09-28',
      note:'上海南—金山卫 56.4 km · 市域铁路 · 设计最高 160 km/h' }
  ];

  const ATP_SEGMENTS = [
    { from:0, to:56.4, atp:160, name:'金山铁路 160 区段' }
  ];

  const JUNCTIONS = [
    { name:'上海南', km:0, lines:['沪昆高铁上海南联络线','金山铁路'],
      note:'尽头式车站 · 金山铁路起点 · 经虚拟联络接上海虹桥（20 km）' },
    { name:'春申', km:10, lines:['金山铁路','沪昆高铁上海南联络线'],
      note:'春申线路所 · 沪昆正线分岔点' }
  ];

  const SERVICES = [
    { id:'S101', name:'S101 · 上海南—金山卫 直达', kind:'express', defaultTrain:'crh6a',
      stops:['上海南','金山卫'],
      note:'市域直达 · 上海南—金山卫约 32 分钟' },
    { id:'S103', name:'S103 · 各站停', kind:'local', defaultTrain:'crh6a',
      stops:null,
      note:'站站停 · 上海南—金山卫约 60 分钟' },
    { id:'S105', name:'S105 · 大站停', kind:'semi', defaultTrain:'crh6a',
      stops:['上海南','莘庄','春申','新桥','金山卫'],
      note:'大站快车 · 早晚高峰开行' }
  ];

  SIM.registerLine({
    id: 'jinshan',
    intercity: true,
    name: '金山铁路 · 春申联络线',
    sub: '上海南 → 金山卫',
    code: 'JSL',
    enabled: true,
    totalKm: 56.4,
    startKm: 0,
    direction: '下行 · 上海南 → 金山卫',
    trainNo: 'S101',
    trainType: 'CRH6A · 市域 160 km/h',
    theme: { accent:'#3f8f6f', gold:'#d8b04a', cyan:'#58c8c8' },
    spec: {
      maxSpeed: 200,
      control: 'CTCS-0 · 市域铁路（金山铁路）',
      track: '有砟轨道 · 沪春线 / 金山铁路',
      trainNo: 'S101',
      train: 'CRH380BL · 市域示意（车型库无 CRH6A · 本线无 350 区段，不准入复兴号）',
      unitPerKm: 72,
      geo: { lat0:31.194, lon0:121.320, lat1:30.720, lon1:121.340 }
    },
    stations: STATIONS,
    biomes: BIOMES,
    landmarks: LANDMARKS,
    atpSegments: ATP_SEGMENTS,
    atpWarnKm: 6,
    warnAheadKm: 5,
    junctions: JUNCTIONS,
    weatherPool: [['clear',.55],['storm',.15],['thunder',.15],['snow',.08],['wind',.07]],
    segments: SEGMENTS,
    services: SERVICES,
    /* 市域铁路专用车型：CRH6A / CRH6F，别的车型一律不准入 */
    allowTrains: ['crh6a', 'crh6f'],
    signals: {
      home: ['黄','绿','红','黄','月白'],
      block: ['绿','红','黄'],
      text: { G:'绿灯 · 前方≥3闭塞分区空闲', GY:'绿黄灯 · 前方2分区空闲', Y:'黄灯 · 前方1分区空闲', R:'红灯 · 禁止越过' }
    }
  });
})(window);
