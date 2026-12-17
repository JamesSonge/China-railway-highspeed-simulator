/* ==========================================================================
 * station_yards.js — 枢纽「场」与站台分配（V0.2.1）
 * --------------------------------------------------------------------------
 * 背景：大型高铁枢纽不是一个站台池，而是按线路分成若干「场」。
 *   武汉站：西侧 1–15 站台/股道为京广高速场，东侧 16–20 为普速城际场
 *           （滠武铁路，接武九客专），19–20 道就是武九场 ——
 *           京广本线车不进武九场，北京→南昌方向才进。
 *   郑州东：西 京广场（1–16 道）、中 城际场（17–20 道）、东 徐兰场（21–32 道）。
 *   长沙南：京广场 1–8 站台、沪昆场 9–13 站台。
 *   ……
 * 本文件把这些公开资料整理成「站名 → 场 → 物理站台号区间」，
 * 供 sim.js 在进站前选站台：先按「到达线 / 去向线」找场，再在场内随机。
 *
 * 数据口径：
 *   · plat/tracks 是本站**物理站台数 / 股道数**，用于覆盖线路数据里不一致的规模
 *     （如徐州东在京沪数据里写 7 台 15 线、在徐兰数据里写 13 台 28 线，实际 13 台 28 线）；
 *   · yards[].plat 是 1 起的**物理站台号**区间；
 *   · yards[].face 是公开资料里的「站台面 / 股道」编号区间，仅作注释与 HUD 提示；
 *   · 只收录本轮有可靠公开资料的枢纽；没有资料的站保持「整站随机」。
 *
 * 主要来源（2026-12 查）：
 *   武汉站   https://zh.wikipedia.org/wiki/武汉站
 *   郑州东   https://zh.wikipedia.org/wiki/郑州东站
 *   长沙南   https://baike.quark.cn/baike?id=7b21bfaa283e4b52a1ed545cfb12e3ef
 *   西安北   https://baike.baidu.com/item/西安北站/7777292
 *   上海虹桥 https://zh.wikipedia.org/wiki/上海虹桥站
 *   广州南   https://zh.wikipedia.org/wiki/广州南站
 *   南京南   http://dfz.nanjing.gov.cn/gzdt/202508/t20250806_5622995.html
 *   杭州东   https://baike.baidu.com/item/杭州东站/3246820
 *   石家庄   https://china-emu.cn/RailRoads/Station?Station=石家庄
 *   徐州东   https://zh.wikipedia.org/wiki/徐州东站
 *   兰州西   https://zh.wikipedia.org/wiki/兰州西站
 *   成都东   https://zh.wikipedia.org/wiki/成都东站
 *   北京西   https://zh.wikipedia.org/wiki/北京西站
 *   北京南   https://zh.wikipedia.org/wiki/北京南站
 *   深圳北   https://zh.wikipedia.org/wiki/深圳北站
 *   西安东   http://sn.people.com.cn/n2/2026/0630/c186331-41625294-7.html
 *            https://epaper.sanqin.com/html/202602/10/content_931782.html
 * ========================================================================== */
