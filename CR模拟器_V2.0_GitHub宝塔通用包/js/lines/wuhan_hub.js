/* ==========================================================================
 * js/lines/wuhan_hub.js — 武汉枢纽新增线路（2026-11 用户任务书）
 * --------------------------------------------------------------------------
 * 本文件注册 7 条「枢纽内线路」，既可直接当单线跑，也作为跨线径路的分段
 * 被 js/core/hub.js 拼接（见 HUB.CORRIDORS）。全部只调 SIM.registerLine +
 * SIM.MOTIF_ROOF_EXT，不改 sim / world / hud / app。
 *
 *   wh_link      汉口—武汉 枢纽联络线   22 km  160   （丹水池联络线 + 天兴洲大桥）
 *   wh_wuxi      武西高铁 汉口—西安东  711 km  310   （西十高铁 2026-06-30 开通，按用户口径 310）
 *   xa_link      西安枢纽联络线 西安东—西安北 20 km 160（郭北/西安枢纽联络线，接入银西场）
 *   wh_xiancheng 武咸城际 武昌—咸宁南   91 km  250   断头
 *   wh_wugang    武冈城际 武汉—黄冈东   66 km  250   断头
 *   wh_wushi     武石城际 武汉—阳新    108 km  250   断头（延伸至阳新）
 *   wh_yuhua     余花/南环 葛店南—汉口  67 km  160   仅 CRH2A、仅湖北省内
 *   wh_xiantao   武仙城际 汉口—仙桃     88 km  200   断头（汉宜大福接轨）
 *
 * 【口径来源】
 *   · 丹水池联络线 / 京广汉口联络线 / 天兴洲普客联络线：
 *     《武汉铁路枢纽》公开条目（下行 谌家矶线路所—丹水池，上行 丹水池—滠口
 *     线路所，在丹水池站正向对接汉口联络线进汉口站）；京广高铁经天兴洲
 *     长江大桥过江。→ 本文件把「汉口—武汉」建成一条 160 km/h 联络线，
 *     中间经丹水池、天兴洲桥。
 *   · 武咸城际：武昌 0 / 南湖东 15 / 汤逊湖 19 / 庙山 22 / 普安 26 /
 *     纸坊东 30 / 乌龙泉南 41 / 土地堂东 46 / 山坡东 60 / 贺胜桥东 67 /
 *     横沟桥东 77 / 咸宁东 86 / 咸宁南 91（运价里程，13 座办客站）。
 *   · 余花联络线：余家湾—花山线路所 25.7 km，沿线设余家湾、南湖东、
 *     武汉东城际场，在花山线路所接入武九客专；用户口径限速 160。
 *   · 武仙城际：汉口—仙桃 88 km，其中汉口—大福与汉宜（宁蓉）共线 71 km，
 *     大福—仙桃新建 17 km；大福为会让站不办客；设计 200 km/h。
 *   · 武西高铁：云梦东 0 → 安陆西 26 → 随州南 79 → 随县 98 → 枣阳 153 →
 *     襄阳东 198 → 谷城北 284 → 丹江口 313 → 武当山西 351 → 十堰东 377 →
 *     郧西 417 → 漫川关 486 → 山阳 513 → 商洛西 546 → 蓝田 612 →
 *     西安东 633（2026-06-30 西十高铁开通口径），汉口—云梦东经武孝城际约 78 km。
 *     ※ 实际设计 350 km/h；本模拟器按用户任务书取 310。
 *   · 西安东—西安北：20 km 枢纽联络线（本文件 xa_link），160 km/h，
 *     接入西安北银西场；西安东站 13 台 27 线，西武场 4 台 8 线。
 *
 * 【站间距约束】unitPerKm × 最小站间距 ≥ 360 世界单位（规范 §5）。
 * ========================================================================== */
