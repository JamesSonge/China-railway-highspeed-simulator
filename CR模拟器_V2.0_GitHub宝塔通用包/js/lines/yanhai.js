/* ==========================================================================
 * js/lines/yanhai.js — 沿海客专（上海虹桥 → 深圳北，1623 km，61 站）
 * --------------------------------------------------------------------------
 * 四纵之一 · 沿海通道 · 由六段既有客专 / 快速铁路串联：
 *   ① 沪杭客专   上海虹桥 — 杭州东   159 km   2010-10-26   ATP 300
 *   ② 杭甬客专   杭州东 — 宁波       150 km   2013-07-01   ATP 310
 *   ③ 甬台温铁路 宁波 — 温州南       275 km   2009-09-28   ATP 250
 *   ④ 温福铁路   温州南 — 福州南     298 km   2009-09-28   ATP 250
 *   ⑤ 福厦铁路   福州南 — 厦门北     227 km   2010-04-26   ATP 250
 *   ⑥ 厦深铁路   厦门北 — 深圳北     514 km   2013-12-28   ATP 200
 * 本文件只调 SIM.registerLine 与母题扩展点，不改 sim / world / hud / app。
 *
 * 【里程口径（务必看）】
 *   1) 规划口径：2008《中长期铁路网规划》「沿海客专 上海—深圳 1650 km」。
 *   2) 分段口径：159 + 150 + 275 + 298 + 227 + 514 = 1623 km。
 *   3) 本线采用【杭深线里程表 + 沪杭段】口径：
 *        沪杭客专 上海虹桥—杭州东 159 km
 *      + 杭深线   杭州东—深圳北 1464 km（沿线里程表累加）
 *      = 1623 km（末站深圳北 K1623，与 totalKm 严格相等）
 *      其中福州南—厦门北取 227 km（正线 226 km + 枢纽展线 1 km），
 *      厦门北—深圳北取 514 km（正线 502 km + 两端枢纽引入 12 km）。
 *   4) 1650 → 1623 的 27 km 差异为规划接线裕量与径路取整，详见
 *      docs/研究_沿海车站.md。
 *
 * 【速度口径（四段限速，禁止全线一个速度）】
 *   沪杭 300（设计 350 / 现图 300）
 *   杭甬 310（设计 350 / 现图 300–310，取 310）
 *   甬台温 / 温福 / 福厦 250（设计 250）
 *   厦深 200（设计 250 / 现图 200）
 *
 * 【地域母题（20 种，三组重点）】
 *   浙东水乡组：yhshuixiang / yhwuhen / yhbridge / yhceladon / yhfishport
 *   闽南红砖燕尾脊组：yhminnan / yhswallow / yhcitong（红砖、白石、燕尾脊）
 *   粤东骑楼组：yhyuedong / yharcade / yhhuizhou（连续拱廊、山花、茶铺）
 *   另有海湾 / 港口 / 太姥山 / 渔排 / 榕城 / 石厝 / 上海虹桥 / 钱塘 / 深圳北
 *   共 20 种，按站分配后 61 站无一重复外观。
 *
 * 【结构要点】
 *   · 台风天气：weatherPool 台风权重 28%，限速 160 km/h（暴雨 + 横风）；
 *   · 跨海 / 跨江地标：杭州湾跨海大桥（邻近）、泉州湾跨海大桥、
 *     平潭海峡公铁大桥（邻近）、瓯江 / 飞云江 / 鳌江 / 宁德 / 罗源湾；
 *   · 深圳北预留广深港高铁接口（junctions，to:['guangshenggang']）；
 *   · 站间距约束：unitPerKm 34 × 最小站距 11 km（庄桥—宁波）= 374
 *     世界单位 ≥ 360 硬约束（交互与 UI 规范 v2 §5）。
 * ========================================================================== */