(function (global) {
  const SIM = global.SIM = global.SIM || {};

  /* 线路 id 简写：
   *   jingguang 京广高铁 / jinghu 京沪高铁 / xulan 徐兰高铁 / hukun 沪昆高铁
   *   yanhai 沿海客专 / huhanrong 沪汉蓉 / qingtai 青太 / guangzhu 广珠城际
   *   guangshenggang 广深港 / lanxin 兰新 / jingxiong 京雄 / hutong 沪苏通
   *   wh_* 武汉枢纽各线
   */
  const STATIONS = {
    '武汉': {
      plat: 11, tracks: 20,
      yards: [
        { id: 'bjg', name: '京广高速场', lines: ['jingguang'], plat: [1, 8], face: [1, 15],
          note: '京广高铁上下行正线在 7、8 道；本线车不进武九场' },
        { id: 'conv', name: '普速城际场', lines: ['wh_link', 'wh_wushi', 'wh_wugang', 'wh_xiancheng', 'wh_yuhua', 'wh_xiantao'],
          plat: [9, 11], face: [16, 20],
          note: '滠武铁路/武九客专方向；19–20 道为武九场' }
      ]
    },
    '郑州东': {
      plat: 16, tracks: 32,
      yards: [
        { id: 'jg', name: '京广场', lines: ['jingguang'], plat: [1, 8], face: [1, 16], note: '1–16 道' },
        { id: 'cj', name: '城际场', lines: [], plat: [9, 10], face: [17, 20], note: '17–20 道，郑开/郑机城际' },
        { id: 'xl', name: '徐兰场', lines: ['xulan'], plat: [11, 16], face: [21, 32], note: '21–32 道，徐兰/郑渝/郑阜共用' }
      ]
    },
    '长沙南': {
      plat: 13, tracks: 28,
      yards: [
        { id: 'jg', name: '京广场', lines: ['jingguang'], plat: [1, 8], face: [1, 13], note: '京广客专场' },
        { id: 'hk', name: '沪昆场', lines: ['hukun'], plat: [9, 13], face: [14, 24], note: '沪昆客专场' }
      ]
    },
    '西安东': {
      plat: 13, tracks: 27,
      yards: [
        { id: 'xy', name: '西渝高速场', lines: [], plat: [1, 5], face: [1, 9], note: '西渝高铁 5 台 9 线' },
        { id: 'xw', name: '西武高速场', lines: ['wh_wuxi', 'xa_link'], plat: [6, 9], face: [10, 17],
          note: '西十/西武高铁 4 台 8 线' },
        { id: 'xk', name: '西康普速场', lines: [], plat: [10, 13], face: [18, 27], note: '西康铁路 4 台 10 线' }
      ]
    },
    '西安北': {
      plat: 18, tracks: 34,
      yards: [
        { id: 'zx', name: '郑西·西宝场', lines: ['xulan'], plat: [1, 8], face: [1, 15], note: '徐兰高速场' },
        { id: 'dx', name: '大西·西成场', lines: [], plat: [9, 14], face: [16, 27], note: '大西/西成场' },
        { id: 'yx', name: '银西·包西场', lines: ['xa_link', 'wh_wuxi'], plat: [15, 18], face: [28, 34],
          note: '银西/西延方向；西安东—西安北联络线接入本场' }
      ]
    },
    '上海虹桥': {
      plat: 16, tracks: 30,
      yards: [
        { id: 'gs', name: '高速场', lines: ['jinghu', 'hukun', 'yanhai'], plat: [1, 10], face: [1, 19],
          note: '京沪/沪昆/沪杭高速场 10 台 19 线' },
        { id: 'zh', name: '综合场', lines: ['hutong', 'huhanrong', 'yantong'], plat: [11, 16], face: [20, 30],
          note: '沪宁城际/沪苏通/沪苏湖；20、21 道为跨线共用' }
      ]
    },
    '广州南': {
      plat: 15, tracks: 28,
      yards: [
        { id: 'jg', name: '京广场', lines: ['jingguang', 'guangshenggang'], plat: [1, 10], face: [1, 19],
          note: '京广/广深港共场 10 台 19 线' },
        { id: 'gz', name: '广珠场', lines: ['guangzhu'], plat: [11, 15], face: [20, 28], note: '广珠城际/江湛 5 台 9 线' }
      ]
    },
    '南京南': {
      plat: 15, tracks: 28,
      yards: [
        { id: 'jh', name: '京沪场', lines: ['jinghu'], plat: [1, 5], face: [1, 10], note: '1–10 站台面' },
        { id: 'nh', name: '宁杭宁蓉场', lines: ['huhanrong'], plat: [6, 11], face: [11, 22],
          note: '沪汉蓉/宁杭共场' },
        { id: 'na', name: '宁安场', lines: [], plat: [12, 15], face: [23, 28], note: '宁安/沪宁沿江' }
      ]
    },
    '杭州东': {
      plat: 15, tracks: 30,
      yards: [
        { id: 'nhy', name: '宁杭甬场', lines: ['yanhai'], plat: [1, 6], face: [1, 13],
          note: '宁杭/杭甬（杭深）' },
        { id: 'hhc', name: '沪杭长场', lines: ['hukun'], plat: [7, 12], face: [14, 25],
          note: '沪昆（沪杭/杭长）' },
        { id: 'ps', name: '普速场', lines: [], plat: [13, 15], face: [26, 28], note: '沪昆铁路' }
      ]
    },
    '石家庄': {
      plat: 13, tracks: 30,
      yards: [
        { id: 'tq', name: '太青场', lines: ['qingtai'], plat: [1, 5], face: [1, 8], note: '石太/石济 5 台 10 线' },
        { id: 'jg', name: '京石场', lines: ['jingguang'], plat: [6, 9], face: [9, 17], note: '京广高铁 4 台 11 线' },
        { id: 'ps', name: '普速场', lines: [], plat: [10, 13], face: [18, 24], note: '京广铁路 4 台 9 线' }
      ]
    },
    '徐州东': {
      plat: 13, tracks: 28,
      yards: [
        { id: 'jh', name: '京沪场', lines: ['jinghu'], plat: [1, 7], face: [1, 15], note: '7 台 15 线' },
        { id: 'xl', name: '徐兰场', lines: ['xulan'], plat: [8, 13], face: [16, 28], note: '6 台 13 线，徐盐/连徐共用' }
      ]
    },
    '兰州西': {
      plat: 13, tracks: 26,
      yards: [
        { id: 'ps', name: '普速场', lines: [], plat: [1, 6], face: [1, 11], note: '兰新铁路/中川铁路' },
        { id: 'gs', name: '高速场', lines: ['xulan', 'lanxin'], plat: [7, 13], face: [12, 24],
          note: '徐兰/兰新客专共用' }
      ]
    },
    '成都东': {
      plat: 14, tracks: 26,
      yards: [
        { id: 'dc', name: '沪汉蓉·达成场', lines: ['huhanrong'], plat: [1, 5], face: [1, 9],
          note: '沪汉蓉/达成' },
        { id: 'gs', name: '西成·成贵·成渝场', lines: [], plat: [6, 14], face: [10, 26], note: '高速场' }
      ]
    },
    '北京西': {
      plat: 10, tracks: 20,
      yards: [
        { id: 'ps', name: '普速场', lines: [], plat: [1, 5], face: [1, 9], note: '京广铁路/京九' },
        { id: 'gs', name: '高速场', lines: ['jingguang', 'jingxiong'], plat: [5, 9], face: [10, 18],
          note: '京广高速/京雄城际；14–18 站台面' }
      ]
    },
    '北京南': {
      plat: 13, tracks: 24,
      yards: [
        { id: 'ps', name: '普速场', lines: [], plat: [1, 3], face: [1, 5], note: '京沪铁路普速 3 台 5 线' },
        { id: 'jh', name: '京沪高速场', lines: ['jinghu'], plat: [4, 9], face: [6, 17], note: '6 台 12 线，6–17 站台面' },
        { id: 'jj', name: '京津城际场', lines: [], plat: [10, 13], face: [18, 24], note: '京津城际 4 台 7 线' }
      ]
    },
    '深圳北': {
      plat: 11, tracks: 20,
      yards: [
        { id: 'dom', name: '广深港/厦深场', lines: ['yanhai'], plat: [1, 4], face: [1, 7],
          note: '非跨境到发线' },
        { id: 'hk', name: '跨境场', lines: ['guangshenggang'], plat: [5, 8], face: [8, 15],
          note: '跨境列车专用；往香港西九龙', dest: ['香港西九龙'] }
      ]
    }
  };

  /* HUD 站台栏很窄，场名用短名；完整场名留在 platformYard / title 里 */
  const SHORT = {
    '京广高速场': '京广场', '普速城际场': '武九场', '京广场': '京广场',
    '城际场': '城际场', '徐兰场': '徐兰场', '沪昆场': '沪昆场',
    '郑西·西宝场': '郑西场', '大西·西成场': '大西场', '银西·包西场': '银西场',
    '高速场': '高速场', '综合场': '综合场', '广珠场': '广珠场',
    '西渝高速场': '西渝场', '西武高速场': '西武场', '西康普速场': '西康场',
    '京沪场': '京沪场', '宁杭宁蓉场': '宁杭场', '宁安场': '宁安场',
    '宁杭甬场': '宁杭甬场', '沪杭长场': '沪杭长场', '普速场': '普速场',
    '太青场': '太青场', '京石场': '京石场', '京沪高速场': '京沪场',
    '京津城际场': '京津场', '沪汉蓉·达成场': '沪汉蓉场',
    '西成·成贵·成渝场': '高速场', '广深港/厦深场': '广深港场', '跨境场': '跨境场',
    '郑西场': '郑西场', '西成场': '西成场'
  };
  function shortOf(name) { return SHORT[name] || name; }
  function infoOf(name) { return STATIONS[name] || null; }
  function lineName(id) {
    const l = SIM.LINES && SIM.LINES[id];
    return (l && l.name) || id || '';
  }
  function yardCenter(name, lineId) {
    const info = infoOf(name);
    if (!info || !lineId) return null;
    for (let i = 0; i < info.yards.length; i++) {
      const y = info.yards[i];
      if (y.lines && y.lines.indexOf(lineId) >= 0) return (y.plat[0] + y.plat[1]) / 2;
    }
    return null;
  }
  /**
   * 选场 + 场内站台区间。
   * @param {string} name      站名
   * @param {string} arrival   到达线 id（可为空）
   * @param {string} departure 去向线 id（可为空 / 虚拟段已被上游跳过）
   * @param {string} dest      本程终到站名（用于跨境场这类按去向分的场）
   * @param {number} cap       本站在世界里的可用物理站台数
   * @returns {{lo:number,hi:number,yard:string,note:string,face:number[]}|null}
   */
  function pick(name, arrival, departure, dest, cap) {
    const info = infoOf(name);
    if (!info) return null;
    let list = info.yards || [];
    let sel = departure ? list.filter(y => y.lines && y.lines.indexOf(departure) >= 0) : [];
    if (!sel.length && arrival) sel = list.filter(y => y.lines && y.lines.indexOf(arrival) >= 0);
    if (!sel.length) sel = list;
    if (dest) {
      const byDest = sel.filter(y => !y.dest || y.dest.indexOf(dest) >= 0);
      if (byDest.length) sel = byDest;
      else {
        /* 有 dest 限制的场（如深圳北跨境场）不匹配时，退回不带到发方向限制的场；
         * 若当前候选全带 dest（如深圳北只有跨境场匹配广深港线），再从整站场里找。 */
        const free = sel.filter(y => !y.dest);
        if (free.length) sel = free;
        else {
          const anyFree = list.filter(y => !y.dest);
          if (anyFree.length) sel = anyFree;
        }
      }
    }
    const y = sel[0];
    if (!y) return null;
    let lo = y.plat[0] - 1, hi = Math.min(cap - 1, y.plat[1] - 1);
    if (hi < lo) { lo = 0; hi = Math.min(cap - 1, Math.max(0, Math.min(3, cap - 1))); }
    return { lo: lo, hi: hi, yard: y.name, short: shortOf(y.name),
      note: y.note || '', face: y.face || null };
  }

  /** 用本表统一各站规模（线路数据里同一个站可能写了不同台线数） */
  function apply(line) {
    if (!line || !line.stations) return line;
    line.stations.forEach(st => {
      const info = STATIONS[st.name];
      if (!info) return;
      if (info.plat) st.plat = info.plat;
      if (info.tracks) st.tracks = info.tracks;
    });
    return line;
  }

  SIM.STATION_YARDS = {
    table: STATIONS, info: infoOf, pick, apply, yardCenter, lineName, shortOf
  };
})(window);