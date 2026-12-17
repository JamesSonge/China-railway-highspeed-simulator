/* ==========================================================================
 * train.js — 动车组 3D 模型（三种头型 / 多种编组 / 客室内饰）
 * --------------------------------------------------------------------------
 * 车头按用户提供的 CRH380BL 站台照片与复兴号照片重绘：
 *   · 鼻锥收成一个完整封闭的子弹头：车顶 S 形下滑、腹板向上收、鼻尖
 *     收成一个小圆尖（几何自带前后封口），**不再外露车钩整流罩 / 车钩罩**；
 *   · 黑色前风挡是车头上部一片橄榄形玻璃（带点阵），下半部保持车身本色；
 *     CRH380B/L 保留风挡点阵与「和谐号」车头蓝带箭头；
 *   · 三种头型：af 飞龙长流线 / bf 金凤凰 / h380 和谐号圆钝海豚头。
 * 涂装：CR400AF 单红直带、AF-Z 三色波浪飘带、BF 金凤凰带、
 *       CRH380A/L 与 380B/L 白底蓝带 + 车头蓝色箭头。
 * 编组：8 辆 / 16 辆贯通长编 / 8+8 重联（中间两个车头脸相对）。
 * ========================================================================== */
(function (global) {
  const SIM = global.SIM = global.SIM || {};
  const T = global.THREE, U = SIM.U;
  const clamp = U.clamp;

  const C = { NOSE:13.6, CAR:25.0, HALF_W:1.68, ROOF:4.03, BELLY:.46,
              DOOR_H:2.05, WHEEL_R:.43 };
  SIM.TRAIN_CONST = C;

  /* ---------- 三种头型曲线 ----------
   * 三组曲线都在 t=0 处收到一个很小的截面（w≈.05、高度≈.3），
   * 由 shellGeometry 的封口三角形补成圆尖，形成完整的子弹头，
   * 不再需要另外套一个车钩整流罩。
   */
  /* ---------- 车头族（按真车头型分别建曲线） ----------
   * 每条曲线都是 t=0（鼻尖）→ t=1（车体断面）的采样点：
   *   w(t)    半宽 m，收到 .02~.5（越小越尖）
   *   roof(t) 车顶高 m，从 1.4~2.4 抬到 4.03
   *   belly(t) 车底高 m，从 1.3~1.6 落到 .46
   *   ws      前风挡：z0/z1 沿车长位置，thMid/thEnd 中段与端部倾角
   * 关键差异在「鼻端截面有多大、抬得多高、收得多快」——
   * 火箭头（h380a）鼻尖极窄极低、13~15 m 才收到车体；
   * 方头（h1）鼻端就有 .5 m 宽、2.4 m 高，8 m 内收完；
   * 智能动车（afz）比 AF 更饱满，鼻端 .14 m 宽、1.78 m 高，风挡更大更斜。
   */
  const HEADS = {
    /* CR400AF 系：飞龙，尖锐低伏 */
    af: {
      nose:13.6,
      w:[[0,.03],[.04,.20],[.10,.52],[.22,.92],[.40,1.24],[.58,1.45],[.78,1.61],[1,1.68]],
      roof:[[0,1.56],[.04,1.66],[.10,1.90],[.22,2.34],[.40,2.92],[.58,3.46],[.78,3.87],[1,4.03]],
      belly:[[0,1.36],[.04,1.26],[.10,1.10],[.22,.96],[.40,.82],[.58,.66],[.78,.54],[1,.46]],
      ws:{ z0:4.2, z1:13.0, thMid:.55, thEnd:1.30 }
    },
    /* CR400AF-Z / 全系智能动车（-Z / -S / -GZ / -GS）：瑞龙智行
     * 比 AF 更圆润饱满：鼻端更宽更高、鼻锥略短，风挡是一整片更大的曲面 */
    afz: {
      nose:13.0,
      w:[[0,.14],[.04,.34],[.10,.63],[.22,.99],[.40,1.28],[.58,1.47],[.78,1.62],[1,1.68]],
      roof:[[0,1.78],[.04,1.89],[.10,2.10],[.22,2.48],[.40,3.01],[.58,3.50],[.78,3.88],[1,4.03]],
      belly:[[0,1.42],[.04,1.32],[.10,1.16],[.22,1.00],[.40,.84],[.58,.67],[.78,.55],[1,.46]],
      ws:{ z0:3.4, z1:12.4, thMid:.62, thEnd:1.34 }
    },
    /* CR400BF 系：金凤凰，上翘圆鼻 */
    bf: {
      nose:12.4,
      w:[[0,.03],[.04,.22],[.10,.56],[.22,.96],[.40,1.28],[.58,1.47],[.78,1.62],[1,1.68]],
      roof:[[0,1.66],[.04,1.76],[.10,2.00],[.22,2.46],[.40,3.02],[.58,3.54],[.78,3.90],[1,4.03]],
      belly:[[0,1.46],[.04,1.34],[.10,1.18],[.22,1.02],[.40,.86],[.58,.68],[.78,.55],[1,.46]],
      ws:{ z0:3.9, z1:11.9, thMid:.53, thEnd:1.28 }
    },
    /* CR400BF-Z / BF-S / BF-GZ / BF-GS：长客·唐山智能动车（BF-S 参考图）
     * 金凤凰平台的智能版——鼻锥比普通 BF 更长更饱满，车顶弧线一路顺下来，
     * 不是 AF-Z 那种尖头；风挡整片更大，与车顶过渡几乎无折角。 */
    bfz: {
      nose:12.2,
      w:[[0,.18],[.04,.40],[.10,.68],[.22,1.02],[.40,1.30],[.58,1.48],[.78,1.62],[1,1.68]],
      roof:[[0,1.88],[.04,1.98],[.10,2.18],[.22,2.54],[.40,3.06],[.58,3.54],[.78,3.90],[1,4.03]],
      belly:[[0,1.48],[.04,1.36],[.10,1.20],[.22,1.02],[.40,.86],[.58,.68],[.78,.55],[1,.46]],
      ws:{ z0:3.2, z1:11.6, thMid:.60, thEnd:1.32 }
    },
    /* CRH380A / AL：火箭头。图里那台最长的尖鼻——鼻端极窄极低，
     * 15 m 才收到车体断面，风挡窄而后倾 */
    h380a: {
      nose:15.2,
      w:[[0,.02],[.03,.10],[.08,.34],[.18,.72],[.34,1.10],[.54,1.38],[.76,1.58],[1,1.68]],
      roof:[[0,1.42],[.03,1.50],[.08,1.68],[.18,1.98],[.34,2.52],[.54,3.20],[.76,3.80],[1,4.03]],
      belly:[[0,1.32],[.03,1.24],[.08,1.10],[.18,.98],[.34,.84],[.54,.68],[.76,.55],[1,.46]],
      ws:{ z0:3.6, z1:13.4, thMid:.42, thEnd:1.10 }
    },
    /* CRH380B / BL / BG、CRH3C：海豚头，短而圆钝 */
    h380b: {
      nose:11.2,
      w:[[0,.16],[.05,.42],[.13,.78],[.26,1.10],[.42,1.34],[.60,1.50],[.80,1.62],[1,1.68]],
      roof:[[0,1.86],[.05,1.96],[.13,2.20],[.26,2.62],[.42,3.10],[.60,3.56],[.80,3.92],[1,4.03]],
      belly:[[0,1.54],[.05,1.42],[.13,1.26],[.26,1.08],[.42,.88],[.60,.70],[.80,.56],[1,.46]],
      ws:{ z0:2.8, z1:10.4, thMid:.56, thEnd:1.30 }
    },
    /* CRH380D：Zefiro 长流线，比海豚长、比火箭头圆 */
    h380d: {
      nose:14.2,
      w:[[0,.06],[.04,.22],[.10,.52],[.20,.88],[.36,1.22],[.56,1.44],[.78,1.60],[1,1.68]],
      roof:[[0,1.52],[.04,1.62],[.10,1.82],[.20,2.18],[.36,2.78],[.56,3.36],[.78,3.78],[1,4.03]],
      belly:[[0,1.38],[.04,1.28],[.10,1.12],[.20,.98],[.36,.82],[.56,.66],[.78,.54],[1,.46]],
      ws:{ z0:3.8, z1:12.0, thMid:.50, thEnd:1.22 }
    },
    /* CRH2 系（2A/2B/2C/2E）：扁平鸭嘴。鼻端不算窄，但车底抬得高（1.62），
     * 前脸像被削平的一块，风挡又宽又立 */
    h2: {
      nose:11.6,
      w:[[0,.10],[.05,.38],[.12,.72],[.24,1.02],[.40,1.28],[.58,1.48],[.78,1.62],[1,1.68]],
      roof:[[0,1.62],[.05,1.74],[.12,2.04],[.24,2.48],[.40,3.02],[.58,3.52],[.78,3.90],[1,4.03]],
      belly:[[0,1.62],[.05,1.54],[.12,1.40],[.24,1.18],[.40,.96],[.58,.74],[.78,.57],[1,.46]],
      ws:{ z0:3.0, z1:10.6, thMid:.60, thEnd:1.32 }
    },
    /* CRH2C：CRH2 平台的提速型，鼻锥比 2A/2B 拉长到 12.6 m、鼻端更窄更低，
     * 侧面看车顶线一笔顺到鼻尖（参考图 3 的侧视） */
    h2c: {
      nose:12.6,
      w:[[0,.06],[.05,.28],[.12,.62],[.24,.98],[.40,1.26],[.58,1.47],[.78,1.62],[1,1.68]],
      roof:[[0,1.52],[.05,1.64],[.12,1.96],[.24,2.42],[.40,2.98],[.58,3.50],[.78,3.90],[1,4.03]],
      belly:[[0,1.56],[.05,1.50],[.12,1.36],[.24,1.16],[.40,.94],[.58,.73],[.78,.57],[1,.46]],
      ws:{ z0:3.2, z1:11.4, thMid:.58, thEnd:1.32 }
    },
    /* CRH3A（CJ1 平台）：短圆头，城际用 */
    h3a: {
      nose:9.6,
      w:[[0,.22],[.06,.48],[.15,.80],[.28,1.08],[.44,1.32],[.62,1.50],[.80,1.62],[1,1.68]],
      roof:[[0,2.00],[.06,2.10],[.15,2.30],[.28,2.66],[.44,3.12],[.62,3.56],[.80,3.92],[1,4.03]],
      belly:[[0,1.60],[.06,1.48],[.15,1.30],[.28,1.10],[.44,.90],[.62,.71],[.80,.56],[1,.46]],
      ws:{ z0:2.4, z1:9.0, thMid:.60, thEnd:1.30 }
    },
    /* CRH1（Regina 平台）：方头。鼻端宽 .52、高 2.42，8 m 内就收完，
     * 几乎是个倒角盒子——这是它和不锈钢车体一起最好认的地方 */
    h1: {
      nose:8.4,
      w:[[0,.52],[.06,.72],[.16,.96],[.30,1.16],[.46,1.34],[.64,1.50],[.82,1.62],[1,1.68]],
      roof:[[0,2.42],[.06,2.50],[.16,2.66],[.30,2.92],[.46,3.24],[.64,3.58],[.82,3.90],[1,4.03]],
      belly:[[0,1.56],[.06,1.46],[.16,1.30],[.30,1.12],[.46,.92],[.64,.72],[.82,.56],[1,.46]],
      ws:{ z0:1.8, z1:7.8, thMid:.50, thEnd:1.24 }
    },
    /* CR300BF「蓝暖男」：介于 AF 与 BF 之间的饱满圆鼻 */
    cr300bf: {
      nose:12.6,
      w:[[0,.12],[.05,.36],[.12,.68],[.24,1.00],[.40,1.28],[.58,1.47],[.78,1.62],[1,1.68]],
      roof:[[0,1.80],[.05,1.90],[.12,2.12],[.24,2.52],[.40,3.04],[.58,3.52],[.78,3.88],[1,4.03]],
      belly:[[0,1.48],[.05,1.38],[.12,1.20],[.24,1.02],[.40,.86],[.58,.68],[.78,.55],[1,.46]],
      ws:{ z0:3.2, z1:11.6, thMid:.58, thEnd:1.30 }
    },
    /* CRH5A（阿尔斯通 Pendolino）：钝而高的圆鼻，鼻端宽 .44、8~10 m 就收完，
     * 车底抬得最高（1.52）——和 CRH380B 的"低伏海豚头"是两种气质 */
    h5: {
      nose:9.8,
      w:[[0,.44],[.06,.62],[.15,.88],[.28,1.10],[.44,1.30],[.62,1.48],[.80,1.61],[1,1.68]],
      roof:[[0,2.02],[.06,2.12],[.15,2.32],[.28,2.66],[.44,3.10],[.62,3.54],[.80,3.90],[1,4.03]],
      belly:[[0,1.52],[.06,1.44],[.15,1.30],[.28,1.12],[.44,.92],[.62,.72],[.80,.56],[1,.46]],
      ws:{ z0:2.2, z1:8.6, thMid:.52, thEnd:1.26 }
    },
    /* CRH380CL：380B 平台 16 辆长编，头型比 380BL 更饱满、鼻锥略长，
     * 顶线过渡更平缓（远看是"长鼻子海豚"，不是 380BL 的圆钝短头） */
    h380cl: {
      nose:12.2,
      w:[[0,.10],[.05,.32],[.12,.66],[.24,.98],[.40,1.26],[.58,1.46],[.78,1.61],[1,1.68]],
      roof:[[0,1.72],[.05,1.84],[.12,2.08],[.24,2.50],[.40,3.02],[.58,3.50],[.78,3.88],[1,4.03]],
      belly:[[0,1.54],[.05,1.46],[.12,1.30],[.24,1.10],[.40,.90],[.58,.71],[.78,.56],[1,.46]],
      ws:{ z0:2.8, z1:10.8, thMid:.56, thEnd:1.30 }
    },
    /* CRH6A（城际专用）：短、宽、扁的"公交头"，鼻锥 8.6 m 内收完，
     * 鼻端宽 .38、车顶压到 1.92，前脸几乎是直立的 */
    h6: {
      nose:8.6,
      w:[[0,.38],[.06,.60],[.16,.86],[.30,1.10],[.46,1.31],[.64,1.49],[.82,1.62],[1,1.68]],
      roof:[[0,1.92],[.06,2.02],[.16,2.22],[.30,2.58],[.46,3.04],[.64,3.50],[.82,3.88],[1,4.03]],
      belly:[[0,1.58],[.06,1.50],[.16,1.34],[.30,1.14],[.46,.94],[.64,.73],[.82,.57],[1,.46]],
      ws:{ z0:2.0,z1:8.0, thMid:.58, thEnd:1.28 }
    }
  };
  /* 兼容旧 key：h380 曾覆盖全部和谐号，现在指向火箭头 */
  HEADS.h380 = HEADS.h380a;

  const LIVERIES = {
    af:    { name:'CR400AF 飞龙', body:'#dbe2e8', roof:'#aeb9c2', skirt:'#4d5660',
             glass:'#0b1119', stripe:'#c8102e', second:'#c8102e', gold:'#c8102e',
             rim:'#252c34', brand:'#141a20', brandText:'复兴号', band:'straight', dots:false },
    afz:   { name:'CR400AF-Z 瑞龙智行', body:'#dde4ea', roof:'#b0bbc4', skirt:'#4d5660',
             glass:'#0b1119', stripe:'#cf1322', second:'#8d1428', gold:'#f0c020',
             rim:'#252c34', brand:'#e0b42a', brandText:'复兴号', band:'wave', dots:false },
    bf:    { name:'CR400BF 金凤凰', body:'#e2e7ec', roof:'#b3bdc6', skirt:'#4f5861',
             glass:'#0a1119', stripe:'#d4a72c', second:'#8c6a1e', gold:'#f0cf6a',
             rim:'#2b3038', brand:'#c39a2c', brandText:'复兴号', band:'phoenix', dots:false },
    h380a: { name:'CRH380AL 蓝带', body:'#f2f4f6', roof:'#c3cbd2', skirt:'#5b6671',
             glass:'#0b121b', stripe:'#1b5eb8', second:'#123f83', gold:'#1b5eb8',
             rim:'#3a4753', brand:'#1c2a38', brandText:'和谐号', band:'blue', dots:true },
    h380b: { name:'CRH380BL 蓝箭', body:'#f3f5f7', roof:'#c5cdd4', skirt:'#5b6671',
             glass:'#0b121b', stripe:'#1c5fc0', second:'#12408a', gold:'#1c5fc0',
             rim:'#3a4753', brand:'#1c2a38', brandText:'和谐号', band:'blueArrow', dots:true },
    /* 250 档 / 310 档补充涂装：与 380 系区分，车体略偏冷灰、色带更细 */
    crh2:  { name:'CRH2 蓝带', body:'#eef1f3', roof:'#c0c8cf', skirt:'#5a646e',
             glass:'#0b121b', stripe:'#1a56ab', second:'#123c7b', gold:'#1a56ab',
             rim:'#3a4753', brand:'#1c2a38', brandText:'和谐号', band:'blue', dots:true },
    crh1:  { name:'CRH1 藏青带', body:'#e6eaee', roof:'#b6c0c8', skirt:'#525c66',
             glass:'#0b121b', stripe:'#16457f', second:'#0f2f59', gold:'#16457f',
             rim:'#343f4a', brand:'#1c2a38', brandText:'和谐号', band:'straight', dots:true },
    crh3:  { name:'CRH3 湖蓝带', body:'#f4f6f8', roof:'#c4ccd3', skirt:'#5b6671',
             glass:'#0b121b', stripe:'#2a63b0', second:'#1a4279', gold:'#2a63b0',
             rim:'#3a4753', brand:'#1c2a38', brandText:'和谐号', band:'blue', dots:true },
    bfz:   { name:'CR400BF-S 智能 · 红橙飘带', body:'#e3e9ee', roof:'#b0bcc7', skirt:'#4f5861',
             glass:'#0a1119', stripe:'#cf3a26', second:'#dc7c28', gold:'#f0c040',
             rim:'#2b3038', brand:'#c39a2c', brandText:'复兴号', band:'phoenix', dots:false },
    cr300bf: { name:'CR300BF 蓝暖男', body:'#cbd9e6', roof:'#a3b7c9', skirt:'#3f5062',
             glass:'#0a1219', stripe:'#e2a83c', second:'#26608f', gold:'#f4cf74',
             rim:'#2a3440', brand:'#1b4c7e', brandText:'复兴号', band:'wave', dots:false },
    crh380d: { name:'CRH380D 靛蓝箭', body:'#f2f4f7', roof:'#c2cad2', skirt:'#586372',
             glass:'#0b121b', stripe:'#1f57a8', second:'#143b74', gold:'#1f57a8',
             rim:'#3a4753', brand:'#1c2a38', brandText:'和谐号', band:'blueArrow', dots:true },
    /* CRH5A：白车体 + 一条较宽的湖蓝腰带，车头正面有一条横向蓝带收口 */
    crh5:  { name:'CRH5A 湖蓝阔带', body:'#eef1f4', roof:'#bfc7cf', skirt:'#59636d',
             glass:'#0b121b', stripe:'#2f6fb5', second:'#1d4c86', gold:'#2f6fb5',
             rim:'#37424d', brand:'#1c2a38', brandText:'和谐号', band:'straight', dots:true },
    /* CRH380CL：与 380BL 同平台，蓝带更细、车身更白，车头收口带偏浅 */
    h380cl:{ name:'CRH380CL 细蓝箭', body:'#f6f8fa', roof:'#c9d0d7', skirt:'#5d6873',
             glass:'#0b121b', stripe:'#2a66c4', second:'#17458c', gold:'#2a66c4',
             rim:'#3a4753', brand:'#1c2a38', brandText:'和谐号', band:'blueArrow', dots:true },
    /* CRH6A：城际公交化涂装，白底 + 红橙腰带（广珠 / 武黄城际同款） */
    cr300af:{ name:'CR300AF 蓝暖男', body:'#ccd9e5', roof:'#a4b6c7', skirt:'#41505f',
             glass:'#0a1219', stripe:'#2b6ea8', second:'#e0a63c', gold:'#f2c96a',
             rim:'#2a3440', brand:'#1b4c7e', brandText:'复兴号', band:'wave', dots:false },
    cr200j:{ name:'CR200J 国槐绿', body:'#e8ece6', roof:'#c2c9c1', skirt:'#4f5a4d',
             glass:'#0b1214', stripe:'#2f7a3f', second:'#1c5a2c', gold:'#c9a227',
             rim:'#333d33', brand:'#1f5a2c', brandText:'复兴号', band:'straight', dots:true },
    crh6:  { name:'CRH6A 城际红橙', body:'#f2f3f4', roof:'#c6ccd2', skirt:'#5a636c',
             glass:'#0b121b', stripe:'#d0342c', second:'#e8792a', gold:'#e8a33a',
             rim:'#39434d', brand:'#b3241d', brandText:'和谐号', band:'straight', dots:true }
  };
  SIM.TRAIN_HEADS = HEADS;
  SIM.TRAIN_LIVERIES = LIVERIES;

  /* 当前构建上下文：buildTrain 同步执行，不会并发 */
  let CX = null;
  function section(L, z) {
    const N = CX.P.nose;
    let t, tail = 0;
    if (z < N) t = z / N;
    else if (z > L - N) { t = (L - z) / N; tail = 1; }   // 尾部同样收鼻：双端驾驶室
    else t = 1;
    t = clamp(t, 0, 1);
    const w = CX.w(t), yT = CX.roof(t), yB = CX.belly(t);
    return { w, yT, yB, cy:(yT + yB) / 2, hh:(yT - yB) / 2, t, tail };
  }
  function surfacePoint(s, th, push) {
    const c = Math.cos(th), sn = Math.sin(th);
    const px = Math.sign(c) * Math.pow(Math.abs(c), .70);
    const py = Math.sign(sn) * Math.pow(Math.abs(sn), .78);
    let w = s.w + (push || 0);
    if (sn < -.72) w *= .94;
    return [w * px, s.cy + (s.hh + (push || 0) * .7) * py, 0];
  }

  /* ---------- 车壳放样 ---------- */
  const shellCache = Object.create(null);
  function shellGeometry(L) {
    const key = L + '|' + CX.head + '|' + (CX.long ? 'L' : 'S') + '|' + (CX.detail==='low'?'lo':'hi');
    if (shellCache[key]) return shellCache[key];
    /* 车壳环向段数：高画质 56 段（子弹头曲面顺滑），低画质 38 段
     * （省 32% 三角面；手机上屏幕小、曲面差异几乎看不出） */
    const M = CX.detail==='low' ? 38 : 56, zs = [], N = CX.P.nose;
    for (let z = 0; z < Math.min(3.2, N); z += .28) zs.push(z);   // 鼻尖加密，子弹头更圆顺
    for (let z = Math.min(3.2, N); z < N - 1e-6; z += .45) zs.push(z);
    zs.push(N);
    for (let z = N + 1.2; z < L - N; z += 2.2) zs.push(z);
    for (let z = L - N + .45; z < L - 1e-6; z += .45) zs.push(z);   // 尾部车头采样
    zs.push(L);
    const pos = [], uv = [], idx = [];
    for (let i = 0; i < zs.length; i++) {
      const z = zs[i], s = section(L, z);
      for (let j = 0; j < M; j++) {
        const p = surfacePoint(s, j / M * Math.PI * 2, 0);
        pos.push(p[0], p[1], z); uv.push(j / M, z / L);
      }
    }
    for (let i = 0; i < zs.length - 1; i++) for (let j = 0; j < M; j++) {
      const j2 = (j + 1) % M, a = i * M + j, b = (i + 1) * M + j, d = i * M + j2, c = (i + 1) * M + j2;
      idx.push(a, d, b, b, d, c);
    }
    /* 前后封口：鼻锥收成完整闭合的子弹头，不再另外套车钩整流罩 */
    function closeEnd(ringStart, z, cy, front) {
      const base = pos.length / 3;
      pos.push(0, cy, z); uv.push(.5, z / L);
      for (let j = 0; j < M; j++) {
        const a = ringStart + j, b = ringStart + (j + 1) % M;
        if (front) idx.push(base, b, a); else idx.push(base, a, b);
      }
    }
    closeEnd(0, 0, section(L, 0).cy, true);
    const lastZ = zs[zs.length - 1];
    closeEnd((zs.length - 1) * M, lastZ, section(L, lastZ).cy, false);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    shellCache[key] = g; return g;
  }

  /* ---------- 车壳涂装贴图 ---------- */
  const paintCache = Object.create(null);
  function paintTexture(L, pal) {
    const key = L + '_' + pal.name;
    if (paintCache[key]) return paintCache[key];
    const W = 1024, H = 4096, c = U.canvas(W, H), x = c.getContext('2d');
    const py = z => z / L * H, pu = u => u * W;
    const g = x.createLinearGradient(0, 0, W, 0);
    [[0,'#e8edf1'],[.04,'#f7f9fa'],[.10,'#cfd8df'],[.19,'#a9b4bd'],[.25,pal.roof],
     [.31,'#b6c0c9'],[.40,'#d0d8de'],[.50,'#e9eef1'],[.60,'#d0d8de'],[.69,'#b6c0c9'],
     [.75,pal.roof],[.81,'#a9b4bd'],[.90,'#cfd8df'],[.96,'#f7f9fa'],[1,'#e8edf1']]
      .forEach(s => g.addColorStop(s[0], s[1]));
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    const sheen = x.createLinearGradient(0, 0, W, 0);
    [[0,'rgba(255,255,255,.18)'],[.07,'rgba(255,255,255,0)'],[.23,'rgba(255,255,255,.09)'],
     [.28,'rgba(0,0,0,.07)'],[.5,'rgba(255,255,255,.14)'],[.72,'rgba(0,0,0,.07)'],
     [.77,'rgba(255,255,255,.09)'],[.93,'rgba(255,255,255,0)'],[1,'rgba(255,255,255,.18)']]
      .forEach(s => sheen.addColorStop(s[0], s[1]));
    x.fillStyle = sheen; x.fillRect(0, 0, W, H);
    x.fillStyle = 'rgba(24,30,38,.34)'; x.fillRect(pu(.235), 0, pu(.026), H); x.fillRect(pu(.739), 0, pu(.026), H);
    const N = CX.P.nose, z0 = N + .4, z1 = L - N - .6;
    const bands = [{ a:.055, b:.155 }, { a:.345, b:.445 }];
    bands.forEach(bd => {
      const bx = pu(bd.a), bw = pu(bd.b - bd.a);
      x.fillStyle = '#080d13'; x.fillRect(bx, py(z0), bw, Math.max(0, py(z1) - py(z0)));
      x.beginPath();
      x.moveTo(bx + bw * .5, py(N * .82)); x.lineTo(bx + bw, py(z0)); x.lineTo(bx, py(z0));
      x.closePath(); x.fillStyle = '#080d13'; x.fill();
      for (let z = z0 + .9; z < z1 - 1.2; z += 2.35) {
        const h = py(Math.min(z + 1.82, z1)) - py(z);
        const rg = x.createLinearGradient(bx, py(z), bx + bw, py(z) + h);
        rg.addColorStop(0, 'rgba(122,158,190,.46)');
        rg.addColorStop(.42, 'rgba(20,36,54,.76)');
        rg.addColorStop(1, 'rgba(110,146,178,.20)');
        x.fillStyle = rg; x.fillRect(bx + 2, py(z), bw - 4, h);
        x.fillStyle = 'rgba(255,255,255,.14)'; x.fillRect(bx + 2, py(z), bw - 4, 1.6);
      }
      x.strokeStyle = 'rgba(206,220,232,.28)'; x.lineWidth = 2;
      x.strokeRect(bx + 1, py(z0), bw - 2, Math.max(0, py(z1) - py(z0)));
    });
    const cars = Math.round((L - N * 2) / C.CAR) + 2;
    for (let k = 1; k < cars; k++) {
      const z = N + (k - 1) * C.CAR + C.CAR - 3.2;
      if (z > L - N) break;
      [.012, .462].forEach(u => {
        x.fillStyle = 'rgba(58,70,82,.55)'; x.fillRect(pu(u), py(z), 3, py(z + 1.9) - py(z));
        x.fillStyle = 'rgba(255,255,255,.26)'; x.fillRect(pu(u) + 3.5, py(z), 1.5, py(z + 1.9) - py(z));
      });
      x.fillStyle = 'rgba(48,58,68,.28)'; x.fillRect(0, py(z + C.CAR - 1.9), W, 2.5);
    }
    const t = U.texture(c, { aniso:16 }); paintCache[key] = t; return t;
  }

  /* ---------- 前风挡：车头上部橄榄形玻璃 ---------- */
  const glassCache = Object.create(null);
  function glassTexture(pal) {
    const key = pal.name;
    if (glassCache[key]) return glassCache[key];
    const c = U.canvas(512, 256), x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#16222e'); g.addColorStop(.42, '#05090e'); g.addColorStop(1, '#1b2b38');
    x.fillStyle = g; x.fillRect(0, 0, 512, 256);
    const rg = x.createLinearGradient(0, 0, 512, 256);
    rg.addColorStop(0, 'rgba(160,200,230,.20)'); rg.addColorStop(.5, 'rgba(160,200,230,0)');
    x.fillStyle = rg; x.fillRect(0, 0, 512, 256);
    if (pal.dots) {
      x.fillStyle = 'rgba(190,214,232,.16)';
      for (let j = 6; j < 256; j += 11) for (let i = 6; i < 512; i += 11) {
        x.beginPath(); x.arc(i, j, 1.6, 0, 7); x.fill();
      }
    }
    glassCache[key] = U.texture(c); return glassCache[key];
  }
  const wsCache = Object.create(null);
  function windshieldGeometry(L) {
    const W = CX.P.ws, key = L + '|' + CX.head;
    if (wsCache[key]) return wsCache[key];
    const Nz = 32, Nt = 26, pos = [], uv = [], idx = [];
    for (let i = 0; i <= Nz; i++) {
      const f = i / Nz, z = W.z0 + (W.z1 - W.z0) * f, s = section(L, z);
      const taper = Math.pow(Math.sin(Math.PI * f), .55);
      const thA = U.lerp(W.thEnd, W.thMid, taper);
      for (let j = 0; j <= Nt; j++) {
        const th = thA + (Math.PI - 2 * thA) * j / Nt;
        const p = surfacePoint(s, th, .030);
        pos.push(p[0], p[1], z); uv.push(j / Nt, f);
      }
    }
    for (let i = 0; i < Nz; i++) for (let j = 0; j < Nt; j++) {
      const a = i * (Nt + 1) + j, b = (i + 1) * (Nt + 1) + j, d = a + 1, c = b + 1;
      idx.push(a, d, b, b, d, c);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    wsCache[key] = g; return g;
  }

  /* ---------- 贴曲面的色带 ---------- */
  function ribbon(L, side, zFrom, zTo, angleFn, halfFn, push, steps) {
    const pos = [], uv = [], idx = [], sgn = side === 1 ? 1 : -1;
    for (let i = 0; i <= steps; i++) {
      const z = zFrom + (zTo - zFrom) * i / steps;
      const ang = angleFn(z), hw = halfFn(z), s = section(L, z);
      /* 鼻尖截面很小时按比例收掉外推量，色带不会翘出子弹头轮廓 */
      const sc = Math.min(1, s.w / .45);
      for (let k = 0; k < 2; k++) {
        const th = (side === 1 ? ang : Math.PI - ang) + (k === 0 ? -hw : hw) * sgn;
        const p = surfacePoint(s, th, push * sc);
        pos.push(p[0], p[1], z); uv.push(k, i / steps);
      }
      if (i < steps) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    return U.owned(g);
  }

  /* 色带按「世界高度」定位：车头截面收窄时带子只会往下收，不会翻到肩线上
   * thAtHeight 是 surfacePoint 的逆运算（y = cy + hh·sign(sin)·|sin|^.78） */
  const INV_P = 1 / .78;
  function thAtHeight(s, y) {
    let k = s.hh > 1e-4 ? (y - s.cy) / s.hh : 0;
    k = clamp(k, -.9995, .9995);
    return Math.asin(Math.sign(k) * Math.pow(Math.abs(k), INV_P));
  }
  function tOf(z) {
    const N = CX.P.nose, L = CX.L;
    if (z < N) return z / N;
    if (z > L - N) return (L - z) / N;
    return 1;
  }
  /* 返回 [角度函数, 半宽函数]；yFn 给中心线高度，halfH 给色带厚度（世界单位，可为函数） */
  function bandPair(yFn, halfH) {
    const hOf = typeof halfH === 'function' ? halfH : () => halfH;
    return [
      z => thAtHeight(section(CX.L, z), yFn(tOf(z))),
      z => {
        const s = section(CX.L, z), y = yFn(tOf(z)), h = hOf(tOf(z));
        return clamp((thAtHeight(s, y + h / 2) - thAtHeight(s, y - h / 2)) / 2, .006, .34);
      }
    ];
  }
  /* 各涂装色带的中心线高度（0 = 鼻尖，1 = 等截面车体） */
  const BAND_CURVES = {
    straight: U.curve([[0,1.00],[.18,1.30],[.45,1.62],[.75,1.77],[1,1.80]]),
    wave:     U.curve([[0,1.02],[.18,1.34],[.45,1.66],[.75,1.80],[1,1.83]]),
    blue:     U.curve([[0,1.12],[.18,1.42],[.45,1.70],[.75,1.86],[1,1.90]]),
    arrow:    U.curve([[0,1.02],[.18,1.34],[.45,1.66],[.78,1.84],[1,1.88]])
  };

  function smallPlate(main, sub, bg, fg) {
    return U.plate({ w:512, h:128, title:main, sub:sub, bg:bg, fg:fg,
      titleSize:.48, border:'rgba(255,255,255,.25)' });
  }
  const brandCache = Object.create(null);
  function brandTexture(pal, flip) {
    const key = pal.name + (flip ? '_f' : '');
    if (brandCache[key]) return brandCache[key];
    const c = U.canvas(512, 160), x = c.getContext('2d');
    if (flip) { x.translate(512, 0); x.scale(-1, 1); }
    x.fillStyle = pal.brand;
    x.font = 'bold 98px "PingFang SC","Microsoft YaHei",sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(pal.brandText, 256, 86);
    const t = U.texture(c); brandCache[key] = t; return t;
  }
  function dmiTexture() {
    const c = U.canvas(512, 320), x = c.getContext('2d');
    x.fillStyle = '#04121b'; x.fillRect(0, 0, 512, 320);
    x.strokeStyle = '#2ad0c4'; x.lineWidth = 4; x.strokeRect(8, 8, 496, 304);
    x.fillStyle = '#40e0d0'; x.font = 'bold 30px monospace'; x.fillText('ATP / CTCS-3', 28, 52);
    x.fillStyle = '#e8f7ff'; x.font = 'bold 74px monospace'; x.fillText('350', 28, 146);
    x.font = '24px monospace'; x.fillText('km/h 允许速度', 210, 140);
    x.fillStyle = '#79e8a5'; x.fillRect(28, 180, 456, 6);
    x.fillStyle = '#cfe8f4'; x.font = '22px monospace';
    ['目标速度  350 km/h','当前速度  000 km/h','移动授权  L5 · 绿灯','弓网状态  正常 · 25kV'].forEach((s, i) => x.fillText(s, 28, 224 + i * 24));
    return U.texture(c);
  }

  function curvedDeskGeometry(centerZ, inner, outer, bottom, top) {
    const pos = [], idx = [], uv = [], steps = 40, start = -1.24, end = 1.24;
    for (let i = 0; i <= steps; i++) {
      const a = start + (end - start) * i / steps, sn = Math.sin(a), cs = Math.cos(a);
      const points = [
        [inner * sn, bottom, centerZ - inner * cs],
        [outer * sn, bottom, centerZ - outer * cs],
        [outer * sn, top, centerZ - outer * cs],
        [inner * sn, top, centerZ - inner * cs]
      ];
      points.forEach((p, j) => { pos.push(p[0], p[1], p[2]); uv.push(j & 1, i / steps); });
      if (i < steps) for (let j = 0; j < 4; j++) {
        const a0 = i * 4 + j, b0 = (i + 1) * 4 + j, a1 = i * 4 + (j + 1) % 4, b1 = (i + 1) * 4 + (j + 1) % 4;
        idx.push(a0, b0, b1, a0, b1, a1);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  }

  function makeCarGroups(group, count, nose, carLength, totalLength) {
    const cuts = [0];
    for (let i = 1; i < count; i++) cuts.push(nose + i * carLength);
    cuts.push(totalLength);
    const cars = cuts.slice(0, -1).map((z, i) => {
      const g = new T.Group(); g.name = 'car_' + i;
      g.userData.centerZ = (z + cuts[i + 1]) / 2;
      return g;
    });
    const carOf = z => {
      for (let i = 0; i < count; i++) if (z < cuts[i + 1]) return i;
      return count - 1;
    };
    const attach = (obj, index) => {
      obj.position.z -= cars[index].userData.centerZ;
      if (obj.userData && obj.userData.baseZ != null) obj.userData.baseZ -= cars[index].userData.centerZ;
      cars[index].add(obj);
    };
    const splitMesh = (mesh, index) => {
      mesh.updateMatrix();
      let geo = mesh.geometry.clone().applyMatrix4(mesh.matrix);
      if (geo.index) { const old = geo; geo = old.toNonIndexed(); old.dispose(); }
      const attrs = geo.attributes, pos = attrs.position;
      const buckets = Array.from({length:count}, () => Object.keys(attrs).reduce((o, k) => (o[k] = [], o), {}));
      const read = (name, vertex, out) => {
        const a = attrs[name], v = new T.Vector3();
        if (name === 'uv') out.push(a.getX(vertex), a.getY(vertex));
        else { v.fromBufferAttribute(a, vertex); out.push(v.x, v.y, v.z); }
      };
      for (let i = 0; i < pos.count; i += 3) {
        const z = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
        const bucket = buckets[carOf(z)];
        Object.keys(attrs).forEach(k => { for (let j = 0; j < 3; j++) read(k, i + j, bucket[k]); });
      }
      buckets.forEach((data, i) => {
        if (!data.position.length) return;
        const g = new T.BufferGeometry();
        Object.keys(data).forEach(k => g.setAttribute(k, new T.Float32BufferAttribute(data[k], attrs[k].itemSize)));
        g.translate(0, 0, -cars[i].userData.centerZ); g.computeBoundingSphere();
        const m = new T.Mesh(g, mesh.material);
        m.castShadow = mesh.castShadow; m.receiveShadow = mesh.receiveShadow;
        m.name = mesh.name; m.userData.noMerge = true; cars[i].add(m);
      });
      geo.dispose();
    };
    Array.from(group.children).forEach(obj => {
      group.remove(obj);
      if (obj.name === 'passengerDoors') {
        Array.from(obj.children).forEach(p => attach(p, carOf(p.position.z)));
        return;
      }
      if (!obj.isMesh && !obj.isInstancedMesh) { attach(obj, 0); return; }
      if (obj.isInstancedMesh) {
        const lists = Array.from({length:count}, () => []), m = new T.Matrix4(), v = new T.Vector3();
        for (let i = 0; i < obj.count; i++) {
          obj.getMatrixAt(i, m); v.setFromMatrixPosition(m); lists[carOf(v.z + obj.position.z)].push(m.clone());
        }
        lists.forEach((items, i) => {
          if (!items.length) return;
          const im = new T.InstancedMesh(obj.geometry, obj.material, items.length);
          items.forEach((m, j) => im.setMatrixAt(j, m));
          im.position.copy(obj.position); im.quaternion.copy(obj.quaternion); im.scale.copy(obj.scale);
          im.castShadow = obj.castShadow; im.receiveShadow = obj.receiveShadow;
          attach(im, i);
        });
        return;
      }
      obj.updateMatrix(); obj.geometry.computeBoundingBox();
      const b = obj.geometry.boundingBox, a = new T.Vector3(b.min.x,b.min.y,b.min.z).applyMatrix4(obj.matrix),
        z = new T.Vector3(b.max.x,b.max.y,b.max.z).applyMatrix4(obj.matrix);
      if (carOf(a.z) === carOf(z.z)) attach(obj, carOf((a.z + z.z) / 2));
      else splitMesh(obj, carOf((a.z + z.z) / 2));
    });
    cars.forEach(c => { c.position.z = c.userData.centerZ; group.add(c); });
    group.userData.carGroups = cars;
  }

  /* ==========================================================================
   * SIM.buildTrain(opts) → 单组列车
   * ========================================================================== */
  SIM.buildTrain = function (opts) {
    const o = Object.assign({
      palette:'af', head:'af', cars:8, x:0, interior:true, lights:true,
      label:'G303', typeLabel:'', long:false, detail:'high'
    }, opts || {});
    const pal = LIVERIES[o.palette] || LIVERIES.af;
    const P = HEADS[o.head] || HEADS.af;
    CX = { head:o.head, P, long:o.long, L:0, detail:o.detail || 'high',
           w:U.curve(P.w), roof:U.curve(P.roof), belly:U.curve(P.belly) };
    /* 双端驾驶室：无论单组 / 重联 / 贯通长编，两端都有司机室车头。
     * 贯通长编「中部无车头」指的是不插中间车头，不是尾部缺车头 ——
     * 原先 long 模式给尾部只留 1.2m 平尾，对向车看到的就是一个平板车尾。 */
    const L = P.nose + o.cars * C.CAR + P.nose;
    CX.L = L;
    const group = new T.Group(); group.name = 'train_' + o.palette;
    group.position.x = o.x;

    const mat = (color, r, m) => U.mat(color, { roughness:r, metalness:m });
    const dark = mat(0x252c34, .52, .55), black = mat(0x0b1016, .34, .35),
          rubber = mat(0x15191e, .92, .05);
    const shellMat = new T.MeshStandardMaterial({
      map:paintTexture(L, pal), color:0xffffff, metalness:.48, roughness:.32,
      envMapIntensity:1.05, side:T.FrontSide
    });
    group.add(new T.Mesh(shellGeometry(L), shellMat));

    /* 侧面色带：按世界高度定位，车头收窄处自然下收 */
    const ribMat = (color, r) => new T.MeshStandardMaterial({
      color:color, roughness:r || .3, metalness:.25, side:T.DoubleSide, envMapIntensity:.85 });
    const riB = (yFn, halfH, push, color, rough) => {
      const bp = bandPair(yFn, halfH);
      const z0 = Math.max(1.1, P.nose * .10);        // 色带停在鼻尖之前，避免尖端翘出小三角
      [1, -1].forEach(side => group.add(new T.Mesh(
        ribbon(L, side, z0, L - .8, bp[0], bp[1], push, 260), ribMat(color, rough))));
    };
    const baseY = BAND_CURVES[pal.band === 'blue' ? 'blue'
      : pal.band === 'blueArrow' ? 'arrow'
      : pal.band === 'straight' ? 'straight' : 'wave'];
    if (pal.band === 'wave') {
      // 三色波浪飘带：祥龙黄（下）+ 正红（中）+ 朱红（上），车头段带轻微起伏
      const wav = t => baseY(t) + Math.sin(t * 3.05) * .055 * Math.min(1, t * 2.4);
      riB(t => wav(t) + .21, .17, .016, pal.second, .34);
      riB(wav, .30, .026, pal.stripe, .26);
      riB(t => wav(t) - .20, .13, .036, pal.gold, .24);
    } else if (pal.band === 'phoenix') {
      const wav = t => baseY(t) + Math.sin(t * 2.7) * .035;
      riB(t => wav(t) + .22, .18, .016, pal.second, .38);
      riB(wav, .30, .026, pal.stripe, .26);
      riB(t => wav(t) - .21, .12, .036, pal.gold, .24);
    } else if (pal.band === 'blue' || pal.band === 'blueArrow') {
      // CRH380 系：白底蓝带；380B 在车头处加宽下斜，形成照片里的蓝色箭头
      const arrow = pal.band === 'blueArrow';
      const yF = t => baseY(t) - (arrow ? .10 * Math.pow(1 - t, 2) : 0);
      const hF = t => arrow ? .32 + .30 * Math.pow(1 - t, 1.8) : .30;
      riB(t => yF(t) + .05, t => hF(t) + .11, .014, pal.rim, .46);
      riB(yF, hF, .024, pal.stripe, .28);
    } else {
      riB(baseY, .40, .014, pal.rim, .46);
      riB(baseY, .30, .026, pal.stripe, .28);
    }

    /* 前风挡 */
    const windshield = new T.Mesh(windshieldGeometry(L), new T.MeshPhysicalMaterial({
      map:glassTexture(pal), color:0xffffff, metalness:.05, roughness:.18,
      clearcoat:.55, clearcoatRoughness:.12, envMapIntensity:.35,
      transparent:true, opacity:.96, side:T.DoubleSide
    }));
    windshield.name = 'windshield'; group.add(windshield);

    /* 排障器：贴着鼻锥下缘的窄排障板（不再有外露的车钩罩 / 整流罩） */
    (function plow() {
      const pz = Math.max(1.1, P.nose * .19), ps = section(L, pz);
      const pw = Math.min(1.94, ps.w * 1.66), py = ps.cy - ps.hh;
      U.box(group, pw, .22, .86, 0, py - .02, pz + .12, black);
      U.box(group, pw * .54, .12, .40, 0, py - .16, pz + .40, dark);
      [-1, 1].forEach(s => {
        const fin = new T.Mesh(new T.BoxGeometry(.06, .26, .70), dark);
        fin.position.set(s * pw * .46, py + .04, pz + .44); group.add(fin);
      });
    })();

    /* 前照灯 */
    /* 前照灯：嵌进鼻锥两侧斜面的窄灯带，不做成外凸的亮球 */
    const lampMat = new T.MeshBasicMaterial({ color:0xfff1d2, side:T.DoubleSide });
    const glowMat = new T.MeshBasicMaterial({ color:0xfff6e4, transparent:true,
      opacity:.16, side:T.DoubleSide, depthWrite:false });
    [1, -1].forEach(side => {
      const lz = P.nose * .40;
      const s = section(L, lz);
      const p = surfacePoint(s, side === 1 ? -.16 : Math.PI + .16, .018);
      const lens = new T.Mesh(new T.SphereGeometry(1, 18, 12), lampMat);
      lens.scale.set(.155, .075, .045); lens.rotation.z = side * -.30;
      lens.position.set(p[0], p[1], lz); group.add(lens);
      const halo = new T.Mesh(new T.SphereGeometry(1, 14, 10), glowMat);
      halo.scale.set(.24, .13, .06); halo.position.set(p[0], p[1], lz - .015); group.add(halo);
    });
    const headlights = [];
    if (o.lights) [-1, 1].forEach(s => {
      const p = new T.PointLight(0xfff0cf, 0, 30, 2);
      p.position.set(s * 1.0, 1.55, -1.2); group.add(p); headlights.push(p);
    });

    /* 侧面标识 / 车次牌 */
    [1, -1].forEach(s => {
      const bz = P.nose + 9.5, bs = section(L, bz);
      const bp = surfacePoint(bs, s > 0 ? .255 : Math.PI - .255, .030);
      const brand = new T.Mesh(new T.PlaneGeometry(2.1, .66),
        new T.MeshBasicMaterial({ map:brandTexture(pal, s > 0), transparent:true, side:T.FrontSide }));
      brand.position.set(bp[0], bp[1], bz); brand.rotation.y = s * Math.PI / 2; group.add(brand);
      const plate = new T.Mesh(new T.PlaneGeometry(1.02, .25),
        new T.MeshBasicMaterial({ map:smallPlate(o.label, o.typeLabel || '', '#0b1620', pal.gold),
          side:T.DoubleSide }));
      plate.position.set(s * (C.HALF_W + .016), 2.42, P.nose + 3.4);
      plate.rotation.y = s * Math.PI / 2; group.add(plate);
    });

    /* 车顶设备 / 受电弓 / 转向架 / 裙板 */
    (function equipment() {
      const roof = mat(pal.roof, .55, .35), frame = mat(0x8b969f, .45, .6);
      const boxes = [];
      for (let k = 0; k < o.cars; k++)
        boxes.push({ w:1.5, h:.30, d:3.2, x:0, y:C.ROOF + .16,
                     z:P.nose + k * C.CAR + C.CAR * .5 });
      U.batch(group, roof, boxes);
      [2, 5].forEach(k => {
        const z = P.nose + k * C.CAR + C.CAR * .5;
        U.box(group, 1.5, .12, 2.2, 0, C.ROOF + .38, z, frame);
        U.cyl(group, .045, .045, 1.5, 7, frame, 0, C.ROOF + 1.1, z);
        U.box(group, 2.0, .09, .16, 0, C.ROOF + 1.85, z, frame);
      });
      const skirtLen = L - P.nose * 2;
      [-1, 1].forEach(s => {
        const sk = new T.Mesh(new T.BoxGeometry(.085, .46, skirtLen),
          mat(0x59636c, .5, .55));
        sk.position.set(s * 1.60, .69, L / 2); group.add(sk);
      });
      const under = [];
      for (let k = 0; k < o.cars; k++)
        under.push({ w:1.5, h:.36, d:3.4, x:0, y:.62,
                     z:P.nose + k * C.CAR + C.CAR * .5 });
      U.batch(group, mat(0x39424b, .7, .35), under);
      const wheels = [], bogies = [], axles = [];
      for (let k = 0; k < o.cars; k++) {
        const z0 = P.nose + k * C.CAR;
        [z0 + 3.2, z0 + C.CAR - 3.2].forEach(z => {
          bogies.push({w:2.15,h:.22,d:2.45,x:0,y:.82,z});
          axles.push({w:2.12,h:.10,d:.10,x:0,y:C.WHEEL_R,z});
          [-1, 1].forEach(s => wheels.push({x:s * 1.02, y:C.WHEEL_R, z}));
        });
      }
      const wheelGeo = new T.CylinderGeometry(C.WHEEL_R, C.WHEEL_R, .12, 20);
      wheelGeo.rotateZ(Math.PI / 2);
      U.batchGeo(group, wheelGeo, mat(0x242b31, .48, .72), wheels);
      U.batch(group, mat(0x343e47, .68, .45), bogies);
      U.batch(group, mat(0x59636c, .42, .68), axles);
    })();

    /* 车底柔影 */
    (function shadow() {
      const c = U.canvas(128, 128), x = c.getContext('2d');
      const g = x.createRadialGradient(64, 64, 4, 64, 64, 62);
      g.addColorStop(0, 'rgba(0,0,0,.46)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g; x.fillRect(0, 0, 128, 128);
      const sh = new T.Mesh(new T.PlaneGeometry(4.6, L + 9),
        new T.MeshBasicMaterial({ map:U.texture(c), transparent:true,
          depthWrite:false, opacity:.45 }));
      sh.rotation.x = -Math.PI / 2; sh.position.set(0, .035, L / 2); group.add(sh);
    })();

    /* 驾驶室 + 客室（带成排座椅） */
    const cabinLights = [],doorPanels=[];
    let inspectionPulse=0;
    const doors=new T.Group();doors.name='passengerDoors';group.add(doors);
    const doorMat=U.mat(0xd6dde2,{roughness:.38,metalness:.36});
    for(let car=0;car<o.cars;car++)[-1,1].forEach(side=>{
      const z=P.nose+car*C.CAR+2.25;
      [-1,1].forEach(half=>{
        const panel=new T.Mesh(new T.BoxGeometry(.055,1.92,.56),doorMat);
        panel.position.set(side*1.665,2.26,z+half*.29);panel.userData={baseZ:panel.position.z,half,side};
        doors.add(panel);doorPanels.push(panel);
        const glass=new T.Mesh(new T.BoxGeometry(.062,.55,.37),black);
        glass.position.set(side*1.70,2.66,z+half*.29);glass.userData={baseZ:glass.position.z,half,side};
        doors.add(glass);doorPanels.push(glass);
      });
    });
    let rackShells=null;
    if (o.interior) {
      const inner = new T.Group(); inner.name = 'interior'; group.add(inner);
      const panel = U.mat(0x333d48, { roughness:.6, metalness:.18, side:T.DoubleSide });
      const trim = U.mat(0x8d9aa6, { roughness:.45, metalness:.45, side:T.DoubleSide });
      const fabric = U.mat(0x2e5074, { roughness:.92, metalness:.02, side:T.DoubleSide });
      const fabric2 = U.mat(0x3b5872, { roughness:.92, metalness:.02, side:T.DoubleSide });
      const glow = new T.MeshBasicMaterial({ color:0xe8f3ff });

      const dz = P.nose * .48;
      const floor = new T.Mesh(new T.BoxGeometry(3.05, .08, 9.0),
        U.mat(0x1c232c, { side:T.DoubleSide }));
      floor.position.set(0, 1.35, dz + 4); inner.add(floor);
      const eyeZ = 9.4, consoleZ = eyeZ + .10;
      const desk = new T.Mesh(curvedDeskGeometry(consoleZ, .91, 1.43, 1.54, 1.83), panel);
      desk.name='curvedConsole';inner.add(desk);
      const deskTrim = new T.Mesh(curvedDeskGeometry(consoleZ, .88, .94, 1.83, 1.865), trim);
      deskTrim.name='curvedConsoleTrim';inner.add(deskTrim);
      const displays = [
        {a:-.55,map:dmiTexture()},
        {a:0,map:smallPlate('线路状态','CTCS-3 / L5 · 当前径路','#06131d','#5fd8d0')},
        {a:.55,map:smallPlate('车载监控','CAM 02 · CAB · REC','#06131d','#5fd8d0')}
      ];
      displays.forEach(d=>{
        const x=1.17*Math.sin(d.a),z=consoleZ-1.17*Math.cos(d.a);
        const frame=new T.Mesh(U.roundedBox(),black);frame.scale.set(.72,.43,.055);
        frame.position.set(x,1.99,z-.026);frame.rotation.set(-.48,-d.a,0);inner.add(frame);
        const screen=new T.Mesh(new T.PlaneGeometry(.65,.35),new T.MeshBasicMaterial({map:d.map,side:T.DoubleSide}));
        screen.position.set(x,1.99,z);screen.rotation.set(-.48,-d.a,0);inner.add(screen);
      });
      const consoleButtons=[];
      for(let i=0;i<15;i++){
        const a=-1.02+i/14*2.04;
        consoleButtons.push({w:.065,h:.032,d:.085,x:.99*Math.sin(a),y:1.875,z:consoleZ-.99*Math.cos(a),ry:-a});
      }
      U.batch(inner,new T.MeshBasicMaterial({color:0x73d9b0}),consoleButtons);
      const leverA=.88,lever=U.cyl(inner,.045,.055,.30,10,U.mat(0x121820),
        1.03*Math.sin(leverA),2.00,consoleZ-1.03*Math.cos(leverA));
      lever.rotation.x=.32;
      const driver=new T.Group();driver.name='driver';driver.position.set(.62,0,dz+1.55);inner.add(driver);
      const uniform=U.mat(0x172b43,{roughness:.88}),skin=U.mat(0xd6a17f,{roughness:.9});
      const torso=new T.Mesh(U.roundedBox(),uniform);torso.scale.set(.48,.66,.27);torso.position.y=2.18;driver.add(torso);
      const head=new T.Mesh(new T.SphereGeometry(.18,16,12),skin);head.position.set(0,2.77,0);driver.add(head);
      U.box(driver,.42,.10,.34,0,2.94,0,uniform);U.box(driver,.40,.035,.20,0,2.91,-.18,uniform);
      U.box(driver,.11,.12,.025,0,2.31,-.15,U.mat(0xd8b35b,{metalness:.5}));
      const driverArms=[];
      [-1,1].forEach(s=>{
        const arm=new T.Mesh(U.roundedBox(),uniform);arm.scale.set(.13,.57,.14);arm.position.set(s*.31,2.12,-.18);arm.rotation.x=-.63;driver.add(arm);driverArms.push(arm);
        const hand=new T.Mesh(new T.SphereGeometry(.085,10,8),skin);hand.position.set(s*.31,1.91,-.40);driver.add(hand);
        U.box(driver,.16,.55,.18,s*.14,1.65,.04,uniform);
      });
      driver.userData.arms=driverArms;
      U.box(inner, .62, .13, .58, 0, 1.62, dz + 2.6, fabric);
      U.box(inner, .62, .86, .12, 0, 2.06, dz + 2.9, fabric, { x:-.10 });
      /* 驾驶室采用通透全景视野，不建前伸窗柱与两侧隔墙。 */

      /* ---------- 客室：2+2 圆角座椅 / 弧形行李架 / 有厚度车窗 / 防滑地板 / 端门 ----------
       * 去方块化要点（用户：「客室内的环境现在全是方块」）：
       *   · 坐垫 / 靠背 / 头枕改用 U.roundedBox 圆角体，靠背带 8° 后倾
       *   · 行李架改成「弧形罩 + 圆管框」，不再是薄板
       *   · 车窗做窗框（有厚度）+ 玻璃两层，玻璃用半透明
       *   · 地板加防滑纹理与中央过道地毯
       *   · 端墙加门框与竖向分缝
       * 性能：每类构件用一次 InstancedMesh（U.batchGeo），内饰新增约 10 个 draw call，
       *       而只有本务第 0 节车厢带内饰，代价可忽略。
       */
      const cabinZ0 = P.nose + 7.0, cabinZ1 = L - (P.nose + 2);
      const rows = Math.max(2, Math.floor((cabinZ1 - cabinZ0) / 1.05));
      const RB = U.roundedBox(), TB = U.tube();
      const seatMat = U.mat(0x2e5074, { roughness:.88, metalness:.03 });
      const seatMat2 = U.mat(0x35597a, { roughness:.88, metalness:.03 });
      const headMat = U.mat(0xdfe6ec, { roughness:.86, metalness:.02 });
      const frameMat = U.mat(0x9aa9b6, { roughness:.42, metalness:.55 });
      const glassMat = U.mat(0x6f9dbe, { roughness:.10, metalness:.20,
        transparent:true, opacity:.38 });
      const lampMat = new T.MeshBasicMaterial({ color:0xe8f3ff });
      const carpetMat = U.mat(0x2a3340, { roughness:.98 });

      const seats = [], backs = [], headrests = [], armrests = [],
            racks = [], rackTubes = [], glass = [], frames = [],
            lamps = [], carpet = [];

      for (let r = 0; r < rows; r++) {
        const z = cabinZ0 + r * 1.05;
        [-.92, -.34, .34, .92].forEach((dx, k) => {
          /* 坐垫：圆角体，厚 0.16 */
          seats.push({ w:.50, h:.16, d:.54, x:dx, y:1.80, z:z });
          /* 靠背：圆角体 + 后倾 8°，贴住坐垫后缘 */
          backs.push({ w:.50, h:.70, d:.15, x:dx, y:2.16, z:z + .27, rx:-.14 });
          /* 头枕：圆角体，靠背上沿 */
          headrests.push({ w:.36, h:.16, d:.16, x:dx, y:2.56, z:z + .33, rx:-.14 });
          /* 外侧扶手：圆管 */
          if (k === 0 || k === 3) {
            armrests.push({ w:.035, h:.42, d:.035,
              x:dx + (k === 0 ? -.27 : .27), y:2.00, z:z - .05, rx:Math.PI / 2 });
          }
        });
        /* 顶灯带：每 4 排一条，拉长成带状 */
        if (r % 4 === 0) lamps.push({ w:2.45, h:.04, d:.10, x:0, y:3.44, z:z });
        /* 车窗：窗框（有厚度）+ 玻璃，两侧各一 */
        [-1.56, 1.56].forEach(sx => {
          frames.push({ w:.09, h:.86, d:1.24, x:sx, y:2.62, z:z });
          glass.push({ w:.05, h:.72, d:1.10, x:sx - Math.sign(sx) * .03, y:2.62, z:z });
        });
      }

      /* 行李架：倾斜圆角罩板 + 内缘下垂挡板 + 两道圆管边框
         （早期用大半径圆柱做弧罩，半径 0.46 会直接糊住整个客室视野） */
      const clen0 = Math.max(1, cabinZ1 - cabinZ0), cz0 = (cabinZ0 + cabinZ1) / 2;
      [-1, 1].forEach(s => {
        racks.push({ w:.42, h:.055, d:clen0, x:s * 1.34, y:3.04, z:cz0, rz:s * .20 });
        racks.push({ w:.055, h:.20, d:clen0, x:s * 1.155, y:2.93, z:cz0 });
        [-.17, -.06].forEach(dy => {
          rackTubes.push({ w:.026, h:clen0, d:.026, x:s * 1.30, y:3.10 + dy, z:cz0,
            rx:Math.PI / 2 });
        });
      });

      /* 中央过道地毯 */
      carpet.push({ w:.92, h:.02, d:clen0 - .2, x:0, y:1.645, z:cz0 });

      U.batchGeo(inner, RB, seatMat, seats);
      U.batchGeo(inner, RB, seatMat2, backs);
      U.batchGeo(inner, RB, headMat, headrests);
      U.batchGeo(inner, TB, frameMat, armrests);
      U.batchGeo(inner, TB, frameMat, rackTubes);
      /* 行李架罩板 / 挡板：圆角体，金属漆面 */
      rackShells=U.batchGeo(inner, RB, U.mat(0xb9c4cd, { roughness:.5, metalness:.35 }), racks);
      /* 窗框用圆角体做出厚度感，玻璃单独半透明 */
      U.batchGeo(inner, RB, frameMat, frames);
      U.batchGeo(inner, RB, glassMat, glass);
      U.batch(inner, lampMat, lamps);
      U.batch(inner, carpetMat, carpet);

      /* 地板：深色防滑面（不再是单一薄板） */
      U.box(inner, 3.05, .10, clen0 + .2, 0, 1.60, cz0,
        U.mat(0x1c232c, { roughness:.95 }));
      /* 顶板 */
      U.box(inner, 3.10, .06, clen0, 0, 3.50, cz0, U.mat(0xd9e1e7, { roughness:.8 }));
      /* 侧壁（行李架以上到顶） */
      [-1, 1].forEach(s => {
        U.box(inner, .06, .42, clen0, s * 1.58, 3.30, cz0,
          U.mat(0xcfd7de, { roughness:.82 }));
        /* 壁板竖向分缝：用细窄深色条表现板材拼缝 */
        const seams = [];
        for (let z = cabinZ0 + .6; z < cabinZ1; z += 1.05)
          seams.push({ w:.012, h:1.10, d:.02, x:s * 1.585, y:2.28, z:z });
        U.batch(inner, U.mat(0x8b98a4, { roughness:.9 }), seams);
      });
      /* 端墙 + 门框（不再是纯色平板） */
      U.box(inner, 1.32, 2.02, .07, 0, 2.52, cabinZ1, panel);
      U.box(inner, .10, 2.06, .10, -.66, 2.54, cabinZ1 - .02, trim);
      U.box(inner, .10, 2.06, .10,  .66, 2.54, cabinZ1 - .02, trim);
      U.box(inner, 1.34, .10, .10, 0, 3.54, cabinZ1 - .02, trim);
      /* 门中缝 */
      U.box(inner, .03, 1.94, .09, 0, 2.50, cabinZ1 - .03,
        U.mat(0x1b232b, { roughness:.8 }));

      const cl = new T.PointLight(0xdcecff, .55, 18);
      cl.position.set(0, 3.5, cz0); inner.add(cl); cabinLights.push(cl);
    }

    /* ---------- 车厢静态件合批 ----------
     * 一节车厢有几十个独立 box（车体附件、裙板、车窗、车门、受电弓底座…），
     * 各自一次 draw call。8 节编组光是车体就 150+ 次，手机 CPU 提交不动。
     * 同材质的合并成一个几何（内饰子树先摘出来，它需要单独显隐）。
     * 透明件（车窗玻璃）由 mergeStatic 自动跳过，不影响排序。 */
    const innerGrp = group.getObjectByName('interior');
    if (innerGrp) group.remove(innerGrp);
    group.remove(doors);
    U.mergeStatic(group);
    if (innerGrp) group.add(innerGrp);
    group.add(doors);
    makeCarGroups(group, o.cars, P.nose, C.CAR, L);
    /* 270° 全景驾驶室：司机视角隐藏首车车体外壳、色带、风挡框与外部附件，
     * 仅保留弧形控制台和客室内饰；切回其他视角时恢复完整外观。 */
    const cabExterior=[];
    let cabViewOn=false;
    const cabCar=group.getObjectByName('car_0');
    if(cabCar){
      cabCar.children.forEach(function(obj){
        if(obj!==innerGrp && (obj.isMesh||obj.isInstancedMesh)) cabExterior.push(obj);
      });
    }

    CX = null;
    return {
      group, L, palette:pal, head:o.head, windshield, headlights, cabinLights,
      setNight(on) { headlights.forEach(p => p.intensity = on ? 2.2 : .30); },
      setCabView(on) {
        cabViewOn=!!on;
        if (innerGrp) {
          innerGrp.visible = !!on;
          innerGrp.traverse(o => { if (o.name === 'driver') o.visible = !on; });
        }
        for (let i=0;i<cabExterior.length;i++) cabExterior[i].visible = !on;
        if(rackShells) rackShells.visible=!on;
        windshield.material.opacity = on ? 0 : .96;
        windshield.material.depthWrite = !on;
        windshield.visible = !on;
      },
      setDoors(open,side){const s=side==='left'?1:-1;doorPanels.forEach(p=>{
        p.visible=!cabViewOn&&(p.userData.side===s||!open);
        p.position.z=p.userData.baseZ+(open&&p.userData.side===s?p.userData.half*.54:0);
      });},
      pulseInspection(){inspectionPulse=1;},
      updateInspection(dt){inspectionPulse=Math.max(0,inspectionPulse-dt*1.8);const d=group.getObjectByName('driver');
        if(d&&d.userData.arms)d.userData.arms.forEach((a,i)=>a.rotation.x=-.63-Math.sin(inspectionPulse*Math.PI)*(.35+i*.18));}
    };
  };

  /* ==========================================================================
   * SIM.buildConsist(trainId, opts) → 完整编组
   * ========================================================================== */
  SIM.buildConsist = function (trainId, opts) {
    const o = Object.assign({ label:'G303', interior:true, lights:true, x:0 }, opts || {});
    const d = SIM.FLEET ? SIM.FLEET.train(trainId) : null;
    const def = d || { id:'cr400af', head:'af', livery:'af', units:[8], short:'CR400AF' };
    const root = new T.Group(); root.name = 'consist_' + def.id;
    root.position.x = o.x;
    const parts = [];
    let z = 0;
    (def.units || [8]).forEach((n, i) => {
      const p = SIM.buildTrain({
        palette:def.livery, head:def.head, cars:n, x:0,
        long:!!def.long && (def.units || [8]).length === 1,
        interior:o.interior && i === 0, lights:o.lights && i === 0,
        label:o.label, typeLabel:def.short, detail:o.detail || 'high'
      });
      p.group.position.z = z;
      root.add(p.group); parts.push(p);
      z += p.L + 1.4;
    });
    return {
      group:root, parts, def, length:z,
      setNight(on) { parts.forEach(p => p.setNight(on)); },
      setCabView(on) { parts.forEach((p,i) => p.setCabView(!!on && i===0)); },
      setDoors(open,side){parts.forEach(p=>p.setDoors(open,side));},
      pulseInspection(id){parts.forEach(p=>p.pulseInspection(id));},
      updateInspection(dt){parts.forEach(p=>p.updateInspection(dt));}
    };
  };
})(window);
