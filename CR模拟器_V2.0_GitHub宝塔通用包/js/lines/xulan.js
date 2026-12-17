/* ==========================================================================
 * js/lines/xulan.js — 徐兰高铁（徐州东 → 兰州西）
 * --------------------------------------------------------------------------
 * 【里程口径】全模拟器只采用一个口径：实际运营分段里程合计
 *   = 郑徐 362 + 郑西 505 + 西宝 167 + 宝兰 401 = 1435 km。
 *   本文件 K0 = 徐州东、K1435 = 兰州西，站点、限速、桥隧全部按这条链布置。
 *   《中长期铁路网规划》「四横」口径写作 1346 km（规划示意里程），与
 *   分段合计差 89 km，属规划口径与实建里程的差异；本工程不使用 1346，
 *   也不在两个数字之间做换算，避免「一条线两个全长」。
 *   （详见 docs/研究_徐兰车站.md 第 1 节「里程口径说明」）
 *
 * 【已核实基线】
 *   徐州东—兰州西，途经苏、皖、豫、陕、甘 5 省；约 29 座车站。
 *   郑徐段 362 km / 2016-09-10 通车；郑西段 505 km / 2010-02-06 通车；
 *   西宝段 167 km / 2013-12-28 通车；宝兰段 401 km / 2017-07-09 通车，
 *   宝兰通车后徐兰全线贯通。
 *   速度：郑徐 / 郑西 / 西宝 350 km/h，宝兰 250 km/h（CTCS-2）。
 *
 * 【本线专属机制】
 *   1) atpSegments：K0–K1034 = 350，K1034–K1435 = 250。分段 ATP 在宝鸡南
 *      切换；atpWarnKm=25，让 350→250 有约 25 km 预告与可感知的制动过程，
 *      不会在边界处突变。
 *   2) 黄土隧道：张茅 / 函谷关两座大断面湿陷性黄土隧道按隧道 250 处理
 *      （由 fleet.js 从 landmarks 自动生成限速区，与宝兰 250 叠加时取低值）。
 *   3) junctions：徐州东（京沪/徐盐/徐连）、郑州东（京广/郑渝/郑阜）、
 *      西安北（西成/大西/银西）预留其它高铁线路接口，含 3D 分岔高架与 HUD。
 * ========================================================================== */