(function (global) {
  const SIM = global.SIM = global.SIM || {};
  const ROOF = SIM.MOTIF_ROOF_EXT = SIM.MOTIF_ROOF_EXT || {};

  /* ======================================================================
   * 1. 汉口—武汉 · 枢纽联络线（丹水池联络线 + 天兴洲大桥）
   * ==================================================================== */
  SIM.registerLine({
    id: 'wh_link',
    name: '武汉枢纽联络线',
    sub: '汉口 → 武汉',
    code: 'WHL',
    enabled: true,
    hub: true,
    intercity: true,
    totalKm: 22,
    trainNo: 'G0000',
    trainType: 'CR400AF · 枢纽联络线 160 km/h',
    theme: { accent:'#3f8fb0', gold:'#f2bf4b', cyan:'#61d6e6' },
    spec: {
      maxSpeed: 160,
      control: 'CTCS-2',
      track: '有砟轨道 · 天兴洲大桥四线桥面',
      unitPerKm: 72,
      geo: { lat0: 30.623, lon0: 114.253, lat1: 30.609, lon1: 114.424 }
    },
    stations: [
      { name:'汉口', motif:'classic', km:0, plat:10, tracks:20, kind:'hub',
        style:'10台20线 · 欧式站房 · 宁蓉 / 武孝 / 京广汉口联络线', terrain:'汉口 · 长江北岸', approx:false },
      { name:'丹水池', motif:'plain', km:5, plat:0, tracks:4, kind:'yard', noService:true,
        style:'货运站 · 丹水池联络线正对接汉口联络线', terrain:'汉口 · 江岸', approx:false },
      { name:'武汉', motif:'crane', km:22, plat:11, tracks:20, kind:'hub',
        style:'11台20线 ·「千年鹤归」九片重檐 · 京广高铁高速场', terrain:'武昌 · 杨春湖畔', approx:false }
    ],
    biomes: [
      { from:0, to:22, id:'hankou', name:'武汉三镇 · 长江两岸城区',
        ground:'#77857c', field:['#8d9a84','#9aa78c','#7f8d78'],
        leaf:['#42713e','#548244','#39673a'], mountain:'#6f8279',
        sky:'#8fbfe2', treeDensity:.7, houseDensity:1.9, hill:0, water:.75 }
    ],
    segments: [
      { id:'whlink', name:'汉口—武汉 枢纽联络线', from:0, to:22, opened:'2009-12-26',
        note:'汉口站—丹水池—天兴洲大桥—武汉站 · 160 km/h · 京广与宁蓉跨线通道' }
    ],
    landmarks: [
      { kind:'city', name:'汉口 · 江汉关天际线', km:3, length:180, note:'沿江大道与租界建筑群（示意）', approx:true },
      { kind:'cableBridge', name:'天兴洲长江大桥', km:16, length:340, limit:160,
        note:'正桥 4657.1m · 主跨 504m · 塔高 188.5m · 上层公路 / 下层四线铁路', approx:true },
      { kind:'city', name:'武汉站 · 枢纽咽喉', km:21, length:200, note:'京广高铁高速场到发线（示意）', approx:true }
    ],
    atpSegments: [
      { from:0, to:22, atp:160, name:'枢纽联络线 160' }
    ],
    limitZones: [
      { from:0, to:2, limit:80, name:'汉口站 咽喉限速' },
      { from:20, to:22, limit:80, name:'武汉站 咽喉限速' }
    ],
    junctions: [
      { km:0, name:'汉口枢纽', lines:['宁蓉铁路','武孝城际','京广汉口联络线'],
        note:'宁蓉线西段与京广高铁南段在此跨线（经丹水池联络线 + 天兴洲大桥）' },
      { km:22, name:'武汉枢纽', lines:['京广高铁','武九客专','武冈城际','武石城际'],
        note:'京广高铁高速场 · 南下广州 / 北上北京' }
    ]
  });

  /* ======================================================================
   * 2. 武西高铁 · 汉口—西安北（经西安东；西安北与徐兰高铁共站，按虚拟跨线互通）
   * ==================================================================== */
  const WX_ST = [
    { name:'汉口',     motif:'classic', km:0,   plat:10, tracks:20, kind:'terminal', style:'10台20线 · 武孝城际引入 · 武西高铁始发', terrain:'汉口 · 长江北岸', approx:false },
    { name:'天河机场', motif:'glass',   km:25,  plat:2,  tracks:4,  kind:'small',    style:'2台4线 · 空铁联运地下站', terrain:'黄陂 · 天河机场', approx:true },
    { name:'孝感东',   motif:'wing',    km:61,  plat:4,  tracks:8,  kind:'major',    style:'4台8线 · 武孝城际终点 / 汉十起点', terrain:'孝感 · 澴东', approx:false },
    { name:'云梦东',   motif:'tile',    km:78,  plat:3,  tracks:7,  kind:'small',    style:'3台7线 · 楚秦简牍纹样', terrain:'云梦 · 府河冲积平原', approx:false },
    { name:'安陆西',   motif:'plain',   km:104, plat:2,  tracks:4,  kind:'small',    style:'2台4线 · 银杏之乡', terrain:'安陆 · 涢水', approx:false },
    { name:'随州南',   motif:'eave',    km:157, plat:3,  tracks:7,  kind:'major',    style:'3台7线 · 编钟纹样屋面', terrain:'随州 · 曾都', approx:false },
    { name:'随县',     motif:'plain',   km:176, plat:2,  tracks:4,  kind:'small',    style:'2台4线 · 炎帝故里', terrain:'随县 · 安居', approx:false },
    { name:'枣阳',     motif:'gate',    km:231, plat:3,  tracks:8,  kind:'major',    style:'3台8线 · 汉光武帝故里', terrain:'枣阳 · 滚河', approx:false },
    { name:'襄阳东',   motif:'arch7',   km:276, plat:9,  tracks:20, kind:'hub',      style:'9台20线 · 郑渝 / 武西十字枢纽', terrain:'襄阳 · 东津新区', approx:false },
    { name:'谷城北',   motif:'plain',   km:362, plat:2,  tracks:4,  kind:'small',    style:'2台4线 · 汉江中游', terrain:'谷城 · 汉江', approx:false },
    { name:'丹江口',   motif:'wave',    km:391, plat:2,  tracks:4,  kind:'small',    style:'2台4线 · 丹江口水库', terrain:'丹江口 · 土关垭', approx:false },
    { name:'武当山西', motif:'peak',    km:429, plat:2,  tracks:4,  kind:'small',    style:'2台4线 · 武当山麓 · 隧道群', terrain:'丹江口 · 六里坪', approx:false },
    { name:'十堰东',   motif:'fins',    km:455, plat:4,  tracks:10, kind:'hub',      style:'4台10线 · 汽车城 · 西十高铁接轨', terrain:'十堰 · 张湾', approx:false },
    { name:'郧西',     motif:'plain',   km:495, plat:2,  tracks:4,  kind:'small',    style:'2台4线 · 秦楚门户', terrain:'郧西 · 汉江北岸', approx:false },
    { name:'漫川关',   motif:'stone',   km:564, plat:2,  tracks:5,  kind:'small',    style:'2台5线 · 明清古镇风火山墙', terrain:'山阳 · 漫川关', approx:false },
    { name:'山阳',     motif:'plain',   km:591, plat:2,  tracks:4,  kind:'small',    style:'2台4线 · 三山两川', terrain:'山阳 · 高坝店', approx:false },
    { name:'商洛西',   motif:'beam',    km:624, plat:2,  tracks:6,  kind:'major',    style:'2台6线 · 商山洛水屋面', terrain:'商洛 · 杨峪河', approx:false },
    { name:'蓝田',     motif:'scroll',  km:690, plat:2,  tracks:4,  kind:'small',    style:'2台4线 · 唐风坡屋顶', terrain:'蓝田 · 焦岱', approx:false },
    { name:'西安东',   motif:'wall',    km:711, plat:13, tracks:27, kind:'terminal', style:'13台27线 · 秦砖汉瓦 · 西十/西康/西延枢纽', terrain:'西安 · 灞桥', approx:false }
  ];
  SIM.registerLine({
    id: 'wh_wuxi',
    name: '武西高铁',
    sub: '汉口 → 西安东',
    code: 'WXL',
    enabled: true,
    hub: true,
    intercity: true,
    totalKm: 711,
    trainNo: 'G3907',
    trainType: 'CR400BF · 武西高铁 310 km/h（按任务书口径）',
    theme: { accent:'#b06a3b', gold:'#f2bf4b', cyan:'#61d6e6' },
    spec: {
      maxSpeed: 310,
      control: 'CTCS-3（孝感东—西安东）· CTCS-2（枢纽引入）',
      track: 'CRTSⅢ 型板式无砟轨道 · 秦岭段桥隧比 98%',
      unitPerKm: 24,
      geo: { lat0: 30.623, lon0: 114.253, lat1: 34.376, lon1: 108.938 }
    },
    stations: WX_ST,
    biomes: [
      { from:0, to:78, id:'jianghanN', name:'江汉平原北缘 · 府河冲积',
        ground:'#7f9360', field:['#9cae66','#b3b273','#87a05a'], leaf:['#47743c','#58893f','#3b6836'],
        mountain:'#75897c', sky:'#8fbfe2', treeDensity:1.0, houseDensity:1.2, hill:.1, water:.55 },
      { from:78, to:276, id:'eBei', name:'鄂北岗地 · 桐柏山南麓',
        ground:'#748b58', field:['#93a45c','#a9ad6b','#7c9450'], leaf:['#3f6d36','#517f3e','#356134'],
        mountain:'#6d8571', sky:'#8fb9dd', treeDensity:1.4, houseDensity:.7, hill:1.0, water:.3 },
      { from:276, to:455, id:'hanjiang', name:'汉江中游 · 秦巴山东麓',
        ground:'#638052', field:['#849b55','#9aaa63','#6e8a4e'], leaf:['#37652f','#4a7837','#2f5c2d'],
        mountain:'#647e72', sky:'#8cb9df', treeDensity:1.7, houseDensity:.45, hill:1.5, water:.6 },
      { from:455, to:690, id:'qinling', name:'秦岭 · 桥隧连续区',
        ground:'#556e4b', field:['#738c4f','#87995c','#5f7a45'], leaf:['#2f5a2b','#3f6b33','#274f27'],
        mountain:'#5b7368', sky:'#87b4da', treeDensity:2.0, houseDensity:.25, hill:2.2, water:.35 },
      { from:690, to:711, id:'guanzhong', name:'关中平原 · 渭河两岸',
        ground:'#8b9a63', field:['#b5a45c','#9fae63','#87985a'], leaf:['#4d7a3c','#5f8a42','#3f6c36'],
        mountain:'#7d8f86', sky:'#92c1e4', treeDensity:.8, houseDensity:1.6, hill:0, water:.35 }
    ],
    segments: [
      { id:'wuxiao', name:'武孝城际 · 汉口—孝感东', from:0, to:61, opened:'2016-12-01',
        note:'61 km · 200 km/h · 武西高铁借武孝城际引入汉口站' },
      { id:'hanshi', name:'汉十高铁 · 孝感东—十堰东', from:61, to:455, opened:'2019-11-29',
        note:'394 km · 设计 350 / 本模拟器 310 · 桥隧比 68.65%' },
      { id:'xishi', name:'西十高铁 · 十堰东—西安东', from:455, to:711, opened:'2026-06-30',
        note:'255.76 km · 设计 350 · 全国首条 350 km/h 穿越秦岭的高铁' }
    ],
    landmarks: [
      { kind:'bridge', name:'府河特大桥', km:70, length:200, note:'跨府河（示意）', approx:true },
      { kind:'bridge', name:'汉江特大桥（崔家营）', km:290, length:260, note:'跨汉江 · 主跨连续梁（示意）', approx:true },
      { kind:'tunnel', name:'武当山隧道群', km:420, length:260, limit:250, note:'穿武当山风景名胜区（示意）', approx:true },
      { kind:'tunnel', name:'园岭隧道', km:500, length:300, limit:250, note:'全长 13 km · 西十高铁湖北段最长隧道', approx:true },
      { kind:'tunnel', name:'秦岭终南山隧道群', km:640, length:320, limit:250, note:'秦岭主脊连续隧道（示意）', approx:true },
      { kind:'bridge', name:'浐河特大桥', km:700, length:180, note:'西十高铁西安浐河特大桥（示意）', approx:true },
      { kind:'city', name:'西安 · 灞桥枢纽', km:708, length:220, note:'西安东站 13 台 27 线（示意）', approx:true }
    ],
    atpSegments: [
      { from:0,   to:61,  atp:200, name:'武孝城际 200' },
      { from:61,  to:711, atp:310, name:'汉十 / 西十 310' }
    ],
    junctions: [
      { km:0,   name:'汉口枢纽', lines:['宁蓉铁路','武孝城际','京广汉口联络线'],
        note:'武西高铁自汉口站东侧引入 · 可跨线至京广高铁 / 宁蓉线' },
      { km:61,  name:'孝感东',   lines:['武孝城际','汉十高铁'], note:'武孝城际终点 · 汉十高铁起点' },
      { km:276, name:'襄阳东',   lines:['郑渝高铁','武西高铁'], note:'十字枢纽 · 本模拟器暂不设跨线径路' },
      { km:455, name:'十堰东',   lines:['汉十高铁','西十高铁'], note:'西十高铁接轨' },
      { km:711, name:'西安东',   lines:['西十高铁','西康高铁','西延高铁'],
        note:'西十高铁终点 · 换乘西安枢纽联络线去西安北（银西场）' }
    ]
  });

  /* ======================================================================
   * 2b. 西安枢纽联络线 · 西安东—西安北（西十高铁接入西安北）
   * ----------------------------------------------------------------------
   * 西十高铁 2026-06-30 开通后，武汉方向列车在西安东站经西安枢纽联络线
   * （郭北/西安北联络线）接入西安北银西场，再换乘徐兰/西成/大西。
   * 本段单独成线，让「西安东」成为图上的真实节点：去西安东的车终到西安东，
   * 去西安北的车多走 20 km 联络线；原有汉口—襄阳东径路不受影响。
   * ==================================================================== */
  SIM.registerLine({
    id: 'xa_link',
    name: '西安枢纽联络线',
    sub: '西安东 → 西安北',
    code: 'XAL',
    enabled: true,
    hub: true,
    totalKm: 20,
    trainNo: 'G0000',
    trainType: 'CR400BF · 枢纽联络线 160 km/h',
    theme: { accent:'#8a6f45', gold:'#f2bf4b', cyan:'#61d6e6' },
    spec: {
      maxSpeed: 160,
      control: 'CTCS-2',
      track: '有砟/无砟过渡 · 西安枢纽联络线',
      unitPerKm: 30,
      geo: { lat0: 34.376, lon0: 109.060, lat1: 34.376, lon1: 108.938 }
    },
    stations: [
      { name:'西安东', motif:'wall', km:0,  plat:13, tracks:27, kind:'hub',
        style:'13台27线 · 西渝/西武/西康三场 · 灞桥', terrain:'西安 · 灞桥', approx:false },
      { name:'西安北', motif:'gate', km:20, plat:18, tracks:34, kind:'terminal',
        style:'18台34线 · 徐兰/西成/大西/银西 · 银西场接入', terrain:'西安 · 未央', approx:false }
    ],
    biomes: [
      { from:0, to:20, id:'xadong', name:'西安东郊 · 浐河—灞河城区',
        ground:'#8a8f76', field:['#9aa07e','#a8ad8a','#8d9474'], leaf:['#4a6f42','#5b8049','#3f633a'],
        mountain:'#7c8980', sky:'#93bdd8', treeDensity:.9, houseDensity:2.2, hill:0, water:.35 }
    ],
    segments: [
      { id:'xadl', name:'西安东—西安北 枢纽联络线', from:0, to:20, opened:'2026-06-30',
        note:'20 km · 西安东站西武场引出，接入西安北银西场 · 160 km/h' }
    ],
    landmarks: [
      { kind:'city', name:'西安 · 浐灞天际线', km:6, length:160, note:'浐河 / 灞河城区（示意）', approx:true },
      { kind:'city', name:'西安北站 · 银西场', km:19, length:220, note:'18 台 34 线枢纽（示意）', approx:true }
    ],
    atpSegments: [
      { from:0, to:20, atp:160, name:'西安枢纽联络线 160' }
    ],
    limitZones: [
      { from:0, to:2, limit:80, name:'西安东站 咽喉限速' },
      { from:18, to:20, limit:80, name:'西安北站 咽喉限速' }
    ],
    junctions: [
      { km:0,  name:'西安东', lines:['西十高铁','西康高铁','西延高铁','西渝高铁'],
        note:'西武场 4 台 8 线 · 西十高铁终点' },
      { km:20, name:'西安北', lines:['徐兰高铁','西成高铁','大西高铁','银西高铁'],
        note:'银西场接入 · 可换乘徐兰/西成/大西' }
    ]
  });

  /* ======================================================================
   * 3. 武咸城际 · 武昌—咸宁南（断头）
   * ==================================================================== */
  SIM.registerLine({
    id: 'wh_xiancheng',
    name: '武咸城际',
    sub: '武昌 → 咸宁南',
    code: 'WXC',
    enabled: true,
    hub: true,
    intercity: true,
    totalKm: 91,
    trainNo: 'D5749',
    trainType: 'CRH2A · 城际 250 km/h',
    theme: { accent:'#3f9a86', gold:'#f2bf4b', cyan:'#61d6e6' },
    spec: {
      maxSpeed: 250,
      control: 'CTCS-2',
      track: 'CRTSⅠ 型板式无砟（南湖东—汤逊湖部分区间有砟）',
      unitPerKm: 110,
      geo: { lat0: 30.531, lon0: 114.311, lat1: 29.832, lon1: 114.322 }
    },
    stations: [
      { name:'武昌',     motif:'gate',  km:0,  plat:5, tracks:13, kind:'terminal', style:'5台13线 · 城际 1台1线 · 京广线老站', terrain:'武昌 · 中山路', approx:false },
      { name:'南湖东',   motif:'plain', km:15, plat:1, tracks:2,  kind:'small',    style:'1台2线 · 余花联络线接轨', terrain:'洪山 · 南湖', approx:false },
      { name:'汤逊湖',   motif:'wave',  km:19, plat:2, tracks:2,  kind:'small',    style:'2台2线 · 汤逊湖畔', terrain:'江夏 · 汤逊湖', approx:false },
      { name:'庙山',     motif:'plain', km:22, plat:2, tracks:2,  kind:'small',    style:'2台2线 · 光谷南', terrain:'江夏 · 庙山', approx:true },
      { name:'普安',     motif:'plain', km:26, plat:2, tracks:2,  kind:'small',    style:'2台2线', terrain:'江夏 · 普安', approx:true },
      { name:'纸坊东',   motif:'glass', km:30, plat:2, tracks:4,  kind:'major',    style:'2台4线 · 全线最大中间站', terrain:'江夏 · 纸坊', approx:false },
      { name:'乌龙泉南', motif:'plain', km:41, plat:2, tracks:2,  noService:true, kind:'small',    style:'2台2线', terrain:'江夏 · 乌龙泉', approx:false },
      { name:'土地堂东', motif:'plain', km:46, plat:2, tracks:2,  noService:true, kind:'small',    style:'2台2线', terrain:'江夏 · 土地堂', approx:true },
      { name:'山坡东',   motif:'plain', km:60, plat:2, tracks:2,  kind:'small',    style:'2台2线', terrain:'江夏 · 山坡', approx:false },
      { name:'贺胜桥东', motif:'plain', km:67, plat:2, tracks:4,  noService:true, kind:'small',    style:'2台4线 · 贺胜桥', terrain:'咸宁 · 贺胜桥', approx:false },
      { name:'横沟桥东', motif:'plain', km:77, plat:2, tracks:2,  noService:true, kind:'small',    style:'2台2线', terrain:'咸宁 · 横沟桥', approx:true },
      { name:'咸宁东',   motif:'que',   km:86, plat:2, tracks:2,  noService:true, kind:'small',    style:'2台2线 · 原咸宁北站', terrain:'咸宁 · 开发区', approx:false },
      { name:'咸宁南',   motif:'que',   km:91, plat:2, tracks:6,  kind:'terminal', style:'2台6线 · 尽头式始发终到站', terrain:'咸宁 · 咸安', approx:false }
    ],
    biomes: [
      { from:0,  to:30, id:'wuchang', name:'武昌—江夏 · 城区与湖泊',
        ground:'#6f8a6a', field:['#8aa06a','#9aab77','#76905f'], leaf:['#3f7440','#528a4a','#356737'],
        mountain:'#6f857c', sky:'#8fbfe2', treeDensity:1.2, houseDensity:1.5, hill:.2, water:.95 },
      { from:30, to:60, id:'jiangxia', name:'江夏丘陵 · 稻田',
        ground:'#6f9259', field:['#8fae5e','#a8bb71','#6f9b5a'], leaf:['#3f7439','#548a41','#356833'],
        mountain:'#6a8379', sky:'#8cc0e6', treeDensity:1.4, houseDensity:.7, hill:.8, water:.6 },
      { from:60, to:91, id:'xianning', name:'鄂南丘陵 · 桂花之乡',
        ground:'#65854f', field:['#849b55','#9aaa63','#6e8a4e'], leaf:['#37652f','#4a7837','#2f5c2d'],
        mountain:'#647e72', sky:'#8cb9df', treeDensity:1.7, houseDensity:.5, hill:1.4, water:.4 }
    ],
    segments: [
      { id:'wc_city', name:'武昌—纸坊东', from:0, to:30, opened:'2013-12-28', note:'城区与汤逊湖段 · 250 km/h' },
      { id:'wc_south', name:'纸坊东—咸宁南', from:30, to:91, opened:'2013-12-28', note:'江夏—咸宁丘陵段 · 250 km/h' }
    ],
    landmarks: [
      { kind:'river', name:'汤逊湖特大桥', km:20, length:220, note:'跨汤逊湖（示意）', approx:true },
      { kind:'bridge', name:'纸坊东 · 环城高速跨线', km:31, length:120, note:'（示意）', approx:true },
      { kind:'city', name:'咸宁 · 温泉城', km:89, length:150, note:'（示意）', approx:true }
    ],
    /* 车次口径：12306 实查（2026-11-25）武咸城际段只有 2 趟直通，
     * 均由宜昌东开来、经汉宜线到汉口（通过不停）、过武汉长江大桥进武昌后南下；
     * 均跳停 乌龙泉南 / 土地堂东 / 贺胜桥东 / 横沟桥东 / 咸宁东 五站。
     *   D5741 武昌 09:27 → 咸宁南 10:36（停 南湖东/汤逊湖/庙山/普安/纸坊东/山坡东）
     *   D5749 武昌 17:14 → 咸宁南 18:18（少停普安）
     */
    services: [
      { id:'D5741', label:'D5741 · 直通', kind:'local', defaultTrain:'crh2a',
        stops:['武昌','南湖东','汤逊湖','庙山','普安','纸坊东','山坡东','咸宁南'],
        note:'宜昌东 06:51 开 · 武昌 09:27 开 · 咸宁南 10:36 到' },
      { id:'D5749', label:'D5749 · 直通', kind:'local', defaultTrain:'crh2a',
        stops:['武昌','南湖东','汤逊湖','庙山','纸坊东','山坡东','咸宁南'],
        note:'宜昌东 14:58 开 · 武昌 17:14 开 · 咸宁南 18:18 到 · 少停普安' }
    ],
    atpSegments: [{ from:0, to:91, atp:250, name:'武咸城际 250' }],
    junctions: [
      { km:0,  name:'武昌枢纽', lines:['京广线','武咸城际','余花联络线'], note:'武咸城际起点 · 与汉口间经京广线直通' },
      { km:15, name:'南湖东',   lines:['武咸城际','余花联络线'], note:'余花联络线在此并入 · 可通武汉东 / 葛店南' },
      { km:91, name:'咸宁南',   lines:['武咸城际'], note:'断头 · 暂无延伸线' }
    ],
    allowTrains: ['crh2a', 'crh6a']
  });

  /* ======================================================================
   * 4. 武冈城际 · 武汉—黄冈东（断头）
   * ==================================================================== */
  SIM.registerLine({
    id: 'wh_wugang',
    name: '武冈城际',
    sub: '武汉 → 黄冈东',
    code: 'WGC',
    enabled: true,
    hub: true,
    intercity: true,
    totalKm: 66,
    trainNo: 'C5601',
    trainType: 'CRH2A · 城际 250 km/h',
    theme: { accent:'#3f9a86', gold:'#f2bf4b', cyan:'#61d6e6' },
    spec: {
      maxSpeed: 250, control: 'CTCS-2', track: 'CRTSⅠ 型板式无砟轨道',
      unitPerKm: 64,
      geo: { lat0: 30.609, lon0: 114.424, lat1: 30.452, lon1: 114.952 }
    },
    stations: [
      { name:'武汉',   motif:'crane', km:0,  plat:11, tracks:20, kind:'hub',      style:'11台20线 · 城际场与高速场同场', terrain:'武昌 · 杨春湖', approx:false },
      { name:'花山南', motif:'plain', km:12, plat:2,  tracks:2,  kind:'small',    style:'2台2线 · 花山新城', terrain:'洪山 · 花山', approx:true },
      { name:'左岭',   motif:'plain', km:24, plat:2,  tracks:2,  kind:'small',    style:'2台2线 · 光谷东', terrain:'洪山 · 左岭', approx:true },
      { name:'葛店南', motif:'fins',  km:36, plat:4,  tracks:8,  kind:'hub',      style:'4台8线 · 武冈 / 武石 / 余花三线接轨', terrain:'鄂州 · 葛店', approx:false },
      { name:'华容东', motif:'plain', km:46, plat:2,  tracks:2,  kind:'small',    style:'2台2线', terrain:'鄂州 · 华容', approx:true },
      { name:'黄冈西', motif:'eave',  km:54, plat:2,  tracks:4,  kind:'small',    style:'2台4线 · 东坡文化', terrain:'黄冈 · 黄州', approx:true },
      { name:'黄冈',   motif:'stone', km:60, plat:3,  tracks:6,  kind:'major',    style:'3台6线 · 黄冈市区', terrain:'黄冈 · 黄州', approx:true },
      { name:'黄冈东', motif:'eave',  km:66, plat:2,  tracks:4,  kind:'terminal', style:'2台4线 · 尽头式', terrain:'黄冈 · 路口', approx:false }
    ],
    biomes: [
      { from:0,  to:36, id:'guanggu', name:'光谷—葛店 · 城东产业带',
        ground:'#78896a', field:['#8f9f6c','#a0aa79','#7d9162'], leaf:['#42713e','#548244','#39673a'],
        mountain:'#6f8279', sky:'#8fbfe2', treeDensity:1.0, houseDensity:1.8, hill:.2, water:.6 },
      { from:36, to:66, id:'edong', name:'鄂东丘陵 · 长江北岸',
        ground:'#6b8a58', field:['#88a05e','#9dab6d','#6f9455'], leaf:['#3b6b34','#4d7c3c','#326030'],
        mountain:'#6b8175', sky:'#8cb9df', treeDensity:1.5, houseDensity:.8, hill:1.0, water:.7 }
    ],
    segments: [
      { id:'wg1', name:'武汉—葛店南（武黄城际共线段）', from:0, to:36, opened:'2014-06-18', note:'武黄城际共线段 · 与武石城际同轨 · 250 km/h' },
      { id:'wg2', name:'葛店南—黄冈东', from:36, to:66, opened:'2014-06-18', note:'武冈城际独有段 · 250 km/h' }
    ],
    landmarks: [
      { kind:'city', name:'光谷 · 东湖高新', km:14, length:200, note:'（示意）', approx:true },
      { kind:'river', name:'长江 · 葛店弯道', km:40, length:200, note:'线路沿长江南岸折向东（示意）', approx:true }
    ],
    atpSegments: [{ from:0, to:66, atp:250, name:'武冈城际 250' }],
    junctions: [
      { km:0,  name:'武汉枢纽', lines:['京广高铁','武九客专','武黄城际'], note:'武汉站城际场 · 武黄城际北端（汉口来的车经天兴洲到此）' },
      { km:36, name:'葛店南',   lines:['武黄城际','武冈城际','余花联络线'], note:'武黄 / 武冈分岔 · 余花联络线接轨（通武汉东 / 武昌 / 汉口）' },
      { km:66, name:'黄冈东',   lines:['武冈城际','黄黄高铁'], note:'断头（黄黄高铁暂未建模）' }
    ],
    allowTrains: ['crh2a', 'crh6a']
  });

  /* ======================================================================
   * 5. 武石城际 · 武汉—阳新（断头，2026-11 补齐阳新方向）
   * ==================================================================== */
  SIM.registerLine({
    id: 'wh_wushi',
    name: '武石城际',
    sub: '武汉 → 阳新',
    code: 'WSC',
    enabled: true,
    hub: true,
    intercity: true,
    totalKm: 108,
    trainNo: 'C5501',
    trainType: 'CRH2A · 城际 250 km/h',
    theme: { accent:'#3f9a86', gold:'#f2bf4b', cyan:'#61d6e6' },
    spec: {
      maxSpeed: 250, control: 'CTCS-2', track: 'CRTSⅠ 型板式无砟轨道',
      unitPerKm: 52,
      geo: { lat0: 30.609, lon0: 114.424, lat1: 30.061, lon1: 114.938 }
    },
    stations: [
      { name:'武汉',   motif:'crane', km:0,  plat:11, tracks:20, kind:'hub',      style:'11台20线 · 城际场', terrain:'武昌 · 杨春湖', approx:false },
      { name:'花山南', motif:'plain', km:12, plat:2,  tracks:2,  kind:'small',    style:'2台2线', terrain:'洪山 · 花山', approx:true },
      { name:'左岭',   motif:'plain', km:24, plat:2,  tracks:2,  kind:'small',    style:'2台2线', terrain:'洪山 · 左岭', approx:true },
      { name:'葛店南', motif:'fins',  km:36, plat:4,  tracks:8,  kind:'hub',      style:'4台8线 · 三线接轨', terrain:'鄂州 · 葛店', approx:false },
      { name:'华容南', motif:'plain', km:47, plat:2,  tracks:2,  kind:'small',    style:'2台2线', terrain:'鄂州 · 华容', approx:true },
      { name:'鄂州',   motif:'wave',  km:55, plat:3,  tracks:7,  kind:'major',    style:'3台7线 · 吴王故都', terrain:'鄂州 · 鄂城', approx:true },
      { name:'鄂州东', motif:'plain', km:64, plat:2,  tracks:2,  kind:'small',    style:'2台2线', terrain:'鄂州 · 花湖', approx:true },
      { name:'花湖',   motif:'plain', km:71, plat:2,  tracks:2,  kind:'small',    style:'2台2线 · 花湖机场方向', terrain:'鄂州 · 花湖', approx:true },
      { name:'黄石北', motif:'beam',  km:79, plat:3,  tracks:6,  kind:'major',    style:'3台6线 · 矿冶名城', terrain:'黄石 · 下陆', approx:true },
      { name:'大冶北', motif:'crenel', km:88, plat:2, tracks:4,  kind:'major',   style:'2台4线 · 矿冶故里', terrain:'黄石 · 大冶', approx:false },
      { name:'白沙铺', motif:'plain',  km:97, plat:0, tracks:2,  kind:'yard', noService:true,
        style:'会让站 · 不办客', terrain:'阳新 · 白沙', approx:true },
      { name:'阳新',   motif:'wave',   km:108, plat:3, tracks:7, kind:'terminal', style:'3台7线 · 富水之滨', terrain:'黄石 · 阳新', approx:false }
    ],
    biomes: [
      { from:0,  to:36, id:'guanggu2', name:'光谷—葛店 · 城东',
        ground:'#78896a', field:['#8f9f6c','#a0aa79','#7d9162'], leaf:['#42713e','#548244','#39673a'],
        mountain:'#6f8279', sky:'#8fbfe2', treeDensity:1.0, houseDensity:1.8, hill:.2, water:.6 },
      { from:36, to:108, id:'dongchu', name:'鄂东沿江 · 矿区丘陵',
        ground:'#6a8457', field:['#869c5c','#9aa96a','#6d8f53'], leaf:['#3a6833','#4b793a','#305c2e'],
        mountain:'#68806f', sky:'#8cb9df', treeDensity:1.5, houseDensity:1.1, hill:1.1, water:.65 }
    ],
    segments: [
      { id:'ws1', name:'武汉—葛店南（武黄城际共线段）', from:0, to:36, opened:'2014-06-18', note:'武黄城际共线段 · 与武冈城际同轨 · 250 km/h' },
      { id:'ws2', name:'葛店南—大冶北（武石城际）', from:36, to:88, opened:'2014-06-18', note:'武石城际 · 250 km/h' },
      { id:'ws3', name:'大冶北—阳新（武九客专）', from:88, to:108, opened:'2017-12-28', note:'武九客专黄石—阳新段 · 250 km/h' }
    ],
    landmarks: [
      { kind:'river', name:'长江 · 鄂州段', km:52, length:220, note:'线路沿江（示意）', approx:true },
      { kind:'city', name:'黄石 · 矿冶天际线', km:80, length:180, note:'（示意）', approx:true }
    ],
    atpSegments: [{ from:0, to:88, atp:250, name:'武石城际 250' }],
    junctions: [
      { km:0,  name:'武汉枢纽', lines:['京广高铁','武九客专','武黄城际'], note:'武汉站城际场' },
      { km:36, name:'葛店南',   lines:['武黄城际','武冈城际','余花联络线'], note:'武黄城际分岔 · 余花联络线接轨' },
      { km:88, name:'大冶北',   lines:['武石城际','武九客专'], note:'武九客专继续东延至阳新' },
      { km:108, name:'阳新',    lines:['武九客专'], note:'断头（九江 / 瑞昌方向暂未建模）' }
    ],
    allowTrains: ['crh2a', 'crh6a']
  });

  /* ======================================================================
   * 6. 余花联络线 + 南环线 · 葛店南—武汉东—南湖东—武昌—汉口
   *    限速 160；仅 CRH2A 系列；仅与湖北省内城际联通
   * ==================================================================== */
  SIM.registerLine({
    id: 'wh_yuhua',
    name: '余花联络线 · 南环线',
    sub: '葛店南 → 汉口',
    code: 'YHL',
    enabled: true,
    hub: true,
    intercity: true,
    totalKm: 67,
    trainNo: 'C5605',
    trainType: 'CRH2A · 联络线 160 km/h',
    theme: { accent:'#6b8fa8', gold:'#f2bf4b', cyan:'#61d6e6' },
    spec: {
      maxSpeed: 160, control: 'CTCS-2', track: '有砟 / 无砟混铺 · 城区联络线',
      unitPerKm: 60,
      geo: { lat0: 30.452, lon0: 114.952, lat1: 30.623, lon1: 114.253 }
    },
    stations: [
      { name:'葛店南', motif:'fins',  km:0,  plat:4, tracks:8, kind:'hub',   style:'4台8线 · 余花联络线起点', terrain:'鄂州 · 葛店', approx:false },
      { name:'花山',   motif:'plain', km:10, plat:0, tracks:2, kind:'yard',  noService:true,
        style:'花山线路所 · 接入武九客专', terrain:'洪山 · 花山', approx:false },
      { name:'武汉东', motif:'glass', km:20, plat:4, tracks:8, kind:'hub',   style:'4台8线 · 城际场（原流芳站）', terrain:'洪山 · 流芳', approx:false },
      { name:'南湖东', motif:'plain', km:32, plat:1, tracks:2, kind:'small', style:'1台2线 · 武咸 / 余花共站', terrain:'洪山 · 南湖', approx:false },
      { name:'武昌',   motif:'gate',  km:47, plat:5, tracks:13, kind:'hub',  style:'5台13线 · 京广线老站 · 城际场', terrain:'武昌 · 中山路', approx:false },
      { name:'汉口',   motif:'classic', km:67, plat:10, tracks:20, kind:'terminal',
        style:'10台20线 · 欧式站房 · 余花线经京广线过江至汉口', terrain:'汉口 · 长江北岸', approx:false }
    ],
    biomes: [
      { from:0,  to:20, id:'gedian', name:'葛店—流芳 · 城东廊道',
        ground:'#75886c', field:['#8d9c70','#9ca87c','#7c8f66'], leaf:['#44713f','#558346','#3a673b'],
        mountain:'#6f8279', sky:'#8fbfe2', treeDensity:1.0, houseDensity:1.9, hill:.15, water:.5 },
      { from:20, to:47, id:'nanhu', name:'南湖 · 武昌城区',
        ground:'#6f8272', field:['#869479','#97a284','#78876c'], leaf:['#40703c','#517f43','#376537'],
        mountain:'#6b7f76', sky:'#8fbfe2', treeDensity:1.1, houseDensity:2.0, hill:.1, water:.8 },
      { from:47, to:67, id:'crossriver', name:'武昌—汉口 · 长江大桥',
        ground:'#6f7f75', field:['#86937c','#98a287','#79866e'], leaf:['#3f6d3a','#4f7c42','#356334'],
        mountain:'#6a7d75', sky:'#8fbfe2', treeDensity:.8, houseDensity:1.9, hill:0, water:1.0 }
    ],
    segments: [
      { id:'yh', name:'余花联络线 · 葛店南—武昌', from:0, to:47, opened:'2013-12-28',
        note:'全长 25.7 km（余家湾—花山线路所）· 本模拟器按 160 km/h' },
      { id:'nh', name:'南环 / 京广线 · 武昌—汉口', from:47, to:67, opened:'1957-10-15',
        note:'武汉长江大桥过江 · 160 km/h · 仅湖北省内城际运用' }
    ],
    landmarks: [
      { kind:'river', name:'汤逊湖 · 南湖水域', km:30, length:200, note:'（示意）', approx:true },
      { kind:'city', name:'武昌 · 黄鹤楼天际线', km:45, length:180, note:'（示意）', approx:true },
      { kind:'bridge', name:'武汉长江大桥', km:57, length:260, limit:120,
        note:'1957 年建成 · 公铁两用 · 上层公路 / 下层双线铁路', approx:false }
    ],
    atpSegments: [{ from:0, to:67, atp:160, name:'余花 / 南环 160' }],
    limitZones: [
      { from:0, to:2, limit:80, name:'葛店南 咽喉' },
      { from:18, to:22, limit:100, name:'武汉东 咽喉' },
      { from:45, to:49, limit:100, name:'武昌 咽喉' },
      { from:54, to:60, limit:120, name:'武汉长江大桥' },
      { from:65, to:67, limit:80, name:'汉口 咽喉' }
    ],
    junctions: [
      { km:0,  name:'葛店南', lines:['武冈城际','武石城际','余花联络线'], note:'余花联络线东端接轨' },
      { km:20, name:'武汉东', lines:['余花联络线','武咸城际'], note:'城际场 · 武咸 / 武石 / 武冈列车在此折角' },
      { km:47, name:'武昌',   lines:['京广线','武咸城际','余花联络线'], note:'武咸城际起点' },
      { km:67, name:'汉口',   lines:['宁蓉铁路','武孝城际','京广汉口联络线'], note:'余花线列车经京广线过江进汉口' }
    ],
    /* 仅 CRH2A 系列（用户口径：湖北省内城际铁路仅限 CRH2A） */
    allowTrains: ['crh2a', 'crh6a']
  });

  /* ======================================================================
   * 7. 武仙城际 · 汉口—仙桃（大福接轨，断头）
   * ==================================================================== */
  SIM.registerLine({
    id: 'wh_xiantao',
    name: '武仙城际',
    sub: '汉口 → 仙桃',
    code: 'WXC2',
    enabled: true,
    hub: true,
    intercity: true,
    totalKm: 88,
    trainNo: 'D5202',
    trainType: 'CRH2A · 城际 200 km/h',
    theme: { accent:'#3f9a86', gold:'#f2bf4b', cyan:'#61d6e6' },
    spec: {
      maxSpeed: 200, control: 'CTCS-2', track: 'CRTSⅠ 型板式无砟（大福—仙桃新建段）',
      unitPerKm: 40,
      geo: { lat0: 30.623, lon0: 114.253, lat1: 30.362, lon1: 113.443 }
    },
    stations: [
      { name:'汉口', motif:'classic', km:0,  plat:10, tracks:20, kind:'terminal', style:'10台20线 · 武仙城际始发', terrain:'汉口 · 长江北岸', approx:false },
      { name:'汉川', motif:'plain',   km:46, plat:2,  tracks:4,  kind:'small',    style:'2台4线 · 汉江下游', terrain:'汉川 · 仙女山', approx:false },
      { name:'大福', motif:'plain',   km:71, plat:0,  tracks:2,  kind:'yard',     noService:true,
        style:'会让站 · 不办客 · 汉宜线接轨点', terrain:'汉川 · 大福', approx:false },
      { name:'仙桃', motif:'wing',    km:88, plat:2,  tracks:4,  kind:'terminal', style:'2台4线 · 尽头式 · 大鹏展翅站房', terrain:'仙桃 · 沔州大道', approx:false }
    ],
    biomes: [
      { from:0,  to:46, id:'hanchuan', name:'汉江下游 · 湖网平原',
        ground:'#7f9360', field:['#9cae66','#b3b273','#87a05a'], leaf:['#47743c','#58893f','#3b6836'],
        mountain:'#75897c', sky:'#8fbfe2', treeDensity:1.0, houseDensity:1.3, hill:.05, water:1.0 },
      { from:46, to:88, id:'jianghanS', name:'江汉平原 · 鱼米之乡',
        ground:'#7d935e', field:['#9aad64','#b0b271','#859e58'], leaf:['#46733b','#57883e','#3a6735'],
        mountain:'#75897c', sky:'#8fbfe2', treeDensity:1.1, houseDensity:1.0, hill:0, water:.95 }
    ],
    segments: [
      { id:'wx1', name:'汉口—大福（与汉宜共线）', from:0, to:71, opened:'2012-07-01', note:'71 km · 汉宜铁路共线段 · 200 km/h' },
      { id:'wx2', name:'大福—仙桃（新建支线）', from:71, to:88, opened:'2020-12-26', note:'17 km · 全国首条在干线区间出岔建设的城际铁路' }
    ],
    landmarks: [
      { kind:'river', name:'汉江特大桥', km:35, length:240, note:'跨汉江（示意）', approx:true },
      { kind:'bridge', name:'浩吉铁路跨线桥', km:76, length:120, note:'仙桃支线上跨浩吉铁路（示意）', approx:true },
      { kind:'city', name:'仙桃 · 沔州大道', km:87, length:140, note:'（示意）', approx:true }
    ],
    atpSegments: [{ from:0, to:88, atp:200, name:'武仙城际 200' }],
    junctions: [
      { km:0,  name:'汉口枢纽', lines:['宁蓉铁路','武孝城际','京广汉口联络线'], note:'武仙城际自汉口站引出' },
      { km:71, name:'大福',     lines:['宁蓉铁路（汉宜）','武仙城际'], note:'自宁蓉线大福村出岔引至仙桃' },
      { km:88, name:'仙桃',     lines:['武仙城际'], note:'断头 · 预留延伸洪湖 / 监利' }
    ],
    allowTrains: ['crh2a', 'crh6a']
  });

  /* 说明：本文件只用内置换乘母题（classic / crane / gate / glass / fins / wave /
   * peak / que / eave / stone / beam / scroll / crenel / tile / wing / arch7 / plain），
   * 不新增 MOTIF_EXT，避免单文件版与云上部署版的加载顺序差异导致母题缺失。 */
})(window);
