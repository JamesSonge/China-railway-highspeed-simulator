/* ==========================================================================
 * js/lines/qingtai.js — 青太客专（青岛 → 太原南，884.4 km，26 站）
 * --------------------------------------------------------------------------
 * 四纵四横「一横」· 青岛—石家庄—太原高速铁路 · 由四段串联而成：
 *   ⓪ 青岛引入   青岛 — 青岛北 15.5 km（胶济线，2014-01-10 青岛北办客）
 *                青岛北 — 红岛 22 km（青盐 / 济青引入）       ATP 200
 *   ① 济青高铁   红岛 — 济南东   307.9 km  2018-12-26 开通  ATP 300
 *   ② 石济客专   济南东 — 石家庄  307.0 km  2017-12-28 开通  ATP 250
 *   ③ 石太客专   石家庄 — 太原南  232.0 km  2009-04-01 开通  ATP 250
 * 本文件只调 SIM.registerLine 与母题扩展点，不改 sim / world / hud / app。
 *
 * 【里程口径（务必看）】
 *   1) 规划口径：2004《中长期铁路网规划》「四纵四横」列「青岛—石家庄—太原
 *      高速铁路 全长 906 公里」（经济日报 2010-05-25 / 规划原文）。
 *   2) 现行径路口径（本线采用）：
 *        青岛 0 + 青岛北 15.5 + 红岛 37.5（+22）
 *        + 济青高铁 307.9 + 石济客专 307.0 + 石太客专 232.0 = 884.4 km
 *      末站太原南 K884.4，与 totalKm 严格相等（原 846.9 为红岛起算口径）。
 *   3) 906 → 884.4 的 21.6 km 差异来源：
 *      · 规划里程含胶济客专既有径路与枢纽接线裕量；
 *      · 现行客运径路已由济青高铁（2018）取代胶济客专正线，且石济段
 *        取「济南东—石家庄 307 km」实测站间累加；
 *      · 差异说明见 docs/研究_青太客专车站.md。
 *
 * 【速度口径（三段限速）】
 *   济青段 300（红岛—胶州北 段按官方口径再分 250：设计 250 / 初期运营 250）
 *   石济段 250    石太段 250（设备设计 250；现行商业运营上限 200，见研究文档）
 *
 * 【结构要点】
 *   · 26 座客运站，母题互不重复（26 种自定义母题），站体可一眼分辨；
 *   · 太行山隧道（27.839 km，2007-12-22 贯通，当时中国最长山岭铁路隧道）
 *     与南梁隧道（11.526 km）以地标建模；石太段桥隧比 60.8%；
 *   · 枢纽接口 5 处（青岛 / 济南 / 德州 / 石家庄 / 太原）；
 *   · 站间距约束：unitPerKm 64 × 最小站距 5.9 km（青岛机场—胶州北）= 378
 *     世界单位 ≥ 360 硬约束（交互与 UI 规范 v2 §5）；× 8.0 km（太原—太原南）
 *     = 512 ≥ 站体半长之和 340 ✓
 * ========================================================================== */
