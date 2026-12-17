/* ==========================================================================
 * js/lines/lanxin.js — 兰新客专（兰州西 → 乌鲁木齐）
 * --------------------------------------------------------------------------
 * 【里程口径】本文件只采用一条里程链：K0 = 兰州西，K1776 = 乌鲁木齐。
 *   公开资料给 1775.779 km（兰州西—乌鲁木齐南），乌鲁木齐南—乌鲁木齐引入段
 *   约 9 km，因此另有 1786 km 的全线口径（含乌鲁木齐南）。
 *   任务书与 lines.js 槽位取 1776 km，本文件按 1776/1786 等比缩放各站里程
 *   （差 0.56%，不影响站房间距与规则），并在 docs 里写清：
 *     · 1776 km = 兰州西—乌鲁木齐的采用口径；
 *     · 1775.779 km = 官方兰州西—乌鲁木齐南里程；
 *     · 1786 km = 含乌鲁木齐南—乌鲁木齐引入段的其它资料口径。
 *   不再出现「一条线三个全长」的混用。
 *
 * 【车站口径】公开资料对「31 站 / 22 站 / 23 站」的差异来自是否把
 *   越行站、线路所、乌鲁木齐南计入办客序列。本文件只写 23 座办理客运
 *   车站（含乌鲁木齐南与乌鲁木齐），其余越行站不进入 stations，避免
 *   「无人站乘降」穿帮。docs 里有 31 vs 23 vs 22 的逐项说明。
 *
 * 【已核实基线】
 *   全长约 1776 km，设计 250 km/h，双线电气化，2014-12-26 全线开通；
 *   甘肃段约 799 km、青海段约 267 km、新疆段约 710 km。
 *   兰新客专是陆桥通道的延伸，与徐兰高铁在兰州西贯通。
 *
 * 【本线专属机制】
 *   1) ATP 250：全线 atpSegments 只有 250 一段，不再套 350。
 *   2) 风区：烟墩、百里风区（了墩—鄯善）、达坂城三处常设 200 km/h，
 *      与大风天气 200 / 沙尘 160 叠加时取低值。
 *   3) 长站距预警：warnAheadKm=8，限速区按「提前 8 km 或 5 秒，先到者」提示。
 *   4) weatherPool 提高大风 / 沙尘概率，HUD 天气格与限速面板同步生效。
 * ========================================================================== */
