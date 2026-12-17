/* ==========================================================================
 * js/lines/jingguang.js — 京广高铁（北京西 → 广州南，2291 km，39 站）
 * --------------------------------------------------------------------------
 * 【统一 K 标】全线以北京西 K0 → 广州南 K2291 的「游戏化示意公里标」排列。
 *   原三段里程基准互不兼容，此处统一映射，并在注释中保留原始数据：
 *   · 京郑段（旧 01）局部里程 0→693（郑州东=0、北京西=693，1km=12 世界单位）
 *     映射：k = 686 × (693 − 旧km) / 693
 *   · 郑武段（旧 02）为北京丰台起算的计价里程 K1222→K686，直接沿用
 *   · 武广段（旧主项目）只有「衡山西→广州南 42.6km」短区间，本次按
 *     武广客专公开站间里程（武汉站 0 → 广州南 1069）补齐：k = 1222 + 段内里程
 *   站点顺序、站台/股道数量、桥隧参数、接触网参数取公开资料；站房体量、
 *   隧道与村落的具体位置为视觉示意，均标注 approx:true。
 *
 * 【已核实、保留的关键数据】
 *   京广高铁（京郑段）约 693 km；石家庄 13 台 30 线、北京西 10 台 20 线
 *   （《铁路客站站城融合发展规划设计指南》2024 表 5.2.3-1，及北京局公开站况）；
 *   郑州东 16 台 32 线 / 站房约 15 万㎡ / 最高 52.3m /「城市之门」；
 *   武汉 11 台 20 线 / 11.5 万㎡ /「千年鹤归」九片重檐 / 60m 穹顶；
 *   郑武段计价里程 536 km、正线 482.7 km、2012-09-28 通车、9 站、
 *   桥梁 127 座、隧道 38 座、桥隧比 81%、CTCS-3、CRTSⅡ 型板式无砟轨道；
 *   天兴洲长江大桥：正桥 4657.1m、主跨 504m、塔高 188.5m、
 *   每塔两侧 3×16 根斜拉索（全桥 192 根）、最长索 271.9m、
 *   上层 6 车道 / 下层 4 线铁路、客专 250km/h 动力仿真；
 *   木兰隧道 4745m、黄龙寺隧道 8715m（鄂豫交界大别山）；
 *   接触网 AC 25kV/50Hz（实际 27.5kV）、AT 供电、全补偿链形悬挂、
 *   接触线 5300mm / 最低 ≥5150mm / 结构高度 1.6m / 跨距 50~55m /
 *   侧面限界 ≥3.0m；轨距 1435mm、正线线间距 5.0m；
 *   四显示自动闭塞：绿≥3 分区、绿黄 2 分区、黄 1 分区、红禁止越过；
 *   进站 5 灯位（黄绿红黄月白）、区间机构（绿红黄）。
 * ========================================================================== */
