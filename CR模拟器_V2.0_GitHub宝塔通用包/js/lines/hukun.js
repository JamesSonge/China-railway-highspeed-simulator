/* ==========================================================================
 * js/lines/hukun.js — 沪昆高铁（上海虹桥 → 昆明南）
 * --------------------------------------------------------------------------
 * 【交付边界】本文件只调 SIM.registerLine 与两个母题扩展点，不改引擎。
 *
 * 【里程口径】本工程只采用一个口径：运营分段里程合计
 *   沪杭 159 + 杭长 924 + 长昆 1169 = 2252 km。
 *   本文件 K0 = 上海虹桥、K159 = 杭州东、K1083 = 长沙南、K2252 = 昆明南。
 *   公开资料另有 2266 km 口径（早期规划/线路长度），与运营里程差 14 km；
 *   本工程不在两个数字间换算，避免「一条线两个全长」。详见
 *   docs/研究_沪昆车站.md 第 1 节「里程口径与站数口径」。
 *
 * 【已核实基线】
 *   上海虹桥—昆明南，途经沪、浙、赣、湘、贵、滇 6 省市；
 *   全线办理客运车站 54 座（另有 52 / 55 座口径，差异见研究文档）。
 *   沪杭段 2010-10-26 通车（310 km/h）；杭长段 2014-12-10 通车（350 km/h）；
 *   长昆段 2016-12-28 全线贯通（300 km/h）。
 *   贵安站目前主要办理贵阳环线列车，本线按「建成缓开」处理（noService）。
 *
 * 【本线专属机制】
 *   1) atpSegments：0–159 = 310，159–1083 = 350，1083–2252 = 300。
 *      atpWarnKm=20，让 350→300 在长沙南前有可感知的预告与制动过程。
 *   2) 桥隧限速：钱塘江新桥、金华江、赣江、湘江、资江、北盘江大桥与
 *      雪峰山一号、大独山、壁板坡隧道由 landmarks 自动生成 250 限速区；
 *      地标 length 为世界单位（1 km ≈ 36 单位），真实长度写在 note。
 *   3) junctions：上海虹桥、春申线路所（上海南联络线/金山铁路）、杭州东、
 *      金华、上饶、南昌西、长沙南、怀化南、贵阳北、昆明南。
 *      春申线路所同时是春申联络线（js/lines/jinshan.js）的分岔点。
 *      字段名用 lines[]：引擎（app.js / hud.js）读 jn.lines 展示接入线路；
 *      docs/合并规范.md 第 4.3 节写作 to[]，以引擎实际字段为准。
 *   4) 母题：54 站各自注册专属母题（SIM.MOTIF_EXT），名称全部带 hk_ 前缀，
 *      站站不同、相邻不重复；重点站按公开站房设计意向映射（非建筑复原）。
 *      母题扩展统一为单参数 ctx（见 4.4 节历史坑）。
 *
 * 【与春申联络线的关系】
 *   沪昆正线 K14 的春申线路所引出上海南联络线（7.99 km，160 km/h），
 *   在上海南接入金山铁路（上海南—金山卫 56.4 km）。单走廊引擎不能在同一
 *   条线里表现「折角进上海南再折返」，因此另注册 jinshan 线，按
 *   上海虹桥 → 春申线路所 → 上海南 → 金山卫 的线性里程展开。
 * ========================================================================== */
