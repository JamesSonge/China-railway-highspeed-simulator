/* ==========================================================================
 * js/lines/huhanrong.js — 沪汉蓉客专（上海 → 成都东，1987 km，50 站）
 * --------------------------------------------------------------------------
 * 四横之四 · 全线分段速度差异最大：300 → 250 → 200 → 160 → 200
 * 本文件只调 SIM.registerLine 与两个母题扩展点，不改引擎。
 *
 * 【线路构成（与产品口径一致）】
 *   · 上海 — 南京   称「沪宁城际」（正线止于南京站 K300，断头）
 *   · 南京 — 成都   称「宁蓉线」（自南京南 K313 起，跨大胜关长江大桥）
 *   · 南京分两路：沪宁城际正线自仙林（K288）继续到南京站（K300.2）为止，
 *     不再向西延伸；本务（及所有沪汉蓉直通车）在仙林经「仙宁联络线」分岔
 *     引入南京南（K313），再经大胜关长江大桥接宁蓉线。
 *     → 模拟里：仙林设「南京枢纽 · 仙林分岔」接口（junctions），
 *       以两股分岔高架 + 线路牌表达「一路断头、一路贯通」；
 *       南京站不在正线站序内（车不经过它），故不作为 stations 站点。
 *   · 大胜关长江大桥只做在宁蓉线上（本线），不与京沪高铁重复建模。
 *   · 京沪高铁、南京地铁 S3 线不在本线建模范围（按需求剔除）。
 *
 * 【里程口径（务必看）】
 *   1) 四横规划口径：南京—武汉—重庆—成都 1922 km（2008《中长期铁路网规划》）。
 *   2) 公开「沪汉蓉快速客运通道」口径：上海—成都 2078 km（含沪宁段，旧径路）。
 *   3) 本线采用【现行径路逐段累加】口径：
 *        沪宁城际 上海—仙林 288 km（正线全长 301 km 止于南京站 K300.2）
 *      + 仙宁联络线 仙林—南京南 25 km（枢纽内径路，视觉展开）
 *      + 宁蓉线   南京南—成都东 1674 km
 *      = 1987 km（末站成都东 K1987，与 totalKm 严格相等）
 *      注：仙林—南京站 12 km 落在断头支线上，不计入通过径路。
 *      分段：合宁 157 / 合武 359 / 汉宜 292 / 宜万 275 / 渝利 278 / 成遂渝 313
 *   差异说明见 docs/研究_沪汉蓉车站.md（1922→1987 的 65 km 为口径与径路差）。
 *
 * 【速度口径】
 *   沪宁城际 300（设计 350 / 现图 300–310，本线取 300，对应「300→250→200→160」）
 *   仙宁联络线 250 · 合宁 250 · 合武 250 · 汉宜 200 · 宜万 160 · 渝利 200 · 成遂渝 200
 *   全线贯通标志：2013-12-28 渝利铁路通车（成遂渝 2009 已先行）。
 *   ⚠ 规划文件另列「成渝段 350」，那是并行的成渝客专（成都东—重庆北 308 km），
 *     沪汉蓉直通车（D3056 等）实际经遂宁，故本线末段取 200。
 *
 * 【数据可信度】
 *   站序、站间里程取公开站表累加（沪宁城际 21 站表、沪汉蓉通道 40 站表）；
 *   沪宁段里程为官方逐站里程（高）；宁蓉段为通道站表里程（中）；
 *   站台/股道取公开资料，标 approx:false 的为核实值，标 approx:true 的为示意值。
 * ========================================================================== */
