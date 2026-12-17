/* ==========================================================================
 * js/lines/jingha.js — 京哈高铁（北京朝阳 → 哈尔滨西，31 站）
 * --------------------------------------------------------------------------
 * 复用京广高铁的同一套引擎（SIM.registerLine），只新增线路数据与必要母题。
 *
 * 【统一 K 标】北京朝阳 K0 → 哈尔滨西 K1254（全段贯通示意）。
 *   · 京沈段 K0–K696：北京朝阳 → 沈阳站，正线 698.294 km（承德市/国家铁路局口径）
 *     ├ 京承段 K0–192（北京朝阳 → 承德南）：2021-01-22 随京哈高铁全线贯通通车
 *     └ 承沈段 K192–696（承德南 → 沈阳站）：2018-12-29 开通
 *   · 沈阳枢纽段 K696–K716：沈阳站 → 沈阳北。
 *     ⚠ 事实：京哈高铁在沈阳枢纽内没有直接贯通的正线径路——京沈段正线终点是
 *       沈阳站，跨线车须经「京沈联络线 + 既有京哈线」绕行市区到沈阳北，
 *       在沈阳北换向作业约 20 分钟（京哈直通线规划 42 km，尚未建成）。
 *       本模拟把这段绕行展开为 20 km 视觉示意里程，故统一 K 标为 1254，
 *       与官方「北京朝阳—哈尔滨西 1235 km」相差 19 km 即此段展开量。
 *   · 沈哈段 K716–K1254：沈阳北 → 哈尔滨西，哈大高铁正线段 538 km，2012-12-01 通车。
 *
 * 【已核实、保留的关键数据】可信度见 docs/研究_京哈车站.md
 *   全线设计 350 km/h，CTCS-3，60 kg/m 重轨、1435 mm 轨距、正线线间距 5.0 m、
 *   最小曲线半径 7000 m、最大坡度 20‰（困难 25‰）、到发线有效长 650 m；
 *   接触网 AC 25kV/50Hz、AT 供电、全补偿链形悬挂。
 *   京沈段：正线 698.294 km，桥梁 243 座/331.3 km，隧道 106 座/201.5 km，
 *           桥隧比 71.5%（辽宁段）；承德境内桥隧比高达 83.7%；
 *           首次采用 CRTSⅢ 型先张板式无砟轨道。
 *   沈哈段（哈大高铁）：营业里程 921 km，桥梁 162 座/662.8 km（占 73.32%），
 *           隧道 8 座，桥隧比 74.4%；中国首条、世界第一条高寒地区长大高铁。
 *   重点隧道：辽西隧道 13205 m（全线最长）、梨花顶隧道 12243 m（跨京冀、
 *           为保明长城采用单臂掘进机铣挖法）、三棱山隧道 8888 m、
 *           望京隧道 8 km（京沈段唯一双洞单线盾构）、扣莫明洞 2470 m
 *           （国内最长明挖隧洞）。
 *   重点桥梁：兴隆店特大桥 23.65 km（京沈段最长）、伊通河特大桥 57.98 km
 *           （沈哈段最长）、第二松花江特大桥 56.46 km（全线唯一通航江桥）、
 *           拉林河特大桥 39.54 km（吉黑界）、辽河 1 号特大桥 8970 m、
 *           马总屯特大桥 8.019 km（跨浑河）、文官屯特大桥 60+100+60 m
 *           （以 18° 小角度跨既有京哈干线）、新开河特大桥（唯一 138 m 钢箱叠拱）。
 *   高寒：沿线冬季常态 −20 ℃ ~ −30 ℃，历史极值 −37.3 ℃，最大积雪 30 cm，
 *         季节冻土深度 205 cm；攻克防冻胀路基、接触网融冰、道岔融雪三大难题。
 *         2015-12-01 起实行「冬夏一张图」全年 300 km/h，ATP 放开至 310 km/h。
 *   ⚠ 站台/股道数、站房面积取公开资料，标注 approx 的为视觉示意值。
 *   ⚠ 各站站间里程为按公开累计里程表推算，非官方区间里程 → approx: true。
 * ========================================================================== */
