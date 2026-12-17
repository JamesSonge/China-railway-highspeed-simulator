/* ==========================================================================
 * js/lines/jinghu.js — 京沪高铁（北京南 → 上海虹桥，1318 km，24 站）
 * --------------------------------------------------------------------------
 * 四纵之一 · 全线 350 km/h · CTCS-3 · CRTSⅡ 型板式无砟轨道
 * 2011-06-30 全线开通，途经京、津、冀、鲁、皖、苏、沪 7 省市。
 *
 * 【数据口径】
 *   · 站序与里程取京沪高铁公开站表；
 *   · 北京南 13台24线、南京南 3场15台28线（京沪场10线）、上海虹桥 16台30线、
 *     徐州东 7台15线、蚌埠南 7台14线为核实数据（approx:false）；
 *   · 其余中间站按 2 台 4–6 线示意（approx:true）；天津西 / 济南西 / 苏州北
 *     按京沪场实际规模给到 major / hub。
 *   · 24 站母题互不重复，站台机位可一眼分辨（规范 5.1 / 5.3）。
 *   · 桥梁长度为「视觉世界单位」，按真实参数艺术化缩放，非测绘数据。
 *
 * 【接入约定】本文件只调 SIM.registerLine，不改 sim / world / hud / touch。
 *   大胜关实车为「2×336m 连续钢桁拱、六线铁路」；引擎已新增 archBridge 桥型
 *   （双跨钢桁拱 + 两侧悬臂宁和城际 S3 线，沪汉蓉 2 线按口径不画）。
 * ========================================================================== */