(function (global) {
  const SIM = global.SIM = global.SIM || {};

  /* ---------- 站表 ----------
   * kind: terminal 起终点 / hub 枢纽 / major 大站 / small 一般站
   * noService: true = 已停办客运（不进入停站表，但保留站房）
   */
  const STATIONS = [
    /* ===== 沪宁城际 K0–K288（上海 → 仙林）===== */
    { name:'上海',     motif:'shanghai',   km:0,     plat:7,  tracks:15, kind:'terminal',
      style:'7台15线 · 钟塔 + 石库门门洞 + 万国建筑柱廊 · 沪宁城际起点', terrain:'长江三角洲 · 黄浦江畔', approx:false },
    { name:'安亭北',   motif:'auto',       km:29.2,  plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 汽车城轮辐立面 + 厂房锯齿屋面', terrain:'长江三角洲 · 安亭汽车城', approx:true },
    { name:'花桥',     motif:'plain',      km:40.5,  plat:2,  tracks:4,  kind:'small', noService:true,
      style:'2台4线 · 高架站 · 商务城简洁立面（2020-04-10 起停办客运）', terrain:'长江三角洲 · 花桥商务城', approx:true },
    { name:'昆山南',   motif:'kunqu',      km:50.0,  plat:4,  tracks:12, kind:'major',
      style:'4台12线 · 城际场2台6线 · 昆曲水袖屋面 + 并蒂莲', terrain:'长江三角洲 · 昆山玉山', approx:false },
    { name:'阳澄湖',   motif:'yangcheng',  km:59.2,  plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 三层水波檐 + 芦苇格栅', terrain:'长江三角洲 · 阳澄湖', approx:true },
    { name:'苏州园区', motif:'jinji',      km:74.3,  plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 金鸡湖双塔玻璃体量 + 湖面反光带', terrain:'长江三角洲 · 苏州工业园区', approx:true },
    { name:'苏州',     motif:'garden2',    km:83.9,  plat:7,  tracks:16, kind:'hub',
      style:'7台16线 · 城际场3台7线 · 园林漏窗 + 粉墙黛瓦', terrain:'长江三角洲 · 姑苏古城', approx:false },
    { name:'苏州新区', motif:'canal',      km:94.4,  plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 大运河单孔石拱 + 驳岸石阶', terrain:'长江三角洲 · 浒墅关运河', approx:true },
    { name:'无锡新区', motif:'silk',       km:113.2, plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 丝绸褶皱竖向幕墙', terrain:'长江三角洲 · 无锡新区', approx:true },
    { name:'无锡',     motif:'erquan',     km:126.1, plat:7,  tracks:14, kind:'hub',
      style:'7台14线 · 城际场3台7线 · 二泉月洞门 + 太湖帆影檐', terrain:'长江三角洲 · 太湖北岸', approx:false },
    { name:'惠山',     motif:'clay',       km:139.8, plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 惠山泥人圆润体量 + 古镇双坡', terrain:'长江三角洲 · 无锡惠山', approx:true },
    { name:'戚墅堰',   motif:'loco',       km:154.1, plat:4,  tracks:12, kind:'major',
      style:'4台12线 · 城际场2台4线 · 机车厂锯齿屋顶 + 齿轮盘', terrain:'长江三角洲 · 常州戚墅堰', approx:false },
    { name:'常州',     motif:'pagoda7',    km:165.5, plat:5,  tracks:12, kind:'major',
      style:'5台12线 · 城际场2台6线 · 天宁寺七级浮屠侧置塔', terrain:'长江三角洲 · 常州天宁', approx:false },
    { name:'丹阳',     motif:'lens',       km:209.6, plat:4,  tracks:11, kind:'major',
      style:'4台11线 · 城际场2台6线 · 眼镜双环幕墙 + 齐梁石刻', terrain:'长江三角洲 · 丹阳', approx:false },
    { name:'丹徒',     motif:'brush',      km:224.5, plat:4,  tracks:10, kind:'small',
      style:'4台10线 · 城际场2台4线 · 米芾书法笔锋曲面', terrain:'宁镇丘陵 · 镇江丹徒', approx:true },
    { name:'镇江',     motif:'jinshan',    km:237.5, plat:5,  tracks:11, kind:'major',
      style:'5台11线 · 城际场2台6线 · 金山寺慈寿塔 + 江天禅寺飞檐', terrain:'宁镇丘陵 · 长江与京杭运河交汇', approx:false },
    { name:'宝华山',   motif:'plain',      km:274.0, plat:2,  tracks:4,  kind:'small', noService:true,
      style:'2台4线 · 律宗名山山麓（2020-04-10 起停办客运）', terrain:'宁镇丘陵 · 句容宝华山', approx:true },
    { name:'仙林',     motif:'campus',     km:288.0, plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 大学城书架格栅 + 斜屋面 · 仙宁联络线分岔点', terrain:'宁镇丘陵 · 仙林大学城', approx:true },

    /* ===== 南京枢纽 K288–K313（仙林分岔 → 南京南）===== */
    { name:'南京南',   motif:'mingwall',   km:313,   plat:15, tracks:28, kind:'hub',
      style:'15台28线 · 3场 · 明城墙与中华门瓮城 · 宁蓉线起点', terrain:'长江下游 · 金陵雨花台', approx:false },

    /* ===== 宁蓉线 K313–K829（合宁 + 合武）===== */
    { name:'全椒',     motif:'scholar',    km:369,   plat:2,  tracks:6,  kind:'small',
      style:'2台6线 · 儒林外史书卷 + 笔架山脊', terrain:'江淮丘陵 · 滁州全椒', approx:true },
    { name:'肥东',     motif:'dujiang',    km:448,   plat:2,  tracks:6,  kind:'small',
      style:'2台6线 · 渡江帆影 + 桅杆列', terrain:'江淮丘陵 · 合肥肥东', approx:true },
    { name:'合肥南',   motif:'huipai',     km:470,   plat:12, tracks:26, kind:'hub',
      style:'12台26线 · 一站两场（沪汉蓉场 + 京福场）· 徽派马头墙', terrain:'江淮丘陵 · 合肥包河', approx:false },
    { name:'六安',     motif:'dabie',      km:557,   plat:4,  tracks:9,  kind:'major',
      style:'4台9线 · 大别山双峰山门 + 红色碑体', terrain:'大别山北麓 · 六安', approx:true },
    { name:'金寨',     motif:'general',    km:609,   plat:2,  tracks:6,  kind:'small',
      style:'2台6线 · 将军县纪念碑 + 层叠山峦', terrain:'大别山腹地 · 金寨梅山', approx:true },
    { name:'麻城北',   motif:'azalea',     km:718,   plat:2,  tracks:6,  kind:'small',
      style:'2台6线 · 麻城杜鹃花瓣冠 + 山檐', terrain:'大别山南麓 · 麻城', approx:true },
    { name:'红安西',   motif:'oldstreet',  km:757,   plat:2,  tracks:6,  kind:'small',
      style:'2台6线 · 长胜街青砖街屋 + 石牌坊', terrain:'大别山南麓 · 红安', approx:true },
    { name:'汉口',     motif:'jianghan',   km:829,   plat:10, tracks:20, kind:'hub',
      style:'10台20线 · 江汉关钟楼 + 穹顶 + 科林斯柱廊', terrain:'江汉平原 · 武汉汉口', approx:false },

    /* ===== 宁蓉线 K829–K1121（汉宜）===== */
    { name:'汉川',     motif:'reed',       km:875,   plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 汈汊湖芦苇荡 + 木栈桥', terrain:'江汉平原 · 汉川水乡', approx:true },
    { name:'天门南',   motif:'tea',        km:912,   plat:2,  tracks:6,  kind:'small',
      style:'2台6线 · 茶圣陆羽茶盏 + 石牌楼', terrain:'江汉平原 · 天门', approx:true },
    { name:'仙桃西',   motif:'gym',        km:943,   plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 体操之乡彩带曲面 + 弧形雨棚', terrain:'江汉平原 · 仙桃', approx:true },
    { name:'潜江',     motif:'shell',      km:963,   plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 小龙虾虾壳弧顶 + 水杉列', terrain:'江汉平原 · 潜江', approx:true },
    { name:'荆州',     motif:'jingzhou',   km:1033,  plat:3,  tracks:8,  kind:'major',
      style:'3台8线 · 荆州古城墙 + 宾阳楼 + 垛口', terrain:'江汉平原 · 荆州古城', approx:false },
    { name:'枝江北',   motif:'peach',      km:1077,  plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 枝江桃花瓣冠 + 江岸台地', terrain:'江汉平原 · 枝江', approx:true },
    { name:'宜昌东',   motif:'threegorges',km:1121,  plat:5,  tracks:9,  kind:'hub',
      style:'5台9线 · 三峡重力坝剖面 + 泄洪弧 · 宜万段起点', terrain:'鄂西山地 · 宜昌伍家岗', approx:false },

    /* ===== 宁蓉线 K1121–K1396（宜万 · 桥隧博物馆）===== */
    { name:'野三关',   motif:'pass',       km:1234,  plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 关隘山门 + 双峰夹峙 · 野三关隧道东口', terrain:'武陵山北缘 · 巴东野三关', approx:true },
    { name:'高坪',     motif:'cave',       km:1261,  plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 溶洞洞口 + 钟乳列柱', terrain:'武陵山腹地 · 建始高坪', approx:true },
    { name:'建始',     motif:'tujia',      km:1300,  plat:3,  tracks:5,  kind:'small',
      style:'3台5线 · 土家三滴水门楼 + 摆手舞栏杆', terrain:'武陵山腹地 · 建始业州', approx:false },
    { name:'恩施',     motif:'stilt',      km:1335,  plat:3,  tracks:5,  kind:'major',
      style:'3台5线 · 土家吊脚楼悬挑 + 檐角起翘 · 宜万最大市级中间站', terrain:'武陵山腹地 · 恩施清江', approx:false },
    { name:'利川',     motif:'tenglong',   km:1396,  plat:2,  tracks:6,  kind:'major',
      style:'2台6线 · 腾龙洞洞口 + 水杉塔 · 宜万/渝利分界', terrain:'武陵山西缘 · 利川', approx:false },

    /* ===== 宁蓉线 K1396–K1674（渝利）===== */
    { name:'石柱县',   motif:'xituo',      km:1491,  plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 西沱云梯街石阶叠落 + 土家花窗', terrain:'川东平行岭谷 · 石柱', approx:true },
    { name:'丰都',     motif:'minghill',   km:1540,  plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 名山层叠殿宇 + 鬼城牌坊', terrain:'川东平行岭谷 · 丰都', approx:true },
    { name:'涪陵北',   motif:'stonefish',  km:1582,  plat:3,  tracks:7,  kind:'major',
      style:'3台7线 · 白鹤梁石鱼 + 水位刻线立面', terrain:'川东平行岭谷 · 涪陵长江', approx:true },
    { name:'长寿北',   motif:'longevity',  km:1606,  plat:2,  tracks:6,  kind:'small',
      style:'2台6线 · 寿字圆窗 + 葫芦顶', terrain:'川东平行岭谷 · 长寿菩提山', approx:true },
    { name:'重庆北',   motif:'mountaincity',km:1674, plat:14, tracks:29, kind:'hub',
      style:'14台29线 · 山城层叠吊脚楼群 + 坡地台基 · 宁蓉/渝利/成遂渝节点', terrain:'川东平行岭谷 · 重庆两江新区', approx:false },

    /* ===== 宁蓉线 K1674–K1987（成遂渝）===== */
    { name:'合川',     motif:'fishingcity',km:1740,  plat:2,  tracks:6,  kind:'small',
      style:'2台6线 · 钓鱼城城墙 + 钓鱼台 + 三江汇流', terrain:'川东平行岭谷 · 合川嘉陵江', approx:true },
    { name:'潼南',     motif:'rapeseed',   km:1789,  plat:2,  tracks:6,  kind:'small',
      style:'2台6线 · 油菜花田坡檐 + 双江古镇屋顶', terrain:'川中丘陵 · 潼南', approx:true },
    { name:'遂宁',     motif:'porcelain',  km:1841,  plat:4,  tracks:9,  kind:'major',
      style:'4台9线 · 宋瓷瓶形塔身 + 莲纹带', terrain:'川中丘陵 · 遂宁船山', approx:true },
    { name:'大英东',   motif:'saltlake',   km:1868,  plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 盐湖结晶折面 + 死海浮台', terrain:'川中丘陵 · 大英', approx:true },
    { name:'淮口南',   motif:'cloudfort',  km:1920,  plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 云顶石城石墙 + 沱江湾', terrain:'川中丘陵 · 金堂淮口', approx:true },
    { name:'成都东',   motif:'sanxingdui', km:1987,  plat:14, tracks:26, kind:'terminal',
      style:'14台26线 · 三星堆青铜面具眼形 + 川西竹编幕墙 · 全线终点', terrain:'成都平原 · 成都成华', approx:false }
  ];

  /* ---------- 地貌分区（9 段，覆盖 0–1987） ---------- */
  const BIOMES = [
    { from:0,    to:165,  id:'delta',    name:'长江三角洲 · 水乡城市群',
      ground:'#7a8c68', field:['#94a564','#a9b374','#7f9a5c'], leaf:['#42743a','#568940','#376a34'],
      mountain:'#6f857c', sky:'#90bfe0', treeDensity:0.85, houseDensity:1.9, hill:0.05, water:0.85 },
    { from:165,  to:313,  id:'ningzhen', name:'宁镇丘陵 · 长江下游',
      ground:'#728a5c', field:['#8fa55c','#a4b16c','#769255'], leaf:['#3f7439','#538940','#366833'],
      mountain:'#6b8479', sky:'#8dc0e4', treeDensity:1.25, houseDensity:1.0, hill:0.95, water:0.6 },
    { from:313,  to:470,  id:'jianghuai',name:'江淮丘陵 · 滁河',
      ground:'#7f9560', field:['#9caa5d','#b3ab68','#839a56','#bfb276'], leaf:['#47763a','#5a8840','#3b6934'],
      mountain:'#778c80', sky:'#92c1e4', treeDensity:1.05, houseDensity:1.1, hill:0.45, water:0.45 },
    { from:470,  to:610,  id:'dabie',    name:'大别山北麓 · 茶山竹海',
      ground:'#68854f', field:['#87a052','#9ea862','#6f8a4a'], leaf:['#37652f','#487837','#2d5a2b'],
      mountain:'#5f7767', sky:'#8bb8dc', treeDensity:1.75, houseDensity:0.5, hill:1.75, water:0.3 },
    { from:610,  to:829,  id:'edong',    name:'大别山南麓 · 鄂东丘陵',
      ground:'#6d8854', field:['#8ba253','#a3a862','#72904c'], leaf:['#3a6b32','#4b7d3b','#305c2e'],
      mountain:'#647c6c', sky:'#8ebadd', treeDensity:1.5, houseDensity:0.6, hill:1.35, water:0.4 },
    { from:829,  to:1121, id:'jianghan', name:'江汉平原 · 湖网水乡',
      ground:'#81975e', field:['#a6ac5f','#bab06a','#8d9e56','#c4b978'], leaf:['#477639','#5a8840','#3b6833'],
      mountain:'#788c81', sky:'#8fbde1', treeDensity:0.9, houseDensity:1.15, hill:0.04, water:0.95 },
    { from:1121, to:1396, id:'wuling',   name:'武陵山 · 喀斯特桥隧区',
      ground:'#5f7a4c', field:['#7d9450','#939c5c','#698447'], leaf:['#33602c','#447234','#2a5528'],
      mountain:'#576f60', sky:'#88b4d8', treeDensity:1.9, houseDensity:0.35, hill:2.2, water:0.5 },
    { from:1396, to:1674, id:'linggu',   name:'川东平行岭谷 · 长江上游',
      ground:'#6a8452', field:['#8aa052','#a0a660','#718c4b'], leaf:['#386630','#497838','#2e582c'],
      mountain:'#61796a', sky:'#8cb6d9', treeDensity:1.55, houseDensity:0.7, hill:1.5, water:0.55 },
    { from:1674, to:1987, id:'sichuan',  name:'四川盆地 · 成都平原',
      ground:'#7f9460', field:['#a4ab5e','#b9b06c','#8b9c55','#c6ba77'], leaf:['#447337','#568540','#3a6533'],
      mountain:'#778b80', sky:'#93bcdd', treeDensity:1.0, houseDensity:1.45, hill:0.12, water:0.7 }
  ];

  /* ---------- 地标 ----------
   * kind: bridge | cableBridge | river | tunnel | city | portal | airport
   * length 为视觉世界单位（按真实参数艺术化缩放，非测绘数据）。
   */
  const LANDMARKS = [
    { kind:'city', name:'上海 · 外滩天际线', km:18, length:200,
      note:'苏州河与外滩万国建筑群（城市天际线示意）', approx:true },
    { kind:'city', name:'南京 · 玄武湖与明城墙', km:300, length:200,
      note:'沪宁城际正线终点南京站所在：玄武湖畔，断头支线（K300.2）不向西延伸', approx:true },
    { kind:'cableBridge', name:'南京大胜关长江大桥', km:320, length:420,
      note:'全长 9.273km · 六线铁路 · 实际为 2×336m 连续钢桁拱（此处以双塔斜拉近似）· 本线只取宁蓉双线', approx:true },
    { kind:'river', name:'滁河特大桥', km:340, length:150,
      note:'合宁段跨滁河（示意）', approx:true },
    { kind:'tunnel', name:'长岭关隧道', km:674, length:150,
      note:'全长 5488m · 合武段皖鄂界隧道（位置示意）', approx:true },
    { kind:'tunnel', name:'大别山隧道', km:690, length:240,
      note:'全长 13256m · 合武段最长隧道 · 当时国内最长单洞双线客专隧道', approx:true },
    { kind:'river', name:'汉江特大桥', km:850, length:180,
      note:'汉宜段跨汉江（示意）', approx:true },
    { kind:'cableBridge', name:'宜昌长江大桥', km:1126, length:300,
      note:'宜万铁路出宜昌东即跨长江 · 结构型式为示意（主跨约 275m 级）', approx:true },
    { kind:'bridge', name:'火光村桥群', km:1132, length:220,
      note:'宜万起点 8 座铁路桥、3 层立交，亚洲最大铁路桥群（总长 4043.52m）', approx:true },
    { kind:'tunnel', name:'野三关隧道', km:1234, length:280,
      note:'全长 13833m · 宜万第一长隧 · 穿越清江 3 条支流、88 次岩溶突水', approx:true },
    { kind:'bridge', name:'野三河特大桥', km:1252, length:150,
      note:'国内首座不对称拱桥 · 一端接大支坪隧道、一端为百米悬崖', approx:true },
    { kind:'bridge', name:'马水河特大桥', km:1272, length:160,
      note:'116+116m T 型刚构 · 单墩高 108m（约 30 层楼）', approx:true },
    { kind:'tunnel', name:'渝利段长隧道群', km:1520, length:200,
      note:'石柱—丰都段隧道密集（渝利全线桥隧比约 74%，位置示意）', approx:true },
    { kind:'river', name:'嘉陵江特大桥', km:1700, length:170,
      note:'合川—重庆北跨嘉陵江（示意）', approx:true },
    { kind:'river', name:'涪江特大桥', km:1836, length:160,
      note:'遂宁跨涪江（示意）', approx:true },
    { kind:'river', name:'沱江特大桥', km:1930, length:160,
      note:'淮口南跨沱江（示意）', approx:true },
    { kind:'city', name:'成都 · 天府天际线', km:1972, length:240,
      note:'龙泉山与天府新区天际线（示意）', approx:true }
  ];

  /* ---------- 区段（8 段，from/to 连续覆盖 0–1987） ----------
   * 全线贯通标志：2013-12-28 渝利铁路通车（成遂渝 2009 已先行）。
   */
  const SEGMENTS = [
    { id:'huning', name:'沪宁城际', from:0, to:288, opened:'2010-07-01',
      note:'上海—仙林 288km · 正线全长 301km（止于南京站 K300.2）· 运营 300km/h · 设计 350' },
    { id:'xianning', name:'仙宁联络线', from:288, to:313, opened:'2014-11-01',
      note:'仙林—南京南 25km · 沪宁城际与宁蓉线的转换通道 · 南京站方向为断头支线' },
    { id:'hening', name:'合宁段', from:313, to:470, opened:'2008-04-18',
      note:'南京南—合肥南 157km · 250km/h · 跨大胜关长江大桥 · 沪汉蓉最早通车段' },
    { id:'hewu', name:'合武段', from:470, to:829, opened:'2009-04-01',
      note:'合肥南—汉口 359km · 250km/h · 大别山隧道 13256m · 穿越大别山腹地' },
    { id:'hanyi', name:'汉宜段', from:829, to:1121, opened:'2012-07-01',
      note:'汉口—宜昌东 292km · 200km/h · 江汉平原湖网 · 跨汉江' },
    { id:'yiwan', name:'宜万段', from:1121, to:1396, opened:'2010-12-22',
      note:'宜昌东—利川 275km · 160km/h · 桥隧比 74%（159 隧 / 253 桥）·「桥隧博物馆」' },
    { id:'yuli', name:'渝利段', from:1396, to:1674, opened:'2013-12-28',
      note:'利川—重庆北 278km · 200km/h · 川东平行岭谷 · 石柱 / 丰都 / 涪陵北 · 全线贯通标志' },
    { id:'chengsuiyu', name:'成遂渝段', from:1674, to:1987, opened:'2009-07-07',
      note:'重庆北—成都东 313km · 200km/h · 经合川 / 遂宁（遂渝 2006、成遂 2009 分段建成）' }
  ];

  /* ---------- 本线车次（3 个；stops 站名与 stations[].name 一字不差） ---------- */
  const SERVICES = [
    { id:'D3056', name:'D3056 · 沪蓉直通', kind:'semi', defaultTrain:'crh380al',
      stops:['上海','苏州','无锡','常州','镇江','南京南','合肥南','六安','汉口','荆州','宜昌东','恩施','利川','重庆北','成都东'],
      note:'上海—成都东 · 停 15 站 · 全程分段 300/250/200/160/200' },
    { id:'D954', name:'D954 · 大站标杆', kind:'express', defaultTrain:'crh380bl',
      stops:['上海','南京南','合肥南','汉口','宜昌东','重庆北','成都东'],
      note:'上海虹桥—重庆北 · 仅停 7 站 · 宜万段 160 区间仍按图定运行' },
    { id:'D2206', name:'D2206 · 各站停车', kind:'local', defaultTrain:'crh380bl',
      stops:null,
      note:'逐站办理客运（花桥 / 宝华山 已停办，不办客）· ATP 随区段递减' },
    /* 动卧 CRH1E：只跑上海—成都（沪汉蓉），本线是其唯一准许线路 */
    { id:'D305', name:'动卧 · 上海→成都东', kind:'express', sleeper:true,
      defaultTrain:'crh1e',
      stops:['上海','南京南','合肥南','汉口','宜昌东','重庆北','成都东'],
      note:'动卧 · 沪汉蓉夜间铺位车 · 上海—成都东 · 宜万段 160 照图定运行' }
  ];

  /* ---------- 分段 ATP：全线速度差异最大的一条 ----------
   * 进入低速段前都落在办客站（汉口 200 / 宜昌东 160 / 重庆北 200），
   * 保证降速有站前制动距离，不产生「无法避免的违规」。
   * 仙宁联络线单列一段：南京枢纽（仙林分岔—南京南）按 250，
   * HUD 的「分段 ATP」栏会直接显示「仙宁联络线 250」，与分岔同步。
   */
  const ATP_SEGMENTS = [
    { from:0,    to:288,  atp:300, name:'沪宁城际 300' },
    { from:288,  to:313,  atp:250, name:'仙宁联络线 250' },
    { from:313,  to:470,  atp:250, name:'合宁段 250' },
    { from:470,  to:829,  atp:250, name:'合武段 250' },
    { from:829,  to:1121, atp:200, name:'汉宜段 200' },
    { from:1121, to:1396, atp:160, name:'宜万段 160' },
    { from:1396, to:1674, atp:200, name:'渝利段 200' },
    { from:1674, to:1987, atp:200, name:'成遂渝段 200' }
  ];

  /* ---------- 线路接口：南京枢纽（全线唯一分岔点） ---------- */
  const JUNCTIONS = [
    { km:293, name:'南京枢纽 · 仙林分岔', lines:['南京站 · 断头支线','南京南 · 宁蓉线'],
      note:'沪宁城际正线自仙林（K288）继续 12km 至南京站（K300.2）终止，不再向西；' +
           '本务经仙宁联络线在此分岔引入南京南（K313），跨大胜关长江大桥接宁蓉线。' +
           '南京站方向为断头支线，不办理通过作业；京沪高铁与南京地铁 S3 线不在本线范围。' }
  ];

  /* ==========================================================================
   * 线路专属母题（48 种）
   * 通过 SIM.MOTIF_EXT 注册，不改 world.js。约定：单参数 ctx。
   * 立面朝 −x（fx ≈ 14.75），站房沿 z 展开（长度 bl），站台在 −x 侧。
   * ========================================================================== */
  const MOTIF_EXT = SIM.MOTIF_EXT = SIM.MOTIF_EXT || {};
  const ROOF_EXT = SIM.MOTIF_ROOF_EXT = SIM.MOTIF_ROOF_EXT || {};

  function reg(name, roofHex, fn) { MOTIF_EXT[name] = fn; ROOF_EXT[name] = roofHex; }

  /* ---------- 母题构件工具 ---------- */
  /* 沿站房长边等距布 n 个点（z ∈ ±bl/2） */
  function along(c, n, fn) {
    for (let i = 0; i < n; i++) fn((i - (n - 1) / 2) * (c.bl / (n + 0.2)), i);
  }
  /* 立面壁柱列 */
  function pilasters(c, n, w, h, hex) {
    const m = c.stMat(hex, .74, .12);
    along(c, n, z => c.U.box(c.group, w, h, w, c.fx - .3, h / 2 + 1.0, z, m));
  }
  /* 层叠挑檐（n 层，逐层收进） */
  function eavesN(c, n, step, hex, shrink) {
    for (let i = 0; i < n; i++)
      c.U.box(c.group, c.bd + 4 - i * 1.5, .5, c.bl + 4 - i * (shrink || 9),
        c.bx, c.bh + 1.1 + i * step, 0, c.stMat(hex, .72, .12));
  }
  /* 屋面塔（塔身 + 檐 + 锥顶） */
  function towerAt(c, x, z, r, h, bodyHex, topHex) {
    const m = c.stMat(bodyHex, .72, .1), g = c.stMat(topHex || bodyHex, .55, .25);
    const b = new c.T.Mesh(new c.T.CylinderGeometry(r, r * 1.1, h, 10, 1), m);
    b.position.set(x, c.bh + h / 2 + .8, z); c.group.add(b);
    const e = new c.T.Mesh(new c.T.CylinderGeometry(r * 1.4, r * 1.4, .6, 10, 1), g);
    e.position.set(x, c.bh + h + 1.1, z); c.group.add(e);
    const s = new c.T.Mesh(new c.T.ConeGeometry(r * 1.35, r * 1.7, 10), g);
    s.position.set(x, c.bh + h + 2.25, z); c.group.add(s);
  }
  /* 花瓣冠（n 片，绕中心外翻） */
  function petals(c, x, z, r, n, hex, tilt) {
    const m = c.stMat(hex, .66, .08);
    for (let k = 0; k < n; k++) {
      const a = k / n * Math.PI * 2;
      const p = new c.T.Mesh(new c.T.SphereGeometry(r, 10, 7, 0, Math.PI * 2, 0, Math.PI / 2), m);
      p.scale.set(1, .45, 1.35);
      p.position.set(x + Math.cos(a) * r * .85, c.bh + 1.3, z + Math.sin(a) * r * .85);
      p.rotation.z = Math.cos(a) * (tilt || .38);
      p.rotation.x = -Math.sin(a) * (tilt || .38);
      c.group.add(p);
    }
  }
  /* 城垛（沿立面一排） */
  function crenels(c, n, hex, y, h) {
    const m = c.stMat(hex, .92, .03);
    along(c, n, z => c.U.box(c.group, 1.2, h, c.bl / (n * 1.7), c.fx - .4, y, z, m));
  }
  /* 石拱（沿立面一排半圆拱） */
  function archRow(c, n, r, hex, y) {
    const m = c.stMat(hex, .9, .03);
    along(c, n, z => {
      const a = new c.T.Mesh(new c.T.TorusGeometry(r, .34, 8, 18, Math.PI), m);
      a.rotation.y = -Math.PI / 2; a.position.set(c.fx - .25, y, z); c.group.add(a);
    });
  }
  /* 素白墙 + 深瓦檐（徽派 / 江南通用底子） */
  function whitewall(c, wallHex, roofHex2) {
    c.U.box(c.group, c.bd + 2.4, c.bh * .78, c.bl * .96, c.fx + c.bd * .3, c.bh * .39 + 1.0, 0,
      c.stMat(wallHex, .9, .03));
    c.U.box(c.group, c.bd + 5, .7, c.bl + 4, c.bx, c.bh + 1.0, 0, c.stMat(roofHex2, .8, .06));
  }

  /* ---------- 沪宁城际 ---------- */
  reg('shanghai', '#8c5a4a', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const brick = stMat('#9d6a52', .86, .04), cream = stMat('#e3d9c6', .8, .05);
    U.box(group, bd + 5, 1.4, bl + 5, bx, .9, 0, cream);
    for (let k = -3; k <= 3; k++)                        // 石库门门洞
      U.box(group, .8, bh * .48, 5.4, fx - .15, bh * .30, k * bl / 7.4, brick);
    for (let k = -5; k <= 5; k++)                        // 万国建筑壁柱
      U.box(group, .55, bh * .92, .55, fx - .35, bh * .46 + 1.0, k * bl / 11, cream);
    U.box(group, bd + 3, .6, bl * .98, bx, bh + 1.1, 0, stMat('#7f4a3c', .8, .08));
    towerAt(c, fx + 2.2, 0, 3.4, bh * .95, '#e3d9c6', '#8c5a4a');   // 钟塔
    const dial = new T.Mesh(new T.CircleGeometry(1.5, 18), stMat('#2c3742', .4, .3));
    dial.position.set(fx + 2.2, bh * 1.62, 0); dial.rotation.y = Math.PI / 2; group.add(dial);
  });

  reg('auto', '#7f8892', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const alu = stMat('#b9c0c6', .4, .32), dark = stMat('#5b6670', .6, .2);
    for (let k = -1; k <= 1; k++) {                       // 车轮轮辐
      const ring = new T.Mesh(new T.TorusGeometry(3.4, .40, 8, 20), alu);
      ring.rotation.y = -Math.PI / 2; ring.position.set(fx - .2, bh * .52, k * bl * .31); group.add(ring);
      for (let s = 0; s < 6; s++) {
        const a = s / 6 * Math.PI * 2;
        U.box(group, .3, .26, 1.5, fx - .2, bh * .52 + Math.sin(a) * 1.7, k * bl * .31 + Math.cos(a) * 1.7, dark);
      }
    }
    for (let k = -3; k <= 3; k++) {                       // 汽车厂房锯齿屋面
      const s = U.box(group, bd * .9, 1.0, bl / 7.6, bx, bh + 2.0, k * bl / 7.6, alu);
      s.rotation.x = k % 2 ? .20 : -.20;
    }
  });

  reg('kunqu', '#9aa7ae', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const white = stMat('#dde2e4', .5, .2), teal = stMat('#6f8f9c', .62, .16);
    [-1, 1].forEach(s => {                                // 昆曲水袖：两片弧面
      const sh = new T.Mesh(new T.CylinderGeometry(bd * .52, bd * .52, bl * .50, 14, 1, false, 0, Math.PI), white);
      sh.rotation.x = Math.PI / 2; sh.rotation.z = s * .07;
      sh.position.set(bx + s * bd * .14, bh + 1.5, s * bl * .23); group.add(sh);
    });
    [-1, 1].forEach(s => {                                // 并蒂莲双花苞
      const bud = new T.Mesh(new T.SphereGeometry(2.5, 12, 9, 0, Math.PI * 2, 0, Math.PI / 2), teal);
      bud.scale.set(1, 1.7, 1); bud.position.set(bx, bh + 2.3, s * bl * .17); group.add(bud);
    });
    pilasters(c, 9, .5, bh * .88, '#cfd6d8');
  });

  reg('yangcheng', '#7f9f9a', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const water = stMat('#6d93a4', .46, .22), reed = stMat('#9aa86a', .9, .02);
    for (let i = 0; i < 3; i++)                           // 三层水波檐
      U.box(group, bd + 6 - i * 2, .55, bl + 6 - i * 12, bx, bh + 1.0 + i * 1.5, 0,
        stMat(i % 2 ? '#7f9f9a' : '#a9c0c4', .62, .18));
    for (let k = -8; k <= 8; k++)                         // 芦苇格栅
      U.box(group, .3, 3.6, .3, fx - .9, bh * .55, k * bl / 17, reed);
    U.box(group, 1.1, .35, bl * .9, fx - .9, bh * .86, 0, water);
  });

  reg('jinji', '#5f7c92', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const glass = stMat('#4f7b96', .26, .42), steel = stMat('#c3ccd2', .5, .3);
    [-1, 1].forEach(s => {                                // 金鸡湖双塔
      U.box(group, bd * .42, bh * 1.9, bl * .20, bx - bd * .1, bh * .95, s * bl * .26, glass);
      U.box(group, bd * .46, .5, bl * .22, bx - bd * .1, bh * 1.92, s * bl * .26, steel);
    });
    U.box(group, bd * 1.02, .35, bl * 1.0, bx, bh * .30, 0, glass);   // 湖面反光带
    for (let k = -6; k <= 6; k++)
      U.box(group, 1.6, .18, .9, bx, bh * .30 - .6, k * bl / 13, steel);
    eavesN(c, 1, 0, '#5f7c92', 6);
  });

  reg('garden2', '#5c6b6a', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    whitewall(c, '#e6e4da', '#4e5a58');                   // 粉墙黛瓦
    for (let k = -4; k <= 4; k++) {                       // 园林漏窗（菱形 + 圆形）
      if (k % 2 === 0) {
        const d = new T.Mesh(new T.BoxGeometry(.3, 2.2, 2.2), stMat('#3f4a48', .8, .05));
        d.rotation.x = Math.PI / 4; d.position.set(fx - .1, bh * .52, k * bl / 9.6); group.add(d);
      } else {
        const r = new T.Mesh(new T.TorusGeometry(1.5, .26, 8, 18), stMat('#4e5a58', .8, .06));
        r.rotation.y = -Math.PI / 2; r.position.set(fx - .1, bh * .52, k * bl / 9.6); group.add(r);
      }
    }
    U.box(group, bd + 6, .8, bl + 6, bx, bh + 1.8, 0, stMat('#4e5a58', .8, .06));
    [-1, 1].forEach(s => {                                // 翘角
      const e = U.box(group, bd + 7, .4, 5.0, bx, bh + 2.6, s * (bl / 2 + 2.6), stMat('#4e5a58', .8, .06));
      e.rotation.x = s * .22;
    });
  });

  reg('canal', '#8a8577', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const stone = stMat('#9a978c', .92, .03), moss = stMat('#7e8a68', .95, .02);
    U.box(group, bd + 4, 1.6, bl + 4, bx, .9, 0, stone);              // 驳岸石台
    const arch = new T.Mesh(new T.TorusGeometry(5.2, .55, 8, 20, Math.PI), stone);
    arch.rotation.y = -Math.PI / 2; arch.position.set(fx - .4, 3.2, 0); group.add(arch);
    [-1, 1].forEach(s => U.box(group, .7, 5.4, .7, fx - .4, 5.2, s * 5.2, stone));
    for (let k = -3; k <= 3; k++) {                                    // 石阶
      U.box(group, 2.2, .34, 3.0, fx - 1.6, 1.35 + Math.abs(k) * .34, k * 5.4, stone);
    }
    U.box(group, bd + 3, .5, bl * .94, bx, bh + 1.1, 0, moss);
    pilasters(c, 8, .45, bh * .8, '#8a8577');
  });

  reg('silk', '#b6b0a4', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const silk = stMat('#d8d2c6', .62, .1), dark = stMat('#8d8578', .7, .08);
    for (let k = -7; k <= 7; k++) {                       // 丝绸褶皱竖片
      const w = 1.0 + (k % 3) * .35;
      const d = new T.Mesh(new T.CylinderGeometry(.55, .55, bh * .92, 8, 1, false, 0, Math.PI), silk);
      d.rotation.z = Math.PI / 2; d.rotation.y = Math.PI / 2;
      d.position.set(fx - .5, bh * .48 + 1.0, k * bl / 15); group.add(d);
    }
    U.box(group, bd + 4, .7, bl + 3, bx, bh + 1.2, 0, dark);
    U.box(group, bd + 2, .25, bl * .96, bx, bh + 1.7, 0, silk);
  });

  reg('erquan', '#7d8a92', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const grey = stMat('#8f9aa0', .7, .14), sail = stMat('#e1e6e6', .55, .16);
    const moon = new T.Mesh(new T.TorusGeometry(5.0, .62, 10, 26), grey);   // 二泉月洞门
    moon.rotation.y = -Math.PI / 2; moon.position.set(fx - .5, 5.4, 0); group.add(moon);
    U.box(group, 1.2, 1.2, 10.6, fx - .5, 10.4, 0, grey);
    [-1, 1].forEach(s => {                                // 太湖帆影檐
      const f = U.box(group, bd * .8, .5, bl * .40, bx, bh + 2.4, s * bl * .22, sail);
      f.rotation.x = s * .16;
    });
    eavesN(c, 2, 1.2, '#7d8a92', 10);
  });

  reg('clay', '#a9705f', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const clay = stMat('#c08a76', .88, .03), roof = stMat('#8a5a4a', .8, .06);
    for (let k = -2; k <= 2; k++) {                       // 泥人圆润体量
      const dome = new T.Mesh(new T.SphereGeometry(4.2 - Math.abs(k) * .5, 14, 9, 0, Math.PI * 2, 0, Math.PI / 2), clay);
      dome.scale.set(1, 1.25, 1.5); dome.position.set(bx, bh * .9, k * bl * .19); group.add(dome);
    }
    [-1, 1].forEach(s => {                                // 古镇双坡
      const r = U.box(group, bd * .62, .55, bl * .98, bx - s * bd * .28, bh + 1.9, 0, roof);
      r.rotation.z = s * .22;
    });
    U.box(group, bd + 2, .35, bl + 2, bx, bh + 1.1, 0, clay);
  });

  reg('loco', '#6d7a84', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const ind = stMat('#7b878f', .62, .24), gear = stMat('#4f5a64', .5, .4);
    for (let k = -4; k <= 4; k++) {                       // 机车厂房锯齿屋顶
      const s = U.box(group, bd * .95, 1.2, bl / 9.4, bx, bh + 2.3, k * bl / 9.4, ind);
      s.rotation.x = k % 2 ? .34 : -.34;
    }
    [-1, 1].forEach(s => {                                // 齿轮盘
      const g = new T.Mesh(new T.TorusGeometry(3.0, .5, 8, 16), gear);
      g.rotation.y = -Math.PI / 2; g.position.set(fx - .2, bh * .55, s * bl * .22); group.add(g);
      for (let i = 0; i < 10; i++) {
        const a = i / 10 * Math.PI * 2;
        U.box(group, .3, .8, .55, fx - .2, bh * .55 + Math.sin(a) * 3.2, s * bl * .22 + Math.cos(a) * 3.2, gear);
      }
    });
  });

  reg('pagoda7', '#8d5b46', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const body = stMat('#c9c2b0', .85, .04);
    for (let i = 0; i < 7; i++) {                         // 天宁寺七级浮屠（侧置）
      const w = 6.4 - i * .62;
      U.box(group, w, 3.2, w, fx + 1.0, bh * .58 + i * 3.1, -bl * .34, body);
      U.box(group, w + 1.6, .45, w + 1.6, fx + 1.0, bh * .58 + i * 3.1 + 1.7, -bl * .34, stMat('#8d5b46', .75, .1));
    }
    const sp = new T.Mesh(new T.ConeGeometry(1.5, 4.0, 8), stMat('#a8763f', .55, .3));
    sp.position.set(fx + 1.0, bh * .58 + 7 * 3.1 + 2.0, -bl * .34); group.add(sp);
    eavesN(c, 2, 1.1, '#8d5b46', 8);
    pilasters(c, 8, .45, bh * .84, '#c9c2b0');
  });

  reg('lens', '#7f8b93', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const frame = stMat('#9aa5ad', .45, .35), glass = stMat('#5f8496', .22, .45);
    [[-1, 0], [1, 0]].forEach(([s]) => {                  // 眼镜双环
      const o = new T.Mesh(new T.TorusGeometry(4.0, .55, 8, 22), frame);
      o.rotation.y = -Math.PI / 2; o.position.set(fx - .3, bh * .55, s * bl * .17); group.add(o);
      const l = new T.Mesh(new T.CircleGeometry(3.6, 20), glass);
      l.rotation.y = -Math.PI / 2; l.position.set(fx - .32, bh * .55, s * bl * .17); group.add(l);
    });
    U.box(group, .5, .5, bl * .34, fx - .3, bh * .55, 0, frame);       // 镜梁
    const beast = U.box(group, 3.2, 2.2, 5.0, fx - .8, 2.2, -bl * .40, stMat('#8b8f8c', .9, .03));
    beast.rotation.y = .2;                                            // 齐梁石刻辟邪（抽象）
    eavesN(c, 1, 0, '#7f8b93', 6);
  });

  reg('brush', '#5f6670', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const ink = stMat('#4a525c', .6, .16), paper = stMat('#e4e0d6', .85, .04);
    for (let k = -4; k <= 4; k++) {                       // 笔锋曲面（逐块渐次上扬）
      const b = U.box(group, bd * .8, .8, bl / 10.4, bx, bh + 1.3 + Math.abs(k) * .34, k * bl / 9.6, paper);
      b.rotation.z = -k * .05;
    }
    const pool = new T.Mesh(new T.CylinderGeometry(4.6, 4.6, .2, 18), ink);   // 墨池
    pool.position.set(fx - 3.0, .34, bl * .30); group.add(pool);
    U.box(group, .8, bh * .5, .8, fx - .6, bh * .25, -bl * .34, ink);         // 笔杆
  });

  reg('jinshan', '#8a4b3c', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    towerAt(c, fx + 2.0, -bl * .28, 3.0, bh * 1.5, '#d9d2c2', '#8a4b3c');   // 慈寿塔
    for (let i = 0; i < 3; i++) {                         // 江天禅寺层叠飞檐
      const e = U.box(group, bd + 8 - i * 2, .55, bl * .92 - i * 14, bx, bh + 1.2 + i * 1.6, bl * .06,
        stMat(i % 2 ? '#8a4b3c' : '#c9a24a', .7, .16));
      e.rotation.x = i * .02;
    }
    pilasters(c, 9, .52, bh * .9, '#8d3b32');
  });

  reg('campus', '#7d8a84', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const shelf = stMat('#a8a294', .8, .06), frame = stMat('#5f6b70', .5, .3);
    for (let k = -7; k <= 7; k++)                         // 书架格栅
      U.box(group, .55, bh * .9, .28, fx - .4, bh * .45 + 1.0, k * bl / 15, frame);
    for (let r = 0; r < 4; r++)
      U.box(group, .5, .22, bl * .92, fx - .4, 2.2 + r * 2.4, 0, shelf);
    const roof = U.box(group, bd + 5, .7, bl + 4, bx, bh + 1.6, 0, shelf);
    roof.rotation.z = .07;
  });

  /* ---------- 南京枢纽 ---------- */
  reg('mingwall', '#8d8b84', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const brick = stMat('#8d8b84', .93, .02), dark = stMat('#5f5c55', .93, .02);
    U.box(group, 1.5, bh * .58, bl * .95, fx - .4, bh * .50, 0, brick);        // 明城墙
    crenels(c, 11, '#8d8b84', bh + .9, 1.5);
    U.box(group, bd + 6, 1.5, bl * .30, bx, bh + 1.1, 0, dark);                // 中华门城楼
    U.box(group, bd + 3, 2.6, bl * .22, bx, bh + 3.0, 0, stMat('#7a4a3c', .8, .08));
    [-1, 1].forEach(s => {                                                     // 瓮城双翼
      const w = U.box(group, 2.2, bh * .5, 12, fx - 2.6, bh * .25, s * bl * .30, brick);
      w.rotation.y = s * .35;
    });
    archRow(c, 5, 4.0, '#6f6a60', 4.6);
  });

  /* ---------- 合宁 / 合武 ---------- */
  reg('scholar', '#6f6a5c', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const paper = stMat('#e2dccb', .85, .04), ink = stMat('#4c4a42', .7, .1);
    [-1, 1].forEach(s => {                                // 书卷（两端卷轴）
      const r = new T.Mesh(new T.CylinderGeometry(2.4, 2.4, bl * .86, 14, 1), paper);
      r.rotation.x = Math.PI / 2; r.position.set(fx + 3.0, bh + 2.4, 0); group.add(r);
      const c1 = new T.Mesh(new T.CylinderGeometry(2.6, 2.6, 1.6, 14, 1), ink);
      c1.rotation.x = Math.PI / 2; c1.position.set(fx + 3.0, bh + 2.4, s * bl * .44); group.add(c1);
    });
    for (let k = -3; k <= 3; k++) {                       // 笔架山脊
      const p = new T.Mesh(new T.ConeGeometry(3.4, 5.0 + Math.abs(k), 4), stMat('#7d8a7a', .9, .03));
      p.rotation.y = Math.PI / 4; p.position.set(fx - 1.2, bh + 1.2 + (5.0 + Math.abs(k)) / 2 - 1.0, k * bl / 7.6);
      group.add(p);
    }
    eavesN(c, 1, 0, '#6f6a5c', 6);
  });

  reg('dujiang', '#7a7f86', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const sail = stMat('#dfe3e3', .6, .14), mast = stMat('#6d5f4e', .8, .08);
    for (let k = -3; k <= 3; k++) {                       // 帆影
      const s = U.box(group, .5, 6.4 - Math.abs(k) * .5, 4.6, fx - 1.4, bh * .72, k * bl / 7.6, sail);
      s.rotation.z = .12 * (k % 2 ? 1 : -1);
    }
    for (let k = -3; k <= 3; k++)                         // 桅杆
      U.box(group, .28, bh * .95, .28, fx - 1.6, bh * .48 + 1.0, k * bl / 7.6, mast);
    U.box(group, bd + 4, .6, bl + 3, bx, bh * .96, 0, mast);
    eavesN(c, 1, 0, '#7a7f86', 6);
  });

  reg('huipai', '#3f4a52', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    whitewall(c, '#ecebe4', '#3f4a52');                   // 白墙黛瓦
    [-1, 1].forEach(s => {                                // 马头墙（阶梯山墙）
      for (let i = 0; i < 3; i++) {
        const h = 1.9 + i * 2.1;
        U.box(group, c.bd + 2 - i * 3.2, h, 1.0, bx, bh + 1.0 + h / 2, s * (bl / 2 - 1.2), stMat('#3f4a52', .88, .04));
      }
    });
    U.box(group, 3.0, bh * .42, 6.4, fx - .4, bh * .22, 0, stMat('#7d6a58', .85, .06));   // 砖雕门罩
    U.box(group, 4.2, .5, 8.0, fx - .6, bh * .45, 0, stMat('#3f4a52', .85, .05));
    pilasters(c, 9, .5, bh * .74, '#4a544f');
  });

  reg('dabie', '#7d8f86', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    [-1, 1].forEach(s => {                                // 大别山双峰山门
      const p = new T.Mesh(new T.ConeGeometry(11, bh * 1.5, 4), stMat('#6f8279', .95, .02));
      p.rotation.y = Math.PI / 4; p.position.set(bx + s * bd * .3, bh * .75, s * bl * .24); group.add(p);
    });
    U.box(group, 4.0, bh * 1.1, 5.0, fx - 1.0, bh * .55, 0, stMat('#9c4438', .8, .1));    // 碑体
    U.box(group, 4.6, .5, 5.6, fx - 1.0, bh * 1.12, 0, stMat('#c9c2b0', .8, .06));
    U.box(group, bd + 3, .6, bl * .96, bx, bh + 1.0, 0, stMat('#7d8f86', .85, .04));
  });

  reg('general', '#8b8f8c', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    for (let i = 0; i < 3; i++) {                         // 层叠山峦
      const p = new T.Mesh(new T.ConeGeometry(10 - i * 2, bh * (1.1 - i * .18), 3), stMat('#7f8880', .95, .02));
      p.position.set(bx + (i - 1) * bd * .34, bh * (.55 - i * .08), (i - 1) * bl * .20); group.add(p);
    }
    U.box(group, 1.8, bh * 1.35, 1.8, fx - 1.2, bh * .68, 0, stMat('#d9d5c8', .85, .04)); // 纪念碑
    U.box(group, 3.0, .5, 3.0, fx - 1.2, bh * 1.37, 0, stMat('#b8b2a2', .85, .04));
    U.box(group, 2.6, .6, 2.6, fx - 1.2, 1.4, 0, stMat('#9aa39a', .9, .03));
    eavesN(c, 1, 0, '#8b8f8c', 5);
  });

  reg('azalea', '#c06a74', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    [-1, 0, 1].forEach((s, i) => {                        // 杜鹃花冠（三簇）
      petals(c, bx, s * bl * .22, 3.4 - Math.abs(s) * .6, 5, i % 2 ? '#c06a74' : '#d98a92', .5);
    });
    U.box(group, bd + 4, .55, bl + 3, bx, bh + 1.05, 0, stMat('#8a5f52', .8, .06));
    for (let k = -6; k <= 6; k++)                         // 山檐竖板
      U.box(group, .9, 2.4, .5, fx - .5, bh * .82, k * bl / 13, stMat('#a8626a', .7, .1));
  });

  reg('oldstreet', '#7a7264', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const blue = stMat('#8a8175', .93, .02), tile = stMat('#4f4e48', .9, .04);
    for (let k = -3; k <= 3; k++) {                       // 青砖街屋（高低错落）
      const h = bh * (.62 + (Math.abs(k) % 2) * .14);
      U.box(group, bd * .5, h, bl / 8.2, fx + bd * .18, h / 2 + 1.0, k * bl / 7.4, blue);
      U.box(group, bd * .58, .5, bl / 7.4, fx + bd * .18, h + 1.1, k * bl / 7.4, tile);
    }
    [-1, 1].forEach(s => {                                // 石牌坊
      U.box(group, .8, bh * .9, .8, fx - 1.4, bh * .45 + 1.0, s * 1.9, stMat('#a8a294', .9, .03));
    });
    U.box(group, 1.0, .7, 5.2, fx - 1.4, bh * .92, 0, stMat('#8d8577', .9, .03));
    U.box(group, bd + 3, .5, bl * .96, bx, bh + 1.2, 0, tile);
  });

  reg('jianghan', '#9a8b73', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    towerAt(c, fx + 1.8, -bl * .30, 3.2, bh * 1.15, '#ded3bd', '#8a6f3e');   // 江汉关钟楼
    const dome = new T.Mesh(new T.SphereGeometry(bd * .46, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      stMat('#8a9a86', .5, .3));                                             // 铜绿穹顶
    dome.scale.z = 1.9; dome.position.set(bx + 1.0, bh + 1.4, bl * .12); group.add(dome);
    const drum = new T.Mesh(new T.CylinderGeometry(bd * .40, bd * .46, 4.6, 18, 1), stMat('#ded3bd', .8, .06));
    drum.position.set(bx + 1.0, bh + .4, bl * .12); group.add(drum);
    for (let k = -5; k <= 5; k++)                         // 科林斯柱廊
      U.box(group, .8, bh * .82, .8, fx - .6, bh * .41 + 1.0, k * bl / 11, stMat('#e7dfcd', .7, .06));
    U.box(group, bd + 6, 1.2, bl + 5, bx, bh + 1.2, 0, stMat('#c9bda4', .8, .06));
  });

  /* ---------- 汉宜 ---------- */
  reg('reed', '#8a9a6f', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const reed = stMat('#a8b078', .92, .02), wood = stMat('#8a7358', .85, .06);
    for (let k = -9; k <= 9; k++) {                       // 芦苇荡
      const h = 3.0 + (k % 3) * 1.1;
      U.box(group, .24, h, .24, fx - 1.2 - (k % 2) * .5, h / 2 + 1.2, k * bl / 19, reed);
      U.box(group, .5, .5, .5, fx - 1.2 - (k % 2) * .5, h + 1.4, k * bl / 19, stMat('#c9b98a', .85, .03));
    }
    for (let k = -4; k <= 4; k++)                         // 木栈桥
      U.box(group, 3.4, .3, 1.0, fx - 2.2, 1.5, k * bl / 9.6, wood);
    U.box(group, bd + 4, .5, bl * .96, bx, bh + 1.1, 0, stMat('#8a9a6f', .82, .05));
  });

  reg('tea', '#7d6a4e', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const cup = stMat('#d8d2c4', .7, .1), tea = stMat('#8a6f3e', .6, .2);
    const g = new T.Mesh(new T.CylinderGeometry(4.4, 2.8, 4.6, 16, 1), cup);  // 茶盏
    g.position.set(fx - 1.6, bh + 2.4, 0); group.add(g);
    const t2 = new T.Mesh(new T.CylinderGeometry(3.9, 3.9, .3, 16, 1), tea);
    t2.position.set(fx - 1.6, bh + 4.6, 0); group.add(t2);
    U.box(group, 3.6, .5, 1.6, fx - 1.6, bh + 1.0, 0, cup);                   // 盏托
    [-1, 1].forEach(s => U.box(group, .7, bh * .9, .7, fx - 1.4, bh * .45 + 1.0, s * bl * .30, stMat('#8a4b3c', .8, .1)));
    U.box(group, 1.2, .8, bl * .68, fx - 1.4, bh * .92, 0, stMat('#6f5a44', .85, .08));
    eavesN(c, 1, 0, '#7d6a4e', 6);
  });

  reg('gym', '#7f9fb5', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const ribbon = stMat('#c05a68', .6, .12), cool = stMat('#5f8fa8', .55, .18);
    for (let k = 0; k < 3; k++) {                         // 彩带
      const t = new T.Mesh(new T.TorusGeometry(bd * .5, .42, 8, 22, Math.PI * 1.3), k % 2 ? ribbon : cool);
      t.rotation.y = -Math.PI / 2; t.rotation.z = .3 + k * .5;
      t.position.set(bx, bh + 2.0 + k * 1.4, (k - 1) * bl * .18); group.add(t);
    }
    eavesN(c, 1, 0, '#7f9fb5', 6);
    pilasters(c, 8, .45, bh * .8, '#cfe0e8');
  });

  reg('shell', '#a5644f', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const shell = stMat('#b06a52', .7, .12), fir = stMat('#4f6f4a', .9, .02);
    const s = new T.Mesh(new T.CylinderGeometry(bd * .55, bd * .55, bl * .62, 14, 1, false, 0, Math.PI), shell);
    s.rotation.x = Math.PI / 2; s.position.set(bx, bh + 1.2, 0); group.add(s);   // 虾壳弧顶
    for (let k = -3; k <= 3; k++) {                       // 虾节纹 + 水杉
      U.box(group, bd * 1.1, .22, .45, bx, bh + 1.4 + Math.abs(k) * .1, k * bl * .09, stMat('#8d4d3a', .7, .1));
    }
    [-1, 1].forEach(s2 => {
      const t = new T.Mesh(new T.ConeGeometry(1.9, bh * 1.6, 6), fir);
      t.position.set(fx - 2.6, bh * .8, s2 * bl * .42); group.add(t);
    });
  });

  reg('jingzhou', '#8b8578', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const brick = stMat('#8b8578', .93, .02);
    U.box(group, 1.5, bh * .6, bl * .95, fx - .4, bh * .50, 0, brick);         // 荆州古城墙
    crenels(c, 10, '#8b8578', bh + .8, 1.4);
    U.box(group, bd + 5, 1.4, bl * .26, bx, bh + 1.0, 0, stMat('#5f5c55', .9, .03));  // 宾阳楼台基
    U.box(group, bd + 2, 2.8, bl * .20, bx, bh + 3.1, 0, stMat('#8a4b3c', .8, .1));
    [-1, 1].forEach(s => {                                                     // 重檐
      const e = U.box(group, bd + 8, .5, bl * .26, bx, bh + 4.8, 0, stMat('#4f4e48', .88, .04));
      e.rotation.x = s * .01;
    });
    archRow(c, 4, 3.6, '#6f6a60', 4.2);
  });

  reg('peach', '#c98a9b', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    [-1, 1].forEach(s => petals(c, bx, s * bl * .26, 4.2, 5, '#d99aa6', .55));
    petals(c, bx, 0, 3.0, 5, '#c98a9b', .45);
    U.box(group, bd + 3, .5, bl + 3, bx, bh + 1.05, 0, stMat('#8a6f5f', .8, .06));
    for (let k = -5; k <= 5; k++)                         // 江岸台地
      U.box(group, 1.2, .6, bl / 11, fx - 2.4, 1.3 + (k % 2) * .5, k * bl / 11, stMat('#9a9584', .92, .02));
  });

  reg('threegorges', '#7f93a4', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const conc = stMat('#b3b8b8', .93, .03), water = stMat('#4f7d96', .3, .3);
    // 重力坝剖面（上窄下宽）+ 泄洪弧
    const dam = new T.Mesh(new T.CylinderGeometry(bd * .34, bd * .62, 1, 4, 1), conc);
    dam.rotation.y = Math.PI / 4; dam.scale.set(1, bh * 1.05, bl * .62);
    dam.position.set(bx, bh * .52 + 1.0, 0); group.add(dam);
    for (let i = 0; i < 3; i++) {                         // 泄洪孔
      const a = new T.Mesh(new T.CylinderGeometry(1.5, 1.5, bl * .58, 10, 1, false, 0, Math.PI), water);
      a.rotation.x = Math.PI / 2; a.position.set(fx - .2, bh * .62 + i * 3.0, 0); group.add(a);
    }
    U.box(group, bd + 4, .5, bl * .86, bx, bh * 1.12, 0, conc);
    const wl = new T.Mesh(new T.PlaneGeometry(bd * 1.6, bl * .5), water);       // 江面
    wl.rotation.x = -Math.PI / 2; wl.position.set(fx - 5.0, 2.4, -bl * .36); group.add(wl);
  });

  /* ---------- 宜万 ---------- */
  reg('pass', '#6d7f72', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    [-1, 1].forEach(s => {                                // 双峰夹峙
      const p = new T.Mesh(new T.ConeGeometry(9, bh * 1.7, 4), stMat('#63796c', .96, .02));
      p.rotation.y = Math.PI / 4; p.position.set(bx + s * bd * .55, bh * .85, s * bl * .30); group.add(p);
    });
    U.box(group, 1.6, bh * .95, 9.0, fx - 1.0, bh * .47 + 1.0, 0, stMat('#7d6a56', .88, .04));  // 关隘门框
    U.box(group, 2.4, .8, 11.0, fx - 1.0, bh * .98, 0, stMat('#4f4e48', .85, .06));
    U.box(group, bd + 3, .5, bl * .9, bx, bh + 1.0, 0, stMat('#6d7f72', .85, .04));
  });

  reg('cave', '#7a7468', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const rock = stMat('#8a8276', .96, .02);
    U.box(group, 6.0, bh * 1.0, bl * .7, fx - 1.6, bh * .5 + 1.0, 0, rock);       // 溶洞岩体
    const mouth = new T.Mesh(new T.TorusGeometry(3.4, .8, 8, 20, Math.PI), stMat('#3a3a36', .95, .02));
    mouth.rotation.y = -Math.PI / 2; mouth.position.set(fx - 4.6, 3.4, 0); group.add(mouth);
    U.box(group, .6, 6.0, 7.0, fx - 4.7, 3.0, 0, stMat('#2b2b28', .98, .01));
    for (let k = -2; k <= 2; k++) {                       // 钟乳
      const st = new T.Mesh(new T.ConeGeometry(.5, 2.4 + Math.abs(k), 6), stMat('#b8b2a4', .9, .03));
      st.rotation.x = Math.PI; st.position.set(fx - 4.4, 6.6 - (2.4 + Math.abs(k)) / 2, k * 2.4); group.add(st);
    }
    eavesN(c, 1, 0, '#7a7468', 4);
  });

  reg('tujia', '#8a5a4a', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const wood = stMat('#8a5a4a', .85, .05), tile = stMat('#4a4a46', .88, .05);
    for (let i = 0; i < 3; i++) {                         // 三滴水门楼（三层递收）
      U.box(group, 3.0 - i * .4, 2.2, bl * .46 - i * 8, fx - .6, bh * .45 + i * 2.2, 0, wood);
      U.box(group, 4.6 - i * .6, .5, bl * .50 - i * 8, fx - .8, bh * .45 + i * 2.2 + 1.3, 0, tile);
    }
    for (let k = -6; k <= 6; k++)                         // 摆手舞栏杆
      U.box(group, .25, 1.2, .25, fx - 2.0, bh * .32, k * bl / 13, wood);
    U.box(group, .3, .22, bl * .86, fx - 2.0, bh * .34 + 1.2, 0, wood);
    eavesN(c, 2, 1.0, '#8a5a4a', 8);
  });

  reg('stilt', '#8d5b4a', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const wood = stMat('#9a6b52', .86, .04), tile = stMat('#41403c', .88, .05);
    for (let k = -3; k <= 3; k++) {                       // 吊脚楼悬挑
      const cant = U.box(group, 5.4, bh * .62, bl / 8.4, fx - 2.4, bh * .72, k * bl / 7.4, wood);
      U.box(group, 6.2, .45, bl / 7.8, fx - 2.6, bh * 1.03, k * bl / 7.4, tile);
      [-1, 1].forEach(s =>                                // 吊脚柱
        U.box(group, .35, bh * .42, .35, fx - 4.4, bh * .21 + 1.0, k * bl / 7.4 + s * 2.2, wood));
    }
    [-1, 1].forEach(s => {                                // 檐角起翘
      const e = U.box(group, 7.0, .34, 6.0, fx - 2.8, bh * 1.10, s * (bl / 2 - 1.0), tile);
      e.rotation.x = s * .28;
    });
  });

  reg('tenglong', '#6f7a63', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const rock = stMat('#7f8272', .96, .02);
    const mouth = new T.Mesh(new T.TorusGeometry(6.0, 1.0, 8, 22, Math.PI), rock);   // 腾龙洞口
    mouth.rotation.y = -Math.PI / 2; mouth.position.set(fx - 1.8, 3.2, -bl * .22); group.add(mouth);
    U.box(group, 1.0, 9.0, 12.0, fx - 1.9, 3.0, -bl * .22, stMat('#2f2f2b', .98, .01));
    for (let k = -2; k <= 2; k++) {                       // 水杉塔
      const t = new T.Mesh(new T.ConeGeometry(1.6, bh * 1.5, 6), stMat('#4f6f4a', .92, .02));
      t.position.set(fx + 2.2, bh * .75, k * 3.4 + bl * .22); group.add(t);
    }
    eavesN(c, 1, 0, '#6f7a63', 5);
  });

  /* ---------- 渝利 ---------- */
  reg('xituo', '#8a8578', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const stone = stMat('#9a9588', .93, .02);
    for (let k = 0; k < 6; k++) {                         // 云梯街石阶叠落
      U.box(group, 8.0 - k * .6, 1.5, 6.0, fx - 1.0 - k * .5, 1.4 + k * 1.5, -bl * .28 + k * 6.2, stone);
      U.box(group, 6.4 - k * .5, .4, 5.0, fx - 1.0 - k * .5, 2.2 + k * 1.5, -bl * .28 + k * 6.2, stMat('#6f6a60', .9, .04));
    }
    for (let k = -3; k <= 3; k++)                         // 土家花窗
      U.box(group, .3, 1.6, 1.6, fx - .2, bh * .55, k * bl / 7.4, stMat('#5f4a3a', .85, .06));
    eavesN(c, 2, 1.0, '#8a8578', 8);
  });

  reg('minghill', '#7d5f52', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    for (let i = 0; i < 3; i++) {                         // 名山层叠殿宇
      const h = bh * (.45 + i * .22);
      U.box(group, bd * (.8 - i * .12), h, bl * (.66 - i * .13), bx - bd * .1, h / 2 + 1.0, bl * .10, stMat('#8d6b58', .88, .04));
      U.box(group, bd * (.9 - i * .12), .6, bl * (.7 - i * .13), bx - bd * .1, h + 1.1, bl * .10, stMat('#4f4a44', .88, .05));
    }
    [-1, 1].forEach(s => {                                // 鬼城牌坊
      U.box(group, .9, bh * 1.0, .9, fx - 1.6, bh * .5 + 1.0, s * 2.6, stMat('#a8a294', .9, .03));
    });
    U.box(group, 1.2, .9, 7.4, fx - 1.6, bh * 1.02, 0, stMat('#6f5a4a', .88, .04));
  });

  reg('stonefish', '#8b8f8c', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const stone = stMat('#9fa3a0', .94, .02), mark = stMat('#4f5a58', .8, .08);
    const fish = new T.Mesh(new T.SphereGeometry(2.6, 12, 9), stone);         // 白鹤梁石鱼
    fish.scale.set(.9, .55, 2.3); fish.position.set(fx - 1.4, 3.0, -bl * .18); group.add(fish);
    const tail = new T.Mesh(new T.ConeGeometry(1.5, 2.6, 4), stone);
    tail.rotation.x = -Math.PI / 2; tail.position.set(fx - 1.4, 3.0, -bl * .18 - 5.4); group.add(tail);
    for (let k = -4; k <= 4; k++)                         // 水位刻线
      U.box(group, .2, .18, 1.5, fx - .1, 3.0 + k * .55, k * bl / 11, mark);
    U.box(group, bd + 4, .5, bl * .96, bx, bh + 1.0, 0, stMat('#8b8f8c', .85, .04));
  });

  reg('longevity', '#8a7a5c', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    for (let k = -2; k <= 2; k++) {                       // 寿字圆窗
      const ring = new T.Mesh(new T.TorusGeometry(1.9, .3, 8, 18), stMat('#6f5a3a', .8, .1));
      ring.rotation.y = -Math.PI / 2; ring.position.set(fx - .2, bh * .58, k * bl / 7.4); group.add(ring);
      U.box(group, .2, 2.2, .22, fx - .2, bh * .58, k * bl / 7.4, stMat('#6f5a3a', .8, .1));
      U.box(group, .2, .22, 2.2, fx - .2, bh * .58, k * bl / 7.4, stMat('#6f5a3a', .8, .1));
    }
    const gourd = new T.Mesh(new T.SphereGeometry(2.0, 12, 9), stMat('#c9b06a', .6, .2));  // 葫芦
    gourd.scale.set(1, 1.3, 1); gourd.position.set(bx, bh + 3.0, 0); group.add(gourd);
    U.box(group, 1.2, 1.6, 1.2, bx, bh + 4.8, 0, stMat('#b89a55', .6, .2));
    eavesN(c, 1, 0, '#8a7a5c', 6);
  });

  /* ---------- 成遂渝 / 成都平原 ---------- */
  reg('mountaincity', '#8f6a58', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const wood = stMat('#9a7256', .86, .04), tile = stMat('#4a4640', .88, .05);
    for (let i = 0; i < 4; i++) {                         // 山城层叠楼群（逐层后退升高）
      const h = bh * (.55 + i * .24);
      U.box(group, bd * (.9 - i * .1), h, bl * (.86 - i * .16), bx - i * 2.2, h / 2 + 1.0, 0, wood);
      U.box(group, bd * (.96 - i * .1), .5, bl * (.9 - i * .16), bx - i * 2.2, h + 1.0, 0, tile);
    }
    for (let k = -4; k <= 4; k++) {                       // 洪崖洞式吊脚柱
      U.box(group, .4, 5.0, .4, fx - 3.2, 3.4, k * bl / 9.4, wood);
    }
    U.box(group, 9.0, .6, bl * .8, fx - 5.2, 1.1, 0, stMat('#7f7a6c', .92, .02));   // 坡地台基
  });

  reg('fishingcity', '#7d8a7a', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const stone = stMat('#8a8b7c', .94, .02);
    U.box(group, 1.8, bh * .62, bl * .9, fx - .6, bh * .52, 0, stone);        // 钓鱼城城墙
    crenels(c, 9, '#8a8b7c', bh * .88, 1.3);
    U.box(group, 5.0, 1.0, 6.0, fx - 2.4, 2.0, -bl * .26, stone);             // 钓鱼台
    U.box(group, 3.0, 1.8, 3.0, fx - 2.4, 3.4, -bl * .26, stMat('#6f6a5c', .9, .04));
    for (let k = -3; k <= 3; k++) {                       // 三江汇流波纹带
      const w = new T.Mesh(new T.PlaneGeometry(3.2, 12), stMat('#5f8ba4', .35, .25));
      w.rotation.x = -Math.PI / 2; w.position.set(fx - 6.4, 2.3, k * 9); group.add(w);
    }
    eavesN(c, 1, 0, '#7d8a7a', 5);
  });

  reg('rapeseed', '#c2b35c', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    for (let k = -6; k <= 6; k++) {                       // 油菜花田（矮花堆）
      const f = new T.Mesh(new T.SphereGeometry(2.2, 10, 7, 0, Math.PI * 2, 0, Math.PI / 2), stMat('#c9b95c', .85, .03));
      f.scale.set(1, .5, 1); f.position.set(fx - 4.0 - (k % 2) * 2.2, 1.4, k * bl / 13); group.add(f);
    }
    for (let k = -2; k <= 2; k++) {                       // 双江古镇坡屋顶
      const r = U.box(group, bd * .34, .55, bl * .17, bx, bh + 2.0, k * bl * .19, stMat('#5f5a50', .88, .04));
      r.rotation.z = .2;
    }
    eavesN(c, 1, 0, '#c2b35c', 5);
  });

  reg('porcelain', '#7f9aa8', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const celadon = stMat('#a9c2c0', .35, .22), blue = stMat('#5f7f96', .5, .18);
    const vase = new T.Mesh(new T.CylinderGeometry(bd * .22, bd * .34, bh * 1.9, 16, 1), celadon);   // 宋瓷瓶形
    vase.position.set(fx - 1.0, bh * .95, 0); group.add(vase);
    U.box(group, bd * .30, .5, bl * .3, fx - 1.0, bh * 1.92, 0, celadon);      // 瓶口
    for (let i = 0; i < 3; i++) {                                              // 莲纹带
      const ring = new T.Mesh(new T.TorusGeometry(bd * .28, .18, 6, 20), blue);
      ring.rotation.x = Math.PI / 2; ring.position.set(fx - 1.0, bh * (.55 + i * .45), 0); group.add(ring);
    }
    pilasters(c, 8, .5, bh * .82, '#cfe0e0');
    eavesN(c, 1, 0, '#7f9aa8', 6);
  });

  reg('saltlake', '#c3d0d4', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const crystal = stMat('#d7e2e6', .28, .3), brine = stMat('#8fb0b8', .5, .2);
    for (let k = -5; k <= 5; k++) {                       // 盐结晶折面
      const cr = new T.Mesh(new T.ConeGeometry(2.2, 4.4 + Math.abs(k) * .5, 4), crystal);
      cr.rotation.y = Math.PI / 4; cr.position.set(fx - 3.4, 3.4, k * bl / 11); group.add(cr);
    }
    U.box(group, bd * .9, .3, bl * .86, bx, bh * .22, 0, brine);              // 死海浮台
    eavesN(c, 2, 1.0, '#c3d0d4', 8);
  });

  reg('cloudfort', '#7f8a80', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const stone = stMat('#8a8d7e', .95, .02);
    U.box(group, 1.6, bh * .68, bl * .94, fx - .5, bh * .52, 0, stone);       // 云顶石城石墙
    crenels(c, 10, '#8a8d7e', bh * .92, 1.4);
    for (let k = -2; k <= 2; k++) {                       // 垛口望台
      U.box(group, 3.2, 1.0, 3.0, fx - 1.6, bh * .95, k * bl / 6.4, stone);
    }
    const bay = new T.Mesh(new T.TorusGeometry(9, 1.4, 8, 24, Math.PI), stMat('#6f95a8', .6, .12));  // 沱江湾
    bay.rotation.x = -Math.PI / 2; bay.position.set(fx - 8.0, 2.0, bl * .18); group.add(bay);
    eavesN(c, 1, 0, '#7f8a80', 4);
  });

  reg('sanxingdui', '#6f7a63', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const bronze = stMat('#7d8a6a', .5, .38), bamboo = stMat('#b6a06a', .8, .06);
    [-1, 1].forEach(s => {                                // 青铜面具眼形（两枚杏核大眼）
      const eye = new T.Mesh(new T.SphereGeometry(2.6, 14, 10), bronze);
      eye.scale.set(.9, 1.35, .55); eye.position.set(fx - .5, bh * .68, s * bl * .13); group.add(eye);
      const brow = U.box(group, .8, .45, 5.2, fx - .6, bh * .84, s * bl * .13, bronze);
      brow.rotation.x = s * .16;
    });
    U.box(group, 1.2, 1.1, 3.0, fx - .5, bh * .40, 0, bronze);                 // 面具鼻梁
    for (let k = -8; k <= 8; k++)                                              // 川西竹编幕墙
      U.box(group, .22, bh * .9, .22, fx - .2, bh * .45 + 1.0, k * bl / 17, bamboo);
    U.box(group, bd + 5, .7, bl + 4, bx, bh + 1.2, 0, stMat('#5f6b56', .8, .1));
  });

  /* ---------- 注册线路 ---------- */
  SIM.registerLine({
    id: 'huhanrong',
    name: '沪汉蓉客专',
    sub: '上海 → 成都东',
    code: 'HHR',
    enabled: true,
    totalKm: 1987,
    startKm: 0,
    direction: '下行 · 上海 → 成都东',
    trainNo: 'D3056',
    trainType: 'CRH380AL · 16 辆长编（10 款车型可切换 · 不准入复兴号）',
    theme: { accent:'#3f7fa8', gold:'#f2bf4b', cyan:'#61d6e6' },
    spec: {
      maxSpeed: 300,
      control: 'CTCS-3（沪宁城际）· CTCS-2（宁蓉线）',
      track: 'CRTSⅠ/Ⅱ 型板式无砟轨道 · 宜万段有砟',
      trainNo: 'D3056',
      train: 'CRH380AL / CRH380BL · ATP 分段 300 / 250 / 200 / 160（本线无 350 区段，不准入复兴号）',
      /* 场景纵向压缩：最小站距 9.2km（昆山南—阳澄湖）× 40 = 368 世界单位，
       * 达到《合并规范》第 5 节的推荐值（≥360），站体不会互相插入；
       * 与京广（30）观感接近，观感速度 40×(300/3600×12) ≈ 40 单位/秒。 */
      unitPerKm: 40,
      geo: { lat0:31.25, lon0:121.46, lat1:30.63, lon1:104.14 }
    },
    stations: STATIONS,
    biomes: BIOMES,
    landmarks: LANDMARKS,
    segments: SEGMENTS,
    services: SERVICES,
    atpSegments: ATP_SEGMENTS,
    junctions: JUNCTIONS,
    signals: {
      home: ['黄','绿','红','黄','月白'],
      block: ['绿','红','黄'],
      text: { G:'绿灯 · 前方≥3闭塞分区空闲', GY:'绿黄灯 · 前方2分区空闲', Y:'黄灯 · 前方1分区空闲', R:'红灯 · 禁止越过' }
    }
  });
})(window);
