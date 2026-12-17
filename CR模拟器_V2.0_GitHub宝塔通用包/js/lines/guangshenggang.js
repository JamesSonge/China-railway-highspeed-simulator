/* ==========================================================================
 * js/lines/guangshenggang.js — 广深港高铁（广州南 → 香港西九龙，141 km，7 站）
 * --------------------------------------------------------------------------
 * 京广纵的南延段，与京广高铁共用同一套引擎，只新增线路数据与地下段母题。
 *
 * 【已核实基线】
 *   全长 141 km，7 座车站，2018-09-23 全线开通；
 *   内地段（广州南—深圳北 102 km）350 km/h，2011-12-26 通车；
 *   福田段（益田路隧道）2015-12-30 通车，福田站为地下站；
 *   香港段（福田—西九龙 26 km）全地下，2018-09-23 通车，按 200 km/h 运营；
 *   途经广东省广州市、东莞市、深圳市与香港特别行政区。
 *   ⚠ 站台/股道数、站房面积取公开资料，标注 approx 的为视觉示意值。
 *   ⚠ 香港特别行政区表述统一为「中国香港」。
 *
 * 【本线两个专属机制】
 *   1) under:true 的地下站（福田 / 西九龙）—— 无雨棚、有顶盖、四周建筑包夹；
 *   2) underground 区段（108→141 km）—— 世界层自动铺隧道壳体，
 *      规则层自动生成 200 km/h 限速区，HUD 显示「地下区段」。
 * ========================================================================== */