(function (global) {
  const SIM = global.SIM = global.SIM || {};

  /* ---------- 站表 ----------
   * K 值为分段里程累加；站台/股道取公开资料，标 approx 的为视觉示意值。
   */
  const STATIONS = [
    /* —— 郑徐段 K0 → K362（2016-09-10）—— */
    { name:'徐州东', km:0, plat:13, tracks:28, kind:'terminal', motif:'gate',
      style:'13台28线 · 汉阙高台 · 京沪/徐兰十字枢纽', terrain:'黄淮平原 · 徐州', approx:true },
    { name:'萧县北', km:41, plat:2, tracks:4, kind:'small', motif:'tile',
      style:'线侧下式站房 · 书画之乡', terrain:'黄淮平原 · 萧县', approx:true },
    { name:'永城北', km:88, plat:2, tracks:4, kind:'small', motif:'stone',
      style:'芒砀山汉画像石母题 · 2台4线', terrain:'黄淮平原 · 永城', approx:true },
    { name:'砀山南', km:117, plat:2, tracks:4, kind:'small', motif:'eave',
      style:'线侧下式站房 · 砀山梨园', terrain:'黄淮平原 · 砀山', approx:true },
    { name:'商丘', km:147, plat:3, tracks:7, kind:'major', motif:'que',
      style:'归德府城墙 · 火文化双阙 · 郑徐场 3台7线', terrain:'豫东平原 · 商丘', approx:true },
    { name:'民权北', km:190, plat:2, tracks:4, kind:'small', motif:'plain',
      style:'线侧下式站房 · 黄河故道', terrain:'豫东平原 · 民权', approx:true },
    { name:'兰考南', km:232, plat:2, tracks:4, kind:'small', motif:'scroll',
      style:'泡桐与焦裕禄精神 · 2台4线', terrain:'豫东平原 · 兰考', approx:true },
    { name:'开封北', km:277, plat:2, tracks:6, kind:'major', motif:'tile',
      style:'宋城铁塔意向 · 宋式坡顶 · 2台6线', terrain:'豫东平原 · 开封', approx:true },

    /* —— 郑西段 K362 → K867（2010-02-06）—— */
    { name:'郑州东', km:362, plat:16, tracks:32, kind:'hub', motif:'ding',
      style:'16台32线 ·「城市之门」青铜鼎 · 最高52.3m', terrain:'黄河冲积平原 · 郑州', approx:false },
    { name:'郑州西', km:386, plat:2, tracks:4, kind:'small', motif:'glass',
      style:'中央采光带 · 2台4线', terrain:'豫西山地东缘 · 荥阳', approx:true },
    { name:'巩义南', km:424, plat:2, tracks:4, kind:'small', motif:'plain',
      style:'线侧下式站房 · 石窟与宋陵', terrain:'豫西山地 · 巩义', approx:true },
    { name:'洛阳龙门', km:486, plat:3, tracks:7, kind:'major', motif:'eave3',
      style:'唐风重檐 · 龙门石窟 · 3台7线', terrain:'伊洛河平原 · 洛阳', approx:true },
    { name:'渑池南', km:536, plat:2, tracks:4, kind:'small', motif:'vessel',
      style:'仰韶彩陶樽形 · 2台4线', terrain:'豫西黄土丘陵 · 渑池', approx:true },
    { name:'三门峡南', km:593, plat:2, tracks:4, kind:'small', motif:'wave',
      style:'黄河大坝波浪竖板 · 2台4线', terrain:'豫西黄土丘陵 · 三门峡', approx:true },
    { name:'灵宝西', km:642, plat:2, tracks:4, kind:'small', motif:'portal',
      style:'函谷关门框 · 2台4线', terrain:'豫西黄土台塬 · 灵宝', approx:true },
    { name:'华山北', km:699, plat:2, tracks:6, kind:'small', motif:'peak',
      style:'华山三峰折面 · 紧邻华山 · 2台6线', terrain:'华山北麓 · 秦岭东段', approx:true },
    { name:'渭南北', km:769, plat:2, tracks:4, kind:'small', motif:'wing',
      style:'展翼屋面 · 2台4线', terrain:'关中平原 · 渭南', approx:true },

    /* —— 西宝段 K867 → K1034（2013-12-28）—— */
    { name:'西安北', km:867, plat:18, tracks:34, kind:'hub', motif:'arch7',
      style:'18台34线 · 汉唐城门七拱 · 西北枢纽', terrain:'关中平原 · 西安', approx:false },
    { name:'咸阳西', km:892, plat:2, tracks:4, kind:'small', motif:'que',
      style:'秦都汉阙 · 2台4线（2021 年由咸阳秦都站合并更名）', terrain:'关中平原 · 咸阳', approx:true },
    { name:'杨陵南', km:942, plat:2, tracks:4, kind:'small', motif:'leaf',
      style:'农科城绿意 · 层叠叶形屋面', terrain:'关中平原 · 杨陵', approx:true },
    { name:'岐山', km:987, plat:2, tracks:4, kind:'small', motif:'scroll',
      style:'周原甲骨卷轴 · 2台4线', terrain:'关中平原 · 岐山', approx:true },
    { name:'宝鸡南', km:1034, plat:5, tracks:11, kind:'major', motif:'ding',
      style:'青铜器之乡 · 周秦鼎形 · 5台11线', terrain:'关中平原西端 · 宝鸡', approx:true },

    /* —— 宝兰段 K1034 → K1435（2017-07-09 · 250 km/h）—— */
    { name:'东岔', km:1094, plat:2, tracks:4, kind:'small', motif:'plain',
      style:'陕甘界线侧站 · 2台4线', terrain:'秦岭西段 · 陕甘界', approx:true },
    { name:'天水南', km:1164, plat:3, tracks:7, kind:'major', motif:'eave',
      style:'麦积山石窟层檐 · 伏羲文化 · 3台7线', terrain:'陇东南黄土梁峁 · 天水', approx:true },
    { name:'秦安', km:1224, plat:2, tracks:4, kind:'small', motif:'tile',
      style:'大地湾遗址 · 2台4线', terrain:'陇中黄土高原 · 秦安', approx:true },
    { name:'通渭', km:1274, plat:2, tracks:4, kind:'small', motif:'plain',
      style:'书画之乡 · 2台4线', terrain:'陇中黄土高原 · 通渭', approx:true },
    { name:'定西北', km:1334, plat:2, tracks:4, kind:'small', motif:'wall',
      style:'战国秦长城 · 2台4线', terrain:'陇中黄土高原 · 定西', approx:true },
    { name:'榆中', km:1384, plat:2, tracks:4, kind:'small', motif:'plain',
      style:'兴隆山线侧站 · 2台4线', terrain:'陇中黄土高原 · 榆中', approx:true },
    { name:'兰州西', km:1435, plat:13, tracks:26, kind:'terminal', motif:'wave',
      style:'13台26线 · 黄河水车与黄河波浪 · 丝路枢纽', terrain:'黄河谷地 · 兰州', approx:true }
  ];

  /* ---------- 地貌：黄淮平原 → 中原 → 豫西黄土 → 关中 → 陇中黄土高原 ---------- */
  const BIOMES = [
    { from:0, to:150, id:'huanghuai', name:'黄淮平原 · 麦田村落',
      ground:'#8b9a63', field:['#b5a45c','#9fae63','#87985a','#c2b072'],
      leaf:['#4d7a3c','#5f8a42','#3f6c36'], mountain:'#7d8f86',
      sky:'#8fbde2', treeDensity:1.0, houseDensity:0.9, hill:0, water:0.15 },
    { from:150, to:430, id:'zhongyuan', name:'中原平原 · 黄河冲积',
      ground:'#87975f', field:['#b0a45e','#9daa64','#83965a','#c0b273'],
      leaf:['#48783a','#5a8840','#3a6a34'], mountain:'#798c80',
      sky:'#90bfe4', treeDensity:1.0, houseDensity:1.1, hill:0.2, water:0.3 },
    { from:430, to:700, id:'yuxi', name:'豫西黄土丘陵 · 窑洞台塬',
      ground:'#9a8d64', field:['#b3a05c','#a99766','#8f8a58','#c6b478'],
      leaf:['#5b7f3f','#6d8c47','#4a7038'], mountain:'#8a7f66',
      sky:'#9dc4e0', treeDensity:0.75, houseDensity:0.55, hill:1.5, water:0.18 },
    { from:700, to:1034, id:'guanzhong', name:'关中平原 · 渭河两岸',
      ground:'#8e9a62', field:['#b4a95e','#a3ad6a','#8b9a58','#c4b77a'],
      leaf:['#4c7a3b','#5f8a42','#3d6b35'], mountain:'#7d8875',
      sky:'#93c0e2', treeDensity:0.95, houseDensity:0.95, hill:0.45, water:0.5 },
    { from:1034, to:1435, id:'longzhong', name:'陇中黄土高原 · 梁峁沟壑',
      ground:'#9c8c65', field:['#b39f60','#a89466','#8e8658','#c1ad76'],
      leaf:['#5d7b40','#6f8a48','#4c6c39'], mountain:'#8b7c63',
      sky:'#a2c4dc', treeDensity:0.55, houseDensity:0.5, hill:2.1, water:0.12 }
  ];

  /* ---------- 桥隧 / 地标 ----------
   * 隧道 / 大桥会在 fleet.js 自动生成 250 限速区；limit 为速度圆牌。
   */
  const LANDMARKS = [
    { kind:'tunnel', name:'张茅隧道', km:570, length:254,
      note:'全长约 8460m · 郑西大断面黄土隧道（长度真实，位置示意）', approx:true },
    { kind:'tunnel', name:'函谷关隧道', km:625, length:236,
      note:'全长约 7851m · 湿陷性黄土隧道（长度真实，位置示意）', approx:true },
    { kind:'peak', name:'华山', km:702, length:200,
      note:'西岳华山 · 海拔 2154.9m · 紧邻华山北站', approx:false },
    { kind:'bridge', name:'渭河特大桥', km:900, length:180,
      note:'跨渭河 · 西宝段（示意）', approx:true },
    { kind:'limit', name:'宝兰段 250 预告', km:1028, length:40, speed:250,
      note:'350 → 250 分界 · 宝鸡南进入宝兰客专', approx:true },
    { kind:'tunnel', name:'秦岭西段隧道群', km:1082, length:210,
      note:'宝兰客专桥隧比极高 · 东岔—天水南（示意）', approx:true },
    { kind:'bridge', name:'天水渭河峡谷桥', km:1140, length:180,
      note:'跨渭河峡谷 · 高墩长桥（示意）', approx:true },
    { kind:'tunnel', name:'定西黄土隧道', km:1310, length:170,
      note:'陇中黄土高原隧道（示意）', approx:true },
    { kind:'river', name:'黄河 · 中山桥远眺', km:1424, length:220,
      note:'黄河谷地 · 水车博览园与中山桥（示意）', approx:true }
  ];

  /* ---------- 区段 ---------- */
  const SEGMENTS = [
    { id:'zhengxu',  name:'郑徐段', from:0,    to:362,  opened:'2016-09-10',
      note:'362km · 徐州东—郑州东 · 350km/h · 黄淮平原' },
    { id:'zhengxi',  name:'郑西段', from:362,  to:867,  opened:'2010-02-06',
      note:'505km · 郑州东—西安北 · 350km/h · 大断面湿陷性黄土隧道' },
    { id:'xibao',    name:'西宝段', from:867,  to:1034, opened:'2013-12-28',
      note:'167km · 西安北—宝鸡南 · 350km/h · 关中平原' },
    { id:'baolan',   name:'宝兰段', from:1034, to:1435, opened:'2017-07-09',
      note:'401km · 宝鸡南—兰州西 · 250km/h · 秦岭西段桥隧比极高' }
  ];

  /* ---------- 分段 ATP：本线最核心的「350 转 250」规则 ---------- */
  const ATP_SEGMENTS = [
    { from:0,    to:1034, atp:350, name:'郑徐/郑西/西宝 350 区段' },
    { from:1034, to:1435, atp:250, name:'宝兰段 250 区段' }
  ];

  /* ---------- 其它高铁线路接口（徐州东 / 郑州东 / 西安北） ---------- */
  const JUNCTIONS = [
    { name:'徐州东', km:0, lines:['京沪高铁','徐盐高铁','徐连高铁'],
      note:'京沪高铁与徐兰高铁十字交汇 · 徐盐/徐连客专接入' },
    { name:'郑州东', km:362, lines:['京广高铁','郑渝高铁','郑阜高铁'],
      note:'中原枢纽 · 京广与徐兰十字交汇 · 郑渝/郑阜接入' },
    { name:'西安北', km:867, lines:['西成高铁','大西高铁','银西高铁'],
      note:'西北枢纽 · 徐兰与西成/大西/银西交汇' },
    { name:'兰州西', km:1435, lines:['兰新客专','兰中城际'],
      note:'陆桥通道节点 · 徐兰与兰新客专贯通' }
  ];

  /* ---------- 本线车次（以 12306 核准的车次号为蓝本） ---------- */
  const SERVICES = [
    { id:'G1971', name:'G1971 · 徐州东—兰州西', kind:'semi', defaultTrain:'cr400af',
      stops:['徐州东','商丘','开封北','郑州东','洛阳龙门','华山北','西安北','宝鸡南','天水南','定西北','兰州西'],
      note:'CR400AF 担当 · 11 站 · 350/250 分段' },
    { id:'G87', name:'G87 · 西安北标杆', kind:'express', defaultTrain:'cr400bfa',
      stops:['西安北','宝鸡南','天水南','兰州西'],
      note:'CR400BF-A 长编担当 · 西安北—兰州西标杆 · 4 站' },
    { id:'D2685', name:'D2685 · 宝兰段动车', kind:'local', defaultTrain:'crh380bl',
      stops:['宝鸡南','天水南','秦安','通渭','定西北','榆中','兰州西'],
      note:'宝兰客专 250 km/h 动车 · 7 站' }
  ];

  SIM.registerLine({
    id: 'xulan',
    name: '徐兰高铁',
    sub: '徐州东 → 兰州西',
    code: 'XLK',
    enabled: true,
    totalKm: 1435,
    startKm: 0,
    direction: '下行 · 徐州东 → 兰州西',
    trainNo: 'G1971',
    trainType: 'CR400AF · 10 款车型可切换',
    theme: { accent:'#d9822b', gold:'#f2c45a', cyan:'#6ad6d0' },
    spec: {
      maxSpeed: 350,
      control: 'CTCS-3（郑徐—西宝）· CTCS-2（宝兰）',
      track: 'CRTSⅠ/Ⅱ 型无砟轨道 · 宝兰段 CRTSⅠ 双块式',
      trainNo: 'G1971',
      train: 'CR400AF · ATP 350（10 款车型可切换）'
    },
    stations: STATIONS,
    biomes: BIOMES,
    landmarks: LANDMARKS,
    atpSegments: ATP_SEGMENTS,
    atpWarnKm: 25,
    warnAheadKm: 8,
    junctions: JUNCTIONS,
    weatherPool: [['clear',.60],['storm',.09],['thunder',.05],['snow',.13],['wind',.08],['sand',.05]],
    segments: SEGMENTS,
    services: SERVICES,
    signals: {
      home: ['黄','绿','红','黄','月白'],
      block: ['绿','红','黄'],
      text: { G:'绿灯 · 前方≥3闭塞分区空闲', GY:'绿黄灯 · 前方2分区空闲', Y:'黄灯 · 前方1分区空闲', R:'红灯 · 禁止越过' }
    }
  });
})(window);
