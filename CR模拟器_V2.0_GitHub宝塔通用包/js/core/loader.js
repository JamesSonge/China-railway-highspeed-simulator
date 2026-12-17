/* ==========================================================================
 * loader.js — 线路数据 / 沿涂讲解 懒加载
 * --------------------------------------------------------------------------
 * 背景：线路数据文件合计约 1.2 MB 源码（沪汉蓉 65KB / 沿海 58KB / 沪昆 53KB …），
 * 讲解数据合计约 300 KB。原来 index.html 一次性引入全部，任何人进来都要下载，
 * 但一次只可能开一条线 —— 这是纯浪费。
 *
 * 做法：
 *   · index.html 不再静态引入 js/lines/*.js 与 js/data/guide_*.js，运行时按需注入；
 *   · SIM.loadLineData(id) 加载线路数据，并顺带加载同名讲解包（失败不影响发车）；
 *   · 槽位表（js/core/lines.js）已经带 name/sub/code/km，
 *     所以线路选择器在数据到位前就能列出全部线路；
 *   · 打包成单文件版时，build_single.py 把线路与讲解全部内联，
 *     懒加载逻辑自动短路（数据已存在则直接 resolve）。
 *
 * 对服务器并发的意义：首屏只传 core（约 350KB gzip）+ 当前线路数据（3~19KB），
 * 而不是 core + 全部线路 + 全部讲解。
 * ========================================================================== */
