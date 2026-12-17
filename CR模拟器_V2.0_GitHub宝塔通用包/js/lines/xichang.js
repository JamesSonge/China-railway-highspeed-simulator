/* ==========================================================================
 * js/lines/xichang.js — 西长联络线（北京西 → 北京，9.4 km，3 个节点）
 * --------------------------------------------------------------------------
 * 定位：北京枢纽内的短联络线，用于把京广方向的车底送进北京站。
 *       全线不足 10 km，是「枢纽联络线」这一类的样板：低速、短站距、无长途停站。
 *
 * 【口径说明】
 *   · 正式的「西长联络线」指北京西—长辛店（京广线接入段），长约 16 km；
 *     本条按用户口径做成「北京西—北京」的枢纽联络线，站名与里程取公开资料近似值。
 *   · 设计速度按联络线取 80 km/h（枢纽内限速），CTCS-0/1 级。
 *   · 广安门为乘降所级节点（不办理客运），在数据里用 kind:'yard' 表达。
 * ========================================================================== */
(function (global) {
  const SIM = global.SIM = global.SIM || {};

  const STATIONS = [
    { name:'北京西', km:0,   plat:10, tracks:20, kind:'terminal', motif:'gate',
      style:'10台20线 · 京广方向始发', terrain:'北京 · 西三环', approx:true },
    { name:'广安门', km:4.2, plat:0,  tracks:2,  kind:'yard', motif:'plain',
      style:'乘降所 · 不办理客运 · 枢纽内区间', terrain:'北京 · 广安门', approx:true },
    { name:'北京',   km:9.4, plat:8,  tracks:16, kind:'terminal', motif:'bjzhan',
      style:'8台16线 · 京沪/京哈方向始发 · 尽头式', terrain:'北京 · 建国门', approx:true }
  ];

  const BIOMES = [
    { from:0, to:9.4, id:'urbancore', name:'北京城区 · 枢纽联络线',
      ground:'#7d8378', field:['#8d9478','#9aa184','#78806d'],
      leaf:['#3f6f39','#527d40','#35602f'], mountain:'#77807a',
      sky:'#9dc4e2', treeDensity:0.9, houseDensity:3.2, hill:0, water:0.1 }
  ];

  const LANDMARKS = [
    /* 洞口：进入 / 驶出地下直径线的洞门（世界层据此铺洞门与翼墙） */
    { kind:'portal', name:'北京西 · 地下直径线洞口', km:1.2, length:40,
      note:'北京西站东咽喉进入地下直径线（示意）', approx:true },
    /* 隧道本体：北京城区段以地下直径线方式穿越，不是地面运行 */
    { kind:'tunnel', name:'北京地下直径线', km:2.0, length:1000, limit:160,
      note:'北京站—北京西站 城市地下直径线 · 双线盾构隧道（示意）', approx:true },
    { kind:'portal', name:'北京 · 地下直径线洞口', km:8.3, length:40,
      note:'驶出地下直径线进入北京站咽喉（示意）', approx:true },
    { kind:'city', name:'北京 · 城区建筑群', km:5, length:120, note:'枢纽内高层建筑（示意）', approx:true },
    { kind:'bridge', name:'莲花池东路框构', km:2.4, length:60, note:'下穿城市道路（示意）', approx:true }
  ];

  /* 地下区段：北京站—北京西站为地下直径线，全线大部分走地下。
   * 世界层会据此自动铺隧道壳（侧壁 + 衬砌 + 洞内照明）并生成限速区，
   * 规则层会在进入/驶出时播报「进入地下区段」。 */
  const UNDERGROUND = [
    { from:1.4, to:8.4, limit:160, name:'北京地下直径线' }
  ];

  /* 枢纽接口：与京哈 / 京广 / 京沪 的贯通关系（用户要求星火联络线与西长联络线贯通） */
  const JUNCTIONS = [
    { km:0,   name:'北京西站', lines:['西长联络线','京广高铁','京哈高铁'],
      note:'西长联络线西端。京广高铁正线起点；京哈跨线车经此始发。' },
    { km:9.4, name:'北京站', lines:['西长联络线','京哈高铁','京沪高铁','京广高铁'],
      note:'西长联络线东端。经星火联络线接通京哈（北京朝阳方向），经京沪线接通北京南。' }
  ];

  const SEGMENTS = [
    { id:'xc', name:'西长联络线', from:0, to:9.4, opened:'1996-01-21',
      note:'北京西—北京 · 9.4km · 枢纽联络线 · 限速 80' }
  ];

  const SERVICES = [
    { id:'0X001', name:'0X001 · 空车底回送', kind:'local', defaultTrain:'crh380bl',
      stops:['北京西','北京'], note:'不办客 · 车底回送' },
    { id:'0X003', name:'0X003 · 跨线动车', kind:'semi', defaultTrain:'crh380bl',
      stops:['北京西','北京'], note:'京广—京沪跨线运用' }
  ];

  SIM.registerLine({
    id: 'xichang',
    name: '西长联络线',
    sub: '北京西 → 北京',
    code: 'XCL',
    enabled: true,
    totalKm: 9.4,
    startKm: 0,
    direction: '下行 · 北京西 → 北京（枢纽联络线）',
    trainNo: '0X001',
    trainType: 'CRH380BL · 空车底回送（不准入复兴号）',
    theme: { accent:'#c8a24a', gold:'#f2bf4b', cyan:'#61d6e6' },
    spec: {
      maxSpeed: 80,
      control: 'CTCS-0 / 1 · 枢纽联络线',
      track: '有砟轨道 · 枢纽内框构与桥涵',
      trainNo: '0X001',
      train: 'CRH380BL · 枢纽限速 80（不准入复兴号）',
      unitPerKm: 200,                      // 短线路放大比例，避免一站一屏
      geo: { lat0:39.89, lon0:116.32, lat1:39.90, lon1:116.43 }
    },
    stations: STATIONS,
    biomes: BIOMES,
    landmarks: LANDMARKS,
    segments: SEGMENTS,
    services: SERVICES,
    underground: UNDERGROUND,
    junctions: JUNCTIONS,
    signals: {
      home: ['黄','绿','红','黄','月白'],
      block: ['绿','红','黄'],
      text: { G:'绿灯 · 前方≥3闭塞分区空闲', GY:'绿黄灯 · 前方2分区空闲', Y:'黄灯 · 前方1分区空闲', R:'红灯 · 禁止越过' }
    }
  });
})(window);