(function (global) {
  const SIM = global.SIM = global.SIM || {};

  /* ---------- 站表 ---------- */
  // kind: terminal 起终点 / hub 枢纽大站 / major 大站 / small 一般站 / yard 越行站
  const STATIONS = [
    // —— 京郑段 K0 → K686（原 01 段，按统一 K 标换算）——
    { name:'北京西', motif:'gate',   km:0,    plat:10, tracks:20, kind:'terminal', style:'端头跨线站房 · 10台20线', terrain:'华北平原 · 京畿', approx:false },
    { name:'涿州东', motif:'wing',   km:61,   plat:2,  tracks:4,  kind:'small',    style:'线侧下式站房',           terrain:'华北平原 · 麦田', approx:true },
    { name:'高碑店东', motif:'fins', km:81,   plat:2,  tracks:4,  kind:'small',    style:'线侧下式站房',           terrain:'华北平原 · 麦田', approx:true },
    { name:'保定东', motif:'portal',   km:138,  plat:2,  tracks:4,  kind:'small',    style:'线侧下式站房',           terrain:'华北平原 · 麦田', approx:true },
    { name:'定州东', motif:'tile',   km:178,  plat:2,  tracks:4,  kind:'small',    style:'线侧下式站房',           terrain:'华北平原 · 麦田', approx:true },
    { name:'正定机场', motif:'classic', km:218,  plat:2,  tracks:4,  kind:'small',    style:'空铁联运站 · 彩蛋：抬头找飞机', terrain:'华北平原 · 机场净空区', approx:true },
    { name:'石家庄', motif:'arch7',   km:280,  plat:13, tracks:30, kind:'hub',      style:'13台30线 · 站房钟楼',     terrain:'华北平原 · 省会枢纽', approx:false },
    { name:'高邑西', motif:'wing',   km:331,  plat:2,  tracks:4,  kind:'small',    style:'线侧下式站房',           terrain:'华北平原 · 麦田', approx:true },
    { name:'邢台东', motif:'eave',   km:386,  plat:2,  tracks:4,  kind:'small',    style:'线侧下式站房',           terrain:'华北平原 · 麦田', approx:true },
    { name:'邯郸东', motif:'wall',   km:441,  plat:2,  tracks:4,  kind:'small',    style:'线侧下式站房',           terrain:'华北平原 · 麦田', approx:true },
    { name:'安阳东', motif:'ding',   km:495,  plat:2,  tracks:4,  kind:'small',    style:'线侧下式站房',           terrain:'华北平原 · 殷墟', approx:true },
    { name:'鹤壁东', motif:'feather',   km:545,  plat:2,  tracks:4,  kind:'small',    style:'线侧下式站房',           terrain:'华北平原 · 麦田', approx:true },
    { name:'新乡东', motif:'glass',   km:604,  plat:2,  tracks:4,  kind:'small',    style:'线侧下式站房',           terrain:'黄河冲积平原', approx:true },

    // —— 郑武段 K686 → K1222（原 02 段，计价里程）——
    { name:'郑州东', motif:'ding',   km:686,  plat:16, tracks:32, kind:'hub',      style:'16台32线 ·「城市之门」青铜鼎 · 最高52.3m', terrain:'黄河冲积平原', approx:false },
    { name:'许昌东', motif:'ding',   km:777,  plat:2,  tracks:5,  kind:'small',    style:'「时代新风，鼎立中原」鼎器高台大屋顶', terrain:'黄淮平原 · 曹魏故都', approx:false },
    { name:'漯河西', motif:'wave',   km:841,  plat:2,  tracks:6,  kind:'small',    style:'字圣许慎《说文解字》文化 · 站房15645㎡', terrain:'黄淮平原 · 沙澧河', approx:false },
    { name:'驻马店西', motif:'vessel', km:905,  plat:2,  tracks:6,  kind:'small',    style:'「天下之中，中原之樽」樽形 · 站房13986㎡', terrain:'黄淮平原 · 驿站', approx:false },
    { name:'明港东', motif:'vessel',   km:973,  plat:2,  tracks:4,  kind:'small',    style:'「珠围翠绕，中原之樽」· 高16.9m', terrain:'淮河南岸 · 丘陵', approx:false },
    { name:'信阳东', motif:'stone',   km:1023, plat:3,  tracks:7,  kind:'major',    style:'3台7线 · 茶都层叠屋面 · 站房15979㎡', terrain:'大别山北麓 · 豫南', approx:false },
    { name:'孝感北', motif:'wing',   km:1096, plat:2,  tracks:6,  kind:'small',    style:'2台6线 · 站房1.2万㎡ · 湖北大悟', terrain:'鄂北岗地 · 大悟', approx:false },
    { name:'横店东', motif:'plain',   km:1199, plat:0,  tracks:8,  kind:'yard',     style:'五等越行站 · 8股道 · 不办客运 · 与宁蓉线交汇', terrain:'江汉平原 · 黄陂', approx:false },
    { name:'武汉', motif:'crane', km:1222, plat:11, tracks:20, kind:'hub',      style:'11台20线 ·「千年鹤归」九片重檐 · 60m穹顶', terrain:'江汉平原 · 杨春湖畔', approx:false },

    // —— 武广段 K1222 → K2291（站间里程取武广客专公开里程）——
    { name:'乌龙泉东', motif:'plain', km:1270, plat:0,  tracks:4,  kind:'yard',     style:'越行站 · 不办客运',       terrain:'江汉平原 · 水网', approx:true },
    { name:'咸宁北', motif:'que',   km:1307, plat:2,  tracks:4,  kind:'small',    style:'线侧下式站房 · 桂花之乡', terrain:'鄂南丘陵 · 稻田', approx:true },
    { name:'赤壁北', motif:'ship',   km:1350, plat:2,  tracks:4,  kind:'small',    style:'线侧下式站房',           terrain:'鄂南丘陵 · 稻田', approx:true },
    { name:'岳阳东', motif:'plain',   km:1437, plat:3,  tracks:7,  kind:'major',    style:'洞庭湖畔 · 3台7线',      terrain:'洞庭湖平原 · 水网', approx:true },
    { name:'汨罗东', motif:'boat',   km:1507, plat:2,  tracks:4,  kind:'small',    style:'线侧下式站房',           terrain:'洞庭湖平原 · 稻田', approx:true },
    { name:'长沙南', motif:'wave',   km:1584, plat:13, tracks:28, kind:'hub',      style:'13台28线 · 沪昆/长昆枢纽', terrain:'湘江平原 · 省会枢纽', approx:true },
    { name:'株洲西', motif:'beam',   km:1636, plat:3,  tracks:7,  kind:'major',    style:'湘江之滨 · 3台7线',      terrain:'湘中丘陵', approx:true },
    { name:'衡山西', motif:'wing',   km:1720, plat:2,  tracks:4,  kind:'small',    style:'2台4线 · 无柱雨棚树状柱 · 蓝本取景站', terrain:'南岳衡山 · 丘陵', approx:false },
    { name:'衡阳东', motif:'eave3',   km:1761, plat:3,  tracks:7,  kind:'major',    style:'3台7线 · 湘南枢纽',      terrain:'湘南丘陵', approx:true },
    { name:'耒阳西', motif:'scroll',   km:1816, plat:2,  tracks:4,  kind:'small',    style:'线侧下式站房',           terrain:'湘南丘陵 · 稻田', approx:true },
    { name:'郴州西', motif:'crenel',   km:1914, plat:2,  tracks:6,  kind:'small',    style:'2台6线 · 南岭北麓',      terrain:'南岭北麓 · 山地', approx:true },
    { name:'乐昌东', motif:'plain',   km:2020, plat:2,  tracks:4,  kind:'small',    style:'线侧下式站房 · 大瑶山南', terrain:'南岭山地 · 峡谷', approx:true },
    { name:'韶关', motif:'gate',     km:2064, plat:2,  tracks:6,  kind:'major',    style:'2台6线 · 粤北门户',      terrain:'南岭山地 · 北江', approx:true },
    { name:'英德西', motif:'plain',   km:2151, plat:2,  tracks:4,  kind:'small',    style:'线侧下式站房',           terrain:'粤北丘陵 · 喀斯特', approx:true },
    { name:'清远', motif:'wing',     km:2208, plat:2,  tracks:4,  kind:'small',    style:'线侧下式站房 · 北江',    terrain:'珠三角北缘 · 水网', approx:true },
    { name:'广州北', motif:'plain',   km:2244, plat:4,  tracks:8,  kind:'major',    style:'4台8线 · 花都枢纽',      terrain:'珠三角 · 城市群', approx:true },
    { name:'广州南', motif:'leaf',   km:2291, plat:15, tracks:28, kind:'terminal',  style:'15台28线 · 华南最大枢纽 · 终点站', terrain:'珠三角 · 城市群', approx:true }
  ];

  /* ---------- 地貌分区（决定景物配色与生成权重） ---------- */
  const BIOMES = [
    { from:0,    to:686,  id:'north',    name:'华北平原 · 麦田',
      ground:'#8b9a63', field:['#b5a45c','#9fae63','#87985a','#c2b072'], leaf:['#4d7a3c','#5f8a42','#3f6c36'], mountain:'#7d8f86', sky:'#8fbde2', treeDensity:1.0, houseDensity:0.8, hill:0, water:0 },
    { from:686,  to:1000, id:'huai',     name:'黄淮冲洪积平原 · 农田村落',
      ground:'#81965e', field:['#9cab5d','#b8ad68','#7e9a55','#c0b47a'], leaf:['#47763a','#58883f','#3a6934'], mountain:'#778c80', sky:'#92c1e4', treeDensity:1.1, houseDensity:1.1, hill:0, water:0.25 },
    { from:1000, to:1222, id:'dabie',    name:'鄂豫交界 · 大别山低山丘陵',
      ground:'#6e8a58', field:['#8fa154','#a6ad64','#738e4c'], leaf:['#3c6b34','#4e7c3a','#346033'], mountain:'#6d8571', sky:'#8fb9dd', treeDensity:1.5, houseDensity:0.5, hill:1.0, water:0.35 },
    { from:1222, to:1700, id:'jiangnan', name:'江南丘陵 · 稻田水网',
      ground:'#6f9259', field:['#8fae5e','#a8bb71','#6f9b5a','#b7c179'], leaf:['#3f7439','#548a41','#356833'], mountain:'#6a8379', sky:'#8cc0e6', treeDensity:1.4, houseDensity:0.9, hill:0.7, water:0.85 },
    { from:1700, to:2100, id:'nanling',  name:'南岭山地 · 桥隧群',
      ground:'#637f52', field:['#849b55','#9aaa63','#6e8a4e'], leaf:['#37652f','#4a7837','#2f5c2d'], mountain:'#647e72', sky:'#8cb9df', treeDensity:1.8, houseDensity:0.4, hill:1.6, water:0.5 },
    { from:2100, to:2291, id:'delta',    name:'珠三角 · 城市群',
      ground:'#7a8c68', field:['#94a564','#a9b374','#7f9a5c'], leaf:['#42743a','#568940','#376a34'], mountain:'#6f857c', sky:'#90bfe0', treeDensity:0.8, houseDensity:1.8, hill:0.5, water:0.7 }
  ];

  /* ---------- 线路地标（桥 / 隧 / 彩蛋） ----------
   * kind: bridge | cableBridge | tunnel | underground | airport | river | city
   * 长度单位为「视觉世界单位」，按真实参数艺术化缩放，非测绘数据。
   */
  const LANDMARKS = [
    { kind:'bridge', name:'黄河特大桥', km:660, length:260, note:'跨黄河主河槽 · 连续梁（示意）', approx:true },
    { kind:'tunnel', name:'木兰隧道', km:1108, length:180, note:'全长 4745m · 大别山低山丘陵（长度真实，位置示意）', approx:true },
    { kind:'tunnel', name:'黄龙寺隧道', km:1132, length:230, note:'全长 8715m · 鄂豫交界（长度真实，位置示意）', approx:true },
    { kind:'airport', name:'正定机场 · 抬头找飞机', km:218, length:160, note:'空铁联运彩蛋（原 01 段保留）', approx:true },
    { kind:'cableBridge', name:'武汉天兴洲长江大桥', km:1212, length:340,
      note:'正桥 4657.1m · 主跨 504m · 塔高 188.5m · 192 根斜拉索 · 6车道/4线铁路', approx:true },
    { kind:'river', name:'湘江特大桥', km:1596, length:150, note:'跨湘江（示意）', approx:true },
    { kind:'bridge', name:'大瑶山隧道群 · 高架', km:1960, length:280, note:'南岭桥隧群（示意）', approx:true },
    { kind:'river', name:'北江特大桥', km:2190, length:160, note:'跨北江（示意）', approx:true },
    { kind:'city', name:'广州南 · 枢纽咽喉', km:2275, length:220, note:'道岔区与城市天际线（示意）', approx:true }
  ];

  /* ---------- 区段 ---------- */
  const SEGMENTS = [
    { id:'jingzheng', name:'京郑段', from:0,    to:686,  opened:'2012-12-26', note:'约 693km · 华北平原 · 无大江大河' },
    { id:'zhengwu',   name:'郑武段', from:686,  to:1222, opened:'2012-09-28', note:'计价 536km / 正线 482.7km · 127桥 38隧 · 桥隧比81%' },
    { id:'wuguang',   name:'武广段', from:1222, to:2291, opened:'2009-12-26', note:'运价里程 1069km · 18站 · 350km/h 高标运行' }
  ];

  /* ---------- 多始发站：北京 / 北京西 ----------
   * 北京站与北京西站之间通过北京枢纽地下直径线相连（约 9.0 km，双线电气化，限速 160）。
   * 京广高铁正线起点为北京西；把「北京」作为前导枢纽站接到最前面，
   * 玩家即可从北京站或北京西站始发。原有站点里程整体后移 9.0 km，
   * totalKm 2291 → 2300，与「北京站—广州南」的客运里程口径一致（约 2300 km）。
   *
   * 比例核算：新增最短站间距 9.0 km（北京—北京西），
   * unitPerKm 由 30 提到 36 → 9.0 × 36 = 324 ≥ 320（规范硬下限）。
   * unitPerKm 变大不影响车速观感（世界位移 = km/s × unitPerKm，比例不变）。 */
  const HEAD_OFFSET = 9.0;
  /* 只补「北京」一个前导站：原 STATIONS 的首站北京西(K0) 会被 shift 到 K9.0，
     正好落在直径线另一端，不需要重复声明。 */
  const HEAD_STATIONS = [
    { name:'北京', motif:'bjzhan', km:0, plat:8, tracks:16, kind:'terminal',
      style:'尽端式老站 · 8 台 16 线 · 京沪/京哈/京广跨线始发', terrain:'北京枢纽 · 内城东南角',
      approx:false }
  ];

  const DEF = {
    id: 'jingguang',
    name: '京广高铁',
    sub: '北京 → 广州南',
    code: 'JGG',
    enabled: true,
    totalKm: 2291,
    startKm: 0,
    direction: '下行 · 北京 → 广州南',
    trainNo: 'G1024',
    trainType: 'CR400AF · 8 辆短编组',
    theme: { accent:'#e8443f', gold:'#f2bf4b', cyan:'#61d6e6' },
    spec: {
      trainNo:'G1024',
      train:'CR400AF · ATP 350（10 款车型可切换）',
      track:'CRTSⅡ 型板式无砟轨道',
      unitPerKm: 36,
      geo:{ lat0:39.90, lon0:116.42, lat1:22.99, lon1:113.27 }   // 北京 → 广州南
    },
    stations: STATIONS,
    biomes: BIOMES,
    landmarks: LANDMARKS,
    segments: SEGMENTS,
    /* 信号：四显示自动闭塞（真实灯位规则，密度为示意） */
    signals: {
      home: ['黄','绿','红','黄','月白'],
      block: ['绿','红','黄'],
      text: { G:'绿灯 · 前方≥3闭塞分区空闲', GY:'绿黄灯 · 前方2分区空闲', Y:'黄灯 · 前方1分区空闲', R:'红灯 · 禁止越过' }
    }
  };

  const LINE = SIM.shiftLineKm(DEF, HEAD_OFFSET, HEAD_STATIONS);

  /* 前导区（北京 → 北京西）补一段枢纽地貌 / 区段 / 地标，
     否则 0..9 km 会落在原有第一段地貌的区间之外（区间断裂）。
     注意：这些必须加在 shift **之后**，否则会被再平移一次。 */
  LINE.biomes.unshift({
    from:0, to:9.0, id:'hub', name:'北京枢纽 · 地下直径线',
    ground:'#6f7a74', field:['#8a9480','#9aa48c','#7b8672'],
    leaf:['#3f6b3a','#4f7a44','#35602f'], mountain:'#6d7b74',
    sky:'#8fbfe2', treeDensity:.4, houseDensity:1.4, hill:0, water:.1
  });
  LINE.segments.unshift({
    id:'bjhub', name:'北京枢纽 · 直径线前导段', from:0, to:9.0,
    opened:'2015-12-28', note:'北京—北京西 地下直径线 · 限速 160 km/h（示意）'
  });
  LINE.landmarks.unshift({
    kind:'tunnel', name:'北京地下直径线', km:2.0, length:200, limit:160,
    note:'北京站—北京西站 城市地下直径线 · 双线隧道（示意）', approx:true
  });
  /* 直径线区间走地下（世界层会自动铺隧道壳并生成限速区） */
  LINE.underground.unshift({ from:0.5, to:9.0, limit:160, name:'北京地下直径线' });

  SIM.registerLine(LINE);
})(window);
