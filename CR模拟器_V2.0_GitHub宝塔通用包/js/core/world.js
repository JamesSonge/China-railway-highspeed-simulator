/* ==========================================================================
 * world.js — 统一 3D 世界（写实景物 · 分块池 · 全线贯通）
 * --------------------------------------------------------------------------
 * 统一美术原则：
 *   · 不再有体素 / 像素风 / 三套配色；所有场景共用一套 PBR 材质与光照。
 *   · 轨道、接触网、站台、桥梁、隧道、植被、村落、远山、云全部按
 *     同一米制比例建模，纵向按 line.spec.unitPerKm 做游戏化压缩。
 *   · 景物按里程分区（biome）换配色与密度，京郑平原麦田 → 大别山 →
 *     江南水网 → 南岭桥隧 → 珠三角城市，风格连续不跳变。
 *   · 站台按用户照片复刻：树状 Y 形分叉柱 + 网格大屋顶、玻璃幕墙、
 *     棕色导向带、白色安全线、黄色盲道、小心站台间隙地标、蓝底站牌。
 *
 * 世界坐标：列车前进方向 −z，z = −km × unitPerKm；主正线中心 x=0，
 * 对向邻线 x=−6.4，站台在 x=+4.2 起。轨面 y=0.3825。
 * ========================================================================== */