(function (global) {
  const SIM = global.SIM = global.SIM || {};

  /* 已加载的线路 id → Promise（同一线路重复请求只注入一次） */
  const LOADED = Object.create(null);
  /* 已加载的讲解包 id → Promise */
  const GUIDE_LOADED = Object.create(null);
  /* 已加载的车次库 id → Promise（V0.2 第 0 阶段） */
  const TRAIN_DB_LOADED = Object.create(null);

  /* 已有数据文件的线路清单。
   * 槽位表里这些线路在数据文件加载前是 enabled:false（占位态），
   * 但它们实际都可玩 —— 选择器据此显示为可选，而不是「数据接入中」。
   * 新增线路时在此登记一行即可。 */
  const HAS_DATA = ['jingguang','jinghu','jingha','shenda','guangshenggang','guangzhu','xichang',
    'yanhai','xulan','hukun','qingtai','huhanrong','lanxin','jinshan',
    /* 武汉枢纽新增（7 条共用一个数据文件 js/lines/wuhan_hub.js） */
    'wh_link','wh_wuxi','wh_xiancheng','wh_wugang','wh_wushi','wh_yuhua','wh_xiantao',
    /* 2026-06-30 西十高铁开通：西安东—西安北 枢纽联络线 */
    'xa_link',
    /* 2026-11-30 新枢纽线（共用一个数据文件 js/lines/hubs_new.js） */
    'jingxiong','hutong','yantong'];
  SIM.lineHasData = function (id) { return HAS_DATA.indexOf(id) >= 0; };

  /* 有讲解包（js/data/guide_<id>.js）的线路。新增讲解文件时在这里加一行。 */
  const HAS_GUIDE = ['jingguang','jinghu','jingha','shenda','guangshenggang','guangzhu',
    'yanhai','xulan','hukun','qingtai','huhanrong','lanxin','jinshan','xichang'];
  SIM.lineHasGuide = function (id) { return HAS_GUIDE.indexOf(id) >= 0; };

  /* 线路 id → 数据文件（一条线一个文件时同名，联动线共用一个文件） */
  const FILE_OF = {
    wh_link:'wuhan_hub', wh_wuxi:'wuhan_hub', wh_xiancheng:'wuhan_hub',
    wh_wugang:'wuhan_hub', wh_wushi:'wuhan_hub', wh_yuhua:'wuhan_hub', wh_xiantao:'wuhan_hub',
    xa_link:'wuhan_hub',
    jingxiong:'hubs_new', hutong:'hubs_new', yantong:'hubs_new'
  };

  function injectScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.async = false;            // 保持执行顺序
      s.onload = () => resolve();
      s.onerror = () => reject(new Error('数据加载失败：' + src));
      document.head.appendChild(s);
    });
  }

  /**
   * 加载指定线路的讲解包（与线路数据同名，js/data/guide_<id>.js）。
   * 没有讲解文件、或单文件版已内联，都直接 resolve —— 讲解失败不影响发车。
   * @param {string} id 线路 id
   * @returns {Promise}
   */
  SIM.loadGuideData = function (id) {
    if (!id) return Promise.resolve();
    if (SIM.hasGuide && SIM.hasGuide(id)) return Promise.resolve();   // 已内联 / 已加载
    if (!SIM.lineHasGuide(id)) return Promise.resolve();              // 这条线还没写讲解
    if (GUIDE_LOADED[id]) return GUIDE_LOADED[id];
    GUIDE_LOADED[id] = injectScript('js/data/guide_' + id + '.js')
      .catch(() => { delete GUIDE_LOADED[id]; });                     // 失败静默，允许重试
    return GUIDE_LOADED[id];
  };

  /**
   * 加载全量本地车次时刻库（js/data/train_db_20261215.js）。
   * 所有线路共用同一份 12306 快照；文件缺失时静默失败，由调用方给出无车次提示。
   * @returns {Promise}
   */
  SIM.loadTrainDb = function () {
    if (SIM.TRAIN_DB && SIM.TRAIN_DB.list && SIM.TRAIN_DB.list.length) return Promise.resolve(SIM.TRAIN_DB);
    if (TRAIN_DB_LOADED.all) return TRAIN_DB_LOADED.all;
    TRAIN_DB_LOADED.all = injectScript('js/data/train_db_20261215.js')
      .then(() => (SIM.TRAIN_DB && SIM.TRAIN_DB.list && SIM.TRAIN_DB.list.length) ? SIM.TRAIN_DB : null)
      .catch(() => { delete TRAIN_DB_LOADED.all; return null; });
    return TRAIN_DB_LOADED.all;
  };

  /**
   * 全量车次库只加载一次；保留批量接口以兼容既有调用点。
   * @returns {Promise}
   */
  SIM.ensureTrainDb = function () {
    return SIM.loadTrainDb();
  };

  /**
   * 加载指定线路的数据文件（并顺带加载讲解包与车次库）。
   * @param {string} id 线路 id（如 jingguang）
   * @returns {Promise} 数据就绪后 resolve
   */
  SIM.loadLineData = function (id) {
    if (!id) return Promise.resolve();
    /* 槽位已存在且已启用 → 说明数据已注册（单文件版或已加载过），只需补讲解 + 车次库 */
    const cur = SIM.LINES && SIM.LINES[id];
    if (cur && cur.enabled && !cur.placeholder) {
      return Promise.all([SIM.loadGuideData(id), SIM.loadTrainDb()]).then(() => cur);
    }
    if (LOADED[id]) return LOADED[id];

    LOADED[id] = injectScript('js/lines/' + (FILE_OF[id] || id) + '.js')
      .then(() => {
        const l = SIM.LINES && SIM.LINES[id];
        if (!l) throw new Error('线路未注册：' + id);
        return l;
      })
      .then(l => Promise.all([SIM.loadGuideData(id), SIM.loadTrainDb()]).then(() => l))
      .catch(err => {
        delete LOADED[id];          // 失败允许重试
        throw err;
      });
    return LOADED[id];
  };

  /** 预取：空闲时把其它线路数据在后台带上（不阻塞当前操作） */
  SIM.prefetchLineData = function (ids) {
    if (!global.requestIdleCallback) return;
    global.requestIdleCallback(() => {
      for (const id of ids || []) {
        const l = SIM.LINES && SIM.LINES[id];
        if (l && l.enabled && !l.placeholder && !LOADED[id]) {
          injectScript('js/lines/' + (FILE_OF[id] || id) + '.js').catch(() => {});
        }
      }
    }, { timeout: 3000 });
  };
})(window);