(function (global) {
  const SIM = global.SIM = global.SIM || {};

  /* ---------- 站表 ----------
   * 里程按运营分段累加；站台/股道取公开资料，approx:true 表示视觉示意值。
   * motif 全部为本线专属母题（hk_*），文件末尾逐一注册。
   */
  const STATIONS = [
    /* —— 沪杭段 K0 → K159（2010-10-26 · 310 km/h）—— */
    { name:'上海虹桥', km:0, plat:16, tracks:30, kind:'terminal', motif:'hk_shanghaihongqiao',
      style:'16台30线 · 虹桥综合枢纽 · 巨型钢结构与玻璃幕墙', terrain:'长江三角洲水网 · 上海', approx:false },
    { name:'上海松江', km:31, plat:9, tracks:23, kind:'hub', motif:'hk_shanghaisongjiang',
      style:'9台23线 · 沪苏湖/沪昆交汇 · 玉兰花瓣屋面（原松江南）', terrain:'松江新城 · 黄浦江上游', approx:true },
    { name:'金山北', km:48, plat:2, tracks:4, kind:'small', motif:'hk_jinshanbei',
      style:'线侧下式站房 · 杭州湾海韵波浪檐口 · 2台4线', terrain:'杭州湾北岸 · 金山', approx:true },
    { name:'嘉善南', km:67, plat:2, tracks:4, kind:'small', motif:'hk_jiashannan',
      style:'江南水乡双坡瓦顶 · 马头墙 · 2台4线', terrain:'杭嘉湖平原 · 嘉善', approx:true },
    { name:'嘉兴南', km:84, plat:4, tracks:10, kind:'major', motif:'hk_jiaxingnan',
      style:'南湖红船母题 · 4台10线', terrain:'杭嘉湖平原 · 嘉兴', approx:true },
    { name:'桐乡', km:112, plat:2, tracks:4, kind:'small', motif:'hk_tongxiang',
      style:'梧桐竖向格栅 · 2台4线', terrain:'杭嘉湖平原 · 桐乡', approx:true },
    { name:'海宁西', km:133, plat:2, tracks:4, kind:'small', motif:'hk_hainingxi',
      style:'钱塘潮卷轴屋面 · 2台4线', terrain:'钱塘江北岸 · 海宁', approx:true },
    { name:'临平南', km:144, plat:2, tracks:4, kind:'small', motif:'hk_linpingnan',
      style:'江南重檐 · 2台4线（原余杭站）', terrain:'杭州东北 · 临平', approx:true },
    { name:'杭州东', km:159, plat:15, tracks:28, kind:'hub', motif:'hk_hangzhoudong',
      style:'15台28线 · 钱塘潮九叠屋面 · 华东最大枢纽之一', terrain:'钱塘江冲积平原 · 杭州', approx:false },
    { name:'杭州南', km:175, plat:7, tracks:16, kind:'major', motif:'hk_hangzhounan',
      style:'7台16线 · 现代门框立面（2013 改建）', terrain:'萧绍平原 · 杭州', approx:true },

    /* —— 杭长段 K159 → K1083（2014-12-10 · 350 km/h）—— */
    { name:'诸暨', km:225, plat:2, tracks:4, kind:'small', motif:'hk_zhuji',
      style:'西施故里 · 古典檐口 · 2台4线', terrain:'浙东丘陵 · 诸暨', approx:true },
    { name:'义乌', km:268, plat:5, tracks:11, kind:'major', motif:'hk_yiwu',
      style:'世界商都 · 商贸之门 · 5台11线', terrain:'浙中盆地 · 义乌', approx:true },
    { name:'金华', km:320, plat:6, tracks:15, kind:'major', motif:'hk_jinhua',
      style:'婺州窑樽形 · 6台15线', terrain:'金衢盆地 · 金华', approx:true },
    { name:'龙游', km:369, plat:2, tracks:4, kind:'small', motif:'hk_longyou',
      style:'龙游石窟 · 浅灰石缝 · 2台4线', terrain:'金衢盆地 · 龙游', approx:true },
    { name:'衢州', km:398, plat:4, tracks:9, kind:'major', motif:'hk_quzhou',
      style:'南孔圣地 · 汉阙双阙 · 4台9线', terrain:'金衢盆地 · 衢州', approx:true },
    { name:'江山', km:428, plat:2, tracks:4, kind:'small', motif:'hk_jiangshan',
      style:'江郎山三爿石 · 石柱立面 · 2台4线', terrain:'浙闽赣边界 · 江山', approx:true },
    { name:'玉山南', km:466, plat:2, tracks:4, kind:'small', motif:'hk_yushannan',
      style:'赣东北民居双坡顶 · 2台4线', terrain:'信江上游 · 玉山', approx:true },
    { name:'上饶', km:500, plat:6, tracks:15, kind:'major', motif:'hk_shangrao',
      style:'三清山展翼屋面 · 6台15线 · 合福交汇', terrain:'信江平原 · 上饶', approx:true },
    { name:'弋阳', km:560, plat:2, tracks:4, kind:'small', motif:'hk_yiyang',
      style:'龟峰丹霞石缝 · 2台4线', terrain:'信江中游 · 弋阳', approx:true },
    { name:'鹰潭北', km:601, plat:2, tracks:4, kind:'small', motif:'hk_yingtanbei',
      style:'龙虎山道教鼎形 · 2台4线', terrain:'信江盆地 · 鹰潭', approx:true },
    { name:'抚州东', km:644, plat:2, tracks:4, kind:'small', motif:'hk_fuzhoudong',
      style:'临川才子 · 书院檐口 · 2台4线', terrain:'抚河平原 · 抚州', approx:true },
    { name:'进贤南', km:683, plat:2, tracks:4, kind:'small', motif:'hk_jinxiannan',
      style:'军山湖水乡门框 · 2台4线', terrain:'鄱阳湖平原 · 进贤', approx:true },
    { name:'南昌西', km:741, plat:12, tracks:26, kind:'hub', motif:'hk_nanchangxi',
      style:'12台26线 · 滕王阁重檐 · 赣江枢纽', terrain:'赣江冲积平原 · 南昌', approx:false },
    { name:'高安', km:788, plat:2, tracks:4, kind:'small', motif:'hk_gaoan',
      style:'元青花瓷乡 · 双坡瓦顶 · 2台4线', terrain:'锦江平原 · 高安', approx:true },
    { name:'新余北', km:868, plat:2, tracks:4, kind:'small', motif:'hk_xinyubei',
      style:'仙女湖竖向格栅 · 2台4线', terrain:'赣西丘陵 · 新余', approx:true },
    { name:'宜春', km:917, plat:4, tracks:10, kind:'major', motif:'hk_yichun',
      style:'月亮之都 · 展翼屋面 · 4台10线', terrain:'赣西丘陵 · 宜春', approx:true },
    { name:'萍乡北', km:978, plat:2, tracks:4, kind:'small', motif:'hk_pingxiangbei',
      style:'安源窑樽形 · 2台4线', terrain:'湘赣边界 · 萍乡', approx:true },
    { name:'醴陵东', km:1007, plat:2, tracks:4, kind:'small', motif:'hk_lilingdong',
      style:'瓷城花炮 · 门洞立面 · 2台4线', terrain:'湘东丘陵 · 醴陵', approx:true },
    { name:'长沙南', km:1083, plat:13, tracks:28, kind:'hub', motif:'hk_changshanan',
      style:'13台28线 · 湘江红色波浪 · 京广十字枢纽', terrain:'湘江冲积平原 · 长沙', approx:false },
    { name:'湘潭北', km:1109, plat:2, tracks:4, kind:'small', motif:'hk_xiangtanbei',
      style:'莲城古典檐口 · 2台4线', terrain:'湘江两岸 · 湘潭', approx:true },
    { name:'韶山南', km:1149, plat:2, tracks:4, kind:'small', motif:'hk_shaoshannan',
      style:'红色圣地 · 五角星与红旗 · 2台4线', terrain:'湘中丘陵 · 韶山', approx:true },
    { name:'娄底南', km:1208, plat:4, tracks:9, kind:'major', motif:'hk_loudinan',
      style:'梅山石构 · 4台9线', terrain:'湘中丘陵 · 娄底', approx:true },
    { name:'邵阳北', km:1260, plat:2, tracks:4, kind:'small', motif:'hk_shaoyangbei',
      style:'崀山之门 · 2台4线', terrain:'湘西南丘陵 · 邵阳', approx:true },
    { name:'新化南', km:1297, plat:2, tracks:4, kind:'small', motif:'hk_xinhuannan',
      style:'紫鹊界梯田 · 阶梯屋面 · 2台4线', terrain:'雪峰山东麓 · 新化', approx:true },
    { name:'溆浦南', km:1354, plat:2, tracks:4, kind:'small', motif:'hk_xupunan',
      style:'屈原故里 · 龙舟檐口 · 2台4线', terrain:'雪峰山腹地 · 溆浦', approx:true },
    { name:'怀化南', km:1415, plat:5, tracks:11, kind:'major', motif:'hk_huaihuanan',
      style:'侗寨鼓楼重檐 · 5台11线 · 张吉怀交汇', terrain:'沅水谷地 · 怀化', approx:true },

    /* —— 长昆段 K1083 → K2252（2016-12-28 · 300 km/h）—— */
    { name:'芷江', km:1449, plat:2, tracks:4, kind:'small', motif:'hk_zhijiang',
      style:'受降纪念坊 · 三拱门 · 2台4线', terrain:'舞水河谷 · 芷江', approx:true },
    { name:'新晃西', km:1503, plat:2, tracks:4, kind:'small', motif:'hk_xinhuangxi',
      style:'夜郎故地 · 层叠叶形 · 2台4线', terrain:'湘黔边界 · 新晃', approx:true },
    { name:'铜仁南', km:1522, plat:2, tracks:4, kind:'small', motif:'hk_tongrennan',
      style:'梵净山蘑菇石 · 展翼 · 2台4线', terrain:'黔东山地 · 铜仁', approx:true },
    { name:'三穗', km:1570, plat:2, tracks:4, kind:'small', motif:'hk_sansui',
      style:'苗寨竖向格栅 · 银冠 · 2台4线', terrain:'黔东苗岭 · 三穗', approx:true },
    { name:'凯里南', km:1662, plat:2, tracks:4, kind:'small', motif:'hk_kailinan',
      style:'苗岭梯田叠檐 · 2台4线', terrain:'黔东南苗岭 · 凯里', approx:true },
    { name:'贵定北', km:1729, plat:2, tracks:4, kind:'small', motif:'hk_guidingbei',
      style:'云雾茶山 · 现代玻璃厅 · 2台4线', terrain:'黔中高原 · 贵定', approx:true },
    { name:'贵阳东', km:1779, plat:6, tracks:15, kind:'major', motif:'hk_guiyangdong',
      style:'喀斯特峰丛 · 6台15线', terrain:'黔中高原 · 贵阳', approx:true },
    { name:'贵阳北', km:1789, plat:15, tracks:32, kind:'hub', motif:'hk_guiyangbei',
      style:'15台32线 · 喀斯特玻璃幕墙 · 贵广/成贵交汇', terrain:'黔中高原 · 贵阳', approx:false },
    { name:'贵安', km:1820, plat:2, tracks:4, kind:'small', motif:'hk_guian',
      style:'贵安新区 · 风帆站房 · 2台4线 · 暂不办客', terrain:'黔中高原 · 贵安', approx:true, noService:true },
    { name:'平坝南', km:1844, plat:2, tracks:4, kind:'small', motif:'hk_pingbannan',
      style:'屯堡文化 · 石堡 · 2台4线', terrain:'黔中高原 · 平坝', approx:true },
    { name:'安顺西', km:1890, plat:4, tracks:10, kind:'major', motif:'hk_anshunxi',
      style:'黄果树叠瀑檐口 · 4台10线', terrain:'黔中高原 · 安顺', approx:true },
    { name:'关岭', km:1935, plat:2, tracks:4, kind:'small', motif:'hk_guanling',
      style:'坝陵河峡谷 · 斜拉桥塔 · 2台4线', terrain:'北盘江峡谷 · 关岭', approx:true },
    { name:'普安县', km:2009, plat:2, tracks:4, kind:'small', motif:'hk_puanxian',
      style:'普安茶山 · 叶形 · 2台4线', terrain:'乌蒙山南麓 · 普安', approx:true },
    { name:'盘州', km:2040, plat:2, tracks:4, kind:'small', motif:'hk_panzhou',
      style:'妥乐古银杏 · 金叶 · 2台4线', terrain:'乌蒙山 · 盘州', approx:true },
    { name:'富源北', km:2072, plat:2, tracks:4, kind:'small', motif:'hk_fuyuanbei',
      style:'胜境关 · 关隘门 · 2台4线', terrain:'滇东高原 · 富源', approx:true },
    { name:'曲靖北', km:2124, plat:5, tracks:11, kind:'major', motif:'hk_qujingbei',
      style:'珠江源卷轴 · 5台11线', terrain:'滇东高原 · 曲靖', approx:true },
    { name:'嵩明', km:2200, plat:2, tracks:4, kind:'small', motif:'hk_songming',
      style:'古驿道门洞 · 2台4线', terrain:'滇中高原 · 嵩明', approx:true },
    { name:'昆明南', km:2252, plat:16, tracks:30, kind:'terminal', motif:'hk_kunmingnan',
      style:'16台30线 · 金马碧鸡双阙 · 春城枢纽', terrain:'滇池盆地 · 昆明', approx:false }
  ];

  /* ---------- 地貌：长三角水网 → 浙赣丘陵 → 鄱阳湖平原 → 湘西雪峰山
   *            → 黔东苗岭 → 云贵高原（昆明海拔约 1890 m）----------
   */
  const BIOMES = [
    { from:0, to:159, id:'yangtze', name:'长三角水网 · 圩田城镇',
      ground:'#7f9464', field:['#a9b169','#93aa62','#b9b874','#7f9c58'],
      leaf:['#497b3d','#5b8a45','#3d6d37'], mountain:'#7c9184',
      sky:'#93c1e4', treeDensity:1.05, houseDensity:1.35, hill:0.1, water:0.85 },
    { from:159, to:500, id:'zhegan', name:'浙赣丘陵 · 竹林茶山',
      ground:'#7d8f5e', field:['#a8a962','#90a35c','#b7b170','#789551'],
      leaf:['#3f7338','#548640','#356331'], mountain:'#6f8570',
      sky:'#8fbde0', treeDensity:1.15, houseDensity:0.75, hill:1.35, water:0.35 },
    { from:500, to:741, id:'poyang', name:'鄱阳湖平原 · 赣江稻田',
      ground:'#87975f', field:['#b2ae63','#9bab60','#c1b775','#839756'],
      leaf:['#487a3b','#5c8b44','#3b6b35'], mountain:'#7b8d7f',
      sky:'#94c2e4', treeDensity:0.95, houseDensity:1.05, hill:0.2, water:1.1 },
    { from:741, to:1083, id:'luoxiao', name:'湘赣丘陵 · 罗霄山林',
      ground:'#778b5c', field:['#a3a45f','#8d9f59','#b2ad6d','#71904f'],
      leaf:['#3c6f35','#50813d','#32602e'], mountain:'#6a8069',
      sky:'#8fbadd', treeDensity:1.2, houseDensity:0.65, hill:1.8, water:0.35 },
    { from:1083, to:1415, id:'xuefeng', name:'湘西雪峰山 · 深切河谷',
      ground:'#6f8258', field:['#969c5c','#829455','#a5a465','#687f4a'],
      leaf:['#35652f','#477737','#2c5929'], mountain:'#5f7560',
      sky:'#86b2d3', treeDensity:1.3, houseDensity:0.4, hill:3.0, water:0.3 },
    { from:1415, to:1789, id:'qiandong', name:'黔东苗岭 · 梯田杉林',
      ground:'#74885a', field:['#9aa05e','#859658','#a9a868','#6d824b'],
      leaf:['#376b32','#4a7d3b','#2d5c2a'], mountain:'#667c66',
      sky:'#8ab6d6', treeDensity:1.25, houseDensity:0.45, hill:2.5, water:0.4 },
    { from:1789, to:2252, id:'yungui', name:'云贵高原 · 喀斯特峰丛',
      ground:'#8a8f64', field:['#aaa763','#969b5d','#b8b273','#7e8b52'],
      leaf:['#44753a','#578541','#366431'], mountain:'#7a8371',
      sky:'#9cc6e0', treeDensity:0.9, houseDensity:0.55, hill:2.2, water:0.35 }
  ];

  /* ---------- 桥隧 / 地标 ----------
   * length 为世界单位（1 km ≈ 36 单位），仅决定场景体量与 250 限速区长度；
   * 真实长度写在 note 里，避免把视觉长度误当工程数据。
   */
  const LANDMARKS = [
    { kind:'bridge', name:'钱塘江铁路新桥', km:168, length:90,
      note:'跨钱塘江 · 沪杭段控制性桥梁（真实桥长约 2.5 km，位置示意）', approx:true },
    { kind:'bridge', name:'金华江特大桥', km:314, length:72,
      note:'跨金华江 · 2016—2017 年度鲁班奖（真实桥长约 2 km）', approx:true },
    { kind:'bridge', name:'赣江特大桥', km:706, length:72,
      note:'跨赣江 · 南昌枢纽西侧（真实桥长约 2 km，位置示意）', approx:true },
    { kind:'cableBridge', name:'跨京广高铁转体斜拉桥', km:1086, length:110,
      note:'长沙南以南约 2 km · 中国首例高铁跨高铁转体斜拉桥', approx:true },
    { kind:'bridge', name:'湘江特大桥', km:1092, length:163,
      note:'全长 4518.77 m · 湖南段唯一控制性桥梁（长度按真实值折算）', approx:false },
    { kind:'bridge', name:'资江特大桥', km:1215, length:72,
      note:'跨资江 · 娄底—邵阳间（真实桥长约 2 km，位置示意）', approx:true },
    { kind:'tunnel', name:'雪峰山一号隧道', km:1330, length:420,
      note:'全长 11670 m · 沪昆湖南段最长隧道 · 最大埋深约 750 m', approx:false },
    { kind:'tunnel', name:'大独山隧道', km:1944, length:428,
      note:'全长约 11882 m · 喀斯特高风险隧道（关岭境内）', approx:false },
    { kind:'bridge', name:'北盘江特大桥', km:1962, length:120,
      note:'全长 721.25 m · 主跨 445 m · 桥面距江面约 300 m · 世界级混凝土拱桥', approx:true },
    { kind:'tunnel', name:'壁板坡隧道', km:2062, length:531,
      note:'全长 14756 m · 沪昆全线最长隧道 · 黔滇界', approx:false },
    { kind:'river', name:'滇池 · 昆明坝子', km:2235, length:90,
      note:'滇池盆地 · 昆明南站进站前（景观示意）', approx:true }
  ];

  /* ---------- 区段 ---------- */
  const SEGMENTS = [
    { id:'huhang', name:'沪杭段', from:0, to:159, opened:'2010-10-26',
      note:'159 km · 上海虹桥—杭州东 · 310 km/h · 长三角水网' },
    { id:'hangchang', name:'杭长段', from:159, to:1083, opened:'2014-12-10',
      note:'924 km · 杭州东—长沙南 · 350 km/h（2025-07 起按 350 运营）· 浙赣湘丘陵' },
    { id:'changkun', name:'长昆段', from:1083, to:2252, opened:'2016-12-28',
      note:'1169 km · 长沙南—昆明南 · 300 km/h · 雪峰山与云贵高原桥隧群' }
  ];

  /* ---------- 分段 ATP：沪杭 310 / 杭长 350 / 长昆 300 ---------- */
  const ATP_SEGMENTS = [
    { from:0, to:159, atp:310, name:'沪杭段 310 区段' },
    { from:159, to:1083, atp:350, name:'杭长段 350 区段' },
    { from:1083, to:2252, atp:300, name:'长昆段 300 区段' }
  ];

  /* ---------- 其它高铁线路接口 ---------- */
  const JUNCTIONS = [
    { name:'上海虹桥', km:0, lines:['京沪高铁','沪宁城际','沪苏湖高铁'],
      note:'虹桥综合枢纽 · 京沪/沪昆/沪苏湖共用高速场' },
    { name:'春申线路所', km:14, lines:['上海南联络线','金山铁路'],
      note:'沪昆正线引出 7.99 km 上海南联络线；上海南—金山卫为金山铁路' },
    { name:'杭州东', km:159, lines:['杭甬高铁','宁杭高铁','杭州机场线'],
      note:'华东枢纽 · 沪昆与杭甬/宁杭交汇' },
    { name:'金华', km:320, lines:['金温铁路','金建高铁'],
      note:'浙中枢纽 · 金温/金建接入' },
    { name:'上饶', km:500, lines:['合福高铁'],
      note:'赣东北枢纽 · 沪昆与合福十字交汇' },
    { name:'南昌西', km:741, lines:['昌九城际','昌赣高铁'],
      note:'赣中枢纽 · 昌九/昌赣接入' },
    { name:'长沙南', km:1083, lines:['京广高铁'],
      note:'沪昆与京广十字交汇 · 长沙南东南/西北线路所' },
    { name:'怀化南', km:1415, lines:['张吉怀高铁','怀邵衡铁路'],
      note:'湘西枢纽 · 张吉怀/怀邵衡接入' },
    { name:'贵阳北', km:1789, lines:['贵广高铁','成贵高铁','渝贵铁路'],
      note:'黔中枢纽 · 贵广/成贵/渝贵交汇' },
    { name:'昆明南', km:2252, lines:['云桂高铁','中老铁路'],
      note:'滇中枢纽 · 云桂与中老铁路接入' }
  ];

  /* ---------- 本线车次（车次号为公开运行图蓝本，停站为游戏化取舍） ---------- */
  const SERVICES = [
    { id:'G1371', name:'G1371 · 上海虹桥—昆明南', kind:'semi', defaultTrain:'cr400af',
      stops:['上海虹桥','嘉兴南','杭州东','诸暨','义乌','金华','上饶','鹰潭北','南昌西',
             '宜春','萍乡北','长沙南','娄底南','怀化南','贵阳北','安顺西','曲靖北','昆明南'],
      note:'CR400AF 担当 · 18 站 · 沪杭 310 / 杭长 350 / 长昆 300 分段' },
    { id:'G85', name:'G85 · 沪昆标杆', kind:'express', defaultTrain:'cr400bfa',
      stops:['上海虹桥','杭州东','南昌西','长沙南','贵阳北','昆明南'],
      note:'CR400BF-A 长编担当 · 6 站标杆 · 全程约 10 小时' },
    { id:'G2301', name:'G2301 · 各站停', kind:'local', defaultTrain:'crh380bl',
      stops:null,
      note:'CRH380BL 担当 · 各站停车（贵安暂不办客）· 站站乐' }
  ];

  /* ==========================================================================
   * 线路专属母题（54 种，逐站一个）
   * 通过 SIM.MOTIF_EXT 注册，不改 world.js。约定：单参数 ctx。
   * 立面朝 −x（fx≈14.75），站房沿 z 展开（长 bl），站台在 +x 侧；
   * 所有构件收在 x ≥ fx−1.5，不越过站台限界。
   * ========================================================================== */
  const EXT = SIM.MOTIF_EXT = SIM.MOTIF_EXT || {};
  const ROOF_EXT = SIM.MOTIF_ROOF_EXT = SIM.MOTIF_ROOF_EXT || {};
  function def(name, roof, fn) { ROOF_EXT[name] = roof; EXT[name] = fn; }

  /* ---------- 母题构件工具 ---------- */
  function kit(c) {
    const g = c.group, U = c.U, T = c.T, stMat = c.stMat;
    const B = (w, h, d, x, y, z, m, rx, ry, rz) => {
      const o = U.box(g, w, h, d, x, y, z, m);
      if (rx || ry || rz) o.rotation.set(rx || 0, ry || 0, rz || 0);
      return o;
    };
    const CYL = (rt, rb, h, seg, x, y, z, m, rx, ry, rz) => {
      const o = U.cyl(g, rt, rb, h, seg, m, x, y, z);
      if (rx || ry || rz) o.rotation.set(rx || 0, ry || 0, rz || 0);
      return o;
    };
    const CONE = (r, h, seg, x, y, z, m, rx, ry, rz) => {
      const o = new T.Mesh(U.owned(new T.ConeGeometry(r, h, seg)), m);
      o.position.set(x, y, z);
      if (rx || ry || rz) o.rotation.set(rx || 0, ry || 0, rz || 0);
      g.add(o); return o;
    };
    const SPH = (r, x, y, z, m, sx, sy, sz) => {
      const o = new T.Mesh(U.owned(new T.SphereGeometry(r, 14, 10)), m);
      o.position.set(x, y, z);
      o.scale.set(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz);
      g.add(o); return o;
    };
    const TOR = (r, tube, x, y, z, m, rx, ry, rz) => {
      const o = new T.Mesh(U.owned(new T.TorusGeometry(r, tube, 8, 22)), m);
      o.position.set(x, y, z);
      if (rx || ry || rz) o.rotation.set(rx || 0, ry || 0, rz || 0);
      g.add(o); return o;
    };
    const ROD = (a, b, r, m) => U.rod(g, a, b, r, m, 6);
    const along = (n, fn, margin) => {
      const m = (margin == null) ? 0.9 : margin;
      for (let i = 0; i < n; i++) fn((i - (n - 1) / 2) * (c.bl * m / n), i);
    };
    return { g, U, T, stMat, MAT: c.MAT, bl: c.bl, bh: c.bh, bd: c.bd, bx: c.bx,
             fx: c.fx, B, CYL, CONE, SPH, TOR, ROD, along, r0: c.bh + 0.85 };
  }
  /* 层叠挑檐 */
  function eaves(k, n, step, grow, hex) {
    const m = k.stMat(hex, 0.72, 0.12);
    for (let i = 0; i < n; i++)
      k.B(k.bd + 4 + i * (grow || 0), 0.5, k.bl + 4 - i * 7, k.bx, k.bh + 1.15 + i * step, 0, m);
  }
  /* 立面柱列 */
  function columns(k, n, h, hex) {
    const m = k.stMat(hex, 0.82, 0.05);
    k.along(n, (z) => k.CYL(0.55, 0.62, h, 8, k.fx - 1.0, 1.2 + h / 2, z, m), 0.9);
  }
  /* 竖向格栅（中间高两端低） */
  function fins(k, n, hex, hMin, hMax, thick) {
    const m = k.stMat(hex, 0.62, 0.24);
    k.along(n, (z, i) => {
      const t = n > 1 ? i / (n - 1) : 0.5;
      const h = hMin + (hMax - hMin) * Math.sin(Math.PI * t);
      k.B(0.7, h, thick || 0.6, k.fx - 0.55, 1.2 + h / 2, z, m);
    }, 0.92);
  }
  /* 楼阁式塔（多层檐 + 锥顶） */
  function pagoda(k, x, z, tiers, hexBody, hexRoof, tierH, rad) {
    let y = k.r0, r = rad || 4.6;
    const mb = k.stMat(hexBody, 0.82, 0.05), mr = k.stMat(hexRoof, 0.7, 0.12);
    const h = tierH || 3.0;
    for (let i = 0; i < tiers; i++) {
      k.B(r * 2, h, r * 2, x, y + h / 2, z, mb);
      k.B(r * 2 + 1.6, 0.5, r * 2 + 1.6, x, y + h + 0.25, z, mr);
      y += h + 0.5; r *= 0.84;
    }
    k.CONE(r * 1.35, 2.6, 8, x, y + 1.3, z, mr);
  }

  /* ---------- 沪杭段 ---------- */
  def('hk_shanghaihongqiao', '#93a6b2', c => {
    const k = kit(c), steel = k.stMat('#a9b6c0', 0.42, 0.35), glass = k.stMat('#7fa6bd', 0.3, 0.4);
    const n = 13;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), z = -k.bl / 2 + k.bl * t;
      k.B(k.bd + 2.5, 0.55, k.bl / n + 0.7, k.bx, k.r0 + 2.5 * Math.sin(Math.PI * t), z, steel,
        -Math.cos(Math.PI * t) * 0.22, 0, 0);
    }
    k.B(k.bd * 0.42, 0.18, k.bl * 0.94, k.bx, k.r0 + 3.05, 0, glass);
    [1, -1].forEach(s => k.B(0.5, 2.6, k.bl * 0.9, k.fx + 0.6, k.r0 + 1.2, s * k.bd * 0.36, steel));
    k.along(13, (z) => k.B(0.8, 3.2, 0.8, k.fx - 0.5, 2.8, z, steel), 0.94);
  });

  def('hk_shanghaisongjiang', '#d9dfe2', c => {
    const k = kit(c), white = k.stMat('#e6e9e6', 0.85, 0.03), grey = k.stMat('#b9c2c6', 0.5, 0.25);
    k.B(k.bd + 3, 0.9, k.bl * 0.9, k.bx, 1.2, 0, white);
    for (let i = 0; i < 5; i++) {
      const a = -1 + i * 0.5;
      const p = k.SPH(3.6, k.bx + Math.sin(a) * 3.2, k.r0 + 1.1, Math.cos(a) * k.bl * 0.20, white, 1, 0.5, 1.6);
      p.rotation.z = Math.sin(a) * 0.5; p.rotation.x = -Math.cos(a) * 0.25;
    }
    k.CONE(1.5, 3.0, 8, k.bx, k.r0 + 3.4, 0, grey);
    k.along(10, (z) => k.B(0.5, 2.4, 0.5, k.fx - 0.4, 2.4, z, grey), 0.92);
  });

  def('hk_jinshanbei', '#4f8aa6', c => {
    const k = kit(c), blue = k.stMat('#5f9fbb', 0.6, 0.12), foam = k.stMat('#e4eef2', 0.8, 0.02);
    for (let b = 0; b < 3; b++)
      for (let i = 0; i < 9; i++) {
        const t = i / 8, z = -k.bl * 0.48 + k.bl * 0.96 * t;
        k.B(k.bd + 3 - b * 2, 0.32, k.bl / 9 + 0.5, k.bx,
          k.r0 + b * 0.85 + Math.sin(t * Math.PI * 2 + b) * 0.35, z, blue,
          -Math.cos(t * Math.PI * 2 + b) * 0.12, 0, 0);
      }
    k.B(k.bd * 0.6, 0.12, k.bl * 0.9, k.bx, k.r0 + 2.4, 0, foam);
  });

  def('hk_jiashannan', '#454b50', c => {
    const k = kit(c), wall = k.stMat('#e2ded2', 0.9, 0.02), tile = k.stMat('#4d5357', 0.8, 0.06);
    k.B(k.bd + 2, k.bh * 0.7, k.bl * 0.94, k.fx + 2.1, k.bh * 0.35 + 1, 0, wall);
    [1, -1].forEach(s => {
      k.B(k.bd + 4, 0.5, k.bl * 0.5, k.bx, k.r0, s * k.bl * 0.23, tile, 0.2, 0, 0);
      k.B(k.bd + 4, 0.5, k.bl * 0.5, k.bx, k.r0, -s * k.bl * 0.23, tile, -0.2, 0, 0);
    });
    [1, -1].forEach(s => {
      for (let i = 0; i < 3; i++)
        k.B(1.0, 1.2 + i * 0.9, 3.2, k.fx + 0.2, k.r0 + 0.4 + i * 0.85, s * (k.bl * 0.47 - i * 0.6), wall);
    });
  });

  def('hk_jiaxingnan', '#8c2f28', c => {
    const k = kit(c), red = k.stMat('#9c352c', 0.68, 0.1), wood = k.stMat('#6b4a33', 0.85, 0.05);
    k.SPH(1, k.bx, k.r0 + 0.9, 0, red, 6.5, 2.4, k.bl * 0.42);
    k.B(k.bd * 0.7, 0.3, k.bl * 0.55, k.bx, k.r0 - 0.2, 0, wood);
    k.CYL(0.22, 0.3, 7, 6, k.bx, k.r0 + 4.6, -k.bl * 0.16, wood);
    k.B(1.6, 0.9, 0.12, k.bx + 1.2, k.r0 + 7.5, -k.bl * 0.16, k.stMat('#d8b04a', 0.6, 0.2));
    k.CYL(0.9, 0.9, 0.7, 10, k.fx - 1.3, k.r0 + 1.4, k.bl * 0.3, red);
  });

  def('hk_tongxiang', '#69775f', c => {
    const k = kit(c), green = k.stMat('#6f8a5a', 0.7, 0.05), leaf = k.stMat('#4d7a3e', 0.85, 0.03);
    k.along(15, (z, i) => {
      const h = 1.2 + Math.sin(Math.PI * i / 14) * 3.4;
      k.B(0.6, h, 0.5, k.fx - 0.7, 1.2 + h / 2, z, green);
    }, 0.94);
    k.along(7, (z) => k.SPH(1.7, k.fx - 2.0, k.r0 + 1.2, z, leaf, 1, 0.6, 1), 0.88);
    k.B(k.bd + 3, 0.5, k.bl + 2, k.bx, k.r0, 0, green);
  });

  def('hk_hainingxi', '#3f6f8f', c => {
    const k = kit(c), wave = k.stMat('#4a7f9f', 0.55, 0.15), foam = k.stMat('#e8f0f2', 0.7, 0.05);
    for (let i = 0; i < 10; i++) {
      const t = i / 9, z = -k.bl * 0.48 + k.bl * 0.96 * t;
      k.B(k.bd + 4, 0.38, k.bl / 10 + 0.6, k.bx, k.r0 + 0.5 + 1.5 * t * t, z, wave, -0.28 + 0.56 * t, 0, 0);
    }
    k.B(k.bd * 0.5, 0.14, k.bl * 0.92, k.bx, k.r0 + 2.4, 0, foam);
  });

  def('hk_linpingnan', '#565b5f', c => {
    const k = kit(c), dark = k.stMat('#4f5457', 0.75, 0.08);
    eaves(k, 2, 1.5, 4, '#565b5f');
    [1, -1].forEach(s => [1, -1].forEach(t => {
      k.CONE(0.9, 2.2, 6, k.bx + s * (k.bd / 2 + 1.0), k.bh + 3.4, t * (k.bl / 2 + 0.6),
        dark, 0, t * 0.9, -s * 0.5);
    }));
  });

  def('hk_hangzhoudong', '#7d8b95', c => {
    const k = kit(c), s1 = k.stMat('#8b99a3', 0.5, 0.28), s2 = k.stMat('#aab5bd', 0.45, 0.3);
    for (let i = 0; i < 6; i++)
      k.B(k.bd + 6 - i * 2.2, 0.42, k.bl + 6 - i * 8, k.bx - i * 0.9, k.r0 + i * 0.9, 0, i % 2 ? s1 : s2, 0.06, 0, 0);
    k.B(1.0, 2.4, k.bl * 0.9, k.bx + 2, k.r0 + 5.6, 0, s2);
    k.along(9, (z) => k.B(0.5, 2.2, 0.5, k.fx - 0.4, 2.5, z, s2), 0.92);
  });

  def('hk_hangzhounan', '#8b949c', c => {
    const k = kit(c), steel = k.stMat('#9aa3a9', 0.42, 0.38);
    [0.30, -0.30].forEach(f => {
      k.B(2.6, 7.2, 2.6, k.bx, k.r0 + 3.6, f * k.bl, steel);
      k.B(2.6, 7.2, 2.6, k.bx, k.r0 + 3.6, f * k.bl * 0.62, steel);
    });
    k.B(2.2, 0.9, k.bl * 0.9, k.bx, k.r0 + 7.4, 0, steel);
    k.B(0.35, 4.2, k.bl * 0.9, k.fx - 0.5, k.r0 + 2.1, 0, steel);
  });

  /* ---------- 杭长段 ---------- */
  def('hk_zhuji', '#6b5a49', c => {
    const k = kit(c), wood = k.stMat('#7c5f45', 0.82, 0.04), stone = k.stMat('#bdb6a6', 0.9, 0.03);
    columns(k, 8, 4.2, '#8a6a4a');
    k.B(k.bd + 5, 0.6, k.bl * 0.9, k.bx, k.r0, 0, wood, 0.02, 0, 0);
    k.B(k.bd * 0.8, 0.5, k.bl * 0.95, k.bx, k.r0 + 1.2, 0, wood, 0.16, 0, 0);
    k.B(1.2, 0.8, 3.2, k.fx - 0.6, k.r0 - 0.4, 0, stone);
  });

  def('hk_yiwu', '#95a0a8', c => {
    const k = kit(c), steel = k.stMat('#8f9aa2', 0.45, 0.35), glass = k.stMat('#6f97ad', 0.28, 0.4);
    [0.3, -0.3].forEach(f => {
      k.B(3.4, 6.4, 3.4, k.fx + 2.2, k.r0 + 3.2, f * k.bl, steel);
      k.B(4.4, 0.7, 4.4, k.fx + 2.2, k.r0 + 6.7, f * k.bl, steel);
    });
    k.B(k.bd * 0.6, 3.2, k.bl * 0.22, k.bx, k.r0 + 1.6, 0, glass);
    for (let i = 0; i < 6; i++)
      k.B(5.4, 0.3, 0.2, k.bx, k.r0 + 1.2 + i * 0.5, 0, steel, 0, 0, i % 2 ? 0.5 : -0.5);
  });

  def('hk_jinhua', '#7a6a52', c => {
    const k = kit(c), bronze = k.stMat('#8a7452', 0.55, 0.3), clay = k.stMat('#7d6a55', 0.8, 0.06);
    k.CYL(5.2, 3.4, 4.6, 18, k.bx, k.r0 + 2.3, 0, clay);
    k.CYL(7.0, 4.6, 1.1, 18, k.bx, k.r0 + 4.9, 0, bronze);
    [1, -1].forEach(s => {
      const t = k.TOR(2.2, 0.28, k.bx, k.r0 + 3.2, s * 5.6, bronze, 0, Math.PI / 2, 0);
      t.scale.set(1, 0.55, 1);
    });
    k.along(9, (z) => k.B(0.6, 3.4, 0.5, k.fx - 0.5, 2.8, z, clay), 0.9);
  });

  def('hk_longyou', '#8d918d', c => {
    const k = kit(c), rock = k.stMat('#8f9491', 0.95, 0.02), dark = k.stMat('#2f3436', 0.9, 0.02);
    k.along(9, (z, i) => {
      const h = 1.6 + ((i * 7) % 5) * 0.55;
      k.B(k.bd * 0.5, h, 1.1, k.fx - 1.2, 1.2 + h / 2, z, rock);
    }, 0.9);
    k.along(3, (z) => k.B(1.4, 2.4, 3.0, k.fx - 1.15, 2.5, z, dark), -0.5);
    k.B(k.bd + 2, 1.2, k.bl + 2, k.bx, k.r0, 0, rock);
  });

  def('hk_quzhou', '#8d3b32', c => {
    const k = kit(c), red = k.stMat('#8d3b32', 0.7, 0.12), stone = k.stMat('#cfc8ba', 0.88, 0.03);
    [0.33, -0.33].forEach(f => {
      const z = f * k.bl;
      k.B(4.2, 6.4, 3.6, k.fx + 1.6, k.r0 + 3.2, z, stone);
      k.B(6.0, 0.7, 5.2, k.fx + 1.6, k.r0 + 6.8, z, red);
      k.B(4.8, 0.6, 4.2, k.fx + 1.6, k.r0 + 7.9, z, red);
      k.B(0.3, 4.0, 1.2, k.fx - 0.55, k.r0 + 2.8, z, red);
    });
    k.B(k.bd + 4, 0.5, k.bl * 0.96, k.bx, k.r0, 0, red);
  });

  def('hk_jiangshan', '#7d8478', c => {
    const k = kit(c), stone = k.stMat('#8a9188', 0.92, 0.03);
    [[-0.26, 7.2, 1.3], [0.10, 10.4, 1.7], [0.30, 5.6, 0.9]].forEach(function (a) {
      const f = a[0], h = a[1], w = a[2];
      k.B(w * 2.4, h, 2.4, k.bx, k.r0 + h / 2, f * k.bl, stone, 0, 0, 0.05);
      k.B(w * 1.4, 1.2, 2.8, k.bx, k.r0 + h + 0.6, f * k.bl, stone);
    });
    k.B(k.bd + 3, 0.5, k.bl * 0.9, k.bx, k.r0, 0, stone);
  });

  def('hk_yushannan', '#494e52', c => {
    const k = kit(c), wall = k.stMat('#e4dfd2', 0.9, 0.02), tile = k.stMat('#4a4f53', 0.8, 0.06);
    k.B(k.bd + 2, k.bh * 0.72, k.bl * 0.95, k.fx + 2.2, k.bh * 0.36 + 1, 0, wall);
    for (let i = 0; i < 3; i++) {
      const z = (i - 1) * k.bl * 0.3;
      k.B(k.bd + 4, 0.4, 4.6, k.bx, k.r0 + 0.6, z, tile, 0, 0, 0.5);
      k.B(k.bd + 4, 0.4, 4.6, k.bx, k.r0 + 0.6, z, tile, 0, 0, -0.5);
      k.B(k.bd + 3, 0.5, 1.0, k.bx, k.r0 + 1.5, z, tile);
    }
    k.B(0.4, 2.2, k.bl * 0.9, k.fx - 0.6, k.bh * 0.55, 0, tile);
  });

  def('hk_shangrao', '#5f7f8c', c => {
    const k = kit(c), teal = k.stMat('#5f8f9c', 0.6, 0.18), white = k.stMat('#dfe6e6', 0.7, 0.06);
    [1, -1].forEach(s => {
      k.B(k.bd + 2, 0.5, k.bl * 0.52, k.bx, k.r0 + 0.4, s * k.bl * 0.24, teal, s * 0.22, 0, 0);
      k.B(k.bd + 1, 0.35, k.bl * 0.10, k.bx, k.r0 + 1.9, s * k.bl * 0.49, white);
    });
    k.B(0.8, 2.0, k.bl * 0.7, k.bx, k.r0 + 1.0, 0, teal);
    [[-0.2, 4.2], [0, 6.0], [0.22, 4.8]].forEach(function (a) {
      k.CONE(2.4, a[1], 7, k.bx + 5, k.r0 + a[1] / 2, a[0] * k.bl, k.stMat('#7d9288', 0.85, 0.05));
    });
  });

  def('hk_yiyang', '#9a5b45', c => {
    const k = kit(c), red = k.stMat('#a05b42', 0.9, 0.03), pale = k.stMat('#c98a63', 0.88, 0.03);
    for (let i = 0; i < 4; i++)
      k.B(k.bd * 0.55, 0.55, k.bl * 0.9, k.fx - 1.2, 2.0 + i * 0.85, 0, i % 2 ? red : pale);
    [[-0.22, 3.0], [0.20, 2.2]].forEach(function (a) {
      k.SPH(a[1], k.bx, k.r0 + a[1] * 0.25, a[0] * k.bl, red, 1.3, 0.55, 1);
    });
    k.B(k.bd + 3, 0.5, k.bl + 2, k.bx, k.r0, 0, red);
  });

  def('hk_yingtanbei', '#6b5844', c => {
    const k = kit(c), bronze = k.stMat('#75603f', 0.6, 0.3), dark = k.stMat('#3f3a33', 0.9, 0.05);
    k.CYL(4.4, 2.8, 2.8, 16, k.bx, k.r0 + 1.9, 0, bronze);
    [1, -1].forEach(s => {
      k.TOR(2.0, 0.26, k.bx + s * 4.4, k.r0 + 3.4, 0, bronze, 0, Math.PI / 2, 0);
      k.B(0.7, 2.2, 0.7, k.bx + s * 2.0, k.r0 - 0.4, 0, dark);
    });
    k.B(0.8, 1.8, 0.8, k.bx, k.r0 - 0.5, k.bl * 0.22, dark);
    k.B(0.6, 1.4, 0.6, k.bx, k.r0 - 0.5, -k.bl * 0.22, dark);
  });

  def('hk_fuzhoudong', '#6b5a49', c => {
    const k = kit(c), wood = k.stMat('#7a5f45', 0.85, 0.04), dark = k.stMat('#4a453d', 0.9, 0.03);
    columns(k, 6, 3.6, '#8a6a4a');
    [1, -1].forEach(s => k.B(k.bd + 4, 0.4, k.bl * 0.62, k.bx, k.r0 + 0.4, 0, wood, s * 0.18, 0, 0));
    k.B(1.0, 1.2, 3.0, k.fx - 0.7, k.r0 + 1.2, 0, dark);
    k.B(2.4, 0.5, k.bl * 0.3, k.bx, k.r0 + 1.0, 0, wood);
  });

  def('hk_jinxiannan', '#5f6f78', c => {
    const k = kit(c), steel = k.stMat('#7f8f98', 0.6, 0.2), water = k.stMat('#5f9fb8', 0.3, 0.4);
    k.B(2.8, 5.6, 2.8, k.bx, k.r0 + 2.8, k.bl * 0.28, steel);
    k.B(2.8, 5.6, 2.8, k.bx, k.r0 + 2.8, -k.bl * 0.28, steel);
    k.B(2.2, 0.8, k.bl * 0.86, k.bx, k.r0 + 6.0, 0, steel);
    k.B(k.bd + 6, 0.14, k.bl * 0.98, k.bx, 1.24, 0, water);
    k.TOR(2.4, 0.32, k.fx - 1.4, 1.6, 0, steel, 0, Math.PI / 2, 0);
  });

  def('hk_nanchangxi', '#8d3b32', c => {
    const k = kit(c), tile = k.stMat('#4f5a52', 0.75, 0.08);
    pagoda(k, k.fx + 2.0, 0, 3, '#c9b48a', '#4f5a52', 3.4, 4.6);
    columns(k, 10, 4.6, '#9c4038');
    [1, -1].forEach(s => k.B(k.bd + 4, 0.5, k.bl * 0.3, k.bx, k.r0 + 0.6, s * k.bl * 0.3, tile));
    k.B(3.2, 0.5, k.bl * 0.72, k.bx, k.r0 + 1.2, 0, tile);
  });

  def('hk_gaoan', '#2f4f8f', c => {
    const k = kit(c), white = k.stMat('#e9ece8', 0.75, 0.05), blue = k.stMat('#2f4f8f', 0.55, 0.2);
    k.B(k.bd + 2, 0.7, k.bl * 0.96, k.bx, k.r0 + 0.4, 0, blue);
    for (let i = 0; i < 3; i++)
      k.B(0.5, 0.8, k.bl * 0.82, k.fx - 0.5, k.bh * 0.35 + i * 1.6, 0, blue);
    [[-0.3, 3.6], [0, 4.6], [0.3, 3.6]].forEach(function (a) {
      k.CYL(1.3, 1.8, a[1], 12, k.bx, k.r0 + a[1] / 2, a[0] * k.bl, white);
    });
    k.B(k.bd * 0.5, 0.25, k.bl * 0.7, k.bx, k.r0 + 1.8, 0, blue);
  });

  def('hk_xinyubei', '#6f7f8a', c => {
    const k = kit(c), fin = k.stMat('#7f929c', 0.6, 0.2), water = k.stMat('#4f8fb0', 0.3, 0.35);
    fins(k, 11, '#7f929c', 1.8, 4.6, 0.5);
    for (let i = 0; i < 3; i++)
      k.TOR(2.6 + i * 1.5, 0.2, k.bx, k.r0 + 0.5, 0, water, Math.PI / 2, 0, 0);
    k.B(k.bd + 2, 0.4, k.bl + 2, k.bx, k.r0, 0, fin);
  });

  def('hk_yichun', '#8fa3b0', c => {
    const k = kit(c), silver = k.stMat('#cfd8dc', 0.5, 0.25), star = k.stMat('#f0e6b0', 0.4, 0.2);
    k.TOR(5.0, 0.85, k.bx, k.r0 + 5.2, 0, silver, 0, Math.PI / 2, 0);
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * Math.PI * 2;
      k.SPH(0.5, k.bx + Math.cos(a) * 6.4, k.r0 + 5.2 + Math.sin(a) * 6.4, 0, star);
    }
    [1, -1].forEach(s => k.B(k.bd + 3, 0.5, k.bl * 0.4, k.bx, k.r0 + 0.3, s * k.bl * 0.26, silver, s * 0.12, 0, 0));
  });

  def('hk_pingxiangbei', '#7a5a48', c => {
    const k = kit(c), brick = k.stMat('#8a6048', 0.9, 0.04), dark = k.stMat('#2f2a26', 0.9, 0.03);
    k.SPH(4.6, k.bx, k.r0 - 0.2, 0, brick, 1.2, 0.85, 1.2);
    k.CYL(1.5, 1.9, 2.0, 14, k.fx - 1.0, k.r0 + 1.0, 0, dark);
    k.CYL(0.85, 1.05, 7.6, 10, k.bx + 5, k.r0 + 3.8, k.bl * 0.24, brick);
    k.B(2.2, 1.0, 2.2, k.bx + 5, k.r0 + 7.9, k.bl * 0.24, dark);
  });

  def('hk_lilingdong', '#c8d2d8', c => {
    const k = kit(c), porcelain = k.stMat('#e8eef0', 0.5, 0.2), blue = k.stMat('#3a5f9f', 0.5, 0.2), gold = k.stMat('#d8b04a', 0.5, 0.3);
    k.CYL(2.2, 1.2, 4.4, 14, k.bx, k.r0 + 2.2, 0, porcelain);
    k.CYL(1.6, 2.2, 1.2, 14, k.bx, k.r0 + 4.9, 0, blue);
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      k.B(0.16, 0.16, 4.2, k.bx, k.r0 + 6.2, 0, gold, Math.cos(a) * 0.9, 0, Math.sin(a) * 0.9);
      k.SPH(0.32, k.bx + Math.sin(a) * 2.2, k.r0 + 8.4, Math.cos(a) * 2.2, gold);
    }
  });

  def('hk_changshanan', '#a4473c', c => {
    const k = kit(c), orange = k.stMat('#b4533f', 0.65, 0.12), cream = k.stMat('#e2d8c8', 0.8, 0.05);
    for (let i = 0; i < 11; i++) {
      const t = i / 10, z = -k.bl * 0.47 + k.bl * 0.94 * t;
      k.B(k.bd + 3, 0.42, k.bl / 11 + 0.6, k.bx, k.r0 + 0.6 + 1.9 * Math.sin(Math.PI * t), z, orange,
        -Math.cos(Math.PI * t) * 0.3, 0, 0);
    }
    k.B(k.bd * 0.55, 0.16, k.bl * 0.9, k.bx, k.r0 + 2.5, 0, cream);
    k.B(0.7, 2.6, k.bl * 0.86, k.bx + 2, k.r0 + 1.4, 0, orange);
  });

  def('hk_xiangtanbei', '#7f9a86', c => {
    const k = kit(c), pink = k.stMat('#d7b9c0', 0.7, 0.05), green = k.stMat('#6f9470', 0.75, 0.05);
    for (let i = 0; i < 6; i++) {
      const a = -1 + i * 0.4;
      const p = k.SPH(2.4, k.bx + Math.sin(a) * 2.4, k.r0 + 0.9, Math.cos(a) * k.bl * 0.20, pink, 1, 0.42, 1.5);
      p.rotation.x = -Math.cos(a) * 0.3; p.rotation.z = Math.sin(a) * 0.4;
    }
    k.SPH(1.2, k.bx, k.r0 + 1.4, 0, green, 1, 0.8, 1);
    k.B(k.bd + 2, 0.4, k.bl + 2, k.bx, k.r0, 0, green);
  });

  def('hk_shaoshannan', '#9c2f28', c => {
    const k = kit(c), red = k.stMat('#a8342c', 0.7, 0.1), gold = k.stMat('#d8b04a', 0.45, 0.35), stone = k.stMat('#cfc8ba', 0.9, 0.03);
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2 - Math.PI / 2;
      k.B(4.2, 0.16, 0.55, k.bx + Math.cos(a) * 2.0, k.r0 + 4.0 + Math.sin(a) * 2.0, 0, red, 0, 0, -a);
    }
    k.CYL(0.5, 0.65, 6, 8, k.bx, k.r0 + 2.8, 0, red);
    k.CYL(0.14, 0.18, 7, 6, k.fx - 0.8, k.r0 + 2.2, k.bl * 0.32, gold);
    k.B(1.8, 1.1, 0.12, k.fx - 0.8, k.r0 + 5.4, k.bl * 0.32, red);
    [1, -1].forEach(s => k.B(3.6, 4.6, 2.6, k.fx + 1.2, k.r0 + 2.3, s * k.bl * 0.30, stone));
  });

  def('hk_loudinan', '#8d918d', c => {
    const k = kit(c), stone = k.stMat('#8f938c', 0.95, 0.02), dark = k.stMat('#6f736c', 0.9, 0.03);
    k.along(9, (z, i) => k.B(k.bd * 0.55, 0.9 + ((i * 5) % 3) * 0.35, 1.4, k.fx - 1.1, 2.2, z, stone), 0.9);
    k.B(k.bd + 4, 1.1, k.bl + 3, k.bx, k.r0, 0, dark);
    k.along(13, (z) => k.B(1.1, 1.1, 1.1, k.fx + 0.6, k.r0 + 1.0, z, stone), 0.96);
    [1, -1].forEach(s => k.B(4.4, 4.0, 4.0, k.fx + 1.6, k.r0 + 2.0, s * k.bl * 0.32, stone));
  });

  def('hk_shaoyangbei', '#8a6f52', c => {
    const k = kit(c), rock = k.stMat('#9a7c5a', 0.95, 0.02), dark = k.stMat('#2f2a26', 0.9, 0.03);
    [1, -1].forEach(s => k.B(4.6, 7.0, 3.6, k.fx + 1.2, k.r0 + 3.5, s * k.bl * 0.22, rock, 0, 0, s * 0.04));
    k.B(5.0, 1.4, k.bl * 0.62, k.fx + 1.2, k.r0 + 7.4, 0, rock, 0, 0, 0.02);
    k.B(0.8, 2.6, 3.0, k.fx - 1.0, k.r0 + 1.4, 0, dark);
  });

  def('hk_xinhuannan', '#7d9a56', c => {
    const k = kit(c), green = k.stMat('#7f9a58', 0.8, 0.04), water = k.stMat('#dfeef0', 0.7, 0.05), alt = k.stMat('#8fa868', 0.8, 0.04);
    for (let i = 0; i < 4; i++)
      k.B(k.bd + 4 - i * 3, 0.5, k.bl * (0.94 - i * 0.14), k.bx, k.r0 + i * 0.9, 0, i % 2 ? green : alt);
    for (let i = 0; i < 3; i++)
      k.B(k.bd * 0.6, 0.10, k.bl * 0.8, k.bx, k.r0 + i * 0.9 + 0.3, 0, water);
    k.B(0.5, 2.2, k.bl * 0.5, k.fx - 0.6, k.r0 + 1.2, 0, green);
  });

  def('hk_xupunan', '#5f7f8c', c => {
    const k = kit(c), teal = k.stMat('#5f8f9c', 0.65, 0.1), wood = k.stMat('#7a5c42', 0.85, 0.04);
    k.SPH(1, k.bx, k.r0 + 1.0, 0, teal, 5.0, 1.9, k.bl * 0.40);
    k.B(k.bd * 0.5, 0.3, k.bl * 0.6, k.bx, k.r0 - 0.1, 0, wood);
    for (let i = 0; i < 6; i++) {
      const z = -k.bl * 0.3 + i * k.bl * 0.12;
      k.B(0.16, 0.16, 5.2, k.bx, k.r0 + 0.3, z, wood, 0.5, 0, 0);
    }
    k.CYL(1.1, 1.1, 1.6, 10, k.fx - 1.0, k.r0 + 1.2, k.bl * 0.3, wood);
  });

  def('hk_huaihuanan', '#6b5844', c => {
    const k = kit(c), wood = k.stMat('#7a6048', 0.82, 0.05), tile = k.stMat('#4f5a52', 0.75, 0.08);
    pagoda(k, k.bx, 0, 3, '#8a6a4a', '#4f5a52', 3.0, 4.2);
    [1, -1].forEach(s => {
      k.B(k.bd + 3, 0.6, k.bl * 0.34, k.bx, k.r0 + 0.6, s * k.bl * 0.30, tile, 0.12, 0, 0);
      for (let i = -2; i <= 2; i++)
        k.B(0.5, 2.6, 0.5, k.fx - 0.8, 2.5, s * k.bl * 0.30 + i * 2.4, wood);
    });
    k.B(0.7, 3.0, k.bl * 0.86, k.fx - 0.7, 2.7, 0, wood);
  });

  /* ---------- 长昆段 ---------- */
  def('hk_zhijiang', '#8d918d', c => {
    const k = kit(c), stone = k.stMat('#d6d2c6', 0.9, 0.02), trim = k.stMat('#7d827c', 0.85, 0.05);
    [0.3, -0.3].forEach(f => k.B(2.2, 6.4, 2.2, k.fx + 1.2, k.r0 + 3.2, f * k.bl, stone));
    k.B(2.0, 1.0, k.bl * 0.72, k.fx + 1.2, k.r0 + 6.9, 0, trim);
    [[0, 3.2], [0.42, 2.4], [-0.42, 2.4]].forEach(function (a) {
      k.TOR(a[1], 0.28, k.fx - 0.6, a[1] + 1.2, a[0] * k.bl, trim, 0, Math.PI / 2, 0);
    });
  });

  def('hk_xinhuangxi', '#4f7a4a', c => {
    const k = kit(c), green = k.stMat('#55804c', 0.8, 0.04), dark = k.stMat('#3f5f3a', 0.85, 0.03);
    for (let i = 0; i < 4; i++)
      k.CONE(5.2 - i * 1.0, 3.2, 12, k.bx, k.r0 + 1.6 + i * 1.0, 0, i % 2 ? green : dark);
    k.CYL(0.6, 1.0, 2.0, 8, k.bx, k.r0 + 0.6, 0, dark);
    k.B(k.bd + 3, 0.5, k.bl + 2, k.bx, k.r0 - 0.1, 0, green);
  });

  def('hk_tongrennan', '#8a4b3c', c => {
    const k = kit(c), red = k.stMat('#8f4f3f', 0.85, 0.05), cream = k.stMat('#e0d8c6', 0.8, 0.05);
    k.CYL(2.6, 4.2, 5.2, 12, k.bx, k.r0 + 2.6, k.bl * 0.08, red);
    k.SPH(5.6, k.bx, k.r0 + 5.6, k.bl * 0.08, red, 1.1, 0.55, 1.1);
    [1, -1].forEach(s => k.B(k.bd + 2, 0.45, k.bl * 0.34, k.bx, k.r0 + 0.4, s * k.bl * 0.30, cream, s * 0.2, 0, 0));
  });

  def('hk_sansui', '#6f7f6a', c => {
    const k = kit(c), silver = k.stMat('#d6dde0', 0.4, 0.4);
    fins(k, 9, '#7a6248', 1.6, 4.2, 0.6);
    k.TOR(3.4, 0.28, k.bx, k.r0 + 4.4, 0, silver, 0, Math.PI / 2, 0);
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2;
      k.CONE(0.5, 1.6, 6, k.bx + Math.sin(a) * 3.4, k.r0 + 5.4, Math.cos(a) * 3.4, silver);
    }
  });

  def('hk_kailinan', '#5a6f5f', c => {
    const k = kit(c), wood = k.stMat('#6f5f48', 0.85, 0.04), tile = k.stMat('#4f5a52', 0.75, 0.08);
    for (let i = 0; i < 3; i++) {
      k.B(k.bd + 4 - i * 3, 0.45, k.bl + 2 - i * 7, k.bx, k.r0 + i * 1.05, 0, tile, -0.05, 0, 0);
      [1, -1].forEach(s => k.CONE(0.7, 1.6, 6, k.bx, k.r0 + i * 1.05 + 0.6,
        s * (k.bl / 2 + 1 - i * 3.5), tile, 0, s * 0.7, 0));
    }
    k.along(8, (z) => k.B(0.45, 3.2, 0.45, k.fx - 0.7, 2.8, z, wood), 0.9);
  });

  def('hk_guidingbei', '#6f9ab0', c => {
    const k = kit(c), glass = k.stMat('#7fa6bd', 0.3, 0.4), tea = k.stMat('#5f8a4f', 0.85, 0.03);
    k.B(k.bd * 0.6, 2.2, k.bl * 0.6, k.bx, k.r0 + 1.1, 0, glass);
    [[-0.24, 2.6], [0, 3.6], [0.24, 2.4]].forEach(function (a) {
      k.SPH(a[1], k.bx, k.r0 + a[1] * 0.3, a[0] * k.bl, tea, 1.6, 0.55, 1);
    });
    k.along(9, (z) => k.B(0.5, 1.8, 0.4, k.fx - 0.6, 2.1, z, glass), 0.94);
  });

  def('hk_guiyangdong', '#7b848c', c => {
    const k = kit(c), karst = k.stMat('#828b84', 0.95, 0.02), green = k.stMat('#6f8a6f', 0.9, 0.03);
    [[-0.30, 4.0], [0.02, 6.4], [0.30, 4.6], [-0.16, 3.2], [0.18, 3.4]].forEach(function (a, i) {
      k.CONE(2.2, a[1], 7, k.bx + (i % 2 ? 3 : -2), k.r0 + a[1] / 2, a[0] * k.bl, i % 3 ? karst : green);
    });
    k.B(2.6, 2.2, 3.4, k.fx - 0.9, k.r0 + 1.0, k.bl * 0.30, k.stMat('#2f3436', 0.9, 0.02));
  });

  def('hk_guiyangbei', '#8fa3b0', c => {
    const k = kit(c), frame = k.stMat('#9aa8b0', 0.4, 0.4), glass = k.stMat('#6f97ad', 0.28, 0.42);
    k.B(k.bd * 0.8, 0.3, k.bl * 0.92, k.bx, k.r0 + 0.2, 0, frame);
    for (let i = 0; i < 9; i++)
      k.B(0.22, 3.0, k.bl * 0.9, k.bx, k.r0 + 1.7, (i - 4) * k.bl * 0.10, frame);
    for (let i = 0; i < 4; i++)
      k.B(k.bd * 0.8, 0.16, 0.16, k.bx, k.r0 + 0.9 + i * 0.7, 0, frame);
    k.B(k.bd * 0.62, 0.12, k.bl * 0.86, k.bx, k.r0 + 1.55, 0, glass);
    [[-0.32, 4.6], [0.32, 5.4]].forEach(function (a) {
      k.CONE(2.6, a[1], 7, k.bx + 4, k.r0 + a[1] / 2, a[0] * k.bl, k.stMat('#7d8a84', 0.9, 0.03));
    });
  });

  def('hk_guian', '#9aa7ae', c => {
    const k = kit(c), white = k.stMat('#e3e7e8', 0.6, 0.15), dark = k.stMat('#2f3d46', 0.4, 0.3);
    [1, -1].forEach(s => {
      k.B(k.bd * 0.55, 0.3, k.bl * 0.46, k.bx, k.r0 + 2.6, s * k.bl * 0.18, white, s * 0.34, 0, 0);
      k.CYL(0.2, 0.26, 5.6, 6, k.bx + 1.4, k.r0 + 2.6, s * k.bl * 0.40, dark);
    });
    k.along(7, (z) => k.B(2.6, 0.12, 1.6, k.bx, k.r0 + 0.6, z, dark), 0.8);
  });

  def('hk_pingbannan', '#8d918d', c => {
    const k = kit(c), stone = k.stMat('#8f938c', 0.95, 0.02), dark = k.stMat('#6f736c', 0.9, 0.03);
    k.B(k.bd + 4, 1.0, k.bl + 3, k.bx, k.r0, 0, dark);
    k.along(15, (z) => k.B(1.0, 1.0, 1.0, k.fx + 0.4, k.r0 + 0.9, z, stone), 0.96);
    [1, -1].forEach(s => k.B(4.0, 4.6, 3.4, k.fx + 1.4, k.r0 + 2.3, s * k.bl * 0.28, stone));
    k.B(2.4, 2.6, 2.4, k.bx, k.r0 + 1.9, k.bl * 0.34, stone);
    k.B(1.6, 1.8, 0.5, k.fx - 0.7, 2.9, 0, k.stMat('#2f2a26', 0.9, 0.03));
  });

  def('hk_anshunxi', '#5f7f8c', c => {
    const k = kit(c), water = k.stMat('#dfeef2', 0.6, 0.08), green = k.stMat('#5f8a5f', 0.9, 0.03);
    k.SPH(5.0, k.bx, k.r0 - 1.0, 0, green, 1.6, 0.7, 1.1);
    for (let i = 0; i < 3; i++)
      k.B(0.9, 4.2, 1.6, k.fx - i * 0.8, k.r0 + 2.4, -k.bl * 0.18 + i * 2.4, water);
    k.B(k.bd * 0.5, 0.25, k.bl * 0.5, k.bx, k.r0 + 3.8, 0, water);
  });

  def('hk_guanling', '#7a8371', c => {
    const k = kit(c), steel = k.stMat('#8f9aa0', 0.45, 0.35), cable = k.stMat('#c8d0d4', 0.4, 0.4);
    [1, -1].forEach(s => {
      k.B(k.bd * 0.36, 6.4, 2.4, k.bx - 2, k.r0 + 3.2, s * k.bl * 0.18, steel, 0, 0, s * 0.10);
      k.B(k.bd * 0.36, 6.4, 2.4, k.bx + 2, k.r0 + 3.2, s * k.bl * 0.18, steel, 0, 0, s * -0.10);
    });
    for (let i = 0; i < 6; i++) {
      const z = (i - 2.5) * k.bl * 0.12;
      k.ROD(new k.T.Vector3(k.bx - 4, k.r0 + 6.2, z), new k.T.Vector3(k.bx - 4, k.r0 + 0.4, z), 0.09, cable);
    }
    k.B(k.bd * 0.9, 0.4, k.bl * 0.8, k.bx, k.r0 + 0.4, 0, steel);
  });

  def('hk_puanxian', '#4f7a4a', c => {
    const k = kit(c), leaf = k.stMat('#5f8a4f', 0.8, 0.04), tea = k.stMat('#7d9a58', 0.8, 0.04);
    k.along(5, (z) => k.SPH(2.8, k.bx, k.r0 + 1.2, z, leaf, 1.1, 0.45, 1.8), -0.86);
    k.along(9, (z) => k.B(0.5, 2.0, 0.4, k.fx - 0.6, 2.2, z, tea), 0.94);
    k.B(k.bd + 2, 0.4, k.bl + 2, k.bx, k.r0, 0, tea);
  });

  def('hk_panzhou', '#b08a3e', c => {
    const k = kit(c), gold = k.stMat('#c9a349', 0.7, 0.08), trunk = k.stMat('#6b5136', 0.9, 0.03);
    [-0.28, 0, 0.28].forEach(function (f) {
      k.CYL(0.45, 0.6, 3.4, 7, k.bx, k.r0 + 1.7, f * k.bl, trunk);
      const cp = k.CONE(3.2, 3.4, 10, k.bx, k.r0 + 4.8, f * k.bl, gold);
      cp.scale.set(1.15, 1, 0.55);
    });
    k.B(k.bd + 3, 0.45, k.bl + 2, k.bx, k.r0, 0, gold);
  });

  def('hk_fuyuanbei', '#6b5a49', c => {
    const k = kit(c), stone = k.stMat('#a8a294', 0.9, 0.03), wood = k.stMat('#6f5a42', 0.85, 0.05), dark = k.stMat('#2f2a26', 0.9, 0.03);
    [0.3, -0.3].forEach(f => {
      k.B(2.6, 5.4, 2.6, k.fx + 1.2, k.r0 + 2.7, f * k.bl, stone);
      k.B(3.6, 0.7, 3.6, k.fx + 1.2, k.r0 + 5.8, f * k.bl, wood);
    });
    k.B(2.4, 0.8, k.bl * 0.72, k.fx + 1.2, k.r0 + 5.2, 0, wood);
    k.B(1.8, 2.2, 0.5, k.fx - 0.8, 2.9, 0, dark);
  });

  def('hk_qujingbei', '#6f8f9c', c => {
    const k = kit(c), paper = k.stMat('#e6e2d2', 0.85, 0.03), teal = k.stMat('#5f8f9c', 0.6, 0.15);
    k.CYL(2.0, 2.0, k.bl * 0.7, 14, k.bx, k.r0 + 2.0, 0, paper, Math.PI / 2, 0, 0);
    [1, -1].forEach(s => k.CYL(2.6, 2.6, 0.5, 14, k.bx, k.r0 + 2.0, s * k.bl * 0.35, teal, Math.PI / 2, 0, 0));
    k.B(2.2, 0.2, k.bl * 0.5, k.bx, k.r0 + 3.4, 0, teal);
    k.B(k.bd * 0.7, 0.18, k.bl * 0.9, k.bx, 1.28, 0, k.stMat('#6fa8bf', 0.3, 0.4));
    k.along(7, (z) => k.B(0.6, 2.8, 0.5, k.fx - 0.7, 2.6, z, teal), 0.9);
  });

  def('hk_songming', '#6b5a49', c => {
    const k = kit(c), wood = k.stMat('#6f5a42', 0.85, 0.05), stone = k.stMat('#b8b2a2', 0.9, 0.03), red = k.stMat('#c0392b', 0.6, 0.1);
    [1, -1].forEach(s => k.B(2.0, 4.6, 2.0, k.fx + 2.0, k.r0 + 2.3, s * k.bl * 0.26, stone));
    k.B(1.8, 0.7, k.bl * 0.62, k.fx + 2.0, k.r0 + 4.5, 0, wood);
    [0, 0.4, -0.4].forEach(function (f) {
      k.TOR(1.6, 0.24, k.fx - 0.7, 2.8, f * k.bl, stone, 0, Math.PI / 2, 0);
    });
    [1, -1].forEach(s => k.SPH(0.42, k.fx - 1.6, k.r0 + 2.0, s * k.bl * 0.26, red));
  });

  def('hk_kunmingnan', '#b08a3e', c => {
    const k = kit(c), green = k.stMat('#3f7d6a', 0.55, 0.25), gold = k.stMat('#c9a349', 0.55, 0.3), red = k.stMat('#9c4038', 0.7, 0.1);
    /* 孔雀开屏：13 片羽屏自站房屋面中心向两侧展开 */
    const cx = k.bx, cy = k.r0 + 0.3, n = 13;
    for (let i = 0; i < n; i++) {
      const d = i - (n - 1) / 2, a = d * 0.16, len = 11 - Math.abs(d) * 0.5;
      k.B(1.0, len, 1.2, cx + Math.sin(a) * (len / 2), cy + Math.cos(a) * (len / 2), 0,
        i % 2 ? green : gold, 0, 0, -a);
      k.SPH(0.55, cx + Math.sin(a) * len, cy + Math.cos(a) * len, 0, i % 2 ? gold : green, 1, 1.3, 0.5);
    }
    k.SPH(1.5, cx, cy + 0.9, 0, red, 1.2, 0.9, 1);
    k.B(3.2, 0.7, k.bl * 0.86, k.bx, k.r0 + 0.35, 0, gold);
    k.along(9, (z) => k.B(0.6, 3.6, 0.5, k.fx - 0.6, 2.8, z, red), 0.9);
  });

  SIM.registerLine({
    id: 'hukun',
    name: '沪昆高铁',
    sub: '上海虹桥 → 昆明南',
    code: 'HKG',
    enabled: true,
    totalKm: 2252,
    startKm: 0,
    direction: '下行 · 上海虹桥 → 昆明南',
    trainNo: 'G1371',
    trainType: 'CR400AF · 10 款车型可切换',
    theme: { accent:'#2f8fb5', gold:'#e8b84b', cyan:'#5fd0d8' },
    spec: {
      maxSpeed: 350,
      control: 'CTCS-3 · 沪杭 310 / 杭长 350 / 长昆 300',
      track: 'CRTSⅠ/Ⅱ 型无砟轨道 · 长昆段桥隧比高',
      trainNo: 'G1371',
      train: 'CR400AF · ATP 350（10 款车型可切换）',
      unitPerKm: 36,
      geo: { lat0:31.194, lon0:121.320, lat1:24.880, lon1:102.832 }
    },
    stations: STATIONS,
    biomes: BIOMES,
    landmarks: LANDMARKS,
    atpSegments: ATP_SEGMENTS,
    atpWarnKm: 20,
    warnAheadKm: 8,
    junctions: JUNCTIONS,
    weatherPool: [['clear',.46],['storm',.18],['thunder',.22],['snow',.09],['wind',.05]],
    segments: SEGMENTS,
    services: SERVICES,
    signals: {
      home: ['黄','绿','红','黄','月白'],
      block: ['绿','红','黄'],
      text: { G:'绿灯 · 前方≥3闭塞分区空闲', GY:'绿黄灯 · 前方2分区空闲', Y:'黄灯 · 前方1分区空闲', R:'红灯 · 禁止越过' }
    }
  });
})(window);