(function (global) {
  const SIM = global.SIM = global.SIM || {};

  /* ---------- 站表 ----------
   * kind: terminal 起终点 / hub 枢纽 / major 大站 / small 一般站
   * 站名与 12306 现行站名一致。
   */
  const STATIONS = [
    /* ===== ① 沪杭客专 K0–K159（上海虹桥 → 杭州东）===== */
    { name:'上海虹桥', motif:'yhhongqiao', km:0,   plat:16, tracks:30, kind:'terminal',
      style:'16台30线 · 虹桥巨拱 + 玻璃幕墙 · 沪杭/京沪/沪昆三场并列', terrain:'长江三角洲 · 上海闵行', approx:false },
    { name:'上海松江',   motif:'yhwuhen',    km:31,  plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 乌篷船影 + 水巷粉墙', terrain:'长江三角洲 · 松江新城', approx:true },
    { name:'金山北',   motif:'yhwuhen',    km:48,  plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 乌篷船影 + 滨海塘路', terrain:'杭州湾北岸 · 金山枫泾', approx:true },
    { name:'嘉善南',   motif:'yhwuhen',    km:67,  plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 乌篷船影 + 水乡廊棚', terrain:'杭嘉湖平原 · 嘉善大云', approx:true },
    { name:'嘉兴南',   motif:'yhshuixiang',km:84,  plat:4,  tracks:8,  kind:'major',
      style:'4台8线 · 高架站 · 南湖菱歌 + 粉墙黛瓦廊棚', terrain:'杭嘉湖平原 · 嘉兴南湖', approx:false },
    { name:'桐乡',     motif:'yhshuixiang',km:112, plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 水乡河埠 + 马头墙', terrain:'杭嘉湖平原 · 桐乡乌镇', approx:true },
    { name:'海宁西',   motif:'yhshuixiang',km:133, plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 钱塘观潮 + 水巷漏窗', terrain:'杭嘉湖平原 · 海宁许村', approx:true },
    { name:'临平南',   motif:'yhshuixiang',km:144, plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 运河支汊 + 廊棚河埠', terrain:'长江三角洲 · 杭州临平', approx:true },
    { name:'杭州东',   motif:'yhqiantang', km:159, plat:15, tracks:30, kind:'hub',
      style:'15台30线 · 钱塘潮头 + 六和塔剪影 · 沪杭/杭甬/宁杭/杭长四场', terrain:'长江三角洲 · 杭州江干', approx:false },

    /* ===== ② 杭甬客专 K159–K309（杭州东 → 宁波）===== */
    { name:'杭州南',   motif:'yhqiantang', km:173, plat:6,  tracks:12, kind:'major',
      style:'6台12线 · 钱塘江潮 + 湘湖堤岸 · 杭甬/沪昆/萧甬接轨', terrain:'浙东丘陵 · 杭州萧山', approx:false },
    { name:'绍兴北',   motif:'yhceladon',  km:201, plat:4,  tracks:8,  kind:'major',
      style:'4台8线 · 高架站 · 越窑青瓷瓶 + 龙窑坡', terrain:'浙东水乡 · 绍兴越城', approx:false },
    { name:'绍兴东',   motif:'yhceladon',  km:233, plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 青瓷釉板 + 曹娥江水纹', terrain:'浙东水乡 · 绍兴上虞', approx:true },
    { name:'余姚北',   motif:'yhceladon',  km:265, plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 河姆渡稻穗 + 青瓷瓶', terrain:'浙东水乡 · 余姚凤山', approx:true },
    { name:'庄桥',     motif:'yhbridge',   km:298, plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 三孔石拱桥 + 廊桥屋面', terrain:'浙东水乡 · 宁波江北', approx:true },
    { name:'宁波',     motif:'yhport',     km:309, plat:8,  tracks:16, kind:'hub',
      style:'8台16线 · 三江口航标 + 集装箱堆场 · 杭甬/甬台温/萧甬', terrain:'浙东水乡 · 宁波海曙', approx:false },
    { name:'奉化',     motif:'yhbridge',   km:347, plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 剡溪石拱 + 廊桥马头墙', terrain:'浙东丘陵 · 奉化锦屏', approx:true },
    { name:'宁海',     motif:'yhbridge',   km:381, plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 石拱桥 + 滨海塘路', terrain:'浙东丘陵 · 宁海跃龙', approx:true },
    { name:'三门县',   motif:'yhbridge',   km:415, plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 三门湾石拱 + 廊桥', terrain:'浙东丘陵 · 三门海游', approx:true },

    /* ===== ③ 甬台温铁路 K309–K584（宁波 → 温州南）===== */
    { name:'临海',     motif:'yhfishport', km:438, plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 台州府城墙 + 灵江渔桅', terrain:'浙东南沿海 · 临海古城', approx:true },
    { name:'台州西',   motif:'yhfishport', km:461, plat:4,  tracks:8,  kind:'major',
      style:'4台8线 · 高架站 · 渔港桅杆 + 渔网幕', terrain:'浙东南沿海 · 台州黄岩', approx:false },
    { name:'温岭',     motif:'yhbay',      km:485, plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 海湾弧面 + 礁石浪花', terrain:'浙东南沿海 · 温岭泽国', approx:true },
    { name:'雁荡山',   motif:'yhbay',      km:508, plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 海湾弧面 + 雁荡峰影', terrain:'浙东南沿海 · 乐清雁荡', approx:true },
    { name:'乐清东',   motif:'yhbay',      km:531, plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 乐清湾弧面 + 滩涂', terrain:'浙东南沿海 · 乐清虹桥', approx:true },
    { name:'乐清',     motif:'yhbay',      km:549, plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 海湾弧面 + 瓯江北口', terrain:'浙东南沿海 · 乐清城南', approx:true },
    { name:'温州南',   motif:'yhport',     km:584, plat:6,  tracks:12, kind:'hub',
      style:'6台12线 · 瓯江帆影 + 江心屿双塔 · 甬台温/温福/金温', terrain:'浙东南沿海 · 温州瓯海', approx:false },
    { name:'瑞安',     motif:'yhport',     km:607, plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 飞云江码头 + 集装箱', terrain:'浙东南沿海 · 瑞安塘下', approx:true },
    { name:'平阳',     motif:'yhport',     km:624, plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 鳌江码头 + 龙门吊', terrain:'浙东南沿海 · 平阳鳌江', approx:true },
    { name:'苍南',     motif:'yhport',     km:641, plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 浙闽界港口 + 集装箱', terrain:'浙东南沿海 · 苍南灵溪', approx:true },

    /* ===== ④ 温福铁路 K584–K882（温州南 → 福州南）===== */
    { name:'福鼎',     motif:'yhtaimu',    km:678, plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 太姥石峰 + 云雾带', terrain:'闽浙沿海山地 · 福鼎桐山', approx:true },
    { name:'太姥山',   motif:'yhtaimu',    km:697, plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 太姥山石峰 + 白茶园', terrain:'闽浙沿海山地 · 福鼎太姥山', approx:true },
    { name:'霞浦',     motif:'yhtaimu',    km:731, plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 滩涂石峰 + 海带架', terrain:'闽浙沿海山地 · 霞浦松城', approx:true },
    { name:'福安',     motif:'yhyangmei',  km:763, plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 三都澳渔排 + 竹竿阵', terrain:'闽浙沿海山地 · 福安赛岐', approx:true },
    { name:'宁德',     motif:'yhyangmei',  km:790, plat:3,  tracks:6,  kind:'major',
      style:'3台6线 · 高架站 · 三都澳渔排 + 大黄鱼箱', terrain:'闽浙沿海山地 · 宁德蕉城', approx:false },
    { name:'罗源',     motif:'yhyangmei',  km:814, plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 罗源湾渔排 + 竹竿', terrain:'闽浙沿海山地 · 罗源凤山', approx:true },
    { name:'连江',     motif:'yhyangmei',  km:846, plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 闽江口渔排 + 滩涂', terrain:'闽浙沿海山地 · 连江敖江', approx:true },
    { name:'福州南',   motif:'yhrongcheng',km:882, plat:8,  tracks:16, kind:'hub',
      style:'8台16线 · 榕树冠 + 马鞍墙 · 温福/福厦/合福接轨', terrain:'闽江下游 · 福州仓山', approx:false },

    /* ===== ⑤ 福厦铁路 K882–K1109（福州南 → 厦门北）===== */
    { name:'福清',     motif:'yhrongcheng',km:918, plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 榕树冠 + 马鞍墙', terrain:'闽江下游 · 福清宏路', approx:true },
    { name:'涵江',     motif:'yhstonecuo', km:948, plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 花岗石厝 + 石雕窗', terrain:'闽中沿海 · 莆田涵江', approx:true },
    { name:'莆田',     motif:'yhstonecuo', km:968, plat:4,  tracks:8,  kind:'major',
      style:'4台8线 · 高架站 · 石厝石窗 + 木兰溪', terrain:'闽中沿海 · 莆田秀屿', approx:false },
    { name:'仙游',     motif:'yhstonecuo', km:992, plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 石雕窗 + 红砖门框', terrain:'闽中沿海 · 仙游枫亭', approx:true },
    { name:'惠安',     motif:'yhstonecuo', km:1019,plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 惠安石雕 + 石厝', terrain:'闽中沿海 · 惠安螺阳', approx:true },
    { name:'泉州',     motif:'yhcitong',   km:1037,plat:5,  tracks:10, kind:'major',
      style:'5台10线 · 东西塔 + 刺桐花 + 洛阳桥 · 福厦/泉漳接轨', terrain:'闽南台地 · 泉州丰泽', approx:false },
    { name:'晋江',     motif:'yhminnan',   km:1063,plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 红砖燕尾脊 + 白石拼花', terrain:'闽南台地 · 晋江池店', approx:true },
    { name:'厦门北',   motif:'yhminnan',   km:1109,plat:8,  tracks:16, kind:'hub',
      style:'8台16线 · 三重燕尾脊 + 白鹭翼板 · 福厦/厦深/龙厦', terrain:'闽南台地 · 厦门集美', approx:false },
    { name:'角美',     motif:'yhminnan',   km:1133,plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 红砖燕尾脊 + 九龙江', terrain:'闽南台地 · 漳州角美', approx:true },
    { name:'漳州',     motif:'yhswallow',  km:1151,plat:4,  tracks:8,  kind:'major',
      style:'4台8线 · 双层燕尾脊 + 白石窗框 · 厦深/龙厦接轨', terrain:'闽南台地 · 漳州龙海', approx:false },
    { name:'漳浦',     motif:'yhswallow',  km:1196,plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 双曲燕尾脊 + 红砖厝', terrain:'闽南台地 · 漳浦绥安', approx:true },
    { name:'云霄',     motif:'yhswallow',  km:1227,plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 双曲燕尾脊 + 将军山', terrain:'闽南台地 · 云霄云陵', approx:true },
    { name:'诏安',     motif:'yhswallow',  km:1259,plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 双曲燕尾脊 + 闽粤界牌', terrain:'闽南台地 · 诏安南诏', approx:true },

    /* ===== ⑥ 厦深铁路 K1109–K1623（厦门北 → 深圳北）===== */
    { name:'饶平',     motif:'yhyuedong',  km:1277,plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 骑楼拱廊 + 岭头茶山', terrain:'粤东沿海 · 潮州饶平', approx:true },
    { name:'潮汕',     motif:'yhyuedong',  km:1318,plat:5,  tracks:10, kind:'major',
      style:'5台10线 · 骑楼山花 + 工夫茶壶 · 厦深/梅汕接轨', terrain:'粤东沿海 · 潮州沙溪', approx:false },
    { name:'潮阳',     motif:'yhyuedong',  km:1343,plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 骑楼拱廊 + 英歌脸谱', terrain:'粤东沿海 · 汕头潮阳', approx:true },
    { name:'普宁',     motif:'yhyuedong',  km:1371,plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 骑楼拱廊 + 青梅园', terrain:'粤东沿海 · 揭阳普宁', approx:true },
    { name:'葵潭',     motif:'yhyuedong',  km:1402,plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 骑楼拱廊 + 龙江渡口', terrain:'粤东沿海 · 揭阳惠来', approx:true },
    { name:'陆丰',     motif:'yharcade',   km:1432,plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 连续拱廊 + 南洋山花', terrain:'粤东沿海 · 汕尾陆丰', approx:true },
    { name:'汕尾',     motif:'yharcade',   km:1467,plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 连续拱廊 + 品清湖', terrain:'粤东沿海 · 汕尾城区', approx:true },
    { name:'鲘门',     motif:'yharcade',   km:1500,plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 连续拱廊 + 红海湾', terrain:'粤东沿海 · 汕尾鲘门', approx:true },
    { name:'惠东',     motif:'yhhuizhou',  km:1535,plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 西湖九曲桥 + 客家骑楼', terrain:'珠江三角洲 · 惠州惠东', approx:true },
    { name:'惠州南',   motif:'yhhuizhou',  km:1567,plat:3,  tracks:6,  kind:'major',
      style:'3台6线 · 泗洲塔 + 九曲桥 · 厦深/广汕接轨', terrain:'珠江三角洲 · 惠州惠阳', approx:false },
    { name:'深圳坪山', motif:'yhhuizhou',  km:1587,plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 高架站 · 客家骑楼 + 坪山河', terrain:'珠江三角洲 · 深圳坪山', approx:true },
    { name:'深圳北',   motif:'yhshenzhen', km:1623,plat:11, tracks:20, kind:'terminal',
      style:'11台20线 · 鹏翼屋面 + 广深港接口门架 · 厦深/广深港/赣深/深茂', terrain:'珠江三角洲 · 深圳龙华', approx:false }
  ];

  /* ---------- 地貌分区（7 段，连续覆盖 0..1623）---------- */
  const BIOMES = [
    { from:0,    to:159,  id:'changjiang', name:'长江三角洲 · 沪杭水网',
      ground:'#7f9466', field:['#a3ad68','#b7b474','#8f9f5e'], leaf:['#42743a','#568940','#376a34'],
      mountain:'#6f8578', sky:'#95c2e2', treeDensity:0.9, houseDensity:1.8, hill:0.08, water:0.85 },
    { from:159,  to:309,  id:'zhedong',    name:'浙东水乡 · 杭甬丘陵',
      ground:'#748c5e', field:['#96a562','#aaa969','#829654'], leaf:['#3d7036','#4f803c','#346232'],
      mountain:'#6a8074', sky:'#92bddf', treeDensity:1.3, houseDensity:1.15, hill:0.75, water:0.55 },
    { from:309,  to:584,  id:'zhedongnan', name:'浙东南山海 · 三门湾—乐清湾',
      ground:'#6a865a', field:['#8aa05a','#9fa463','#76904e'], leaf:['#376830','#487838','#2f5c2b'],
      mountain:'#63796c', sky:'#8fbadd', treeDensity:1.5, houseDensity:0.85, hill:1.25, water:0.45 },
    { from:584,  to:882,  id:'minzhe',     name:'闽浙沿海山地 · 太姥山—三都澳',
      ground:'#637f55', field:['#829a54','#97a05e','#6e8a4a'], leaf:['#33602c','#447234','#2a5528'],
      mountain:'#5b7264', sky:'#8bb5d8', treeDensity:1.75, houseDensity:0.55, hill:1.7, water:0.35 },
    { from:882,  to:1109, id:'minnan',     name:'闽南沿海台地 · 泉州—厦门',
      ground:'#7f8f60', field:['#a1a761','#b6ad6c','#8b9c55'], leaf:['#447039','#568440','#3a6533'],
      mountain:'#76897c', sky:'#93c0e2', treeDensity:1.05, houseDensity:1.35, hill:0.55, water:0.5 },
    { from:1109, to:1467, id:'yuedong',    name:'粤东沿海 · 潮汕—汕尾',
      ground:'#7d8d5e', field:['#9da55f','#b2aa69','#899b54'], leaf:['#417038','#53813e','#386331'],
      mountain:'#748578', sky:'#92bfe1', treeDensity:0.95, houseDensity:1.25, hill:0.35, water:0.55 },
    { from:1467, to:1623, id:'zhujiang',   name:'珠江三角洲 · 惠州—深圳',
      ground:'#7a8f64', field:['#99a662','#aea96b','#869b56'], leaf:['#407137','#52833e','#376331'],
      mountain:'#708578', sky:'#94c1e2', treeDensity:0.8, houseDensity:1.9, hill:0.1, water:0.75 }
  ];

  /* ---------- 地标 ----------
   * kind: bridge / cableBridge / river / tunnel / city
   * length 为视觉世界单位（按真实参数艺术化缩放，非测绘数据）。
   * 邻近地标（杭州湾 / 平潭）不改变本线径路，仅作线侧远景。
   */
  const LANDMARKS = [
    { kind:'city',        name:'上海虹桥商务区',       km:12,   length:160, note:'虹桥枢纽周边天际线（示意）', approx:true },
    { kind:'city',        name:'嘉兴南湖 · 水乡',      km:74,   length:110, note:'南湖与杭嘉湖水网（示意）', approx:true },
    { kind:'cableBridge', name:'杭州湾跨海大桥（邻近）',km:190, length:200, note:'公路桥全长 35.7km · 位于线路北侧约 25km · 艺术化置于线侧', approx:true },
    { kind:'city',        name:'绍兴镜湖新区',         km:216,  length:130, note:'镜湖与越城水网（示意）', approx:true },
    { kind:'bridge',      name:'宁波特大桥',           km:330,  length:150, note:'杭甬客专宁波枢纽引入长桥（示意）', approx:true },
    { kind:'river',       name:'奉化江特大桥',         km:360,  length:160, note:'甬台温跨奉化江（示意）', approx:true },
    { kind:'bridge',      name:'三门湾特大桥',         km:399,  length:180, note:'甬台温跨三门湾滩涂（示意）', approx:true },
    { kind:'city',        name:'台州湾新区',           km:472,  length:120, note:'台州湾围垦与港区（示意）', approx:true },
    { kind:'bridge',      name:'乐清湾跨海特大桥',     km:519,  length:150, note:'甬台温跨乐清湾（示意）', approx:true },
    { kind:'river',       name:'瓯江特大桥',           km:562,  length:160, note:'甬台温跨瓯江北口（示意）', approx:true },
    { kind:'river',       name:'飞云江特大桥',         km:597,  length:150, note:'温福铁路跨飞云江（示意）', approx:true },
    { kind:'river',       name:'鳌江特大桥',           km:632,  length:120, note:'温福铁路跨鳌江（示意）', approx:true },
    { kind:'tunnel',      name:'分水关隧道',           km:660,  length:200, note:'全长 9.735km · 浙闽界分水关 · 温福铁路最长隧道之一', approx:true },
    { kind:'tunnel',      name:'太姥山隧道',           km:688,  length:120, note:'全长 7.127km · 温福铁路太姥山段', approx:true },
    { kind:'tunnel',      name:'霞浦隧道',             km:714,  length:180, note:'全长 13.099km · 温福铁路第二长隧', approx:true },
    { kind:'bridge',      name:'宁德特大桥',           km:777,  length:160, note:'全长 8.169km · 温福铁路跨三都澳湾顶', approx:true },
    { kind:'bridge',      name:'罗源湾特大桥',         km:803,  length:130, note:'温福铁路跨罗源湾（示意）', approx:true },
    { kind:'bridge',      name:'连江特大桥',           km:830,  length:150, note:'温福铁路跨敖江（示意）', approx:true },
    { kind:'cableBridge', name:'平潭海峡公铁大桥（邻近）',km:858,length:200, note:'全长 16.34km · 世界最长跨海公铁两用桥 · 位于福州南以东约 70km（邻近地标）', approx:true },
    { kind:'city',        name:'福州闽江口',           km:868,  length:120, note:'闽江口与马尾港（示意）', approx:true },
    { kind:'river',       name:'榕江特大桥',           km:902,  length:160, note:'福厦铁路跨乌龙江 / 榕江（示意）', approx:true },
    { kind:'bridge',      name:'木兰溪特大桥',         km:958,  length:100, note:'福厦铁路跨木兰溪（示意）', approx:true },
    { kind:'city',        name:'泉州湾新城',           km:1026, length:80,  note:'东海片区与洛阳江口（示意）', approx:true },
    { kind:'cableBridge', name:'泉州湾跨海大桥',       km:1048, length:260, note:'福厦铁路跨泉州湾 · 主桥长约 9.7km · 杭深线控制性工程', approx:true },
    { kind:'city',        name:'厦门环岛',             km:1090, length:200, note:'厦门本岛与集美天际线（示意）', approx:true },
    { kind:'bridge',      name:'九龙江特大桥',         km:1141, length:100, note:'厦深铁路跨九龙江（示意）', approx:true },
    { kind:'bridge',      name:'漳浦跨海大桥',         km:1176, length:180, note:'厦深铁路跨漳浦湾（示意）', approx:true },
    { kind:'city',        name:'东山湾',               km:1210, length:140, note:'东山岛与漳江口（示意）', approx:true },
    { kind:'bridge',      name:'诏安湾特大桥',         km:1244, length:150, note:'厦深铁路跨诏安湾（示意）', approx:true },
    { kind:'city',        name:'潮汕内海湾',           km:1297, length:200, note:'汕头内海湾与礐石（示意）', approx:true },
    { kind:'bridge',      name:'榕江特大桥（潮汕）',   km:1305, length:150, note:'厦深铁路跨榕江（示意）', approx:true },
    { kind:'bridge',      name:'练江特大桥',           km:1330, length:120, note:'厦深铁路跨练江（示意）', approx:true },
    { kind:'bridge',      name:'长沙湾特大桥',         km:1450, length:150, note:'厦深铁路跨长沙湾（示意）', approx:true },
    { kind:'river',       name:'东江特大桥',           km:1550, length:150, note:'厦深铁路跨东江（示意）', approx:true },
    { kind:'city',        name:'深圳前海',             km:1605, length:200, note:'前海与深圳湾天际线（示意）', approx:true }
  ];

  /* ---------- 区段（6 段，连续覆盖 0–1623） ---------- */
  const SEGMENTS = [
    { id:'huhang',  name:'沪杭客专', from:0,    to:159,  opened:'2010-10-26',
      note:'上海虹桥—杭州东 159km · 设计 350 / 现图 300 · 全线桥梁占 86%' },
    { id:'hangyong',name:'杭甬客专', from:159,  to:309,  opened:'2013-07-01',
      note:'杭州东—宁波 150km · 设计 350 / 现图 310 · 跨钱塘江、曹娥江' },
    { id:'yongtaiwen', name:'甬台温铁路', from:309, to:584, opened:'2009-09-28',
      note:'宁波—温州南 275km · 设计 250 · 三门湾 / 乐清湾桥隧群' },
    { id:'wenfu',   name:'温福铁路', from:584,  to:882,  opened:'2009-09-28',
      note:'温州南—福州南 298km · 设计 250 · 分水关 / 霞浦长隧' },
    { id:'fuxia',   name:'福厦铁路', from:882,  to:1109, opened:'2010-04-26',
      note:'福州南—厦门北 227km · 设计 250 · 跨泉州湾' },
    { id:'xiashen', name:'厦深铁路', from:1109, to:1623, opened:'2013-12-28',
      note:'厦门北—深圳北 514km · 设计 250 / 现图 200 · 闽粤沿海桥隧群' }
  ];

  /* ---------- 分段 ATP（300 / 310 / 250 / 200，四段递减）---------- */
  const ATP_SEGMENTS = [
    { from:0,    to:159,  atp:300, name:'沪杭客专 300' },
    { from:159,  to:309,  atp:310, name:'杭甬客专 310' },
    { from:309,  to:1109, atp:250, name:'甬台温 / 温福 / 福厦 250' },
    { from:1109, to:1623, atp:200, name:'厦深铁路 200' }
  ];

  /* ---------- 限速区（枢纽引入 / 台风多发段）---------- */
  const LIMIT_ZONES = [
    { from:154,  to:159,  limit:160, name:'杭州东枢纽 · 沪杭—杭甬引入' },
    { from:304,  to:309,  limit:160, name:'宁波枢纽 · 杭甬—甬台温引入' },
    { from:579,  to:584,  limit:160, name:'温州南枢纽 · 甬台温—温福引入' },
    { from:877,  to:882,  limit:160, name:'福州南枢纽 · 温福—福厦引入' },
    { from:1104, to:1109, limit:160, name:'厦门北枢纽 · 福厦—厦深引入' },
    { from:1618, to:1623, limit:120, name:'深圳北枢纽 · 终到引入' }
  ];

  /* ---------- 枢纽接口（引擎字段为 lines[]，to[] 为线路 id 预留）----------
   * 深圳北：用户明确要求预留广深港高铁接口，to 指向 guangshenggang。
   */
  const JUNCTIONS = [
    { km:0,     name:'上海虹桥枢纽 · 沪杭起点', lines:['京沪高铁','沪宁城际','沪昆高铁','沪杭客专'],
      to:['jinghu','hukun'], note:'虹桥站三场并列 · 本线沿沪杭客专南行' },
    { km:159,   name:'杭州东枢纽 · 沪杭—杭甬接轨', lines:['沪杭客专','杭甬客专','宁杭高铁','杭长高铁'],
      to:['hukun'], note:'杭州东站 · 四线交汇 · 本线转杭甬客专' },
    { km:309,   name:'宁波枢纽 · 杭甬—甬台温接轨', lines:['杭甬客专','甬台温铁路','萧甬铁路'],
      to:[], note:'宁波站 · 杭甬客专与甬台温铁路在此衔接' },
    { km:584,   name:'温州南枢纽 · 甬台温—温福接轨', lines:['甬台温铁路','温福铁路','金温铁路'],
      to:[], note:'温州南站 · 三线交汇 · 本线转温福铁路' },
    { km:882,   name:'福州南枢纽 · 温福—福厦接轨', lines:['温福铁路','福厦铁路','合福高铁'],
      to:[], note:'福州南站 · 温福与福厦贯通 · 合福高铁接入' },
    { km:1109,  name:'厦门北枢纽 · 福厦—厦深接轨', lines:['福厦铁路','厦深铁路','龙厦铁路'],
      to:[], note:'厦门北站 · 本线由此转入厦深铁路' },
    { km:1318,  name:'潮汕枢纽 · 厦深—梅汕接轨', lines:['厦深铁路','梅汕铁路'],
      to:[], note:'潮汕站 · 厦深铁路与梅汕铁路交汇' },
    { km:1567,  name:'惠州南枢纽 · 厦深—广汕接轨', lines:['厦深铁路','广汕高铁'],
      to:[], note:'惠州南站 · 厦深铁路与广汕高铁交汇' },
    { km:1623,  name:'深圳北枢纽 · 沿海—广深港接口', lines:['厦深铁路','广深港高铁','赣深高铁','深茂铁路'],
      to:['guangshenggang'], reserve:true,
      note:'广深港高铁接口预留（广州南—香港西九龙）· 厦深 / 赣深 / 深茂同场' }
  ];

  /* ---------- 车次（3 个；stops 站名与 stations[].name 一字不差）---------- */
  const SERVICES = [
    { id:'D2281', name:'D2281 · 沪深标杆', kind:'express', defaultTrain:'crh380bl',
      stops:['上海虹桥','杭州东','宁波','温州南','福州南','厦门北','潮汕','惠州南','深圳北'],
      note:'沿海通道标杆 · 仅停 9 站 · 全程 300/310/250/200 分段 · 和谐号 CRH380BL 担当' },
    { id:'D3111', name:'D3111 · 沪深加停', kind:'semi', defaultTrain:'crh380bl',
      stops:['上海虹桥','嘉兴南','杭州东','绍兴北','宁波','台州西','温州南','宁德','福州南',
             '莆田','泉州','厦门北','漳州','潮汕','汕尾','惠州南','深圳北'],
      note:'加停 17 站 · 和谐号 CRH380BL · 闽粤沿海逐段降速' },
    { id:'D2283', name:'D2283 · 各站停车', kind:'local', defaultTrain:'crh380al',
      stops:null,
      note:'CRH380AL · 全线 61 站逐站办理客运' },
    /* 动卧：走沿海高铁的动卧一律终到广州南 —— 本线运行至深圳北，
     * 深圳北—广州南经广深港高铁延伸（单线模拟器不铺该段，车次名与备注写明）。 */
    { id:'D907', name:'动卧 · 上海虹桥→广州南（经广深港）', kind:'express', sleeper:true,
      defaultTrain:'cr400afae',
      stops:['上海虹桥','杭州东','宁波','温州南','福州南','厦门北','深圳北'],
      note:'动卧 · 沿海夜间铺位车 · 深圳北后经广深港高铁至广州南 · 终到广州南' },
    /* 沪苍区间车：沿海 CRH2C 只准苍南以北，本车次到苍南为止 */
    { id:'D3101', name:'D3101 · 沪苍城际', kind:'semi', label:'沪苍城际 · 上海虹桥→苍南',
      defaultTrain:'crh2c', endKm:641,
      stops:['上海虹桥','杭州东','绍兴北','宁波','台州西','温州南','瑞安','平阳','苍南'],
      note:'沿海北段区间车 · 终到苍南 · CRH2C 允许区间（苍南以北）' }
  ];

  /* ==========================================================================
   * 母题扩展（20 种，单参数 ctx 约定）
   *   · ctx 提供 bd/bl/bh/bx/fx、group、stMat、mat、MAT、U、T、st
   *   · 立面朝 −x（fx ≈ 14.75），站房沿 z 展开（长 bl），站台在 +x
   *   · 不得在扩展函数里改站台几何（站台必须可停靠）
   * ========================================================================== */
  const MOTIF_EXT = SIM.MOTIF_EXT = SIM.MOTIF_EXT || {};
  const ROOF_EXT = SIM.MOTIF_ROOF_EXT = SIM.MOTIF_ROOF_EXT || {};
  function reg(name, roofHex, fn) { MOTIF_EXT[name] = fn; ROOF_EXT[name] = roofHex; }

  /* ---------- 构件工具 ---------- */
  function face(c, hex, thick, h, width, z, y0, opt) {
    const m = c.stMat(hex, (opt && opt.r) || .78, (opt && opt.m) || .06);
    c.U.box(c.group, thick, h, width, c.fx - thick / 2, y0 + h / 2, z, m);
  }
  /* 立面贴面：只覆盖站房正立面，厚度 1.2，不越过站台边缘（x ≥ 11.7） */
  function skin(c, hex, h, y0, z, opt) {
    const m = c.stMat(hex, (opt && opt.r) || .9, (opt && opt.m) || .03);
    c.U.box(c.group, 1.2, h, c.bl * ((opt && opt.w) || .94), c.fx - .45, y0 + h / 2, z || 0, m);
  }
  function band(c, hex, thick, h, y, z, opt) {
    const m = c.stMat(hex, (opt && opt.r) || .72, (opt && opt.m) || .12);
    c.U.box(c.group, thick, h, c.bl * .92, c.fx - thick / 2, y, z, m);
  }
  function cyl(c, hex, rt, rb, h, x, y, z, opt) {
    const m = c.stMat(hex, (opt && opt.r) || .70, (opt && opt.m) || .1);
    const mesh = new c.T.Mesh(new c.T.CylinderGeometry(rt, rb, h, 10, 1), m);
    mesh.position.set(x, y, z);
    c.group.add(mesh);
    return mesh;
  }
  function cone(c, hex, r, h, x, y, z, seg, opt) {
    const m = c.stMat(hex, (opt && opt.r) || .7, (opt && opt.m) || .1);
    const mesh = new c.T.Mesh(new c.T.ConeGeometry(r, h, seg || 8), m);
    mesh.position.set(x, y, z);
    c.group.add(mesh);
    return mesh;
  }
  function ball(c, hex, r, x, y, z, opt) {
    const m = c.stMat(hex, (opt && opt.r) || .8, (opt && opt.m) || .04);
    const mesh = new c.T.Mesh(new c.T.SphereGeometry(r, 10, 8), m);
    mesh.position.set(x, y, z);
    c.group.add(mesh);
    return mesh;
  }
  function ridge(c, hex, y, opt) {
    const m = c.stMat(hex, (opt && opt.r) || .6, (opt && opt.m) || .2);
    c.U.box(c.group, 1.8, 1.0, c.bl + 3, c.bx, y, 0, m);
  }
  function along(c, n, fn) {
    for (let i = 0; i < n; i++) fn((i - (n - 1) / 2) * (c.bl / (n + 0.2)), i);
  }
  function hash(s) {
    let h = 0;
    const str = String(s || '');
    for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
    return h;
  }

  /* ===================== 浙东水乡组 ===================== */

  /* --- 1 水乡：粉墙黛瓦 + 廊棚河埠 --- */
  reg('yhshuixiang', '#4c5551', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T, st } = c;
    const wall = stMat('#e9e6da', .9, .03), tile = stMat('#4c5551', .86, .05),
          wood = stMat('#7d5f45', .84, .05), water = stMat('#6f9aa8', .3, .25),
          stone = stMat('#9a978c', .93, .02);
    skin(c, '#e9e6da', bh * .74, 0, 0);
    U.box(group, bd + 5, .55, bl + 4, bx, bh + 1.0, 0, tile);
    U.box(group, bd + 3, .35, bl * .97, bx, bh + 1.55, 0, tile);
    for (let k = -3; k <= 3; k++) U.box(group, .32, 3.4, .32, fx - 2.4, 1.7, k * bl / 7.4, wood);
    U.box(group, 1.4, .32, bl * .92, fx - 2.4, 3.4, 0, tile);
    for (let i = 0; i < 4; i++)
      U.box(group, 3.2 - i * .5, .34, bl * .34, 12.6 + i * .45, 1.3 + i * .34, bl * .20, stone);
    U.box(group, 2.6, .12, bl * .7, 12.6, 1.31, -bl * .08, water);
    for (let k = -2; k <= 2; k++) {
      const r = new T.Mesh(new T.TorusGeometry(1.2, .22, 8, 16), tile);
      r.rotation.y = -Math.PI / 2; r.position.set(fx - .1, bh * .56, k * bl / 6.6); group.add(r);
    }
    [-1, 1].forEach(s => {
      for (let i = 0; i < 3; i++) {
        const h = 1.0 + i * 1.8;
        U.box(group, bd + 2 - i * 2.6, h, 1.0, bx, bh + 1.2 + h / 2, s * (bl / 2 - 1.0), tile);
      }
    });
    ridge(c, '#3f4844', bh + 1.9);
  });

  /* --- 2 乌篷船影：水巷 + 乌篷船 + 水纹 --- */
  reg('yhwuhen', '#46524f', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const wall = stMat('#ece9df', .9, .03), tile = stMat('#46524f', .86, .05),
          wood = stMat('#6b5540', .84, .06), water = stMat('#6f9aa8', .28, .3),
          hullM = stMat('#3f3a34', .8, .05), canopyM = stMat('#2f2c28', .9, .03);
    skin(c, '#ece9df', bh * .7, 0, 0);
    U.box(group, bd + 4, .5, bl + 3, bx, bh + 1.0, 0, tile);
    U.box(group, 2.6, .12, bl * .86, 13.1, 1.31, 0, water);
    for (let k = -1; k <= 1; k++) {
      const z = k * bl * .26;
      const hull = new T.Mesh(new T.CylinderGeometry(1.1, 1.4, bl * .22, 12, 1, false, 0, Math.PI), hullM);
      hull.rotation.x = Math.PI / 2; hull.position.set(13.1, 1.85, z); group.add(hull);
      const canopy = new T.Mesh(new T.CylinderGeometry(.8, .9, bl * .12, 10, 1, false, 0, Math.PI), canopyM);
      canopy.rotation.x = Math.PI / 2; canopy.position.set(13.1, 2.5, z); group.add(canopy);
    }
    for (let k = 0; k < 3; k++) {
      const w = new T.Mesh(new T.TorusGeometry(1.6 + k * .4, .12, 6, 18, Math.PI * .9), water);
      w.rotation.set(Math.PI / 2, 0, -.4); w.position.set(13.0, 1.34, -bl * .2 + k * 2.8); group.add(w);
    }
    for (let k = -3; k <= 3; k++) U.box(group, .22, bh * .5, 1.4, fx - .1, bh * .52, k * bl / 7.6, wood);
    ridge(c, '#3a4441', bh + 1.8);
  });

  /* --- 3 石拱桥 + 廊桥 + 马头墙 --- */
  reg('yhbridge', '#6b6f66', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const stone = stMat('#9a978c', .92, .03), tile = stMat('#5a625e', .86, .05),
          water = stMat('#6f9aa8', .3, .25);
    U.box(group, bd + 2, 1.2, bl * .96, bx, .8, 0, stone);
    [-1, 0, 1].forEach((s, i) => {
      const r = i === 1 ? 3.6 : 2.4;
      const a = new T.Mesh(new T.TorusGeometry(r, .4, 8, 20, Math.PI), stone);
      a.rotation.y = -Math.PI / 2; a.position.set(fx - .4, 2.6, s * bl * .26); group.add(a);
    });
    U.box(group, bd + 1.4, .5, bl * .92, bx, bh * .66, 0, tile);
    for (let k = -3; k <= 3; k++) U.box(group, .28, bh * .5, .28, fx - 2.2, bh * .25, k * bl / 7.2, stone);
    U.box(group, 3.0, .35, bl * .9, fx - 2.2, bh * .58, 0, tile);
    [-1, 1].forEach(s => {
      for (let i = 0; i < 3; i++) {
        const h = bh * .12 + i * 1.1;
        U.box(group, bd + 2 - i * 2.4, h, 1.0, bx, bh * .72 + h / 2, s * (bl / 2 - 1.1), stone);
      }
    });
    U.box(group, 4.0, .18, bl * .7, fx - 4.6, .18, 0, water);
    ridge(c, '#4f5854', bh + 1.0);
  });

  /* --- 4 越窑青瓷 + 龙窑 --- */
  reg('yhceladon', '#7e9a8f', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const cel = stMat('#8fb0a4', .34, .28), deep = stMat('#5f7f76', .42, .26),
          clay = stMat('#9a6a4e', .9, .03);
    for (let k = -3; k <= 3; k++)
      U.box(group, 2.2, 2.2, bl * .12, 13.15, 1.25 + 1.1 + (k + 3) * .2, k * bl * .32, clay);
    const vase = new T.Mesh(new T.CylinderGeometry(1.3, 2.2, bh * .8, 14), cel);
    vase.position.set(13.5, bh * .42 + .9, bl * .24); group.add(vase);
    const lip = new T.Mesh(new T.TorusGeometry(1.4, .22, 8, 18), deep);
    lip.rotation.x = Math.PI / 2; lip.position.set(13.5, bh * .83 + .9, bl * .24); group.add(lip);
    for (let k = -2; k <= 2; k++) U.box(group, .24, bh * .44, 1.6, fx - .1, bh * .5, k * bl / 6.4, k % 2 ? cel : deep);
    U.box(group, bd + 3, .55, bl + 2, bx, bh + 1.0, 0, cel);
    ridge(c, '#6f8f84', bh + 1.6);
  });

  /* --- 5 渔港桅杆 + 渔网 --- */
  reg('yhfishport', '#5c6a6e', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const steel = stMat('#8d939a', .5, .45), water = stMat('#6f9aa8', .28, .3),
          hullM = stMat('#7d4a3c', .7, .08), netCol = stMat('#c9d2c8', .8, .04);
    U.box(group, 2.6, .12, bl * .9, 13.1, 1.31, 0, water);
    for (let k = -2; k <= 2; k++) {
      const z = k * bl * .16;
      U.box(group, .22, bh * .9, .22, 12.6, 1.25 + bh * .45, z, steel);
      U.box(group, 2.4, .16, .16, 12.6, 1.25 + bh * .72, z, steel);
      const net = new T.Mesh(new T.PlaneGeometry(2.2, bh * .48),
        new T.MeshStandardMaterial({ color: 0xc9d2c8, transparent: true, opacity: .42, side: T.DoubleSide, roughness: .95 }));
      net.position.set(12.6, 1.25 + bh * .42, z + 1.3); net.rotation.y = -Math.PI / 2; group.add(net);
    }
    for (let k = -1; k <= 1; k++) {
      const b = new T.Mesh(new T.CylinderGeometry(.9, 1.2, bl * .16, 10, 1, false, 0, Math.PI), hullM);
      b.rotation.x = Math.PI / 2; b.position.set(13.1, 1.8, k * bl * .25); group.add(b);
    }
    for (let k = -3; k <= 3; k++) U.box(group, .24, bh * .4, 1.0, fx - .1, bh * .42, k * bl / 7.6, netCol);
    U.box(group, bd + 3, .5, bl + 2, bx, bh + 1.0, 0, stMat('#5c6a6e', .86, .05));
    ridge(c, '#4f5c5e', bh + 1.4);
  });

  /* ===================== 海湾 / 港口 ===================== */

  /* --- 6 海湾弧面 + 礁石 --- */
  reg('yhbay', '#6f8f96', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const water = stMat('#5f8fa2', .25, .3), rock = stMat('#7d7f78', .96, .02),
          shell = stMat('#d8e2e0', .5, .16);
    U.box(group, 2.6, .12, bl * .9, 13.1, 1.31, 0, water);
    const bay = new T.Mesh(new T.CylinderGeometry(bd * .6, bd * .6, bl * .8, 16, 1, false, 0, Math.PI), shell);
    bay.rotation.x = Math.PI / 2; bay.position.set(bx, bh + 1.1, 0); group.add(bay);
    [-1, 1].forEach(s => {
      const r = new T.Mesh(new T.DodecahedronGeometry(1.5, 0), rock);
      r.position.set(13.1, 2.0, s * bl * .24); r.scale.set(1.1, .8, 1); group.add(r);
    });
    for (let k = 0; k < 3; k++) {
      const w = new T.Mesh(new T.TorusGeometry(1.8 + k * .35, .12, 6, 20, Math.PI * .8), water);
      w.rotation.set(Math.PI / 2, 0, -.35); w.position.set(13.0, 1.34, -bl * .18 + k * 3.2); group.add(w);
    }
    for (let k = -4; k <= 4; k++) U.box(group, .22, bh * .42, 1.1, fx - .1, bh * .5, k * bl / 9.4, stMat('#7fa8b2', .25, .42));
    ridge(c, '#5f7d84', bh + 1.5);
  });

  /* --- 7 港口：集装箱 + 龙门吊（宁波 / 温州南变体）--- */
  reg('yhport', '#6d7c86', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T, st } = c;
    const conc = stMat('#9aa0a2', .92, .03), steel = stMat('#6f808c', .5, .4),
          water = stMat('#5f8396', .25, .3);
    const cols = ['#a85a48', '#3f7f8c', '#c9a24a', '#5f7a5f'];
    U.box(group, 2.6, .12, bl * .9, 13.1, 1.31, 0, water);
    for (let k = -2; k <= 2; k++) {
      const z = k * bl * .14;
      U.box(group, 2.4, 1.6, 5.6, 13.0, 2.05, z, stMat(cols[(k + 4) % 4], .7, .1));
      if (k % 2 === 0) U.box(group, 2.4, 1.5, 5.6, 13.0, 3.6, z, stMat(cols[(k + 3) % 4], .7, .1));
    }
    [-1, 1].forEach(s => U.box(group, 1.0, bh * .9, 1.0, 12.4, 1.25 + bh * .45, s * bl * .28, steel));
    U.box(group, 1.2, .8, bl * .62, 12.4, 1.25 + bh * .9, 0, steel);
    if (st.name === '温州南') {
      [-1, 1].forEach(s => {
        for (let i = 0; i < 5; i++)
          U.box(group, 2.0 - i * .2, 1.4, 2.0 - i * .2, 12.9, 1.95 + i * 1.5, s * bl * .10, stMat('#d8d0be', .9, .03));
        cone(c, '#8a6f3e', 1.2, 2.0, 12.9, 1.95 + 5 * 1.5 + 1.0, s * bl * .10, 8, { r: .55, m: .3 });
      });
    } else if (st.kind === 'hub') {
      cyl(c, '#d8d0be', .9, 1.3, bh * .8, 13.2, 1.25 + bh * .4, -bl * .22);
      cone(c, '#3f7f8c', 1.4, 2.6, 13.2, 1.25 + bh * .8 + 1.3, -bl * .22, 8, { r: .5, m: .2 });
    }
    for (let k = -3; k <= 3; k++) U.box(group, .22, bh * .38, 1.0, fx - .1, bh * .42, k * bl / 7.6, conc);
    U.box(group, bd + 3, .5, bl + 2, bx, bh + 1.0, 0, conc);
    ridge(c, '#5c6a74', bh + 1.4);
  });

  /* ===================== 闽东 / 闽中 ===================== */

  /* --- 8 太姥山石峰 + 云雾 --- */
  reg('yhtaimu', '#6f776d', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const rock = stMat('#7d8278', .97, .02), cloud = stMat('#e6ebea', .6, .05),
          wall = stMat('#d8d6c8', .9, .03);
    [[-8, 1.0, -bl * .34, 7], [-5, 1.3, bl * .30, 9], [2, .85, -bl * .28, 6]].forEach((p, i) => {
      const m = new T.Mesh(new T.ConeGeometry(p[3], bh * (1.4 + i * .15), 6), rock);
      m.position.set(bx + bd * .75 + i * 5, bh * (.7 + i * .07), p[2]); m.rotation.y = i * .6; group.add(m);
    });
    for (let k = -2; k <= 2; k++) {
      const cl = new T.Mesh(new T.SphereGeometry(2.2, 10, 6), cloud);
      cl.scale.set(1.5, .38, 1.0); cl.position.set(13.2, bh * 1.12, k * bl * .13); group.add(cl);
    }
    skin(c, '#d8d6c8', bh * .6, 0, 0);
    U.box(group, bd + 4, .5, bl + 2, bx, bh + 1.0, 0, stMat('#5f6a60', .86, .05));
    for (let k = -3; k <= 3; k++) U.box(group, .24, bh * .4, 1.0, fx - .1, bh * .42, k * bl / 7.6, rock);
    ridge(c, '#5f6a60', bh + 1.4);
  });

  /* --- 9 滩涂渔排 + 竹竿阵 --- */
  reg('yhyangmei', '#5f7570', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const water = stMat('#6f95a2', .25, .3), bamboo = stMat('#b6a06a', .85, .04),
          wood = stMat('#7d5f45', .86, .05);
    U.box(group, 2.6, .12, bl * .9, 13.1, 1.31, 0, water);
    for (let i = 0; i < 3; i++) for (let k = -4; k <= 4; k++)
      U.box(group, .18, 3.2 + (i % 2) * .6, .18, 12.2 + i * .6, 1.25 + (3.2 + (i % 2) * .6) / 2, k * bl * .10, bamboo);
    for (let k = -1; k <= 1; k++) {
      U.box(group, 2.4, .45, 3.4, 13.0, 1.5, k * bl * .22, wood);
      U.box(group, 1.9, .6, 2.6, 13.0, 2.05, k * bl * .22, stMat('#c9c2b0', .85, .04));
      U.box(group, 2.2, .25, 3.0, 13.0, 2.45, k * bl * .22, stMat('#4f5854', .86, .05));
    }
    skin(c, '#d8d6c8', bh * .58, 0, 0);
    U.box(group, bd + 4, .5, bl + 2, bx, bh + 1.0, 0, stMat('#5f7570', .86, .05));
    ridge(c, '#4f6660', bh + 1.4);
  });

  /* --- 10 榕树 + 马鞍墙 --- */
  reg('yhrongcheng', '#4e5a52', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T, st } = c;
    const white = stMat('#e8e5da', .9, .03), tile = stMat('#4e5a52', .88, .04),
          leaf = stMat('#4f7a45', .9, .02);
    skin(c, '#e8e5da', bh * .68, 0, 0);
    U.box(group, bd + 5, .55, bl + 4, bx, bh + 1.0, 0, tile);
    [-1, 1].forEach(s => {
      for (let i = 0; i < 4; i++) {
        const h = bh * .16 + i * 1.2;
        U.box(group, bd + 2 - i * 1.8, h, 1.2, bx, bh * .7 + h / 2, s * (bl / 2 - 1.2), tile);
      }
    });
    const n = st.kind === 'hub' ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const z = (i ? 1 : -1) * bl * .30;
      cyl(c, '#7d5f45', .55, .9, bh * .62, 12.7, bh * .31, z);
      for (let k = 0; k < 4; k++) {
        const b = ball(c, '#4f7a45', 3.2 - k * .45, 12.7 + (k % 2 ? .8 : -.8), bh * .72 + k * .8, z + (k - 1.5) * 1.4, { r: .92, m: .02 });
        b.scale.set(1.2, .7, 1.1);
      }
    }
    for (let k = -3; k <= 3; k++) U.box(group, .22, bh * .44, 1.2, fx - .1, bh * .48, k * bl / 7.4, stMat('#5f6a60', .86, .05));
    ridge(c, '#3f4a44', bh + 1.9);
  });

  /* --- 11 花岗岩石厝 + 石雕窗 --- */
  reg('yhstonecuo', '#7d7a6e', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const stone = stMat('#b9b6a8', .94, .02), dark = stMat('#8a877a', .94, .02),
          tile = stMat('#6f6a60', .88, .04), red = stMat('#9c4a3a', .8, .08);
    skin(c, '#b9b6a8', bh * .72, 0, 0);
    for (let i = 1; i <= 4; i++) U.box(group, .2, .18, bl * .94, fx - .05, i * bh * .16, 0, dark);
    for (let k = -2; k <= 2; k++) {
      const z = k * bl / 6.4;
      U.box(group, .24, 2.2, 2.2, fx - .08, bh * .56, z, dark);
      U.box(group, .16, .5, 2.2, fx - .18, bh * .56, z, stone);
      U.box(group, .16, 2.2, .5, fx - .18, bh * .56, z, stone);
    }
    U.box(group, .5, bh * .5, bl * .24, fx - .15, bh * .32, 0, red);
    U.box(group, bd + 4, .5, bl + 2, bx, bh + 1.0, 0, tile);
    ridge(c, '#5f5a50', bh + 1.4);
  });

  /* ===================== 闽南红砖燕尾脊组 ===================== */

  /* --- 12 刺桐港：东西塔 + 洛阳桥 + 刺桐花 --- */
  reg('yhcitong', '#8a4a3c', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const red = stMat('#a8453a', .86, .04), stone = stMat('#9a978c', .93, .02),
          dark = stMat('#6f342c', .88, .04);
    skin(c, '#a8453a', bh * .72, 0, 0);
    U.box(group, bd + 6, .6, bl + 5, bx, bh + 1.0, 0, dark);
    [-1, 1].forEach(s => {
      const e = U.box(group, bd + 6, .42, bl * .34, bx, bh + 1.5, s * bl * .24, dark);
      e.rotation.x = -s * .24;
      const tip = U.box(group, bd + 6, .32, bl * .13, bx, bh + 2.0, s * bl * .44, dark);
      tip.rotation.x = -s * .62;
    });
    [-1, 1].forEach(s => {
      for (let i = 0; i < 5; i++)
        U.box(group, 2.4 - i * .28, 1.5, 2.4 - i * .28, 12.9, 1.25 + bh * .5 + i * 1.55, s * bl * .16, stone);
      cone(c, '#8a8578', 1.2, 2.0, 12.9, 1.25 + bh * .5 + 5 * 1.55 + 1.0, s * bl * .16, 8, { r: .6, m: .2 });
    });
    for (let k = -2; k <= 2; k++) ball(c, '#c9523f', .55, fx - 1.2, bh * .78, k * bl * .09, { r: .66, m: .04 });
    for (let k = -3; k <= 3; k++) U.box(group, .22, bh * .4, 1.0, fx - .1, bh * .46, k * bl / 7.6, stone);
    ridge(c, '#6f342c', bh + 1.7);
  });

  /* --- 13 红砖燕尾脊（闽南主母题，厦门北三重脊）--- */
  reg('yhminnan', '#9c4436', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T, st } = c;
    const red = stMat('#a8453a', .86, .04), white = stMat('#d8d0be', .9, .03),
          dark = stMat('#6f342c', .88, .04);
    skin(c, '#a8453a', bh * .74, 0, 0);
    for (let k = -4; k <= 4; k++) {
      const d = new T.Mesh(new T.BoxGeometry(.18, 1.2, 1.2), white);
      d.rotation.x = Math.PI / 4; d.position.set(fx - .08, bh * .38, k * bl / 9.4); group.add(d);
    }
    U.box(group, .22, .28, bl * .94, fx - .1, bh * .62, 0, white);
    const tiers = st.kind === 'hub' ? 3 : 2;
    for (let t = 0; t < tiers; t++) {
      const y = bh + .9 + t * .8, w = bd + 7 - t * 2.2, l = bl + 4 - t * 8;
      U.box(group, w, .5, l, bx, y, 0, dark);
      [-1, 1].forEach(s => {
        const e = U.box(group, w, .34, l * .24, bx, y + .38, s * l * .34, dark);
        e.rotation.x = -s * .36;
        const tip = U.box(group, w, .26, l * .09, bx, y + .78, s * l * .48, dark);
        tip.rotation.x = -s * .72;
      });
    }
    if (st.kind === 'hub') {
      [-1, 1].forEach(s => {
        const wing = U.box(group, bd * .8, .4, bl * .30, bx, bh + 3.0, s * bl * .20, white);
        wing.rotation.x = s * .18;
      });
    }
    ridge(c, '#5f2f28', bh + 2.2);
  });

  /* --- 14 双曲燕尾脊（漳州—诏安）--- */
  reg('yhswallow', '#a04a3a', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const red = stMat('#a8453a', .86, .04), white = stMat('#d8d0be', .9, .03),
          dark = stMat('#6f342c', .88, .04);
    skin(c, '#a8453a', bh * .7, 0, 0);
    for (let t = 0; t < 2; t++) {
      const y = bh + .9 + t * 1.4, w = bd + 8 - t * 2.4, l = bl + 2 - t * 10;
      U.box(group, w, .46, l, bx, y, 0, dark);
      [-1, 1].forEach(s => {
        const e1 = U.box(group, w, .32, l * .26, bx, y + .42, s * l * .33, dark); e1.rotation.x = -s * .3;
        const e2 = U.box(group, w, .28, l * .12, bx, y + .82, s * l * .47, dark); e2.rotation.x = -s * .66;
        const tip = U.box(group, w * .8, .24, 2.2, bx, y + 1.12, s * l * .53, dark); tip.rotation.x = -s * .9;
      });
    }
    for (let k = -3; k <= 3; k++) U.box(group, .24, 1.8, 1.8, fx - .08, bh * .54, k * bl / 8.2, white);
    for (let k = -5; k <= 5; k++) U.box(group, .16, bh * .6, .2, fx - .14, bh * .36, k * bl / 11, white);
    ridge(c, '#5f2f28', bh + 2.2);
  });

  /* ===================== 粤东骑楼组 ===================== */

  /* --- 15 骑楼 + 连续拱廊 + 潮汕茶壶 --- */
  reg('yhyuedong', '#8a6a4e', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T, st } = c;
    const cream = stMat('#ddd2ba', .9, .03), ochre = stMat('#b98d5f', .88, .04),
          teal = stMat('#5f7f76', .82, .05), dark = stMat('#4b4a42', .86, .05);
    skin(c, '#ddd2ba', bh * .72, 0, 0);
    for (let k = -4; k <= 4; k++) {
      const z = k * bl / 9.2;
      U.box(group, .5, bh * .42, .5, fx - 2.4, bh * .21, z, ochre);
      if (k < 4) {
        const a = new T.Mesh(new T.TorusGeometry(bl / 18.4 - .5, .18, 6, 14, Math.PI), ochre);
        a.rotation.y = -Math.PI / 2; a.position.set(fx - 2.4, bh * .42, z + bl / 18.4); group.add(a);
      }
    }
    U.box(group, 1.2, .3, bl * .94, fx - 2.4, bh * .44, 0, teal);
    for (let k = -4; k <= 4; k++) U.box(group, .22, bh * .22, 1.0, fx - .1, bh * .62, k * bl / 9.4, dark);
    for (let k = -3; k <= 3; k++) U.box(group, .26, .5, .26, fx - .1, bh * .78, k * bl / 7.6, teal);
    U.box(group, 2.6, 1.4, bl * .16, bx, bh + 1.2, 0, ochre).rotation.z = .78;
    U.box(group, bd + 4, .5, bl + 2, bx, bh + 1.0, 0, dark);
    if (st.name === '潮汕') {
      cyl(c, '#b98d5f', 1.2, 1.6, 1.6, 12.8, bh * .9 + .6, bl * .26);
      const handle = new T.Mesh(new T.TorusGeometry(1.0, .18, 6, 16, Math.PI), ochre);
      handle.rotation.y = -Math.PI / 2; handle.position.set(12.8, bh * .9 + .6, bl * .26 + 1.6); group.add(handle);
    }
    ridge(c, '#3f3e38', bh + 1.7);
  });

  /* --- 16 连续拱廊 + 南洋山花 --- */
  reg('yharcade', '#7a7060', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const grey = stMat('#c9c2b0', .9, .03), green = stMat('#6f8a80', .82, .05),
          dark = stMat('#4f4e48', .86, .05);
    skin(c, '#c9c2b0', bh * .7, 0, 0);
    for (let row = 0; row < 2; row++) {
      const y = bh * (.22 + row * .30);
      for (let k = -4; k <= 4; k++) {
        U.box(group, .44, bh * .26, .44, fx - 2.2, y, k * bl / 9.2, green);
        if (k < 4) {
          const a = new T.Mesh(new T.TorusGeometry(bl / 18.4 - .4, .16, 6, 14, Math.PI), green);
          a.rotation.y = -Math.PI / 2; a.position.set(fx - 2.2, y + bh * .13, k * bl / 9.2 + bl / 18.4); group.add(a);
        }
      }
    }
    for (let k = -3; k <= 3; k++) {
      const h = 1.2 + (3 - Math.abs(k)) * .7;
      U.box(group, 1.0, h, bl / 8.0, bx, bh + 1.0 + h / 2, k * bl / 7.6, grey);
    }
    U.box(group, bd + 4, .4, bl + 2, bx, bh + 1.0, 0, dark);
    ridge(c, '#3f3e38', bh + 1.8);
  });

  /* --- 17 惠州西湖 + 客家骑楼 --- */
  reg('yhhuizhou', '#6f6a5a', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const cream = stMat('#e0d8c4', .9, .03), wood = stMat('#8a6a4e', .85, .05),
          tile = stMat('#4f4e48', .88, .04), water = stMat('#6f95a2', .25, .3);
    skin(c, '#e0d8c4', bh * .7, 0, 0);
    U.box(group, 10, .16, bl * .8, fx - 5.2, .18, -bl * .06, water);
    for (let k = -3; k <= 3; k++) {
      U.box(group, 1.4, .22, 1.4, fx - 4.8 + (k % 2) * 1.6, .45, k * bl * .10, stMat('#9a978c', .93, .02));
      U.box(group, .8, .18, 1.8, fx - 4.8 + (k % 2) * 1.6, .55, k * bl * .10 + bl * .05, stMat('#9a978c', .93, .02));
    }
    for (let i = 0; i < 6; i++)
      U.box(group, 2.6 - i * .28, 1.3, 2.6 - i * .28, fx - 2.2, bh * .5 + i * 1.45, bl * .28, stMat('#d8d0be', .9, .03));
    cone(c, '#6f6a5a', 1.2, 2.0, fx - 2.2, bh * .5 + 6 * 1.45 + .9, bl * .28, 8, { r: .6, m: .2 });
    for (let k = -3; k <= 3; k++) U.box(group, .4, bh * .42, .4, fx - 2.2, bh * .21, k * bl / 7.4, wood);
    U.box(group, 1.4, .3, bl * .9, fx - 2.2, bh * .44, 0, tile);
    U.box(group, bd + 4, .45, bl + 2, bx, bh + 1.0, 0, tile);
    ridge(c, '#3f3e38', bh + 1.6);
  });

  /* ===================== 起终点 / 枢纽 ===================== */

  /* --- 18 上海虹桥：巨拱 + 玻璃幕墙 + 红色腰线 --- */
  reg('yhhongqiao', '#8a98a8', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const steel = stMat('#c3ccd2', .35, .5), glass = stMat('#5f8396', .22, .45),
          red = stMat('#a8453a', .7, .08);
    [-1, 1].forEach(s => {
      const a = new T.Mesh(new T.TorusGeometry(bd * .95, .65, 8, 30, Math.PI), steel);
      a.rotation.y = -Math.PI / 2; a.position.set(fx - .5, bh * 1.05, s * bl * .17); group.add(a);
    });
    for (let k = -4; k <= 4; k++) U.box(group, .12, bh * .9, .12, fx - .05, bh * .7, k * bl * .07, steel);
    for (let k = -5; k <= 5; k++) U.box(group, .2, bh * .7, 1.4, fx - .1, bh * .42, k * bl / 11, glass);
    U.box(group, .28, .35, bl * .96, fx - .12, bh * .68, 0, red);
    U.box(group, bd + 5, .6, bl + 4, bx, bh + 1.2, 0, steel);
    ridge(c, '#6f7d88', bh + 1.8);
  });

  /* --- 19 钱塘潮 + 六和塔（杭州东 / 杭州南）--- */
  reg('yhqiantang', '#7d8a90', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const steel = stMat('#b9c0c6', .4, .4), water = stMat('#6f95a2', .25, .3),
          stone = stMat('#9a978c', .92, .03);
    for (let i = 0; i < 7; i++) {
      const w = 3.4 - i * .25;
      U.box(group, w, 1.2, w, fx - 2.6, bh * .5 + i * 1.5, -bl * .26, stone);
      U.box(group, w + 1.0, .35, w + 1.0, fx - 2.6, bh * .5 + i * 1.5 + .7, -bl * .26, stMat('#6f6a60', .88, .04));
    }
    cone(c, '#7d8a90', 1.0, 2.2, fx - 2.6, bh * .5 + 7 * 1.5 + 1.1, -bl * .26, 8, { r: .6, m: .2 });
    for (let k = 0; k < 3; k++) {
      const w = new T.Mesh(new T.TorusGeometry(5.0 + k * .8, .22, 6, 22, Math.PI * .75), water);
      w.rotation.set(Math.PI / 2, 0, -.30); w.position.set(fx - 5.6, .35, -bl * .18 + k * 3.4); group.add(w);
    }
    U.box(group, 10, .16, bl * .7, fx - 6.0, .18, -bl * .1, water);
    U.box(group, 4.0, .8, bl * .7, fx - 5.0, .55, 0, stone);
    for (let k = -5; k <= 5; k++) U.box(group, .22, bh * .52, 1.2, fx - .1, bh * .5, k * bl / 11, stMat('#7fa8b2', .25, .42));
    U.box(group, bd + 4, .55, bl + 3, bx, bh + 1.0, 0, steel);
    ridge(c, '#6f7d84', bh + 1.7);
  });

  /* --- 20 深圳北：鹏翼屋面 + 广深港接口门架 --- */
  reg('yhshenzhen', '#5f7f86', function (c) {
    const { bd, bl, bh, bx, fx, group, stMat, U, T } = c;
    const glass = stMat('#4f7b96', .24, .44), steel = stMat('#b9c0c6', .35, .5),
          green = stMat('#5f8f72', .7, .1);
    [-1, 1].forEach(s => {
      const wing = U.box(group, bd + 12, .7, bl * .46, bx, bh + 2.2, s * bl * .20, steel);
      wing.rotation.x = s * .18;
      const tip = U.box(group, bd + 8, .5, bl * .18, bx, bh + 4.2, s * bl * .40, steel);
      tip.rotation.x = s * .42;
    });
    U.box(group, bd + 4, .8, bl * .30, bx, bh + 2.0, 0, green);
    for (let k = -6; k <= 6; k++) U.box(group, .22, bh * .76, 1.2, fx - .08, bh * .4, k * bl / 13, glass);
    U.box(group, 1.0, bh * .8, 1.0, 13.2, bh * .4, bl * .44, steel);
    U.box(group, 1.0, bh * .8, 1.0, 13.2, bh * .4, -bl * .44, steel);
    U.box(group, 2.6, .6, bl * .92, 13.2, bh * .8, 0, steel);
    ridge(c, '#3f5f66', bh + 2.4);
  });

  /* ---------- 注册线路 ---------- */
  SIM.registerLine({
    id: 'yanhai',
    name: '沿海客专',
    sub: '上海虹桥 → 深圳北',
    code: 'YHK',
    enabled: true,
    totalKm: 1623,
    startKm: 0,
    direction: '下行 · 上海虹桥 → 深圳北',
    trainNo: 'D2281',
    trainType: 'CRH380BL / CRH380AL · 10 款车型可切换（不准入复兴号）',
    theme: { accent:'#1f7f8c', gold:'#f2bf4b', cyan:'#61d6e6' },
    spec: {
      maxSpeed: 310,
      control: 'CTCS-3（沪杭 / 杭甬）· CTCS-2（甬台温 / 温福 / 福厦 / 厦深）',
      track: 'CRTSⅠ/Ⅱ 型板式无砟（沪杭 / 杭甬）· 有砟（甬台温 / 温福 / 福厦 / 厦深）',
      trainNo: 'D2281',
      train: 'CRH380BL / CRH380AL / CRH380BG · ATP 分段 300 / 310 / 250 / 200（本线无 350 区段，不准入复兴号）',
      /* 最小站距 11km（庄桥—宁波）× 34 = 374 世界单位 ≥ 360 硬约束；
       * 杭州东枢纽半长 170 + 杭州南大站半长 145 = 315 < 14km × 34 = 476。 */
      unitPerKm: 34,
      geo: { lat0: 31.19, lon0: 121.32, lat1: 22.61, lon1: 114.06 }
    },
    stations: STATIONS,
    biomes: BIOMES,
    landmarks: LANDMARKS,
    segments: SEGMENTS,
    services: SERVICES,
    atpSegments: ATP_SEGMENTS,
    limitZones: LIMIT_ZONES,
    junctions: JUNCTIONS,
    weatherPool: [['clear', .52], ['storm', .10], ['thunder', .06], ['typhoon', .28], ['wind', .04]],
    signals: {
      home: ['黄', '绿', '红', '黄', '月白'],
      block: ['绿', '红', '黄'],
      text: { G:'绿灯 · 前方≥3闭塞分区空闲', GY:'绿黄灯 · 前方2分区空闲', Y:'黄灯 · 前方1分区空闲', R:'红灯 · 禁止越过' }
    }
  });
})(window);