(function (global) {
  const SIM = global.SIM = global.SIM || {};

  /* ---------- 站表 ----------
   * kind: terminal 起终点 / hub 枢纽大站 / major 大站 / small 一般站
   * noService: true 表示建成但暂缓开通 / 停办客运（不办理客运、不出现在停站表）
   */
  const STATIONS = [
    // —— 京沈段 K0 → K696（北京朝阳 → 沈阳站）——
    { name:'北京朝阳', motif:'beijing', km:0,    plat:7,  tracks:15, kind:'terminal',
      style:'7台15线 · 全线最大站房 18.3万㎡ ·「北京灰 / 宫墙红 / 金瓦」古建语汇 · 幕墙单块玻璃高6m',
      terrain:'北京东部 · 姚家园 · 城市群', approx:false },
    { name:'顺义西', motif:'eye', km:27,   plat:2,  tracks:4,  kind:'small',
      style:'2台4线 ·「空港之眼」大眼睛造型 · 24m 超高架站房 · 潮白河水波幕墙',
      terrain:'华北平原 · 顺义高丽营', approx:true },
    { name:'怀柔南', motif:'goose', km:49,   plat:2,  tracks:6,  kind:'small',
      style:'2台6线 ·「雁舞飞翔」展翅大雁造型 · 怀兴城际接轨站',
      terrain:'燕山北麓 · 怀柔杨宋', approx:true },
    { name:'密云', motif:'dam', km:65,   plat:2,  tracks:6,  kind:'small',
      style:'2台6线 · 密云水库倒梯形堤坝 · 近千装饰件造波光水面',
      terrain:'燕山北麓 · 密云水库', approx:true },
    { name:'兴隆县西', motif:'peak', km:121, plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 雾灵山三段式山峦造型 · 白色铝板幕墙',
      terrain:'燕山腹地 · 兴隆雾灵山', approx:true },
    { name:'安匠', motif:'potala', km:165, plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 小布达拉宫造型 · 站房3498.55㎡ ·「安于盛世，匠筑美好」',
      terrain:'燕山腹地 · 承德安匠', approx:true },
    { name:'承德南', motif:'palace', km:192, plat:4,  tracks:10, kind:'major',
      style:'4台10线 ·「紫塞明珠 和合承德」避暑山庄语汇 · 剪纸分层挑檐 + 城门意象 · 站房14997㎡',
      terrain:'燕山南麓 · 承德双桥', approx:false },
    { name:'承德县北', motif:'plain', km:221, plat:2,  tracks:4,  kind:'small',
      style:'2台4线 ·「承德华章」线侧平式 · 跨线钢桁架天桥 · 站房4997.66㎡',
      terrain:'燕山南麓 · 承德县', approx:true },
    { name:'平泉北', motif:'khitan', km:258, plat:2,  tracks:4,  kind:'small',
      style:'2台4线 ·「契丹祖源 圣地平泉」钢网架屋面 · 站房9992.3㎡ · 檐高23.3m',
      terrain:'契丹故地 · 平泉', approx:true },
    { name:'牛河梁', motif:'lily', km:319, plat:2,  tracks:4,  kind:'small',
      style:'2台4线 ·「百合绽放」花瓣层层叠叠 · 呼应红山文化女神庙 · 站房3000㎡',
      terrain:'大凌河上游 · 凌源', approx:true },
    { name:'喀左', motif:'yurt', km:354, plat:2,  tracks:8,  kind:'small',
      style:'2台8线 · 蒙古包圆润母题 · 一主两从格局 · 喀赤高铁始发站 · 站房5000㎡',
      terrain:'辽西丘陵 · 喀左蒙古族', approx:true },
    { name:'奈林皋', motif:'plain', km:384, plat:2,  tracks:4,  kind:'small', noService:true,
      style:'2台4线 · 福建虾红理石 + 彩色铝板 · 建成未启用（不办理客运）',
      terrain:'辽西丘陵 · 朝阳县', approx:true },
    { name:'辽宁朝阳', motif:'bird', km:421, plat:3,  tracks:10, kind:'major',
      style:'3台10线 ·「花开鸟飞 · 凤凰来仪」鸟化石展翅造型 · 朝凌高铁接轨 · 站房11926㎡',
      terrain:'大凌河平原 · 朝阳龙城', approx:false },
    { name:'北票', motif:'fossil', km:458, plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 化石沉积岩层凹槽线角 · 展翅龙鸟 · 站名阳刻 · 站房3000㎡',
      terrain:'阜新盆地 · 北票', approx:true },
    { name:'乌兰木图', motif:'yurt', km:506, plat:2,  tracks:4,  kind:'small', noService:true,
      style:'2台4线 · 蒙古包基型 + 盘肠方胜纹 · 建成暂缓开通（不办理客运）',
      terrain:'辽西北丘陵 · 阜蒙县', approx:true },
    { name:'阜新', motif:'gemstone', km:539, plat:2,  tracks:6,  kind:'small',
      style:'2台6线 ·「金石为开」灵石绽开造型 · 玉龙故乡玛瑙之都 · 站房10897.5㎡',
      terrain:'辽西低山丘陵 · 阜新细河', approx:false },
    { name:'黑山北', motif:'martial', km:595, plat:2,  tracks:4,  kind:'small',
      style:'2台4线 ·「武术之乡」刚猛立方体 + 飞驰流光线条 · 站房2684㎡',
      terrain:'辽河平原 · 黑山', approx:true },
    { name:'新民北', motif:'lotus', km:637, plat:4,  tracks:8,  kind:'small',
      style:'4台8线 ·「中国荷花之乡」荷花语汇 + 象形「民」字 · 泉水般晶莹墙体 · 站房5986㎡',
      terrain:'辽河平原 · 新民', approx:true },
    { name:'沈阳西', motif:'citywall', km:675, plat:2, tracks:6,  kind:'small', noService:true,
      style:'2台6线 · 沈阳城墙造型「八路通衢 通达之门」· 站房10675㎡ · 建成暂缓开通',
      terrain:'沈阳西部 · 于洪', approx:true },
    { name:'沈阳站', motif:'imperial', km:696, plat:10, tracks:19, kind:'hub',
      style:'10台19线 · 特等站 · 京沈段正线终点 · 沈阳故宫清代语汇（设计致敬）· 既有站',
      terrain:'沈阳中枢 · 和平区', approx:false },

    // —— 沈阳枢纽段 K696 → K716（既有线绕行，视觉展开）——
    { name:'沈阳北', motif:'beam', km:716, plat:8,  tracks:16, kind:'hub',
      style:'8台16线 · 特等站 · 沈哈段起点 · 空间钢管连续拱桁架 + 高架候车厅3.2万㎡',
      terrain:'沈阳北部 · 沈河区', approx:false },

    // —— 沈哈段 K716 → K1254（沈阳北 → 哈尔滨西，哈大高铁）——
    { name:'铁岭西', motif:'plain', km:770, plat:2,  tracks:6,  kind:'major',
      style:'2台6线 · 一等站 · 候车厅4160㎡/690座 · 冬季水源热泵 · 站房9761.3㎡',
      terrain:'辽北平原 · 铁岭凡河', approx:false },
    { name:'开原西', motif:'plain', km:817, plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 二等站 · 无柱风雨棚 · 候车厅2675㎡ · 地源热泵 · 站房5281㎡',
      terrain:'辽北平原 · 开原', approx:true },
    { name:'昌图西', motif:'plain', km:845, plat:2,  tracks:4,  kind:'small',
      style:'2台4线 · 二等站 · 站房4456㎡ · 进出站通道679㎡',
      terrain:'辽北平原 · 昌图滨湖新区', approx:true },
    { name:'四平东', motif:'axis', km:896, plat:2,  tracks:6,  kind:'major',
      style:'2台6线 · 中轴对称中式建筑 · 无柱雨棚三跨钢管空间桁架 · 站前宝鼎「鼎盛四平」',
      terrain:'松辽平原西缘 · 四平铁东', approx:false },
    { name:'公主岭南', motif:'pin', km:951, plat:2,  tracks:4,  kind:'small',
      style:'2台4线 ·「品」字形布局（中进西售东出）· 清华大学设计站前广场 · 站房米黄墙地砖',
      terrain:'松辽平原 · 公主岭', approx:true },
    { name:'长春西', motif:'wing', km:1014, plat:5, tracks:11, kind:'major',
      style:'5台11线 · 世界最大号码高速无砟道岔 · 绿园区枢纽 · 接长西/哈长联络线',
      terrain:'伊通河平原 · 长春绿园', approx:false },
    { name:'德惠西', motif:'plain', km:1098, plat:2, tracks:4,  kind:'small',
      style:'2台4线 · 二等站 · 现代钢结构 · 候车厅1200㎡/300座 · 站房3222.9㎡',
      terrain:'第二松花江南岸 · 德惠', approx:true },
    { name:'扶余北', motif:'plain', km:1156, plat:2, tracks:4,  kind:'small',
      style:'2台4线 · 二等站 · 高15.2m · 站前广场2.8万㎡ · 站房2886.9㎡',
      terrain:'松嫩平原 · 扶余', approx:true },
    { name:'双城北', motif:'clock', km:1214, plat:2, tracks:3,  kind:'small',
      style:'2台3线 · 三等站 · 传统欧式红黄尖顶 + 钟楼 · 站房3000余㎡ · 道岔融雪加热',
      terrain:'松嫩平原 · 哈尔滨双城', approx:false },
    { name:'哈尔滨西', motif:'snow', km:1254, plat:10, tracks:22, kind:'terminal',
      style:'10台22线 · 特等站 · 中国最北高铁站 · 圣索菲亚棕红陶板 + 雪花冰晶天窗 · 地热采暖',
      terrain:'哈尔滨 · 南岗区', approx:false }
  ];

  /* ---------- 地貌分区（决定景物配色与生成权重） ----------
   * 三段大地形：燕山山地（隧道群，桥隧比高）→ 辽河平原 → 松嫩平原（季节冻土）
   */
  const BIOMES = [
    { from:0,    to:121,  id:'jingbei',  name:'京北平原 · 麦田水渠',
      ground:'#8b9a63', field:['#b5a45c','#9fae63','#87985a','#c2b072'],
      leaf:['#4d7a3c','#5f8a42','#3f6c36'], mountain:'#7d8f86', sky:'#8fbde2',
      treeDensity:1.0, houseDensity:0.9, hill:0.15, water:0.15 },
    { from:121,  to:354,  id:'yanshan',  name:'燕山山地 · 隧道群',
      ground:'#6b8355', field:['#8b9d52','#a1a862','#6f884a','#b5b573'],
      leaf:['#3a6a33','#4b7a37','#2f5d2d'], mountain:'#667f6c', sky:'#8cb9dd',
      treeDensity:1.7, houseDensity:0.45, hill:1.7, water:0.35 },
    { from:354,  to:539,  id:'liaoxi',   name:'辽西丘陵 · 蒙古高原东缘',
      ground:'#778c56', field:['#9aa558','#b0ac66','#839355','#bdb778'],
      leaf:['#446f37','#568140','#376331'], mountain:'#718674', sky:'#90bcdf',
      treeDensity:1.2, houseDensity:0.7, hill:1.05, water:0.2 },
    { from:539,  to:716,  id:'liaohe',   name:'辽河平原 · 玉米带',
      ground:'#82975e', field:['#a8ab5f','#bdb069','#8d9c56','#c6ba79'],
      leaf:['#477639','#5a8840','#3b6833'], mountain:'#788c81', sky:'#8fbde1',
      treeDensity:0.95, houseDensity:1.0, hill:0.05, water:0.3 },
    { from:716,  to:1014, id:'songliao', name:'松辽平原 · 黑土带',
      ground:'#77885a', field:['#a3a55f','#b6a96a','#879255','#c0b176'],
      leaf:['#3f6f37','#4f7f3d','#335e31'], mountain:'#728579', sky:'#8db9dd',
      treeDensity:0.85, houseDensity:1.1, hill:0.03, water:0.35 },
    { from:1014, to:1254, id:'songnen',  name:'松嫩平原 · 季节冻土高寒区',
      ground:'#6f7d5d', field:['#9a9a63','#aca16c','#7d8757','#b5ad79'],
      leaf:['#3a6634','#4b753b','#2f5730'], mountain:'#6d8079', sky:'#93b8d8',
      treeDensity:0.75, houseDensity:0.95, hill:0.02, water:0.4, frost:1.0, snow:0.55 }
  ];

  /* ---------- 线路地标（桥 / 隧 / 城市）
   * kind: bridge | cableBridge | tunnel | underwater | portal | airport | river | city
   * length 为「视觉世界单位」，按真实参数艺术化缩放，非测绘数据。
   */
  const LANDMARKS = [
    { kind:'tunnel', name:'望京隧道', km:14, length:180,
      note:'全长 8km · 京沈段唯一双洞单线盾构 · 首条大直径盾构穿越城市区（长度真实，位置示意）', approx:true },
    { kind:'bridge', name:'北水泉特大桥', km:140, length:170,
      note:'全长 1063.49m · 两次跨越京承铁路营业线（示意）', approx:true },
    { kind:'tunnel', name:'梨花顶隧道', km:168, length:200,
      note:'全长 12243m · 跨京冀最长隧道 · 为保明长城采用单臂掘进机铣挖法', approx:true },
    { kind:'tunnel', name:'辽西隧道', km:330, length:240,
      note:'全长 13205m · 京哈全线最长隧道 · 穿越断层破碎带（位置示意）', approx:true },
    { kind:'tunnel', name:'三棱山隧道', km:432, length:190,
      note:'全长 8888m · 京哈全线重难点控制性工程（位置示意）', approx:true },
    { kind:'tunnel', name:'扣莫明洞', km:522, length:150,
      note:'全长 2470m · 国内最长明挖隧洞 · 上跨阜盘高速（位置示意）', approx:true },
    { kind:'bridge', name:'兴隆店特大桥', km:648, length:280,
      note:'全长 23.65km · 京沈段最长特大桥 · 跨沈通高速互通匝道（示意）', approx:true },
    { kind:'city', name:'沈阳都市天际线', km:700, length:240,
      note:'沈阳枢纽 · 京沈段正线终点与既有线绕行（示意）', approx:true },
    { kind:'bridge', name:'文官屯特大桥', km:706, length:150,
      note:'60+100+60m 最大跨度连续梁 · 以 18° 小角度跨既有京哈干线（示意）', approx:true },
    { kind:'river', name:'马总屯特大桥 · 跨浑河', km:718, length:180,
      note:'全长 8.019km · 浑河段 23 孔 · 移动模架空中造梁（示意）', approx:true },
    { kind:'bridge', name:'辽河 1 号特大桥', km:745, length:220,
      note:'全长 8970.33m · 跨凡河与辽河及湿地保护区（示意）', approx:true },
    { kind:'bridge', name:'新开河特大桥 · 钢箱叠拱', km:790, length:130,
      note:'全线唯一 138m 钢箱叠拱 · 桥面宽18m 总高48m（示意）', approx:true },
    { kind:'bridge', name:'伊通河特大桥', km:995, length:300,
      note:'全长 57.98km · 沈哈段最长桥 · 1772 个墩台 · 长春城区（示意）', approx:true },
    { kind:'river', name:'第二松花江特大桥', km:1122, length:280,
      note:'全长 56.46km · 全线唯一通航江桥 · 1719 个墩台（示意）', approx:true },
    { kind:'bridge', name:'拉林河特大桥 · 吉黑界', km:1180, length:230,
      note:'全长 39.54km · 黑龙江境内最长铁路桥 · 最高墩70m（示意）', approx:true },
    { kind:'city', name:'哈尔滨 · 冰雪天际线', km:1245, length:260,
      note:'圣索菲亚教堂洋葱顶 / 中央大街 / 冰雪大世界（城市天际线示意）', approx:true }
  ];

  /* ---------- 区段 ---------- */
  const SEGMENTS = [
    { id:'jingcheng', name:'京承段', from:0,    to:192,  opened:'2021-01-22',
      note:'北京朝阳—承德南 192km · 燕山隧道群 · 望京盾构 · CRTSⅢ 型板式无砟轨道 · 350km/h 高标' },
    { id:'chengshen', name:'承沈段', from:192,  to:696,  opened:'2018-12-29',
      note:'承德南—沈阳站 504km · 承德境内桥隧比 83.7% · 辽西隧道 13.2km · 350km/h 高标' },
    { id:'shenshu',  name:'沈阳枢纽段', from:696, to:716, opened:'—',
      note:'沈阳站—沈阳北 · 经联络线与既有京哈线绕行 · 换向约 20 分钟（视觉展开 20km）' },
    { id:'shenha',   name:'沈哈段', from:716,  to:1254, opened:'2012-12-01',
      note:'沈阳北—哈尔滨西 538km · 哈大高铁 · 桥隧比 74.4% · 高寒 · ATP 310km/h' }
  ];

  /* ---------- 本线车次（覆盖 fleet.js 的京广车次表） ---------- */
  const SERVICES = [
    { id:'G901', name:'G901 · 京哈标杆快车', kind:'express', defaultTrain:'cr400af',
      stops:['北京朝阳','承德南','沈阳北','长春西','哈尔滨西'],
      note:'CR400AF 复兴号担当 · 仅停 5 站 · 京沈段 350 / 沈哈段 310 分段限速' },
    { id:'G905', name:'G905 · 各站停车', kind:'local', defaultTrain:'crh380bl',
      stops:null,
      note:'CRH380BL 和谐号担当 · 逐站办理客运 · 全线 310km/h' },
    { id:'G903', name:'G903 · 加停车次', kind:'semi', defaultTrain:'crh380al',
      stops:['北京朝阳','顺义西','承德南','辽宁朝阳','沈阳北','铁岭西','四平东','长春西','哈尔滨西'],
      note:'CRH380AL 和谐号担当 · 停 9 站 · 高寒车型' }
  ];

  /* ---------- 分段 ATP：京沈段 350 / 沈哈段 310 ----------
   * ATP 限制速度（不是车体能力上限）：沈哈段即哈大高铁段，
   * 2015-12 起实行「冬夏一张图」全年 300km/h，ATP 放开至 310km/h。
   */
  /* 前导段（北京西—北京—北京朝阳 21.4 km）是枢纽引入，限速 200。
   * 这里用负里程写，shiftLineKm 会连同其它区间一起 +HEAD_OFFSET 平移成 0~21.4。
   * 不加这段的话，0~21.4 没有 ATP，引擎会按 spec.maxSpeed=350 放行。 */
  const ATP_SEGMENTS = [
    { from:-21.4, to:0,    atp:200, name:'北京枢纽引入段' },
    { from:0,   to:696,  atp:350, name:'京沈段' },
    { from:696, to:1254, atp:310, name:'沈哈段' }
  ];

  /* ---------- 高寒低温限速（游戏化设定） ----------
   * ⚠ 公开资料未见「气温低于 −15℃ 限速 300」的成文规章；现行高寒限速实际
   *   靠运行图制度（冬夏一张图 300km/h）+ 灾害监测动态限速实现。
   *   本模拟为体现「高寒」特性引入的虚拟规则，仅作驾驶提示用。
   * 用 limitZones 机制承载：K696 沈阳以北进入 −15℃ 以下（沈阳 −13、
   * 长春 −18、哈尔滨 −24），该段全线限速 300。
   */
  const LIMIT_ZONES = [
    { from:696, to:1254, limit:300, kind:'cold', name:'高寒低温限速' }
  ];

  /* ---------- 天气池：京哈是全线唯一「高寒」线，大雪为默认高频天气（40%） ---------- */
  const WEATHER_POOL = [
    ['snow', .40], ['storm', .08], ['thunder', .06], ['clear', .46]
  ];

  /* ---------- 线路接口：沈阳枢纽（本线唯一的多线交汇点） ---------- */
  const JUNCTIONS = [
    { km:696, name:'沈阳枢纽', lines:['京哈高铁','沈大高铁','沈丹高铁'],
      note:'京沈段正线终点为沈阳站；跨线车经京沈联络线 + 既有京哈线绕行至沈阳北换向（约 20 分钟）。京哈直通线规划 42km，尚未建成。' }
  ];

  /* ---------- 京哈专属站房母题（21 种） ----------
   * 通过 SIM.MOTIF_EXT 注册，不改动 world.js —— 符合《规范火车docx》
   * 「只新建 js/lines/<id>.js」的合并约定。
   * 每个母题都对应一站公开的建筑设计描述，见 docs/研究_京哈车站.md。
   */
  const MOTIF_EXT = SIM.MOTIF_EXT = SIM.MOTIF_EXT || {};

  /* 母题屋顶色（与 world.js 的 MOTIF_ROOF 同构，通过扩展点注入） */
  const ROOF_EXT = SIM.MOTIF_ROOF_EXT = SIM.MOTIF_ROOF_EXT || {};
  Object.assign(ROOF_EXT, {
    beijing:'#9a3d34', eye:'#5f7f92', goose:'#7e93a4', dam:'#4f7d96', peak:'#cdd3d6',
    potala:'#a8564a', palace:'#8f4a3c', khitan:'#7d6a4e', lily:'#c98a9b', yurt:'#c8b489',
    bird:'#8a6a5c', fossil:'#9a8468', gemstone:'#6d7f88', martial:'#4f5a66', lotus:'#b0768a',
    citywall:'#7d7264', imperial:'#8e3a32', axis:'#8a7358', pin:'#94846b', clock:'#a8834e',
    snow:'#9d5748'
  });

  MOTIF_EXT.beijing=function(ctx){
    const {bd,bl,bh,bx,fx,group,stMat,roofHex,mat,MAT,U,T,darkRed,stone}=ctx;
    window.__BEI={tSt:typeof stMat,tCtxSt:typeof (ctx&&ctx.stMat),tCtx:typeof ctx,keys:ctx?Object.keys(ctx).length:0};

        // 北京朝阳：宫墙红 + 金瓦 + 城楼式重檐，取北京古建语汇
        const red=stMat('#9a3d34',.68,.10), gold=stMat('#c9a44a',.6,.35);
        // 金瓦重檐（两段挑檐）
        for(let k=0;k<2;k++){
          const e=new T.Mesh(new T.BoxGeometry(bd+10-k*5,1.1,bl+12-k*22),
            k? gold : stMat('#b8513f',.66,.12));
          e.position.set(bx,bh+2.2+k*3.4,0); group.add(e);
        }
        // 城楼台基 + 红色檐柱阵列
        U.box(group,bd+6,2.2,bl+8,bx,1.4,0,stMat('#8d8b84',.9,.03));
        for(let k=-8;k<=8;k++)
          U.box(group,.55,bh*.92,.55,fx-.35,bh*.46,k*bl/17,red);
        // 顶部宝顶
        const finial=new T.Mesh(new T.SphereGeometry(.9,12,9),gold);
        finial.position.set(bx,bh+10.4,0); group.add(finial);
  };

  MOTIF_EXT.eye=function(ctx){
    const {bd,bl,bh,bx,fx,group,stMat,roofHex,mat,MAT,U,T,darkRed,stone}=ctx;

        // 顺义西「空港之眼」：巨大的眼睛造型 + 幕墙波纹
        const iris=stMat('#3f6c88',.28,.42), white=stMat('#dfe6ea',.5,.2);
        const eye=new T.Mesh(new T.SphereGeometry(5.2,20,14),white);
        eye.scale.set(1,.62,1); eye.position.set(fx-1.6,bh*.52,0); group.add(eye);
        const ir=new T.Mesh(new T.SphereGeometry(2.5,16,12),iris);
        ir.scale.set(1,.8,1); ir.position.set(fx-2.6,bh*.52,0); group.add(ir);
        const pu=new T.Mesh(new T.SphereGeometry(1.15,12,10),stMat('#16202a',.3,.1));
        pu.position.set(fx-3.3,bh*.52,0); group.add(pu);
        // 上眼睑挑檐
        const lid=new T.Mesh(new T.BoxGeometry(bd*.7,.6,bl*.8),stMat('#5f7f92',.6,.22));
        lid.rotation.z=-.16; lid.position.set(bx,bh+2.0,0); group.add(lid);
  };

  MOTIF_EXT.goose=function(ctx){
    const {bd,bl,bh,bx,fx,group,stMat,roofHex,mat,MAT,U,T,darkRed,stone}=ctx;

        // 怀柔南「雁舞飞翔」：展翅大雁，两翼上扬 + 颈部弧线
        const g=stMat('#7e93a4',.55,.22);
        [-1,1].forEach(s=>{
          const wing=U.box(group,bd*.72,.42,bl*.40,bx,bh+2.6,s*bl*.20,g);
          wing.rotation.x=s*.26; wing.rotation.z=s*-.10;
        });
        // 雁身
        const body=new T.Mesh(new T.SphereGeometry(3.0,14,10),g);
        body.scale.set(1,.62,1.9); body.position.set(bx,bh+1.2,0); group.add(body);
        // 颈部弧
        for(let k=0;k<4;k++)
          U.box(group,.5,.5,1.6,fx-.5,bh*.62+k*.7,k*1.4-bl*.03,g);
        // 翼尖羽列
        for(let k=-4;k<=4;k++)
          U.box(group,.42,1.5,.42,fx-.6,bh+1.2,k*bl/10,stMat('#9aa9b6',.6,.2));
  };

  MOTIF_EXT.dam=function(ctx){
    const {bd,bl,bh,bx,fx,group,stMat,roofHex,mat,MAT,U,T,darkRed,stone}=ctx;

        // 密云：密云水库倒梯形堤坝 + 波光水面装饰带
        const water=stMat('#4f7d96',.24,.36), foam=stMat('#cfe4ee',.35,.14);
        // 倒梯形斜面（水库大坝剖面）
        [-1,1].forEach(s=>{
          const slope=U.box(group,bd*.34,1.2,bl*.94,bx+s*bd*.36,bh+1.6,0,water);
          slope.rotation.z=s*.24;
        });
        U.box(group,bd*1.02,1.6,bl*.98,bx,bh+2.6,0,stMat('#6f93a8',.32,.28));
        // 波光装饰件：成排的小方块，高低错落
        for(let k=-9;k<=9;k++)
          for(let r=0;r<3;r++)
            U.box(group,.55,.55,.3,fx-.5,bh*.42+r*.85+r*.18,k*bl/19,foam);
  };

  MOTIF_EXT.peak=function(ctx){
    const {bd,bl,bh,bx,fx,group,stMat,roofHex,mat,MAT,U,T,darkRed,stone}=ctx;

        // 兴隆县西：雾灵山三座山峰造型（白色铝板幕墙 + 折面）
        const alu=stMat('#cdd3d6',.42,.30), dark=stMat('#7c858b',.5,.3);
        for(let k=0;k<3;k++){
          const h=7+k*2.6, w=8-k*1.4;
          const pk=new T.Mesh(new T.ConeGeometry(w,h,4),k===1?dark:alu);
          pk.rotation.y=Math.PI/4; pk.position.set(bx,bh+h*.5-1.2,(k-1)*bl*.30);
          group.add(pk);
        }
        // 山脊之间的连绵矮墙
        U.box(group,bd+4,1.5,bl*.96,bx,bh+1.0,0,alu);
  };

  MOTIF_EXT.potala=function(ctx){
    const {bd,bl,bh,bx,fx,group,stMat,roofHex,mat,MAT,U,T,darkRed,stone}=ctx;

        // 安匠：小布达拉宫（仿藏式宫堡，白墙红顶 + 层叠平顶）
        const pw=stMat('#e4ded2',.82,.05), pr=stMat('#a8564a',.7,.1);
        U.box(group,bd+4,1.2,bl*.98,bx,1.0,0,stMat('#8e8577',.9,.04));
        U.box(group,bd+1,bh*.78,bl*.94,bx,bh*.39,0,pw);
        // 三段收分的平顶
        for(let k=0;k<3;k++)
          U.box(group,bd+4-k*2.2,.7,bl*.94-k*8,bx,bh*.80+k*2.4,0,pr);
        // 窗列
        for(let k=-6;k<=6;k++)
          U.box(group,.12,1.5,1.0,fx-.15,bh*.42,k*bl/13,stMat('#3a4a58',.4,.2));
  };

  MOTIF_EXT.palace=function(ctx){
    const {bd,bl,bh,bx,fx,group,stMat,roofHex,mat,MAT,U,T,darkRed,stone}=ctx;

        // 承德南：避暑山庄语汇 —— 剪纸式分层挑檐 + 城门意象 + 朱红柱
        const red=stMat('#8f4a3c',.68,.10), green=stMat('#4f6b58',.8,.06);
        // 剪纸般层层挑出的深远挑檐
        for(let k=0;k<4;k++){
          const e=new T.Mesh(new T.BoxGeometry(bd+7-k*2.2,.55,bl+8-k*10),
            k%2?red:green);
          e.position.set(bx,bh+1.4+k*1.9,0); group.add(e);
        }
        // 城门（拱洞 + 门楣城楼）
        const gate=new T.Mesh(new T.TorusGeometry(4.6,.62,8,22,Math.PI),stMat('#c9bda4',.8,.06));
        gate.rotation.y=-Math.PI/2; gate.position.set(fx-.3,4.4,0); group.add(gate);
        U.box(group,3.2,1.5,bl*.26,fx-.1,8.2,0,red);
        // 朱红立柱
        for(let k=-7;k<=7;k++)
          U.box(group,.5,bh*.88,.5,fx-.4,bh*.44,k*bl/15,red);
  };

  MOTIF_EXT.khitan=function(ctx){
    const {bd,bl,bh,bx,fx,group,stMat,roofHex,mat,MAT,U,T,darkRed,stone}=ctx;

        // 平泉北：契丹文化 —— 莲花纹 + 佛塔式构件 + 钢网架屋面
        const kh=stMat('#7d6a4e',.7,.14), gold=stMat('#b39150',.45,.4);
        // 中央塔刹
        const tower=new T.Mesh(new T.CylinderGeometry(3.0,4.2,bh*.9,8,1),kh);
        tower.position.set(bx,bh+4.6,0); group.add(tower);
        const spire=new T.Mesh(new T.ConeGeometry(3.0,5.4,8),gold);
        spire.position.set(bx,bh+12.2,0); group.add(spire);
        // 莲花纹立面（重复的半球凸起）
        for(let k=-6;k<=6;k++)
          for(let r=0;r<2;r++){
            const pet=new T.Mesh(new T.SphereGeometry(1.05,10,7),gold);
            pet.scale.set(1,.5,1);
            pet.position.set(fx-.2,bh*.28+r*3.0,k*bl/13); group.add(pet);
          }
        U.box(group,bd+5,.9,bl+4,bx,bh+1.2,0,kh);
  };

  MOTIF_EXT.lily=function(ctx){
    const {bd,bl,bh,bx,fx,group,stMat,roofHex,mat,MAT,U,T,darkRed,stone}=ctx;

        // 牛河梁：百合绽放 —— 花瓣层层叠叠，由花蕊到花瓣
        const lily=stMat('#c98a9b',.66,.08), pale=stMat('#e6cdd6',.7,.05);
        // 花蕊
        const core=new T.Mesh(new T.CylinderGeometry(1.5,1.9,4.2,8,1),pale);
        core.position.set(bx,bh+2.6,0); group.add(core);
        // 六片花瓣向外翻卷
        for(let k=0;k<6;k++){
          const a=k/6*Math.PI*2;
          const pet=new T.Mesh(new T.SphereGeometry(3.6,12,8,0,Math.PI*2,0,Math.PI/2),lily);
          pet.scale.set(1,.42,1.5);
          pet.position.set(bx+Math.cos(a)*3.4,bh+1.2,Math.sin(a)*bl*.24);
          pet.rotation.z=Math.cos(a)*.5; pet.rotation.x=-Math.sin(a)*.5;
          group.add(pet);
        }
  };

  MOTIF_EXT.yurt=function(ctx){
    const {bd,bl,bh,bx,fx,group,stMat,roofHex,mat,MAT,U,T,darkRed,stone}=ctx;

        // 喀左 / 乌兰木图：蒙古包基型 —— 圆润穹顶 + 竖向杆 + 回纹带
        const felt=stMat('#c8b489',.88,.02), blue=stMat('#3d6c8e',.6,.12);
        const dome=new T.Mesh(new T.SphereGeometry(bd*.72,18,10,0,Math.PI*2,0,Math.PI/2),felt);
        dome.scale.set(1,.62,1.6); dome.position.set(bx,bh+1.0,0); group.add(dome);
        // 顶部天窗（蒙古包帽）
        U.box(group,bd*.30,1.5,bl*.16,bx,bh+5.4,0,felt);
        // 竖向顶杆
        U.box(group,.28,3.2,.28,bx,bh+8.2,0,stMat('#8a7358',.8,.06));
        // 蓝色回纹带
        for(let k=-8;k<=8;k++)
          U.box(group,.14,.9,.7,fx-.2,bh*.72,k*bl/17,blue);
        U.box(group,bd+4,.7,bl+3,bx,bh+.9,0,felt);
  };

  MOTIF_EXT.bird=function(ctx){
    const {bd,bl,bh,bx,fx,group,stMat,roofHex,mat,MAT,U,T,darkRed,stone}=ctx;

        // 辽宁朝阳：花开鸟飞 —— 展翅大鸟轮廓（凤鸣朝阳）
        const b=stMat('#8a6a5c',.72,.08), warm=stMat('#a8763f',.6,.16);
        // 两侧翅膀（弧形上扬）
        [-1,1].forEach(s=>{
          const wing=new T.Mesh(new T.CylinderGeometry(2.4,7.0,bl*.44,10,1,false,0,Math.PI),
            b);
          wing.rotation.x=Math.PI/2; wing.rotation.z=s*-.22;
          wing.position.set(bx+s*bd*.30,bh+2.0,0); group.add(wing);
        });
        // 鸟首 + 冠
        const head=new T.Mesh(new T.SphereGeometry(2.3,12,9),warm);
        head.scale.set(1,1.1,1); head.position.set(bx,bh+3.4,bl*.02); group.add(head);
        for(let k=0;k<5;k++){
          const cr=U.box(group,.3,2.6-k*.3,.3,bx,bh+6.0,bl*.02+k*.4,warm);
          cr.rotation.z=(k-2)*.18;
        }
  };

  MOTIF_EXT.fossil=function(ctx){
    const {bd,bl,bh,bx,fx,group,stMat,roofHex,mat,MAT,U,T,darkRed,stone}=ctx;

        // 北票：化石文化 —— 沉积岩层层凹槽 + 阳刻站名块
        const fos=stMat('#9a8468',.92,.03), dark=stMat('#6d5c48',.94,.02);
        for(let k=0;k<6;k++)
          U.box(group,.9+k*.22,.9,bl*.92,fx-.2-k*.1,bh*.30+k*2.1,0,
            k%2?fos:dark);
        // 展翅龙鸟的头部构件
        const head=new T.Mesh(new T.ConeGeometry(2.0,5.0,5),fos);
        head.rotation.z=-Math.PI/2; head.position.set(bx,bh+1.0,-bl*.42); group.add(head);
        // 阳刻站名石
        U.box(group,.5,2.6,bl*.16,fx-.9,bh*.55,0,dark);
  };

  MOTIF_EXT.gemstone=function(ctx){
    const {bd,bl,bh,bx,fx,group,stMat,roofHex,mat,MAT,U,T,darkRed,stone}=ctx;

        // 阜新：灵石绽开 —— 中部高耸灵石形体，线条如河水流动
        const jade=stMat('#6d7f88',.34,.30), line=stMat('#b8c6cc',.4,.24);
        const core=new T.Mesh(new T.OctahedronGeometry(6.0,0),jade);
        core.scale.set(1,1.5,1.6); core.position.set(bx,bh+5.0,0); group.add(core);
        // 绽开的裂片
        [-1,1].forEach(s=>{
          const shard=U.box(group,1.6,bh*.9,bl*.26,bx+s*bd*.34,bh+4.0,0,jade);
          shard.rotation.z=s*.26; shard.rotation.x=s*.06;
        });
        // 流水韵律线
        for(let k=-6;k<=6;k++)
          U.box(group,.22,.22,bl*.80,fx-.4,bh*.30+k*1.4,k*bl/14,line);
  };

  MOTIF_EXT.martial=function(ctx){
    const {bd,bl,bh,bx,fx,group,stMat,roofHex,mat,MAT,U,T,darkRed,stone}=ctx;

        // 黑山北：武术之乡 —— 刚猛立方体 + 飞驰流光线条
        const cube=stMat('#4f5a66',.72,.12), light=stMat('#8fd0e8',.3,.4);
        U.box(group,bd+5,2.4,bl*.96,bx,1.5,0,cube);
        // 错落的方块堆叠（刚猛）
        for(let k=0;k<7;k++){
          const b=U.box(group,3.4,3.4,3.4,bx-(k%2?1:-1)*bd*.22,bh*.30+k*2.6,(k-3)*bl*.13,cube);
          b.rotation.y=(k%3)*.22;
        }
        // 飞驰流光：斜向连续亮带
        for(let k=0;k<6;k++)
          U.box(group,.35,.35,bl*.86,fx-.3,bh*.20+k*1.9,k*bl/12-.5,light);
  };

  MOTIF_EXT.lotus=function(ctx){
    const {bd,bl,bh,bx,fx,group,stMat,roofHex,mat,MAT,U,T,darkRed,stone}=ctx;

        // 新民北：荷花语汇 + 象形「民」字 + 泉水般晶莹墙体
        const pink=stMat('#b0768a',.68,.06), jade=stMat('#7fa89c',.26,.3);
        // 莲花形立面（两片翻卷花瓣）
        [-1,1].forEach(s=>{
          const pet=new T.Mesh(new T.SphereGeometry(4.4,14,8,0,Math.PI*2,0,Math.PI/2),pink);
          pet.scale.set(1,.42,1.3);
          pet.position.set(bx+s*bd*.22,bh+1.4,s*bl*.16);
          pet.rotation.z=s*.42; group.add(pet);
        });
        // 莲蓬
        const pod=new T.Mesh(new T.CylinderGeometry(1.9,2.2,2.2,10,1),jade);
        pod.position.set(bx,bh+3.4,0); group.add(pod);
        // 象形「民」字：抽象的横竖笔画
        for(let k=0;k<3;k++)
          U.box(group,.4,.4,bl*.52,fx-.3,bh*.30+k*2.4,0,jade);
        U.box(group,.4,bh*.5,.4,fx-.3,bh*.55,-bl*.20,jade);
  };

  MOTIF_EXT.citywall=function(ctx){
    const {bd,bl,bh,bx,fx,group,stMat,roofHex,mat,MAT,U,T,darkRed,stone}=ctx;

        // 沈阳西：沈阳城墙造型 —— 厚重夯土城砖 + 垛口
        const brick=stMat('#7d7264',.94,.02), dark=stMat('#5e564c',.94,.02);
        U.box(group,1.4,bh*.60,bl*.94,fx-.35,bh*.50,0,brick);
        for(let k=-9;k<=9;k++)
          U.box(group,1.4,1.6,bl/19,fx-.35,bh*.88,k*bl/9.5,dark);
        // 城楼
        U.box(group,bd+6,1.4,bl*.24,bx,bh+1.4,0,dark);
  };

  MOTIF_EXT.imperial=function(ctx){
    const {bd,bl,bh,bx,fx,group,stMat,roofHex,mat,MAT,U,T,darkRed,stone}=ctx;

        // 沈阳站：沈阳故宫清代语汇 —— 朱红立柱 + 黄琉璃瓦 + 汉式台基
        const red=stMat('#8e3a32',.66,.12), gilt=stMat('#c2a04a',.55,.38);
        U.box(group,bd+7,2.0,bl+6,bx,1.3,0,stMat('#7a7266',.92,.03));
        // 朱红柱列
        for(let k=-9;k<=9;k++)
          U.box(group,.62,bh*.92,.62,fx-.4,bh*.46,k*bl/19,red);
        // 黄琉璃瓦（弧形檐 + 正脊）
        const roof=new T.Mesh(new T.CylinderGeometry(bd*.62,bd*.62,bl*1.02,14,1,false,0,Math.PI),gilt);
        roof.rotation.x=Math.PI/2; roof.position.set(bx,bh+1.6,0); group.add(roof);
        U.box(group,1.2,1.6,bl*1.03,bx,bh+2.4,0,stMat('#a8883a',.5,.4));
  };

  MOTIF_EXT.axis=function(ctx){
    const {bd,bl,bh,bx,fx,group,stMat,roofHex,mat,MAT,U,T,darkRed,stone}=ctx;

        // 四平东：中轴对称 + 站前宝鼎（鼎盛四平）
        const wood=stMat('#8a7358',.78,.06), gilt=stMat('#b08c46',.45,.4);
        // 中轴对称的柱列与门廊
        for(let k=-8;k<=8;k++)
          U.box(group,.6,bh*.90,.6,fx-.4,bh*.45,k*bl/17,wood);
        U.box(group,bd+4,1.2,bl*.92,bx,bh+1.4,0,gilt);
        // 宝鼎（方正、厚重）
        const ding=new T.Mesh(new T.CylinderGeometry(bd*.34,bd*.30,4.0,4,1),gilt);
        ding.rotation.y=Math.PI/4; ding.position.set(bx,bh+4.2,0); group.add(ding);
        [-1,1].forEach(s=>U.box(group,2.4,1.0,.5,bx,bh+5.4,s*bd*.32,gilt));
        [-1,1].forEach(sx=>[-1,1].forEach(sz=>
          U.box(group,1.0,3.0,1.0,bx+sx*bd*.26,bh*.6,sz*bl*.14,gilt)));
  };

  MOTIF_EXT.pin=function(ctx){
    const {bd,bl,bh,bx,fx,group,stMat,roofHex,mat,MAT,U,T,darkRed,stone}=ctx;

        // 公主岭南：「品」字形布局 —— 中间高、两侧低的三段体量
        const warm=stMat('#94846b',.82,.06), roof=stMat('#6f6552',.74,.1);
        // 中段（进站口）最高
        U.box(group,bd+2,bh*1.12,bl*.44,bx,bh*.56,0,warm);
        U.box(group,bd+5,.8,bl*.46,bx,bh*1.16,0,roof);
        // 两侧（售票 / 出站）较低
        [-1,1].forEach(s=>{
          U.box(group,bd+2,bh*.86,bl*.26,bx,bh*.43,s*bl*.30,warm);
          U.box(group,bd+5,.8,bl*.28,bx,bh*.90,s*bl*.30,roof);
        });
        // 敞开式吊顶柱
        for(let k=-5;k<=5;k++)
          U.box(group,.4,bh*.70,.4,fx-.4,bh*.35,k*bl/11,stMat('#b6bcc0',.55,.3));
  };

  MOTIF_EXT.clock=function(ctx){
    const {bd,bl,bh,bx,fx,group,stMat,roofHex,mat,MAT,U,T,darkRed,stone}=ctx;

        // 双城北：传统欧式 —— 红黄相间尖顶 + 钟楼
        const red=stMat('#a8402f',.68,.10), cream=stMat('#e2d6bd',.8,.04), gold=stMat('#b58b3c',.5,.4);
        U.box(group,bd+3,bh*.92,bl*.92,bx,bh*.46,0,cream);
        // 尖顶（两坡）
        [-1,1].forEach(s=>{
          const sp=U.box(group,bd*.60,.5,bl*.96,bx-s*bd*.26,bh+2.0,0,red);
          sp.rotation.z=s*.26;
        });
        // 钟楼（不对称构图：偏在一端）
        const tw=new T.Mesh(new T.CylinderGeometry(3.2,3.4,bh*.7,8,1),cream);
        tw.position.set(bx,bh+2.6,-bl*.30); group.add(tw);
        const spire=new T.Mesh(new T.ConeGeometry(3.4,6.4,8),red);
        spire.position.set(bx,bh+8.0,-bl*.30); group.add(spire);
        // 钟面
        const face=new T.Mesh(new T.CircleGeometry(1.9,18),gold);
        face.position.set(bx-3.0,bh+3.4,-bl*.30); face.rotation.y=-Math.PI/2; group.add(face);
  };

  MOTIF_EXT.snow=function(ctx){
    const {bd,bl,bh,bx,fx,group,stMat,roofHex,mat,MAT,U,T,darkRed,stone}=ctx;

        // 哈尔滨西：圣索菲亚棕红陶板 + 拱形屋面 + 雪花冰晶天窗
        const brick=stMat('#9d5748',.86,.03), ice=stMat('#dbe8ef',.34,.22);
        // 拱形屋面（近 70m 大跨的意象）
        const vault=new T.Mesh(new T.CylinderGeometry(bd*.66,bd*.66,bl*1.02,16,1,false,0,Math.PI),brick);
        vault.rotation.x=Math.PI/2; vault.position.set(bx,bh+1.4,0); group.add(vault);
        // 拱形玻璃幕墙
        const glassArc=new T.Mesh(new T.CylinderGeometry(bd*.50,bd*.50,bl*.94,16,1,false,0,Math.PI),
          stMat('#3d5f78',.24,.4));
        glassArc.rotation.x=Math.PI/2; glassArc.position.set(bx,bh+1.0,0); group.add(glassArc);
        // 雪花冰晶天窗：模数化三角形开孔（倒三角，尖朝下，喻雪花冰晶）
        for(let k=-7;k<=7;k++)
          for(let r=0;r<2;r++){
            const tri=new T.Mesh(new T.ConeGeometry(.85,1.7,3),ice);
            tri.rotation.x=Math.PI/2;   // 尖朝 −z
            tri.position.set(bx-(r?.9:-.9),bh+1.0,k*bl/15);
            group.add(tri);
          }
        // 棕红陶板立面分格
        for(let k=-8;k<=8;k++)
          U.box(group,.22,bh*.86,.22,fx-.35,bh*.43,k*bl/17,brick);
  };

  /* ---------- 多始发站 + 星火联络线 ----------
   * 现实径路（用户要求「增加星火联络线，并与西长联络线贯通」）：
   *   北京西 --西长联络线(9.4km)--> 北京 --星火联络线(约 12km)--> 北京朝阳 --京哈正线--> 哈尔滨西
   * 因此京哈高铁的始发站允许是「北京西 / 北京 / 北京朝阳」三个，
   * 前两站通过枢纽联络线接入，正线起点仍是北京朝阳。
   *
   * 原始站点里程整体后移 21.4 km（9.4 + 12.0），totalKm 1254 → 1275.4。
   * 比例核算：新增最短站间距 9.4 km（北京西—北京），
   * unitPerKm 由 30 提到 36 → 9.4 × 36 = 338.4 ≥ 320（规范硬下限）。 */
  const HEAD_OFFSET = 21.4;
  const HEAD_STATIONS = [
    { name:'北京西', motif:'gate', km:0, plat:10, tracks:20, kind:'terminal',
      style:'端头跨线站房 · 10 台 20 线 · 西长联络线起点', terrain:'北京枢纽 · 莲花池东路',
      approx:false },
    { name:'北京', motif:'bjzhan', km:9.4, plat:8, tracks:16, kind:'terminal',
      style:'尽端式老站 · 8 台 16 线 · 星火联络线经由', terrain:'北京枢纽 · 内城东南角',
      approx:false }
  ];

  const DEF = {
    id: 'jingha',
    name: '京哈高铁',
    sub: '北京西 → 哈尔滨西',
    code: 'JGH',
    enabled: true,
    totalKm: 1254,
    startKm: 0,
    direction: '下行 · 北京西 → 哈尔滨西',
    trainNo: 'G901',
    trainType: 'CR400AF · 8 辆短编组',
    theme: { accent:'#2f7fb5', gold:'#f2bf4b', cyan:'#61d6e6' },
    spec: {
      maxSpeed: 350,
      control: 'CTCS-3 · 四显示自动闭塞',
      track: 'CRTSⅢ 型先张板式无砟轨道（京沈段）· CRTSⅠ 型板式无砟轨道（沈哈段）',
      trainNo: 'G901',
      train: 'CR400AF · ATP 350 / 310（10 款车型可切换）',
      unitPerKm: 36,
      /* 高寒专项：大雪时道岔融雪 / 接触网除冰提示 */
      deicingNote: '道岔融雪装置已启动 · 接触网除冰限速 200 km/h · 沿线防寒巡检',
      /* 沿线冬季典型最低气温（°C，按里程分段），供 HUD 展示与低温提示 */
      temperature: [
        { from:0,    to:192,  t:-6  },
        { from:192,  to:696,  t:-13 },
        { from:696,  to:1014, t:-18 },
        { from:1014, to:1254, t:-24 }
      ]
    },
    stations: STATIONS,
    biomes: BIOMES,
    landmarks: LANDMARKS,
    segments: SEGMENTS,
    services: SERVICES,
    atpSegments: ATP_SEGMENTS,
    limitZones: LIMIT_ZONES,
    weatherPool: WEATHER_POOL,
    junctions: JUNCTIONS,
    signals: {
      home: ['黄','绿','红','黄','月白'],
      block: ['绿','红','黄'],
      text: { G:'绿灯 · 前方≥3闭塞分区空闲', GY:'绿黄灯 · 前方2分区空闲', Y:'黄灯 · 前方1分区空闲', R:'红灯 · 禁止越过' }
    }
  };

  const LINE = SIM.shiftLineKm(DEF, HEAD_OFFSET, HEAD_STATIONS);

  /* 前导区（北京西 → 北京 → 北京朝阳）补地貌 / 区段 / 地标 / 接口。
     必须加在 shift 之后，否则会被再平移一次。 */
  LINE.biomes.unshift({
    from:0, to:9.4, id:'hub-xc', name:'西长联络线 · 北京西—北京',
    ground:'#727c70', field:['#8a9480','#96a08a','#78846d'],
    leaf:['#3f6b3a','#4f7a44','#35602f'], mountain:'#6d7b74',
    sky:'#8fbfe2', treeDensity:.5, houseDensity:1.6, hill:0, water:.1
  });
  LINE.biomes.unshift({
    from:9.4, to:21.4, id:'hub-xh', name:'星火联络线 · 北京—北京朝阳',
    ground:'#75806f', field:['#8d9781','#99a48b','#7b876e'],
    leaf:['#437041','#537d47','#386a33'], mountain:'#71806f',
    sky:'#8fbfe2', treeDensity:.6, houseDensity:1.7, hill:.1, water:.1
  });
  /* 按 from 升序整理前导区段，保证区间连续覆盖 0..21.4 */
  LINE.biomes.sort(function (a, b) { return a.from - b.from; });

  LINE.segments.unshift({
    id:'bjhub', name:'北京枢纽 · 西长联络线 + 星火联络线', from:0, to:21.4,
    opened:'2021-01-22', note:'北京西—北京 西长联络线 9.4km · 北京—北京朝阳 星火联络线约 12km（示意）'
  });

  /* 星火联络线本体 + 西长联络线洞口（跨线衔接的可视提示） */
  LINE.landmarks.unshift({
    kind:'tunnel', name:'星火联络线隧道', km:13.5, length:180, limit:160,
    note:'北京—北京朝阳 城市联络线隧道段（示意）', approx:true
  });
  LINE.landmarks.unshift({
    kind:'tunnel', name:'西长联络线隧道', km:3.0, length:200, limit:160,
    note:'北京西—北京 西长联络线隧道段（示意）', approx:true
  });

  /* 枢纽接口：与西长联络线 / 京广 / 京沪 的跨线衔接（数据层「贯通」声明） */
  LINE.junctions = [
    { km:9.4,  name:'北京枢纽 · 北京站', lines:['京哈高铁','西长联络线','京沪高铁','京广高铁'],
      note:'京哈经星火联络线接入北京站；北京站经西长联络线直通北京西，与京广、京沪跨线贯通。' },
    { km:0,    name:'北京枢纽 · 北京西站', lines:['西长联络线','京广高铁','京哈高铁'],
      note:'西长联络线西端；京广高铁正线起点，京哈跨线车由此始发。' }
  ].concat(LINE.junctions);

  /* 前导两段走地下（世界层自动铺隧道壳并生成限速区） */
  LINE.underground = [
    { from:2.0, to:9.4,  limit:160, name:'西长联络线地下段' },
    { from:9.4, to:20.0, limit:160, name:'星火联络线地下段' }
  ].concat(LINE.underground);

  SIM.registerLine(LINE);
})(window);