(function (global) {
  const SIM = global.SIM = global.SIM || {};

  /* ---------- 站表 ---------- */
  // kind: terminal 起终点 / hub 枢纽 / major 大站 / small 一般站 / yard 越行站
  const STATIONS = [
    { name:'北京南',  motif:'gate',    km:0,    plat:13, tracks:24, kind:'terminal', style:'13台24线 · 端头跨线站房 · 京沪始发',   terrain:'华北平原 · 京畿', approx:false },
    { name:'廊坊',    motif:'plain',   km:59,   plat:2,  tracks:4,  kind:'small',    style:'2台4线 · 线侧下式站房',               terrain:'华北平原 · 麦田', approx:false },
    { name:'天津西',  motif:'tile',    km:116,  plat:6,  tracks:11, kind:'major',    style:'德式红砖老站房 + 新站 · 京沪/津秦场',  terrain:'海河平原 · 津门', approx:true },
    { name:'天津南',  motif:'fins',    km:131,  plat:2,  tracks:6,  kind:'small',    style:'2台6线 · 线侧下式站房',               terrain:'海河平原 · 团泊洼', approx:false },
    { name:'沧州西',  motif:'stone',   km:210,  plat:2,  tracks:6,  kind:'small',    style:'2台6线 · 铁狮子意象石构立面',         terrain:'华北平原 · 运河故道', approx:true },
    { name:'德州东',  motif:'crenel',  km:298,  plat:3,  tracks:7,  kind:'major',    style:'3台7线 · 城垛式檐口',                 terrain:'鲁西北平原 · 黄河冲积', approx:true },
    { name:'济南西',  motif:'wave',    km:393,  plat:8,  tracks:17, kind:'hub',      style:'8台17线 · 泉城涌波浪屋面',             terrain:'鲁西北平原 · 泉城', approx:false },
    { name:'泰安',    motif:'eave',    km:453,  plat:2,  tracks:6,  kind:'small',    style:'2台6线 · 岱庙重檐意象',               terrain:'鲁中南丘陵 · 泰山北麓', approx:true },
    { name:'曲阜东',  motif:'classic', km:520,  plat:2,  tracks:6,  kind:'small',    style:'2台6线 · 礼制三段式 · 阙门',           terrain:'鲁中南丘陵 · 泗水', approx:true },
    { name:'滕州东',  motif:'beam',    km:570,  plat:2,  tracks:4,  kind:'small',    style:'2台4线 · 简支梁式檐廊',               terrain:'鲁中南丘陵 · 微山湖东', approx:true },
    { name:'枣庄',    motif:'wing',    km:615,  plat:2,  tracks:6,  kind:'small',    style:'2台6线 · 双翼舒展屋面',               terrain:'鲁中南丘陵 · 运河古城', approx:true },
    { name:'徐州东',  motif:'ding',    km:688,  plat:7,  tracks:15, kind:'hub',      style:'7台15线 · 楚汉鼎形 · 京沪/徐兰枢纽',   terrain:'黄淮平原 · 彭城', approx:false },
    { name:'宿州东',  motif:'glass',   km:760,  plat:2,  tracks:6,  kind:'small',    style:'2台6线 · 玻璃幕墙线侧式',             terrain:'黄淮平原 · 汴水', approx:true },
    { name:'蚌埠南',  motif:'vessel',  km:820,  plat:7,  tracks:14, kind:'hub',      style:'7台14线 · 珠城樽形 · 京沪/合蚌枢纽',   terrain:'淮河平原 · 珠城', approx:false },
    { name:'定远',    motif:'portal',  km:870,  plat:2,  tracks:4,  kind:'small',    style:'2台4线 · 将相故里门阙',               terrain:'江淮丘陵 · 池河', approx:true },
    { name:'滁州',    motif:'scroll',  km:920,  plat:2,  tracks:6,  kind:'small',    style:'2台6线 · 醉翁亭卷轴檐廊',             terrain:'江淮丘陵 · 琅琊山', approx:true },
    { name:'南京南',  motif:'que',     km:1018, plat:15, tracks:28, kind:'hub',      style:'15台28线 · 3场 · 京沪场10线 · 金陵阙', terrain:'长江南岸 · 金陵', approx:false },
    { name:'镇江南',  motif:'ship',    km:1070, plat:2,  tracks:6,  kind:'small',    style:'2台6线 · 京口舟楫意象',               terrain:'宁镇丘陵 · 长江南岸', approx:true },
    { name:'丹阳北',  motif:'arch7',   km:1105, plat:2,  tracks:4,  kind:'small',    style:'2台4线 · 高架站 · 七连拱',             terrain:'长江三角洲 · 丹阳', approx:true },
    { name:'常州北',  motif:'crane',   km:1145, plat:2,  tracks:6,  kind:'small',    style:'2台6线 · 高架站 · 龙城鹤翼',           terrain:'长江三角洲 · 常州', approx:true },
    { name:'无锡东',  motif:'boat',    km:1195, plat:2,  tracks:6,  kind:'small',    style:'2台6线 · 高架站 · 太湖帆影',           terrain:'长江三角洲 · 太湖北', approx:true },
    { name:'苏州北',  motif:'eave3',   km:1230, plat:4,  tracks:8,  kind:'major',    style:'4台8线 · 高架站 · 园林三重檐',         terrain:'长江三角洲 · 姑苏', approx:true },
    { name:'昆山南',  motif:'leaf',    km:1260, plat:2,  tracks:6,  kind:'small',    style:'2台6线 · 高架站 · 并蒂莲屋面',         terrain:'长江三角洲 · 水乡', approx:true },
    { name:'上海虹桥',motif:'feather', km:1318, plat:16, tracks:30, kind:'terminal', style:'16台30线 · 虹桥枢纽 · 终点站',         terrain:'长江三角洲 · 上海', approx:false }
  ];

  /* ---------- 地貌分区 ---------- */
  const BIOMES = [
    { from:0,    to:300,  id:'huabei',    name:'华北平原 · 麦田',
      ground:'#8b9a63', field:['#b5a45c','#9fae63','#87985a','#c2b072'], leaf:['#4d7a3c','#5f8a42','#3f6c36'], mountain:'#7d8f86', sky:'#8fbde2', treeDensity:1.0, houseDensity:0.9, hill:0, water:0.10 },
    { from:300,  to:520,  id:'lubei',     name:'鲁西北平原 · 黄河冲积',
      ground:'#8a9560', field:['#acab63','#95a45e','#7d9255','#bcae74'], leaf:['#48753a','#5a8742','#396835'], mountain:'#76897e', sky:'#90bfe3', treeDensity:1.0, houseDensity:0.9, hill:0.1, water:0.30 },
    { from:520,  to:700,  id:'luzhong',   name:'鲁中南低山丘陵',
      ground:'#6e8a58', field:['#8fa154','#a6ad64','#738e4c'], leaf:['#3c6b34','#4e7c3a','#346033'], mountain:'#6d8571', sky:'#8fb9dd', treeDensity:1.5, houseDensity:0.6, hill:1.2, water:0.25 },
    { from:700,  to:900,  id:'huai',      name:'淮北平原 · 淮河',
      ground:'#81965e', field:['#9cab5d','#b8ad68','#7e9a55','#c0b47a'], leaf:['#47763a','#58883f','#3a6934'], mountain:'#778c80', sky:'#92c1e4', treeDensity:1.1, houseDensity:1.1, hill:0.1, water:0.45 },
    { from:900,  to:1100, id:'jianghuai', name:'江淮丘陵 · 滁宁',
      ground:'#6f8a5c', field:['#8fa85c','#a4b46c','#759255'], leaf:['#3f7439','#548a41','#356833'], mountain:'#6a8379', sky:'#8cc0e6', treeDensity:1.3, houseDensity:0.8, hill:0.9, water:0.55 },
    { from:1100, to:1318, id:'delta',     name:'长江三角洲 · 水乡城市群',
      ground:'#7a8c68', field:['#94a564','#a9b374','#7f9a5c'], leaf:['#42743a','#568940','#376a34'], mountain:'#6f857c', sky:'#90bfe0', treeDensity:0.8, houseDensity:1.8, hill:0.15, water:0.85 }
  ];

  /* ---------- 地标（引擎既有 kind：bridge / cableBridge / river / city） ---------- */
  const LANDMARKS = [
    { kind:'city',   name:'北京南 · 枢纽咽喉', km:14,   length:200, note:'端头站咽喉道岔区（示意）', approx:true },
    { kind:'bridge', name:'济南黄河特大桥',   km:385,  length:300,
      note:'全长 5143.4m · 主跨 3×168m 刚性梁柔性拱', approx:true },
    { kind:'river',  name:'淮河特大桥',       km:835,  length:170, note:'跨淮河主槽（示意）', approx:true },
    { kind:'archBridge', name:'南京大胜关长江大桥', km:1000, length:420,
      note:'全长 9.273km · 2×336m 连续钢桁拱 · 桥上 4 线：京沪 2 + 宁和 S3 悬臂 2', approx:true },
    { kind:'bridge', name:'丹阳至昆山特大桥', km:1180, length:700,
      note:'全长 164.7km · 世界最长高铁桥 · 全程高架', approx:true },
    { kind:'river',  name:'阳澄湖特大桥',     km:1252, length:150, note:'跨阳澄湖（示意）', approx:true },
    { kind:'city',   name:'上海虹桥 · 枢纽咽喉', km:1302, length:180, note:'虹桥综合交通枢纽进站区（示意）', approx:true }
  ];

  /* ---------- 区段 ---------- */
  const SEGMENTS = [
    { id:'jingji', name:'京济段', from:0,    to:393,  opened:'2011-06-30', note:'北京南—济南西 393km · 华北平原 · 跨黄河' },
    { id:'jixu',   name:'济徐段', from:393,  to:688,  opened:'2011-06-30', note:'济南西—徐州东 295km · 鲁中南丘陵' },
    { id:'xuning', name:'徐宁段', from:688,  to:1018, opened:'2011-06-30', note:'徐州东—南京南 330km · 淮河与长江' },
    { id:'ninghu', name:'宁沪段', from:1018, to:1318, opened:'2011-06-30', note:'南京南—上海虹桥 300km · 江南水乡' }
  ];

  /* ---------- 车次（每条线 3 个；stops:null = 各站停） ---------- */
  const SERVICES = [
    { id:'G1', name:'G1 · 标杆快车', kind:'express', defaultTrain:'cr400af',
      stops:['北京南','济南西','南京南','上海虹桥'],
      note:'复兴号担当 · ATP 350 · 仅停 4 站' },
    { id:'G13', name:'G13 · 加停车次', kind:'semi', defaultTrain:'cr400bf2',
      stops:['北京南','天津南','济南西','徐州东','南京南','苏州北','上海虹桥'],
      note:'金凤凰重联 · ATP 350 · 加停 3 站' },
    { id:'G101', name:'G101 · 各站停车', kind:'local', defaultTrain:'crh380bl',
      stops:null,
      note:'和谐号担当 · ATP 310 · 全线各站' },
    /* 沪宁段区间车：京沪高铁上 CRH2C 的唯一允许区间（南京南—上海虹桥）。
     * 从 K1025.9（南京南，含北京前导段 7.9km）始发，不跑京沪北段。 */
    { id:'G7001', name:'G7001 · 沪宁城际', kind:'semi', label:'沪宁城际 · 南京南→上海虹桥',
      defaultTrain:'crh2c', startKm:1025.9,
      stops:['南京南','镇江南','丹阳北','常州北','无锡东','苏州北','昆山南','上海虹桥'],
      note:'沪宁段区间车 · 南京南始发 · CRH2C 唯一允许区间（南京南—上海虹桥）' }
  ];

  /* ---------- 多始发站：北京 / 北京南 ----------
   * 北京站—北京南站经京沪线（永定门段）相连，约 7.9 km。
   * 京沪高铁正线起点为北京南；把「北京」作为前导枢纽站接到最前面，
   * 玩家即可从北京站或北京南站始发。原有站点里程整体后移 7.9 km，
   * totalKm 1318 → 1325.9。
   *
   * 比例核算：新增最短站间距 7.9 km（北京—北京南），
   * unitPerKm 由 30 提到 41 → 7.9 × 41 = 323.9 ≥ 320（规范硬下限）。 */
  const HEAD_OFFSET = 7.9;
  const HEAD_STATIONS = [
    { name:'北京', motif:'bjzhan', km:0, plat:8, tracks:16, kind:'terminal',
      style:'尽端式老站 · 8 台 16 线 · 京沪/京哈/京广跨线始发', terrain:'北京枢纽 · 内城东南角',
      approx:false }
  ];

  const DEF = {
    id: 'jinghu',
    name: '京沪高铁',
    sub: '北京 → 上海虹桥',
    code: 'JHH',
    enabled: true,
    totalKm: 1318,
    startKm: 0,
    direction: '下行 · 北京 → 上海虹桥',
    trainNo: 'G1',
    trainType: 'CR400AF · 8 辆短编组',
    theme: { accent:'#2b7fce', gold:'#f2bf4b', cyan:'#61d6e6' },
    spec: {
      maxSpeed: 350,
      control: 'CTCS-3',
      track: 'CRTSⅡ 型板式无砟轨道',
      trainNo: 'G1',
      train: 'CR400AF 复兴号 · ATP 350（10 款车型可切换）',
      unitPerKm: 41,
      geo: { lat0:39.90, lon0:116.42, lat1:31.19, lon1:121.32 }   // 北京 → 上海虹桥
    },
    stations: STATIONS,
    biomes: BIOMES,
    landmarks: LANDMARKS,
    segments: SEGMENTS,
    services: SERVICES,
    signals: {
      home: ['黄','绿','红','黄','月白'],
      block: ['绿','红','黄'],
      text: { G:'绿灯 · 前方≥3闭塞分区空闲', GY:'绿黄灯 · 前方2分区空闲', Y:'黄灯 · 前方1分区空闲', R:'红灯 · 禁止越过' }
    }
  };

  const LINE = SIM.shiftLineKm(DEF, HEAD_OFFSET, HEAD_STATIONS);

  /* 前导区地貌 / 区段 / 地标（必须加在 shift 之后，否则会被再平移一次） */
  LINE.biomes.unshift({
    from:0, to:7.9, id:'hub', name:'北京枢纽 · 京沪前导段',
    ground:'#78826c', field:['#8f9678','#9ba484','#7d8869'],
    leaf:['#42743a','#568940','#376a34'], mountain:'#728678',
    sky:'#8fbfe2', treeDensity:.5, houseDensity:1.5, hill:0, water:.1
  });
  LINE.segments.unshift({
    id:'bjhub', name:'北京枢纽 · 京沪前导段', from:0, to:7.9,
    opened:'2008-08-01', note:'北京—北京南 京沪线永定门段 · 限速 120 km/h（示意）'
  });
  LINE.landmarks.unshift({
    kind:'city', name:'北京 · 内城东南角楼', km:1.2, length:120,
    note:'北京站出站后沿内城南垣西南行（示意）', approx:true
  });

  SIM.registerLine(LINE);
})(window);
