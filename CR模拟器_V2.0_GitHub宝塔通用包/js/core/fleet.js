/* ==========================================================================
 * fleet.js — 车次 / 车型 / 天气 / 限速区段（数据层，线路无关）
 * --------------------------------------------------------------------------
 * 【分级口径（v1.1）】
 *   全网按最高运营时速分三档，另设「动卧」车种：
 *     · 350 档：复兴号 CR400 族，可跑全部线路，实际速度按线路 ATP 压；
 *     · 310 档：和谐号 CRH380 / CRH3 / CRH2C / CRH380D，默认跑全部线路，
 *               个别车型有区间限行（CRH2C）；
 *     · 250 档：CRH1 / CRH2A·2B / CRH3A / CRH1A-A，只排「有 300 以下
 *               区段」的线路，京广 / 京沪 / 京哈 这类干线一律不上；
 *     · 动卧：CRH2E / CRH1E / CR400AF-AE，按线别指定，铺位车不跑短途。
 *   「高寒」是独立属性（cold），只在高纬度线路（京哈 / 沈大 / 兰新）运用，
 *   南方线路一律不准入 —— 即使它是 350 档。
 *
 * 【V2 准入判定（唯一一条）】
 *   车型最高运营速度 ≥ 线路最高允许速度 → 准入；否则拒绝。
 *   快车（350 档）能跑任何线路；慢车（250 档及以下）上不了比它更快的线路。
 *   「按线路分配车型」「区域白名单」「动卧线别」「CRH2C 区间」规则全部取消。
 * ========================================================================== */