(function (global) {
  const SIM = global.SIM = global.SIM || {};

  /* ---------- 站表 ----------
   * K 值按 1776/1786 等比缩放，取整到 1 km；山丹马场公开资料缺里程，
   * 按门源—民乐之间约 375 km 估位并标 approx。
   */
  const STATIONS = [
    { name:'兰州西', km:0, plat:13, tracks:26, kind:'terminal', motif:'wave',
      style:'13台26线 · 黄河水车与黄河波浪 · 陆桥通道节点', terrain:'黄河谷地 · 兰州', approx:true },
    { name:'民和南', km:87, plat:2, tracks:4, kind:'small', motif:'plain',
      style:'河湟谷地 · 2台4线', terrain:'河湟谷地 · 民和', approx:true },
    { name:'海东', km:131, plat:2, tracks:6, kind:'small', motif:'tile',
      style:'柳湾彩陶 · 2台6线', terrain:'河湟谷地 · 海东', approx:true },
    { name:'海东西', km:162, plat:2, tracks:4, kind:'small', motif:'plain',
      style:'湟水河谷 · 2台4线', terrain:'河湟谷地 · 平安', approx:true },
    { name:'西宁', km:187, plat:9, tracks:21, kind:'hub', motif:'potala',
      style:'9台21线 · 塔尔寺藏式宫堡 · 青藏高原门户', terrain:'湟水谷地 · 西宁', approx:true },
    { name:'大通西', km:230, plat:2, tracks:4, kind:'small', motif:'stone',
      style:'老爷山 · 2台4线', terrain:'祁连山东段 · 大通', approx:true },
    { name:'门源', km:284, plat:2, tracks:6, kind:'small', motif:'lily',
      style:'门源油菜花海 · 2台6线', terrain:'祁连山东段 · 门源', approx:true },
    { name:'山丹马场', km:375, plat:2, tracks:4, kind:'small', motif:'plain',
      style:'山丹军马场 · 祁连山北麓 · 2台4线', terrain:'祁连山 · 山丹马场', approx:true },
    { name:'民乐', km:419, plat:2, tracks:4, kind:'small', motif:'tile',
      style:'扁都口 · 2台4线', terrain:'祁连山北麓 · 民乐', approx:true },
    { name:'张掖西', km:482, plat:3, tracks:7, kind:'major', motif:'eave3',
      style:'张掖丹霞 · 大佛寺层檐 · 3台7线', terrain:'河西走廊 · 张掖', approx:true },
    { name:'临泽南', km:517, plat:2, tracks:4, kind:'small', motif:'plain',
      style:'七彩丹霞 · 2台4线', terrain:'河西走廊 · 临泽', approx:true },
    { name:'高台南', km:563, plat:2, tracks:4, kind:'small', motif:'wall',
      style:'高台古城 · 2台4线', terrain:'河西走廊 · 高台', approx:true },
    { name:'清水北', km:611, plat:2, tracks:4, kind:'small', motif:'plain',
      style:'祁连山北麓绿洲 · 2台4线', terrain:'河西走廊 · 清水', approx:true },
    { name:'酒泉南', km:672, plat:2, tracks:6, kind:'major', motif:'fins',
      style:'酒泉航天 · 火箭尾翼立面 · 2台6线', terrain:'河西走廊 · 酒泉', approx:true },
    { name:'嘉峪关南', km:693, plat:3, tracks:7, kind:'major', motif:'crenel',
      style:'嘉峪关关城城垛 · 3台7线', terrain:'河西走廊 · 嘉峪关', approx:true },
    { name:'玉门', km:818, plat:2, tracks:4, kind:'small', motif:'beam',
      style:'玉门油田 · 钢梁屋面 · 2台4线', terrain:'河西走廊 · 玉门', approx:true },
    { name:'柳园南', km:981, plat:2, tracks:4, kind:'small', motif:'plain',
      style:'戈壁线侧站 · 2台4线', terrain:'哈密戈壁 · 柳园', approx:true },
    { name:'哈密', km:1240, plat:5, tracks:9, kind:'major', motif:'tile',
      style:'哈密瓜与回王陵拱顶 · 5台9线', terrain:'哈密绿洲 · 哈密', approx:true },
    { name:'吐哈', km:1488, plat:2, tracks:4, kind:'small', motif:'plain',
      style:'吐哈油田 · 2台4线', terrain:'吐鲁番盆地 · 吐哈', approx:true },
    { name:'鄯善北', km:1520, plat:2, tracks:4, kind:'small', motif:'plain',
      style:'库木塔格沙漠北缘 · 2台4线', terrain:'吐鲁番盆地 · 鄯善', approx:true },
    { name:'吐鲁番北', km:1610, plat:3, tracks:7, kind:'major', motif:'eave',
      style:'葡萄沟晾房 · 火焰山 · 3台7线', terrain:'吐鲁番盆地 · 吐鲁番', approx:true },
    { name:'乌鲁木齐南', km:1767, plat:4, tracks:8, kind:'major', motif:'plain',
      style:'老城过渡性办客站 · 4台8线', terrain:'天山北坡 · 乌鲁木齐', approx:true },
    { name:'乌鲁木齐', km:1776, plat:8, tracks:18, kind:'terminal', motif:'wing',
      style:'8台18线 · 天山雪莲展翼 · 兰新终点', terrain:'天山北坡 · 乌鲁木齐', approx:true }
  ];

  /* ---------- 地貌：河湟 → 祁连雪山 → 河西绿洲 → 戈壁 → 吐鲁番 → 天山北坡 ---------- */
  const BIOMES = [
    { from:0, to:160, id:'huangshui', name:'河湟谷地 · 黄土与湟水',
      ground:'#9a9066', field:['#b3a260','#a89666','#8f8a58','#c1ad76'],
      leaf:['#5c7f42','#6e8c49','#4b7039'], mountain:'#8b8068',
      sky:'#9ec5df', treeDensity:0.8, houseDensity:0.8, hill:1.2, water:0.55 },
    { from:160, to:300, id:'qilianE', name:'祁连山东段 · 高寒草甸',
      ground:'#8e9366', field:['#a5a263','#969b60','#7f8a55'],
      leaf:['#4f7440','#617f47','#426938'], mountain:'#79857a',
      sky:'#9cc4e2', treeDensity:0.55, houseDensity:0.35, hill:2.4, water:0.25, snow:0.55 },
    { from:300, to:420, id:'qilian', name:'祁连山 · 雪线以上',
      ground:'#8b8f7a', field:['#a0a073','#909a6b','#7f8a60'],
      leaf:['#4a6f3e','#5b7a45','#3e6236'], mountain:'#7c8790',
      sky:'#a7cbe6', treeDensity:0.35, houseDensity:0.18, hill:3.0, water:0.15, snow:1.0 },
    { from:420, to:700, id:'hexi', name:'河西走廊 · 绿洲农业',
      ground:'#9c9567', field:['#b7a760','#a9a069','#928c5b','#c6b578'],
      leaf:['#5a7f3e','#6c8c47','#4a7037'], mountain:'#8a8168',
      sky:'#a3c7df', treeDensity:0.9, houseDensity:0.8, hill:0.5, water:0.35, oasis:0.5 },
    { from:700, to:1000, id:'hexiGobi', name:'河西走廊西段 · 戈壁',
      ground:'#a89569', field:['#b9a469','#a89a67','#93895c'],
      leaf:['#68804a','#7a8c53','#58713f'], mountain:'#8d7f66',
      sky:'#aac8db', treeDensity:0.3, houseDensity:0.22, hill:0.8, water:0.08, arid:true },
    { from:1000, to:1300, id:'hami', name:'哈密戈壁 · 天山南麓',
      ground:'#ab9668', field:['#bda66b','#ab9a68','#96895b'],
      leaf:['#6d824c','#7f8f55','#5c7440'], mountain:'#907f64',
      sky:'#b0cadb', treeDensity:0.28, houseDensity:0.25, hill:0.9, water:0.06,
      arid:true, snow:0.4, windFarm:true },
    { from:1300, to:1500, id:'turpan', name:'吐鲁番盆地 · 火焰山',
      ground:'#b0895f', field:['#c09a64','#b08c60','#987a55'],
      leaf:['#6f8248','#819052','#5e7440'], mountain:'#a56a4c',
      sky:'#b9cfdc', treeDensity:0.35, houseDensity:0.35, hill:1.3, water:0.05,
      arid:true, flaming:true, oasis:0.35 },
    { from:1500, to:1776, id:'tianshan', name:'天山北坡 · 达坂城风口',
      ground:'#a2916a', field:['#b5a26a','#a39667','#8f855c'],
      leaf:['#5f7c45','#718c4d','#4d6b3c'], mountain:'#8a816d',
      sky:'#a7c9e2', treeDensity:0.55, houseDensity:0.45, hill:1.8, water:0.18,
      snow:0.75, windFarm:true, oasis:0.3 }
  ];

  /* ---------- 风区（常设 200 km/h，与天气取低值） ---------- */
  const LIMIT_ZONES = [
    { from:1180, to:1300, limit:200, kind:'wind', name:'烟墩—了墩 风区' },
    { from:1360, to:1520, limit:200, kind:'wind', name:'百里风区（了墩—鄯善）' },
    { from:1640, to:1720, limit:200, kind:'wind', name:'达坂城风区' }
  ];

  /* ---------- 地标：祁连山隧道 / 嘉峪关关城 / 黄河 ---------- */
  const LANDMARKS = [
    { kind:'tunnel', name:'祁连山隧道', km:340, length:652,
      note:'全长约 16.3km · 世界海拔最高高铁隧道（长度真实，位置示意）', approx:true },
    { kind:'fort', name:'嘉峪关关城', km:689, length:200,
      note:'明长城西端 · 天下第一雄关（示意）', approx:true },
    { kind:'river', name:'黄河 · 中山桥', km:1768, length:200,
      note:'黄河谷地 · 兰州水车与中山桥（示意）', approx:true }
  ];

  /* ---------- 区段 ---------- */
  /* 分段按地形连续切分，避免与省份里程口径混用；
   * 甘/青/新里程（799/267/710）写在 docs 里，不进 segments。 */
  const SEGMENTS = [
    { id:'lanxi',    name:'兰西段',   from:0,    to:284,  opened:'2014-12-26',
      note:'兰州西—西宁—门源 · 河湟谷地到祁连山东段 · 250km/h' },
    { id:'qilian',   name:'祁连山段', from:284,  to:419,  opened:'2014-12-26',
      note:'门源—山丹马场—民乐 · 祁连山雪线与 16.3km 祁连山隧道' },
    { id:'hexi',     name:'河西走廊', from:419,  to:981,  opened:'2014-12-26',
      note:'民乐—张掖—酒泉—嘉峪关—柳园 · 绿洲与戈壁' },
    { id:'hami',     name:'哈密戈壁', from:981,  to:1488, opened:'2014-12-26',
      note:'柳园—哈密—吐哈 · 戈壁风车阵与烟墩风区' },
    { id:'turpan',   name:'吐鲁番段', from:1488, to:1776, opened:'2014-12-26',
      note:'吐哈—吐鲁番北—达坂城—乌鲁木齐 · 火焰山与百里风区' }
  ];

  /* ---------- ATP：全线 250（唯一一段，禁止套 350） ---------- */
  const ATP_SEGMENTS = [
    { from:0, to:1776, atp:250, name:'兰新客专 250 区段' }
  ];

  /* ---------- 线路接口 ---------- */
  const JUNCTIONS = [
    { name:'兰州西', km:0, lines:['徐兰高铁','兰中城际'],
      note:'陆桥通道节点 · 徐兰与兰新客专贯通' },
    { name:'乌鲁木齐', km:1776, lines:['北疆铁路','乌将铁路'],
      note:'天山北坡枢纽 · 兰新与北疆铁路交汇' }
  ];

  /* ---------- 本线车次（以 12306 核准的车次号为蓝本） ---------- */
  const SERVICES = [
    { id:'D2701', name:'D2701 · 兰州西—乌鲁木齐', kind:'semi', defaultTrain:'crh380bl',
      stops:['兰州西','西宁','门源','张掖西','嘉峪关南','哈密','吐鲁番北','乌鲁木齐'],
      note:'CRH380BL 担当 · 8 站 · 全线 250' },
    { id:'D2703', name:'D2703 · 各站停车', kind:'local', defaultTrain:'crh380al',
      stops:['兰州西','民和南','海东','海东西','西宁','大通西','门源','山丹马场','民乐',
             '张掖西','临泽南','高台南','清水北','酒泉南','嘉峪关南','玉门','柳园南',
             '哈密','吐哈','鄯善北','吐鲁番北','乌鲁木齐南','乌鲁木齐'],
      note:'CRH380AL 担当 · 23 站逐站办理' },
    { id:'D55', name:'D55 · 大站标杆', kind:'express', defaultTrain:'crh380bl',
      stops:['兰州西','西宁','张掖西','嘉峪关南','哈密','吐鲁番北','乌鲁木齐'],
      note:'CRH380BL 长编担当 · 7 站 · 兰新标杆' }
  ];

  SIM.registerLine({
    id: 'lanxin',
    name: '兰新客专',
    sub: '兰州西 → 乌鲁木齐',
    code: 'LXK',
    enabled: true,
    totalKm: 1776,
    startKm: 0,
    direction: '下行 · 兰州西 → 乌鲁木齐',
    trainNo: 'D2701',
    trainType: 'CRH380BL / CRH380AL · 10 款车型可切换（不准入复兴号）',
    theme: { accent:'#c8792f', gold:'#e8c46a', cyan:'#6fc9d8' },
    spec: {
      maxSpeed: 250,
      unitPerKm: 40,
      control: 'CTCS-2 · 兰新客专 250',
      track: 'CRTSⅠ 型双块式无砟轨道 · 戈壁大风区段加强',
      trainNo: 'D2701',
      train: 'CRH380BL · 全线 ATP 250（10 款车型可切换 · 本线无 350 区段，不准入复兴号）'
    },
    stations: STATIONS,
    biomes: BIOMES,
    landmarks: LANDMARKS,
    limitZones: LIMIT_ZONES,
    atpSegments: ATP_SEGMENTS,
    warnAheadKm: 8,
    junctions: JUNCTIONS,
    weatherPool: [['clear',.42],['wind',.26],['sand',.14],['snow',.08],['storm',.06],['thunder',.04]],
    segments: SEGMENTS,
    services: SERVICES,
    signals: {
      home: ['黄','绿','红','黄','月白'],
      block: ['绿','红','黄'],
      text: { G:'绿灯 · 前方≥3闭塞分区空闲', GY:'绿黄灯 · 前方2分区空闲', Y:'黄灯 · 前方1分区空闲', R:'红灯 · 禁止越过' }
    }
  });
})(window);
