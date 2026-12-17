/* ==========================================================================
 * js/lines/guangzhu.js — 广珠城际（广州南 → 珠海，116 km，16 站）
 * --------------------------------------------------------------------------
 * 定位：珠三角城际，断头线（不进广州枢纽、不与其它线贯通），
 *       是本项目里第一条「200km/h 城际」线路，用来验证低速城际的停站节奏。
 *
 * 【已核实基线】
 *   广珠城际铁路 2011-01-07 开通，主线 广州南—珠海 约 116 km，
 *   另有一条 小榄—新会 支线（约 26 km，古镇/江门东/江门/新会）；
 *   设计速度 200 km/h，CTCS-2，CRH6A / CRH1A-A 类城际动车组担当。
 *   ⚠ 支线为 Y 形分叉，本模拟器按「单线贯通」处理，只建模主线；
 *     支线站名与里程记录在 line.branch 里，供后续扩展或线路图展示。
 *   ⚠ 逐站里程为公开资料的近似值，标注 approx:true，接入正式数据时需复核。
 * ========================================================================== */
(function (global) {
  const SIM = global.SIM = global.SIM || {};

  /* ---------- 站表（主线 16 站） ---------- */
  const STATIONS = [
    { name:'广州南', km:0,   plat:15, tracks:28, kind:'terminal', motif:'leaf',
      style:'15台28线 · 华南枢纽 · 与京广/广深港共站', terrain:'珠三角 · 城市群', approx:true },
    { name:'碧江',   km:9,   plat:2, tracks:4, kind:'small', motif:'wave',
      style:'2台4线 · 陈村水道 · 波浪屋面', terrain:'珠三角 · 水网', approx:true },
    { name:'北滘',   km:15,  plat:2, tracks:4, kind:'small', motif:'fins',
      style:'2台4线 · 家电工业 · 竖向百叶', terrain:'顺德 · 城镇连绵', approx:true },
    { name:'顺德',   km:22,  plat:2, tracks:4, kind:'major', motif:'gate',
      style:'2台4线 · 清晖园岭南门楼', terrain:'顺德 · 城镇中心', approx:true },
    { name:'顺德学院', km:26, plat:2, tracks:4, kind:'small', motif:'classic',
      style:'2台4线 · 学院风柱廊', terrain:'顺德 · 大学城', approx:true },
    { name:'容桂',   km:32,  plat:2, tracks:4, kind:'small', motif:'boat',
      style:'2台4线 · 容桂水道舟形', terrain:'顺德 · 河网', approx:true },
    { name:'南头',   km:40,  plat:2, tracks:4, kind:'small', motif:'plain',
      style:'2台4线 · 线侧下式站房', terrain:'中山 · 北部城镇', approx:true },
    { name:'小榄',   km:47,  plat:4, tracks:6, kind:'major', motif:'que',
      style:'4台6线 · 小榄菊花会 · 支线接轨站', terrain:'中山 · 小榄', approx:true },
    { name:'东升',   km:53,  plat:2, tracks:4, kind:'small', motif:'tile',
      style:'2台4线 · 青砖坡顶', terrain:'中山 · 平原', approx:true },
    { name:'中山北', km:60,  plat:4, tracks:6, kind:'major', motif:'portal',
      style:'4台6线 · 门阙式站房', terrain:'中山 · 城区北', approx:true },
    { name:'中山',   km:66,  plat:4, tracks:8, kind:'hub', motif:'arch7',
      style:'4台8线 · 孙中山故里 · 骑楼拱廊', terrain:'中山 · 城区中心', approx:true },
    { name:'南朗',   km:76,  plat:2, tracks:4, kind:'small', motif:'stone',
      style:'2台4线 · 翠亨村石构', terrain:'中山 · 五桂山北', approx:true },
    { name:'翠亨',   km:82,  plat:2, tracks:4, kind:'small', motif:'scroll',
      style:'2台4线 · 书卷形站房', terrain:'中山 · 名人故里', approx:true },
    { name:'珠海北', km:90,  plat:4, tracks:6, kind:'major', motif:'glass',
      style:'4台6线 · 玻璃幕墙', terrain:'珠海 · 唐家湾', approx:true },
    { name:'唐家湾', km:101, plat:2, tracks:4, kind:'small', motif:'eave3',
      style:'2台4线 · 民国骑楼街', terrain:'珠海 · 大学城', approx:true },
    { name:'珠海',   km:116, plat:3, tracks:6, kind:'terminal', motif:'wing',
      style:'3台6线 · 海滨终点站 · 贝翼屋面', terrain:'珠海 · 香洲', approx:true }
  ];

  /* ---------- 地貌：水网城镇 → 河网丘陵 ---------- */
  const BIOMES = [
    { from:0,  to:47,  id:'delta',  name:'珠江三角洲 · 水网与城镇',
      ground:'#6e8c62', field:['#8eab60','#a5b274','#79985a','#b8bf7d'],
      leaf:['#3f7a3c','#548c44','#366c36'], mountain:'#6b8577',
      sky:'#8fc4e4', treeDensity:1.2, houseDensity:2.2, hill:0.05, water:0.9 },
    { from:47, to:116, id:'zhongshan', name:'中山江门 · 河网与丘陵',
      ground:'#75895f', field:['#94a862','#a9b074','#7f9757'],
      leaf:['#427539','#578940','#386a34'], mountain:'#6d8377',
      sky:'#93c1e2', treeDensity:1.4, houseDensity:1.5, hill:0.5, water:0.7 }
  ];

  /* ---------- 地标 ---------- */
  const LANDMARKS = [
    { kind:'bridge', name:'陈村水道特大桥', km:6, length:200, note:'跨陈村水道 · 连续梁（示意）', approx:true },
    { kind:'river',  name:'容桂水道特大桥', km:34, length:170, note:'跨容桂水道（示意）', approx:true },
    { kind:'bridge', name:'小榄水道大桥',   km:47, length:150, note:'跨小榄水道 · 支线接轨处（示意）', approx:true },
    { kind:'city',   name:'中山 · 城市天际线', km:66, length:220, note:'中山城区（示意）', approx:true },
    { kind:'river',  name:'前山水道大桥',   km:110, length:150, note:'进入珠海市区（示意）', approx:true }
  ];

  /* ---------- 区段 ---------- */
  const SEGMENTS = [
    { id:'gz-sd', name:'广珠段', from:0,  to:47,  opened:'2011-01-07', note:'广州南—小榄 · 47km · 200km/h 城际' },
    { id:'zs',    name:'中山段', from:47, to:90,  opened:'2011-01-07', note:'小榄—珠海北 · 43km · 城区密集停站' },
    { id:'zh',    name:'珠海段', from:90, to:116, opened:'2011-01-07', note:'珠海北—珠海 · 26km · 终点' }
  ];

  /* ---------- 支线（Y 形分叉，本模拟器不建模，仅登记） ---------- */
  const BRANCH = {
    name:'小榄—新会 支线', lengthKm:26, at:'小榄',
    stations:[
      { name:'古镇',   km:6,  plat:2, tracks:4 },
      { name:'江门东', km:14, plat:2, tracks:4 },
      { name:'江门',   km:20, plat:3, tracks:6 },
      { name:'新会',   km:26, plat:2, tracks:4 }
    ],
    note:'Y 形支线，单线贯通无法表达，暂不建模；站点数据保留以便后续做分叉线路图'
  };

  /* ---------- 车次：城际 C 字头，站站停为主 ---------- */
  const SERVICES = [
    { id:'C7601', name:'C7601 · 各站停车', kind:'local', defaultTrain:'crh380bl',
      stops:['广州南','碧江','北滘','顺德','顺德学院','容桂','南头','小榄','东升','中山北','中山','南朗','翠亨','珠海北','唐家湾','珠海'],
      note:'16 站全停 · 200km/h 城际节奏' },
    { id:'C7603', name:'C7603 · 大站快车', kind:'semi', defaultTrain:'crh380al',
      stops:['广州南','顺德','小榄','中山北','中山','珠海北','珠海'],
      note:'停 7 站 · 广州南—珠海约 55 分钟' },
    { id:'C7605', name:'C7605 · 直达', kind:'express', defaultTrain:'crh380bl',
      stops:['广州南','中山','珠海'],
      note:'停 3 站 · 直通城际' }
  ];

  SIM.registerLine({
    id: 'guangzhu',
    intercity: true,
    name: '广珠城际',
    sub: '广州南 → 珠海',
    code: 'GZC',
    enabled: true,
    totalKm: 116,
    startKm: 0,
    direction: '下行 · 广州南 → 珠海（断头线）',
    trainNo: 'C7601',
    trainType: 'CRH380BL · 城际运用（不准入复兴号）',
    theme: { accent:'#3f8fd6', gold:'#f2bf4b', cyan:'#63d9dd' },
    spec: {
      maxSpeed: 200,
      control: 'CTCS-2',
      track: 'CRTSⅠ 型双块式无砟轨道',
      trainNo: 'C7601',
      train: 'CRH380BL · ATP 200（城际运用 · 本线无 350 区段，不准入复兴号）',
      unitPerKm: 90,                       // 16 站/116km，放大比例避免站房互相插入
      geo: { lat0:23.00, lon0:113.27, lat1:22.27, lon1:113.58 }   // 广州南 → 珠海
    },
    stations: STATIONS,
    biomes: BIOMES,
    landmarks: LANDMARKS,
    segments: SEGMENTS,
    services: SERVICES,
    branch: BRANCH,
    signals: {
      home: ['黄','绿','红','黄','月白'],
      block: ['绿','红','黄'],
      text: { G:'绿灯 · 前方≥3闭塞分区空闲', GY:'绿黄灯 · 前方2分区空闲', Y:'黄灯 · 前方1分区空闲', R:'红灯 · 禁止越过' }
    }
  });
})(window);