(function (global) {
  const SIM = global.SIM = global.SIM || {};

  /* ---------- 速度分级 ---------- */
  const CLASSES = [
    { id:'400', name:'400 km/h 档 · CR450', note:'试验/新一代平台，实际按线路 ATP 限速运行' },
    { id:'350', name:'350 km/h 档 · 复兴号', note:'最高运营 350，可跑全部线路，实际按线路 ATP 限速' },
    { id:'310', name:'310 km/h 档 · 和谐号', note:'最高运营 310，除 CRH2C 区间限行外可跑全部线路' },
    { id:'250', name:'250 km/h 档',          note:'只排含 300 km/h 以下区段的线路，京广 / 京沪 / 京哈不上' },
    { id:'200', name:'200 km/h 档 · 城际 / 市域', note:'CRH6 系列，只上城际与市域线' },
    { id:'sleeper', name:'动卧 · 卧铺动车组', note:'夜间卧铺，按线别指定；经沿海者一律终到广州南' }
  ];

  /* ---------- 车型注册表 ----------
   * head : af（飞龙长流线）/ bf（金凤凰）/ h380（和谐号圆钝海豚头）
   * units: [每组辆数, ...]，重联为两个 8；长编为单个 16
   * coupled: 重联（中间出现两个车头脸）  long: 贯通长编（中间无车头）
   * cls   : 350 / 310 / 250（最高运营时速档）
   * cold  : 高寒型，只在高纬度线路运用
   * sleeper: 动卧（铺位车）
   */
  const TRAINS = [
    /* ================= 350 档 · 复兴号 ================= */
    { id:'cr400af',    cls:'350', name:'CR400AF · 8 辆',            short:'CR400AF',     head:'af',  livery:'af',     units:[8],    atp:350, family:'fuxing', platform:'CR400',   coupled:false, length:208.95, seats:576,  note:'飞龙 · 单条中国红直带' },
    { id:'cr400afz',   cls:'350', name:'CR400AF-Z · 8 辆智能',      short:'CR400AF-Z',   head:'afz',  livery:'afz',    units:[8],    atp:350, family:'fuxing', platform:'CR400',   coupled:false, length:209.06, seats:578,  note:'瑞龙智行 · 三色波浪飘带' },
    { id:'cr400af2',   cls:'350', name:'CR400AF · 8+8 重联',        short:'CR400AF 重联', head:'af', livery:'af',     units:[8,8],  atp:350, family:'fuxing', platform:'CR400',   coupled:true,  length:417.9,  seats:1152, note:'两组短编重联，中部两个车头' },
    { id:'cr400afz2',  cls:'350', name:'CR400AF-Z · 8+8 重联',      short:'AF-Z 重联',   head:'afz',  livery:'afz',    units:[8,8],  atp:350, family:'fuxing', platform:'CR400',   coupled:true,  length:418.1,  seats:1156, note:'智能动车两组重联' },
    { id:'cr400afa',   cls:'350', name:'CR400AF-A · 16 辆长编',     short:'CR400AF-A',   head:'af',  livery:'af',     units:[16],   atp:350, family:'fuxing', platform:'CR400',   long:true,     length:414,    seats:1193, note:'贯通长编，中部无车头' },
    { id:'cr400bf',    cls:'350', name:'CR400BF · 8 辆',            short:'CR400BF',     head:'bf',  livery:'bf',     units:[8],    atp:350, family:'fuxing', platform:'CR400',   coupled:false, length:209,    seats:576,  note:'金凤凰 · 单组短编' },
    { id:'cr400bf2',   cls:'350', name:'CR400BF · 8+8 重联',        short:'CR400BF 重联', head:'bf', livery:'bf',     units:[8,8],  atp:350, family:'fuxing', platform:'CR400',   coupled:true,  length:418,    seats:1152, note:'金凤凰 · 重联' },
    { id:'cr400bfa',   cls:'350', name:'CR400BF-A · 16 辆长编',     short:'CR400BF-A',   head:'bf',  livery:'bf',     units:[16],   atp:350, family:'fuxing', platform:'CR400',   long:true,     length:414.26, seats:1193, note:'金凤凰 · 贯通长编（16 辆，非 17 辆 BF-B）' },

    /* ---- 350 档 · 高寒（京哈 / 沈大 / 兰新 专用，南方不准入）---- */
    { id:'cr400afg',   cls:'350', cold:true, name:'CR400AF-G · 8 辆高寒',        short:'CR400AF-G',    head:'af', livery:'af',  units:[8],   atp:350, family:'fuxing', platform:'CR400', coupled:false, length:209,    seats:576,  note:'高寒型 · 耐 −40℃ · 仅高纬度线路' },
    { id:'cr400afg2',  cls:'350', cold:true, name:'CR400AF-G · 8+8 重联高寒',    short:'AF-G 重联',    head:'af', livery:'af',  units:[8,8], atp:350, family:'fuxing', platform:'CR400', coupled:true,  length:418.4,  seats:1152, note:'高寒型两组重联' },
    { id:'cr400bfg',   cls:'350', cold:true, name:'CR400BF-G · 8 辆高寒',        short:'CR400BF-G',    head:'bf', livery:'bf',  units:[8],   atp:350, family:'fuxing', platform:'CR400', coupled:false, length:209,    seats:576,  note:'金凤凰高寒型 · 京哈主力' },
    { id:'cr400bfg2',  cls:'350', cold:true, name:'CR400BF-G · 8+8 重联高寒',    short:'BF-G 重联',    head:'bf', livery:'bf',  units:[8,8], atp:350, family:'fuxing', platform:'CR400', coupled:true,  length:418.4,  seats:1152, note:'金凤凰高寒型重联' },
    { id:'cr400bfgz',  cls:'350', cold:true, name:'CR400BF-GZ · 8 辆高寒智能',   short:'CR400BF-GZ',   head:'bfz', livery:'bfz',  units:[8],   atp:350, family:'fuxing', platform:'CR400', coupled:false, length:209.06, seats:578,  note:'高寒智能型 · 京哈 / 京张' },
    { id:'cr400bfgz2', cls:'350', cold:true, name:'CR400BF-GZ · 8+8 重联高寒智能', short:'BF-GZ 重联',  head:'bfz', livery:'bfz',  units:[8,8], atp:350, family:'fuxing', platform:'CR400', coupled:true,  length:418.5,  seats:1156, note:'高寒智能型重联' },
    { id:'cr400bfgs',  cls:'350', cold:true, name:'CR400BF-GS · 8 辆高寒技术提升', short:'CR400BF-GS',  head:'bfz', livery:'bfz',  units:[8],   atp:350, family:'fuxing', platform:'CR400', coupled:false, length:209,    seats:619,  note:'技术提升型智能高寒 · 定员 619 · 沈白 / 亚冬专线' },
    { id:'cr400bfgs2', cls:'350', cold:true, name:'CR400BF-GS · 8+8 重联高寒',   short:'BF-GS 重联',   head:'bfz', livery:'bfz',  units:[8,8], atp:350, family:'fuxing', platform:'CR400', coupled:true,  length:418.4,  seats:1238, note:'技术提升型高寒两组重联' },

    /* ================= 310 档 · 和谐号 ================= */
    { id:'crh380a',    cls:'310', name:'CRH380A · 8 辆',          short:'CRH380A',    head:'h380a', livery:'h380a',    units:[8],    atp:310, family:'hexie', platform:'CRH380A', coupled:false, length:203,    seats:480,  note:'和谐号 · 白底蓝带短编（火箭头）' },
    { id:'crh380a2',   cls:'310', name:'CRH380A · 8+8 重联',      short:'CRH380A 重联', head:'h380a', livery:'h380a',  units:[8,8],  atp:310, family:'hexie', platform:'CRH380A', coupled:true,  length:407.4,  seats:960,  note:'两组短编重联，中部两个车头' },
    { id:'crh380al',   cls:'310', name:'CRH380AL · 16 辆长编',    short:'CRH380AL',   head:'h380a', livery:'h380a',    units:[16],   atp:310, family:'hexie', platform:'CRH380A', long:true,     length:403,    seats:1061, note:'和谐号 · 白底蓝带长编（火箭头）' },
    { id:'crh380b',    cls:'310', name:'CRH380B · 8 辆',          short:'CRH380B',    head:'h380b', livery:'h380b',    units:[8],    atp:310, family:'hexie', platform:'CRH380B', coupled:false, length:200,    seats:480,  note:'和谐号 · 圆钝海豚头短编' },
    { id:'crh380b2',   cls:'310', name:'CRH380B · 8+8 重联',      short:'CRH380B 重联', head:'h380b', livery:'h380b',  units:[8,8],  atp:310, family:'hexie', platform:'CRH380B', coupled:true,  length:401.4,  seats:960,  note:'圆钝海豚头两组重联' },
    { id:'crh380bl',   cls:'310', name:'CRH380BL · 16 辆长编',    short:'CRH380BL',   head:'h380b', livery:'h380b',    units:[16],   atp:310, family:'hexie', platform:'CRH380B', long:true,     length:399.27, seats:1043, note:'和谐号 · 圆钝海豚头（用户蓝本）' },
    { id:'crh380cl',   cls:'310', name:'CRH380CL · 16 辆长编',    short:'CRH380CL',   head:'h380cl', livery:'h380cl',  units:[16],   atp:310, family:'hexie', platform:'CRH380B', long:true,     length:400.2,  seats:1051, note:'和谐号 · 380B 平台长编 · 长鼻海豚头 · 京沪主力' },
    { id:'crh380bg',   cls:'310', cold:true, name:'CRH380BG · 8 辆高寒', short:'CRH380BG', head:'h380b', livery:'h380b', units:[8], atp:310, family:'hexie', platform:'CRH380B', coupled:false, length:200, seats:496,  note:'和谐号 · CRH380B 平台耐高寒型 · 仅高纬度线路' },
    { id:'crh380d',    cls:'310', name:'CRH380D · 8 辆',          short:'CRH380D',    head:'h380d', livery:'crh380d',  units:[8],    atp:310, family:'hexie', platform:'CRH380D', coupled:false, length:215.3,  seats:554,  note:'和谐号 · 长车头流线型短编' },
    { id:'crh380d2',   cls:'310', name:'CRH380D · 8+8 重联',      short:'CRH380D 重联', head:'h380d', livery:'crh380d', units:[8,8], atp:310, family:'hexie', platform:'CRH380D', coupled:true,  length:432,    seats:1108, note:'长车头流线型两组重联' },
    { id:'crh3c',      cls:'310', name:'CRH3C · 8 辆',            short:'CRH3C',      head:'h380b', livery:'crh3',     units:[8],    atp:310, family:'hexie', platform:'CRH3',    coupled:false, length:200,    seats:556,  note:'和谐号 · 西门子平台 · 全路网放行' },
    { id:'crh3c2',     cls:'310', name:'CRH3C · 8+8 重联',        short:'CRH3C 重联', head:'h380b', livery:'crh3',     units:[8,8],  atp:310, family:'hexie', platform:'CRH3',    coupled:true,  length:401.4,  seats:1112, note:'CRH3C 两组重联' },
    { id:'crh2c',      cls:'310', name:'CRH2C · 8 辆（区间限行）', short:'CRH2C',     head:'h2c', livery:'crh2',     units:[8],    atp:310, family:'hexie', platform:'CRH2',    coupled:false, length:201.4,  seats:610,  note:'仅沪汉蓉全线 / 京沪沪宁段 / 沿海苍南以北' },
    { id:'crh2c2',     cls:'310', name:'CRH2C · 8+8 重联（区间限行）', short:'CRH2C 重联', head:'h2c', livery:'crh2', units:[8,8], atp:310, family:'hexie', platform:'CRH2',    coupled:true,  length:404.2,  seats:1220, note:'区间限行同 CRH2C 单组' },

    /* ================= 250 档（只跑有 300 以下区段的线路）================= */
    /* CR300BF「蓝暖男」：复兴号 250 km/h 平台，涂装银蓝底 + 红橙飘带 */
    { id:'cr300bf',   cls:'250', name:'CR300BF · 8 辆',         short:'CR300BF',      head:'cr300bf', livery:'cr300bf', units:[8],   atp:250, family:'fuxing', platform:'CR300', coupled:false, length:209,  seats:613,  note:'蓝暖男 · 250 档 · 干线不上' },
    { id:'cr300bf2',  cls:'250', name:'CR300BF · 8+8 重联',     short:'CR300BF 重联', head:'cr300bf', livery:'cr300bf', units:[8,8], atp:250, family:'fuxing', platform:'CR300', coupled:true,  length:418,  seats:1226, note:'蓝暖男两组重联' },
    { id:'crh2a',      cls:'250', name:'CRH2A · 8 辆',            short:'CRH2A',      head:'h2', livery:'crh2',     units:[8],    atp:250, family:'hexie', platform:'CRH2',    coupled:false, length:201.4,  seats:610,  note:'250 档 · 干线（京广 / 京沪 / 京哈）不上' },
    { id:'crh2b',      cls:'250', name:'CRH2B · 16 辆长编',       short:'CRH2B',      head:'h2', livery:'crh2',     units:[16],   atp:250, family:'hexie', platform:'CRH2',    long:true,     length:401.4,  seats:1230, note:'250 档 · 16 辆贯通长编' },
    { id:'crh1a',      cls:'250', name:'CRH1A · 8 辆',            short:'CRH1A',      head:'h1', livery:'crh1',     units:[8],    atp:250, family:'hexie', platform:'CRH1',    coupled:false, length:213.5,  seats:668,  note:'250 档 · 不锈钢车体 · 城际 / 沿海' },
    { id:'crh1b',      cls:'250', name:'CRH1B · 16 辆长编',       short:'CRH1B',      head:'h1', livery:'crh1',     units:[16],   atp:250, family:'hexie', platform:'CRH1',    long:true,     length:426.3,  seats:1299, note:'250 档 · 16 辆贯通长编' },
    { id:'crh3a',      cls:'250', name:'CRH3A · 8 辆',            short:'CRH3A',      head:'h3a', livery:'crh3',     units:[8],    atp:250, family:'hexie', platform:'CRH3',    coupled:false, length:209.8,  seats:556,  note:'250 档 · 城际线专用' },
    { id:'crh1aa',     cls:'250', name:'CRH1A-A · 8 辆',          short:'CRH1A-A',    head:'h1', livery:'crh1',     units:[8],    atp:250, family:'hexie', platform:'CRH1',    coupled:false, length:207.9,  seats:613,  note:'250 档 · CRH1A 改进型' },
    /* CRH5A：阿尔斯通 Pendolino 平台，250 档；东北 / 哈大 / 沈大主力，
     * 干线（京广 / 京沪 / 京哈高速线）不上，只在有 300 以下区段的线别放行 */
    { id:'crh5a',      cls:'250', cold:true, name:'CRH5A · 8 辆',            short:'CRH5A',      head:'h5', livery:'crh5',     units:[8],    atp:250, family:'hexie', platform:'CRH5',    coupled:false, length:211.5,  seats:622,  note:'250 档 · Pendolino · 东北 / 哈大 / 沈大主力' },
    /* CRH6A：城际专用（用户口径：只能出现在城际线），200 km/h 级市域动车组，
     * 大开门、快起快停；准入在 trainAllowed 里按 line.intercity / allowTrains 卡死 */
    { id:'crh6a',      cls:'250', city:true, name:'CRH6A · 8 辆城际', short:'CRH6A',   head:'h6', livery:'crh6',     units:[8],    atp:200, family:'hexie', platform:'CRH6',    coupled:false, length:201.4,  seats:586,  note:'城际专用 · 200 km/h · 快起快停 · 不上干线' },

    /* ================= 动卧 ================= */
    { id:'crh2e',      cls:'250', sleeper:true, name:'CRH2E · 16 辆动卧',   short:'CRH2E',      head:'h2', livery:'crh2', units:[16], atp:250, family:'hexie',  platform:'CRH2', long:true, length:401.4, seats:630, note:'动卧 · 仅京广 / 沿海；经沿海者终到广州南（经广深港）' },
    { id:'crh1e',      cls:'250', sleeper:true, name:'CRH1E · 16 辆动卧',   short:'CRH1E',      head:'h1', livery:'crh1', units:[16], atp:250, family:'hexie',  platform:'CRH1', long:true, length:426.3, seats:618, note:'动卧 · 仅上海—成都（沪汉蓉）' },
    { id:'cr400afae',  cls:'350', sleeper:true, name:'CR400AF-AE · 16 辆动卧', short:'CR400AF-AE', head:'af', livery:'af', units:[16], atp:350, family:'fuxing', platform:'CR400', long:true, length:414, seats:880, note:'复兴号动卧 · 京广 / 沿海；经沿海者终到广州南（经广深港）' }
  ];
  const BY_ID = Object.create(null);
  TRAINS.forEach(t => BY_ID[t.id] = t);

  /* ---------- 真实配属（emu.passearch.info，2026-12-04 抓取，取各局占比前三） ----------
   * 只用于选型提示与地域规则核对，不参与速度判定。
   * 数据口径：按车组号统计的「在配」数量，集团名去掉「集团」二字。 */
  const BUREAUS = {
    cr400af:     [['广州局', 55], ['北京局', 36], ['武汉局', 25]],
    cr400afz:    [['南昌局', 52], ['成都局', 20], ['广州局', 14]],
    cr400afa:    [['广州局', 50], ['济南局', 19], ['武汉局', 8]],
    cr400bf:     [['上海局', 95], ['北京局', 40], ['广州局', 10]],
    cr400bfa:    [['上海局', 54], ['北京局', 20]],
    cr400afg:    [['北京局', 4]],
    cr400bfg:    [['北京局', 43], ['呼和浩特局', 21], ['沈阳局', 21]],
    cr400bfgz:   [['哈尔滨局', 19]],
    cr400bfgs:   [['沈阳局', 53], ['北京局', 26], ['哈尔滨局', 21]],
    crh380a:     [['南昌局', 110], ['昆明局', 53], ['成都局', 50]],
    crh380al:    [['武汉局', 33], ['南昌局', 20], ['西安局', 20]],
    crh380b:     [['上海局', 76], ['西安局', 58], ['广州局', 57]],
    crh380bl:    [['上海局', 76], ['郑州局', 31], ['济南局', 18]],
    crh380cl:    [['上海局', 14], ['北京局', 11]],
    crh380bg:    [['沈阳局', 88], ['哈尔滨局', 58], ['北京局', 11]],
    crh380d:     [['上海局', 45], ['成都局', 40]],
    crh3c:       [['成都局', 47], ['广州局', 33]],
    crh2c:       [['上海局', 57]],
    cr300bf:     [['西安局', 40], ['上海局', 15], ['郑州局', 8]],
    cr300af:     [['成都局', 21], ['广州局', 14], ['济南局', 14]],
    crh2a:       [['南宁局', 87], ['南昌局', 73], ['上海局', 72]],
    crh2b:       [['武汉局', 17], ['上海局', 10]],
    crh1a:       [['南昌局', 55], ['广州局', 53], ['成都局', 20]],
    crh1b:       [['上海局', 24]],
    crh3a:       [['成都局', 59], ['沈阳局', 2]],
    crh1aa:      [['广州局', 63], ['南昌局', 24]],
    crh5a:       [['呼和浩特局', 33], ['兰州局', 33], ['沈阳局', 26]],
    crh6a:       [['广州局', 34], ['郑州局', 8], ['北京局', 5]],
    crh6f:       [['广州局', 11], ['上海局', 6], ['北京局', 3]],
    crh2e:       [['北京局', 16], ['广州局', 7], ['西安局', 1]],
    crh1e:       [['上海局', 12], ['成都局', 8]],
    cr400afae:   [['广州局', 5]],
    crh2g:       [['西安局', 20], ['成都局', 9]],
    crh5g:       [['兰州局', 26], ['沈阳局', 24], ['哈尔滨局', 12]],
    crh5e:       [['乌鲁木齐局', 2]]
  };
  function bureausOf(id){ return BUREAUS[id] || []; }

  /* ---------- 地域闸门 ----------
   * 用「车站名」判定而不是里程：跨线径路是拼出来的，里程会重排，
   * 站名不会。只要径路站表里出现闸门内的站，就认为进入该地域。 */
  const NE_STATIONS = new Set([
    /* 京哈高铁：冀辽省界（牛河梁）以北 */
    '牛河梁','喀左','奈林皋','辽宁朝阳','北票','乌兰木图','阜新','黑山北','新民北',
    '沈阳西','沈阳站','沈阳北','铁岭西','开原西','昌图西','四平东','公主岭南',
    '长春西','德惠西','扶余北','双城北','哈尔滨西',
    /* 沈大高铁：全线关外 */
    '沈阳','沈阳南','辽阳','鞍山西','海城西','营口东','盖州西','鲅鱼圈',
    '瓦房店西','金普','大连北'
  ]);
  const XJ_STATIONS = new Set([
    '哈密','吐哈','鄯善北','吐鲁番北','乌鲁木齐南','乌鲁木齐'
  ]);

  /* 市域动车组：只跑固定线路 */
  const CITY_ROUTES = {
    crh6a: ['jinshan','guangzhu'], crh6aa: ['jinshan','guangzhu'],
    crh6f: ['jinshan','guangzhu'], crh6fa: ['jinshan','guangzhu']
  };
  /* 动卧交路：只有这些线路（组合）才有动卧车次 */
  const SLEEPER_ROUTES = {
    crh2e:    ['jingguang','yanhai','guangshenggang'],
    cr400afae:['jingguang','yanhai','guangshenggang'],
    crh1e:    ['huhanrong'],
    crh5e:    ['lanxin']
  };

  function routeLineIds(line){
    if (line && line.usedLines && line.usedLines.length) return line.usedLines;
    return (line && line.id) ? [line.id] : [];
  }
  function routeInSet(line, set){
    const st = (line && line.stations) || [];
    for (let i = 0; i < st.length; i++) if (set.has(st[i].name)) return true;
    return false;
  }
  function allOn(ids, allow){ return ids.length > 0 && ids.every(id => allow.indexOf(id) >= 0); }

  /* ==========================================================================
   * 【V3 准入规则：速度 + 四条地域限制】
   *   底账仍是速度规则（V2）：
   *     车型最高运营速度 ≥ 线路最高允许速度 → 可上；否则不准入。
   *   在此之上按真实配属加四条（2026-12-04 依 emu.passearch.info 配属数据）：
   *     1) 关外：非高寒车不得出山海关（京哈 牛河梁 以南 / 沈大 全线需 cold）
   *     2) 市域：CRH6 系只在固定线路运行（金山铁路 / 广珠城际）
   *     3) 进疆：兰新 哈密 以西只放行防风沙车型（CRH5G / CRH2G / CRH5E）
   *     4) 动卧：只在本线有动卧交路时可用（京广 / 沿海 / 沪汉蓉 / 兰新）
   *   高寒车可以南下（南下不受限），非高寒车不能北上出关。
   * ========================================================================== */

  /* 线路最高允许速度：取 spec.maxSpeed 与分段 ATP 的较大值。
   * 分段 ATP 只用于「某段降速」，不会把整条线判得比设计速度更低。 */
  function lineSpeed(line) {
    if (!line) return 350;
    const spec = line.spec || {};
    let v = Number(spec.maxSpeed) || 0;
    const segs = line.atpSegments || spec.atpSegments || [];
    for (let i = 0; i < segs.length; i++) {
      const a = Number(segs[i] && segs[i].atp);
      if (a > v) v = a;
    }
    return v || 350;
  }

  /* 单车型准入：唯一判据
   *   · 快车（310 档及以上）与动卧 → 全网通行，实际按线路 ATP 压着跑；
   *   · 慢车（250 档及以下）→ 只能上「线路最高速度 ≤ 自身最高速度」的线路。
   * 为什么把 310 也算快车：和谐号 380 系列在现实里就跑京沪 / 京广，
   * 按字面「310 < 350 不准入」会把半个车队挡在干线外，不符合用户口径。
   * 动卧（CRH2E 等 250 平台）同理：京广动卧是真实存在的车次。 */
  const FAST_AT = 300;

  /* 四条地域规则（供 trainAllowed / denyReason 共用） */
  function regionCheck(line, id) {
    const t = BY_ID[id];
    if (!t) return 'unknown';
    if (t.anywhere) return '';
    const ids = routeLineIds(line);
    if (t.city) {
      const allow = CITY_ROUTES[id];
      if (!allow || !allOn(ids, allow)) return 'city';
    }
    /* 固定交路车型（如 CR400BF-S）：只在指定线路（组合）上跑 */
    if (t.routes) {
      if (!allOn(ids, t.routes)) return 'route';
    }
    if (!t.cold && routeInSet(line, NE_STATIONS)) return 'cold';
    if (!t.sand && routeInSet(line, XJ_STATIONS)) return 'sand';
    if (t.sleeper) {
      /* 径路自带动卧交路表（hub 按 京广 / 沿海 / 沪汉蓉 预设）时以它为准，
       * 否则退回车型的固定交路。跨线径路（如 沿海+沪昆+京广）不能按「全部线路」判。 */
      const hub = line.allowSleeper;
      if (Array.isArray(hub) && hub.length) {
        if (hub.indexOf(id) < 0) return 'sleeper';
      } else {
        const allow = SLEEPER_ROUTES[id];
        if (!allow || !allOn(ids, allow)) return 'sleeper';
      }
    }
    return '';
  }

  function trainAllowed(line, id) {
    if (!line) return true;                    // 无线上下文（HUD 预热 / 诊断）不拦
    const t = BY_ID[id];
    if (!t) return false;
    /* 17 辆 B 系列长编全路通用：不受交路、高寒、风沙等地域规则限制。 */
    if (t.anywhere) return true;
    if (regionCheck(line, id)) return false;
    const atp = Number(t.atp) || 0;
    if (t.sleeper) return true;                // 动卧已在上面按交路卡过
    /* 进疆：防风沙车就是这条线的指定装备，不再拿全线最高速卡它。
     * 否则「西安北→乌鲁木齐」这种 350 干线 + 250 兰新的组合会出现
     * 一辆车都选不出来的死锁，兜底又会把 CR400AF 放进来。 */
    if (t.sand && routeInSet(line, XJ_STATIONS)) return true;
    if (atp >= FAST_AT) return true;
    return atp >= lineSpeed(line);
  }
  /* 车次级准入：车次不再影响车型准入，保留接口供旧调用点使用 */
  function serviceTrainAllowed(line, svc, id) { return trainAllowed(line, id); }

  /* 不准入原因（HUD 选型下拉的提示语） */
  function denyReason(line, svc, id) {
    const t = BY_ID[id];
    if (!t) return '未知车型';
    const why = regionCheck(line, id);
    if (why === 'city') return '市域动车组只在固定线路运行（金山铁路 / 广珠城际）—— 本径路不在其交路内';
    if (why === 'cold') return '非高寒车型不得出山海关 —— 本径路进入关外，须换 CR400AF-G / CR400BF-G / CRH380BG / CRH5G 等高寒车';
    if (why === 'sand') return '进疆需防风沙车型 —— 兰新高铁哈密以西只放行 CRH5G / CRH2G / CRH5E';
    if (why === 'sleeper') return '本径路没有动卧交路 —— 动卧只在京广 / 沿海 / 沪汉蓉 / 兰新运行';
    if (why === 'route') return '本车型仅限指定交路运行 —— 本径路不在其允许线路内';
    const v = lineSpeed(line);
    return '本径路最高 ' + v + ' km/h · ' + (t.short || t.name) + ' 最高 ' + t.atp +
           ' km/h —— 慢车不能上比它更快的线路';
  }

  /* 回退顺序：优先「刚好够快」的车型，避免 350 线默认塞一辆 250 车 */
  const FALLBACK_ORDER = ['cr400af', 'cr400bf', 'crh380bl', 'crh380al', 'crh380b', 'crh380a',
                          'crh3c', 'crh380d',
                          /* 关外：先高寒，再普通 350 */
                          'cr400bfg', 'cr400afg', 'crh380bg', 'cr400bfgs', 'cr400bfgz',
                          /* 进疆：防风沙 */
                          'crh5g', 'crh2g', 'crh5e',
                          'cr300bf', 'cr300af', 'crh2a', 'crh5a',
                          /* 市域 */
                          'crh6a', 'crh6f'];

  /* 当前生效线路：train(id) 不带 line 参数，需靠它做准入判定。
   * 登记点：servicesFor(line)（sim.createSim 首调）、service(id,line)（applyService）。
   * 切线会整页重载，故不存在跨线路的残留状态。 */
  let CURRENT_LINE = null;

  /* 旧接口保留：线路「是否高寒 / 是否含低速段 / 是否干线」不再参与准入，
   * 但 HUD 文案与验收脚本仍可能调用，返回基于线路自身速度的推导值。 */
  function lineCold(line) { return !!(line && line.spec && line.spec.cold); }
  function lineSub300(line) { return lineSpeed(line) < 300; }
  function lineTrunk(line) { return lineSpeed(line) >= 310; }

  function allowedTrainIds(line, svc) {
    if (!line) return TRAINS.map(t => t.id);
    return TRAINS.filter(t => serviceTrainAllowed(line, svc, t.id)).map(t => t.id);
  }
  function fallbackTrainId(line, svc) {
    const allow = allowedTrainIds(line, svc);
    /* 市域线路默认给市域车：金山 / 广珠 本就用 CRH6 系，塞一台 350 不真实 */
    const ids = routeLineIds(line);
    if (ids.length && ids.every(x => x === 'jinshan' || x === 'guangzhu')) {
      if (allow.indexOf('crh6a') >= 0) return 'crh6a';
      if (allow.indexOf('crh6f') >= 0) return 'crh6f';
    }
    for (let i = 0; i < FALLBACK_ORDER.length; i++) if (allow.indexOf(FALLBACK_ORDER[i]) >= 0) return FALLBACK_ORDER[i];
    return allow[0] || 'cr400af';
  }
  function resolveTrainId(line, id, svc) {
    const allow = allowedTrainIds(line, svc);
    if (!allow.length) {
      /* 理论上不该发生：一条线上连一辆合规车都没有。真发生时按地域给出
       * 指定装备，绝不把当前（可能违规的）车型原样放出去。 */
      if (routeInSet(line, XJ_STATIONS)) return 'crh5g';
      if (routeInSet(line, NE_STATIONS)) return 'cr400bfg';
      return 'cr400af';
    }
    if (id && BY_ID[id] && allow.indexOf(id) >= 0) return id;
    return fallbackTrainId(line, svc);
  }
  /* 车次默认车型：市域线路优先 CRH6，其余按准入回退 */
  function defaultTrainFor(line, svc) {
    const ids = routeLineIds(line);
    if (ids.length && ids.every(x => x === 'jinshan' || x === 'guangzhu')) {
      const allow = allowedTrainIds(line, svc);
      if (allow.indexOf('crh6a') >= 0) return 'crh6a';
      if (allow.indexOf('crh6f') >= 0) return 'crh6f';
    }
    return resolveTrainId(line, svc && svc.defaultTrain, svc);
  }
  function setCurrentLine(line) { if (line && line.id) CURRENT_LINE = line; }

  /* ---------- 车次 ----------
   * 标杆：仅停 北京西 / 石家庄 / 郑州东 / 武汉 / 长沙南 / 广州南
   * 慢车：各站停车（越行站不办客运，自动排除）
   * 小标杆：标杆基础上加停 许昌东 / 信阳东 / 岳阳东
   * 动卧：京广夜间铺位车，中途只办大站，终到广州南
   */
  const FAST_STOPS = ['北京西','石家庄','郑州东','武汉','长沙南','广州南'];
  const SERVICES = [
    { id:'G303', name:'标杆', kind:'express', defaultTrain:'cr400af',
      stops:FAST_STOPS, note:'复兴号担当 · ATP 350 · 仅停 6 站' },
    { id:'G501', name:'慢车', kind:'local',  defaultTrain:'crh380bl',
      stops:null, note:'和谐号担当 · ATP 310 · 全线各站' },
    { id:'G305', name:'小标杆', kind:'semi',   defaultTrain:'crh380al',
      stops:FAST_STOPS.concat(['许昌东','信阳东','岳阳东']),
      note:'和谐号担当 · ATP 310 · 加停 3 站' },
    { id:'D901', name:'动卧 · 京广夜间 · 终到广州南', kind:'express', defaultTrain:'crh2e',
      sleeper:true,
      stops:['北京西','石家庄','郑州东','武汉','长沙南','广州南'],
      note:'动卧 · 京广夜间铺位车 · 终到广州南 · 只办大站' }
  ];
  const SVC = Object.create(null);
  SERVICES.forEach(s => SVC[s.id] = s);

  /* ---------- 天气 ---------- */
  const WEATHER = [
    { id:'clear', name:'晴',       limit:null, fog:.34, exposure:1.0,  rain:0,   snow:0,   thunder:0, note:'正常限速' },
    { id:'storm', name:'大暴雨',   limit:200,  fog:.70, exposure:.72, rain:1,   snow:0,   thunder:0, note:'暴雨限速 200 km/h' },
    { id:'thunder',name:'雷电',    limit:200,  fog:.58, exposure:.68, rain:.65, snow:0,   thunder:1, note:'雷电限速 200 km/h' },
    { id:'snow',  name:'大雪',     limit:200,  fog:.62, exposure:.90, rain:0,   snow:1,   thunder:0, note:'大雪限速 200 km/h' },
    /* 兰新客专专用：大风降低能见度并侧向作用车体；沙尘限速更低、色调偏黄褐 */
    { id:'wind',  name:'大风',     limit:200,  fog:.50, exposure:.90, rain:0,   snow:0,   thunder:0, wind:1, note:'大风限速 200 km/h' },
    { id:'sand',  name:'沙尘',     limit:160,  fog:1.05, exposure:.80, rain:0,   snow:0,   thunder:0, sand:1, tint:'#b08852', note:'沙尘限速 160 km/h' },
    /* 沿海客专专用：台风带来暴雨 + 横风，能见度更低；限速 160 km/h */
    { id:'typhoon', name:'台风',   limit:160,  fog:.95, exposure:.60, rain:1,   snow:0,   thunder:0, wind:1, note:'台风限速 160 km/h · 暴雨 + 横风' }
  ];
  const WX = Object.create(null);
  WEATHER.forEach(w => WX[w.id] = w);

  // 隧道/大桥 250、恶劣天气 200 为游戏化设定；引导进站真实规章为 ≤20 km/h，
  // 这里取 120 以保证游戏可玩性（见 docs/研究_车型扩展.md）。
  const LIMIT = { BRIDGE:250, TUNNEL:250, UNDERGROUND:200, WEATHER:200, WIND:200, SAND:160, GUIDE:120 };

  /* ---------- 限速区段：从线路地标自动生成 ---------- */
  function zones(line) {
    const u = (line.spec && line.spec.unitPerKm) || 30;
    const out = [];
    (line.landmarks || []).forEach(lm => {
      const bridge = lm.kind === 'bridge' || lm.kind === 'cableBridge'
                  || lm.kind === 'archBridge' || lm.kind === 'river';
      const tunnel = lm.kind === 'tunnel' || lm.kind === 'underwater';
      if (!bridge && !tunnel) return;
      const half = (lm.length || 200) / u / 2;      // 世界单位 → km，地标为中心
      const kind = tunnel ? (lm.kind === 'underwater' ? 'underwater' : 'tunnel') : 'bridge';
      out.push({ from: Math.max(0, lm.km - half), to: lm.km + half,
                 limit: lm.limit || (tunnel ? LIMIT.TUNNEL : LIMIT.BRIDGE),
                 kind, name: lm.name });
    });
    // 地下区段（如广深港 深圳北—西九龙）：整段限速，由线路数据声明，不写死
    (line.underground || []).forEach(ug => {
      out.push({ from: ug.from, to: ug.to,
                 limit: ug.limit || LIMIT.UNDERGROUND,
                 kind: 'underground', name: ug.name });
    });
    /* 常设风区（兰新 烟墩 / 达坂城—百里风区）：与天气无关的基础限速 200，
     * 沙尘天气再按 160 覆盖；接口/分岔地标不生成限速区。 */
    (line.limitZones || []).forEach(z => {
      out.push({ from: z.from, to: z.to, limit: z.limit || LIMIT.WIND,
                 kind: z.kind || 'limit', name: z.name });
    });
    // 引导进站：每个停站站前 2km 起限速 120（由服务停站表决定，稍后由 sim 传入）
    return out.sort((a, b) => a.from - b.from);
  }

  function zoneAt(km, zs) {
    for (let i = 0; i < zs.length; i++) if (km >= zs[i].from && km <= zs[i].to) return zs[i];
    return null;
  }
  function nextZone(km, zs) {
    for (let i = 0; i < zs.length; i++) if (zs[i].from > km) return zs[i];
    return null;
  }

  /* 当前生效限速：天气 200/160 > 桥隧 250 > 风区 200 > ATP 350/310/250，取最小 */
  function limitAt(km, opt) {
    const o = opt || {};
    const zs = o.zones || [];
    const atp = o.atp || 350;
    const w = WX[o.weather] || WX.clear;
    let lim = atp, reason = 'ATP ' + atp + ' km/h', kind = 'atp';
    const z = zoneAt(km, zs);
    if (z && z.limit < lim){
      lim = z.limit;
      const label = z.kind === 'tunnel' ? '隧道'
        : z.kind === 'underwater' ? '水下隧道'
        : z.kind === 'underground' ? '地下区段'
        : z.kind === 'cold' ? '低温限速'
        : z.kind === 'wind' ? '风区'
        : z.kind === 'limit' ? '区段' : '大桥';
      reason = label + '限速 ' + lim;
      kind = z.kind;
    }
    if (w.limit && w.limit < lim){ lim = w.limit; reason = w.name + '限速 ' + lim; kind = 'weather'; }
    if (o.guide && o.guide < lim){ lim = o.guide; reason = '引导进站 ' + lim; kind = 'guide'; }
    return { limit: lim, reason, kind, zone: z, weather: w };
  }

  /* 下一个限速点（用于「前 5 秒」预警） */
  function upcoming(km, opt) {
    const o = opt || {}, zs = o.zones || [], w = WX[o.weather] || WX.clear;
    const atp = o.atp || 350;
    const nz = nextZone(km, zs);
    const cur = limitAt(km, o).limit;
    if (nz && nz.limit < cur) return { km: nz.from, limit: nz.limit, name: nz.name, kind: nz.kind };
    return null;
  }

  /* ---------- 车次：线路无关的表 + 线路自带车次 ---------- */
  const TIER = { express:'标杆', semi:'小标杆', local:'各站停车' };
  function tierOf(sv) {
    /* 动卧是车种，不再套「标杆 / 慢车」档位名 */
    if (sv.sleeper) return sv.name || '动卧';
    return TIER[sv.kind] || '各站停车';
  }
  function normalizeSvc(sv) {
    /* label 用于少数需要保留专名的车次（沪宁城际 / 动卧），其余仍按档位名显示 */
    return Object.assign({}, sv, { tier: tierOf(sv), name: sv.label || tierOf(sv) });
  }

  /* 四个出发时段：按本次上车站的实际开点划分。 */
  const TIME_SLOT_DEFS = [
    { id:'morning',   name:'早间', range:'05:00–10:00', short:'05–10', from:300,  to:600 },
    { id:'midday',    name:'日间', range:'10:00–14:00', short:'10–14', from:600,  to:840 },
    { id:'afternoon', name:'午后', range:'14:00–18:00', short:'14–18', from:840,  to:1080 },
    { id:'evening',   name:'晚间', range:'18:00–次日05:00', short:'18–05', from:1080, to:300 }
  ];
  const TIME_SLOTS = TIME_SLOT_DEFS;
  const SLOT_BY_ID = Object.create(null);
  TIME_SLOTS.forEach(s => SLOT_BY_ID[s.id] = s);
  function timeMinutes(t) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(String(t || '').trim());
    if (!m) return -1;
    const h = Number(m[1]), mm = Number(m[2]);
    return h >= 0 && h < 24 && mm >= 0 && mm < 60 ? h * 60 + mm : -1;
  }
  function timeSlotOf(t) {
    const m = timeMinutes(t);
    if (m < 0) return '';
    for (let i = 0; i < TIME_SLOTS.length; i++) {
      const s = TIME_SLOTS[i];
      const hit = s.from < s.to ? (m >= s.from && m < s.to) : (m >= s.from || m < s.to);
      if (hit) return s.id;
    }
    return '';
  }
  function normalizeSlot(id) { return SLOT_BY_ID[id] ? id : 'morning'; }
  function slotInfo(id) { return SLOT_BY_ID[normalizeSlot(id)]; }

  /* 只从本地真实停站表匹配车次。候选必须覆盖值乘端点、站序与当前径路，
   * 必经站必须实际办客；缺少数据时返回无车次，不按号段推测停站。 */
  const MATCH_CACHE = Object.create(null);
  const KEY_NAME = k => {
    const i = String(k || '').indexOf('@');
    return i > 0 ? String(k).slice(i + 1) : String(k || '');
  };
  function routeEnds(line) {
    if (!line) return { from: '', to: '' };
    if (line.odFromKey || line.odToKey) {
      return { from: KEY_NAME(line.odFromKey), to: KEY_NAME(line.odToKey) };
    }
    if (line.odFrom && line.odTo) return { from: line.odFrom, to: line.odTo };
    if (line.sub && line.sub.indexOf('→') >= 0) {
      const p = line.sub.split('→');
      if (p.length === 2) return { from: p[0].trim(), to: p[1].trim() };
    }
    const sts = line.stations || [];
    return {
      from: sts.length ? sts[0].name : '',
      to: sts.length ? sts[sts.length - 1].name : ''
    };
  }
  function numOfCode(code) {
    const m = /(\d+)/.exec(code || '');
    return m ? Number(m[1]) : 999999;
  }
  function parseStops(s) {
    if (!s) return [];
    if (Array.isArray(s)) return s.slice();
    return String(s).split('|').filter(Boolean);
  }
  function routeServeStations(line, ends) {
    const sts = (line && line.stations) || [];
    const serve = sts.filter(st => st && st.kind !== 'yard' && st.noService !== true);
    if (!serve.length) return [];
    const a = ends.from, b = ends.to;
    let ia = serve.findIndex(st => st.name === a);
    let ib = serve.findIndex(st => st.name === b);
    if (ia < 0) ia = 0;
    if (ib < 0) ib = serve.length - 1;
    const lo = Math.min(ia, ib), hi = Math.max(ia, ib);
    return serve.slice(lo, hi + 1);
  }
  function matchServices(line, opt) {
    const DB = (global.SIM && global.SIM.TRAIN_DB) || null;
    const list = DB && Array.isArray(DB.list) ? DB.list : null;
    if (!line || !list) return [];
    const limit = (opt && opt.limit) || 3;
    const ends = routeEnds(line);
    const route = routeServeStations(line, ends);
    const routePos = Object.create(null);
    route.forEach((st, i) => { routePos[st.name] = i; });
    if (routePos[ends.from] == null || routePos[ends.to] == null) return [];
    const cacheKey = 'strict4|' + line.id + '|' + ends.from + '>' + ends.to + '|' + list.length + '|' + (DB.snap || '');
    if (MATCH_CACHE[cacheKey]) return MATCH_CACHE[cacheKey].slice(0, limit);

    const unique = Object.create(null), pool = [];
    list.forEach(e => {
      if (!e || !e.c) return;
      const uk = e.c + '|' + e.f + '|' + e.t;
      if (unique[uk]) return;
      const real = parseStops(e.s);
      const a = real.indexOf(ends.from), b = real.indexOf(ends.to);
      if (a < 0 || b <= a) return;
      const stops = real.slice(a, b + 1);
      let last = -1, valid = stops.length >= 2;
      for (let i = 0; i < stops.length; i++) {
        const p = routePos[stops[i]];
        if (p == null || p <= last) { valid = false; break; }
        last = p;
      }
      if (!valid) return;
      const arr = parseStops(e.ta), dep = parseStops(e.td);
      const depart = dep[a] || '', arrive = arr[b] || '';
      const slot = timeSlotOf(depart);
      if (!depart || !arrive || !slot) return;
      unique[uk] = 1;
      pool.push({ e, real, stops, depart, arrive, slot });
    });
    const span = Math.abs(routePos[ends.to] - routePos[ends.from]) + 1;
    const expressLimit = Math.max(2, Math.floor(span * .25));
    const localFrom = Math.max(expressLimit + 2, Math.ceil(span * .50));
    /* 停站等级按本段线路站数占比划分：≤25% 标杆，≥50% 各站停车，中间为小标杆。 */

    pool.sort((a, b) => {
      const ae = a.e.f === ends.from && a.e.t === ends.to ? 1 : 0;
      const be = b.e.f === ends.from && b.e.t === ends.to ? 1 : 0;
      return be - ae || a.stops.length - b.stops.length ||
        timeMinutes(a.depart) - timeMinutes(b.depart) || numOfCode(a.e.c) - numOfCode(b.e.c);
    });
    const out = [];
    const usedCodes = Object.create(null);
    pool.forEach(p => {
      if (usedCodes[p.e.c]) return;
      usedCodes[p.e.c] = 1;
      const n = p.stops.length;
      const kind = n <= expressLimit ? 'express' : n >= localFrom ? 'local' : 'semi';
      const defaultTrain = /^D/i.test(p.e.c) ? 'crh2a' : 'cr400af';
      const slot = slotInfo(p.slot);
      out.push(normalizeSvc({
        id:p.e.c, kind, stops:p.stops.slice(),
        defaultTrain:resolveTrainId(line, defaultTrain, { defaultTrain }),
        depart:p.depart, arrive:p.arrive, slot:p.slot,
        slotName:slot.name, slotRange:slot.range,
        trainNo:p.e.n, scheduleDate:p.e.sd,
        note:'12306 真实时刻 · ' + p.e.f + '→' + p.e.t + ' · ' + p.depart + '开 ' + p.arrive + '到 · ' +
          slot.name + ' ' + slot.range + ' · 本次值乘 ' + ends.from + '→' + ends.to,
        auto:true, trainCode:p.e.c, from:p.e.f, to:p.e.t,
        match:{ approximate:false, exact:p.e.f === ends.from && p.e.t === ends.to,
          realStops:p.real.slice(), totalCandidates:pool.length, routeVerified:true }
      }));
    });
    MATCH_CACHE[cacheKey] = out;
    return out.slice(0, limit);
  }

  function matchOptions(line, tier, opt) {
    const o = opt || {}, via = (o.via || []).filter(Boolean);
    const candidates = matchServices(line, { limit:2000 });
    if (!candidates.length) return { error:'本地 12306 时刻库中没有覆盖该径路、方向和端点的真实车次。请更换径路或补充经核验的停站数据。' };
    const covers = sv => via.every(n => (sv.stops || []).indexOf(n) >= 0);
    const coveredList = candidates.filter(covers);
    if (!coveredList.length) {
      return { error:'没有真实车次按顺序办理全部必经站乘降；请调整必经站，程序不会借用其他径路的车次。' };
    }
    const slotId = o.slot ? normalizeSlot(o.slot) : '';
    const slot = slotId ? slotInfo(slotId) : null;
    if (slot && !coveredList.some(sv => sv.slot === slotId)) {
      const names = [];
      TIME_SLOTS.forEach(s => { if (coveredList.some(sv => sv.slot === s.id)) names.push(s.name + ' ' + s.range); });
      return { error:'所选出发时段“' + slot.name + ' ' + slot.range + '”没有覆盖该径路与必经站的真实车次。可用时段：' + names.join('、') + '。' };
    }
    const inSlot = slot ? coveredList.filter(sv => sv.slot === slotId) : coveredList;
    const same = inSlot.filter(sv => sv.kind === tier);
    if (!same.length) {
      const tiers = [];
      ['express', 'semi', 'local'].forEach(k => { if (inSlot.some(sv => sv.kind === k)) tiers.push(TIER[k]); });
      return { error:'所选' + (slot ? '“' + slot.name + ' ' + slot.range + '”' : '径路') +
        '没有符合“' + (TIER[tier] || tier) + '”停站等级的真实车次。可用类型：' + tiers.join('、') + '。' };
    }
    const options = same.map(src => {
      const svc = Object.assign({}, src);
      svc.stops = src.stops.slice();
      svc.auto = true;
      svc.note = (svc.note || '') + ' · 严格按真实停站与时刻匹配';
      return svc;
    });
    return { options:options, exactTier:true, viaCovered:true, slot:slotId || options[0].slot };
  }

  function matchService(line, tier, opt) {
    const r = matchOptions(line, tier, opt);
    if (r.error) return r;
    return Object.assign({}, r, { service:r.options[0], options:r.options });
  }

  function servicesFor(line) {
    setCurrentLine(line);
    let raw;
    if (line && line.services && line.services.length) raw = line.services;
    else if (!line || line.id === 'jingguang') raw = SERVICES;
    else raw = null;
    /* 车型准入：白名单外的 defaultTrain 一律回退到该线允许的车型
     * （生成车次 / 切线时即生效，绝不出现「沈大跑复兴号」或「非 350 线跑 350 车型」）*/
    let base;
    if (raw) base = raw.map(sv => {
      const copy = Object.assign({}, sv);
      copy.defaultTrain = resolveTrainId(line, sv.defaultTrain, sv);
      return normalizeSvc(copy);
    });
    else {
      const st = line.stations.filter(s => s.kind !== 'yard' && s.noService !== true);
      const grand = st.filter(s => s.kind === 'terminal' || s.kind === 'hub');
      const major = st.filter(s => s.kind !== 'small');
      base = [
        { id:'D001', name:'标杆',   kind:'express', stops: grand.map(s => s.name),
          defaultTrain: resolveTrainId(line, 'cr400af'), note:'仅停起终点与枢纽' },
        { id:'D003', name:'小标杆', kind:'semi',    stops: major.map(s => s.name),
          defaultTrain: resolveTrainId(line, 'cr400af'), note:'停起终点 / 枢纽 / 大站' },
        { id:'D005', name:'慢车',   kind:'local',   stops: st.map(s => s.name),
          defaultTrain: resolveTrainId(line, 'crh380bl'), note:'逐站办理客运' }
      ];
      /* 合成径路（跨线 / 区间）如果整段都在动卧准许线别上，补一档动卧：
       * 京广 / 沿海（含经广深港终到广州南）= CRH2E / CR400AF-AE；沪汉蓉全线 = CRH1E。
       * 由 HUB 拼接时写进 line.sleeperOk，这里只负责生成车次。 */
      if (line.sleeperOk && line.sleeperOk.length) {
        base.push({
          id: line.sleeperId || 'D901', name:'动卧', kind:'express', sleeper:true,
          stops: grand.map(s => s.name),
          defaultTrain: resolveTrainId(line, line.sleeperOk[0]),
          note:'动卧 · 夜间铺位车 · 仅办大站 · ' + line.sleeperOk.map(k => (BY_ID[k] || {}).short || k).join(' / ')
        });
      }
      base = base.map(sv => normalizeSvc(Object.assign({}, sv)));
    }
    if(line&&line.servicesLocked)return base;
    /* 未锁定任务时提供真实车次推荐；已确认任务保留用户所选等级。 */
    const rec = matchServices(line);
    if (rec.length) {
      const ids = Object.create(null);
      rec.forEach(r => { ids[r.id] = 1; });
      return rec.concat(base.filter(b => !ids[b.id]));
    }
    return base;
  }
  function service(id, line) {
    if (line) {
      const list = servicesFor(line);
      for (let i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
      return list[0];
    }
    /* 未传线路的调用点（sim 快照 / HUD 车次牌）：原实现直接回落到全局
     * SERVICES，导致任何「自带 services」的线路都显示成京广的 G303。
     * 这里先查全局表，再遍历已注册线路找同名车次 —— 对京广行为不变，
     * 对京沪 / 京哈 / 徐兰等自带车次的线路才正确。
     * 车型准入同样在此兜底：按「该车次所属线路」的白名单回退。 */
    if (SVC[id]) return normalizeSvc(Object.assign({}, SVC[id], {
      defaultTrain: resolveTrainId(CURRENT_LINE, SVC[id].defaultTrain, SVC[id])
    }));
    const LINES = (global.SIM && global.SIM.LINES) || {};
    for (const k in LINES) {
      const list = LINES[k] && LINES[k].services;
      if (!list) continue;
      for (let i = 0; i < list.length; i++) if (list[i].id === id)
        return normalizeSvc(Object.assign({}, list[i], {
          defaultTrain: resolveTrainId(LINES[k], list[i].defaultTrain, list[i])
        }));
    }
    return normalizeSvc(Object.assign({}, SVC.G303, {
      defaultTrain: resolveTrainId(CURRENT_LINE, SVC.G303.defaultTrain, SVC.G303)
    }));
  }

  /* 停站判定：null = 各站停车；越行站（yard）永不办理客运；
   * noService===true 为建成缓开 / 停办客运站（奈林皋 / 乌兰木图 / 沈阳西），
   * 同样不进入停站表，但保留站房建筑以还原「建成未启用」的现场。 */
  function stopsOf(serviceId, line) {
    const s = service(serviceId, line);
    if (!s.stops) return line.stations.filter(st => st.kind !== 'yard' && st.noService !== true).map(st => st.name);
    return s.stops.slice();
  }
  function isStop(serviceId, st, line) {
    if (!st || st.kind === 'yard' || st.noService === true) return false;
    const s = service(serviceId, line);
    return !s.stops || s.stops.indexOf(st.name) >= 0;
  }

  /* 车型查询：带准入白名单。
   * 无线路上下文（CURRENT_LINE 为空）时按原始表返回，不做限制；
   * 有线路上下文时，若该车型不在白名单内 → 回退到该线允许的车型，
   * 保证「高寒不出南方」「250 档不上干线」在选车 / 生成车次 / 切线三条路径上都成立。 */
  function train(id) {
    const raw = BY_ID[id];
    const rid = resolveTrainId(CURRENT_LINE, raw ? id : 'cr400af');
    return BY_ID[rid] || BY_ID.cr400af;
  }
  /* 不带白名单的原始查询（内部/诊断用） */
  function trainRaw(id) { return BY_ID[id] || null; }

  /* 扩展车型注册：js/data/fleet_ext.js（china-emu 收录）在 fleet.js 之后加载，
   * 通过这里并入 TRAINS / BY_ID，重复 id 直接跳过。 */
  function register(list) {
    let added = 0;
    (list || []).forEach(t => {
      if (!t || !t.id || BY_ID[t.id]) return;
      TRAINS.push(t);
      BY_ID[t.id] = t;
      added++;
    });
    return added;
  }

  /* 分级分组（HUD 选型下拉用）：按 350 / 310 / 250 / 动卧 分组，
   * 本线不准入的车型保留在列表里但置灰，让分级规则一眼可见。 */
  function classGroups(line, serviceId) {
    const svc = serviceId ? service(serviceId, line) : null;
    return CLASSES.map(c => ({
      id: c.id, name: c.name, note: c.note,
      trains: TRAINS.filter(t => c.id === 'sleeper' ? !!t.sleeper : (!t.sleeper && t.cls === c.id))
        .map(t => {
          const ok = serviceTrainAllowed(line, svc, t.id);
          return { id:t.id, name:t.name, ok, reason: ok ? '' : denyReason(line, svc, t.id), train:t };
        })
    })).filter(g => g.trains.length);
  }

  const FLEET = {
    TRAINS, CLASSES, SERVICES, WEATHER, LIMIT,
    train, trainRaw,
    service, servicesFor, matchServices, matchService, matchOptions,
    TIME_SLOTS, timeSlotOf, normalizeSlot, slotInfo, timeMinutes,
    weather: id => WX[id] || WX.clear,
    byId: BY_ID, svc: SVC, wx: WX,
    zones, zoneAt, nextZone, limitAt, upcoming, stopsOf, isStop,
    weatherPool,
    /* ---------- 分级与准入（对外可查，供验收脚本核验） ---------- */
    lineSpeed,
    allowedTrainIds, trainAllowed, serviceTrainAllowed, denyReason, resolveTrainId, defaultTrainFor, register,
    bureaus: bureausOf, regionOf: regionCheck, NE_STATIONS, XJ_STATIONS, CITY_ROUTES, SLEEPER_ROUTES,
    lineCold, lineSub300, lineTrunk, classGroups,
    setCurrentLine,
    /* 随机天气：默认偏重晴天，约 22% 概率触发恶劣天气；
     * 线路可用 weatherPool:[[id,weight],...] 覆盖（兰新大风/沙尘高频）。 */
    pickWeather(rnd, line){
      const r = (rnd || Math.random)();
      const pool = line && line.weatherPool;
      if (pool && pool.length){
        let acc = 0;
        for (let i = 0; i < pool.length; i++){
          acc += pool[i][1] || 0;
          if (r < acc) return pool[i][0];
        }
        return pool[pool.length - 1][0];
      }
      if (r < .08) return 'storm';
      if (r < .14) return 'thunder';
      if (r < .22) return 'snow';
      return 'clear';
    }
  };
  /* 某条线路可出现的天气 id（HUD「天气」按钮按此轮换） */
  function weatherPool(line) {
    const pool = line && line.weatherPool;
    if (pool && pool.length) return pool.map(p => p[0]);
    return WEATHER.map(w => w.id);
  }
  SIM.FLEET = FLEET;
})(window);
