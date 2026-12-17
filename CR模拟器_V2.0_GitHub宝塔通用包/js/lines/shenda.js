/* ==========================================================================
 * js/lines/shenda.js — 沈大高铁（沈阳 → 大连北，11 站，378 km 里程标口径）
 * --------------------------------------------------------------------------
 * 哈大高铁的沈阳—大连段，正式线路名「沈大高速线」（沈阳北—大连北），
 * 客运习惯表述「沈阳—大连北」。2012-12-01 与哈大高铁同步开通，全在辽宁省内。
 * 复用同一套引擎（SIM.registerLine），符合《规范火车docx》「只新建 js/lines/<id>.js」约定。
 *
 * 【里程口径说明】沈大段存在 366 / 369 / 378 / 383 四种口径：
 *   · 366 km —— 媒体与养护系统常用口径（央视：沈阳高铁基础设施段管段 366km）
 *   · 369 km —— 由鲅鱼圈/盖州西「距沈阳北/距大连北」公示值反推可得
 *   · 378 km —— 维基线路里程标：沈阳（高速场）378 — 大连北 0
 *   · 383 km —— 同表沈阳北（高速场）383 — 大连北 0（含沈阳—沈阳北 5km）
 * 本模拟取「沈阳站（高速场）→ 大连北 = 378 km」为统一 K 标：线路体验更完整，
 * 且与逐站里程标自洽。docs 中保留全部四种口径备查。
 *
 * 【已核实、保留的关键数据】可信度见 docs/研究_沈大车站.md
 *   设计 350 km/h；商业运营 300 km/h；ATP 限制 310 km/h（310 不是对外运营速度）；
 *   2015-12-01 起取消冬季图，全年 300km/h 一张图 —— 世界首次高寒地区冬夏同速。
 *   全线无砟轨道；线间距 5.0m；限制坡度 20‰（困难 25‰）；最小曲线半径 7000m。
 *   哈大全线：正线 904km / 营运 921km，桥梁 162 座占 73.32%、隧道 8 座占 1.1%，
 *   桥隧比 74.4%；沈大段管段 92 座桥梁、8 座隧道（隧道总长 9.929km）。
 *   普兰店海湾特大桥（原称普湾跨海大桥）：全长 4.96km，跨海段海面宽 3.35km，
 *       18 孔 × 56m 预应力混凝土简支箱梁，139 孔梁 / 140 个墩台，桥宽 13.4m，
 *       节段预制 + 架桥机整孔拼装，跨海段梁高 6m —— 哈大高铁全线唯一跨海特大桥，
 *       当时我国铁路单孔跨度最大的简支箱梁桥（注意：不是「国内最大跨海铁路桥」）。
 *   九里庄隧道：全线最长隧道 4340m，最大埋深 248m，喇叭口变断面缓冲式洞门为
 *       国内高铁隧道首例。
 *   瓦房店西站：全线唯一「下沉式站房」，站房低于站台，经扶梯上行登车。
 *   ⚠ 站台/股道数、站房面积取公开资料，标注 approx 的为视觉示意值。
 * ========================================================================== */