(function (global) {
  const SIM = global.SIM = global.SIM || {};
  const T = global.THREE, U = SIM.U;
  const clamp = U.clamp;

  const CHUNK = 300;                 // 每块 300 世界单位
  /* 分块池大小按画质定（在 makeWorld 内计算，见 poolSize()）。
   * 依据：雾是 FogExp2(density≈0.002)，透过率 exp(-(0.002d)²)，
   *   800 世界单位处只剩 7.7%、1000 单位处 1.8% —— 基本看不见。
   * 原来固定 10 块 = 3000 单位纵深，前方 8 块里有一半多是在雾里白渲染。
   * 低画质 7 块（后 2 + 前 5 = 1500 单位）仍远超雾距，肉眼无差别。 */
  const GROUND_W = 1400;
  const TRACKS = [0,-6.4];           // 主正线 / 对向邻线
  const PLATFORM_X = 7.2;            // 站台中心（边缘 x=2.7，距车体 1.0m）
  const POLE_STEP = 50;

  /* ---------- 共享几何（全部 chunk 复用，避免反复分配） ---------- */
  const GEO = {
    plane: new T.PlaneGeometry(1,1),
    ground: new T.PlaneGeometry(CHUNK, GROUND_W),
    box: U.BOX,
    cone: new T.ConeGeometry(1,1,9),
    sphere: new T.SphereGeometry(1,12,9),
    crown: new T.SphereGeometry(1,12,9),
    cyl: new T.CylinderGeometry(1,1,1,10),
    disc: new T.CircleGeometry(1,20)
  };

  /* ---------- 材质 / 贴图缓存 ---------- */
  function makeWorld(scene, renderer, line){
    const U_PER_KM = line.spec.unitPerKm;
    let timeIdx=0, fogAmount=.34, quality='high', lampIntensity=0;
    /* 块池：物理上建 10 个（切换画质时不必重建数组），
     * 实际参与渲染的块数由 activePool 控制 —— 低画质 7 块。 */
    const TRACK = SIM.TRACK_GEOMETRY;
    const PLAT_PITCH = TRACK.PITCH;
    const POOL = 10;

    /* ---------- 站场范围（buildTrack / buildScenery 共用） ----------
     * 站场在「世界单位」上很长：站台 340 + 咽喉最多 800，换算成里程是二三十公里。
     * 落在这个范围里的区间设施（防护栅栏、电缆槽、公里标、行道树、农田）都不该出现。
     */
    function stationHouseDims(st) {
      const p = Math.max(1, Math.min(20, (st && st.plat) || 2));
      const e = Math.max(0, ((st && st.tracks) || 4) - 2);
      const kind = (st && st.kind) || 'small';
      const big = kind === 'hub' || kind === 'terminal' || kind === 'under';
      const major = kind === 'major' || kind === 'under';
      const bd = big ? 34 : (major ? 26 : 20);
      const lastPlatform = p > 0 ? PLATFORM_X + (p - 1) * PLAT_PITCH + 4.5 : 0;
      const fx = Math.max(e * PLAT_PITCH + 3.2, lastPlatform + 2.4) + 6;
      return { bd:bd, fx:fx, bx:fx + bd / 2 + .25 };
    }
    function yardOfStation(st) {
      if (st.kind === 'yard') return { w: 6, l: .25 };
      const p = Math.max(1, Math.min(20, st.plat || 2));
      const e = Math.max(0, (st.tracks || 4) - 2);
      const house = stationHouseDims(st);
      const buildingEdge = house.bx + house.bd / 2 + 8;
      return { w: Math.max(Math.max(p, e + 1) * PLAT_PITCH + 14, buildingEdge),
        l: (TRACK.throatLength(st) + 30) / U_PER_KM };
    }
    function yardHalfAtKm(kmv) {
      const sts = line.stations;
      let lo = 0, hi = sts.length - 1, near = 0;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (sts[mid].km <= kmv) { near = mid; lo = mid + 1; } else hi = mid - 1;
      }
      for (let k = near - 2; k <= near + 2; k++) {
        if (k < 0 || k >= sts.length) continue;
        const st = sts[k], yi = yardOfStation(st);
        if (Math.abs(st.km - kmv) <= yi.l) return yi.w;
      }
      return 0;
    }
    let activePool = 8;
    let perfMode = false;   // APK 极简模式：更小的可视范围 + 更稀的景物
    // 中国铁路复线靠左行车：本务线 x=0 定义为左线，对向线在 +x 侧；
    // 整组镜像后站台/站房落到本务左侧（-x），与「靠左」一致。
    const root = new T.Group(); root.name='world'; root.scale.x=-1; scene.add(root);
    let weatherId='clear', flashT=0, thunderT=0;
    const M = Object.create(null);
    function mat(key, color, opt){
      if(!M[key]) M[key] = U.mat(color, opt);
      return M[key];
    }
    function tex(key, fn){
      if(!M['tex_'+key]) M['tex_'+key] = fn();
      return M['tex_'+key];
    }
    const ballastTex = tex('ballast',()=>U.grain({base:'#8f9391',size:256,amount:.20,seed:31,repeat:[1,6]}));
    const slabTex    = tex('slab',()=>U.grain({base:'#a9aca8',size:256,amount:.10,seed:17,repeat:[1,20]}));
    const platformTex= tex('platform',()=>{
      const SZ=512, c=U.canvas(SZ,SZ), x=c.getContext('2d');
      x.fillStyle='#a3a29a'; x.fillRect(0,0,SZ,SZ);
      const cell=SZ/8;
      for(let j=0;j<8;j++)for(let i=0;i<8;i++){
        x.fillStyle=(i+j)%2?'#abaaa2':'#9b9a92';
        x.fillRect(i*cell+1,j*cell+1,cell-2,cell-2);
        x.strokeStyle='rgba(74,74,70,.46)'; x.lineWidth=1;
        x.strokeRect(i*cell+.5,j*cell+.5,cell,cell);
        /* 每块瓷砖再加一道浅倒角，近看才有「石材」的立体感 */
        x.strokeStyle='rgba(255,255,255,.16)'; x.lineWidth=2;
        x.strokeRect(i*cell+3,j*cell+3,cell-6,cell-6);
      }
      const rnd=U.rng(53);
      for(let i=0;i<3600;i++){
        x.fillStyle=rnd()>.5?'rgba(255,255,255,.06)':'rgba(0,0,0,.05)';
        x.fillRect(rnd()*SZ|0,rnd()*SZ|0,2,2);
      }
      return U.texture(c,{repeat:true,repeatX:[2,48]});
    });
    const tactileTex = tex('tactile',()=>{
      const c=U.canvas(64,64),x=c.getContext('2d');
      x.fillStyle='#dda724'; x.fillRect(0,0,64,64);
      for(let j=6;j<64;j+=12)for(let i=6;i<64;i+=12){
        x.fillStyle='#f0c444'; x.beginPath(); x.arc(i,j,3.6,0,7); x.fill();
        x.fillStyle='rgba(120,80,10,.28)'; x.beginPath(); x.arc(i+1,j+1,3.0,0,7); x.fill();
      }
      return U.texture(c,{repeat:true,repeatX:[1,60]});
    });
    const brownTex = tex('brown',()=>{
      const c=U.canvas(128,128),x=c.getContext('2d');
      x.fillStyle='#8d5b47'; x.fillRect(0,0,128,128);
      for(let i=0;i<128;i+=3){
        x.fillStyle='rgba(42,22,18,.36)'; x.fillRect(i,0,1.2,128);
        x.fillStyle='rgba(206,158,132,.14)'; x.fillRect(i+1.4,0,.6,128);
      }
      return U.texture(c,{repeat:true,repeatX:[1,60]});
    });
    const roofTex = tex('roofgrid',()=>{
      const c=U.canvas(256,256),x=c.getContext('2d');
      x.fillStyle='#5b636d'; x.fillRect(0,0,256,256);
      x.strokeStyle='rgba(228,236,244,.34)'; x.lineWidth=1.1;
      for(let i=0;i<=256;i+=16){x.beginPath();x.moveTo(i,0);x.lineTo(i,256);x.stroke();}
      for(let j=0;j<=256;j+=16){x.beginPath();x.moveTo(0,j);x.lineTo(256,j);x.stroke();}
      x.strokeStyle='rgba(150,170,190,.26)'; x.lineWidth=.6;
      for(let i=0;i<=256;i+=8){x.beginPath();x.moveTo(i,0);x.lineTo(i,256);x.stroke();}
      const r=U.rng(88);
      for(let i=0;i<34;i++){
        const px=r()*256|0,py=r()*256|0;
        const g=x.createRadialGradient(px,py,0,px,py,5);
        g.addColorStop(0,'rgba(255,247,220,.95)'); g.addColorStop(1,'rgba(255,247,220,0)');
        x.fillStyle=g; x.fillRect(px-5,py-5,10,10);
      }
      return U.texture(c,{repeat:true,repeatX:[3,12]});
    });
    const glassTex = tex('glass',()=>{
      const c=U.canvas(256,256),x=c.getContext('2d');
      x.fillStyle='#294760'; x.fillRect(0,0,256,256);
      for(let j=0;j<8;j++)for(let i=0;i<8;i++){
        const g=x.createLinearGradient(i*32,j*32,i*32+32,j*32+32);
        g.addColorStop(0,'#4d7f9f'); g.addColorStop(.5,'#2b5475'); g.addColorStop(1,'#6a96b3');
        x.fillStyle=g; x.fillRect(i*32+1,j*32+1,30,30);
        x.fillStyle='rgba(255,255,255,.09)'; x.fillRect(i*32+2,j*32+2,6,26);
      }
      return U.texture(c,{repeat:true,repeatX:[10,2]});
    });
    const winTex = tex('window',()=>{
      const c=U.canvas(64,64),x=c.getContext('2d');
      x.fillStyle='#dfe4e5'; x.fillRect(0,0,64,64);
      for(let j=0;j<8;j++)for(let i=0;i<8;i++){
        x.fillStyle=((i*7+j*13)%5)<3?'#436f8e':'#263f54';
        x.fillRect(i*8+2,j*8+2,5,4);
      }
      return U.texture(c,{repeat:true,repeatX:[3,6]});
    });
    const groundMarkTex = tex('gapmark',()=>{
      const c=U.canvas(512,300),x=c.getContext('2d');
      x.fillStyle='#e7be25'; x.fillRect(0,0,512,300);
      x.strokeStyle='#3a2c08'; x.lineWidth=8; x.strokeRect(12,12,488,276);
      x.fillStyle='#26200c'; x.textAlign='center';
      x.font='bold 64px "PingFang SC",sans-serif'; x.fillText('小心站台间隙',256,132);
      x.font='bold 32px sans-serif'; x.fillText('CAUTION!  MIND THE GAP',256,194);
      x.font='22px sans-serif'; x.fillText('请勿靠近 · 注意安全',256,246);
      return U.texture(c);
    });
    const crhMarkTex = tex('crhmark',()=>{
      const c=U.canvas(256,256),x=c.getContext('2d');
      x.fillStyle='#0f4c8a'; x.beginPath(); x.arc(128,128,118,0,7); x.fill();
      x.strokeStyle='#f0c33c'; x.lineWidth=9; x.beginPath(); x.arc(128,128,106,0,7); x.stroke();
      x.fillStyle='#fff'; x.textAlign='center'; x.font='bold 60px sans-serif'; x.fillText('CRH',128,138);
      x.font='24px sans-serif'; x.fillText('和谐号',128,180);
      return U.texture(c);
    });
    // 地面细颗粒（乘算到各分区基色上，避免大面积纯色塑料感）
    const leafTex = tex('leaf',()=>U.grain({base:'#ffffff',size:128,amount:.34,grain:2,seed:191}));
    const groundTex = tex('ground',()=>U.grain({base:'#ffffff',size:256,amount:.12,grain:2,seed:71,repeat:[18,6]}));
    // 农田垄作纹理：浅色垄背 + 深色垄沟
    const cropTex = tex('crop',()=>{
      const c=U.canvas(128,128),x=c.getContext('2d');
      x.fillStyle='#ffffff'; x.fillRect(0,0,128,128);
      for(let j=0;j<128;j+=8){
        x.fillStyle='rgba(255,255,255,.22)'; x.fillRect(0,j,128,3);
        x.fillStyle='rgba(0,0,0,.16)';      x.fillRect(0,j+5,128,2);
        x.fillStyle='rgba(0,0,0,.05)';      x.fillRect(0,j+7,128,1);
      }
      const r=U.rng(613);
      for(let i=0;i<1400;i++){
        x.fillStyle=r()>.5?'rgba(255,255,255,.10)':'rgba(0,0,0,.08)';
        x.fillRect(r()*128|0,r()*128|0,2,2);
      }
      return U.texture(c,{repeat:true,repeatX:[7,7]});
    });
    const shadowTex = tex('shadow',()=>{
      const c=U.canvas(128,128),x=c.getContext('2d');
      const g=x.createRadialGradient(64,64,2,64,64,62);
      g.addColorStop(0,'rgba(0,0,0,.46)'); g.addColorStop(.55,'rgba(0,0,0,.22)');
      g.addColorStop(1,'rgba(0,0,0,0)');
      x.fillStyle=g; x.fillRect(0,0,128,128);
      return U.texture(c);
    });
    const shadeTex = tex('shade',()=>{
      const c=U.canvas(64,64),x=c.getContext('2d');
      const g=x.createLinearGradient(0,0,64,0);
      g.addColorStop(0,'rgba(0,0,0,0)'); g.addColorStop(.16,'rgba(8,14,20,.30)');
      g.addColorStop(.84,'rgba(8,14,20,.30)'); g.addColorStop(1,'rgba(0,0,0,0)');
      x.fillStyle=g; x.fillRect(0,0,64,64);
      return U.texture(c);
    });
    const cloudTex = tex('cloud',()=>{
      const c=U.canvas(256,128),x=c.getContext('2d');
      x.clearRect(0,0,256,128);
      function puff(cx,cy,r,a){
        const g=x.createRadialGradient(cx-r*.18,cy-r*.22,r*.08,cx,cy,r);
        g.addColorStop(0,'rgba(255,255,255,'+a+')');
        g.addColorStop(.48,'rgba(250,253,255,'+(a*.62)+')');
        g.addColorStop(.78,'rgba(240,247,255,'+(a*.22)+')');
        g.addColorStop(1,'rgba(240,247,255,0)');
        x.fillStyle=g; x.beginPath(); x.arc(cx,cy,r,0,Math.PI*2); x.fill();
      }
      /* 云体沿微微下弯的拱形展开：中部隆起、两翼逐级压低，与流线型车头轮廓呼应。 */
      for(let i=0;i<11;i++){
        const u=i/10, arc=Math.sin(Math.PI*u);
        const cx=28+u*200, cy=88-34*arc+(i%2?5:-4);
        const r=19+17*arc+(i%3)*2.4;
        puff(cx,cy,r,.58);
      }
      for(let i=0;i<7;i++){
        const u=i/6, cx=44+u*168;
        puff(cx,92-7*Math.sin(Math.PI*u),21+7*Math.sin(Math.PI*u),.48);
      }
      return U.texture(c);
    });

    const MAT = {
      ballast: new T.MeshStandardMaterial({map:ballastTex,roughness:.96}),
      slab: new T.MeshStandardMaterial({map:slabTex,roughness:.9}),
      rail: mat('rail',0x59616a,{roughness:.36,metalness:.82}),
      railHead: mat('railHead',0xe2e9ef,{roughness:.14,metalness:.95}),
      sleeper: mat('sleeper',0x565b5c,{roughness:.95}),
      steel: mat('steel',0x98a4ae,{roughness:.48,metalness:.6}),
      steelDark: mat('steelDark',0x4c5660,{roughness:.5,metalness:.62}),
      wire: mat('wire',0x59636b,{roughness:.35,metalness:.82}),
      wireHi: mat('wireHi',0x87929b,{roughness:.36,metalness:.8}),
      insulator: mat('insulator',0xd9d3c4,{roughness:.66,metalness:.04}),
      concrete: mat('concrete',0xa9aeae,{roughness:.92}),
      platformTop: new T.MeshStandardMaterial({map:platformTex,roughness:.88}),
      platformSide: mat('platformSide',0x8f9396,{roughness:.9}),
      tactile: new T.MeshStandardMaterial({map:tactileTex,roughness:.86}),
      brown: new T.MeshStandardMaterial({map:brownTex,roughness:.9}),
      whiteLine: new T.MeshBasicMaterial({color:0xf6f6f1}),
      roof: new T.MeshStandardMaterial({map:roofTex,roughness:.7,metalness:.2,side:T.DoubleSide}),
      glass: new T.MeshStandardMaterial({map:glassTex,roughness:.26,metalness:.44,side:T.DoubleSide}),
      white: mat('white',0xe4e9ed,{roughness:.46,metalness:.24}),
      frame: mat('frame',0xb6c1ca,{roughness:.4,metalness:.55}),
      wall: mat('wall',0xdde1e0,{roughness:.9}),
      wallWarm: mat('wallWarm',0xd8cdb8,{roughness:.92}),
      tile: mat('tile',0x8b5546,{roughness:.86}),
      tileGray: mat('tileGray',0x59616a,{roughness:.86}),
      wood: mat('wood',0x6b4b32,{roughness:.92}),
      leaf: new T.MeshStandardMaterial({map:leafTex,color:0x4a7a3d,roughness:.96}),
      leaf2: new T.MeshStandardMaterial({map:leafTex,color:0x5d8c45,roughness:.96}),
      leaf3: new T.MeshStandardMaterial({map:leafTex,color:0x3b6c36,roughness:.96}),
      leafPine: new T.MeshStandardMaterial({map:leafTex,color:0x365f38,roughness:.96}),
      water: new T.MeshStandardMaterial({color:0x5a91ae,roughness:.24,metalness:.28,transparent:true,opacity:.86,side:T.DoubleSide}),
      barrier: new T.MeshStandardMaterial({color:0xb7cbd2,roughness:.24,metalness:.15,transparent:true,opacity:.42,side:T.DoubleSide}),
      dark: mat('dark',0x222931,{roughness:.7,metalness:.3}),
      black: mat('black',0x11161c,{roughness:.8}),
      yellow: mat('yellow',0xe3ae28,{roughness:.7}),
      red: new T.MeshBasicMaterial({color:0xff3b30}),
      green: new T.MeshBasicMaterial({color:0x36d35a}),
      amber: new T.MeshBasicMaterial({color:0xffca2d}),
      lampOff: mat('lampOff',0x2b3238,{roughness:.6})
    };

    /* ---------- 阴影标记（真实日照投影） ----------
     * 实体几何投射阴影、地面与站台接收；玻璃 / 声屏障 / 水面 / 灯带不投影，
     * 否则会出现不透明的假影子。低画质时渲染器整体关闭阴影，这里无需再判断。
     */
    function markShadows(group){
      group.traverse(o=>{
        if(!o.isMesh && !o.isInstancedMesh) return;
        const mats=Array.isArray(o.material)?o.material:[o.material];
        for(let i=0;i<mats.length;i++){
          const m=mats[i];
          if(m && m.transparent && (m.opacity===undefined || m.opacity<.92)){
            o.castShadow=false; o.receiveShadow=false; return;
          }
        }
        o.receiveShadow=true;
        const gt=o.geometry && o.geometry.type;
        o.castShadow = gt!=='PlaneGeometry' && gt!=='LineSegments';
      });
    }

    /* ---------- 天空 / 光照 / 环境反射 ---------- */
    const skyDay = U.gradient([[0,'#1f5fa8'],[.22,'#3d80c2'],[.44,'#7cb0da'],[.62,'#b6d6ea'],[.80,'#dfeaf0'],[1,'#e9ece2']]);
    const skyDusk= U.gradient([[0,'#232f5e'],[.26,'#5b5188'],[.50,'#a86c86'],[.70,'#d99489'],[.86,'#eebd9c'],[1,'#f3d6b4']]);
    const skyNight=U.gradient([[0,'#050d1c'],[.30,'#0d1b33'],[.55,'#1b2c46'],[.78,'#2f4159'],[1,'#43505e']]);
    // 环境球：天顶亮、地平线灰、地面暗，带一处太阳高光，给金属车身真实反射
    function envTexture(sunHex, glowHex, groundHex){
      const c=U.canvas(512,256), x=c.getContext('2d');
      const g=x.createLinearGradient(0,0,0,256);
      g.addColorStop(0, glowHex); g.addColorStop(.30,'#b9c6d4');
      g.addColorStop(.48,'#e6edf4'); g.addColorStop(.52,groundHex);
      g.addColorStop(1,'#2a3038');
      x.fillStyle=g; x.fillRect(0,0,512,256);
      const sg=x.createRadialGradient(150,74,2,150,74,150);
      sg.addColorStop(0,'rgba(255,255,255,.95)');
      sg.addColorStop(.18,sunHex+'cc'); sg.addColorStop(.55,sunHex+'44');
      sg.addColorStop(1,'rgba(255,255,255,0)');
      x.fillStyle=sg; x.fillRect(0,0,512,256);
      // 压暗环境球：IBL 只做柔和补光与金属反射，主光比交给太阳
      x.fillStyle='rgba(10,14,20,.62)'; x.fillRect(0,0,512,256);
      const t=U.texture(c); t.mapping=T.EquirectangularReflectionMapping;
      return t;
    }
    const envMapCache={};
    function buildEnv(key, a, b, c){
      if(envMapCache[key]!==undefined) return envMapCache[key];
      envMapCache[key]=null;
      try{
        const pmrem=new T.PMREMGenerator(renderer);
        pmrem.compileEquirectangularShader();
        envMapCache[key]=pmrem.fromEquirectangular(envTexture(a,b,c)).texture;
        pmrem.dispose();
      }catch(e){ /* 老显卡不支持 PMREM 时降级为纯灯光 */ }
      return envMapCache[key];
    }
    scene.environment=buildEnv('day','#ffe9b8','#dae9f8','#6c7176');

    const fogColor=new T.Color(0xbfd2df);
    scene.fog=new T.FogExp2(fogColor,0.0020);
    scene.background=skyDay;
    const hemi=new T.HemisphereLight(0xdce9f6,0x4a5247,.46); scene.add(hemi);
    const sun=new T.DirectionalLight(0xfff3e0,1.55); sun.position.set(-80,140,-60); scene.add(sun);
    const fill=new T.DirectionalLight(0xbcd9f2,.22); fill.position.set(70,50,90); scene.add(fill);
    scene.add(fill.target);
    // 太阳投影：正交阴影相机跟随列车，覆盖 ~±110m 的近景
    sun.castShadow=true;
    sun.shadow.mapSize.set(1536,1536);
    sun.shadow.camera.left=-78; sun.shadow.camera.right=78;
    sun.shadow.camera.top=84;  sun.shadow.camera.bottom=-84;
    sun.shadow.camera.near=5;   sun.shadow.camera.far=460;
    sun.shadow.bias=-0.0006;
    sun.shadow.normalBias=0.03;
    sun.shadow.camera.updateProjectionMatrix();
    scene.add(sun.target);
    // 太阳光晕（贴近地平线的柔光）
    const haloCanvas=U.canvas(256,256); {
      const hx=haloCanvas.getContext('2d');
      const rg=hx.createRadialGradient(128,128,0,128,128,126);
      rg.addColorStop(0,'rgba(255,250,232,.95)');
      rg.addColorStop(.10,'rgba(255,238,200,.55)');
      rg.addColorStop(.34,'rgba(255,226,176,.20)');
      rg.addColorStop(1,'rgba(255,220,170,0)');
      hx.fillStyle=rg; hx.fillRect(0,0,256,256);
    }
    const halo=new T.Sprite(new T.SpriteMaterial({map:U.texture(haloCanvas),transparent:true,
      depthWrite:false,fog:false,blending:T.AdditiveBlending,opacity:.85}));
    halo.scale.set(420,420,1); halo.position.set(-330,180,-900); scene.add(halo);
    const sunBall=new T.Mesh(new T.SphereGeometry(9,16,12),new T.MeshBasicMaterial({color:0xfff0c8,fog:false}));
    sunBall.position.set(-320,220,-620); scene.add(sunBall);
    const stationLamps=[];   // 车站灯（昼夜切换）
    const roofs=[];          // 雨棚屋面（俯瞰机位需临时隐藏）
    let roofsVisible=true;
    function applyRoofs(){
      for(let i=roofs.length-1;i>=0;i--){
        if(!roofs[i].parent) roofs.splice(i,1);
        else roofs[i].visible=roofsVisible;
      }
    }

    /* ---------- 云层（跟随相机，不受雾影响） ---------- */
    const clouds=new T.Group(); scene.add(clouds);
    (function buildClouds(){
      const rnd=U.rng(9271);
      const cloudGeo=(function(){
        const g=new T.PlaneGeometry(1,1,24,6), p=g.attributes.position;
        for(let i=0;i<p.count;i++){
          const x=p.getX(i), y=p.getY(i);
          p.setY(i,y+.16*(4*x*x-.33));
          p.setZ(i,-.10*x*x);
        }
        p.needsUpdate=true; g.computeVertexNormals(); U.owned(g); return g;
      })();
      // 两层云均采用团簇拱形，取消原先细长直条云片
      const layers=[
        {n:8, op:.58, y:[98,172], w:[170,330], h:[54,92], z:[160,1800]},
        {n:5, op:.30, y:[188,255], w:[230,420], h:[62,105], z:[900,2300]}
      ];
      layers.forEach((L,li)=>{
        const cm=new T.MeshBasicMaterial({map:cloudTex,transparent:true,opacity:L.op,
          depthWrite:false,fog:false,side:T.DoubleSide});
        for(let i=0;i<L.n;i++){
          const m=new T.Mesh(cloudGeo,cm);
          m.scale.set(L.w[0]+rnd()*(L.w[1]-L.w[0]),L.h[0]+rnd()*(L.h[1]-L.h[0]),1);
          m.position.set((rnd()-.5)*1300, L.y[0]+rnd()*(L.y[1]-L.y[0]), -(L.z[0]+rnd()*(L.z[1]-L.z[0])));
          m.userData.offX=m.position.x; m.userData.offZ=m.position.z;
          m.userData.drift=3+li*4+rnd()*4;
          m.userData.spin=(rnd()-.5)*.04;
          clouds.add(m);
        }
      });
    })();

    /* ---------- 远景山脊（每 chunk 两侧各一条） ---------- */
    function ridgeMesh(biome,side,seed){
      const seg=28, g=new T.PlaneGeometry(CHUNK*1.6,120,seg,1);
      const pos=g.attributes.position, rnd=U.rng(seed);
      const amp=biome.hill>0?1:0.24;
      const heights=[];
      for(let i=0;i<=seg;i++){
        const u=i/seg;
        const wave=0.55+0.28*Math.sin(u*6.2+seed*.07)+0.17*Math.sin(u*13.7+seed*.13);
        heights.push((16+rnd()*20)*amp*wave);
      }
      for(let i=0;i<pos.count;i++){
        const ix=i% (seg+1);
        const isTop=Math.floor(i/(seg+1))===0;
        pos.setY(i, isTop? heights[ix] : -8);
        pos.setZ(i, isTop? (rnd()-.5)*4 : 0);
      }
      g.computeVertexNormals(); U.owned(g);
      const ridgeCol=new T.Color(biome.mountain).multiplyScalar(.66)
        .lerp(new T.Color(0x7f9aa8),.38);
      const m=new T.Mesh(g,new T.MeshStandardMaterial({
        color:ridgeCol,roughness:1,metalness:0,flatShading:true,fog:false,
        side:T.DoubleSide,transparent:true,opacity:1
      }));
      m.material.userData={owned:true};
      m.position.set(side*(170+rnd()*90),0,CHUNK/2);
      m.rotation.y=side>0?-Math.PI/2:Math.PI/2;
      return m;
    }

    /* ---------- 落地柔影（弥补实时阴影在部分设备上的缺失） ---------- */
    const shadowMat=new T.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false,
      opacity:.62,side:T.DoubleSide});
    function groundShadow(group,list){
      if(!list||!list.length)return null;
      const im=new T.InstancedMesh(GEO.disc,shadowMat,list.length);
      const m=new T.Matrix4(), q=new T.Quaternion().setFromEuler(new T.Euler(-Math.PI/2,0,0));
      const p=new T.Vector3(), s=new T.Vector3();
      list.forEach((it,i)=>{
        p.set(it.x,.035,it.z); s.set(it.r||1.6,(it.r||1.6)*(it.rz||1),1);
        m.compose(p,q,s); im.setMatrixAt(i,m);
      });
      im.instanceMatrix.needsUpdate=true; im.renderOrder=1;
      group.add(im); return im;
    }

    /* ---------- 每块轨道 + 接触网 ---------- */
    function buildTrack(group, idx){
      const rails=[],heads=[],ties=[],slabs=[],beds=[],clips=[];
      TRACKS.forEach(cx=>{
        beds.push({w:4.2,h:.22,d:CHUNK,x:cx,y:-.11,z:CHUNK/2});
        slabs.push({w:3.15,h:.16,d:CHUNK,x:cx,y:.11,z:CHUNK/2});
        [-.7175,.7175].forEach(dx=>{
          rails.push({w:.075,h:.16,d:CHUNK,x:cx+dx,y:.27,z:CHUNK/2});
          heads.push({w:.11,h:.035,d:CHUNK,x:cx+dx,y:.365,z:CHUNK/2});
        });
        for(let z=.4;z<CHUNK;z+=.75){
          ties.push({w:2.6,h:.10,d:.24,x:cx,y:.22,z:z});
          if(Math.round(z/.75)%3===0) [-.7175,.7175].forEach(dx=>[-1,1].forEach(side=>
            clips.push({w:.16,h:.055,d:.10,x:cx+dx+side*.09,y:.335,z:z})));
        }
        group.add(U.box(group,.22,.10,CHUNK,cx+2.1,.02,CHUNK/2,MAT.concrete));
      });
      U.batch(group,MAT.ballast,beds);
      U.batch(group,MAT.slab,slabs);
      U.batch(group,MAT.rail,rails);
      U.batch(group,MAT.railHead,heads);
      U.batch(group,MAT.sleeper,ties);
      U.batch(group,MAT.steelDark,clips);

      // 接触网：H 型钢柱 + 平腕臂/斜腕臂/绝缘子 + 导线 + 吊弦
      const poles=[],arms=[],ins=[],clamps=[],wires=[],messengers=[],hangers=[];
      // H 型钢柱只布置在最外侧（x=-10.2）；线间 x=-3.2 的近景钢柱会贴着司机视角
      // 扫过整个画面，已移除。外侧钢柱用长腕臂跨过两条股道承托接触网。
      for(let z=POLE_STEP/2;z<CHUNK;z+=POLE_STEP){
        const px=-10.2;
        poles.push({w:.22,h:7.5,d:.26,x:px,y:3.75,z:z});
        poles.push({w:.40,h:.18,d:.40,x:px,y:.09,z:z});
        arms.push({w:7.0,h:.12,d:.12,x:px+3.5,y:6.75,z:z});
        arms.push({w:3.4,h:.10,d:.10,x:px+1.7,y:6.55,z:z});
        ins.push({w:.14,h:.34,d:.14,x:px+6.6,y:6.62,z:z});
        ins.push({w:.12,h:.30,d:.12,x:px+3.2,y:6.45,z:z});
        clamps.push({w:.10,h:.20,d:.10,x:px+1.2,y:5.35,z:z});
      }
      TRACKS.forEach(cx=>{
        [-.13,.13].forEach(dx=>wires.push({w:.018,h:.018,d:CHUNK,x:cx+dx,y:5.30,z:CHUNK/2}));
        messengers.push({w:.026,h:.026,d:CHUNK,x:cx,y:6.90,z:CHUNK/2});
        for(let z=6;z<CHUNK;z+=12.5) hangers.push({w:.012,h:1.6,d:.012,x:cx,y:6.10,z:z});
        // 定位器
        for(let z=POLE_STEP/2;z<CHUNK;z+=POLE_STEP)
          arms.push({w:1.05,h:.05,d:.05,x:cx-1.9,y:5.42,z:z});
      });
      U.batch(group,MAT.steel,poles);
      U.batch(group,MAT.steel,arms);
      U.batch(group,MAT.insulator,ins);
      U.batch(group,MAT.steelDark,clamps);
      U.batch(group,MAT.wire,wires);
      U.batch(group,MAT.wireHi,messengers);
      U.batch(group,MAT.wireHi,hangers);
    }

    /* ---------- 地下区段壳体：道床 / 侧墙 / 顶板 / 灯带 / 洞门 / 覆土 ----------
     * 用于广深港 深圳北—西九龙、西长联络线 北京地下直径线 这类整段地下区间。
     *
     * 关键改动（修「地下段悬空」）：
     *   1) 传 z0/z1 —— 只铺「该块里真正属于地下段」的那一段，
     *      原先按块中点的里程整块判定，会让洞口前后的地面段被隧道壳错误包住；
     *   2) 加**道床底板** —— 原来只有 buildTrack 的薄道床，隧道内两侧地面是空的，
     *      从侧面看列车就像悬在空中；
     *   3) 加**洞门** —— 隧道在块内开始 / 结束处收口（门楣 + 两侧翼墙），
     *      不再出现「隧道凭空开始」的断口；
     *   4) 覆土盖板与城市体块只铺在隧道段范围内，不再盖住相邻地面。
     */
    function buildTunnelShell(group,ug,biome,z0,z1,idx){
      const stationW=line.stations.reduce((w,st)=>{
        if(!(st.under||st.kind==='under'))return w;
        const sz=-(st.km-idx*CHUNK/U_PER_KM)*U_PER_KM;
        if(sz<z0-3||sz>z1+3)return w;
        const tracks=Math.max(2,Math.round(st.tracks||4))-2;
        return Math.max(w,(tracks+1)*PLAT_PITCH+3.8);
      },13.4);
      const W=stationW, H=8.6;
      const L=z1-z0, cz=(z0+z1)/2;
      if(L<=0.6) return;
      /* 隧道壁用深灰：0x9ba1a0 在 ACES 曝光 + 洞内点光下会过曝成纯白板 */
      const wallMat=mat('ugWall',0x5c6367,{roughness:.96});
      const trimMat=mat('ugTrim',0x4b535a,{roughness:.9});
      const floorMat=mat('ugFloor',0x4a5054,{roughness:.98});

      /* 道床底板：填满隧道断面下部，列车不再悬空 */
      U.box(group,W*2+2.6,.55,L,0,-.275,cz,floorMat);
      /* 两侧路基肩（道床到侧墙之间的填充） */
      [-1,1].forEach(s=>{
        U.box(group,W-2.2,.30,L,s*(2.2+(W-2.2)/2),-.15,cz,floorMat);
      });

      [-1,1].forEach(s=>{
        U.box(group,.7,H,L,s*W,H/2,cz,wallMat);
        U.box(group,.55,.45,L,s*(W-.55),6.4,cz,trimMat);            // 电缆槽
        if(s>0) U.box(group,1.6,.9,L,s*(W-1.45),.45,cz,MAT.concrete); // 疏散平台
      });
      U.box(group,W*2+1.4,.6,L,0,H,cz,wallMat);

      /* 洞内补光：两盏点光 + 更亮的顶灯带，保证隧道内可辨识结构而不依赖日照 */
      [cz-L*.3, cz+L*.3].forEach(pz=>{
        const tl=new T.PointLight(0xffeccd,1.35,CHUNK*.9,2);
        tl.position.set(0,H-1.3,pz); group.add(tl);
      });
      /* 顶灯：自发光条带，地下不依赖日照 */
      const lit=new T.MeshBasicMaterial({color:0xfff2d6});
      for(let z=z0+4;z<z1-1;z+=14){
        U.box(group,.52,.12,5.6,-2.7,H-.36,z,lit);
        U.box(group,.52,.12,5.6, 6.7,H-.36,z,lit);
      }

      /* 洞门：隧道在块内开始 / 结束的位置收口 */
      const portalAt=z=>{
        U.box(group,W*2+3.4,1.3,1.6,0,H+.35,z,MAT.concrete);              // 门楣
        [-1,1].forEach(s=>{
          U.box(group,1.3,H+1.4,1.6,s*(W+1.3),(H+1.4)/2,z,MAT.concrete);  // 翼墙
          U.box(group,3.6,.9,1.6,s*(W+2.6),.45,z,MAT.concrete);           // 洞外挡墙
        });
      };
      if(z0>2) portalAt(z0+.4);
      if(z1<CHUNK-2) portalAt(z1-.4);

      /* 覆土盖板：只铺隧道段，严格按 L 长，不越界盖住相邻地面 */
      if(L>4){
        const cover=new T.Mesh(GEO.plane,new T.MeshStandardMaterial({
          color:(biome&&biome.ground)||'#77836a',map:groundTex,roughness:1}));
        cover.material.userData={owned:true};
        cover.rotation.x=-Math.PI/2; cover.scale.set(GROUND_W,L,1);
        cover.position.set(0,H+.55,cz); group.add(cover);
        /* 盖板上的城市体块：高空与立面机位看到的是「城市地表」而不是一块白板 */
        const rnd=U.rng(4400+((ug.from*10)|0));
        const n=Math.max(1,Math.round(7*L/CHUNK));
        const cityMat=new T.MeshStandardMaterial({map:winTex,roughness:.55,metalness:.25});
        for(let i=0;i<n;i++){
          const side=i%2?1:-1;
          const w=10+rnd()*16, h=16+rnd()*40, d=10+rnd()*16;
          const x=side*(W+14+w/2+rnd()*150), z=z0+6+rnd()*(L-12);
          U.box(group,w,h,d,x,H+h/2,z,cityMat);
        }
      }

      group.traverse(o=>{ if(o.isMesh) o.castShadow=false; });
      group.traverse(o=>{ if(o.isMesh && (o.material===wallMat||o.material===trimMat)) o.castShadow=false; });
    }

    /* ---------- 每块景物（田 / 树 / 村 / 山 / 水 / 屏障 / 信号 / 公里标） ---------- */
    /* ==========================================================================
     * 农作物（V1.4）
     * --------------------------------------------------------------------------
     * 目标：田里真的长出「3D 的东西」，而且总 draw call 不升反降。
     * 做法：
     *   1) 田块地面从「一块地一个 Mesh + 一个独立材质」改成每块分块 1 个
     *      InstancedMesh（逐实例颜色仍保留每块地的色差）；
     *   2) 作物只用一个几何（三叶扇面，双面共 12 个三角面）+ 一个材质，
     *      贴图与树冠同为 leafTex、同样开实例色 —— shader 变体与树完全一致，
     *      **不新增 program**（program 数决定首帧编译时间，这个必须守住）；
     *   3) 作物按「行距 × 株距」撒点，肉眼能看出垄行；
     *   4) 数量按画质密度缩放，低画质自动减半；不投影、不接收阴影。
     * ========================================================================== */
    const CROP_TUFT_GEO = (function(){
      const pos=[], uv=[], nor=[];
      function quad(a,b,c,d,n){
        pos.push(a[0],a[1],a[2], b[0],b[1],b[2], c[0],c[1],c[2],
                 a[0],a[1],a[2], c[0],c[1],c[2], d[0],d[1],d[2]);
        uv.push(0,0, 1,0, 1,1, 0,0, 1,1, 0,1);
        for(let k=0;k<6;k++) nor.push(n[0],n[1],n[2]);
      }
      for(let i=0;i<3;i++){
        const th=i*Math.PI/3, c=Math.cos(th), s=Math.sin(th);
        const P=(x,y,z)=>[x*c-z*s, y, x*s+z*c];
        const w0=.075, w1=.014, h=1, lean=.18;
        const a=P(-w0,0,0), b=P(w0,0,0), cc=P(w1+lean,h,0), d=P(-w1+lean,h,0);
        quad(a,b,cc,d,[-s*.9,.35,c*.9]);
        quad(d,cc,b,a,[s*.9,-.35,-c*.9]);
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos,3));
      g.setAttribute('uv', new T.Float32BufferAttribute(uv,2));
      g.setAttribute('normal', new T.Float32BufferAttribute(nor,3));
      g.computeBoundingSphere();
      return g;
    })();

    /* 垄行几何：一条沿 z 向的「作物带」，上缘做成起伏，远看就是一条垄。
     * 每行 16 个三角面，一条垄覆盖一整块地的长度 —— 比逐株撒点便宜两个数量级，
     * 而列车上看农田，本来就是先看到「一条条垄」，再看到叶子。 */
    const CROP_ROW_GEO = (function(){
      const pos=[], uv=[], nor=[];
      const H=[[0,.92],[.2,1.0],[.45,.84],[.7,1.04],[1,.95]];
      [1,-1].forEach(function(sgn){
        for(let i=0;i<H.length-1;i++){
          const z0=H[i][0], h0=H[i][1], z1=H[i+1][0], h1=H[i+1][1];
          const a=[-0.5*sgn,0,z0], b=[-0.5*sgn,0,z1], c=[-0.5*sgn,h1,z1], d=[-0.5*sgn,h0,z0];
          pos.push(a[0],a[1],a[2], b[0],b[1],b[2], c[0],c[1],c[2],
                   a[0],a[1],a[2], c[0],c[1],c[2], d[0],d[1],d[2]);
          uv.push(0,z0, 0,z1, 1,z1, 0,z0, 1,z1, 1,z0);
          for(let k=0;k<6;k++) nor.push(sgn,0,0);
        }
      });
      const g=new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos,3));
      g.setAttribute('uv', new T.Float32BufferAttribute(uv,2));
      g.setAttribute('normal', new T.Float32BufferAttribute(nor,3));
      g.computeBoundingSphere();
      return g;
    })();

    /* 作物档案：按地貌名称关键词挑。宁可粗一点，也不要在田里种错东西。
     * h 株高（米）/ w 株幅 / row 行距 / gap 株距 / col 颜色 */
    const CROPS = [
      { id:'grape', k:/葡萄|吐鲁番/,                    h:.95, w:.9,  row:2.2, gap:.9,  col:['#6f8a3e','#7d9446'] },
      { id:'melon', k:/哈密|瓜/,                        h:.45, w:1.1, row:2.0, gap:1.0, col:['#8aa64e','#93ad57'] },
      { id:'barley',k:/青稞|高原|河湟|祁连/,              h:.75, w:.85,row:1.6, gap:.8,  col:['#c9b465','#b7a35c'] },
      { id:'grass', k:/草原|草甸|牧/,                    h:.55, w:1.0, row:2.4, gap:1.2, col:['#8ea85c','#9db267'] },
      { id:'terrace',k:/梯田|苗岭|云贵|喀斯特/,            h:.60, w:.9,  row:1.8, gap:.9,  col:['#7fb04a','#8cb955'] },
      { id:'rice',  k:/稻|水乡|圩田|江汉|鄱阳|洞庭|成都|江淮/, h:.55, w:.95,row:1.8, gap:.85, col:['#7fb04a','#8cbb54'] },
      { id:'corn',  k:/玉米|松辽|辽河|黑土|东北/,          h:1.70, w:.8,  row:2.6, gap:1.0, col:['#6f9a3c','#7da546'] },
      { id:'rape',  k:/油菜/,                          h:.95, w:.9,  row:2.0, gap:.9,  col:['#e6cf4a','#dcc23f'] },
      { id:'cotton',k:/棉|天山|新疆/,                    h:.85, w:.95, row:2.2, gap:1.0, col:['#d8d5c6','#cdc9b8'] },
      { id:'cane',  k:/甘蔗|雷州|湛江/,                  h:2.10, w:.75, row:2.8, gap:1.0, col:['#7fa049','#88a952'] },
      { id:'tea',   k:/茶|竹林/,                        h:.60, w:1.05, row:2.0, gap:.9,  col:['#4b7439','#557f40'] },
      { id:'citrus',k:/柑橘|南岭|湘南|粤北/,               h:1.10, w:1.1, row:2.6, gap:1.4, col:['#3f6f34','#487a3b'] },
      { id:'apple', k:/苹果|辽东|胶东|果园/,               h:1.20, w:1.1, row:3.0, gap:1.6, col:['#4f7a3a','#588540'] },
      { id:'wheat', k:/麦|华北|黄淮|关中|中原|冀中|鲁西北|胶莱|晋中|平原/, h:.85, w:.9, row:1.6, gap:.8, col:['#d9c46a','#cfba61'] }
    ];
    const CROP_RICE = CROPS.find(c=>c.id==='rice'), CROP_WHEAT = CROPS.find(c=>c.id==='wheat');
    /* 作物总开关：?crops=0 可整片关掉（低端机排障用），默认开 */
    const CROPS_ON = !/[?&]crops=0/.test((global.location && global.location.search) || '');
    function cropOf(biome){
      if(!CROPS_ON || !biome || biome.arid) return null;          // 戈壁不种地
      const name=(biome.name||'')+' '+(biome.id||'');
      for(let i=0;i<CROPS.length;i++) if(CROPS[i].k.test(name)) return CROPS[i];
      return biome.water>.5 ? CROP_RICE : CROP_WHEAT;
    }
    let fieldMatCache=null, cropMatCache=null;
    function fieldMatShared(){
      if(!fieldMatCache) fieldMatCache=new T.MeshStandardMaterial({map:cropTex,roughness:1,metalness:0});
      return fieldMatCache;
    }
    function cropMatShared(){
      if(!cropMatCache) cropMatCache=new T.MeshStandardMaterial({map:leafTex,color:0xffffff,roughness:1,metalness:0});
      return cropMatCache;
    }
    /* 田块地面：整块分块 1 次 draw call */
    function buildFieldMeshes(group, list){
      if(!list.length) return;
      const im=new T.InstancedMesh(GEO.plane, fieldMatShared(), list.length);
      const m=new T.Matrix4(), e=new T.Euler(-Math.PI/2,0,0), q=new T.Quaternion().setFromEuler(e);
      const p=new T.Vector3(), sc=new T.Vector3(), c=new T.Color();
      list.forEach((f,i)=>{
        p.set(f.x,-.10,f.z); sc.set(f.w,f.d,1);
        m.compose(p,q,sc); im.setMatrixAt(i,m);
        c.set(f.col).multiplyScalar(.74*(f.tint||1)); im.setColorAt(i,c);
      });
      im.instanceMatrix.needsUpdate=true;
      if(im.instanceColor) im.instanceColor.needsUpdate=true;
      im.frustumCulled=false; im.receiveShadow=true;
      group.add(im);
    }
    /* 作物撒点：按行距/株距落在田块内。
     * 只在「靠线路的一侧 30 米」内加密 —— 车窗里能看清的只有这一段，
     * 远处田地交给田块地面的垄作纹理，同样的三角面预算能多出三倍可见密度。 */
    function layoutCrops(list, crop, rnd, densityScale){
      const out=[];
      if(!list.length) return out;
      const budget=Math.max(24, Math.round(950*densityScale));
      let area=0;
      list.forEach(f=>{ area += Math.min(f.w, 30) * f.d; });
      if(area<=0) return out;
      list.forEach(f=>{
        const side = f.x<0 ? -1 : 1;
        const bandW = Math.min(f.w*.5, 30);
        const inner = f.x - side*f.w/2;          // 靠近线路的那条边
        const rows = Math.max(1, Math.floor(bandW/crop.row));
        const cols = Math.max(1, Math.floor(f.d/crop.gap));
        const n = Math.min(rows*cols, Math.round(budget*(bandW*f.d)/area));
        for(let k=0;k<n;k++){
          const ri=(rnd()*rows)|0, ci=(rnd()*cols)|0;
          const depth = (ri+.5)*(bandW/rows) + (rnd()-.5)*.25;
          out.push({
            x: inner - side*depth,
            z: f.z-f.d/2+(ci+.5)*(f.d/cols)+(rnd()-.5)*.25,
            h: crop.h*(.80+rnd()*.42),
            w: crop.w*(1.05+rnd()*.4),
            r: rnd()*6.283,
            c: crop.col[(rnd()*crop.col.length)|0],
            v: .90+rnd()*.22
          });
        }
      });
      return out;
    }
    /* 垄行撒点：靠线路一侧每 row 米一条，贯穿田块全长 */
    function layoutRows(list, crop, rnd, densityScale){
      const out=[];
      list.forEach(f=>{
        const side = f.x<0 ? -1 : 1;
        const bandW = Math.min(f.w*.55, 34);
        const inner = f.x - side*f.w/2;
        const rows = Math.max(1, Math.floor(bandW/crop.row));
        for(let r=0;r<rows;r++){
          if(rnd() > .92*densityScale) continue;          // 少量缺行，别像贴图
          const depth=(r+.5)*(bandW/rows);
          out.push({
            x: inner - side*depth,
            z: f.z,
            w: .62+rnd()*.5,
            h: crop.h*(.82+rnd()*.30),
            d: f.d*(.94+rnd()*.06),
            r: 0,
            c: crop.col[(rnd()*crop.col.length)|0],
            v: .92+rnd()*.18
          });
        }
      });
      return out;
    }
    /* 作物本体：撒点 + 垄行各 1 次 draw call，都不投影 */
    function buildCrops(group, items, rows, rowH){
      if(rows && rows.length){
        const im=new T.InstancedMesh(CROP_ROW_GEO, cropMatShared(), rows.length);
        const m=new T.Matrix4(), q=new T.Quaternion(), e=new T.Euler();
        const p=new T.Vector3(), sc=new T.Vector3(), c=new T.Color();
        rows.forEach((it,i)=>{
          e.set(0,it.r||0,0); q.setFromEuler(e);
          p.set(it.x,-.09,it.z); sc.set(it.w,it.h,it.d);
          m.compose(p,q,sc); im.setMatrixAt(i,m);
          c.set(it.c).multiplyScalar(it.v); im.setColorAt(i,c);
        });
        im.instanceMatrix.needsUpdate=true;
        if(im.instanceColor) im.instanceColor.needsUpdate=true;
        im.frustumCulled=false; im.castShadow=false; im.receiveShadow=false;
        group.add(im);
      }
      if(!items.length) return;
      const im=new T.InstancedMesh(CROP_TUFT_GEO, cropMatShared(), items.length);
      const m=new T.Matrix4(), q=new T.Quaternion(), e=new T.Euler();
      const p=new T.Vector3(), sc=new T.Vector3(), c=new T.Color();
      items.forEach((it,i)=>{
        e.set(0,it.r,0); q.setFromEuler(e);
        p.set(it.x,-.09,it.z);
        /* 沿垄向拉长 2.2 倍：一株草叶扇面拉成一段「垄」，相邻实例接成行，
           比等距撒点更像庄稼，同预算下覆盖面大三倍 */
        sc.set(it.w,it.h,it.w*2.2);
        m.compose(p,q,sc); im.setMatrixAt(i,m);
        c.set(it.c).multiplyScalar(it.v); im.setColorAt(i,c);
      });
      im.instanceMatrix.needsUpdate=true;
      if(im.instanceColor) im.instanceColor.needsUpdate=true;
      im.frustumCulled=false; im.castShadow=false; im.receiveShadow=false;
      group.add(im);
    }

    function buildScenery(group,idx,biome){
      const rnd=U.rng(1000+idx*7919);
      const densityScale=(quality==='low'?.42:(quality==='ultra'?1.5:1.0))*(perfMode?.62:1);
      const km0=(idx-1)*CHUNK/U_PER_KM;

      /* ---------- 站场净空 ----------
       * 站场是整片硬化地面（站台 + 到发线 + 咽喉），宽度随站台数增长，
       * 最大的郑州东光到发线就排到 450 世界单位外。以前田 / 树 / 房照铺，
       * 结果「树长在股道中间、草穿过道砟」。这里按里程算出本块的站场半宽，
       * 落在净空内的景物一律不生成。
       */
      const chunkKm1 = km0 + CHUNK / U_PER_KM;
      /* 站场在「世界单位」上很长（站台 340 + 咽喉最多 800），换算成里程是二三十公里，
       * 所以窗口要按 40 km 取，否则清理范围只覆盖站中心附近，咽喉区照样长树。 */
      const stNear = [];
      for (let i = 0; i < line.stations.length; i++) {
        const st = line.stations[i];
        if (st.km > km0 - 40 && st.km < chunkKm1 + 40) stNear.push(st);
      }
      const yardOf = yardOfStation;
      function yardHalfAt(z) {
        if (!stNear.length) return 0;
        const kmv = km0 + z / U_PER_KM;
        for (let i = 0; i < stNear.length; i++) {
          const st = stNear[i], yi = yardOf(st);
          if (Math.abs(st.km - kmv) > yi.l) continue;
          return yi.w;
        }
        return 0;
      }
      const TRACK_CLEAR = 15.2;
      const clearOfYard = (x, z, halfW, trackMin) => {
        const h = yardHalfAt(z), w = halfW || 0;
        if (h && Math.abs(x) <= h + w) return false;
        if (trackMin && Math.abs(x) <= trackMin + w) return false;
        return true;
      };
      const fields=[],furrows=[],water=[],trunks=[],crowns1=[],crowns2=[],pines=[],
            houseW=[],houseR=[],houseD=[],windows=[],walls=[],barriers=[],barrierPosts=[],
            trunks2=[];

      /* 农田 / 稻田水网（戈壁段不生成耕地）
       * V1.4：田块地面 + 作物各合并成 1 次 draw call。
       * 旧版每块地一个 Mesh + 一个独立材质，一块分块 9~14 次绘制；
       * 现在整块分块 1 次（田）+ 1 次（作物），draw call 净减约 10 个。 */
      const fieldList=[], cropSeed=rnd;
      const fieldCount=biome.arid?0:Math.round(9+rnd()*5);
      for(let i=0;i<fieldCount;i++){
        const side=rnd()<.5?-1:1;
        const w=26+rnd()*52, d=34+rnd()*80;
        const x=side*(18+w/2+rnd()*100), z=rnd()*CHUNK;
        if (!clearOfYard(x, z, w/2, TRACK_CLEAR)) continue;
        const col=biome.field[(rnd()*biome.field.length)|0];
        fieldList.push({x:x, z:z, w:w, d:d, col:col, tint:.92+rnd()*.16});
        for(let k=1;k<6;k++) furrows.push({w:w*.92,h:.018,d:.22,x:x,y:-.085,z:z-d/2+k*d/6});
        if(biome.water>.4 && rnd()<biome.water*.35){
          const wm=new T.Mesh(GEO.plane,MAT.water);
          wm.rotation.x=-Math.PI/2; wm.scale.set(w*.36,d*.28,1);
          wm.position.set(x,-.075,z+d*.18); group.add(wm);
        }
      }
      buildFieldMeshes(group, fieldList);
      const cropProfile=cropOf(biome);
      if(cropProfile){
        buildCrops(group,
          layoutCrops(fieldList, cropProfile, cropSeed, densityScale),
          layoutRows(fieldList, cropProfile, cropSeed, densityScale));
      }
      U.batch(group,mat('furrow',0x6d7346,{roughness:1}),furrows);

      // 树木：阔叶球冠 / 针叶锥冠 / 行道树（戈壁大幅稀疏）
      const treeCount=Math.round((34*biome.treeDensity+rnd()*12)*densityScale*(biome.arid?.22:1));
      for(let i=0;i<treeCount;i++){
        const side=rnd()<.5?-1:1, x=side*(21+rnd()*122), z=rnd()*CHUNK;
        if (!clearOfYard(x, z, 2.8, TRACK_CLEAR)) continue;
        const h=4.6+rnd()*5.6, tw=.16+rnd()*.16;
        trunks.push({w:tw,h:h,d:tw,x:x,y:h/2-.05,z:z});
        const kind=rnd();
        if(kind<.26){
          for(let k=0;k<3;k++){
            const cw=(1.55-k*.34)*(1+rnd()*.18);
            pines.push({w:cw,h:2.1-k*.22,d:cw,x:x,y:h*.60+k*.95,z:z});
          }
        }else{
          const cw=1.35+rnd()*.75;
          crowns1.push({w:cw,h:cw*.92,d:cw,x:x,y:h+.35,z:z});
          if(rnd()<.8) crowns2.push({w:cw*.62,h:cw*.60,d:cw*.62,
            x:x+(rnd()-.5)*1.1,y:h+.35+cw*.42,z:z+(rnd()-.5)*1.0});
          if(rnd()<.45) crowns2.push({w:cw*.52,h:cw*.50,d:cw*.52,
            x:x+(rnd()-.5)*1.3,y:h+.35-cw*.30,z:z+(rnd()-.5)*1.1});
        }
      }
      U.batch(group,MAT.wood,trunks);
      const crownGeo=GEO.crown, coneGeo=GEO.cone;
      function inst(geo,m,items,tint){
        if(!items.length)return;
        const im=new T.InstancedMesh(geo,m,items.length);
        const mm=new T.Matrix4(),q=new T.Quaternion(),col=new T.Color();
        items.forEach((it,i)=>{
          mm.compose(new T.Vector3(it.x,it.y,it.z),q,new T.Vector3(it.w,it.h,it.d));
          im.setMatrixAt(i,mm);
          if(tint){
            // 逐棵微调明度与色相，避免整片树冠是同一块绿色
            const v=.80+U.hash(i*3.7+it.z*.013)*.44;
            col.setRGB(v*(.95+U.hash(i*5.1)*.13), v, v*(.90+U.hash(i*9.3)*.16));
            im.setColorAt(i,col);
          }
        });
        im.instanceMatrix.needsUpdate=true;
        if(tint && im.instanceColor) im.instanceColor.needsUpdate=true;
        im.castShadow=true; im.receiveShadow=true;
        group.add(im);
      }
      inst(crownGeo,MAT.leaf,crowns1,true);
      inst(crownGeo,MAT.leaf2,crowns2,true);
      inst(coneGeo,MAT.leafPine,pines,true);
      // 树下柔影：让植被落地，弥补软件渲染下缺失的实时阴影
      groundShadow(group,trunks.map(t=>({x:t.x,z:t.z,r:t.h*.42})));

      // 村落民居：白墙 + 坡顶 + 门窗 + 院墙（戈壁只留稀疏道班房）
      const houseCount=Math.round((3.6*biome.houseDensity+rnd()*3)*densityScale*(biome.arid?.25:1));
      for(let i=0;i<houseCount;i++){
        const side=rnd()<.5?-1:1, x=side*(34+rnd()*98), z=rnd()*CHUNK;
        const w=7+rnd()*6,h=4+rnd()*3,d=6+rnd()*5;
        if (!clearOfYard(x, z, Math.max(w,d)/2, TRACK_CLEAR)) continue;
        houseW.push({w:w,h:h,d:d,x:x,y:h/2,z:z});
        houseR.push({w:w+1.2,h:.7,d:d+1.2,x:x,y:h+.35,z:z,rz:0});
        houseD.push({w:1.4,h:2.3,d:.08,x:x,y:1.15,z:z+d/2+.05});
        for(let k=-1;k<=1;k++) windows.push({w:1.1,h:1.0,d:.07,x:x+k*2.4,y:2.6,z:z+d/2+.05});
        walls.push({w:w+3,h:.9,d:.22,x:x,y:.45,z:z-d/2-2.2});
      }
      U.batch(group,MAT.wall,houseW);
      U.batch(group,MAT.tile,houseR);
      U.batch(group,MAT.dark,houseD);
      U.batch(group,mat('houseWin',0x436f8e,{roughness:.4,metalness:.2}),windows);
      U.batch(group,MAT.wallWarm,walls);
      groundShadow(group,houseW.map(h=>({x:h.x+h.w*.22,z:h.z+h.d*.22,r:h.w*.95})));

      // 声屏障（城市 / 枢纽附近更密）
      const barrierOn = biome.id==='delta' || rnd()<.35;
      if(barrierOn){
        for(const side of [-1,1]){
          for(let z=0;z<CHUNK;z+=12){
            if(!clearOfYard(side*12.5,z+6)) continue;      // 站场内不立声屏障
            barriers.push({w:.10,h:2.7,d:11.4,x:side*12.5,y:2.25,z:z+6});
            barrierPosts.push({w:.16,h:3.1,d:.16,x:side*12.5,y:1.55,z:z});
          }
        }
        U.batch(group,MAT.barrier,barriers);
        U.batch(group,MAT.steel,barrierPosts);
      }

      // 四显示信号机（每 2km 一架，灯位状态按里程确定性给出）
      for(let z=25;z<CHUNK;z+=60){
        const km=km0+z/U_PER_KM;
        const code=Math.floor(km)%17;
        const state=code===5?'GY':code===9?'Y':code===13?'R':'G';
        const x=3.05, back=U.box(group,.62,1.75,.16,x,2.25,z,MAT.black);
        const lamps=state==='GY'?[1,2]:state==='Y'?[2]:state==='R'?[1]:[0];
        [[0,MAT.green],[1,MAT.red],[2,MAT.amber]].forEach((d,i)=>{
          const lit=lamps.indexOf(i)>=0;
          const bulb=new T.Mesh(GEO.disc,lit?d[1]:MAT.lampOff);
          bulb.scale.set(.15,.15,.15);
          bulb.position.set(x,2.85-i*.44,z+.09);
          group.add(bulb);
        });
        U.box(group,.10,1.0,.10,x,1.05,z,MAT.steel);
        U.box(group,.38,.06,.30,x,.55,z,MAT.concrete);
      }
      /* 公里标：每块只立 1 座（块首里程）。
       * 原来每公里 1 座，每座都要一张 256×128 画布贴图 + 一次 draw call：
       * 一块分块 9 座 = 9 次绘制 + 9 张纹理。现在 1 次 + 1 张。
       * 300km/h 下本来也读不清牌号，块首那座足够交代位置。 */
      {
        const km=Math.round(km0);
        const p=U.plate({w:256,h:128,title:'K'+km,sub:'',bg:'#f2f4f2',fg:'#22303a',titleSize:.52,border:'rgba(40,50,60,.5)'});
        p.userData={owned:true};
        const plate=new T.Mesh(GEO.plane,new T.MeshBasicMaterial({map:p,side:T.DoubleSide}));
        plate.material.userData={owned:true};
        plate.scale.set(1.1,.55,1); plate.position.set(-8.4,1.1,2);
        plate.rotation.y=.25; group.add(plate);
        U.box(group,.07,1.1,.07,-8.4,.55,2,MAT.white);
      }
      /* ---- 近景细节：公路 / 车辆 / 行道树 / 绿篱 / 输电塔 / 大棚 / 水渠 ---- */
      (function nearDetail(){
        const roadMat=mat('road',0x747b7f,{roughness:.96});
        const bushMat=mat('bush',0x48793c,{roughness:.98});
        const pylonMat=mat('pylon',0x8e989f,{roughness:.55,metalness:.55});
        const carMats=[mat('carW',0xe8ecef,{roughness:.4,metalness:.3}),
                       mat('carD',0x39485a,{roughness:.4,metalness:.35}),
                       mat('carR',0xa8362f,{roughness:.45,metalness:.25})];
        const road=[],dash=[],cars=[],carTops=[],bush=[],hedgeTrunk=[],pylon=[],cross=[],greenhouse=[],canal=[];
        [-1,1].forEach(side=>{
          const rx=side*27;
          /* 公路 / 行道树 / 绿篱都按 30 单位分段判断：站场内不穿过境公路，
             否则会出现「树和柏油路横在股道中间」。 */
          for(let z=0;z<CHUNK;z+=30){
            if(!clearOfYard(rx, z+15)) continue;
            road.push({w:7,h:.06,d:30,x:rx,y:-.105,z:z+15});
          }
          for(let z=0;z<CHUNK;z+=13){ if(clearOfYard(rx,z)) dash.push({w:.14,h:.012,d:4,x:rx,y:-.068,z:z}); }
          // 路肩绿篱 / 行道树（全部保持在轨道净空之外）
          for(let z=4;z<CHUNK;z+=9){
            if(!clearOfYard(side*20.5,z,1.0,TRACK_CLEAR)) continue;
            bush.push({w:1.0+rnd()*.5,h:.9+rnd()*.5,d:1.0+rnd()*.5,x:side*20.5,y:.45,z:z+(rnd()-.5)*2});
          }
          for(let z=14;z<CHUNK;z+=31){
            if(!clearOfYard(side*22,z,1.5,TRACK_CLEAR)) continue;
            hedgeTrunk.push({w:.16,h:2.3,d:.16,x:side*22.0,y:1.15,z:z});
            bush.push({w:1.3,h:1.25,d:1.3,x:side*22.0,y:2.9,z:z});
          }
          // 公路车辆
          for(let k=0;k<3;k++){
            const cz=rnd()*CHUNK, cx=rx+(rnd()-.5)*3.2;
            if(!clearOfYard(cx,cz)) continue;
            cars.push({w:1.75,h:.72,d:3.7,x:cx,y:.30,z:cz});
            carTops.push({w:1.5,h:.55,d:1.9,x:cx,y:.88,z:cz-.2});
          }
          // 平行水渠（江南 / 黄淮水网）
          if(biome.water>.3 && !yardHalfAt(CHUNK/2)) canal.push({w:1.5,h:.04,d:CHUNK,x:side*20.5,y:-.09,z:CHUNK/2});
        });
        U.batch(group,roadMat,road);
        U.batch(group,MAT.whiteLine,dash);
        inst(GEO.crown,bushMat,bush,true);
        U.batch(group,MAT.wood,hedgeTrunk);
        U.batch(group,mat('canal',0x5a91ae,{roughness:.3,metalness:.2,transparent:true,opacity:.8}),canal);
        cars.forEach((c,i)=>{
          U.box(group,c.w,c.h,c.d,c.x,c.y,c.z,carMats[i%carMats.length]);
          const t=carTops[i];
          U.box(group,t.w,t.h,t.d,t.x,t.y,t.z,MAT.glass);
        });
        // 输电塔（格构架 + 三层横担 + 绝缘子）
        if(rnd()<.7){
          const px=(rnd()<.5?-1:1)*(62+rnd()*46), pz=rnd()*CHUNK;
          const h=20+rnd()*8;
          [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(d=>{
            pylon.push({w:.16,h:h,d:.16,x:px+d[0]*2.4,y:h/2,z:pz+d[1]*2.4,rx:d[1]*.035,rz:-d[0]*.035});
          });
          for(let k=1;k<=3;k++) cross.push({w:9-k*.8,h:.14,d:.14,x:px,y:h-k*4.2,z:pz});
          U.batch(group,pylonMat,pylon);
          U.batch(group,pylonMat,cross);
          for(let k=1;k<=3;k++)[-3.6,3.6].forEach(sx=>{
            U.cyl(group,.09,.09,.5,7,MAT.insulator,px+sx,h-k*4.2-.35,pz);
          });
          const lg=new T.BufferGeometry().setFromPoints([
            new T.Vector3(px-3.6,h-4.2,pz),new T.Vector3(px-3.6,h-4.2,pz-CHUNK*.5),
            new T.Vector3(px+3.6,h-4.2,pz),new T.Vector3(px+3.6,h-4.2,pz-CHUNK*.5)
          ]); U.owned(lg);
          group.add(new T.LineSegments(lg,new T.LineBasicMaterial({color:0x5d6870})));
        }
        // 温室大棚（圆弧拱棚，透明薄膜）
        if(biome.id==='jiangnan'||biome.id==='huai'||biome.id==='delta'){
          const gm=new T.MeshStandardMaterial({color:0xc8dfe2,roughness:.35,metalness:.05,
            transparent:true,opacity:.42,side:T.DoubleSide});
          gm.userData={owned:true};
          const arc=new T.CylinderGeometry(2.1,2.1,16,12,1,true,0,Math.PI);
          U.owned(arc);
          for(let k=0;k<3;k++){
            const side=rnd()<.5?-1:1, x=side*(34+rnd()*60), z=rnd()*CHUNK;
            const m=new T.Mesh(arc,gm); m.rotation.z=Math.PI/2; m.rotation.y=Math.PI/2;
            m.position.set(x,1.9,z); group.add(m);
          }
        }
      })();

      /* ---- 高铁沿线设施：防护栅栏 / 电缆槽 / 应答器 / 设备箱 / 跨线桥 / 草丛 ---- */
      const inYard = idx == null ? false : yardHalfAtKm((idx - .5) * CHUNK / U_PER_KM) > 0;
      (function lineSide(){
        if (inYard) return;              // 站场内：道砟 + 股道，不立栅栏、不铺电缆槽
        const fence=[],fenceWire=[],trough=[],lids=[],balise=[],grass=[];
        const fenceMat=mat('fence',0xd2d5d2,{roughness:.78,metalness:.12});
        const wireMat=mat('fenceWire',0x9aa2a8,{roughness:.45,metalness:.72});
        for(const side of [-1,1]){
          for(let z=0;z<CHUNK;z+=3.2) fence.push({w:.09,h:1.5,d:.09,x:side*13.9,y:.66,z:z});
          [.52,.96,1.36].forEach(y=>fenceWire.push({w:.035,h:.03,d:CHUNK,x:side*13.9,y:y,z:CHUNK/2}));
          // 电缆槽（近侧在正线与站台之间，远侧在邻线外侧）
          const tx=side>0?2.30:-9.45;
          trough.push({w:.46,h:.24,d:CHUNK,x:tx,y:.09,z:CHUNK/2});
          lids.push({w:.50,h:.05,d:CHUNK,x:tx,y:.225,z:CHUNK/2});
        }
        U.batch(group,fenceMat,fence);
        U.batch(group,wireMat,fenceWire);
        U.batch(group,MAT.concrete,trough);
        U.batch(group,mat('troughLid',0x6d7478,{roughness:.72,metalness:.28}),lids);
        // 应答器（轨道中央的黄色小箱）
        for(let z=40;z<CHUNK;z+=110) balise.push({w:.62,h:.14,d:.38,x:0,y:.44,z:z});
        U.batch(group,mat('balise',0xdfae26,{roughness:.62}),balise);

        // 沿线设备箱（信号 / 通信 / 变电），带柜门分缝
        const cabs=[],doors=[];
        for(let k=0;k<2;k++){
          const side=rnd()<.5?-1:1, cx=side*(10.8+rnd()*1.6), cz=20+rnd()*(CHUNK-40);
          cabs.push({w:1.05,h:1.7,d:.72,x:cx,y:.85,z:cz});
          cabs.push({w:1.55,h:.10,d:.86,x:cx,y:1.74,z:cz});
          doors.push({w:.02,h:1.4,d:.56,x:cx+side*.53,y:.85,z:cz});
        }
        U.batch(group,mat('cabinet',0xb9c0c2,{roughness:.55,metalness:.35}),cabs);
        U.batch(group,mat('cabDoor',0x8b9296,{roughness:.6,metalness:.4}),doors);

        // 跨线公路桥：给平原段制造纵深
        if(rnd()<.26){
          const z=24+rnd()*(CHUNK-48), dy=8.7;
          U.box(group,76,1.05,8.6,0,dy,z,MAT.concrete);
          U.box(group,76,.22,9.0,0,dy+.62,z,mat('deckTop',0x8f9498,{roughness:.95}));
          [-1,1].forEach(s=>{
            U.box(group,76,.82,.10,0,dy+.98,z+s*4.3,MAT.steel);
            [18,31].forEach(px=>U.box(group,2.2,dy-.6,2.2,s*px,(dy-.6)/2+.25,z,MAT.concrete));
          });
          for(let k=-7;k<=7;k++){
            [-1,1].forEach(s=>U.box(group,.09,.9,.09,k*5,dy+.95,z+s*4.3,MAT.steel));
          }
        }

        // 路肩草丛：只长在防护栅栏外，轨道和道床净空内不生成
        if(quality==='high'){
          for(let i=0;i<240;i++){
            const side=rnd()<.5?-1:1, gx=side*(16.6+rnd()*58), gz=rnd()*CHUNK;
            if(!clearOfYard(gx,gz,.35,TRACK_CLEAR)) continue;
            const gh=.20+rnd()*.34;
            grass.push({w:.13+rnd()*.16,h:gh,d:.13+rnd()*.16,x:gx,y:gh/2-.12,z:gz});
          }
          inst(GEO.cone,mat('grass',0x577f38,{roughness:1,flatShading:true}),grass);
        }
      })();

      /* ---- 兰新沿线专属：戈壁 / 风车阵 / 雪山 / 火焰山 / 绿洲 ----
       * 这些标志物只有在 biome 声明了对应字段时才生成，京广 / 广深港不受影响。 */
      (function biomeExtras(){
        const rnd2=U.rng(9000+idx*3571);
        // 戈壁：砾石滩 + 风蚀雅丹残丘 + 孤石
        if(biome.arid){
          const gravel=[],rocks=[];
          for(let i=0;i<26;i++){
            const side=rnd2()<.5?-1:1, x=side*(20+rnd2()*160), z=rnd2()*CHUNK;
            gravel.push({w:4+rnd2()*16,h:.05,d:3+rnd2()*10,x:x,y:-.105,z:z,
              ry:(rnd2()-.5)*.4});
          }
          for(let i=0;i<15;i++){
            const side=rnd2()<.5?-1:1, x=side*(24+rnd2()*135), z=rnd2()*CHUNK;
            const h=2.2+rnd2()*7;
            rocks.push({w:2+rnd2()*5,h:h,d:2+rnd2()*4,x:x,y:h/2-.1,z:z});
          }
          U.batch(group,mat('gobiGravel',0xa89572,{roughness:1}),gravel);
          U.batch(group,mat('gobiRock',0xb49d78,{roughness:1,flatShading:true}),rocks);
          groundShadow(group,rocks.map(r=>({x:r.x,z:r.z,r:r.w*1.1})));
        }
        // 风车阵（达坂城 / 烟墩）：塔筒 + 机舱 + 三叶
        if(biome.windFarm){
          const towers=[],nacs=[],blades=[];
          const n=9+Math.round(rnd2()*6);
          for(let i=0;i<n;i++){
            const side=i%2?1:-1, x=side*(52+rnd2()*105), z=rnd2()*CHUNK;
            const h=34+rnd2()*18, a=rnd2()*Math.PI*2;
            towers.push({w:1.15,h:h,d:1.15,x:x,y:h/2,z:z});
            nacs.push({w:2.1,h:1.8,d:4.8,x:x,y:h+.8,z:z});
            for(let k=0;k<3;k++){
              const ang=a+k*Math.PI*2/3;
              blades.push({w:.32,h:13,d:.16,x:x,y:h+.8+Math.cos(ang)*6.3,
                z:z+Math.sin(ang)*3.2,rz:ang});
            }
          }
          U.batch(group,mat('wtTower',0xe6eaed,{roughness:.42,metalness:.35}),towers);
          U.batch(group,mat('wtNac',0xdde2e6,{roughness:.42,metalness:.4}),nacs);
          U.batch(group,mat('wtBlade',0xf1f4f6,{roughness:.45,metalness:.22}),blades);
        }
        // 雪山远景：灰蓝山体 + 白色雪线帽
        if(biome.snow>0){
          const bases=[],caps=[];
          const n=4+Math.round(rnd2()*3);
          for(let i=0;i<n;i++){
            const side=rnd2()<.5?-1:1;
            const x=side*(150+rnd2()*140), z=rnd2()*CHUNK;
            const h=(85+rnd2()*95)*biome.snow, r=58+rnd2()*54;
            bases.push({w:r,h:h,d:r*1.15,x:x,y:h/2-5,z:z});
            caps.push({w:r*.54,h:h*.33,d:r*.62,x:x,y:h*.80,z:z});
          }
          U.batch(group,mat('snowBase',0x76828e,{roughness:1,flatShading:true}),bases);
          U.batch(group,mat('snowCap',0xf2f6fa,{roughness:.6,flatShading:true}),caps);
        }
        // 火焰山：赭红色近景山脊 + 横向沟壑
        if(biome.flaming){
          const reds=[],grooves=[];
          for(let i=0;i<9;i++){
            const side=rnd2()<.5?-1:1, x=side*(80+rnd2()*105), z=rnd2()*CHUNK;
            const h=18+rnd2()*28, w=42+rnd2()*56, d=16+rnd2()*18;
            reds.push({w:w,h:h,d:d,x:x,y:h/2-2,z:z,rz:(rnd2()-.5)*.12});
            for(let k=-3;k<=3;k++)
              grooves.push({w:w*.94,h:.55,d:.9,x:x,y:h*.5+k*2.3,z:z+d*.46});
          }
          U.batch(group,mat('flameRock',0xa4472f,{roughness:1,flatShading:true}),reds);
          U.batch(group,mat('flameGroove',0x77301f,{roughness:1}),grooves);
          groundShadow(group,reds.map(r=>({x:r.x,z:r.z,r:r.w*.6})));
        }
        // 绿洲：白杨防风林带 + 葡萄晾房
        if(biome.oasis){
          const trunks=[],crowns=[],sheds=[],lattices=[];
          for(const side of [-1,1]){
            for(let z=0;z<CHUNK;z+=7){
              const x=side*(24+rnd2()*3), h=9+rnd2()*4;
              trunks.push({w:.22,h:h,d:.22,x:x,y:h/2,z:z});
              crowns.push({w:1.25,h:h*.62,d:1.25,x:x,y:h*.72,z:z});
            }
          }
          for(let i=0;i<5;i++){
            const side=rnd2()<.5?-1:1, x=side*(36+rnd2()*42), z=rnd2()*CHUNK;
            const w=7+rnd2()*5,h=5+rnd2()*2,d=9+rnd2()*5;
            sheds.push({w:w,h:h,d:d,x:x,y:h/2,z:z});
            for(let k=-2;k<=2;k++)
              lattices.push({w:w*.9,h:.34,d:.12,x:x,y:h*.55+k*1.0,z:z+d/2+.08});
          }
          U.batch(group,MAT.wood,trunks);
          inst(GEO.crown,mat('poplar',0x7d9a4a,{roughness:.95}),crowns,true);
          U.batch(group,mat('grapeHouse',0xb08b5c,{roughness:.95}),sheds);
          U.batch(group,mat('grapeLattice',0x8a6a40,{roughness:.95}),lattices);
        }
      })();

      // 远山（两层，近层更深）
      if(biome.hill>0 || rnd()<.45){
        group.add(ridgeMesh(biome,-1,idx*13+1));
        group.add(ridgeMesh(biome, 1,idx*13+2));
      }
      /* ---------- 冻土残雪（高寒线专用，biome.frost>0）----------
       * 松嫩平原深季节冻土区（冻结深度 205cm），冬季地表留有残雪：
       * 地面泛白、农田覆雪、路侧堆雪成垄、树木挂雪。
       */
      if(biome.frost>0){
        const snowMat=mat('frostSnow',0xeef3f7,{roughness:.72});
        // 残雪薄层：贴着地表的白色覆盖面，边缘不规则
        const patches=[];
        for(let i=0;i<9;i++){
          const side=rnd()<.5?-1:1;
          const x=side*(16+rnd()*112), z=rnd()*CHUNK;
          const w=22+rnd()*54, d=26+rnd()*72;
          patches.push({w:w,h:.06,d:d,x:x,y:-.085,z:z});
        }
        U.batch(group,snowMat,patches);
        // 路侧堆雪垄（清雪后残留的高堆）
        const drifts=[],driftTops=[];
        for(const side of [-1,1]){
          for(let z=4;z<CHUNK;z+=13){
            const x=side*(13.2+rnd()*.9);
            const h=.45+rnd()*.55, w=1.6+rnd()*1.2;
            drifts.push({w:w,h:h,d:12.5,x:x,y:h/2-.14,z:z+6});
            driftTops.push({w:w*.5,h:h*.4,d:12.5,x:x,y:h*.85,z:z+6});
          }
        }
        U.batch(group,snowMat,drifts);
        U.batch(group,mat('frostTop',0xffffff,{roughness:.6}),driftTops);
        // 积雪压过的树冠：树顶盖一层白
        const caps=[];
        for(let i=0;i<26;i++){
          const side=rnd()<.5?-1:1;
          const x=side*(18+rnd()*118), z=rnd()*CHUNK;
          const h=4.6+rnd()*5.6;
          caps.push({w:1.05+rnd()*.5,h:.34,d:1.05+rnd()*.5,x:x,y:h+1.05,z:z});
        }
        U.batch(group,mat('frostCap',0xe4ecf2,{roughness:.68}),caps);
      }
      // 地面（放在最后添加，但深度测试正常）
      const gm=new T.Mesh(GEO.ground,new T.MeshStandardMaterial({color:biome.ground,map:groundTex,roughness:1}));
      gm.material.userData={owned:true};
      gm.rotation.x=-Math.PI/2; gm.position.set(0,-.16,CHUNK/2); group.add(gm);
    }

    /* ---------- 车站 ---------- */
    const plateCache=Object.create(null);
    function stationPlate(st){
      const key=(line.id||'line')+'|'+st.name;
      if(!plateCache[key]) plateCache[key]=U.plate({
        w:768,h:200,title:st.name+'站',
        sub:(st.kind==='hub'||st.kind==='terminal'||st.kind==='under'? st.plat+'台'+st.tracks+'线 · ':'')+'K'+st.km+' · '+line.name,
        bg:'#0d3a68',fg:'#ffffff',titleSize:.44,border:'rgba(180,220,255,.75)'
      });
      return plateCache[key];
    }
    /* 站房母题：按全线调研资料给每站一个可辨识的建筑语汇 */
    const MOTIF_ROOF = {
      gate:'#8d3b32', wing:'#5d6670', fins:'#7d858c', portal:'#6f7a84', tile:'#7c5b47',
      classic:'#6b5a49', arch7:'#d8cbb2', eave:'#5a636d', wall:'#6f6f6a', ding:'#7f6a45',
      feather:'#8e969d', glass:'#5f7c92', wave:'#a4473c', vessel:'#7a6a52', stone:'#8b8f8c',
      crane:'#c9cfd4', que:'#9c3a30', ship:'#8a4b3c', plain:'#6b737b', boat:'#7a6b5a',
      beam:'#7b848c', eave3:'#5f6a74', scroll:'#cfd3d4', crenel:'#6d6a63', leaf:'#8d9a86',
    };
    /* 暴露内置母题表，供外部校验脚本判断「某 motif 是否已注册」
     * （数据层可用 MOTIF_EXT，线路侧可用 MOTIF_ROOF_EXT 注册屋顶色） */
    SIM.MOTIF_ROOF = MOTIF_ROOF;

    /* ---------- 地下站（福田 / 西九龙）----------
     * 与地面站房的区别：没有雨棚与立面临空面，改为「壳体 + 站厅 + 灯带」；
     * 西九龙（border）额外做口岸大厅与绿化屋顶，福田做 CBD 上盖塔楼。
     */
    function buildUnderStation(group,st){
      const LEN = st.kind==='terminal' ? 300 : 260;
      const PX = PLATFORM_X, uPlat = Math.max(1, Math.min(8, Math.round(st.plat || 2))), uPitch = PLAT_PITCH;
      const uExtra = Math.max(1, Math.min(32, Math.round(st.tracks || 4) - 2));
      const W = Math.max(17.5, (Math.max(uPlat, uExtra) + 1) * uPitch + 3), H = 9.2;
      const wallMat = mat('ugStWall',0xa9afaf,{roughness:.9});
      const bandMat = mat('ugStBand',0x7a6a52,{roughness:.85});
      U.box(group,W*2,.5,LEN+60,0,-.28,0,MAT.concrete);
      [-1,1].forEach(s=>{
        U.box(group,.9,H,LEN+60,s*W,H/2,0,wallMat);
        U.box(group,.14,1.2,LEN+56,s*(W-.52),3.3,0,bandMat);
        U.box(group,.5,.4,LEN+56,s*(W-.88),6.9,0,MAT.steelDark);
      });
      U.box(group,W*2+2,.7,LEN+60,0,H,0,wallMat);
      // 顶板灯带
      const lit = new T.MeshBasicMaterial({color:0xfff4dc});
      for(let z=-LEN/2+8; z<LEN/2; z+=13){
        U.box(group,.5,.12,6.0,-2.4,H-.42,z,lit);
        U.box(group,.5,.12,6.0, 6.9,H-.42,z,lit);
      }
      /* 站台 + 面层：同样按 st.plat 铺（福田 4 台 8 线、西九龙 6 台 12 线）。
         拆成单材质盒子，才能参与 mergeStatic 合批。 */
      for (let k = 0; k < uPlat; k++) {
        const ux = PX + k * uPitch;
        U.box(group,8.4,1.25,LEN,ux,.62,0,MAT.platformSide);
        U.box(group,8.4,.04,LEN,ux,1.252,0,MAT.platformTop);
        U.box(group,.9,.03,LEN,ux+2.4,1.256,0,MAT.tactile);
      }
      /* 地下站与地面站到发线共用股道间距和停车标位置。 */
      (function buildStopMarkU(g){
        const yellow=new T.MeshBasicMaterial({color:0xffdf55});
        const white =new T.MeshBasicMaterial({color:0xffffff});
        const black =mat('stopBlack',0x15181c,{roughness:.9});
        const stopTex=U.plate({ w:1024,h:256, title:'动车组停车位置', sub:'EMU STOP POSITION',
          titleSize:.34, bg:'#101d29', fg:'#ffd94a', flipX:true,
          border:'rgba(255,217,74,.85)', accent:'rgba(255,217,74,.30)' });
        const pm=new T.MeshBasicMaterial({map:stopTex, side:T.DoubleSide});
        const haloMat=new T.MeshBasicMaterial({color:0xffd94a,transparent:true,opacity:.24,
          blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide});
        for(let track=1;track<uPlat;track++){
          const tx=track*uPitch,px=tx-2.62;
          const bar=new T.Mesh(GEO.plane,yellow);
          bar.rotation.x=-Math.PI/2;bar.scale.set(4.7,.62,1);bar.position.set(tx+.35,.40,0);g.add(bar);
          [-1,1].forEach(sd=>{
            const e=new T.Mesh(GEO.plane,white);
            e.rotation.x=-Math.PI/2;e.scale.set(4.7,.10,1);e.position.set(tx+.35,.404,sd*.37);g.add(e);
          });
          U.box(g,.13,2.72,.13,px,1.36,0,MAT.steelDark);
          for(let k=0;k<8;k++)U.box(g,.158,.17,.158,px,.28+k*.32,0,k%2?yellow:black);
          const plateF=new T.Mesh(new T.PlaneGeometry(3,.75),pm);
          plateF.position.set(px,2.90,.03);g.add(plateF);
          const halo=new T.Mesh(new T.PlaneGeometry(3.48,1.12),haloMat);
          halo.position.set(px,2.90,.005);halo.userData.noMerge=true;g.add(halo);
          U.box(g,3.04,.79,.05,px,2.90,0,MAT.frame);
          U.box(g,3.12,.045,.065,px,3.32,.045,yellow);
          U.box(g,3.12,.045,.065,px,2.48,.045,yellow);
        }
      })(group);
      const band=new T.Mesh(GEO.plane,MAT.brown); band.rotation.x=-Math.PI/2;
      band.scale.set(1.65,LEN,1); band.position.set(PX-2.25,1.252,0); group.add(band);
      const wl=new T.Mesh(GEO.plane,MAT.whiteLine); wl.rotation.x=-Math.PI/2;
      wl.scale.set(.075,LEN,1); wl.position.set(PX-1.18,1.254,0); group.add(wl);
      const tac=new T.Mesh(GEO.plane,MAT.tactile); tac.rotation.x=-Math.PI/2;
      tac.scale.set(1.05,LEN,1); tac.position.set(PX-.55,1.253,0); group.add(tac);
      // 柱列 / 座椅 / 站名牌
      const cols=[],seats=[];
      for(let z=-LEN/2+20; z<LEN/2; z+=24){
        cols.push({w:.72,h:H-.4,d:.72,x:12.4,y:(H-.4)/2+.4,z:z});
        seats.push({w:2.0,h:.12,d:.55,x:11.2,y:1.72,z:z+4});
        seats.push({w:2.0,h:.5,d:.10,x:11.2,y:1.97,z:z+4.28});
      }
      U.batch(group,MAT.steel,cols);
      U.batch(group,MAT.concrete,seats);
      const plateTex = U.plate({w:900,h:200,title:st.name,sub:'K'+st.km+' · '+line.name,bg:'#0b2f52',fg:'#ffffff',titleSize:.5});
      [-1,1].forEach(s=>{
        const pl=new T.Mesh(GEO.plane,new T.MeshBasicMaterial({map:plateTex,side:T.DoubleSide}));
        pl.material.userData={owned:true};
        pl.scale.set(11,2.4,1);
        pl.position.set(s*(W-.55),5.6,-LEN*.28);
        pl.rotation.y = s>0 ? -Math.PI/2 : Math.PI/2;
        group.add(pl);
      });
      // 站内补光：地下无日照，靠两盏顶灯把车体与站台提亮
      [-LEN*.26, LEN*.12].forEach(z=>{
        const pl2=new T.PointLight(0xfff2dc,1.28,120,2); pl2.position.set(4.5,H-1.0,z); group.add(pl2);
      });
      // 站台边缘：半高玻璃栏板（不用通高屏蔽门，避免挡住车体与车窗）
      U.batch(group,MAT.barrier,[{w:.05,h:1.05,d:LEN*.92,x:PX-4.5,y:1.82,z:0}]);
      U.box(group,.10,.10,LEN*.92,PX-4.5,2.36,0,MAT.steel);
      for(let z=-LEN/2+12; z<LEN/2; z+=16) U.box(group,.08,1.12,.08,PX-4.5,1.80,z,MAT.steel);
      // 上盖：福田做 CBD 塔楼，西九龙做口岸大厅 + 绿化屋顶
      const rnd=U.rng(st.name.length*977+st.km|0);
      if(st.border){
        /* 西九龙：口岸大厅坐在地面上（盖板 y=H+.55），绿化屋顶 + 玻璃幕墙 + 入口雨篷 */
        const base=H+.55;
        /* 三段体量：中段大厅（高）+ 两端低翼，避免一整条平板 */
        const L2=LEN*.66, hh=13.5;
        U.box(group,62,hh,L2*.44,0,base+hh/2,0,mat('hkHall',0xd3d9de,{roughness:.62,metalness:.18}));
        [-1,1].forEach(s=>{
          U.box(group,48,hh*.45,L2*.30,s*L2*.37,base+hh*.225,0,mat('hkWing',0xc4ccd2,{roughness:.7,metalness:.12}));
          U.box(group,50,.45,L2*.31,s*L2*.37,base+hh*.45+.2,0,mat('hkRoof2',0x7f9a68,{roughness:1}));
        });
        U.box(group,57,1.1,L2*.52,0,base+.55,0,mat('hkBase',0x4b5560,{roughness:.8}));      // 基座暗带
        U.box(group,66,.55,L2*.48,0,base+hh+.28,0,mat('hkRoof',0x7f9a68,{roughness:1}));     // 绿化屋顶
        U.box(group,67,.34,L2*.50,0,base+hh+.62,0,mat('hkEave',0xb9c2c9,{roughness:.5,metalness:.3}));
        for(let i=-3;i<=3;i++){                       // 玻璃幕墙竖梃
          U.box(group,.18,hh-1.2,L2*.43,i*8.6,base+hh/2,0,MAT.glass);
        }
        [-1,1].forEach(sx=>{
          U.box(group,.7,hh-1.0,L2*.45,sx*26.8,base+hh/2,0,MAT.glass);
          U.box(group,10,.3,24,sx*31,base+3.2,-LEN*.16,MAT.steel);   // 入口雨篷
          [-1,1].forEach(s=>U.box(group,.24,3.1,.24,sx*31+s*4,base+1.6,-LEN*.16-10,MAT.steel));
          U.box(group,3.2,hh*.9,.4,sx*27.2,base+hh*.45,L2*.23,MAT.steelDark); // 端墙收边
        });
        const sign=new T.Mesh(GEO.plane,new T.MeshBasicMaterial({
          map:U.plate({w:1024,h:220,title:'中国香港 · 西九龙',sub:'跨境口岸站 · 地下四层',bg:'#0d3a68',fg:'#ffffff',titleSize:.44}),
          side:T.DoubleSide}));
        sign.material.userData={owned:true};
        sign.scale.set(26,5.4,1); sign.position.set(0,base+hh+3.6,-LEN*.16); group.add(sign);
      } else {
        for(let i=0;i<10;i++){
          const side=i%2?1:-1, x=side*(W+12+rnd()*70), z=-LEN*.5+rnd()*LEN;
          const w=10+rnd()*14, h=34+rnd()*58, d=10+rnd()*14;
          U.box(group,w,h,d,x,H+.55+h/2,z,new T.MeshStandardMaterial({map:winTex,roughness:.5,metalness:.3}));
        }
        U.box(group,34,.6,LEN*.7,0,H+1.2,0,mat('futianRoof',0x6f7d74,{roughness:1}));
      }
      group.traverse(o=>{ if(o.isMesh) o.castShadow=false; });
    }

    function buildStation(group,st){
      const kind=st.kind, yard=kind==='yard';
      const big=(kind==='hub'||kind==='terminal'), major=kind==='major';
      const LEN=TRACK.stationLength(st);
      const PX=PLATFORM_X;
      const motif=st.motif||'plain';
      /* 屋顶色：基础表 + 线路可扩展（SIM.MOTIF_ROOF_EXT，随线路数据文件注册） */
      const roofHex=(SIM.MOTIF_ROOF_EXT && SIM.MOTIF_ROOF_EXT[motif])
        || MOTIF_ROOF[motif] || '#6b737b';
      const stMat=(hex,r,m)=>mat('st_'+hex+(r||''),hex,{roughness:r||.78,metalness:m||.06});

      /* ---------- 越行站：只有股道、信号楼与设备区（按资料不设站房） ---------- */
      if(yard){
        if(st.depot){
          const steel=MAT.steel,concrete=MAT.concrete;
          U.box(group,62,.22,190,15,-.05,0,MAT.slab);
          for(let i=0;i<8;i++){
            const x=-3.2+i*6.4;
            U.box(group,3.2,.14,210,x,.12,0,MAT.slab);
            [-.7175,.7175].forEach(dx=>U.box(group,.075,.16,210,x+dx,.29,0,MAT.rail));
            for(let z=-100;z<=100;z+=24){U.box(group,.13,6.6,.13,x+2.8,3.3,z,steel);U.box(group,5.5,.12,.13,x,6.5,z,steel);}
          }
          U.box(group,24,.45,104,7.2,8.1,-12,MAT.tileGray);
          U.box(group,.35,8,104,-4.8,4,-12,MAT.wallWarm);U.box(group,.35,8,104,19.2,4,-12,MAT.wallWarm);
          U.box(group,24,8,.35,7.2,4,40,MAT.wallWarm);
          for(let z=-58;z<=34;z+=15){U.box(group,.25,8,.25,-4.5,4,z,steel);U.box(group,.25,8,.25,18.9,4,z,steel);}
          const sign=new T.Mesh(new T.PlaneGeometry(13,2.1),new T.MeshBasicMaterial({map:U.plate({w:768,h:128,title:st.depot.name,sub:'EMU DEPOT · 检修库',bg:'#152d43',fg:'#e9f5ff'}),side:T.DoubleSide}));
          sign.position.set(7.2,6.4,-64.2);group.add(sign);
          U.box(group,10,5.5,16,-16,2.8,24,MAT.wallWarm);U.box(group,10,.35,17,-16,5.7,24,MAT.tileGray);
          for(let z=-50;z<30;z+=10)U.box(group,15,.035,.28,7.2,7.82,z,new T.MeshBasicMaterial({color:0xe6f2e8}));
          return;
        }
        U.box(group,9,7.5,12,-26,3.9,0,MAT.wallWarm);
        U.box(group,10,.55,13,-26,7.9,0,MAT.tileGray);
        U.box(group,5.5,1.6,.18,-26,5.6,6.1,MAT.glass);
        for(let i=0;i<8;i++){
          const x=-14+i*5.2;
          U.box(group,3.0,.14,LEN,x,.10,0,MAT.slab);
          [-.7175,.7175].forEach(dx=>U.box(group,.075,.15,LEN,x+dx,.27,0,MAT.rail));
        }
        for(let z=-LEN/2;z<=LEN/2;z+=LEN/2){
          U.box(group,.22,11,.22,13,5.5,z,MAT.steel);
          U.box(group,1.4,.22,.5,13,11.1,z,MAT.steelDark);
        }
        return;
      }

      /* ---------- 站场：按 st.plat / st.tracks 逐座铺（V2 取消 3 台 / 8 线上限） ----------
       * 布局（靠左行车，站台在 +x 侧）：
       *   本务正线 x=0，对向正线 x=-6.4；
       *   站台 k 中心 = PX + k*PITCH，其右侧紧邻第 k 条到发线（x=(k+1)*PITCH）。
       * 2 台 4 线 → 两座站台夹两条到发线；郑州东 16 台 32 线 → 16 座站台 + 30 条到发线，
       * 站场宽度按真实规模铺开（约 240 世界单位），一眼能看出枢纽与小站的区别。
       */
      const platN = Math.max(0, Math.min(20, Math.round(st.plat == null ? 2 : st.plat)));
      const trkN  = Math.max(2, Math.min(34, Math.round(st.tracks || 4)));
      const extra = Math.max(0, trkN - 2);              // 正线之外的到发线
      const yardW = (Math.max(platN, extra) + 1) * PLAT_PITCH;

      for (let k = 0; k < platN; k++) {
        const px = PX + k * PLAT_PITCH;
        /* 站台拆成「侧板 + 顶面」两个单材质盒子：
         * mergeStatic 会跳过材质数组（Array.isArray(m) → return），
         * 一座站台 6 个材质组就是 6 个 draw call，16 台大站光站台就 96 个。
         * 拆开以后同材质可以并成一个几何，draw call 恒定在个位数。 */
        U.box(group, 9.0, 1.25, LEN, px, .62, 0, MAT.platformSide);
        U.box(group, 9.0, .04, LEN, px, 1.252, 0, MAT.platformTop);
        /* 第 1 座站台的铺面（棕色导向带 / 安全线 / 盲道）在下面单独铺，
         * 这里只给其余站台补两条盲道 + 两侧安全线，避免重复叠面。 */
        if (k > 0) {
          U.box(group, 1.05, .02, LEN, px - 2.6, 1.253, 0, MAT.tactile);
          U.box(group, 1.05, .02, LEN, px + 2.6, 1.253, 0, MAT.tactile);
          U.box(group, .12, .02, LEN, px - 3.95, 1.255, 0, MAT.whiteLine);
          U.box(group, .12, .02, LEN, px + 3.95, 1.255, 0, MAT.whiteLine);
        }
      }

      /* ==========================================================================
       * 股道 + 咽喉区道岔群
       * --------------------------------------------------------------------------
       * 旧版是一根直斜轨 + 7 根枕木 + 1 个方盒，看着像「画了条斜线」。
       * 这里按高速铁路站场的真实结构重做：
       *
       *   1) 道岔用平滑过渡曲线（smoothstep，两端切线水平）连接相邻股道，
       *      等效 18 号道岔的几何走向，而不是一刀切的直线斜插；
       *   2) 每条到发线都从**前一条股道**分出去（梯线 / ladder track），
       *      道岔沿咽喉方向依次排开、首尾相接，这才是真实站场的咽喉形态；
       *   3) 钢轨是四条面带厚度的连续实体（0.075 × 0.145），
       *      不是圆柱也不是薄片，近看能看到轨头和轨腰；
       *   4) 轨枕沿曲线加密到 0.62 m 一根，并随切线旋转；
       *   5) 每组道岔配 3 台转辙机（尖轨 2 台 + 可动心轨 1 台）与连接杆；
       *   6) 两端各加一组交叉渡线，让上下行正线互通。
       *
       * 性能：整片道岔的钢轨合并成 1 个 geometry（1 个 draw call），
       * 轨枕 / 转辙机各 1 个 InstancedMesh，与到发线数量无关。
       * ========================================================================== */
      function buildYard(g){
        const zEnd = LEN / 2;
        const THROAT_GAP = TRACK.THROAT_GAP;
        const TURN_LEN   = TRACK.TURN_LEN;
        const RAIL_HW = .0375, RAIL_Y0 = .22, RAIL_Y1 = .365, GAUGE_H = .7175;

        /* ---------- 到发线直线段：一直延伸到自己的道岔起点 ---------- */
        const beds2 = [], slabs2 = [], rails2 = [], heads2 = [], ties2 = [], clips2 = [];
        for (let i = 0; i < extra; i++) {
          const x = (i + 1) * PLAT_PITCH;
          const half = TRACK.turnoutStart(st, i + 1);
          beds2.push({ x, y: -.11, z: 0, w: 4.6, h: .22, d: half * 2 });
          slabs2.push({ x, y: .11, z: 0, w: 3.15, h: .16, d: half * 2 });
          [-.7175, .7175].forEach(dx => {
            rails2.push({ x: x + dx, y: .27, z: 0, w: .075, h: .16, d: half * 2 });
            heads2.push({ x: x + dx, y: .365, z: 0, w: .11, h: .035, d: half * 2 });
          });
          for (let z = -half + .4; z < half; z += .75) {
            ties2.push({ x, y: .22, z, w: 2.6, h: .10, d: .24 });
            if (Math.round((z + half) / .75) % 3 === 0) [-.7175,.7175].forEach(dx=>[-1,1].forEach(side=>
              clips2.push({x:x+dx+side*.09,y:.335,z,w:.16,h:.055,d:.10})));
          }
        }
        if (beds2.length)  U.batchGeo(g, GEO.box, MAT.ballast, beds2);
        if (slabs2.length) U.batchGeo(g, GEO.box, MAT.slab, slabs2);
        if (rails2.length) U.batchGeo(g, GEO.box, MAT.rail, rails2);
        if (heads2.length) U.batchGeo(g, GEO.box, MAT.railHead, heads2);
        if (ties2.length) U.batchGeo(g, GEO.box, MAT.sleeper, ties2);
        if (clips2.length) U.batchGeo(g, GEO.box, MAT.steelDark, clips2);

        /* ---------- 道岔钢轨：连续 ribbon（四条面）累加器 ---------- */
        /* 通用 ribbon 累加器：沿折线放样一个矩形截面（钢轨 / 道砟床共用） */
        function makeRibbon() {
          const pos = [], idx = [], uv = [];
          return {
            pos, idx,
            add(pts, hw, y0, y1, uScale) {
              const base = pos.length / 3;
              let run = 0;
              for (let i = 0; i < pts.length; i++) {
                const p = pts[i];
                const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
                let nx = -(b[1] - a[1]), nz = (b[0] - a[0]);
                const L = Math.hypot(nx, nz) || 1; nx /= L; nz /= L;
                if (i > 0) run += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
                pos.push(p[0] - nx * hw, y0, p[1] - nz * hw);
                pos.push(p[0] + nx * hw, y0, p[1] + nz * hw);
                pos.push(p[0] + nx * hw, y1, p[1] + nz * hw);
                pos.push(p[0] - nx * hw, y1, p[1] - nz * hw);
                const v = run / (uScale || 4);
                uv.push(0, v, 1, v, 1, v, 0, v);
              }
              for (let i = 0; i < pts.length - 1; i++) {
                const a = base + i * 4, b = base + (i + 1) * 4;
                for (let k = 0; k < 4; k++) {
                  const k2 = (k + 1) % 4;
                  idx.push(a + k, b + k, b + k2);
                  idx.push(a + k, b + k2, a + k2);
                }
              }
            },
            build(mat, noShadow) {
              if (!idx.length) return null;
              const g = new T.BufferGeometry();
              g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
              g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
              g.setIndex(idx);
              g.computeVertexNormals();
              g.computeBoundingSphere();
              const m = new T.Mesh(g, mat);
              m.castShadow = !noShadow; m.receiveShadow = true;
              m.userData.noMerge = true;
              return m;
            }
          };
        }
        const railAcc = makeRibbon(), railHeadAcc = makeRibbon(), ballastAcc = makeRibbon();

        const sleepers = [], machines = [], rods = [], guardBars = [], fasteners = [], signalPosts = [], signalHeads = [],
          signalGreen = [], signalRed = [], cabinets = [], cableTroughs = [];
        const barBetween = (arr, a, b, width, height, y) => {
          const dx=b[0]-a[0], dz=b[1]-a[1], len=Math.hypot(dx,dz);
          arr.push({x:(a[0]+b[0])/2,y,z:(a[1]+b[1])/2,w:width,h:height,d:len,ry:Math.atan2(dx,dz)});
        };

        /* x0 是咽喉外側股道，x1 是靠站台的到发线；列车走行也按这个方向采样。 */
        function turnout(x0, x1, z0, len, dir) {
          const STEPS = 32;
          const cl = [];
          for (let i = 0; i <= STEPS; i++) {
            const p = TRACK.turnoutPoint(x0, x1, z0, len, dir, i / STEPS);
            cl.push([p.x, p.z]);
          }
          [1, -1].forEach(sgn => {
            const pts = cl.map((p, i) => {
              const a = cl[Math.max(0, i - 1)], b = cl[Math.min(cl.length - 1, i + 1)];
              let nx = -(b[1] - a[1]), nz = (b[0] - a[0]);
              const L = Math.hypot(nx, nz) || 1; nx /= L; nz /= L;
              return [p[0] + nx * GAUGE_H * sgn, p[1] + nz * GAUGE_H * sgn];
            });
            railAcc.add(pts, RAIL_HW, RAIL_Y0, RAIL_Y1, 4);
            railHeadAcc.add(pts, .055, RAIL_Y1, .3825, 4);
          });
          /* 尖轨、可动心轨与护轨独立于基本轨，近处可辨认岔区结构。 */
          [-1,1].forEach(sgn=>{
            const blade=[];
            for(let j=0;j<=12;j++){
              const t=.03+j/12*.48, p=cl[Math.round(t*STEPS)];
              blade.push([p[0]+sgn*(GAUGE_H-.035),p[1]]);
            }
            railAcc.add(blade,.024,.30,.43,3);
            const t0=.64,t1=.90,p0=cl[Math.round(t0*STEPS)],p1=cl[Math.round(t1*STEPS)];
            barBetween(guardBars,[p0[0]+sgn*.49,p0[1]],[p1[0]+sgn*.49,p1[1]],.045,.12,.34);
          });
          const frog=cl[Math.round(.84*STEPS)], frog2=cl[STEPS];
          barBetween(guardBars,frog,[frog2[0]-.42,frog2[1]],.065,.15,.36);
          barBetween(guardBars,frog,[frog2[0]+.42,frog2[1]],.065,.15,.36);
          /* 道床板：宽 3.15（与到发线同宽），顶面 0.14 —— 高速道岔是无砟道床，
             不是「枕木浮在泥地上」。板压低 5cm，让岔枕露出 8cm，近看能数清枕木。 */
          ballastAcc.add(cl, 1.575, -.10, .14, 8);
          const N = Math.max(4, Math.round(len / .62));
          for (let i = 0; i <= N; i++) {
            const p = TRACK.turnoutPoint(x0, x1, z0, len, dir, i / N);
            const ry = Math.atan2(p.tangentX, p.tangentZ);
            sleepers.push({ x:p.x, y:.18, z:p.z, ry, w:2.6, h:.10, d:.24 });
            if(i%2===0) [-.7175,.7175].forEach(dx=>[-1,1].forEach(side=>
              fasteners.push({x:p.x+dx+side*.09,y:.335,z:p.z,w:.16,h:.055,d:.10,ry})));
          }
          const side = (x1 > x0 ? -1 : 1) * 2.0;
          [0.14, 0.40, 0.88].forEach(f => {
            const p = TRACK.turnoutPoint(x0, x1, z0, len, dir, f), x = p.x + side, z = p.z;
            machines.push({ x, y: .48, z, w: .92, h: .40, d: .52 });
            rods.push({ x: x + side * -.85, y: .34, z, w: 1.7, h: .07, d: .09 });
          });
        }

        /* ---------- 到发线道岔：梯线式，一条接一条往咽喉深处排 ---------- */
        for (let i = 0; i < extra; i++) {
          const x0 = i * PLAT_PITCH, x1 = (i + 1) * PLAT_PITCH;
          [-1, 1].forEach(sd => {
            const z0 = sd * TRACK.turnoutStart(st, i + 1);
            turnout(x0, x1, z0, TURN_LEN, sd);
            const sx=x0-2.15, sz=z0+sd*3.0;
            signalPosts.push({x:sx,y:2.05,z:sz,w:.15,h:4.1,d:.15});
            signalHeads.push({x:sx,y:3.72,z:sz,w:.52,h:1.12,d:.34});
            signalGreen.push({x:sx,y:3.48,z:sz+sd*.19,w:.19,h:.19,d:.08});
            signalRed.push({x:sx,y:3.96,z:sz+sd*.19,w:.19,h:.19,d:.08});
            cabinets.push({x:sx-1.0,y:.65,z:sz+1.1,w:.75,h:1.3,d:.55});
            cableTroughs.push({x:sx-1.25,y:.12,z:z0+sd*TURN_LEN/2,w:.38,h:.24,d:TURN_LEN+8});
          });
        }

        /* ---------- 交叉渡线：上下行正线互通（两端各一组） ---------- */
        [-1, 1].forEach(sd => {
          turnout(0, -6.4, sd * (zEnd + 3), 20, sd);
        });

        /* ---------- 站场硬化地面 ----------
         * 不铺这块的话，股道会像「长在草地上」：草地是 chunk 的 biome 地面，
         * 而真实站场整片是道砟 + 混凝土硬化面。宽度覆盖整个站场，
         * 长度覆盖到最外侧股道的道岔终点。 */
        const yardRight = Math.max(platN, extra + 1) * PLAT_PITCH + 8;
        const yardLen = TRACK.throatLength(st) * 2;
        if (!MAT.yardGround) {
          const yt = ballastTex.clone();
          yt.needsUpdate = true;
          yt.wrapS = yt.wrapT = T.RepeatWrapping;
          yt.repeat.set(26, 64);
          MAT.yardGround = new T.MeshStandardMaterial({ map: yt, color: 0x94978f, roughness: 1, metalness: 0 });
        }
        const gnd = new T.Mesh(GEO.plane, MAT.yardGround);
        gnd.rotation.x = -Math.PI / 2;
        gnd.scale.set(yardRight + 12, yardLen, 1);
        gnd.position.set((yardRight - 12) / 2 - 2, -.055, 0);
        gnd.receiveShadow = true;
        gnd.userData.noMerge = true;
        g.add(gnd);

        /* ---------- 合并：道砟床 1 个 + 钢轨 1 个 ---------- */
        const bm = ballastAcc.build(MAT.slab, true);
        if (bm) g.add(bm);
        const rm = railAcc.build(MAT.rail, true);
        if (rm) { rm.name='turnoutRails'; g.add(rm); }
        const hm = railHeadAcc.build(MAT.railHead, true);
        if (hm) { hm.name='turnoutRailHeads'; g.add(hm); }
        if (sleepers.length) U.batchGeo(g, GEO.box, MAT.sleeper, sleepers);
        if (fasteners.length) U.batchGeo(g, GEO.box, MAT.steelDark, fasteners);
        if (machines.length) U.batchGeo(g, GEO.box, MAT.steelDark, machines);
        if (rods.length)     U.batchGeo(g, GEO.box, MAT.steel, rods);
        if (guardBars.length) U.batchGeo(g,GEO.box,MAT.rail,guardBars);
        if (signalPosts.length) U.batchGeo(g,GEO.box,MAT.steel,signalPosts);
        if (signalHeads.length) U.batchGeo(g,GEO.box,MAT.steelDark,signalHeads);
        if (signalGreen.length) U.batchGeo(g,GEO.box,new T.MeshBasicMaterial({color:0x54ffb0}),signalGreen);
        if (signalRed.length) U.batchGeo(g,GEO.box,new T.MeshBasicMaterial({color:0x6d171c}),signalRed);
        if (cabinets.length) U.batchGeo(g,GEO.box,MAT.concrete,cabinets);
        if (cableTroughs.length) U.batchGeo(g,GEO.box,MAT.concrete,cableTroughs);
      }
      buildYard(group);
      if(st.under || kind==='under'){ buildUnderStation(group,st); return; }

      /* ---------- 动车组停车位置标（停车位置参照标记） ----------
       * 用户要求「停车标要标好」：必须看得见、对得准（正式名称：动车组停车位置）。
       * 位置严格取局部 z=0 —— 本站 group 的 z 原点就是 st.km，
       * 与 sim.js 的停车精度判定同一基准（|state.km − st.km| ≤ 容差），
       * 所以「车头对准这条线」就等于「精准对标」，不会出现
       * 「照着标记停车反而判违规」的错位。
       * 三件套：轨道横向地面标线 + 黄黑斜纹立柱 + 顶部双面标牌（自发光，夜间同样醒目）。
       */
      (function buildStopMark(g){
        for(let track=1;track<=extra;track++){
        const yellow=new T.MeshBasicMaterial({color:0xffdf55});
        const white =new T.MeshBasicMaterial({color:0xffffff});
        const black =mat('stopBlack',0x15181c,{roughness:.9});

        /* 1) 地面标线：横跨本务线，黄色主条 + 两侧白边（从驾驶室往前看是一条横杠） */
        const bar=new T.Mesh(GEO.plane,yellow);
        bar.rotation.x=-Math.PI/2; bar.scale.set(4.7,.62,1);
        bar.position.set(track*PLAT_PITCH+.35,.40,0);
        g.add(bar);
        [-1,1].forEach(sd=>{
          const e=new T.Mesh(GEO.plane,white);
          e.rotation.x=-Math.PI/2; e.scale.set(4.7,.10,1);
          e.position.set(track*PLAT_PITCH+.35,.404,sd*.37);
          g.add(e);
        });

        /* 立柱位于对应到发线的站台边缘，不占用正线限界。 */
        const px=track*PLAT_PITCH-2.62;
        U.box(g,.13,2.72,.13,px,1.36,0,MAT.steelDark);
        for(let k=0;k<8;k++)
          U.box(g,.158,.17,.158,px,.28+k*.32,0, k%2?yellow:black);

        /* 3) 顶部标牌：**正对来车方向**（+z）。
           列车从 +z 驶向 −z，司机在驾驶室往前看的就是 +z 面，
           侧着放（rotation.y=90°）在车上只能看到一条边，等于没标。
           另加一块朝站台侧（+x），站台机位与乘客也能看到。 */
      /* 停车标牌贴图：world 整组沿 x 镜像（root.scale.x = -1，靠左行车），
         镜像会翻转三角形绕序，DoubleSide 平面看到的是「背面」，
         文字就成了反的。这里把贴图水平翻转一次抵消掉。 */
      const stopPlateTex=function(){
        const t=U.plate({ w:1024,h:256, title:'动车组停车位置', sub:'EMU STOP POSITION',
          titleSize:.34, bg:'#101d29', fg:'#ffd94a', flipX:true,
          border:'rgba(255,217,74,.85)', accent:'rgba(255,217,74,.30)' });
        return t;
      };
        const tex=stopPlateTex();
        const pm=new T.MeshBasicMaterial({map:tex, side:T.DoubleSide});
        /* 朝来车方向 */
        const plateF=new T.Mesh(new T.PlaneGeometry(3.00,.75),pm);
        plateF.position.set(px,2.90,.03);
        g.add(plateF);
        const haloMat=new T.MeshBasicMaterial({color:0xffd94a,transparent:true,opacity:.20,
          blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide});
        const halo=new T.Mesh(new T.PlaneGeometry(3.48,1.12),haloMat);
        halo.position.set(px,2.90,.005);halo.userData.noMerge=true;g.add(halo);
        U.box(g,3.04,.79,.05,px,2.90,0,MAT.frame);
        U.box(g,3.12,.045,.065,px,3.32,.045,yellow);
        U.box(g,3.12,.045,.065,px,2.48,.045,yellow);
        /* 说明：不再加「朝站台侧」的第二块牌。
           两块牌共面（x 只差 0.03）时，侧牌从驾驶室方向看是一条竖直棱，
           会把正面牌右半遮掉（表现为「前两个字清楚、后面糊成一团」）。
           标牌只需要朝来车方向可读，站台侧看到背面即可（DoubleSide）。 */

        /* 4) 轨旁地面上的「对准段」：停车标前后各 12m 画淡黄引导段，
              让玩家在远处就能看出该在哪一段减速停住 */
        const guide=new T.MeshBasicMaterial({color:0xf2c53d, transparent:true, opacity:.22});
        [-1,1].forEach(sd=>{
          const seg=new T.Mesh(GEO.plane,guide);
          seg.rotation.x=-Math.PI/2;
          seg.scale.set(3.4,12,1);
          seg.position.set(track*PLAT_PITCH+.9,.392,sd*7);
          seg.userData.noMerge=true;           // 半透明，交给 mergeStatic 跳过更稳妥
          g.add(seg);
        });
        }
      })(group);
      /* 站台铺面只对「有站台」的车站铺；0 台 2 线的通过站/线路所没有站台，
         否则导向带会悬在半空。 */
      if (platN > 0) {
      const band=new T.Mesh(GEO.plane,MAT.brown); band.rotation.x=-Math.PI/2;
      band.scale.set(1.65,LEN,1); band.position.set(4.95,1.252,0); group.add(band);
      const line=new T.Mesh(GEO.plane,MAT.whiteLine); line.rotation.x=-Math.PI/2;
      line.scale.set(.075,LEN,1); line.position.set(6.02,1.254,0); group.add(line);
      const tac=new T.Mesh(GEO.plane,MAT.tactile); tac.rotation.x=-Math.PI/2;
      tac.scale.set(1.05,LEN,1); tac.position.set(6.65,1.253,0); group.add(tac);
      for(let k=-2;k<=2;k++){
        const mk=new T.Mesh(GEO.plane,new T.MeshStandardMaterial({map:groundMarkTex,roughness:.85,side:T.DoubleSide}));
        mk.material.userData={owned:true};
        mk.rotation.x=-Math.PI/2; mk.scale.set(1.75,1.02,1);
        mk.position.set(5.0,1.263,k*LEN/5.2); group.add(mk);
        const cm=new T.Mesh(GEO.plane,new T.MeshStandardMaterial({map:crhMarkTex,transparent:true,roughness:.8,side:T.DoubleSide}));
        cm.material.userData={owned:true};
        cm.rotation.x=-Math.PI/2; cm.scale.set(1.3,1.3,1);
        cm.position.set(8.0,1.262,k*LEN/5.2+8); group.add(cm);
      }
      }

      /* ---------- 站台家具：座椅 / 垃圾桶 / 售货机 / 信息屏 / 灯杆 / 站台号 ---------- */
      const posts=[],seats=[],lamps=[],bins=[],vend=[];
      const infoTex=U.plate({w:256,h:128,title:'1 站台',sub:'靠左行车 · 请勿越线',bg:'#08263a',fg:'#8fe6ff',titleSize:.42});
      const vendHex='#2b4a5e';
      // +40：信息屏柱避开站台机位（tz+32）近景，避免柱体挡在镜头前
      for(let z=-LEN/2+40;z<LEN/2;z+=34){
        posts.push({w:.46,h:3.6,d:.46,x:10.2,y:3.05,z:z});
        const scr=new T.Mesh(GEO.plane,new T.MeshBasicMaterial({map:infoTex,side:T.DoubleSide}));
        scr.material.userData={owned:true};
        scr.scale.set(.42,.72,1); scr.position.set(9.94,3.15,z); scr.rotation.y=-Math.PI/2; group.add(scr);
        for(let k=-1;k<=1;k++){
          seats.push({w:1.9,h:.12,d:.55,x:11.4,y:1.75,z:z+k*3.4});
          seats.push({w:1.9,h:.55,d:.10,x:11.4,y:2.0,z:z+k*3.4+.28});
        }
        bins.push({w:.42,h:.72,d:.42,x:11.6,y:1.62,z:z+6.4});
        if(z>0) vend.push({w:.85,h:1.9,d:.62,x:11.7,y:2.22,z:z+9.6});
        lamps.push({w:.13,h:5.2,d:.13,x:12.6,y:3.85,z:z});
        const pl=new T.Mesh(GEO.plane,new T.MeshBasicMaterial({
          map:U.plate({w:128,h:128,title:'1',sub:'',bg:'#0d3a68',fg:'#ffffff',titleSize:.66}),side:T.DoubleSide}));
        pl.material.userData={owned:true};
        pl.scale.set(.52,.52,1); pl.position.set(10.16,2.35,z); pl.rotation.y=-Math.PI/2; group.add(pl);
        // 候车旅客：有头 / 躯干 / 四肢的人形，不再用圆柱代替
        for(let k=0;k<3;k++){
          const zz=z+(rndLocal(st.name,z+k)-.5)*9, xx=8.6+rndLocal(st.name,zz)*3.4;
          const col=['#2f3f56','#7a4b46','#3d5b48','#5a5268'][k];
          const pax=makePerson(col);
          pax.position.set(xx,1.25,zz);
          pax.rotation.y=-Math.PI/2;
          group.add(pax);
        }
      }
      U.batch(group,MAT.white,posts);
      U.batch(group,MAT.frame,seats);
      U.batch(group,MAT.steel,lamps);
      U.batch(group,MAT.steelDark,bins);
      U.batch(group,stMat(vendHex,.6,.2),vend);

      /* ---------- 雨棚：每座站台一片独立雨棚（V2） ----------
       * 旧做法是「整个站场一片大屋盖」，16 台 32 线的枢纽会变成 240×340 的
       * 一整块灰板，从上往下看连股道都看不见。真实车站是每座岛式站台各自
       * 一片雨棚、中间留采光缝，所以这里按站台宽度（9m）铺 13m 宽的棚面。
       */
      const canopyH = big?11.6:(major?8.6:6.4);
      const canopyW = 10.6;
      for (let k = 0; k < platN; k++) {
        const cx = PX + k * PLAT_PITCH;
        const roof=new T.Mesh(GEO.plane,MAT.roof);
        roof.rotation.x=Math.PI/2; roof.scale.set(canopyW,LEN*.985,1);
        roof.position.set(cx,canopyH,0); group.add(roof); roofs.push(roof);
        roof.userData.noMerge=true;   // 屋顶单独显隐（setRoofsVisible），不参与静态合并
        /* 雨棚灯带：自发光平面，夜间替代「每站 10 盏 PointLight」的旧做法。
         * 点光源会让每个材质的着色器都多算一遍光照，移动端代价极高。 */
        const lampMat = MAT.canopyLamp || (MAT.canopyLamp = new T.MeshBasicMaterial({color:0xfff4dc}));
        const strip=new T.Mesh(GEO.plane,lampMat);
        strip.rotation.x=Math.PI/2;
        strip.scale.set(.5,LEN*.98,1);
        strip.position.set(cx,canopyH-.35,0);
        group.add(strip);
        /* 棚下阴影带：站台面暗一档，画面有层次 */
        const shade=new T.Mesh(GEO.plane,new T.MeshBasicMaterial({
          map:shadeTex,transparent:true,depthWrite:false,opacity:.85,side:T.DoubleSide}));
        shade.material.userData={owned:true};
        shade.rotation.x=-Math.PI/2; shade.scale.set(8.8,LEN*.98,1);
        shade.position.set(cx,1.258,0); group.add(shade);
        /* 檐口收边 */
        U.box(group,canopyW+.4,.36,LEN,cx,canopyH+.12,0,MAT.frame);
      }
      if(big){
        /* 枢纽：每座站台一排树状柱（中柱 + 四向斜撑），柱距 36m */
        const trunks=[];
        const rods=[];
        for(let z=-LEN/2+22;z<LEN/2;z+=36){
          for(let k=0;k<platN;k++){
            const cx=PX+k*PLAT_PITCH;
            trunks.push({w:.42,h:6.6,d:.42,x:cx,y:3.3,z:z});
            [[-1,0],[1,0],[0,-1],[0,1]].forEach(d=>{
              rods.push([new T.Vector3(cx,6.6,z),new T.Vector3(cx+d[0]*4.2,canopyH-.25,z+d[1]*4.2)]);
            });
          }
        }
        U.batch(group,MAT.white,trunks);
        rods.forEach(rr=>U.rod(group,rr[0],rr[1],.085,MAT.white,7));
      }else{
        const cols=[];
        for(let z=-LEN/2+18;z<LEN/2;z+=24){
          for(let k=0;k<platN;k++){
            const cx=PX+k*PLAT_PITCH;
            cols.push({w:.32,h:canopyH-1.3,d:.32,x:cx,y:1.25+(canopyH-1.3)/2,z:z});
          }
        }
        U.batch(group,MAT.steel,cols);
      }

      /* ---------- 站房：沿轨道方向铺开（z 为长度、x 为进深） ----------
       * 旧版把站房沿 x 拉长，导致从线路方向看只有一条短边、母题全被挡住。
       * 现在按真实车站「长边贴站台」的布局重做：立面朝 −x（面向站台）。
       */
      const bl=big?190:(major?130:88);      // 沿 z 的站房长度
      const house=stationHouseDims(st);
      const bd=house.bd;                     // 沿 x 的站房进深
      const bh=big?17:(major?13:9.4);
      const bx=house.bx;                     // 站房中心 x：位于全部到发线之外
      const fx=house.fx;                     // 面向线路/站台的立面 x
      U.box(group,bd,bh,bl,bx,bh/2+.2,0,MAT.glass);
      U.box(group,bd+3,.9,bl+3,bx,bh+.55,0,stMat(roofHex,.72,.12));
      U.box(group,bd+.8,.30,bl+.8,bx,1.0,0,MAT.concrete);
      for(let k=-3;k<=3;k++)
        U.box(group,.38,bh,.38,fx,bh/2,k*bl/7,MAT.frame);
      // 主入口：面向站台的台阶、雨篷与门柱
      // 入口构件收在站房立面以内，避免伸到站台机位镜头前形成白色大块
      U.box(group,2.0,.16,bl*.42,fx-.8,1.35,0,MAT.concrete);
      U.box(group,3.0,.35,bl*.30,fx-.6,4.5,0,stMat('#d7dde2',.5,.3));
      [-1,1].forEach(s=>U.box(group,.26,4.2,.26,fx-1.2,2.3,s*bl*.13,MAT.steel));

      /* ---------- 母题构件：沿站房长边展开，立面朝 −x ---------- */
      (function motifBuild(){
        const bronze=stMat('#8a6f3e',.62,.35), darkRed=stMat('#8d3b32',.7,.12),
              stone=stMat('#8d918d',.9,.03);
        if(motif==='arch7'){
          // 石家庄：赵州桥七连拱，沿站房长边排开
          for(let k=-3;k<=3;k++){
            const cz=k*bl/7.4;
            const arch=new T.Mesh(new T.TorusGeometry(4.4,.42,8,24,Math.PI),stone);
            arch.rotation.y=-Math.PI/2;
            arch.position.set(fx-.2,4.8,cz); group.add(arch);
            [-1,1].forEach(s=>U.box(group,.34,6.2,.34,fx-.2,6.4,cz+s*4.4,stone));
          }
          U.box(group,bd+4,1.4,bl+3,bx,bh+1.4,0,stMat('#e8e2d2',.78,.08));
        }else if(motif==='ding'){
          // 安阳东 / 郑州东 / 许昌东：鼎形，上大下小 + 四足
          const ht=bh+7;
          const top=new T.Mesh(new T.BoxGeometry(bd*.86,ht*.5,bl*.46),bronze);
          top.position.set(bx,bh+ht*.25,0); group.add(top);
          const body=new T.Mesh(new T.CylinderGeometry(bd*.62,bd*.44,ht*.5,4,1),bronze);
          body.rotation.y=Math.PI/4; body.position.set(bx,bh-ht*.1,0); group.add(body);
          [-1,1].forEach(sx=>[-1,1].forEach(sz=>
            U.box(group,1.5,ht*.35,1.5,bx+sx*bd*.28,ht*.18,sz*bl*.20,bronze)));
          U.box(group,bd*.92,.7,bl*.50,bx,bh+ht*.5,0,stMat('#6f5b34',.6,.4));
        }else if(motif==='crane'){
          // 武汉：九片同心波浪屋檐 + 中央拱顶
          for(let k=0;k<9;k++){
            const e=new T.Mesh(new T.BoxGeometry(bd+16-k*1.7,.8,bl*.96-k*5.0),
              stMat(k%2?'#9fb0be':'#c2ccd4',.52,.28));
            e.position.set(bx,bh+1.6+k*.95,0); e.rotation.x=(k%2?1:-1)*.018; group.add(e);
          }
          const dome=new T.Mesh(new T.SphereGeometry(bd*.62,20,12,0,Math.PI*2,0,Math.PI/2),stMat('#aebbc6',.4,.35));
          dome.scale.z=2.1; dome.position.set(bx,bh+9.4,0); group.add(dome);
        }else if(motif==='leaf'){
          // 广州南：层叠芭蕉叶屋面
          for(let k=0;k<5;k++){
            const leaf=new T.Mesh(new T.SphereGeometry(1,16,8,0,Math.PI*2,0,Math.PI/2),stMat('#93a08c',.75,.08));
            leaf.scale.set(bd*.32,3.2+k*.5,bl*.13);
            leaf.position.set(bx,bh+1.2,(k-2)*bl*.19); group.add(leaf);
          }
          U.box(group,bd*.86,.5,bl*.86,bx,bh+.9,0,stMat('#6f7a63',.7,.1));
        }else if(motif==='wave'){
          // 漯河西 / 长沙南：红色波浪竖板
          for(let k=-2;k<=2;k++){
            const wv=new T.Mesh(new T.BoxGeometry(1.1,bh*.7,bl*.17),stMat('#a4473c',.62,.18));
            wv.position.set(fx-.6,bh*.62,k*bl/5.4); wv.rotation.x=k*.05; group.add(wv);
          }
        }else if(motif==='crenel'){
          // 郴州西：仿秦城墙女儿墙
          for(let k=-4;k<=4;k++)
            U.box(group,1.2,1.5,3.2,fx,bh+1.6,k*bl/9.5,stMat('#6d6a63',.9,.04));
          U.box(group,bd+3,2.4,bl*.9,bx,bh+1.2,0,stMat('#6d6a63',.9,.04));
        }else if(motif==='boat'){
          // 汨罗东：十五组龙舟石雕檐口
          for(let k=-7;k<=7;k++){
            const b=new T.Mesh(new T.CylinderGeometry(.5,1.5,4.4,6,1),stMat('#7c705c',.85,.05));
            b.rotation.z=Math.PI/2; b.position.set(fx-.8,bh+1.2,k*bl/15.5); group.add(b);
          }
        }else if(motif==='gate'){
          // 北京西 / 韶关：巨型门洞
          U.box(group,2.2,bh*.86,bl*.30,fx-.1,bh*.43,0,stMat('#6d6a63',.8,.08));
          U.box(group,3.0,1.2,bl*.34,fx-.2,bh*.9,0,stMat('#d8d2c4',.7,.1));
        }else if(motif==='que'){
          // 咸宁北：汉阙双阙 + 红顶白墙
          [-1,1].forEach(s=>{
            U.box(group,5.2,bh*.72,4.4,fx-1,bh*.36,s*bl*.30,stMat('#e6e1d6',.85,.04));
            U.box(group,6.4,1.1,5.2,fx-1,bh*.74,s*bl*.30,darkRed);
          });
        }else if(motif==='vessel'){
          const mid=new T.Mesh(new T.CylinderGeometry(bd*.30,bd*.36,bh*.8,10,1),stMat('#7a6a52',.7,.14));
          mid.position.set(fx-1,bh*.5,0); group.add(mid);
        }else if(motif==='scroll'){
          const rl=new T.Mesh(new T.CylinderGeometry(3.2,3.2,bl*.8,14,1,false,0,Math.PI),stMat('#cfd3d4',.6,.18));
          rl.rotation.x=Math.PI/2; rl.position.set(bx,bh+2.4,0); group.add(rl);
        }else if(motif==='eave3'||motif==='eave'){
          for(let k=0;k<3;k++){
            const e=new T.Mesh(new T.BoxGeometry(bd+6-k*2,.7,bl+8-k*10),stMat(roofHex,.72,.12));
            e.position.set(bx,bh+1.0+k*1.5,0); group.add(e);
          }
        }else if(motif==='wing'||motif==='feather'){
          // 展翅 / 仙鹤羽毛：竖向格栅 + 两片上扬的翼板
          for(let k=-6;k<=6;k++)
            U.box(group,.7,bh*.9,.5,fx-.5,bh/2,k*bl/14,stMat(roofHex,.6,.25));
          [-1,1].forEach(s=>{
            const wg=U.box(group,bd*.90,.55,bl*.46,bx,bh+2.4,s*bl*.20,stMat(roofHex,.62,.18));
            wg.rotation.x=s*.17;
          });
        }else if(motif==='fins'){
          // 高碑店东：屋面上成排的竖向"豆腐丝"鳍片
          for(let k=-8;k<=8;k++)
            U.box(group,.5,3.4,.55,bx,bh+2.1,k*bl/17,stMat(roofHex,.55,.3));
        }else if(motif==='portal'){
          // 保定东「未来之门」：立面中央高起门框
          [-1,1].forEach(s=>U.box(group,1.4,bh+4,.9,fx-.8,(bh+4)/2,s*bl*.13,stMat('#d8d2c4',.7,.1)));
          U.box(group,2.4,1.2,bl*.30,fx-.8,bh+4,0,stMat('#d8d2c4',.7,.1));
        }else if(motif==='tile'){
          // 定州东：定瓷素墙 + 双坡瓦顶
          [-1,1].forEach(s=>{
            const rf=U.box(group,bd*.60,.5,bl*.96,bx-s*bd*.30,bh+2.0,0,stMat('#7c5b47',.8,.06));
            rf.rotation.z=s*.22;
          });
        }else if(motif==='wall'){
          // 邯郸东：赵文化厚重城墙 + 垛口
          U.box(group,1.0,bh*.45,bl*.92,fx-.3,bh*.55,0,stMat('#6f6f6a',.9,.04));
          for(let k=-6;k<=6;k++)
            U.box(group,1.0,1.3,bl/14,fx-.3,bh+1.2,k*bl/13,stMat('#6f6f6a',.9,.04));
        }else if(motif==='stone'){
          // 信阳东：浅灰石板横向分缝
          for(let k=1;k<=4;k++)
            U.box(group,1.1,.22,bl*.92,fx-.3,k*bh/5,0,stMat('#8b8f8c',.9,.03));
        }else if(motif==='ship'){
          // 赤壁北：连环战船的圆弧船身屋顶
          const hull=new T.Mesh(new T.CylinderGeometry(bd*.46,bd*.46,bl*.78,14,1,false,0,Math.PI),
            stMat('#8a4b3c',.7,.1));
          hull.rotation.x=Math.PI/2; hull.position.set(bx,bh+1.6,0); group.add(hull);
        }else if(motif==='beam'){
          // 株洲西：18 根外露巨型钢梁
          for(let k=-8;k<=8;k++)
            U.box(group,bd+9,.45,.55,bx,bh+1.8,k*bl/18,stMat('#7b848c',.5,.5));
        }else if(motif==='glass'){
          // 新乡东：中央采光带 + 玻璃肋
          U.box(group,bd*.48,.18,bl*.82,bx,bh+1.1,0,stMat('#6f9ab0',.3,.4));
          for(let k=-3;k<=3;k++)
            U.box(group,.28,1.0,bl*.82,bx+k*bd*.16,bh+1.5,0,MAT.frame);
        }else if(motif==='classic'){
          U.box(group,bd+5,1.1,bl+4,bx,bh+1.0,0,stMat('#6b5a49',.8,.08));
          U.box(group,1.0,2.6,bl*.9,fx-.4,bh-.9,0,stMat('#8a7358',.8,.08));
        }else if(SIM.MOTIF_EXT && SIM.MOTIF_EXT[motif]){
          /* ---------- 线路自带母题扩展点 ----------
           * 线路数据文件通过 SIM.MOTIF_EXT[name] = fn(ctx) 注册专属母题，
           * 不需要改动本文件。ctx 内含 group 与站房几何上下文。
           * 约定：**单参数 ctx**（线路侧统一用 function(ctx){...} 解构），
           * 早期版本曾用 fn(group, ctx) 双参数，已废弃，勿再改回。
           */
          SIM.MOTIF_EXT[motif]({ bd:bd, bl:bl, bh:bh, bx:bx, fx:fx,
            group:group, st:st, stMat:stMat, roofHex:roofHex, mat:mat, MAT:MAT, U:U, T:T,
            darkRed:darkRed, stone:stone, bronze:bronze });
        }else{
          // 其余线侧式小站：加一圈可辨识的深色檐口，避免纯玻璃盒
          U.box(group,bd+4,.40,bl+3,bx,bh+1.05,0,stMat(roofHex,.7,.12));
        }
      })();

      /* ---------- 站名大牌（Sprite 始终正面，避免镜像） ---------- */
      const namePlate=new T.Sprite(new T.SpriteMaterial({
        map:stationPlate(st),transparent:true,depthWrite:false,depthTest:false
      }));
      namePlate.renderOrder=6;
      namePlate.material.userData={owned:true};
      namePlate.scale.set(big?12:8.6,big?3.1:2.25,1);
      namePlate.position.set(9.2,canopyH+1.9,LEN*.12); group.add(namePlate);

      /* ---------- 站前广场（空中俯瞰可见） ---------- */
      const squareX=bx+bd/2+22;
      U.box(group,34,.12,bl*.9,squareX,.02,0,MAT.platformSide);
      for(let k=-2;k<=2;k++)
        U.box(group,30,.02,1.2,squareX,.09,-22+k*22,MAT.whiteLine);
      const cars=[];
      for(let k=0;k<6;k++) cars.push({w:2.4,h:1.5,d:9,x:squareX+6+(k%2)*4,y:.85,z:-14+k*10});
      U.batch(group,stMat('#b9c6d2',.45,.3),cars);
      for(let k=-2;k<=2;k++){
        U.box(group,.16,8.5,.16,squareX+15,.02,-30+k*15,MAT.steel);
        U.box(group,.5,.5,1.6,squareX+15,8.7,-30+k*15,MAT.whiteLine);
      }
    }
    function rndLocal(a,b){ let s=0; const str=a+'|'+b; for(let i=0;i<str.length;i++)s=(s*31+str.charCodeAt(i))>>>0; return U.rng(s)(); }

    /* ---------- 桥 / 隧 / 机场 / 城市 ---------- */
    function buildLandmark(group,lm){
      const L=lm.length;
      /* 地下段洞口：门框 + 翼墙 + 标识（广深港 108km 处） */
      if(lm.kind==='portal'){
        const h=10.5;
        U.box(group,6,h,3.2,-11.5,h/2,0,MAT.concrete);
        U.box(group,6,h,3.2, 11.5,h/2,0,MAT.concrete);
        U.box(group,35,2.6,3.6,0,h-1.3,0,MAT.concrete);
        U.box(group,20,6.4,.6,0,3.4,-.9,MAT.dark);        // 洞内黑口
        [-1,1].forEach(s=>{
          const wing=U.box(group,11,7.5,1.2,s*19,3.6,2.2,MAT.concrete);
          wing.rotation.y=s*-.34;
        });
        const sign=new T.Mesh(GEO.plane,new T.MeshBasicMaterial({
          map:U.plate({w:640,h:150,title:'地下区段入口',sub:lm.note,bg:'#10202b',fg:'#f5d67a',titleSize:.40}),
          side:T.DoubleSide}));
        sign.material.userData={owned:true};
        sign.scale.set(13,3.0,1); sign.position.set(0,h+3.0,1.4); group.add(sign);
        return;
      }
      /* 水下隧道（狮子洋）：洞身 + 上层水面 + 两端洞门，不做两侧山体 */
      if(lm.kind==='underwater'){
        const tube=new T.Mesh(new T.CylinderGeometry(10.4,10.4,L,18,1,true),
          U.mat(0x39434a,{roughness:.95,side:T.DoubleSide}));
        tube.rotation.x=Math.PI/2; tube.position.set(0,5.6,-L/2); group.add(tube);
        [-1,1].forEach(s=>{
          const ring=new T.Mesh(new T.TorusGeometry(10.6,.9,10,26,Math.PI),MAT.concrete);
          ring.rotation.z=s>0?0:Math.PI;
          ring.position.set(0,6.2,s>0?0:-L); group.add(ring);
          U.box(group,26,9,.8,0,4.6,s>0?-.4:-L+.4,MAT.concrete);
        });
        const water=new T.Mesh(GEO.plane,MAT.water);
        water.rotation.x=-Math.PI/2; water.scale.set(380,L+120,1);
        water.position.set(0,15.6,-L/2); group.add(water);
        for(let z=-L/2;z<L/2;z+=26) [-1,1].forEach(s=>U.box(group,.5,.24,1.6,s*7.4,9.0,z,MAT.white));
        const sign=new T.Mesh(GEO.plane,new T.MeshBasicMaterial({
          map:U.plate({w:640,h:150,title:lm.name,sub:lm.note,bg:'#0b2b3a',fg:'#f5d67a',titleSize:.40}),
          side:T.DoubleSide}));
        sign.material.userData={owned:true};
        sign.scale.set(15,3.2,1); sign.position.set(0,13.0,2); group.add(sign);
        return;
      }
      if(lm.kind==='tunnel'){
        // 山体避开洞身净空，从两侧包住隧道，不侵入轨道与洞门
        [-1,1].forEach(s=>{
          const hill=new T.Mesh(new T.ConeGeometry(26,42,7),U.mat(0x5e7560,{roughness:1,flatShading:true}));
          hill.position.set(s*45,20,0); hill.scale.set(1,1,L/60); group.add(hill);
        });
        const arch=new T.Mesh(new T.CylinderGeometry(11,11,L,18,1,true),U.mat(0x3a444a,{roughness:.95,side:T.DoubleSide}));
        arch.rotation.x=Math.PI/2; arch.position.set(0,6.2,-L/2); group.add(arch);
        const portal=new T.Mesh(new T.TorusGeometry(10.4,.85,10,28,Math.PI),MAT.concrete);
        portal.position.set(0,6.2,-L/2); group.add(portal);
        for(let z=-L/2;z<L/2;z+=24){
          [-1,1].forEach(s=>U.box(group,.5,.24,1.6,s*7.4,9.0,z,MAT.white));
        }
        const sign=new T.Mesh(GEO.plane,new T.MeshBasicMaterial({map:U.plate({w:512,h:128,title:lm.name,sub:lm.note,bg:'#10202b',fg:'#f5d67a',titleSize:.42}),side:T.DoubleSide}));
        sign.material.userData={owned:true};
        sign.scale.set(9,2.2,1); sign.position.set(0,12.6,-L/2-1); group.add(sign);
        return;
      }
      if(lm.kind==='airport'){
        U.box(group,44,.5,190,-72,.10,0,MAT.concrete);
        for(let i=0;i<9;i++) U.box(group,1.4,.06,7,-72,.37,-80+i*20,MAT.whiteLine);
        U.box(group,7,22,7,-46,11,26,MAT.white);
        U.box(group,12,4.5,12,-46,23.8,26,MAT.glass);
        const plane=new T.Group(); plane.name='plane';
        U.box(plane,3.2,3.2,27,0,0,0,MAT.white);
        U.box(plane,2.4,1.4,5,0,.9,-12,MAT.glass);
        U.box(plane,28,.8,6,0,-.4,1,MAT.white);
        U.box(plane,11,.7,3.2,0,.3,12,MAT.white);
        U.box(plane,.8,5.2,4.2,0,2.8,12,MAT.wallWarm);
        [-8,8].forEach(s=>U.box(plane,2.2,2.2,6,s,-1.4,1,MAT.steel));
        plane.position.set(-72,32,22); plane.rotation.y=.12;
        plane.userData.baseY=32; group.add(plane); group.userData.plane=plane;
        return;
      }
      if(lm.kind==='city'){
        const rnd=U.rng(771+Math.round((lm.km||0)*31));
        const cityMat=new T.MeshStandardMaterial({map:winTex,roughness:.55,metalness:.25});
        for(let i=0;i<26;i++){
          const side=rnd()<.5?-1:1;
          const z=-L/2+rnd()*L;
          const w=8+rnd()*14,h=14+rnd()*52,d=8+rnd()*14;
          const kmAt=(lm.km||0)-z/U_PER_KM;
          const inner=Math.max(26,yardHalfAtKm(kmAt)+8);
          const x=side*(inner+w/2+rnd()*95);
          U.box(group,w,h,d,x,h/2,z,cityMat);
          U.box(group,w+1,.6,d+1,x,h+.3,z,MAT.concrete);
        }
        return;
      }
      /* 独峰：华山北侧的花岗岩峰簇（徐兰高铁专属地标） */
      if(lm.kind==='peak'){
        const rock=U.mat(0x9aa0a2,{roughness:.96,flatShading:true});
        [[-96,52,0,36],[-66,66,-24,26],[-122,44,30,26],[-78,36,-48,20]].forEach((d,i)=>{
          const p=new T.Mesh(new T.ConeGeometry(d[3],d[1],6+(i%2)),rock);
          p.position.set(d[0],d[1]/2,d[2]); p.rotation.y=i*.7; group.add(p);
          const cap=new T.Mesh(new T.ConeGeometry(d[3]*.30,d[1]*.30,6),U.mat(0xb9c0c0,{roughness:.92,flatShading:true}));
          cap.position.set(d[0],d[1]*.86,d[2]); group.add(cap);
        });
        U.box(group,76,26,9,-92,13,-6,rock).rotation.z=.16;
        const sign=new T.Mesh(GEO.plane,new T.MeshBasicMaterial({
          map:U.plate({w:512,h:128,title:lm.name,sub:lm.note,bg:'#26343a',fg:'#ffe9a8',titleSize:.40}),
          side:T.DoubleSide}));
        sign.material.userData={owned:true};
        sign.scale.set(10,2.4,1); sign.position.set(-60,26,4); group.add(sign);
        return;
      }
      /* 关城：嘉峪关（兰新客专）—— 城墙 + 垛口 + 三层城楼，置于线路南侧 */
      if(lm.kind==='fort'){
        const brick=U.mat(0x8a7f66,{roughness:.96});
        const dark=U.mat(0x6f6150,{roughness:.9});
        const wood=U.mat(0x7c4a35,{roughness:.8});
        const fx=-92, half=34;
        [[fx,half,68,5],[fx,-half,68,5],[fx-half,0,5,68],[fx+half,0,5,68]].forEach(w=>{
          U.box(group,w[2],9,w[3],w[0],4.5,w[1],brick);
        });
        for(let k=-6;k<=6;k++){
          U.box(group,2.2,1.5,1.2,fx+k*5.2,9.8,half,brick);
          U.box(group,2.2,1.5,1.2,fx+k*5.2,9.8,-half,brick);
          U.box(group,1.2,1.5,2.2,fx+half,9.8,k*5.2,brick);
        }
        U.box(group,24,7,14,fx+half,10.5,0,dark);
        U.box(group,20,5,11,fx+half,16.5,0,wood);
        U.box(group,24,1.2,14,fx+half,19.2,0,dark);
        U.box(group,16,3.6,9,fx+half,21.4,0,wood);
        U.box(group,21,1.1,12,fx+half,23.3,0,dark);
        [[-1,-1],[1,-1],[1,1],[-1,1]].forEach(s=>{
          U.box(group,7,5,7,fx+s[0]*half,11.5,s[1]*half,wood);
          U.box(group,9,1.0,9,fx+s[0]*half,14.2,s[1]*half,dark);
        });
        const sign=new T.Mesh(GEO.plane,new T.MeshBasicMaterial({
          map:U.plate({w:640,h:150,title:lm.name,sub:lm.note,bg:'#3a2a1a',fg:'#ffe6a8',titleSize:.40}),
          side:T.DoubleSide}));
        sign.material.userData={owned:true};
        sign.scale.set(15,3.2,1); sign.position.set(fx,16.5,14); group.add(sign);
        return;
      }
      /* 限速圆牌：350→250 分界（徐兰宝兰段入口） */
      if(lm.kind==='limit'){
        const speed=lm.speed||250;
        const cv=U.canvas(256,256), cx=cv.getContext('2d');
        cx.clearRect(0,0,256,256);
        cx.fillStyle='#f7f4ea'; cx.beginPath(); cx.arc(128,128,116,0,Math.PI*2); cx.fill();
        cx.strokeStyle='#c8342e'; cx.lineWidth=24; cx.beginPath(); cx.arc(128,128,102,0,Math.PI*2); cx.stroke();
        cx.fillStyle='#151515'; cx.font='bold 116px Arial,sans-serif';
        cx.textAlign='center'; cx.textBaseline='middle'; cx.fillText(String(speed),128,138);
        const tex=U.texture(cv);
        [-1,1].forEach(s=>{
          U.box(group,.26,8.0,.26,s*11.8,4.0,0,MAT.steel);
          const face=new T.Mesh(new T.CircleGeometry(2.1,30),
            new T.MeshBasicMaterial({map:tex,transparent:true,side:T.DoubleSide}));
          face.position.set(s*11.8,8.9,0); group.add(face);
        });
        U.box(group,30,.5,.5,0,12.6,0,MAT.steel);
        const sign=new T.Mesh(GEO.plane,new T.MeshBasicMaterial({
          map:U.plate({w:640,h:140,title:lm.name,sub:lm.note,bg:'#3a2a12',fg:'#ffe6a0',titleSize:.38}),
          side:T.DoubleSide}));
        sign.material.userData={owned:true};
        sign.scale.set(13,2.8,1); sign.position.set(0,14.4,0); group.add(sign);
        return;
      }
      /* 线路接口：分岔高架 + 接口门架 + 线路牌
       * 郑州东（京广）、徐州东（京沪/徐盐/徐连）、西安北（大西/西成/银西）、
       * 兰州西（兰新/兰中城际）、乌鲁木齐（兰新）用同一套构件。 */
      if(lm.kind==='junction'){
        const list=(lm.lines&&lm.lines.length?lm.lines:['其它高铁']).slice(0,3);
        [-1,1].forEach(s=>U.box(group,.58,9.6,.58,s*12.2,4.8,0,MAT.steel));
        U.box(group,26,.8,.8,0,9.6,0,MAT.steel);
        const sign=new T.Mesh(GEO.plane,new T.MeshBasicMaterial({
          map:U.plate({w:768,h:190,title:(lm.name||'线路接口'),
            sub:list.join('  /  '),bg:'#0b3a2e',fg:'#eafff5',titleSize:.40,
            border:'rgba(127,224,160,.8)'}),side:T.DoubleSide}));
        sign.material.userData={owned:true};
        sign.scale.set(17,4.2,1); sign.position.set(0,12.4,0); group.add(sign);

        const rnd=U.rng(Math.round(lm.km*97)+13);
        list.forEach((name,i)=>{
          const z0=(i-(list.length-1)/2)*26;
          const dz=(i%2?1:-1)*(22+i*16);
          const a=new T.Vector3(15,1.6,z0), b=new T.Vector3(80+i*24,7.2+i*1.7,z0+dz);
          const dir=new T.Vector3().subVectors(b,a), len=dir.length();
          const deck=U.box(group,1,1,1,0,0,0,MAT.concrete);
          deck.scale.set(len,1.05,9.4);
          deck.position.copy(a).add(b).multiplyScalar(.5);
          deck.rotation.y=Math.atan2(-dir.z,dir.x);
          // 双轨 + 接触网
          const perp=new T.Vector3(-dir.z,0,dir.x).normalize();
          [-.7175,.7175].forEach(d=>{
            const p1=a.clone().addScaledVector(perp,d).setY(a.y+.62);
            const p2=b.clone().addScaledVector(perp,d).setY(b.y+.62);
            U.rod(group,p1,p2,.075,MAT.rail,6);
          });
          for(let k=1;k<=5;k++){
            const t=k/6, p=new T.Vector3().lerpVectors(a,b,t);
            U.box(group,2.6,Math.max(1,p.y),2.6,p.x,p.y/2,p.z,MAT.concrete);
          }
          for(let k=1;k<=3;k++){
            const t=k/4, p=new T.Vector3().lerpVectors(a,b,t);
            U.box(group,.20,6.0,.20,p.x,p.y+3.2,p.z,MAT.steel);
            U.box(group,.9,.16,.16,p.x+1.2,p.y+6.1,p.z,MAT.steel);
          }
          // 端部线路牌
          const tag=new T.Mesh(GEO.plane,new T.MeshBasicMaterial({
            map:U.plate({w:384,h:110,title:name,sub:'',bg:'#10202b',fg:'#ffe28a',titleSize:.40}),
            side:T.DoubleSide}));
          tag.material.userData={owned:true};
          const mid=new T.Vector3().lerpVectors(a,b,.72);
          tag.scale.set(9,2.6,1);
          tag.position.set(mid.x,mid.y+8.2,mid.z);
          tag.rotation.y=Math.atan2(-dir.z,dir.x);
          group.add(tag);
        });
        return;
      }
      // 桥梁（普通 / 斜拉）
      const water=new T.Mesh(GEO.plane,MAT.water);
      water.rotation.x=-Math.PI/2; water.scale.set(340,L+160,1); water.position.set(0,-.10,-L/2); group.add(water);
      U.box(group,30,.6,L+40,0,-.05,-L/2,MAT.concrete);
      TRACKS.forEach(cx=>[-.7175,.7175].forEach(dx=>U.box(group,.075,.15,L+40,cx+dx,.32,-L/2,MAT.rail)));
      for(let z=-L/2;z<L/2;z+=28){
        U.box(group,3.2,15,3.2,-9,-7.0,z,MAT.concrete);
        U.box(group,3.2,15,3.2, 9,-7.0,z,MAT.concrete);
        U.box(group,30,1.1,3.2,0,-.6,z,MAT.steelDark);
      }
      [-1,1].forEach(s=>{
        U.box(group,.3,2.1,L+40,s*13.5,1.7,-L/2,MAT.steel);
        U.box(group,.16,.12,L+40,s*13.5,2.8,-L/2,MAT.wireHi);
      });
      if(lm.kind==='cableBridge'){
        // 天兴洲大桥：双塔倒 Y + 三索面 192 根（视觉抽稀 2×16×3）
        const towerZ=[-L*.18,L*.18];
        towerZ.forEach(tz=>{
          [-18,18].forEach(sx=>{
            U.box(group,3.0,95,3.0,sx,52,tz,MAT.concrete);
            const limb=U.box(group,3.0,78,3.0,sx+(sx>0?4:-4),138,tz,MAT.concrete);
            limb.rotation.z=sx>0?-.09:.09;
          });
          U.box(group,44,4,6,0,100,tz,MAT.concrete);
          U.box(group,30,3,6,0,182,tz,MAT.concrete);
        });
        const pts=[];
        towerZ.forEach(tz=>{
          [-15,0,15].forEach(sx=>{
            [1,-1].forEach(dir=>{
              for(let i=1;i<=16;i++){
                pts.push(new T.Vector3(sx,180,tz),new T.Vector3(sx,16,tz+dir*(8+i*11)));
              }
            });
          });
        });
        const lg=new T.BufferGeometry().setFromPoints(pts); U.owned(lg);
        group.add(new T.LineSegments(lg,new T.LineBasicMaterial({color:0xd9e3ea,transparent:true,opacity:.62})));
        // 上层公路面
        U.box(group,27,.8,L*.62,0,15.4,0,MAT.dark);
        [-1,1].forEach(s=>U.box(group,.4,1.1,L*.62,s*13.2,16.2,0,MAT.steel));
        const sign=new T.Mesh(GEO.plane,new T.MeshBasicMaterial({map:U.plate({w:640,h:140,title:lm.name,sub:lm.note,bg:'#102b3a',fg:'#f5d67a',titleSize:.40}),side:T.DoubleSide}));
        sign.material.userData={owned:true};
        sign.scale.set(15,3.2,1); sign.position.set(0,30,-L*.28); group.add(sign);
      } else if(lm.kind==='archBridge'){
        /* ---------- 连续钢桁拱（南京大胜关长江大桥） ----------
         * 实车为 2×336m 连续钢桁拱、六线铁路。本实现按用户口径只画 4 线：
         * 中间本务 2 线（TRACKS）＋ 两侧悬臂各 1 线（宁和城际 S3 一来一回），
         * 沪汉蓉那 2 线不画。实车宁和线正是以悬臂分列在 4 条铁路外侧。
         * 拱肋必须用 TubeGeometry 实体：折线在发白的江雾前景里会完全看不见。 */
        const span=L/2, archH=Math.min(58, Math.max(26, L*.16));
        for(let s2=0;s2<2;s2++){
          const z0=-s2*span, z1=-(s2+1)*span;
          [-13,13].forEach(sx=>{
            const pts=[];
            for(let i=0;i<=18;i++){
              const t=i/18;
              pts.push(new T.Vector3(sx, Math.sin(Math.PI*t)*archH+.9, z0+(z1-z0)*t));
            }
            const tube=new T.Mesh(
              new T.TubeGeometry(new T.CatmullRomCurve3(pts),40,1.8,7,false), MAT.steelDark);
            U.owned(tube.geometry); group.add(tube);
            for(let i=1;i<9;i++){                                  // 吊杆
              const t=i/9, ay=Math.sin(Math.PI*t)*archH+.9;
              U.box(group,.42,ay-1.4,.42,sx,(ay+1.4)/2,z0+(z1-z0)*t,MAT.steelDark);
            }
          });
          [.2,.4,.6,.8].forEach(f=>{                               // 横向风撑
            const z=z0+(z1-z0)*f, y=Math.sin(Math.PI*f)*archH+.9;
            U.box(group,27,.55,.55,0,y,z,MAT.steel);
          });
          [-13,13].forEach(sx=>U.box(group,3.0,6.4,3.4,sx,3.2,z0,MAT.concrete));  // 拱脚
          [-13,13].forEach(sx=>U.box(group,2.6,4.6,2.8,sx,2.3,z1,MAT.concrete));
        }
        /* 宁和城际 S3：两侧悬臂外挂（粉紫线路，实车即分列京沪两侧） */
        [-19.5,19.5].forEach(sx=>{
          U.box(group,4.8,.40,L+30,sx,.62,-L/2,MAT.concrete);            // 悬臂板
          [-1,1].forEach(d=>U.box(group,.12,.11,L+30,sx+d*.72,.84,-L/2,MAT.rail));
          for(let z=0;z>-L;z-=24)                                        // 斜撑
            U.box(group,.34,1.1,1.4,sx-Math.sign(sx)*1.0,0,z,MAT.steel);
        });
        /* 桥区接触网立柱 */
        for(let z=-18;z>-L;z-=55){
          [-1,1].forEach(s=>U.box(group,.22,7.0,.22,s*11.5,3.9,z,MAT.steel));
        }
        const asign=new T.Mesh(GEO.plane,new T.MeshBasicMaterial({
          map:U.plate({w:760,h:150,title:lm.name,sub:lm.note,bg:'#0d2430',fg:'#f5d67a',titleSize:.34}),
          side:T.DoubleSide}));
        asign.material.userData={owned:true};
        asign.scale.set(19,3.9,1); asign.position.set(0,archH+14,-L*.5); group.add(asign);
      }
    }

    /* ---------- 分块池 ---------- */
    const chunks=[];
    for(let i=0;i<POOL;i++){
      const g=new T.Group(); root.add(g); chunks.push({group:g,idx:-99999});
    }
    function refreshChunks(km){
      const base=Math.floor(km*U_PER_KM/CHUNK)-2;
      /* 超出 activePool 的块直接隐藏并标记为失效，下次降档/升档时按需重建 */
      for(let i=activePool;i<POOL;i++){
        const c=chunks[i];
        if(c.group.visible){ U.clear(c.group); c.group.visible=false; c.idx=-99999; }
      }
      /* 每帧最多重建 1 块：单块（铺轨 + 景物 + 合批）在手机上要 40~80ms，
       * 原来跳站 / 切线时一次连建 7 块就是半秒硬卡。分帧之后远处块晚 1~6 帧
       * 出现，雾里根本看不出来，但手感平顺很多。 */
      let built=0;
      for(let i=0;i<activePool;i++){
        const idx=base+i, c=chunks[i];
        if(idx!==c.idx && built>=1){ c.group.visible=false; continue; }
        c.group.visible=true;
        if(idx===c.idx) continue;
        built++;
        U.clear(c.group);
        c.idx=idx; c.group.position.z=-idx*CHUNK;
        if(idx<0) continue;
        const chunkKm0=idx*CHUNK/U_PER_KM, chunkKm1=(idx+1)*CHUNK/U_PER_KM;
        const kmMid=(idx-.5)*CHUNK/U_PER_KM;
        const biome=SIM.biomeAt(line,kmMid);
        buildTrack(c.group, idx);
        /* 地下段：算出该块内**实际重叠**的局部 z 范围。
         * 原先只看块中点是否在地下，洞口前后的地面段会被隧道壳整块包住；
         * 现在按重叠段铺壳，剩余部分照常铺地面景物，洞口处由壳体内的洞门收口。 */
        let z0=-1, z1=-1, ug=null;
        const ugs=line.underground||[];
        for(let k=0;k<ugs.length;k++){
          const u=ugs[k];
          if(u.to<=chunkKm0 || u.from>=chunkKm1) continue;
          const a=Math.max(0,(u.from-chunkKm0)*U_PER_KM);
          const b=Math.min(CHUNK,(u.to-chunkKm0)*U_PER_KM);
          if(b-a>.6){ if(z0<0||a<z0) z0=a; if(b>z1) z1=b; if(!ug) ug=u; }
        }
        if(ug){
          /* 先铺地面（整块），再把隧道壳盖上去：
             隧道顶板 + 覆土会压住地面景物，地下段从外面看是连续城市地表，
             从洞内看是隧道内壁。洞口两侧由壳体内的洞门收口。 */
          buildScenery(c.group,idx,biome);
          buildTunnelShell(c.group,ug,biome,z0,z1,idx);
        }
        else buildScenery(c.group,idx,biome);
        markShadows(c.group);
        /* 块内静态件合批：同材质的小物件合成一个几何，把每块 90+ 个 draw call
           压到个位数。地面 / 水面 / 雨棚面用共享 GEO.plane，必须排除
           （它们需要单独控制可见性与投影）。 */
        U.mergeStatic(c.group, { skipGeo:[GEO.plane] });
        /* 再把同几何同材质的 InstancedMesh 合并：每块通常还能省 4~6 次 draw call */
        U.compactInstanced(c.group);
      }
    }

    /* ---------- 地标池（车站 / 桥隧 / 彩蛋） ---------- */
    const marks=[];
    for(let i=0;i<4;i++){ const g=new T.Group(); root.add(g); marks.push({group:g,key:''}); }
    const landmarkData=[];
    line.stations.forEach(st=>landmarkData.push({type:'station',km:st.km,key:'st:'+st.name,data:st}));
    (line.landmarks||[]).forEach(lm=>landmarkData.push({type:'lm',km:lm.km,key:'lm:'+lm.name,data:lm}));
    (line.junctions||[]).forEach(jn=>{
      if(jn.noBuild) return;          // 虚拟联络段由 buildHubLink 出几何
      landmarkData.push({type:'lm',km:jn.km,key:'jn:'+jn.name,
        data:Object.assign({kind:'junction',length:120},jn)});
    });
    landmarkData.sort((a,b)=>a.km-b.km);

    const activeLandmarks=[];
    function refreshLandmarks(km){
      activeLandmarks.length=0;
      for(let i=0;i<landmarkData.length;i++){
        const d=landmarkData[i];
        const visible=d.type==='station'
          ? Math.abs(d.km-km)<=yardOfStation(d.data).l
          : d.km>=km-2.2&&d.km<km+9;
        if(visible)activeLandmarks.push(d);
      }
      activeLandmarks.sort((a,b)=>Math.abs(a.km-km)-Math.abs(b.km-km));
      const n=Math.min(marks.length,activeLandmarks.length);
      marks.forEach((m,i)=>{
        const d=i<n?activeLandmarks[i]:null;
        const key=d?d.key:'';
        if(key===m.key) return;
        U.clear(m.group); m.key=key;
        // 清理已被移除的站台灯引用，避免地标反复加载时数组无限增长
        for(let k=stationLamps.length-1;k>=0;k--) if(!stationLamps[k].parent) stationLamps.splice(k,1);
        if(!d) return;
        m.group.position.z=-d.km*U_PER_KM;
        if(d.type==='station') buildStation(m.group,d.data);
        else buildLandmark(m.group,d.data);
        markShadows(m.group);
        /* 站房 / 地标也合批：一座站房有几十个 box（墙面、雨篷、家具、导向牌…），
           同材质的合并成一个几何。排除共享 GEO.plane（雨棚面 / 地面 / 水面）
           与 noMerge 标记的屋顶，它们需要单独控制可见性与投影。 */
        U.mergeStatic(m.group, { skipGeo:[GEO.plane] });
        // 雨棚屋面是水平单面网格，需要显式开启投影才能在路上落下大片棚影
        if(d.type==='station'){
          m.group.traverse(o=>{ if(o.isMesh && o.geometry===GEO.plane && o.material===MAT.roof){ o.castShadow=true; o.receiveShadow=true; } });
        }
        m.group.userData.plane=null;
        const p=m.group.getObjectByName('plane');
        if(p) m.group.userData.plane=p;
      });
    }

    /* ---------- V0.2 枢纽联络线：高架弯道（按位置加载，2 个独立槽位） ----------
     * 几何是示意：中心线在局部 -x 侧拱出 lateral，同时抬高 rise，
     * 端头回到正线（列车侧的 lateral/heading 用同一剖面，见 sim.js）。
     * draw call：混凝土（桥面+桥墩+声屏障）1 个、钢轨 1 个，共 2 个/段。
     */
    function hubAcc(){ return { pos: [], idx: [] }; }
    function hubStrip(a, pts, hw, latOff, yBase, h){
      const base = a.pos.length / 3;
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        const q = pts[Math.max(0, i - 1)], r = pts[Math.min(pts.length - 1, i + 1)];
        let nx = -(r.z - q.z), nz = (r.x - q.x);
        const L = Math.hypot(nx, nz) || 1; nx /= L; nz /= L;
        const cx = p.x + nx * latOff, cz = p.z + nz * latOff, y = p.y + yBase;
        a.pos.push(cx - nx * hw, y, cz - nz * hw);
        a.pos.push(cx + nx * hw, y, cz + nz * hw);
        a.pos.push(cx + nx * hw, y + h, cz + nz * hw);
        a.pos.push(cx - nx * hw, y + h, cz - nz * hw);
      }
      for (let i = 0; i < pts.length - 1; i++) {
        const a0 = base + i * 4, b0 = base + (i + 1) * 4;
        for (let k = 0; k < 4; k++) {
          const k2 = (k + 1) % 4;
          a.idx.push(a0 + k, b0 + k, b0 + k2);
          a.idx.push(a0 + k, b0 + k2, a0 + k2);
        }
      }
    }
    function hubPrism(a, cx, cz, hw, y0, y1) {
      const p0 = { x: cx, y: 0, z: cz + hw }, p1 = { x: cx, y: 0, z: cz - hw };
      hubStrip(a, [p0, p1], hw, 0, y0, Math.max(.2, y1 - y0));
    }
    function hubMesh(a, material) {
      if (!a.idx.length) return null;
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(a.pos, 3));
      g.setIndex(a.idx);
      g.computeVertexNormals();
      g.computeBoundingSphere();
      const m = new T.Mesh(g, material);
      m.castShadow = true; m.receiveShadow = true;
      return m;
    }
    function buildHubLink(group, hl) {
      const L = Math.max(40, (hl.to - hl.from) * U_PER_KM);
      const A = hl.lateral || 12, H = hl.rise || 5;
      const side = hl.side || -1;
      const N = Math.max(18, Math.min(96, Math.round(L / 7)));
      const pts = [];
      for (let i = 0; i <= N; i++) {
        const t = i / N, s = Math.sin(Math.PI * t);
        pts.push({ x: side * A * s * s, y: H * s * s, z: L / 2 - L * t });
      }
      const conc = hubAcc(), rail = hubAcc(),sleepers=[],posts=[],lamps=[];
      hubStrip(conc, pts, 2.85, 0, -.42, .62);
      [-2.62, 2.62].forEach(off => {
        hubStrip(conc,pts,.10,off,.20,1.08);
        hubStrip(rail,pts,.035,off,1.26,.06);
      });
      [-.7175,.7175].forEach(off => hubStrip(rail, pts, .055, off, .20, .16));
      for(let i=0;i<=N;i++){
        const p=pts[i];sleepers.push({x:p.x,y:p.y+.17,z:p.z,w:2.55,h:.10,d:.22});
        if(i%4===0){
          const side=i%8===0?1:-1;
          posts.push({x:p.x+side*2.28,y:p.y+3.0,z:p.z,w:.11,h:5.7,d:.11});
          posts.push({x:p.x,y:p.y+5.75,z:p.z,w:4.7,h:.10,d:.10});
          lamps.push({x:p.x,y:p.y+5.35,z:p.z,w:.08,h:.08,d:4.5});
        }
        if(i%3===0&&p.y>1.6&&Math.abs(p.x)>5.5){
          hubPrism(conc,p.x,p.z,.72,0,p.y-.42);
          hubPrism(conc,p.x,p.z,1.6,p.y-.85,p.y-.42);
        }
      }
      U.batchGeo(group,GEO.box,MAT.slab,sleepers);
      U.batchGeo(group,GEO.box,MAT.steel,posts);
      U.batchGeo(group,GEO.box,MAT.steelDark,lamps);
      const mc = hubMesh(conc, MAT.concrete); if (mc) group.add(mc);
      const mr = hubMesh(rail, MAT.rail); if (mr) group.add(mr);
      group.position.z = -hl.km * U_PER_KM;
      group.name = 'hubLink:' + (hl.name || '');
    }
    const hubPool = [];
    for (let i = 0; i < 2; i++) { const g = new T.Group(); root.add(g); hubPool.push({ group: g, key: '' }); }
    const hubData = (line.hubLinks || []).slice().sort((a, b) => a.km - b.km);
    function refreshHubLinks(km) {
      const near = [];
      /* 按「世界距离」预加载：至少提前 520 世界单位（约一屏雾距）建好，
       * 只按公里数写死会在 unitPerKm=22 的线上到跟前才加载，出现桥体弹入。 */
      const padKm = Math.max(6, 520 / U_PER_KM);
      for (let i = 0; i < hubData.length; i++) {
        const h = hubData[i];
        if (km >= h.from - padKm && km <= h.to + padKm) near.push(h);
      }
      near.sort((a, b) => Math.abs(a.km - km) - Math.abs(b.km - km));
      hubPool.forEach((m, i) => {
        const d = near[i] || null;
        const key = d ? (d.name + ':' + d.km) : '';
        if (key === m.key) return;
        U.clear(m.group); m.key = key;
        if (d) { buildHubLink(m.group, d); markShadows(m.group); }
      });
    }

    /* ---------- 天气：雨 / 雪粒子 + 雷电闪光 ---------- */
    const precip = (function(){
      const N=900, g=new T.BufferGeometry(), pos=new Float32Array(N*3), rnd=U.rng(8821);
      for(let i=0;i<N;i++){
        pos[i*3]=(rnd()-.5)*170; pos[i*3+1]=rnd()*60; pos[i*3+2]=(rnd()-.5)*230;
      }
      g.setAttribute('position',new T.BufferAttribute(pos,3));
      const m=new T.PointsMaterial({color:0xc9dcec,size:.24,transparent:true,opacity:.78,
        depthWrite:false,sizeAttenuation:true,fog:false});
      const p=new T.Points(g,m); p.visible=false; p.frustumCulled=false; scene.add(p);
      return {mesh:p,geo:g,arr:pos,n:N,rnd};
    })();
    function wx(){
      return SIM.FLEET ? SIM.FLEET.weather(weatherId) :
        {fog:.34,rain:0,snow:0,thunder:0,exposure:1,name:'晴'};
    }
    function setWeather(id){
      weatherId=id||'clear';
      const w=wx();
      precip.mesh.visible=!!(w.rain||w.snow||w.sand);
      precip.mesh.material.size=w.snow?.46:(w.sand?.34:.24);
      precip.mesh.material.opacity=w.snow?.92:(w.sand?.72:.78);
      precip.mesh.material.color.setHex(w.snow?0xffffff:(w.sand?0xd8b070:0xc9dcec));
      applyFog();
      return w;
    }
    function updateWeather(dt,tz){
      const w=wx();
      // 雷电：短暂提高环境亮度模拟闪电
      if(w.thunder){
        thunderT-=dt;
        if(thunderT<=0){ flashT=.16; thunderT=2.4+Math.random()*5.5; }
      }
      if(flashT>0){ flashT-=dt; hemi.intensity*=1; }
      const base=TIMES[timeIdx];
      hemi.intensity=base.hemi*(flashT>0?3.6:1)*(w.exposure||1);
      sun.intensity=base.sun*(flashT>0?2.2:1)*(w.exposure||1);
      /* 沙尘：整幅雾色偏黄褐，天空与远景一起失饱和 */
      scene.fog.color.copy(fogColor);
      if(w.tint) scene.fog.color.lerp(new T.Color(w.tint),.62);
      if(!precip.mesh.visible) return;
      const a=precip.arr,n=precip.n,fall=(w.snow?5:(w.sand?9:40))*dt,t=performance.now()*.001;
      for(let i=0;i<n;i++){
        a[i*3+1]-=fall;
        if(w.snow) a[i*3]+=Math.sin(t+i)*dt*1.2;
        if(w.sand){
          a[i*3]+=dt*26;                          // 强侧风把沙粒横向吹过画面
          if(a[i*3]>85) a[i*3]=-85;
        }
        if(a[i*3+1]<0){ a[i*3+1]=58; a[i*3]=(precip.rnd()-.5)*170; }
      }
      precip.geo.attributes.position.needsUpdate=true;
      precip.mesh.position.z=tz;
    }

    /* ---------- 停站乘降：有头/躯干/四肢的旅客，不再用圆柱 ---------- */
    const dwellPeople=[];
    let dwellOwner=null, dwellKey='';
    function makePerson(hex){
      const g=new T.Group();
      const cloth=U.mat(hex,{roughness:.94}), skin=U.mat(0xe0b899,{roughness:.9});
      const head=new T.Mesh(GEO.sphere,skin); head.scale.set(.115,.13,.115);
      head.position.y=1.63; g.add(head);
      const torso=new T.Mesh(U.BOX,cloth); torso.scale.set(.30,.62,.20);
      torso.position.y=1.15; g.add(torso);
      const arms=[],legs=[];
      [-1,1].forEach(s=>{
        const arm=new T.Mesh(U.BOX,U.mat(0x35414e,{roughness:.92}));
        arm.scale.set(.085,.52,.085); arm.position.set(s*.21,1.15,0); g.add(arm); arms.push(arm);
        const leg=new T.Mesh(U.BOX,U.mat(0x25303c,{roughness:.92}));
        leg.scale.set(.105,.60,.105); leg.position.set(s*.085,.32,0); g.add(leg); legs.push(leg);
      });
      g.userData={arms,legs,phase:Math.random()*7};
      return g;
    }
    function updateDwell(dt,state){
      const active=!!(state && state.dwellLeft>0 && state.dwellStation);
      const key=active?('st:'+state.dwellStation.name):'';
      if(!active || key!==dwellKey){
        dwellPeople.forEach(p=>{ if(p.parent) p.parent.remove(p); });
        dwellPeople.length=0; dwellOwner=null; dwellKey='';
      }
      if(!active) return;
      const m=marks.find(x=>x.key===key);
      if(!m) return;
      if(dwellPeople.length===0){
        const colors=['#2f3f56','#7a4b46','#3d5b48','#5a5268','#8a6a3a','#3d6470'];
        const offset=Math.max(0,state.targetPlatform||0)*PLAT_PITCH;
        for(let i=0;i<12;i++){
          const p=makePerson(colors[i%colors.length]);
          const board=i%2===0;
          p.position.set((board?9.6:3.4)+offset,1.25,-30+i*5.4+(Math.random()-.5)*1.6);
          p.userData.board=board;
          p.userData.speed=.85+Math.random()*.5;
          m.group.add(p); dwellPeople.push(p);
        }
        dwellOwner=m.group; dwellKey=key;
      }
      const t=performance.now()*.001;
      const offset=Math.max(0,state.targetPlatform||0)*PLAT_PITCH;
      dwellPeople.forEach(p=>{
        const goal=(p.userData.board?3.3:10.4)+offset;
        const dx=goal-p.position.x;
        if(Math.abs(dx)>.12) p.position.x+=Math.sign(dx)*p.userData.speed*dt*1.9;
        const sw=Math.sin(t*7+p.userData.phase)*.42;
        p.userData.legs[0].rotation.x=sw; p.userData.legs[1].rotation.x=-sw;
        p.userData.arms[0].rotation.x=-sw*.8; p.userData.arms[1].rotation.x=sw*.8;
        p.rotation.y=dx>0?Math.PI/2:-Math.PI/2;
      });
    }

    /* ---------- 时段 / 雾 / 画质 ---------- */
    const TIMES=[
      {id:'day',name:'晴日',sky:skyDay,hemi:.42,sun:1.58,fill:.20,fog:0xbfd2df,lamp:0,sunColor:0xfff0c8,
       env:()=>buildEnv('day','#ffe9b8','#dae9f8','#6c7176'),halo:.85},
      {id:'dusk',name:'暮色',sky:skyDusk,hemi:.34,sun:1.00,fill:.20,fog:0xb99aa0,lamp:.9,sunColor:0xffa864,
       env:()=>buildEnv('dusk','#ffb169','#e8b49a','#4e4740'),halo:1.0},
      {id:'night',name:'夜间',sky:skyNight,hemi:.30,sun:.10,fill:.16,fog:0x22344a,lamp:1.5,sunColor:0x7e8ea6,
       env:()=>buildEnv('night','#5c7291','#243449','#20242a'),halo:0}
    ];
    function applyTime(){
      const t=TIMES[timeIdx];
      scene.background=t.sky;
      hemi.intensity=t.hemi; sun.intensity=t.sun; fill.intensity=t.fill;
      sun.color.setHex(t.sunColor);
      sunBall.material.color.setHex(t.sunColor);
      sunBall.visible=timeIdx!==2;
      halo.visible=timeIdx!==2;
      halo.material.opacity=t.halo;
      scene.environment=t.env()||scene.environment;
      fogColor.setHex(t.fog); scene.fog.color.copy(fogColor);
      lampIntensity=t.lamp;
      stationLamps.forEach(p=>p.intensity=lampIntensity);
      applyFog();
    }
    function applyFog(){ scene.fog.density=.0007+fogAmount*.0052+(wx().fog||0)*.0038; }
    applyTime();

    return {
      root, chunks, marks, TIMES,
      update(km, dt, state){
        refreshChunks(km);
        refreshLandmarks(km);
        refreshHubLinks(km);
        applyRoofs();
        const tz=-km*U_PER_KM;
        const tsec=performance.now()*.001;
        // 云与太阳跟随列车，保持天空无限远；云缓慢横向漂移
        clouds.children.forEach(c=>{
          c.position.z=c.userData.offZ+tz;
          c.position.x=c.userData.offX+Math.sin(tsec*.02*c.userData.drift)*26;
          c.rotation.z=c.userData.spin;
        });
        sunBall.position.set(-320,220,tz-620);
        halo.position.set(-330,182,tz-900);
        sun.position.set(-88,150,tz-110);
        sun.target.position.set(0,0,tz-30); sun.target.updateMatrixWorld();
        fill.position.set(70,60,tz+110);
        fill.target.position.set(0,0,tz+10); fill.target.updateMatrixWorld();
        updateWeather(dt,tz);
        updateDwell(dt,state);
        // 彩蛋飞机缓慢浮动
        marks.forEach(m=>{
          const p=m.group.userData.plane;
          if(p){ p.position.y=p.userData.baseY+Math.sin(performance.now()*.00055)*1.6;
                 p.rotation.z=Math.sin(performance.now()*.00035)*.035; }
        });
      },
      setTime(v){ timeIdx=((v%TIMES.length)+TIMES.length)%TIMES.length; applyTime(); return TIMES[timeIdx]; },
      cycleTime(){ return this.setTime(timeIdx+1); },
      getTime(){ return TIMES[timeIdx]; },
      setFog(v){ fogAmount=clamp(v,0,1); applyFog(); },
      setWeather,
      getWeather(){ return wx(); },
      setRoofsVisible(v){ roofsVisible=!!v; applyRoofs(); },
      setQuality(q){
        /* 三档：ultra（极致）/ high（高）/ low（流畅）。
         * 低配降低景物密度而不是整批隐藏树木；强制重建分块让切换立即生效。 */
        quality = (q==='low'||q==='smooth') ? 'low' : (q==='ultra' ? 'ultra' : 'high');
        const high = quality!=='low';
        sun.castShadow=high;
        const size = quality==='ultra' ? 2048 : (high ? 1536 : 1024);
        if(sun.shadow.mapSize.x!==size){
          sun.shadow.mapSize.set(size,size);
          if(sun.shadow.map){ sun.shadow.map.dispose(); sun.shadow.map=null; }
        }
        if(sun.shadow.bias !== (quality==='ultra'?-.00035:-.0006)) sun.shadow.bias = quality==='ultra'?-.00035:-.0006;
        /* 雾距 800~1000 世界单位，多余块是白渲染；
         * 极致 9 块、高 7 块、流畅 5 块（1500 单位）已远超可视距离。 */
        const want = perfMode ? 4 : (quality==='ultra' ? 9 : (high ? 7 : 5));
        if(want!==activePool){ activePool=want; }
        chunks.forEach(c=>{ c.idx=-99999; });
      },
      getQuality(){ return quality; },
      setPerf(v){ perfMode=!!v; chunks.forEach(c=>{ c.idx=-99999; }); },
      isPerf(){ return perfMode; }
    };
  }

  SIM.buildWorld = makeWorld;
})(window);