(function (global) {
  const SIM = global.SIM = global.SIM || {};

  /* ---------- 站表 ----------
   * 里程：广州南 0 → 庆盛 22 → 虎门 41 → 光明城 67 →
   *       深圳北 102 → 福田 113 → 香港西九龙 141
   */
  const STATIONS = [
    { name:'广州南', km:0, plat:15, tracks:28, kind:'terminal', motif:'leaf',
      style:'15台28线 · 华南枢纽 · 岭南木棉母题', terrain:'珠三角 · 城市群', approx:true },
    { name:'庆盛', km:22, plat:2, tracks:4, kind:'small', motif:'boat',
      style:'2台4线 · 南沙水乡舟形屋面', terrain:'珠三角 · 沙湾水道', approx:true },
    { name:'虎门', km:41, plat:2, tracks:4, kind:'major', motif:'crenel',
      style:'2台4线 · 虎门炮台城垛母题 · 远眺虎门大桥', terrain:'珠三角 · 狮子洋东岸', approx:true },
    { name:'光明城', km:67, plat:2, tracks:4, kind:'small', motif:'fins',
      style:'2台4线 · 竖向百叶 · 生态光明', terrain:'莞深走廊 · 台地', approx:true },
    { name:'深圳北', km:102, plat:11, tracks:20, kind:'hub', motif:'wing',
      style:'11台20线 · 鹏城展翼 · 深圳主枢纽', terrain:'深圳 · 城市中心', approx:true },
    { name:'福田', km:113, plat:4, tracks:8, kind:'under', motif:'glass', under:true,
      style:'4台8线 · 地下三层 · CBD 下沉式站厅', terrain:'深圳 · 福田 CBD 地下', approx:true },
    { name:'香港西九龙', km:141, plat:6, tracks:12, kind:'terminal', motif:'wave', under:true, border:true,
      style:'地下四层 · 跨境口岸站 · 维港天际线 · 绿化屋顶', terrain:'中国香港 · 西九龙', approx:true }
  ];

  /* ---------- 地貌：水网 → 高密度城区 → 深港边界 ---------- */
  const BIOMES = [
    { from:0,   to:41,  id:'delta',   name:'珠江三角洲 · 水网与城区',
      ground:'#6f8a63', field:['#8fa860','#a3b171','#7a9a58','#b6bb7c'],
      leaf:['#3f7a3c','#548c44','#366c36'], mountain:'#6c8578',
      sky:'#8fc3e4', treeDensity:1.1, houseDensity:1.9, hill:0.1, water:0.9 },
    { from:41,  to:102, id:'dongshen', name:'莞深走廊 · 高密度城区',
      ground:'#77836a', field:['#94a264','#a6ae73','#7f9459'],
      leaf:['#42753c','#578b43','#386b35'], mountain:'#6b7f78',
      sky:'#93c1e2', treeDensity:1.3, houseDensity:2.6, hill:0.35, water:0.45 },
    { from:102, to:141, id:'shenzhenhk', name:'深港边界 · 维港门户',
      ground:'#74806c', field:['#8ea064','#a0ac74','#7b9159'],
      leaf:['#3f7339','#548741','#356a33'], mountain:'#687d76',
      sky:'#94c2e4', treeDensity:1.2, houseDensity:2.3, hill:0.6, water:0.55 }
  ];

  /* ---------- 地标 ----------
   * kind: bridge | cableBridge | tunnel | underwater | portal | city | river
   * limit: 可选，覆盖该地标默认限速（桥隧默认 250）
   */
  const LANDMARKS = [
    { kind:'bridge', name:'沙湾水道特大桥', km:10, length:220,
      note:'跨沙湾水道 · 连续梁（示意）', approx:true },
    { kind:'underwater', name:'狮子洋隧道', km:31, length:320, limit:250,
      note:'全长 10.8km · 下穿狮子洋 · 中国首座水下铁路隧道（长度真实，位置示意）', approx:true },
    { kind:'cableBridge', name:'虎门大桥 · 远眺', km:41, length:300,
      note:'珠江口悬索桥 · 与虎门站同框（示意）', approx:true },
    { kind:'city', name:'深圳 · 城市天际线', km:95, length:260,
      note:'超高层建筑群（示意）', approx:true },
    /* 洞口按真实位置放在深圳北站南端（K102.4），不再迁就分块边界 ——
       迁就会让洞口与地下段起点错位，观感上像「隧道从半空开始」。 */
    { kind:'portal', name:'地下段入口 · 益田路隧道', km:102.4, length:60,
      note:'深圳北站南端下钻 · 深圳北—西九龙 地下段 · 限速 200', approx:true },
    { kind:'tunnel', name:'益田路隧道', km:106, length:400, limit:200,
      note:'深圳北—福田 城市地下隧道（示意）', approx:true }
  ];

  /* ---------- 地下区段：世界层铺隧道壳，规则层生成限速区 ----------
   * 福田（113）与西九龙（141）均在此区间内；108 为洞口位置。
   */
  /* 实际地下段起于 108km（益田路隧道口）；此处取 110km 以对齐 10km 场景分块，
   * 否则洞口会落在未铺壳体的一块里，出现「悬空门框」。 */
  /* 地下区段：出深圳北站（K102）后即下钻，经福田地下站（K113）、
   * 深圳河、香港段（全地下）至西九龙（K141）。
   * 区间要覆盖到末站，否则 K141 前会露出地面段 —— 那正是「地下段悬空」的观感来源。
   * 世界层据此铺隧道壳（马蹄形断面 + 环形衬砌 + 洞内灯带），规则层生成限速区。 */
  const UNDERGROUND = [
    { from:102.4, to:141, limit:200, name:'深圳北—西九龙 地下段',
      note:'益田路隧道 + 深圳河底 + 香港段 26km 全地下' }
  ];

  /* ---------- 区段 ---------- */
  const SEGMENTS = [
    { id:'neidi',  name:'内地段', from:0,   to:102, opened:'2011-12-26',
      note:'广州南—深圳北 102km · 350km/h · 6 站（含庆盛/虎门/光明城）' },
    { id:'futian', name:'福田段', from:102, to:113, opened:'2015-12-30',
      note:'益田路隧道 · 福田地下站 · 全线进入地下' },
    { id:'hk',     name:'香港段', from:113, to:141, opened:'2018-09-23',
      note:'26km 全地下 · 200km/h · 跨境口岸（中国香港）' }
  ];

  /* ---------- 本线车次（覆盖 fleet.js 的京广车次表） ---------- */
  const SERVICES = [
    { id:'G6501', name:'G6501 · 各站停车', kind:'local', defaultTrain:'cr400afz',
      stops:['广州南','庆盛','虎门','光明城','深圳北','福田','香港西九龙'],
      note:'CR400AF-Z 担当 · 7 站全停 · 350/200 分段' },
    { id:'G6503', name:'G6503 · 大站快车', kind:'semi', defaultTrain:'cr400af',
      stops:['广州南','虎门','深圳北','香港西九龙'],
      note:'CR400AF 担当 · 停 4 站' },
    { id:'G6505', name:'G6505 · 直通快车', kind:'express', defaultTrain:'cr400bfa',
      stops:['广州南','深圳北','香港西九龙'],
      note:'CR400BF-A 长编担当 · 停 3 站 · 广深 33 分钟' }
  ];

  SIM.registerLine({
    id: 'guangshenggang',
    name: '广深港高铁',
    sub: '广州南 → 香港西九龙',
    code: 'GSG',
    enabled: true,
    totalKm: 141,
    startKm: 0,
    direction: '下行 · 广州南 → 香港西九龙',
    trainNo: 'G6501',
    trainType: 'CR400AF-Z · 8 辆智能配置',
    theme: { accent:'#d8443e', gold:'#f2bf4b', cyan:'#63d9dd' },
    spec: {
      maxSpeed: 350,
      control: 'CTCS-3（内地段）· 香港段信号切换',
      track: 'CRTSⅠ 型双块式无砟轨道 · 地下段整体道床',
      trainNo: 'G6501',
      train: 'CR400AF-Z · ATP 350（10 款车型可切换）',
      geo: { lat0:23.00, lon0:113.27, lat1:22.30, lon1:114.16 }   // 广州南 → 香港西九龙
    },
    stations: STATIONS,
    biomes: BIOMES,
    landmarks: LANDMARKS,
    underground: UNDERGROUND,
    segments: SEGMENTS,
    services: SERVICES,
    signals: {
      home: ['黄','绿','红','黄','月白'],
      block: ['绿','红','黄'],
      text: { G:'绿灯 · 前方≥3闭塞分区空闲', GY:'绿黄灯 · 前方2分区空闲', Y:'黄灯 · 前方1分区空闲', R:'红灯 · 禁止越过' }
    }
  });
})(window);