(function (global) {
  const SIM = global.SIM = global.SIM || {};

  /* ---------- 母题扩展注册（不改 world.js） ----------
   * 沈大 11 站要求 11 种互不重复的母题。其中只有 4 站有公开的建筑设计表述
   * （沈阳历史建筑 / 沈阳南「以水为设计元素」/ 瓦房店西下沉式 / 大连北「海水雕琢的巨石」），
   * 营口东与鲅鱼圈只有站前广场母题；其余各站公开资料未查到站房设计理念。
   * 因此：有据者按公开表述建模；无据者取该市公认的地域文化意象做「视觉示意」，
   * 并在 docs/研究_沈大车站.md 中逐站标注可信度（低/示意），不冒充官方设计理念。
   */
  const MOTIF_EXT = SIM.MOTIF_EXT = SIM.MOTIF_EXT || {};
  const ROOF_EXT = SIM.MOTIF_ROOF_EXT = SIM.MOTIF_ROOF_EXT || {};
  Object.assign(ROOF_EXT, {
    shenyang:'#8e3a32', shenyangnan:'#a9b4bd', liaoyang:'#e2e0d6', anshan:'#5a6470',
    haicheng:'#8a7a62', yingkou:'#3f6f92', gaizhou:'#7d6a52', bayuquan:'#3a7fa0',
    wafangdian:'#6b7378', jinpu:'#8aa0ae', dalianbei:'#8d99a3'
  });

  /* ---------- 1. 沈阳站：奉天驿「辰野式」历史建筑 ----------
   * 东站房 1910 年启用，满铁建筑师太田毅、吉田宗太郎设计：两层红砖、绿穹顶、
   * 白色线脚，中央大穹顶设 21 个雕花圆窗。2013 年列为全国重点文保。
   * 注意：是日式辰野式，不是俄式。
   */
  MOTIF_EXT.shenyang = function (ctx) {
    const { bd, bl, bh, bx, fx, group, stMat, MAT, U, T } = ctx;
    const brick = stMat('#8e3a32', .84, .03), trim = stMat('#e6e0d2', .74, .06);
    const domeM = stMat('#3f6a55', .42, .32);   // 绿铜穹顶
    // 红砖主体
    U.box(group, bd + 2, bh * .92, bl * .96, bx, bh * .46, 0, brick);
    // 白色线脚（水平分层）
    for (let k = 1; k <= 3; k++)
      U.box(group, bd + 3, .38, bl * .97, bx, k * bh * .23, 0, trim);
    // 中央绿穹顶 + 鼓座
    const drum = new T.Mesh(new T.CylinderGeometry(bd * .30, bd * .32, 3.2, 14, 1), brick);
    drum.position.set(bx, bh + 1.5, 0); group.add(drum);
    const dome = new T.Mesh(new T.SphereGeometry(bd * .31, 18, 11, 0, Math.PI * 2, 0, Math.PI / 2), domeM);
    dome.scale.set(1, 1.15, 1); dome.position.set(bx, bh + 3.0, 0); group.add(dome);
    // 穹顶尖顶
    const fin = new T.Mesh(new T.ConeGeometry(.34, 2.2, 8), trim);
    fin.position.set(bx, bh + 3.0 + bd * .31 * 1.15 + 1.1, 0); group.add(fin);
    // 21 个雕花圆窗（沿穹顶鼓座一圈）
    for (let k = 0; k < 21; k++) {
      const a = k / 21 * Math.PI * 2;
      const w = new T.Mesh(new T.CircleGeometry(.52, 10), trim);
      w.position.set(bx + Math.cos(a) * bd * .315, bh + 1.6, Math.sin(a) * bd * .315);
      w.rotation.y = -a + Math.PI / 2; group.add(w);
    }
    // 两翼角楼
    [-1, 1].forEach(s => {
      U.box(group, bd * .5, bh * .95, bl * .16, bx, bh * .48, s * bl * .40, brick);
      const c = new T.Mesh(new T.ConeGeometry(2.6, 4.4, 6), domeM);
      c.position.set(bx, bh + 2.2, s * bl * .40); group.add(c);
    });
  };

  /* ---------- 2. 沈阳南站：「以水为设计元素」+ 飞檐翼角「工」字形 ----------
   * 国家铁路局原文：「建筑以水为设计元素，线条流畅，恢弘大气」。
   * 设计说明：整体呈「工」字形，银白色金属屋顶取古典「飞檐翼角」，叠层退檐。
   */
  MOTIF_EXT.shenyangnan = function (ctx) {
    const { bd, bl, bh, bx, fx, group, stMat, MAT, U, T } = ctx;
    const silver = stMat('#a9b4bd', .38, .42), pale = stMat('#d7dde1', .5, .26);
    // 「工」字形：中部大厅高、两端横翼外挑
    U.box(group, bd + 2, bh * 1.05, bl * .40, bx, bh * .52, 0, pale);
    [-1, 1].forEach(s => {
      U.box(group, bd + 6, bh * .78, bl * .24, bx, bh * .39, s * bl * .34, pale);
    });
    // 飞檐翼角：叠层退檐（四层，逐层外挑、逐层抬高）
    for (let k = 0; k < 4; k++) {
      const e = new T.Mesh(new T.BoxGeometry(bd + 10 - k * 2.4, .55, bl * .92 - k * 12), silver);
      e.position.set(bx, bh + 1.0 + k * 1.5, 0);
      e.rotation.x = (k % 2 ? 1 : -1) * .012;
      group.add(e);
    }
    // 翼角起翘（端部上翻）
    [-1, 1].forEach(s => {
      const up = new T.Mesh(new T.BoxGeometry(bd + 9, .42, bl * .10), silver);
      up.position.set(bx, bh + 5.4, s * bl * .44); up.rotation.x = -s * .22; group.add(up);
    });
    // 浅灰实墙 + 深窗洞（略带倾斜的立面）
    for (let k = -7; k <= 7; k++)
      U.box(group, .5, bh * .56, 1.5, fx - .2, bh * .40, k * bl / 15, stMat('#5a6672', .8, .08));
    // 屋盖网架暗示（露空钢构）
    for (let k = -4; k <= 4; k++)
      U.box(group, .28, .28, bl * .86, bx + k * 3.6, bh + 6.2, 0, MAT.steel);
  };

  /* ---------- 3. 辽阳站：辽代白塔（71m）为城市地标 ----------
   * 站址在白塔西约 0.8km（1898 年建站即如此）。
   * ⚠ 公开资料未查到「站房以白塔为设计理念」的表述，此处取白塔意象做视觉示意。
   */
  MOTIF_EXT.liaoyang = function (ctx) {
    const { bd, bl, bh, bx, fx, group, stMat, MAT, U, T } = ctx;
    const ivory = stMat('#e2e0d6', .82, .04), grey = stMat('#9aa0a2', .88, .03);
    // 素色站房（2012 年新站房无地域造型语汇，保持克制）
    U.box(group, bd + 1, bh * .84, bl * .94, bx, bh * .42, 0, ivory);
    U.box(group, bd + 6, .7, bl * .96, bx, bh * .86, 0, grey);
    // 白塔：八角十三层密檐（示意，塔高 71m 按视觉比例压缩）
    const towerX = fx - 6;
    const base = new T.Mesh(new T.CylinderGeometry(3.0, 3.6, 5.0, 8, 1), ivory);
    base.position.set(towerX, bh + 2.4, -bl * .34); group.add(base);
    for (let k = 0; k < 7; k++) {                    // 密檐层
      const r = 2.9 - k * .28;
      const e = new T.Mesh(new T.CylinderGeometry(r * 1.16, r, .72, 8, 1), grey);
      e.position.set(towerX, bh + 5.2 + k * 1.28, -bl * .34); group.add(e);
    }
    const spire = new T.Mesh(new T.ConeGeometry(.9, 3.4, 8), stMat('#b8a06a', .5, .4));
    spire.position.set(towerX, bh + 5.2 + 7 * 1.28 + 1.7, -bl * .34); group.add(spire);
    // 塔身券门
    U.box(group, .3, 2.0, 1.4, towerX + 3.05, bh + 3.4, -bl * .34, grey);
  };

  /* ---------- 4. 鞍山西站：鞍山「钢都」钢结构桁架 ----------
   * ⚠ 公开资料仅见「一切以旅客为中心」的功能性表述，未见钢铁意象的站房设计语汇。
   *   此处取城市钢铁工业属性做视觉示意（鞍钢为共和国钢铁长子）。
   */
  MOTIF_EXT.anshan = function (ctx) {
    const { bd, bl, bh, bx, fx, group, stMat, MAT, U, T } = ctx;
    const steel = stMat('#5a6470', .42, .55), rust = stMat('#8a5a3e', .68, .18);
    U.box(group, bd + 2, bh * .88, bl * .94, bx, bh * .44, 0, stMat('#c8ccce', .6, .2));
    // 外露钢桁架：三角桁架沿长边排开
    for (let k = -6; k <= 6; k++) {
      const z = k * bl / 13;
      U.box(group, .42, bh * .62, .42, fx - .5, bh * .50, z, steel);          // 竖杆
      [-1, 1].forEach(s => {
        const br = U.box(group, .34, .34, 3.4, fx - .5, bh * .78, z + s * 1.7, steel);
        br.rotation.x = s * .58;                                             // 斜腹杆
      });
    }
    // 屋面钢梁（横向，露明结构）
    for (let k = 0; k < 5; k++)
      U.box(group, bd + 8, .5, .5, bx, bh + 1.2 + k * .1, (k - 2) * bl * .18, steel);
    // 锈红钢水色带（鞍钢意象）
    U.box(group, .22, 1.1, bl * .90, fx - .3, bh * .26, 0, rust);
  };

  /* ---------- 5. 海城西站：海城古城墙 + 高跷民俗 ----------
   * ⚠ 公开资料未查到站房设计理念，此处取海城古城/高跷意象做视觉示意。
   */
  MOTIF_EXT.haicheng = function (ctx) {
    const { bd, bl, bh, bx, fx, group, stMat, MAT, U, T } = ctx;
    const wallM = stMat('#8a7a62', .92, .03), dark = stMat('#5e5244', .92, .02);
    const red = stMat('#a8402f', .7, .1);
    U.box(group, bd + 1, bh * .82, bl * .94, bx, bh * .41, 0, wallM);
    // 城垛（海城古城墙）
    for (let k = -8; k <= 8; k++)
      U.box(group, 1.1, 1.3, bl / 18, fx - .3, bh * .88, k * bl / 9, dark);
    U.box(group, bd + 5, 1.0, bl * .96, bx, bh * .90, 0, dark);
    // 高跷民俗：两根细高杆 + 红绸（立面装饰）
    [-1, 1].forEach(s => {
      U.box(group, .34, bh * 1.5, .34, fx - 1.0, bh * .75, s * bl * .22, red);
      U.box(group, .9, .5, 2.2, fx - 1.0, bh * 1.28, s * bl * .22, stMat('#d8b45a', .6, .2));
    });
  };

  /* ---------- 6. 营口东站：站前广场「海浪花 / 中国印」 ----------
   * 公开表述（站前广场综合体 2011 开工）：以「海浪花」「中国印」为设计主题。
   * 站房本体未见港口意象表述，故海浪母题落在广场与立面装饰带。
   */
  MOTIF_EXT.yingkou = function (ctx) {
    const { bd, bl, bh, bx, fx, group, stMat, MAT, U, T } = ctx;
    const sea = stMat('#3f6f92', .5, .22), foam = stMat('#d3e6ef', .42, .18);
    const seal = stMat('#9c3a30', .68, .12);
    U.box(group, bd + 1, bh * .86, bl * .94, bx, bh * .43, 0, stMat('#cdd5d9', .58, .2));
    // 海浪花：一排翻卷的浪头（螺旋卷曲的弧板）
    for (let k = -5; k <= 5; k++) {
      const curl = new T.Mesh(new T.TorusGeometry(1.35, .38, 8, 16, Math.PI * 1.35), sea);
      curl.rotation.y = -Math.PI / 2;
      curl.position.set(fx - .4, bh * .68 + (k % 2) * .55, k * bl / 11);
      group.add(curl);
    }
    // 浪脊白线
    U.box(group, .18, .22, bl * .9, fx - .2, bh * .40, 0, foam);
    // 中国印（方形印章，红色，广场正前）
    const sealBox = U.box(group, 3.2, 1.2, 3.2, bx - bd * .1, .9, -bl * .46, seal);
    sealBox.rotation.y = .18;
    // 港区吊机剪影（远处，示意营口港）
    for (let k = 0; k < 3; k++) {
      U.box(group, .5, 16, .5, -46 - k * 14, 8, -bl * .5 - k * 20, stMat('#7d8a92', .6, .3));
      U.box(group, 12, .5, .5, -52 - k * 14, 15.6, -bl * .5 - k * 20, stMat('#7d8a92', .6, .3));
    }
  };

  /* ---------- 7. 盖州西站：盖州古城 + 钟鼓楼 ----------
   * ⚠ 公开资料未查到站房设计理念；盖州钟鼓楼（明代）为城内地标，
   *   此处取古城楼意象做视觉示意。
   */
  MOTIF_EXT.gaizhou = function (ctx) {
    const { bd, bl, bh, bx, fx, group, stMat, MAT, U, T } = ctx;
    const brick = stMat('#7d6a52', .9, .04), tile = stMat('#5d6670', .82, .06);
    U.box(group, bd + 1, bh * .80, bl * .94, bx, bh * .40, 0, stMat('#cfcfc4', .78, .06));
    // 城台
    U.box(group, bd + 5, 2.2, bl * .30, bx, bh * .84, 0, brick);
    // 城楼（重檐 + 歇山）
    U.box(group, bd * .58, 3.0, bl * .20, bx, bh * .84 + 2.6, 0, brick);
    for (let k = 0; k < 2; k++) {
      const e = new T.Mesh(new T.BoxGeometry(bd * .72 - k * 2, .62, bl * .26 - k * 2.6), tile);
      e.position.set(bx, bh * .84 + 4.4 + k * 1.6, 0); group.add(e);
    }
    // 钟鼓楼券门
    const arch = new T.Mesh(new T.TorusGeometry(3.0, .46, 8, 18, Math.PI), brick);
    arch.rotation.y = -Math.PI / 2; arch.position.set(fx - .3, bh * .84, 0); group.add(arch);
  };

  /* ---------- 8. 鲅鱼圈站：海滨「海浪广场」+ 鲅鱼公主意象 ----------
   * 公开表述：站前广场中心为「海浪广场」（行走其上如踏波浪），广场设主题雕塑
   * （雕塑具体题材未披露）。鲅鱼公主雕塑在鲅鱼圈山海广场，不在站前。
   * ⚠ 故此处「鲅鱼公主」仅作城市文化意象的视觉示意，不冒充站房母题。
   */
  MOTIF_EXT.bayuquan = function (ctx) {
    const { bd, bl, bh, bx, fx, group, stMat, MAT, U, T } = ctx;
    const sea = stMat('#3a7fa0', .46, .24), shell = stMat('#e8f0f4', .38, .2);
    const pink = stMat('#c98a9b', .6, .12);
    U.box(group, bd + 1, bh * .84, bl * .94, bx, bh * .42, 0, stMat('#d6dee2', .56, .22));
    // 波浪形屋面（连续起伏，踏浪而行）
    for (let k = -5; k <= 5; k++) {
      const wv = new T.Mesh(new T.CylinderGeometry(1.9, 1.9, bl * .95, 12, 1, false, 0, Math.PI), sea);
      wv.rotation.x = Math.PI / 2; wv.rotation.z = Math.PI / 2;
      wv.position.set(bx, bh + 1.0, 0);
      wv.scale.set(1, 1, 1);
      if (k !== -5) continue;   // 只加一条主浪脊，其余用装饰
    }
    // 浪脊（真正建模：分段起伏）
    for (let k = -6; k <= 6; k++) {
      const h = bh + 1.4 + Math.sin(k * .9) * .9;
      U.box(group, bd + 4, .7, bl / 14, bx, h, k * bl / 13, sea);
    }
    // 贝壳/浪花装饰
    for (let k = -5; k <= 5; k++) {
      const s = new T.Mesh(new T.SphereGeometry(.85, 10, 7, 0, Math.PI * 2, 0, Math.PI / 2), shell);
      s.scale.set(1, .5, 1.3); s.position.set(fx - .6, bh * .78, k * bl / 11); group.add(s);
    }
    // 鲅鱼公主意象雕塑（广场前，抽象人鱼造型）
    const body = new T.Mesh(new T.ConeGeometry(1.1, 6.0, 8), pink);
    body.position.set(bx - bd * .2, 3.2, -bl * .48); group.add(body);
    const head = new T.Mesh(new T.SphereGeometry(1.0, 10, 8), pink);
    head.position.set(bx - bd * .2, 6.6, -bl * .48); group.add(head);
    const tail = new T.Mesh(new T.ConeGeometry(1.5, 3.2, 6), sea);
    tail.rotation.x = .9; tail.position.set(bx - bd * .2, 1.4, -bl * .48 - 1.2); group.add(tail);
  };

  /* ---------- 9. 瓦房店西站：全线唯一「下沉式站房」 ----------
   * 公开资料（中铁建工）：站房低于站台，与站台不直接连通，旅客经自动扶梯
   * 上行登车；站房东西通道从铁路路基下横穿；候车厅 970㎡ 三层高无柱；
   * 地源热泵采暖；外露直角做圆弧钝化处理。
   */
  MOTIF_EXT.wafangdian = function (ctx) {
    const { bd, bl, bh, bx, fx, group, stMat, MAT, U, T } = ctx;
    const conc = stMat('#9ba1a4', .9, .03), dark = stMat('#5f686e', .86, .04);
    // 下沉式：站房实体压到站台面以下（顶面低于站台），只露出屋面与上行扶梯口
    U.box(group, bd + 4, bh * .46, bl * .92, bx, -bh * .30, 0, conc);
    U.box(group, bd + 6, .6, bl * .94, bx, -bh * .05, 0, dark);   // 压顶檐
    // 上行扶梯 / 楼梯口（站房到站台的连接体）
    [-1, 1].forEach(s => {
      const ramp = U.box(group, 5.2, .5, 9.0, fx + 6.5, .9, s * bl * .18, MAT.steel);
      ramp.rotation.z = -.30;
      U.box(group, .28, 3.4, .28, fx + 4.0, 1.6, s * bl * .18, MAT.steel);
      U.box(group, .28, 3.4, .28, fx + 9.0, 1.6, s * bl * .18, MAT.steel);
    });
    // 路基下横穿通道口（洞门）
    const tunnel = new T.Mesh(new T.TorusGeometry(2.4, .38, 8, 16, Math.PI), dark);
    tunnel.rotation.y = -Math.PI / 2; tunnel.position.set(fx - .5, -1.2, 0); group.add(tunnel);
    // 圆弧钝化的边角（全线唯一的外露直角处理）
    [-1, 1].forEach(s => {
      const c = new T.Mesh(new T.CylinderGeometry(.55, .55, bh * .46, 10, 1), conc);
      c.position.set(bx + s * (bd / 2 + 1.8), -bh * .30, -bl * .46); group.add(c);
      const c2 = new T.Mesh(new T.CylinderGeometry(.55, .55, bh * .46, 10, 1), conc);
      c2.position.set(bx + s * (bd / 2 + 1.8), -bh * .30, bl * .46); group.add(c2);
    });
    // 地源热泵机组（站侧设备）
    for (let k = 0; k < 3; k++)
      U.box(group, 2.2, 1.6, 3.0, -bd * .9 - k * 4, .5, -bl * .3 + k * 5, dark);
  };

  /* ---------- 10. 金普站（原普湾站）：中轴对称平面布局 ----------
   * 公开表述：「站房设计采用中轴对称的平面布局形式，站台与站房平面一齐」；
   * 无柱雨棚。2021-05-31 由「普湾站」更名为「金普站」。
   */
  MOTIF_EXT.jinpu = function (ctx) {
    const { bd, bl, bh, bx, fx, group, stMat, MAT, U, T } = ctx;
    const pale = stMat('#8aa0ae', .5, .26), white = stMat('#dde5ea', .42, .2);
    // 中轴对称的体量（严格左右镜像）
    U.box(group, bd + 1, bh * .86, bl * .46, bx, bh * .43, 0, white);
    [-1, 1].forEach(s => {
      U.box(group, bd + 1, bh * .70, bl * .22, bx, bh * .35, s * bl * .32, white);
    });
    // 中轴门廊（对称的中心高起）
    U.box(group, bd + 4, bh * 1.10, bl * .16, bx, bh * .55, 0, pale);
    U.box(group, bd + 7, .8, bl * .18, bx, bh * 1.12, 0, pale);
    // 严格对称的柱列
    for (let k = 1; k <= 6; k++)
      [-1, 1].forEach(s =>
        U.box(group, .52, bh * .80, .52, fx - .4, bh * .40, s * k * bl / 14, pale));
    // 无柱雨棚（大跨，站台上方）
    U.box(group, 13.5, .3, bl * .96, 7.2, 6.8, 0, MAT.roof);
  };

  /* ---------- 11. 大连北站：「一块被海水雕琢的巨石」 ----------
   * 同济大学建筑设计研究院方案：创意源为「一块被海水雕琢的巨石」；
   * 巨石舒展方正、东西延展，中央被海水雕琢出弧形空间；站台雨棚取「波浪」造型；
   * 横跨铁路 292m、顺铁路 168m、总高 33m；屋面银灰镀铝锌钢板。
   */
  MOTIF_EXT.dalianbei = function (ctx) {
    const { bd, bl, bh, bx, fx, group, stMat, MAT, U, T } = ctx;
    const rock = stMat('#8d99a3', .74, .10), silver = stMat('#c3ccd2', .4, .38);
    const wave = stMat('#7f9aab', .52, .26);
    // 巨石主体（方正、舒展，占满体量）
    U.box(group, bd + 8, bh * 1.02, bl * .98, bx, bh * .51, 0, rock);
    // 中央被海水「雕琢」出的弧形空间（掏空的弧面）
    const carve = new T.Mesh(new T.CylinderGeometry(bd * .52, bd * .52, bl * .40, 20, 1, false, 0, Math.PI), silver);
    carve.rotation.x = Math.PI / 2; carve.rotation.z = Math.PI / 2;
    carve.position.set(fx - 1.2, bh * .52, 0); group.add(carve);
    // 波浪造型雨棚（东西向延展的连续波形）
    for (let k = -8; k <= 7; k++) {
      const a = k * .42;
      const seg = U.box(group, bd + 14, .45, bl / 16, bx - 2, bh + 3.4 + Math.sin(a) * 1.5, k * bl / 16, wave);
      seg.rotation.x = Math.cos(a) * .10;
    }
    // 银灰镀铝锌钢板屋面分缝
    for (let k = -7; k <= 7; k++)
      U.box(group, bd + 9, .22, .34, bx, bh + 1.4, k * bl / 15, silver);
    // 巨石顶面的斜切（海水冲刷感）
    const bevel = new T.Mesh(new T.BoxGeometry(bd + 10, .5, bl * .30), silver);
    bevel.position.set(bx, bh + 1.9, bl * .40); bevel.rotation.x = -.10; group.add(bevel);
  };

  /* ---------- 站表 ----------
   * 里程以大连北为 0 反算（维基线路里程标口径），本线行驶方向沈阳 → 大连北，
   * 故统一 K 标：沈阳 0 → 大连北 378（用 totalKm - 原里程标 得到）。
   * 站台/股道数、站房面积取公开资料。
   */
  const STATIONS = [
    { name:'沈阳', motif:'shenyang', km:0, plat:9, tracks:19, kind:'terminal',
      style:'高速场 1–9 站台 · 特等站 · 东站房为 1910 年奉天驿「辰野式」红砖绿穹顶 · 全国重点文保',
      terrain:'辽河平原 · 沈阳和平区', approx:false },
    { name:'沈阳南', motif:'shenyangnan', km:14, plat:12, tracks:26, kind:'hub',
      style:'12台26线 · 25.42万㎡ ·「以水为设计元素」飞檐翼角 ·「工」字形平面 · 2015-09-01 开办客运',
      terrain:'浑河南岸 · 沈阳浑南', approx:false },
    { name:'辽阳', motif:'liaoyang', km:65, plat:2, tracks:4, kind:'major',
      style:'高速场 2 岛式站台/4 到发线 · 一站 · 站址在白塔西约 0.8km · 站房 7497㎡',
      terrain:'辽河平原 · 辽阳白塔区', approx:false },
    { name:'鞍山西', motif:'anshan', km:95, plat:3, tracks:7, kind:'major',
      style:'3台7线 · 站房 14235㎡ · 无柱雨棚 33180㎡ · 钢都工业城市',
      terrain:'千山北麓 · 鞍山铁西', approx:false },
    { name:'海城西', motif:'haicheng', km:134, plat:2, tracks:4, kind:'small',
      style:'2台4线 · 站房 3184㎡ · 候车室 1094㎡ · 主体高 15.3m',
      terrain:'辽河平原 · 海城东四', approx:false },
    { name:'营口东', motif:'yingkou', km:172, plat:2, tracks:4, kind:'major',
      style:'2台4线 · 站房 5181.82㎡ · 站前广场「海浪花 / 中国印」主题 · 盘营高铁接轨',
      terrain:'辽河入海口 · 营口老边', approx:false },
    { name:'盖州西', motif:'gaizhou', km:200, plat:2, tracks:4, kind:'small',
      style:'2台4线 · 站房 3196.59㎡ · 盖州古城/钟鼓楼文化',
      terrain:'辽东湾东岸 · 盖州团山', approx:false },
    { name:'鲅鱼圈', motif:'bayuquan', km:229, plat:2, tracks:4, kind:'major',
      style:'2台4线 · 站房 5254㎡ · 站前「海浪广场」如踏波浪 · 坐东向西 · 无柱雨棚',
      terrain:'辽东湾海滨 · 营口鲅鱼圈', approx:false },
    { name:'瓦房店西', motif:'wafangdian', km:300, plat:2, tracks:4, kind:'small',
      style:'2台4线 · 全线唯一下沉式站房（低于站台，扶梯上行）· 候车厅 970㎡ 无柱',
      terrain:'辽东半岛丘陵 · 瓦房店老虎屯', approx:false },
    { name:'金普', motif:'jinpu', km:337, plat:2, tracks:4, kind:'small',
      style:'2台4线 · 原「普湾站」2021-05-31 更名 · 中轴对称平面布局 · 站台 450m',
      terrain:'金州湾东岸 · 大连金普新区', approx:false },
    { name:'大连北', motif:'dalianbei', km:378, plat:10, tracks:20, kind:'terminal',
      style:'10台20线 · 6.85万㎡ ·「一块被海水雕琢的巨石」· 波浪雨棚 · 横跨铁路 292m 总高 33m',
      terrain:'辽东半岛南端 · 大连甘井子', approx:false }
  ];

  /* ---------- 地貌分区：辽河平原 → 辽东半岛丘陵 → 渤海湾海岸 ---------- */
  const BIOMES = [
    { from:0,   to:65,  id:'liaohe',  name:'辽河平原 · 城市带',
      ground:'#82975e', field:['#a8ab5f','#bdb069','#8d9c56','#c6ba79'],
      leaf:['#477639','#5a8840','#3b6833'], mountain:'#788c81', sky:'#8fbde1',
      treeDensity:0.95, houseDensity:1.5, hill:0.05, water:0.3 },
    { from:65,  to:172, id:'liaodong', name:'辽东平原 · 稻田与果园',
      ground:'#7d9259', field:['#a3a860','#b8ad6c','#889a54','#c2b578'],
      leaf:['#447138','#558240','#386333'], mountain:'#74897c', sky:'#90bde0',
      treeDensity:1.05, houseDensity:1.1, hill:0.25, water:0.45 },
    { from:172, to:300, id:'peninsula', name:'辽东半岛丘陵 · 苹果园与海岸',
      ground:'#6f8757', field:['#95a058','#aa9f66','#7b8f50','#b7a974'],
      leaf:['#3f6b35','#507a3c','#33602f'], mountain:'#6b8276', sky:'#8fbee2',
      treeDensity:1.35, houseDensity:0.85, hill:1.05, water:0.7 },
    { from:300, to:378, id:'bohai',   name:'渤海湾海岸 · 港城',
      ground:'#74867c', field:['#93a064','#a6ab70','#7b9159','#b3b77d'],
      leaf:['#3f7038','#51803f','#356633'], mountain:'#68807a', sky:'#94c4e6',
      treeDensity:1.0, houseDensity:1.7, hill:0.55, water:1.0, frost:0.55, snow:0.25 }
  ];

  /* ---------- 地标（桥 / 隧 / 城市） ---------- */
  const LANDMARKS = [
    { kind:'cableBridge', name:'文官屯特大桥', km:3, length:190,
      note:'60+100+60m 最大跨度连续梁 · 以 18° 小角度跨京哈线 · 进出沈阳北列车均经此桥（示意）', approx:true },
    { kind:'river', name:'马总屯特大桥 · 跨浑河', km:10, length:210,
      note:'上跨浑河 · 全线控制性工程 · 浑河段 23 孔（示意）', approx:true },
    { kind:'city', name:'沈阳南 · 城市天际线', km:18, length:230,
      note:'浑南新区 · 京哈高铁与沈丹高铁交汇（示意）', approx:true },
    { kind:'bridge', name:'鞍山 · 千山北麓高架', km:100, length:200,
      note:'辽东平原高架段（示意）', approx:true },
    { kind:'river', name:'辽河入海口特大桥', km:168, length:240,
      note:'辽河入海口与滨海湿地（示意）', approx:true },
    { kind:'tunnel', name:'九里庄隧道', km:352, length:200,
      note:'全长 4340m · 全线最长隧道 · 最大埋深 248m · 喇叭口变断面缓冲式洞门国内首例（长度真实，位置示意）', approx:true },
    /* 普兰店海湾特大桥：由东往西落在大连北—金普之间 */
    { kind:'cableBridge', name:'普兰店海湾特大桥', km:360, length:330, limit:250,
      note:'全长 4.96km · 跨海段海面宽 3.35km · 18 孔×56m 简支箱梁 · 139 孔梁/140 墩台 · 桥宽 13.4m · 哈大高铁全线唯一跨海特大桥', approx:true },
    { kind:'city', name:'大连 · 港城天际线', km:374, length:250,
      note:'东港商务区 / 中山广场欧式街区（示意）', approx:true }
  ];

  /* ---------- 区段 ---------- */
  const SEGMENTS = [
    { id:'shenyang', name:'沈阳枢纽', from:0,   to:14,  opened:'2012-12-01',
      note:'沈阳—沈阳南 14km · 沈阳—沈阳南间为三线 · 沈阳站高速场 1–9 站台' },
    { id:'liaonan',  name:'辽南平原段', from:14,  to:172, opened:'2012-12-01',
      note:'沈阳南—营口东 158km · 辽河平原 · 盘营高铁于营口东接轨' },
    { id:'peninsula', name:'辽东半岛段', from:172, to:337, opened:'2012-12-01',
      note:'营口东—金普 165km · 渤海湾东岸 · 瓦房店西下沉式站房 · 苹果园丘陵' },
    { id:'bohai',    name:'大连枢纽段', from:337, to:378, opened:'2012-12-01',
      note:'金普—大连北 41km · 普兰店海湾特大桥 4.96km · 九里庄隧道 4340m' }
  ];

  /* ---------- 车次（号段 G80xx 为沈大管内本线） ----------
   * 车型准入（fleet.js 白名单 LINE_TRAIN_ALLOW.shenda）：
   *   沈大高铁 = 哈大高铁沈阳—大连段，310 km/h，**不设 350 km/h 区段**，
   *   故不允许任何复兴号（CR400 族，ATP 350）；只准入 CRH380B 平台
   *   （CRH380BL 16 辆长编 / CRH380BG 8 辆高寒），即「CRH380BG 系列」。
   *   用户口径「沈大高铁只允许 CRH380BG 系列出现，未来还要接入，先留着空」：
   *   本线车次一律取 CRH380BG（CRH380B 平台的 8 辆耐高寒短编），
   *   其余的复兴号车型由 fleet.js 白名单硬性挡掉；后续接入新车型只需改白名单。
   */
  const SERVICES = [
    { id:'G8041', name:'G8041 · 各站停车', kind:'local', defaultTrain:'crh380bg',
      stops:null,
      note:'CRH380BG 和谐号耐高寒 8 辆短编担当 · 11 站逐站办理客运 · ATP 310' },
    { id:'G8001', name:'G8001 · 大站快车', kind:'semi', defaultTrain:'crh380bg',
      stops:['沈阳','沈阳南','辽阳','鞍山西','营口东','鲅鱼圈','瓦房店西','大连北'],
      note:'CRH380BG 和谐号耐高寒担当 · 停 8 站 · 沈阳—大连最快约 2 小时 11 分' },
    { id:'G8055', name:'G8055 · 直达', kind:'express', defaultTrain:'crh380bg',
      stops:['沈阳','大连北'],
      note:'CRH380BG 和谐号耐高寒担当 · 仅停起终点 · 站距短、加减速循环频繁' }
  ];

  SIM.registerLine({
    id: 'shenda',
    name: '沈大高铁',
    sub: '沈阳 → 大连北',
    code: 'SND',
    enabled: true,
    totalKm: 378,
    startKm: 0,
    direction: '下行 · 沈阳 → 大连北',
    trainNo: 'G8041',
    trainType: 'CRH380BL · 16 辆高寒长编',
    theme: { accent:'#2f6f9e', gold:'#f2bf4b', cyan:'#61d6e6' },
    spec: {
      maxSpeed: 310,
      control: 'CTCS-3 · 四显示自动闭塞',
      track: 'CRTSⅠ 型板式无砟轨道（防开裂双向预应力，高寒型）',
      trainNo: 'G8041',
      train: 'CRH380BL · ATP 310（10 款车型可切换 · 仅 CRH380B 平台准入）',
      /* 车型准入说明：沈大全线 ATP 310，不设 350 km/h 区段，
       * 复兴号（CR400 族）在本线**不准入**；白名单见 fleet.js LINE_TRAIN_ALLOW.shenda。 */
      trainAllow: 'CRH380B 平台（CRH380BL / CRH380BG）· 不准入复兴号',
      deicingNote: '道岔融雪装置已启动 · 接触网除冰限速 200 km/h · 渤海湾海风监测',
      temperature: [
        { from:0,   to:172, t:-14 },
        { from:172, to:378, t:-9  }
      ]
    },
    stations: STATIONS,
    biomes: BIOMES,
    landmarks: LANDMARKS,
    segments: SEGMENTS,
    services: SERVICES,
    /* 全线 ATP 310（商业运营 300），不分区段 */
    atpSegments: [
      { from:0, to:378, atp:310, name:'全线' }
    ],
    /* 高寒线：大雪高频 */
    weatherPool: [['snow', .38], ['storm', .06], ['thunder', .06], ['clear', .50]],
    junctions: [
      { km:14,  name:'沈阳南', lines:['沈大高铁','沈丹高铁','京哈高铁'],
        note:'沈阳南站 2015-09-01 随沈丹高铁开办客运；哈大正线 2014-10-15 转入。' },
      { km:172, name:'营口东', lines:['沈大高铁','盘营高铁'],
        note:'盘营高铁（盘锦北—营口东 89.314km）在此接轨。' }
    ],
    signals: {
      home: ['黄','绿','红','黄','月白'],
      block: ['绿','红','黄'],
      text: { G:'绿灯 · 前方≥3闭塞分区空闲', GY:'绿黄灯 · 前方2分区空闲', Y:'黄灯 · 前方1分区空闲', R:'红灯 · 禁止越过' }
    }
  });
})(window);