(function (global) {
  const SIM = global.SIM = global.SIM || {};

  /* ---------- 站表 ----------
   * kind: terminal 起终点 / hub 枢纽 / major 大站 / small 一般站
   * 站名与 12306 现行站名一致（红岛 = 济青高铁东端红岛站，2023-07-01 起办客运）
   */
  const STATIONS = [
    /* ===== 济青高铁 K0–K307.9（红岛 → 济南东）===== */
    { name:'红岛',     motif:'qthongdao', km:0,     plat:6, tracks:12, kind:'terminal',
      style:'6台12线 · 高架端头站 · 红岛灯塔与白浪屋脊 · 济青高铁东端', terrain:'胶州湾北岸 · 城阳滨海湿地', approx:true },
    { name:'青岛机场', motif:'qtkonggang',km:18.6, plat:2, tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 航站楼翼展立面 + 竖向窗带',           terrain:'胶州湾北岸 · 胶东国际机场', approx:true },
    { name:'胶州北',   motif:'qtjiao',    km:24.5,  plat:2, tracks:4,  kind:'small',
      style:'2台4线 · 既有站改造 · 碱蓬红滩与海堤斜坡',               terrain:'胶州湾西岸 · 胶莱盐碱地', approx:true },
    { name:'高密北',   motif:'qtgaomi',   km:52.5,  plat:2, tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 扑灰年画彩板 + 茂腔戏台翘角',         terrain:'胶莱平原 · 高密丘陵', approx:true },
    { name:'潍坊北',   motif:'qtwfkite',  km:117.0, plat:4, tracks:8,  kind:'major',
      style:'4台8线 · 高架站 · 风筝骨架屋面 + 尾飘带',               terrain:'胶莱平原北缘 · 潍坊寒亭', approx:true },
    { name:'青州市北', motif:'qtpeony',   km:172.5, plat:2, tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 牡丹花冠屋面 + 叶脉竖挺',             terrain:'鲁中山地北缘 · 青州何官', approx:true },
    { name:'临淄北',   motif:'qtqiguo',   km:195.3, plat:2, tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 齐国阙台 + 夯土色短墙',               terrain:'鲁中山地 · 临淄盆地', approx:true },
    { name:'淄博北',   motif:'qttaoci',   km:225.6, plat:4, tracks:9,  kind:'major',
      style:'4台9线 · 高架站 · 陶瓷坛罐 + 琉璃瓦脊',                 terrain:'鲁中山地 · 淄博盆地北缘', approx:true },
    { name:'邹平',     motif:'qtzoupi',   km:254.2, plat:2, tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 纺锭立面 + 范公祠柱列',               terrain:'鲁中山地西缘 · 邹平长山', approx:true },
    { name:'章丘北',   motif:'qtbaotu',   km:277.3, plat:2, tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 白脉泉池 + 铁锅煮意象',               terrain:'泰山北麓 · 章丘绣惠', approx:true },
    { name:'济南东',   motif:'qtquanwu',  km:307.9, plat:8, tracks:15, kind:'hub',
      style:'8台15线 · 高架枢纽 · 趵突泉三股水柱 + 齐烟九点屋脊',   terrain:'泰山北麓 · 济南历城', approx:false },

    /* ===== 石济客专 K307.9–K614.9（济南东 → 石家庄）===== */
    { name:'齐河',     motif:'qthuanghe', km:337.9, plat:2, tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 黄河大堤斜面 + 水纹板',               terrain:'鲁西北平原 · 黄河下游', approx:true },
    { name:'禹城东',   motif:'qtyu',      km:366.9, plat:2, tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 禹王九河汇流 + 斗门拱',               terrain:'鲁西北平原 · 禹城洼地', approx:true },
    { name:'平原东',   motif:'qtpingyuan',km:385.9, plat:2, tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 四女寺塔层檐 + 木构廊柱',             terrain:'鲁西北平原 · 平原县', approx:true },
    { name:'德州东',   motif:'qtdezhou',  km:409.9, plat:6, tracks:12, kind:'major',
      style:'6台12线 · 高架枢纽 · 董子读书台 + 扒鸡炉灶烟囱',        terrain:'鲁西北平原 · 德州城区', approx:true },
    { name:'景州',     motif:'qtjingzhou',km:454.9, plat:2, tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 封氏墓石阙 + 铜锣立面',               terrain:'冀中平原 · 景县城西', approx:true },
    { name:'衡水北',   motif:'qthengshui',km:498.9, plat:4, tracks:8,  kind:'major',
      style:'4台8线 · 高架站 · 衡水湖湿地 + 芦苇与候鸟',             terrain:'冀中平原 · 衡水湖洼地', approx:true },
    { name:'辛集南',   motif:'qtxinji',   km:541.9, plat:2, tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 皮革卷筒 + 拉链齿条',                 terrain:'冀中平原 · 辛集市', approx:true },
    { name:'藁城南',   motif:'qtgaocheng',km:574.9, plat:2, tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 藁城宫灯灯箱 + 流苏',                 terrain:'冀中平原 · 藁城区', approx:true },
    { name:'石家庄东', motif:'qtsjz',     km:596.9, plat:4, tracks:8,  kind:'major',
      style:'4台8线 · 高架站 · 中山纪念碑 + 赵州拱券示意',           terrain:'冀中平原 · 石家庄裕华区', approx:true },
    { name:'石家庄',   motif:'qtzhaozhou',km:614.9, plat:8, tracks:16, kind:'hub',
      style:'8台16线 · 枢纽站 · 赵州桥敞肩拱 + 京广/石济/石太接轨',  terrain:'冀中平原 · 石家庄桥西', approx:true },

    /* ===== 石太客专 K614.9–K846.9（石家庄 → 太原南）===== */
    { name:'阳泉北',   motif:'qtyangquan',km:717.9, plat:4, tracks:8,  kind:'major',
      style:'4台8线 · 高架站 · 煤矿井架 + 煤仓圆筒',                 terrain:'太行山西麓 · 阳泉盆地', approx:true },
    { name:'太原',     motif:'qttwin',    km:838.9, plat:8, tracks:15, kind:'hub',
      style:'8台15线 · 枢纽站 · 太原双塔 + 迎泽门廊',               terrain:'晋中盆地 · 太原迎泽', approx:true },
    { name:'太原南',   motif:'qtjinci',   km:846.9, plat:5, tracks:10, kind:'terminal',
      style:'5台10线 · 端头站 · 晋祠圣母殿重檐 + 鱼沼飞梁',         terrain:'晋中盆地 · 太原小店', approx:true }
  ];

  /* ---------- 地貌分区（连续覆盖 0..846.9）---------- */
  const BIOMES = [
    { from:0,     to:24.5,  id:'jiaowan',  name:'胶州湾滨海低地',
      ground:'#8c9a72', field:['#a8ad6b','#8fa05e','#b3ae70'], leaf:['#4d7a41','#3e6c38','#588646'], mountain:'#7b8d84', sky:'#93c1e4', treeDensity:.7, houseDensity:1.1, hill:.15, water:.85 },
    { from:24.5,  to:117.0, id:'jiaolai',  name:'胶莱平原 · 潍坊粮仓',
      ground:'#8b9761', field:['#b0ad64','#98a75e','#c1b273'], leaf:['#48753c','#3f6c36','#5b8a44'], mountain:'#788c81', sky:'#90bee1', treeDensity:.9, houseDensity:1.0, hill:.15, water:.30 },
    { from:117.0, to:225.6, id:'lushan',   name:'鲁中山地 · 淄博盆地',
      ground:'#718a5b', field:['#8fa054','#a5ac66','#75904e'], leaf:['#3d6b35','#4c7c3b','#33602f'], mountain:'#6d8572', sky:'#8fb9dd', treeDensity:1.5, houseDensity:.7, hill:1.2, water:.22 },
    { from:225.6, to:307.9, id:'jinnan',   name:'济南南山地丘陵',
      ground:'#6f8a59', field:['#8ea256','#a2ac66','#748f4d'], leaf:['#3e7038','#4f803c','#346232'], mountain:'#6b8376', sky:'#8dbbe1', treeDensity:1.4, houseDensity:.9, hill:1.0, water:.30 },
    { from:307.9, to:409.9, id:'luxibei',  name:'鲁西北冲积平原 · 黄河下游',
      ground:'#8d9760', field:['#adb062','#9aa75c','#c0b375'], leaf:['#49763c','#3d6c37','#5a8845'], mountain:'#778a80', sky:'#92c0e3', treeDensity:.8, houseDensity:1.1, hill:.05, water:.45 },
    { from:409.9, to:498.9, id:'hengshui', name:'冀中平原 · 衡水湖洼',
      ground:'#879763', field:['#a3aa5f','#93a158','#b5ae72'], leaf:['#437138','#3a6634','#527f42'], mountain:'#768a7f', sky:'#90bde1', treeDensity:.9, houseDensity:.9, hill:.05, water:.60 },
    { from:498.9, to:614.9, id:'jizhong',  name:'冀中平原 · 石家庄',
      ground:'#8a9366', field:['#a6aa63','#98a05c','#bab074'], leaf:['#46733b','#3d6a36','#578344'], mountain:'#788b80', sky:'#91bee2', treeDensity:.9, houseDensity:1.3, hill:.10, water:.30 },
    { from:614.9, to:717.9, id:'taihang',  name:'太行山东麓 · 井陉峡谷',
      ground:'#6d7f5b', field:['#889452','#9aa25e','#748548'], leaf:['#37642f','#457138','#2d5529'], mountain:'#63776c', sky:'#8ab4da', treeDensity:1.7, houseDensity:.5, hill:1.8, water:.20 },
    { from:717.9, to:846.9, id:'jinzhong', name:'晋中盆地 · 太原',
      ground:'#808e62', field:['#9ea45f','#8e9a57','#b0aa70'], leaf:['#43703a','#396534','#4f7c43'], mountain:'#75887e', sky:'#92c0e4', treeDensity:1.0, houseDensity:1.4, hill:.45, water:.35 }
  ];

  /* ---------- 地标（引擎既有 kind：city / airport / bridge / tunnel / river）---------- */
  const LANDMARKS = [
    { kind:'city',    name:'青岛 · 红岛枢纽',   km:6,     length:170, note:'青盐铁路与济青高铁同场 · 红岛片区', approx:true },
    { kind:'airport', name:'胶东国际机场',       km:13,    length:140, note:'青岛机场站 2021-08-09 开通', approx:true },
    { kind:'tunnel',  name:'玉泉山隧道',         km:272,   length:180, note:'济青高铁全线仅 2 座隧道共 17.35km', approx:true },
    { kind:'city',    name:'济南 · 泉城枢纽',   km:300,   length:190, note:'济南东站 · 济青/石济/京沪三线', approx:true },
    { kind:'bridge',  name:'石济 · 济南黄河特大桥', km:345, length:260, note:'石济客专跨越黄河主槽（示意）', approx:true },
    { kind:'river',   name:'滹沱河特大桥',       km:602,   length:130, note:'藁城—石家庄跨越滹沱河（示意）', approx:true },
    { kind:'city',    name:'石家庄枢纽',         km:608,   length:200, note:'京广/石济/石太三线交汇', approx:true },
    { kind:'tunnel',  name:'太行山隧道',         km:660,   length:300, note:'全长 27.839km · 2007-12-22 贯通 · 当时中国最长山岭铁路隧道', approx:true },
    { kind:'tunnel',  name:'南梁隧道',           km:692,   length:150, note:'全长 11.526km · 山西段第二大隧道', approx:true },
    { kind:'bridge',  name:'东山过境特大桥',     km:708,   length:180, note:'全长 6.5km · 石太客专最长桥梁', approx:true },
    { kind:'bridge',  name:'太钢特大桥',         km:800,   length:150, note:'跨太钢专用线（示意）', approx:true },
    { kind:'city',    name:'太原 · 双塔迎泽',    km:830,   length:180, note:'太原站周边 · 双塔寺与迎泽门', approx:true }
  ];

  /* ---------- 区段 ---------- */
  const SEGMENTS = [
    { id:'jiqing', name:'济青段', from:0,     to:307.9, opened:'2018-12-26',
      note:'济青高铁 · 红岛—济南东 307.9km · 设计 350 / 初期运营 300 · 桥梁占 82.43%' },
    { id:'shiji',  name:'石济段', from:307.9, to:614.9, opened:'2017-12-28',
      note:'石济客专 · 济南东—石家庄 307km · 运营 250 · 桥梁占 81.5%' },
    { id:'shitai', name:'石太段', from:614.9, to:846.9, opened:'2009-04-01',
      note:'石太客专 · 石家庄—太原南 232km · 设计 250 · 桥隧比 60.8% · 隧道占 58.7%' }
  ];

  /* ---------- 分段 ATP（三段限速 300 / 250 / 250）---------- */
  const ATP_SEGMENTS = [
    { from:0,     to:24.5,  atp:250, name:'济青 · 红岛—胶州北（机场段）' },
    { from:24.5,  to:307.9, atp:300, name:'济青 · 胶州北—济南东' },
    { from:307.9, to:614.9, atp:250, name:'石济 · 济南东—石家庄' },
    { from:614.9, to:846.9, atp:250, name:'石太 · 石家庄—太原南' }
  ];

  /* ---------- 限速区 ---------- */
  const LIMIT_ZONES = [
    { from:644.9, to:672.7, limit:200, name:'太行山隧道 · 洞内限速 200' },
    { from:700.0, to:717.9, limit:220, name:'石太段 · 阳泉北前长大下坡' },
    { from:838.9, to:846.9, limit:160, name:'太原枢纽 · 太原南引入限速' }
  ];

  /* ---------- 枢纽接口（引擎字段为 lines[]，HUD 显示 lines.join('/')）---------- */
  const JUNCTIONS = [
    { km:0,     name:'青岛枢纽 · 红岛接轨',   lines:['青盐铁路','胶济客专','济青高铁'],
      note:'济青高铁东端 · 与青盐铁路红岛站同场' },
    { km:307.9, name:'济南枢纽 · 济青—石济接轨', lines:['京沪高铁','胶济客专','济青高铁','石济客专'],
      note:'济南东站 · 济青高铁与石济客专在此衔接' },
    { km:409.9, name:'德州枢纽 · 京沪—石济接轨', lines:['京沪高铁','石济客专'],
      note:'德州东站 · 与京沪高铁并行后分岔' },
    { km:614.9, name:'石家庄枢纽 · 京广—石济—石太接轨', lines:['京广高铁','石济客专','石太客专'],
      note:'石家庄站 · 三线交汇 · 本线西端转石太' },
    { km:838.9, name:'太原枢纽 · 石太—大西/郑太接轨', lines:['大西高铁','郑太高铁','石太客专'],
      note:'太原站 · 石太客专与大西、郑太高铁交汇' }
  ];

  /* ---------- 车次（每条线 3 个；stops:null = 各站停）---------- */
  const SERVICES = [
    { id:'D1631', name:'D1631 · 青岛 → 太原南', kind:'express', defaultTrain:'crh380bl',
      stops:['青岛','青岛北','潍坊北','济南东','德州东','石家庄','阳泉北','太原南'],
      note:'跨线标杆 · 青岛始发 · 济青/石济/石太三段贯通 · 仅停 8 站' },
    { id:'D1636', name:'D1636 · 青岛 → 太原南（加停）', kind:'semi', defaultTrain:'crh380al',
      stops:['青岛','青岛北','红岛','青岛机场','胶州北','高密北','潍坊北','青州市北','淄博北','章丘北','济南东',
             '禹城东','德州东','景州','衡水北','辛集南','藁城南','石家庄','阳泉北','太原','太原南'],
      note:'加停 21 站 · 和谐号长编 · 石济/石太段 ATP 250' },
    { id:'D1639', name:'D1639 · 各站停车', kind:'local', defaultTrain:'crh380bl',
      stops:null,
      note:'和谐号 CRH380BL · 全线 26 站逐站停车' }
  ];

  /* ==========================================================================
   * 母题扩展（24 种，单参数 ctx 约定）
   *   · ctx 提供 bd/bl/bh/bx/fx、group、stMat、mat、MAT、U、T
   *   · 立面朝 −x（fx ≈ 14.75），站房沿 z 展开（长 bl），站台在 +x
   *   · 不得在扩展函数里改站台几何（站台必须可停靠）
   * ========================================================================== */
  const MOTIF_EXT = SIM.MOTIF_EXT = SIM.MOTIF_EXT || {};
  const ROOF_EXT = SIM.MOTIF_ROOF_EXT = SIM.MOTIF_ROOF_EXT || {};
  function reg(name, roofHex, fn) { MOTIF_EXT[name] = fn; ROOF_EXT[name] = roofHex; }

  /* 立面板：厚度沿 x、宽度沿 z，贴在立面 fx 上 */
  function face(c, hex, thick, h, width, z, y0, opt) {
    const m = c.stMat(hex, (opt && opt.r) || .74, (opt && opt.m) || .10);
    c.U.box(c.group, thick, h, width, c.fx - thick / 2, y0 + h / 2, z, m);
  }
  /* 檐带：沿 z 通长的水平带 */
  function band(c, hex, thick, h, y, z, opt) {
    const m = c.stMat(hex, (opt && opt.r) || .68, (opt && opt.m) || .16);
    c.U.box(c.group, thick, h, c.bl * .92, c.fx - thick / 2, y, z, m);
  }
  /* 圆柱（塔 / 罐 / 柱） */
  function cyl(c, hex, rt, rb, h, x, y, z, opt) {
    const m = c.stMat(hex, (opt && opt.r) || .66, (opt && opt.m) || .12);
    const mesh = new c.T.Mesh(new c.T.CylinderGeometry(rt, rb, h, 10, 1), m);
    mesh.position.set(x, y, z);
    c.group.add(mesh);
    return mesh;
  }
  /* 球 / 花瓣 */
  function ball(c, hex, r, x, y, z, opt) {
    const m = c.stMat(hex, (opt && opt.r) || .70, (opt && opt.m) || .08);
    const mesh = new c.T.Mesh(new c.T.SphereGeometry(r, 10, 8), m);
    mesh.position.set(x, y, z);
    c.group.add(mesh);
    return mesh;
  }
  /* 屋脊 */
  function ridge(c, hex, y, opt) {
    const m = c.stMat(hex, (opt && opt.r) || .60, (opt && opt.m) || .20);
    c.U.box(c.group, 1.8, 1.0, c.bl + 3, c.bx, y, 0, m);
  }
  /* 屋顶板（沿 z 通长） */
  function roof(c, hex, h, width, depth, y, opt) {
    const m = c.stMat(hex, (opt && opt.r) || .70, (opt && opt.m) || .14);
    c.U.box(c.group, depth, h, width, c.bx, y, 0, m);
  }

  /* --- 0-A 青岛：德式钟楼 + 红瓦坡顶 + 拱窗（胶济线起点）--- */
  reg('qtqingdao', '#8c4a3c', function (c) {
    const { bh, bl, fx, group, stMat, U, T } = c;
    const stone = stMat('#b9a68e', .88, .03), trim = stMat('#e7ddc9', .80, .04);
    const roofM = stMat('#9b4b3a', .72, .08);
    /* 主体两层花岗岩立面 */
    U.box(group, 3.2, bh * .62, bl * .86, fx - 2.2, bh * .31, 0, stone);
    /* 红瓦坡顶（前后两坡） */
    [-1, 1].forEach(s => {
      const r = U.box(group, 7.0, .7, bl * .90, fx - 3.4, bh * .66, 0, roofM);
      r.rotation.z = s * .16;
    });
    /* 中央钟楼 + 四面钟盘 */
    const tw = 6.2;
    U.box(group, tw, bh * .92, tw, fx - 4.0, bh * .46, -bl * .22, stone);
    U.box(group, tw + 1.2, .5, tw + 1.2, fx - 4.0, bh * .92, -bl * .22, trim);
    const dial = stMat('#f4efe1', .50, .08);
    [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(d => {
      const disc = new T.Mesh(new T.CircleGeometry(tw * .28, 18), dial);
      if (d[1] !== 0) {
        disc.position.set(fx - 4.0, bh * .80, -bl * .22 + d[1] * tw / 2 + .03 * d[1]);
        if (d[1] < 0) disc.rotation.y = Math.PI;
      } else {
        disc.position.set(fx - 4.0 + d[0] * tw / 2 + .03 * d[0], bh * .80, -bl * .22);
        disc.rotation.y = -d[0] * Math.PI / 2;
      }
      group.add(disc);
    });
    /* 攒尖顶 */
    const cap = new T.Mesh(new T.ConeGeometry(tw * .80, tw * .92, 4), stMat('#6d7a72', .70, .10));
    cap.rotation.y = Math.PI / 4;
    cap.position.set(fx - 4.0, bh * .96 + tw * .46, -bl * .22);
    group.add(cap);
    /* 拱窗列 */
    const win = stMat('#2b3a46', .30, .25);
    for (let k = -4; k <= 4; k++) U.box(group, .4, bh * .30, 1.4, fx - .35, bh * .32, k * bl / 10, win);
    ridge(c, '#7a4a3e', bh + .6);
  });

  /* --- 0-B 青岛北：海鸥展翼屋面 + 玻璃幕墙 + 中央采光塔 --- */
  reg('qtqingdaobei', '#7d97a8', function (c) {
    const { bh, bl, fx, group, stMat, U } = c;
    const metal = stMat('#d7dde1', .40, .35), glass = stMat('#5f7f96', .25, .45);
    /* 两片舒展的海鸥翼 */
    [-1, 1].forEach(s => {
      const wing = U.box(group, 13, .7, bl * .40, fx - 4.6, bh * .84, s * bl * .20, metal);
      wing.rotation.x = s * .16;
      wing.rotation.z = -.10;
    });
    /* 主体玻璃幕墙 */
    U.box(group, 2.2, bh * .58, bl * .80, fx - 2.0, bh * .34, 0, glass);
    /* 竖向遮阳肋 */
    for (let k = -6; k <= 6; k++) U.box(group, .5, bh * .60, .45, fx - .90, bh * .34, k * bl / 14, metal);
    /* 中央采光塔（候车厅天窗） */
    U.box(group, 5.2, bh * .94, 6.4, fx - 4.4, bh * .47, 0, metal);
    U.box(group, 5.8, .5, 7.0, fx - 4.4, bh * .95, 0, stMat('#eef2f4', .45, .30));
    ridge(c, '#8fa6b5', bh + .9);
  });

  /* --- 1 红岛：灯塔 + 白浪带 --- */
  reg('qthongdao', '#93a9b6', function (c) {
    const { bh, bl, fx, group, stMat, T } = c;
    cyl(c, '#f0f1ec', 1.4, 2.0, bh * .92, fx - 2.8, bh * .46, -bl * .22);
    cyl(c, '#3d5566', 1.9, 1.9, 1.4, fx - 2.8, bh * .97, -bl * .22);
    const cap = new T.Mesh(new T.ConeGeometry(2.1, 2.4, 10), stMat('#5f86a3', .55, .25));
    cap.position.set(fx - 2.8, bh * 1.13, -bl * .22); group.add(cap);
    for (let k = 0; k < 3; k++) {
      const wave = new T.Mesh(new T.TorusGeometry(5.2 + k * 1.5, .34, 6, 18, Math.PI * .85), stMat('#eef3f4', .60, .10));
      wave.rotation.set(Math.PI / 2, 0, -.45);
      wave.position.set(fx - 3.4, 1.1 + k * 1.15, bl * .05 + k * 2.1);
      group.add(wave);
    }
    ridge(c, '#7f9aa8', bh + 1.2);
  });

  /* --- 2 青岛机场：航站楼翼展 + 竖向窗带 + 塔台 --- */
  reg('qtkonggang', '#9aa4ac', function (c) {
    const { bh, bl, fx, group, stMat, U } = c;
    const glass = stMat('#7f9fb5', .26, .42), metal = stMat('#c3ccd2', .40, .38);
    [-1, 1].forEach(s => {
      const wing = U.box(group, 9.5, .9, bl * .36, fx - 3.6, bh * .95, s * bl * .19, metal);
      wing.rotation.x = s * .13; wing.rotation.z = -.16;
    });
    for (let k = -4; k <= 4; k++) U.box(group, .5, bh * .52, .9, fx - .9, bh * .45, k * bl / 10, glass);
    U.box(group, 1.2, bh * .70, 1.2, fx - 2.2, bh * .35, -bl * .30, metal);
    U.box(group, 2.4, .5, 2.4, fx - 2.2, bh * .72, -bl * .30, stMat('#d8dde1', .5, .2));
  });

  /* --- 3 胶州北：碱蓬红滩 + 海堤 + 盐仓 --- */
  reg('qtjiao', '#8f7f6a', function (c) {
    const { bh, bl, fx, group, stMat, U } = c;
    const red = stMat('#a8453a', .86, .04), sand = stMat('#9d8f74', .95, .02);
    for (let k = -3; k <= 3; k++) {
      const h = .55 + (k % 2 ? .45 : 0);
      U.box(group, 1.2, h, bl * .48, fx - .9, h / 2 + .2, k * bl / 7.6, red);
    }
    const dyke = U.box(group, 5.6, 1.2, bl * .9, fx - 2.6, .6, 0, sand);
    dyke.rotation.z = .10;
    cyl(c, '#8d9499', 2.0, 2.4, bh * .55, fx - 4.4, bh * .28, bl * .30);
    ridge(c, '#9a917c', bh + 1.0);
  });

  /* --- 4 高密北：扑灰年画彩板 + 戏台翘角 --- */
  reg('qtgaomi', '#8a5a44', function (c) {
    const { bh, bl, fx, group, stMat, U } = c;
    const red = stMat('#b0473a', .68, .06), gold = stMat('#d9a54a', .6, .2);
    const blue = stMat('#4d6f8c', .6, .12);
    for (let k = -2; k <= 2; k++) {
      face(c, k % 2 ? '#b0473a' : '#d9a54a', .5, bh * .42, bl * .17, k * bl / 5.2, bh * .18);
    }
    [-1, 1].forEach(s => {
      const horn = U.box(group, 5.2, .7, 1.6, fx - 1.9, bh * 1.02, s * bl * .28, blue);
      horn.rotation.z = .30; horn.rotation.y = s * .16;
    });
    face(c, '#7d4a38', 1.2, bh * .16, bl * .58, 0, bh * .78);
    ridge(c, '#6f4a38', bh + 1.1);
  });

  /* --- 5 潍坊北：风筝骨架 + 尾飘带 --- */
  reg('qtwfkite', '#7d8f96', function (c) {
    const { bh, bl, fx, group, stMat, U } = c;
    const bone = stMat('#e8e2d2', .62, .06), ribbon = stMat('#c0563f', .66, .08);
    [-1, 1].forEach(s => {
      const spine = U.box(group, .5, bh * .62, .5, fx - 2.2, bh * .38, s * bl * .22, bone);
      spine.rotation.z = .22;
      const rib = U.box(group, .5, .5, bl * .30, fx - 2.6, bh * .22, s * bl * .22, bone);
      rib.rotation.x = s * .18;
    });
    for (let k = 0; k < 4; k++) {
      const tail = U.box(group, .4, .4, bl * .10, fx - 3.2, bh * .30 - k * .3, bl * .05 + k * 1.1, ribbon);
      tail.rotation.z = .1 * k;
    }
    band(c, '#9fb0b6', 1.0, .5, bh * .74, 0);
    ridge(c, '#6f8189', bh + 1.0);
  });

  /* --- 6 青州市北：牡丹花冠 + 叶脉竖挺 --- */
  reg('qtpeony', '#8a6b74', function (c) {
    const { bh, bl, fx, group, stMat, U } = c;
    const pink = stMat('#cf8e9c', .74, .05), green = stMat('#5c7a4a', .80, .04);
    for (let k = 0; k < 7; k++) {
      const a = k / 7 * Math.PI * 2;
      const p = ball(c, '#cf8e9c', 2.5, fx - 2.4 + Math.cos(a) * 1.6, bh * .80 + Math.sin(a) * 1.1, bl * .10, { r: .74, m: .05 });
      p.scale.set(1, .5, 1.3);
    }
    for (let k = -3; k <= 3; k++) U.box(group, .45, bh * .50, .8, fx - .85, bh * .30, k * bl / 7, green);
    ridge(c, '#9a7a84', bh + 1.0);
  });

  /* --- 7 临淄北：齐国阙台 + 夯土色短墙 --- */
  reg('qtqiguo', '#8a7f6d', function (c) {
    const { bh, bl, fx, group, stMat, U } = c;
    const earth = stMat('#9a8b72', .95, .02), dark = stMat('#6d6152', .9, .03);
    [-1, 1].forEach(s => {
      U.box(group, 2.6, bh * .74, 2.2, fx - 2.0, bh * .37, s * bl * .22, dark);
      U.box(group, 3.4, .6, 2.8, fx - 2.0, bh * .76, s * bl * .22, earth);
    });
    U.box(group, 2.2, .9, bl * .50, fx - 2.0, bh * .80, 0, earth);
    for (let k = -4; k <= 4; k++) U.box(group, 1.0, bh * .26, 1.2, fx - .8, bh * .13, k * bl / 9, earth);
    ridge(c, '#7b7263', bh + 1.0);
  });

  /* --- 8 淄博北：陶瓷坛罐 + 琉璃瓦脊 --- */
  reg('qttaoci', '#7f6a55', function (c) {
    const { bh, bl, fx, group, stMat, U } = c;
    const glaze = stMat('#5f7f8c', .28, .35), lid = stMat('#9c4a3c', .5, .2);
    [-1, 1].forEach(s => {
      const jar = cyl(c, '#5f7f8c', 2.6, 1.6, bh * .52, fx - 2.4, bh * .26, s * bl * .24, { r: .28, m: .35 });
      cyl(c, '#9c4a3c', 1.5, 1.5, .7, fx - 2.4, bh * .54, s * bl * .24, { r: .5, m: .2 });
    });
    for (let k = -3; k <= 3; k++) U.box(group, 1.0, bh * .22, 1.4, fx - .9, bh * .11, k * bl / 7, glaze);
    ridge(c, '#9c4a3c', bh + 1.1);
  });

  /* --- 9 邹平：纺锭 + 范公祠柱列 --- */
  reg('qtzoupi', '#6f7a84', function (c) {
    const { bh, bl, fx, group, stMat, U } = c;
    const steel = stMat('#9aa5ad', .40, .5), stone = stMat('#8d8b83', .88, .03);
    for (let k = -2; k <= 2; k++) {
      const spindle = cyl(c, '#9aa5ad', .5, 1.3, bh * .40, fx - 2.0, bh * .22, k * bl / 5.4, { r: .4, m: .5 });
      spindle.rotation.z = .12;
    }
    for (let k = -3; k <= 3; k++) U.box(group, 1.1, bh * .58, 1.1, fx - .8, bh * .29, k * bl / 7.2, stone);
    U.box(group, 1.4, .8, bl * .62, fx - 1.0, bh * .62, 0, stone);
    ridge(c, '#7b858c', bh + 1.0);
  });

  /* --- 10 章丘北：白脉泉池 + 铁锅 --- */
  reg('qtbaotu', '#77817a', function (c) {
    const { bh, bl, fx, group, stMat, U } = c;
    const water = stMat('#6fa3b8', .18, .45), iron = stMat('#4c4f52', .62, .4);
    U.box(group, 4.2, .5, bl * .55, fx - 2.4, .28, 0, water);
    for (let k = -3; k <= 3; k++) U.box(group, 1.0, 1.4, 1.2, fx - 1.2, .9, k * bl / 7.4, iron);
    const pot = cyl(c, '#4c4f52', 2.2, 1.8, 2.0, fx - 2.6, 1.1, bl * .34, { r: .62, m: .4 });
    pot.rotation.z = .1;
    band(c, '#9aa39c', .8, .45, bh * .70, 0);
    ridge(c, '#6d776f', bh + 1.0);
  });

  /* --- 11 济南东：趵突泉三股水柱 + 齐烟九点 --- */
  reg('qtquanwu', '#6f7f88', function (c) {
    const { bh, bl, fx, group, stMat, U } = c;
    const water = stMat('#7fb6c9', .16, .42), stone = stMat('#8f8d84', .86, .04);
    U.box(group, 4.6, .6, bl * .42, fx - 2.6, .3, 0, water);
    for (let k = -1; k <= 1; k++) {
      const jet = cyl(c, '#7fb6c9', .55, .75, bh * .46, fx - 2.6, bh * .23, k * 3.4, { r: .2, m: .35 });
      jet.rotation.x = k * .12;
    }
    for (let k = 0; k < 9; k++) {
      const z = (k - 4) * bl / 10;
      ball(c, '#d7c68a', .85, fx - 1.6, bh + 1.4, z, { r: .45, m: .35 });
    }
    for (let k = -3; k <= 3; k++) U.box(group, 1.2, bh * .48, 1.0, fx - .9, bh * .24, k * bl / 7.6, stone);
    ridge(c, '#5f6f78', bh + 1.1);
  });

  /* --- 12 齐河：黄河大堤斜面 + 水纹 --- */
  reg('qthuanghe', '#8a8467', function (c) {
    const { bh, bl, fx, group, stMat, U } = c;
    const earth = stMat('#9a9179', .95, .02), water = stMat('#7c9f8e', .22, .3);
    const dyke = U.box(group, 6.4, 1.4, bl * .9, fx - 2.8, .7, 0, earth);
    dyke.rotation.z = .13;
    for (let k = 0; k < 3; k++) {
      const w = new c.T.Mesh(new c.T.TorusGeometry(4.0 + k * 1.2, .3, 6, 16, Math.PI * .9), stMat('#7c9f8e', .24, .3));
      w.rotation.set(Math.PI / 2, 0, -.4);
      w.position.set(fx - 4.0, .5 + k * .5, -bl * .2 + k * 3);
      group.add(w);
    }
    band(c, '#a39a80', .8, .4, bh * .68, 0);
    ridge(c, '#7b7560', bh + 1.0);
  });

  /* --- 13 禹城东：九河汇流 + 斗门拱 --- */
  reg('qtyu', '#6f8a72', function (c) {
    const { bh, bl, fx, group, stMat, U } = c;
    const water = stMat('#6f9fb0', .2, .4), stone = stMat('#8e9188', .9, .03);
    for (let k = -3; k <= 3; k++) {
      const jet = cyl(c, '#6f9fb0', .35, .55, bh * .34, fx - 2.2, bh * .17, k * bl / 8, { r: .22, m: .35 });
      jet.rotation.z = .1 * (k % 2 ? 1 : -1);
    }
    const arch = U.box(group, 1.4, bh * .46, 1.6, fx - 1.4, bh * .23, bl * .36, stone);
    arch.rotation.z = .05;
    for (let k = -3; k <= 3; k++) U.box(group, 1.0, bh * .40, 1.0, fx - .8, bh * .20, k * bl / 7.4, stone);
    ridge(c, '#63796a', bh + 1.0);
  });

  /* --- 14 平原东：四女寺塔层檐 --- */
  reg('qtpingyuan', '#8c8377', function (c) {
    const { bh, bl, fx, group, stMat, U } = c;
    const brick = stMat('#9a8f7c', .92, .02), wood = stMat('#7c5f45', .85, .04);
    for (let k = 0; k < 5; k++) {
      const w = 4.6 - k * .55;
      U.box(group, w, bh * .13, w, fx - 2.6, bh * .10 + k * bh * .17, -bl * .22, brick);
      U.box(group, w + 1.0, .5, w + 1.0, fx - 2.6, bh * .17 + k * bh * .17, -bl * .22, wood);
    }
    cyl(c, '#7c5f45', .5, .8, 2.6, fx - 2.6, bh * .96, -bl * .22, { r: .7, m: .25 });
    for (let k = -2; k <= 2; k++) U.box(group, 1.1, bh * .40, 1.0, fx - .9, bh * .20, k * bl / 6, brick);
    ridge(c, '#7a7365', bh + 1.0);
  });

  /* --- 15 德州东：董子读书台 + 扒鸡炉灶烟囱 --- */
  reg('qtdezhou', '#8a6a55', function (c) {
    const { bh, bl, fx, group, stMat, U } = c;
    const brick = stMat('#9c5a42', .88, .03), wood = stMat('#7a5a3e', .84, .05), brass = stMat('#c79a45', .38, .5);
    U.box(group, 2.0, bh * .46, 3.4, fx - 2.4, bh * .23, bl * .18, wood);
    U.box(group, 2.6, .5, 4.0, fx - 2.4, bh * .47, bl * .18, brass);
    const stove = cyl(c, '#9c5a42', 2.4, 2.8, bh * .30, fx - 3.0, bh * .15, -bl * .24, { r: .9, m: .03 });
    cyl(c, '#6f6a63', .8, 1.0, bh * .50, fx - 3.0, bh * .52, -bl * .24, { r: .85, m: .2 });
    for (let k = -3; k <= 3; k++) U.box(group, 1.0, bh * .40, 1.0, fx - .8, bh * .20, k * bl / 7.2, brick);
    ridge(c, '#7c5c46', bh + 1.0);
  });

  /* --- 16 景州：封氏墓石阙 + 铜锣 --- */
  reg('qtjingzhou', '#8a8578', function (c) {
    const { bh, bl, fx, group, stMat, U } = c;
    const stone = stMat('#9d998c', .92, .03), bronze = stMat('#b08a45', .42, .55);
    [-1, 1].forEach(s => {
      U.box(group, 1.8, bh * .62, 1.8, fx - 2.2, bh * .31, s * bl * .26, stone);
      U.box(group, 2.4, .7, 2.4, fx - 2.2, bh * .64, s * bl * .26, stone);
    });
    U.box(group, 1.6, .8, bl * .56, fx - 2.2, bh * .70, 0, stone);
    const gong = cyl(c, '#b08a45', 2.0, 2.0, .5, fx - 1.4, bh * .40, bl * .36, { r: .42, m: .55 });
    gong.rotation.x = Math.PI / 2;
    for (let k = -3; k <= 3; k++) U.box(group, 1.0, bh * .38, 1.0, fx - .8, bh * .19, k * bl / 7.2, stone);
    ridge(c, '#7f7a6e', bh + 1.0);
  });

  /* --- 17 衡水北：湖面 + 芦苇 + 候鸟 --- */
  reg('qthengshui', '#6f8a78', function (c) {
    const { bh, bl, fx, group, stMat, U } = c;
    const water = stMat('#7ba6b4', .16, .4), reed = stMat('#9aa864', .86, .03), bird = stMat('#e6e2d6', .7, .05);
    U.box(group, 6.0, .4, bl * .7, fx - 2.6, .22, 0, water);
    for (let k = -5; k <= 5; k++) {
      const r = U.box(group, .3, 2.6 + (k % 2), .3, fx - 4.6, 1.3, k * bl / 11, reed);
      r.rotation.z = (k % 2 ? .1 : -.08);
    }
    for (let k = -2; k <= 2; k++) {
      const b = U.box(group, 2.6, .18, .8, fx - 1.2, bh * .46 + k * .9, bl * .30 - k * 2, bird);
      b.rotation.z = .28;
    }
    for (let k = -3; k <= 3; k++) U.box(group, 1.0, bh * .38, 1.0, fx - .8, bh * .19, k * bl / 7.2, water);
    ridge(c, '#61806f', bh + 1.0);
  });

  /* --- 18 辛集南：皮革卷筒 + 拉链齿条 --- */
  reg('qtxinji', '#7d6a58', function (c) {
    const { bh, bl, fx, group, stMat, U } = c;
    const hide = stMat('#8a5c3c', .82, .04), metal = stMat('#b9bec2', .34, .55);
    for (let k = -2; k <= 2; k++) {
      const roll = cyl(c, '#8a5c3c', 1.5, 1.5, bl * .16, fx - 2.0, 1.6 + (k % 2) * .9, k * bl / 5.2, { r: .8, m: .04 });
      roll.rotation.x = Math.PI / 2;
    }
    for (let k = -5; k <= 5; k++) U.box(group, .6, .5, .5, fx - .9, bh * .38, k * bl / 11, metal);
    band(c, '#9c8268', .9, .4, bh * .70, 0);
    ridge(c, '#6e5c4c', bh + 1.0);
  });

  /* --- 19 藁城南：宫灯灯箱 + 流苏 --- */
  reg('qtgaocheng', '#9a4a3c', function (c) {
    const { bh, bl, fx, group, stMat, U } = c;
    const red = stMat('#a8453a', .7, .08), gold = stMat('#d3a349', .45, .4);
    for (let k = -2; k <= 2; k++) {
      const z = k * bl / 5.4;
      const lamp = U.box(group, 1.8, 2.4, 1.8, fx - 2.4, bh * .68, z, red);
      lamp.rotation.y = Math.PI / 4;
      U.box(group, .5, .4, .5, fx - 2.4, bh * .68 + 1.5, z, gold);
      for (let t = 0; t < 3; t++) U.box(group, .16, .9, .16, fx - 2.4, bh * .68 - 1.5, z, gold);
    }
    for (let k = -3; k <= 3; k++) U.box(group, 1.0, bh * .40, 1.0, fx - .8, bh * .20, k * bl / 7.2, red);
    ridge(c, '#8a3c30', bh + 1.1);
  });

  /* --- 20 石家庄东：中山纪念碑 + 赵州拱券 --- */
  reg('qtsjz', '#7e8790', function (c) {
    const { bh, bl, fx, group, stMat, U } = c;
    const stone = stMat('#9aa1a6', .78, .06), arch = stMat('#8e8b80', .9, .03);
    U.box(group, 2.2, bh * .96, 2.2, fx - 2.6, bh * .48, -bl * .22, stone);
    U.box(group, 3.0, .6, 3.0, fx - 2.6, bh * .98, -bl * .22, stone);
    [-1, 1].forEach(s => {
      const pier = U.box(group, 1.4, bh * .40, 1.4, fx - 1.8, bh * .20, bl * .30 + s * 2.6, arch);
      pier.rotation.z = .04;
    });
    for (let k = -3; k <= 3; k++) U.box(group, 1.0, bh * .40, 1.0, fx - .8, bh * .20, k * bl / 7.2, stone);
    ridge(c, '#6e777f', bh + 1.0);
  });

  /* --- 21 石家庄：赵州桥敞肩拱 --- */
  reg('qtzhaozhou', '#8c8578', function (c) {
    const { bh, bl, fx, group, stMat, U } = c;
    const stone = stMat('#a09a8c', .88, .03);
    for (let k = 0; k < 3; k++) {
      const z = (k - 1) * bl / 4.2;
      const span = U.box(group, 5.0, .9, 2.0, fx - 2.6, 1.2, z, stone);
      span.rotation.z = 0;
      U.box(group, 1.2, 2.6, 1.4, fx - 2.6, .9, z - 1.4, stone);
      U.box(group, 1.2, 2.2, 1.4, fx - 2.6, .8, z + 1.4, stone);
      U.box(group, 1.4, .6, 1.8, fx - 3.4, 2.6, z - 1.1, stone);
    }
    for (let k = -4; k <= 4; k++) U.box(group, 1.0, 1.4, 1.0, fx - .9, .7, k * bl / 9, stone);
    band(c, '#9a9486', .8, .4, bh * .72, 0);
    ridge(c, '#7d766a', bh + 1.0);
  });

  /* --- 22 阳泉北：煤矿井架 + 煤仓 --- */
  reg('qtyangquan', '#6e7278', function (c) {
    const { bh, bl, fx, group, stMat, U } = c;
    const steel = stMat('#8d939a', .5, .5), coal = stMat('#3f4246', .95, .03);
    const x0 = fx - 2.8, z0 = -bl * .22;
    [-1, 1].forEach(s => {
      U.box(group, .7, bh * .78, .7, x0, bh * .39, z0 + s * 3.0, steel);
    });
    U.box(group, .8, .8, 7.0, x0, bh * .76, z0, steel);
    U.box(group, .8, .8, 7.0, x0, bh * .40, z0, steel);
    U.box(group, 2.0, .8, 2.0, x0, bh * .82, z0, steel);
    cyl(c, '#3f4246', 2.4, 2.4, bh * .40, fx - 2.8, bh * .20, bl * .28, { r: .95, m: .03 });
    for (let k = -3; k <= 3; k++) U.box(group, 1.0, bh * .38, 1.0, fx - .8, bh * .19, k * bl / 7.2, coal);
    ridge(c, '#5d6167', bh + 1.0);
  });

  /* --- 23 太原：双塔 + 迎泽门廊 --- */
  reg('qttwin', '#7f6f63', function (c) {
    const { bh, bl, fx, group, stMat, U } = c;
    const brick = stMat('#9a6a55', .9, .03), gold = stMat('#c79a45', .38, .5);
    [-1, 1].forEach(s => {
      const z = s * bl * .18;
      for (let k = 0; k < 6; k++) {
        const w = 3.4 - k * .32;
        U.box(group, w, bh * .12, w, fx - 2.4, bh * .07 + k * bh * .145, z, brick);
        U.box(group, w + .8, .45, w + .8, fx - 2.4, bh * .13 + k * bh * .145, z, gold);
      }
      cyl(c, '#c79a45', .45, .8, 2.4, fx - 2.4, bh * .95, z, { r: .45, m: .5 });
    });
    for (let k = -3; k <= 3; k++) U.box(group, 1.1, bh * .44, 1.1, fx - .8, bh * .22, k * bl / 7.2, brick);
    ridge(c, '#6f6055', bh + 1.0);
  });

  /* --- 24 太原南：晋祠圣母殿重檐 + 鱼沼飞梁 --- */
  reg('qtjinci', '#7a5a4a', function (c) {
    const { bh, bl, fx, group, stMat, U } = c;
    const wood = stMat('#8a4a3c', .78, .05), tile = stMat('#5f6b70', .5, .2), green = stMat('#6f8a62', .8, .04);
    U.box(group, 1.6, bh * .10, bl * .70, fx - 2.6, bh * .58, 0, tile);
    U.box(group, 2.0, bh * .10, bl * .80, fx - 2.6, bh * .96, 0, tile);
    for (let k = -4; k <= 4; k++) U.box(group, .7, bh * .54, .7, fx - 1.4, bh * .27, k * bl / 9, wood);
    [-1, 1].forEach(s => {
      const beam = U.box(group, 6.5, .6, 1.4, fx - 2.4, bh * .50, s * bl * .28, green);
      beam.rotation.z = .10;
    });
    U.box(group, 3.2, .5, bl * .34, fx - 3.0, .3, 0, green);
    ridge(c, '#5f6b70', bh + 1.1);
  });

  /* ---------- 注册线路 ----------
   * v1.1 修正：起点由「红岛」改到「青岛」，并补「青岛北」。
   * 径路：青岛 K0 → 青岛北 K15.5（胶济线 15.5km）→ 红岛 K37.5
   *       （青岛北—红岛 22km，青盐 / 济青引入）→ 原济青高铁 K0 起算的各站，
   *       全部里程 +37.5，末站太原南 K884.4。
   * 里程平移交给 SIM.shiftLineKm，避免手改上百个 km 字段漏项。
   */
  const HEAD_STATIONS = [
    { name:'青岛',   motif:'qtqingdao',    km:0,    plat:6, tracks:10, kind:'terminal',
      style:'6台10线 · 尽端式 · 德式钟楼 + 红瓦坡顶 + 花岗岩基座 · 胶济线起点',
      terrain:'胶州湾东岸 · 青岛湾 · 市南区', approx:false },
    { name:'青岛北', motif:'qtqingdaobei', km:15.5, plat:8, tracks:18, kind:'hub',
      style:'8台18线 · 海鸥展翼屋面 · 青盐 / 胶济 / 济青三线接轨',
      terrain:'胶州湾东岸 · 李沧区', approx:false }
  ];
  const HEAD_OFFSET = 37.5;      // 青岛北 15.5 + 青岛北—红岛 22

  const DEF = {
    id: 'qingtai',
    name: '青太客专',
    sub: '青岛 → 太原南',
    code: 'QTK',
    enabled: true,
    totalKm: 846.9,
    startKm: 0,
    direction: '下行 · 青岛 → 太原南',
    trainNo: 'D1631',
    trainType: 'CRH380BL · 16 辆长编（350 / 310 / 250 / 动卧 四档可选）',
    theme: { accent:'#2f7f9e', gold:'#f2bf4b', cyan:'#61d6e6' },
    spec: {
      maxSpeed: 300,
      control: 'CTCS-3（济青）· CTCS-2（石济/石太）',
      track: 'CRTSⅠ 型板式无砟（济青/石济）· 石太客专为全线有砟隧道段',
      trainNo: 'D1631',
      train: 'CRH380BL / CRH380AL · ATP 分段 300 / 250 / 250 · 全线最高 300，350 档按 300 运行',
      /* 场景纵向压缩：最小站距 5.9km（青岛机场—胶州北）× 64 = 378 世界单位
       * ≥ 交互与 UI 规范 v2 §5 的 360 硬约束（余量 5%）；
       * 青岛—青岛北 15.5km × 64 = 992、青岛北—红岛 22km × 64 = 1408，
       * 太原—太原南 8.0km × 64 = 512，均大于两枢纽站体半长之和 340。 */
      unitPerKm: 64,
      geo: { lat0:36.06, lon0:120.31, lat1:37.74, lon1:112.55 }   // 青岛 → 太原南
    },
    stations: STATIONS,
    biomes: BIOMES,
    landmarks: LANDMARKS,
    segments: SEGMENTS,
    services: SERVICES,
    atpSegments: ATP_SEGMENTS,
    limitZones: LIMIT_ZONES,
    junctions: JUNCTIONS,
    signals: {
      home: ['黄','绿','红','黄','月白'],
      block: ['绿','红','黄'],
      text: { G:'绿灯 · 前方≥3闭塞分区空闲', GY:'绿黄灯 · 前方2分区空闲', Y:'黄灯 · 前方1分区空闲', R:'红灯 · 禁止越过' }
    }
  };

  const LINE = SIM.shiftLineKm(DEF, HEAD_OFFSET, HEAD_STATIONS);

  /* 前导段（青岛—青岛北—红岛）补齐地貌 / 区段 / 分段 ATP / 接口 / 地标，
   * 否则 0–37.5km 会落进最后一个地貌分区，出现「青岛海边是晋中盆地」。 */
  LINE.biomes.unshift({
    from:0, to:37.5, id:'qingdaowan', name:'胶州湾东岸 · 青岛滨海',
    ground:'#84927a', field:['#9fa96c','#8b9a60','#b3ae74'], leaf:['#47713d','#3b6737','#568343'],
    mountain:'#75897f', sky:'#93c1e4', treeDensity:.8, houseDensity:1.6, hill:.25, water:.90
  });
  LINE.segments.unshift({
    id:'qingdao', name:'青岛引入段', from:0, to:37.5, opened:'2014-01-10',
    note:'青岛—青岛北 15.5km（胶济线）＋ 青岛北—红岛 22km（青盐 / 济青引入）· 200km/h'
  });
  LINE.atpSegments.unshift({
    from:0, to:37.5, atp:200, name:'青岛—红岛 · 引入段 200'
  });
  LINE.limitZones.unshift({
    from:0, to:6, limit:120, name:'青岛站 · 尽端式引入限速'
  });
  LINE.junctions.unshift(
    { km:0,    name:'青岛枢纽 · 青岛站',
      lines:['胶济客专','胶济铁路'],
      note:'青岛站 · 尽端式终点站 · 本线实际始发点' },
    { km:15.5, name:'青岛北枢纽 · 胶济—青盐—济青接轨',
      lines:['胶济客专','青盐铁路','济青高铁'],
      note:'青岛北站 · 8台18线 · 青岛站列车经此进入济青高铁' }
  );
  LINE.landmarks.unshift(
    { kind:'city',   name:'青岛 · 栈桥湾老城',   km:5,  length:150,
      note:'德式老城 · 青岛站钟楼与红瓦坡顶', approx:true },
    { kind:'city',   name:'青岛北 · 海鸥枢纽',   km:16, length:180,
      note:'青盐 / 胶济 / 济青三线交汇', approx:true },
    { kind:'bridge', name:'胶州湾跨海大桥（公路）', km:31, length:240,
      note:'与铁路引入段隔湾并行（示意）', approx:true }
  );
  LINE.totalKm = 884.4;          // 846.9 + 37.5

  SIM.registerLine(LINE);
})(window);
