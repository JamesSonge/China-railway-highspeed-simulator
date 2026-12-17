/* ==========================================================================
 * app.js — 引导 / 多机位 / 行车规则 / 主循环
 * --------------------------------------------------------------------------
 * 唯一入口：线路 → 世界 → 车次/车型 → 状态机/HUD/输入 → 主循环。
 * 靠左行车：world 整组沿 x 镜像，本务线 x=0 为左线，对向线在 +x 侧。
 * ========================================================================== */
(function (global) {
  const SIM=global.SIM, T=global.THREE;
  const clamp=SIM.U.clamp;
  const $ = s=>document.querySelector(s);

  function showFatal(msg){
    const f=$('#fatal');
    if(f){ f.classList.remove('hidden'); f.textContent='运行出错：\n'+msg; }
    const l=$('#loading'); if(l) l.classList.add('fade');
  }

  /* ---------- 线路数据懒加载 ----------
   * 14 条线路数据合计约 420KB，改为按 URL 的 ?line= 参数按需注入。
   * 槽位表（js/core/lines.js）已带 name/sub/code/km，选择器可在数据到位前列出全部线路。 */
  function boot(){
    const params=new URLSearchParams(location.search);
    let from=params.get('from'), to=params.get('to');

    /* V2：默认走「始发—终到」模式，线路不再由玩家选择，而是由内置路网自动分配。
       没带参数时用默认径路，保证一打开就有画面可看。 */
    if(SIM.HUB && (!from||!to)){
      const d=SIM.HUB.defaultOd?SIM.HUB.defaultOd():null;
      if(d){ from=d.from; to=d.to; params.set('from',from); params.set('to',to); }
    }

    /* ---------- A. 始发 / 终到模式 ----------
     * ?from=lineId@站名&to=lineId@站名
     *   · 同一线路 → 本线区间运行（引擎原生 startKm/endKm）
     *   · 不同线路 → 武汉枢纽图寻径 + 线路拼接（HUB.makeRoute）
     * 拼接出来的线路对引擎来说就是一条普通线路，world/sim/HUD 不需要任何分支。 */
    if(from && to && SIM.JOURNEY){
      const ld=$('#loading');
      if(ld){const inner=ld.querySelector('div');if(inner)inner.innerHTML='<div class="loading-mark">CR</div><div>正在计算实际里程最短径路并匹配本地 12306 车次…</div>';}
      SIM.JOURNEY.plan(from,to,params.getAll('stop').slice(0,5),{distanceOnly:true}).then(r=>{
        if(r.error){showFatal(r.error);return;}
        bootWorld(params,r.line);
      }).catch(err=>showFatal('径路或本地车次数据加载失败：'+(err&&err.message||err)));
      return;
    }

    const wanted=params.get('line');
    /* 沿海动卧：一律经广深港终到广州南。
     * 用户直接在沿海线选动卧（D907/D909）时，改走「上海虹桥→广州南」的合成径路，
     * 避免出现「车次写着终到广州南、实际只跑到深圳北」的口径矛盾。 */
    if(wanted==='yanhai' && (params.get('service')==='D907'||params.get('service')==='D909') && SIM.HUB){
      const u=new URL(location.href);
      u.searchParams.set('from',SIM.HUB.key('yanhai','上海虹桥'));
      u.searchParams.set('to',SIM.HUB.key('guangshenggang','广州南'));
      u.searchParams.set('service','D907');
      u.searchParams.set('setup','1');
      location.replace(u.toString());
      return;
    }
    const fallback=(global.SIM_DEFAULT_LINE && SIM.LINES[global.SIM_DEFAULT_LINE])?global.SIM_DEFAULT_LINE:'jingguang';
    /* 目标线路：只要槽位存在就用它（槽位的 enabled 在数据文件加载前是 false，
       那是「未接入」占位态，不是「不可选」）。加载完数据后才会变成 enabled=true。 */
    const target=(wanted && SIM.LINES[wanted]) ? wanted : fallback;
    const alreadyLoaded = SIM.LINES[target] && SIM.LINES[target].enabled && !SIM.LINES[target].placeholder;

    if(alreadyLoaded){
      /* V0.2：车次库也一并就绪，首次发车就能给出真实车次推荐 */
      SIM.ensureTrainDb().then(()=>bootWorld(params,target))
        .catch(()=>bootWorld(params,target));
      return;
    }

    /* 异步加载数据文件后再启动 */
    const ld=$('#loading');
    if(ld){
      const inner=ld.querySelector('div');
      if(inner) inner.innerHTML='<div class="loading-mark">CR</div><div>正在装载线路数据…</div>';
    }
    SIM.loadLineData(target).then(()=>{
      bootWorld(params, target);
    }).catch(err=>{
      showFatal('线路数据加载失败：'+(err&&err.message||err));
    });
  }

  function bootWorld(params, wanted){
    /* wanted 可以是线路 id（单线模式），也可以是已拼好的线路对象（OD 模式） */
    let line, baseLine=null;
    if(wanted && typeof wanted==='object' && wanted.stations){
      line=wanted;
    } else {
      baseLine=SIM.getLine(wanted);
      if(!baseLine.enabled){ showFatal('该线路数据尚未接入'); return; }
      /* 上行：数据层镜像一次，仿真/世界/相机沿用同一套逻辑 */
      line=params.get('dir')==='up'?SIM.mirrorLine(baseLine):baseLine;
    }
    const isUp=!!line.up;
    const tier=['express','semi','local'].includes(params.get('tier'))?params.get('tier'):'express';
    const slot=SIM.FLEET.normalizeSlot(params.get('slot'));
    const vias=params.getAll('stop').map(k=>{const p=SIM.HUB.parseKey(k);return p&&p.name;}).filter(Boolean);
    const matched=SIM.FLEET.matchService(line,tier,{via:vias,slot});
    if(matched.error&&(line.route||line.odRoute)){showFatal('无\n'+matched.error);return;}
    let chosen=matched.service||null;
    const requestedService=params.get('service');
    if(chosen&&requestedService&&matched.options){
      const hit=matched.options.find(sv=>sv.id===requestedService);
      if(hit)chosen=hit;
    }
    if(chosen){line.services=[chosen];line.matchedService=chosen;line.servicesLocked=true;}
    line=SIM.OPERATIONS.prepareLine(line);
    /* V0.2.2：用统一站场表校正各枢纽的台线数（同一站不同线路数据可能写得不一样） */
    if(SIM.STATION_YARDS) SIM.STATION_YARDS.apply(line);
    document.title='V2.0 · '+line.name+' · 全路值乘仿真 | '+(line.trainType||line.name);

    /* ---------- 渲染器 ---------- */
    const canvas=$('#scene');
    /* 移动端判定：华为 / 荣耀的鸿蒙 WebView（ArkWeb）UA 里既有 Android 也有
       HarmonyOS / OpenHarmony / ArkWeb，这里一并认出来，走移动端策略。 */
    const MOBILE_EARLY=/Android|iPhone|iPad|iPod|Mobile|HarmonyOS|OpenHarmony|ArkWeb|Phone/i.test(navigator.userAgent)
      || Math.min(innerWidth,innerHeight) < 620;
    const isMobileApp = MOBILE_EARLY;
    /* 抗锯齿在移动 GPU 上是最贵的一项固定开销（4×MSAA 等于多画 4 倍样本），
       移动端改用「提高像素比」换取清晰度，桌面仍开 MSAA。 */
    const wantAA = !MOBILE_EARLY;
    const renderer=new T.WebGLRenderer({canvas,antialias:wantAA,powerPreference:'high-performance',
      alpha:false, stencil:false, depth:true});
    renderer.setSize(innerWidth,innerHeight,false);
    renderer.outputEncoding=T.sRGBEncoding;
    renderer.toneMapping=T.ACESFilmicToneMapping;
    renderer.toneMappingExposure=.88;
    renderer.autoClear=false;
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=T.PCFSoftShadowMap;
    /* 场景里 99% 的投影物（树 / 房 / 站房 / 接触网）是静止的，
     * 每帧重算阴影贴图纯属浪费：改为按需更新（见主循环每 4 帧一次）。 */
    renderer.shadowMap.autoUpdate=false;
    renderer.shadowMap.needsUpdate=true;

    /* ---------- 画质三档 ----------
     * 用户诉求有两条互相打架的：手机上要流畅、画面又要更精细。
     * 解法是把「像素密度」和「几何密度」拆开：
     *   极致 ultra：DPR 2（真视网膜）、阴影 2048、景物 ×1.5、9 块分块
     *   高   high ：DPR 1.35、阴影 1536、景物 ×1.18、7 块（移动端默认）
     *   流畅 low  ：DPR 1.0、无阴影、景物 ×0.45、5 块（真机卡时自动落这里）
     * 帧率持续过低会逐级下调 renderScale（不动几何），不会来回跳档。
     */
    const QP={
      ultra:{ dpr:2.0,  shadow:2048, tone:true  },
      high: { dpr:1.35, shadow:1536, tone:true  },
      low:  { dpr:1.0,  shadow:0,    tone:false }
    };
    let renderScale=1;
    function applyRenderQuality(q){
      const p=QP[q]||QP.high;
      renderer.shadowMap.enabled = p.shadow>0;
      renderer.shadowMap.autoUpdate=false;
      renderer.shadowMap.needsUpdate=true;
      renderer.toneMapping = p.tone ? T.ACESFilmicToneMapping : T.LinearToneMapping;
      const dpr=Math.min(global.devicePixelRatio||1, p.dpr)*renderScale;
      renderer.setPixelRatio(Math.max(.6,dpr));
      renderer.setSize(innerWidth,innerHeight,false);
    }
    const scene=new T.Scene();
    const world=SIM.buildWorld(scene,renderer,line);
    /* APK 极简模式（?perf=1）：可视块 4、景物密度 ×0.62、渲染缩放 0.7 */
    const PERF = params.get('perf')==='1';
    if(PERF && world.setPerf) world.setPerf(true);
    const U_PER_KM=line.spec.unitPerKm;
    const C=SIM.TRAIN_CONST;

    /* ---------- 状态机 ---------- */
    const sim=SIM.createSim(line);
    if(params.get('monitor')==='0') sim.state.monitor=false;
    if(params.get('quality')==='low') sim.state.quality='low';
    /* 手机默认降载：关监控墙多视口渲染 + 流畅画质，URL 参数可覆盖 */
    const isMobile=isMobileApp||(SIM.isMobile?SIM.isMobile():false);
    if(isMobile && !params.has('quality')) sim.state.quality='high';
    if(isMobile && !params.has('monitor')) sim.state.monitor=false;
    if(params.get('service')) sim.command('service',params.get('service'));
    if(params.get('train')) sim.command('train',params.get('train'));
    if(params.get('weather')) sim.command('weather',params.get('weather'));
    applyRenderQuality(sim.state.quality);
    world.setQuality(sim.state.quality);
    world.setWeather(sim.state.weather);
    if(params.get('inspect')==='0')sim.command('inspectionComplete');
    const kmParam=Number(params.get('km'));
    if(isFinite(kmParam) && kmParam>0) sim.command('jump',clamp(kmParam,0,line.totalKm));

    /* 时段：显式 URL 参数优先；未指定时，动卧默认夜间。 */
    const TIME_IDX={day:0,dusk:1,night:2};
    function currentTrainIsSleeper(){
      const tr=SIM.FLEET.trainRaw(sim.state.trainId);
      const svc=SIM.FLEET.service(sim.state.serviceId,line);
      return !!((tr&&tr.sleeper)||(svc&&svc.sleeper));
    }
    const requestedTime=params.get('time');
    const initialTime=Object.prototype.hasOwnProperty.call(TIME_IDX,requestedTime)
      ? requestedTime : (currentTrainIsSleeper()?'night':'day');
    world.setTime(TIME_IDX[initialTime]);
    let fps=60, lookYaw=0, lookPitch=0;

    /* ---------- 列车：本务编组 + 对向来车 + 越行列车 ---------- */
    function markShadows(consist){
      consist.group.traverse(o=>{
        if(!o.isMesh && !o.isInstancedMesh) return;
        let p=o.parent, inCab=false;
        while(p){ if(p.name==='interior'){ inCab=true; break; } p=p.parent; }
        const mats=Array.isArray(o.material)?o.material:[o.material];
        const clear=!mats.some(m=>m.transparent && m.opacity<.92);
        o.receiveShadow=!inCab;
        o.castShadow=!inCab && clear;
      });
    }
    let main=null;
    function rebuildConsist(){
      if(main) scene.remove(main.group);
      main=SIM.buildConsist(sim.state.trainId,{
        label:SIM.FLEET.service(sim.state.serviceId,line).tier||'标杆', interior:true, lights:true, x:0,
        detail:sim.state.quality });
      scene.add(main.group); markShadows(main);
      main.setNight(world.getTime().id==='night');
      main.setCabView(sim.state.view==='cab'||sim.state.view==='cabin');
      main.group.position.z=-sim.state.km*U_PER_KM;
      if(global.SIM_APP) global.SIM_APP.main=main;   // 保持调试/外部引用同步
    }
    rebuildConsist();
    /* ---------- 邻线车辆 ----------
     * 四列常驻（只有 visible 的才产生 draw call）：
     *   oppFuxing / oppHexie —— 对向车，复兴号与和谐号**交替**出现，不再是清一色 380BL；
     *   passFuxing / passHexie —— 同向通过车，用于「踩车」：本务在小标杆 / 慢车停站时，
     *                             邻线正线一列高速车直接跨站通过。
     * 交替方式：每次对向车驶出可视范围（|oppZ − tz| > 340）时换一组，
     * 所以看到的是「复兴 → 和谐 → 复兴 …」，同一个方向不会连着来两列同型号。
     */
    function mkNeighbor(id, label, flip){
      const c=SIM.buildConsist(id,{ label, interior:false, lights:true, x:6.4, detail:sim.state.quality });
      if(flip) c.group.rotation.y=Math.PI;
      c.group.position.y=SIM.TRACK_GEOMETRY.RAIL_TOP;
      c.group.visible=false;
      scene.add(c.group); markShadows(c);
      return c;
    }
    const oppFuxing=mkNeighbor('cr400bf','复兴号',true);
    const oppHexie =mkNeighbor('crh380bl','和谐号',true);
    const passFuxing=mkNeighbor('cr400af','通过车 · 复兴号',false);
    const passHexie =mkNeighbor('crh380cl','通过车 · 和谐号',false);
    let oppKind=0;                       // 0 = 复兴号，1 = 和谐号
    function oppShown(){ return oppKind ? oppHexie : oppFuxing; }
    function setNightAll(v){
      [oppFuxing,oppHexie,passFuxing,passHexie].forEach(c=>c.setNight(v));
    }
    function syncTimeUI(id){
      const seg=$('#timeSeg'); if(!seg)return;
      seg.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.time===id));
    }
    function applyTimeSetting(id){
      if(!Object.prototype.hasOwnProperty.call(TIME_IDX,id)) return world.getTime();
      if(world.getTime().id!==id) world.setTime(TIME_IDX[id]);
      const t=world.getTime(), night=t.id==='night';
      if(main) main.setNight(night);
      setNightAll(night);
      syncTimeUI(t.id);
      return t;
    }
    function ensureSleeperNight(){
      if(!currentTrainIsSleeper()) return;
      if(world.getTime().id!=='night') applyTimeSetting('night');
    }
    let oppClock=0, oppZ=-600;           // 对向车时钟（仿真秒）/ 当前位置

    /* 同向通过（踩车）状态机 */
    const passRun={ on:false, z:0, v:0, kind:0, tag:'' };
    function launchPass(opt){
      const o=opt||{};
      passRun.on=true;
      passRun.z=o.from!=null?o.from:(tzNow()+560);
      passRun.v=o.speed||82;             // 世界单位/秒（≈ 300 km/h 的观感）
      passRun.kind=o.kind!=null?o.kind:((passRun.kind^1)&1);
      passRun.tag=o.tag||'';
      const g=passRun.kind?passHexie:passFuxing;
      g.group.visible=true; g.group.position.z=passRun.z;
      (passRun.kind?passFuxing:passHexie).group.visible=false;
      if(o.banner) hud.banner(o.banner.title,o.banner.sub,o.banner.ms||2600);
    }
    function stopPass(){
      passRun.on=false;
      passFuxing.group.visible=false; passHexie.group.visible=false;
    }
    function tzNow(){ return -sim.state.km*U_PER_KM; }

    /* ---------- 沉浸模式 ---------- */
    let cinema=false;
    function enterCinema(){
      if(cinema) return;
      cinema=true; hud.setCinema(true);
      hud.banner('沉浸模式',isMobile?'画面铺满全屏 · 按住加速 · 单击定速 · 双击制动':'面板已隐藏 · 移动鼠标呼出控制条 · Esc 退出',2600);
    }
    function exitCinema(){
      if(!cinema) return;
      cinema=false; hud.setCinema(false);
    }

    /* ---------- 沿途讲解 ---------- */
    let guide = null;

    /* ---------- HUD / 输入回调 ---------- */
    let operations=null;
    const callbacks={
      onCommand:(cmd,arg)=>sim.command(cmd,arg),
      onView:v=>setView(v),
      onNextView:()=>{
        const arr=SIM.HUD_VIEWS, i=arr.findIndex(v=>v.key===sim.state.view);
        setView(arr[(i+1)%arr.length].key);
      },
      onJump:km=>{
        sim.command('jump',km);
        const st=SIM.stationAt(line,km,1);
        hud.banner(st?st.name+'站':('K'+Math.round(km)),'已跳转 · 点击线路图任意站点可继续跳站',2400);
      },
      onLineChange:id=>{
        if(!SIM.LINES[id])return;
        /* 线路数据按需加载：先注入数据文件，再带参数重载 */
        SIM.loadLineData(id).then(()=>{
          location.href=location.pathname+'?line='+id;
        }).catch(err=>{
          hud.banner('线路加载失败', String(err&&err.message||err),3000);
        });
      },
      onTime:()=>{
        const t=world.cycleTime();
        applyTimeSetting(t.id);
        hud.banner('时段 · '+t.name,'晴日 / 暮色 / 夜间 循环切换（快捷键 N）',1600);
      },
      onToggle:key=>sim.command('toggle',key),
      onFog:v=>{ sim.state.fog=v; world.setFog(v); },
      onQuality:()=>{
        const order=['ultra','high','low'];
        const q=order[(order.indexOf(sim.state.quality)+1)%order.length];
        sim.state.quality=q; renderScale=1; world.setQuality(q); applyRenderQuality(q);
        hud.banner('画质 · '+({ultra:'极致（2× 超采样 + 2048 阴影）',high:'高（1.35× 像素比 + 1536 阴影）',low:'流畅（关阴影 / 关色调映射）'})[q],
          '极致画质适合旗舰机与桌面；真机掉帧会自动降级',2400);
      },
      onFullscreen:()=>{
        if(!document.fullscreenElement) document.documentElement.requestFullscreen&&document.documentElement.requestFullscreen();
        else document.exitFullscreen&&document.exitFullscreen();
      },
      onLook:(dx,dy)=>{
        const cab=sim.state.view==='cab'||sim.state.view==='cabin',k=cab?.0022:.0012;
        lookYaw=clamp(lookYaw-dx*k,cab?-Math.PI:-.85,cab?Math.PI:.85);
        lookPitch=clamp(lookPitch-dy*k,cab?-1.35:-.45,cab?1.15:.45);
      },
      onCinema:()=>{ cinema?exitCinema():enterCinema(); },
      onExitCinema:()=>exitCinema(),
      onService:id=>{ sim.command('service',id); ensureSleeperNight(); },
      onTrain:id=>{ sim.command('train',id); ensureSleeperNight(); },
      onWeather:id=>sim.command('weather',id),
      onRestart:()=>sim.command('restart'),
      onOpposite:()=>sim.command('opposite'),
      getTimeName:()=>world.getTime().name,
      getFPS:()=>fps,
      /* ---------- 发车前设置：所有不可在行驶中更改的项 ---------- */
      onSetupOpen:()=>{
        /* 打开设置时同步一次当前状态，避免面板显示与实际不符 */
        hud.buildSetupOptions();
      },
      onSetupChange:(key,val)=>{
        switch(key){
          case 'dir': {
            const u=new URL(location.href);
            u.searchParams.set('dir',val==='up'?'up':'down');
            /* 重载方向时保留已选车型与环境时段。 */
            u.searchParams.set('train',sim.state.trainId);
            u.searchParams.set('time',world.getTime().id);
            location.href=u.toString();
            break;
          }
          case 'time': {
            applyTimeSetting(val);
            break;
          }
          case 'quality': {
            sim.state.quality=val; world.setQuality(val); applyRenderQuality(val);
            break;
          }
          case 'monitor': sim.state.monitor=!!val; break;
          case 'opposite': sim.state.opposite=!!val; break;
          case 'ref': sim.state.refPanel=!!val; break;
          case 'view': setView(val); break;
          case 'weather': sim.command('weather',val); break;
        }
      },
      onDepart:()=>{
        hud.banner('发车准备完毕', '使用右下角球形悬浮窗操作：加速 / 定速 / 制动 / 暂停',2600);
      },
      /* 确认发车：如果「始发 / 终到」改过，就按新径路重载；没改则直接关面板发车 */
      onConfirmDepart:(sel)=>{
        if(!SIM.HUB||!sel||!sel.from||!sel.to||!sel.service)return;
        const cur=SIM.HUB.odEnds(line),oldStops=(line.requiredStops||[]);
        const newStops=(sel.stops||[]).map(k=>{const p=SIM.HUB.parseKey(k);return p&&p.name;});
        const slotChanged=!!sel.slot&&sel.slot!==SIM.FLEET.normalizeSlot(params.get('slot'));
        const changed=sel.from!==cur.from||sel.to!==cur.to||oldStops.join('|')!==newStops.join('|')||
          sel.service!==sim.state.serviceId||slotChanged;
        if(changed){
          const u=new URL(location.href);u.search='';
          u.searchParams.set('from',sel.from);u.searchParams.set('to',sel.to);
          (sel.stops||[]).slice(0,5).forEach(k=>u.searchParams.append('stop',k));
          u.searchParams.set('tier',sel.tier);u.searchParams.set('slot',SIM.FLEET.normalizeSlot(sel.slot));
          u.searchParams.set('service',sel.service);u.searchParams.set('setup','1');
          /* 确认任务会重载线路级任务（进路 / 车次 / 出发时段变化）。
           * 必须把玩家手选车型和当前环境时段带过去，否则重载后会退回车次默认 CR400AF。 */
          u.searchParams.set('train',sim.state.trainId);
          u.searchParams.set('time',world.getTime().id);
          location.href=u.toString();return;
        }
        if(sim.state.serviceId!==sel.service){sim.command('service',sel.service);}
        if(operations)operations.show();
        hud.banner('任务已确认','请在驾驶室逐项完成车前检查',2600);
      },
      onNarrSkip:()=>{ if(guide) guide.skip(); },
      isSetupOpen:()=>hud.isSetupOpen()
    };
    const hud=SIM.createHUD({sim,callbacks});
    operations=SIM.OPERATIONS.createOperations({sim,line,callbacks:{
      onView:v=>setView(v),onPulse:id=>{if(main&&main.pulseInspection)main.pulseInspection(id);}
    }});
    if(params.get('inspect')==='0'){sim.command('inspectionComplete');operations.hide();}
    /* 单条线路看自己的包；跨线径路（如 沿海 + 广深港）合并各段的包 */
    const guideOk = SIM.hasGuideFor ? SIM.hasGuideFor(line)
                                   : (SIM.hasGuide && SIM.hasGuide(line.id));
    if(SIM.createGuide && guideOk){
      guide=SIM.createGuide(line,{
        ui:{
          narrate:d=>hud.narrate(d),
          hide:()=>hud.hideNarr(),
          progress:p=>hud.narrProgress(p)
        }
      });
    }
    const input=SIM.createInput({sim,callbacks});
    const touch=SIM.createTouch({sim,callbacks:{banner:(t,s,ms)=>hud.banner(t,s,ms)}});

    /* ---------- 相机：世界已镜像，所有 x 取负 ---------- */
    const cams={},cabEye=new T.Vector3(),cabAim=new T.Vector3();
    SIM.HUD_VIEWS.forEach(v=>{
      /* 客室机位用 62° 广角：过道只有 0.68m 宽，48° 在近处视野半宽不足 0.2m，
         两侧座椅全被挤出画面，看起来只剩一条窄走道、看不出内饰造型。 */
      const fov = v.key==='cabin'?62:(v.key==='cab'?82:48);
      cams[v.key]=new T.PerspectiveCamera(fov, innerWidth/innerHeight, .08, (params.get('quality')==='low')?1600:2600);
    });
    function updateCameras(){
      const tz=-sim.state.km*U_PER_KM;
      /* 列车横移后，机位必须跟着走；否则 16 台大站横移到第 15 站台时
       * 车会跑出画面 200 多世界单位。航向也带一点注视点前置，过弯更自然。 */
      const latW=-sim.state.lateral;
      const liftW=SIM.TRACK_GEOMETRY.RAIL_TOP+((sim.state.lift||0)>0.02?((sim.state.lift||0)+0.58):(sim.state.lift||0));
      const yawAhead=-Math.tan(sim.state.heading||0)*10;
      const set=(k,px,py,pz,lx,ly,lz)=>{
        const c=cams[k]; c.position.set(-px+latW,py+liftW,pz); c.lookAt(-lx+latW+yawAhead,ly+liftW,lz);
      };
      set('poster', 11.2,3.55,tz-23.5, -2.4,1.95,tz+12);
      set('aerial', 0,96,tz+1.2, 0,0,tz-1.2);
      const firstCar=main.parts[0]&&main.parts[0].group.userData.carGroups[0];
      if(firstCar){
        main.group.updateMatrixWorld(true);
        const eyeZ=9.4-firstCar.userData.centerZ;
        firstCar.localToWorld(cabEye.set(.18,2.84,eyeZ));
        firstCar.localToWorld(cabAim.set(0,1.20,eyeZ-30));
        cams.cab.position.copy(cabEye);cams.cab.lookAt(cabAim);
      }else set('cab', .18,2.84,tz+9.4, 0,1.20,tz-20.6);
      const cur=cams[sim.state.view];
      if(cur){ cur.rotateY(lookYaw); cur.rotateX(lookPitch); }
    }
    function setView(v){
      if(!cams[v])return;
      sim.state.view=v;
      hud.setView(v);
      const inTrain=(v==='cab'||v==='cabin');
      main.setCabView(inTrain);
      world.setRoofsVisible(v!=='aerial' && v!=='facade');
      lookYaw=0; lookPitch=v==='cab'?-.10:0;
    }

    /* ---------- 事件 ---------- */
    sim.on('station',d=>{
      const big=d.station.kind==='hub'||d.station.kind==='terminal'||d.station.kind==='under';
      let title=d.missed?('超出停车宽限 · '+d.station.name):((d.stop?'停靠 ':(d.cross?'跨站通过 ':'通过 '))+d.station.name+'站');
      if(d.station.border&&d.stop) title='跨境到达 · 中国香港 '+d.station.name;
      hud.banner(title,'K'+d.station.km+' · '+d.station.plat+'台'+d.station.tracks+'线 · '+d.station.terrain+
        (d.stop&&d.platform?(' · '+(d.platform)+' 站台'+(d.yard?(' · '+d.yard):'')+' · '+(d.doorSide==='left'?'左侧':'右侧')+'开门'):''),
        big?2600:1700);
    });
    /* 进站预告：距停车标还有 5 秒（按当前车速换算）时提示 */
    sim.on('stopMark',d=>{
      hud.banner('进站预告 · '+d.station.name+'站',
        '距动车组停车位置 '+d.ahead.toFixed(2)+' km · 约 '+d.seconds+' 秒后到达 · 对标容差 ±'+
        Math.round(d.slack*1000)+' m（越过停车位置后 5 秒内刹停不判违规）',2400);
    });
    /* 停车宽限：已越过停车标但仍在 5 秒宽限段内 */
    sim.on('stopGrace',d=>{
      hud.banner('停车宽限 · '+d.station.name+'站',
        '已越过动车组停车位置 · 还可行驶 '+d.left.toFixed(2)+' km 刹停（此段内停稳不判违规）',1800);
    });
    sim.on('underEnter',d=>hud.banner('进入地下区段',
      (d.name||'隧道区间')+' · 限速 '+(d.limit||200)+' km/h · 洞内照明已开启',2600));
    sim.on('underExit',()=>hud.banner('驶出地下区段','恢复地面运行 · 按当前 ATP 限速行驶',2200));

    sim.on('depart',()=>{
      hud.banner((SIM.FLEET.service(sim.state.serviceId,line).tier||'列车')+' 发车','车门关闭 · ATP '+sim.state.atp+' km/h · 靠左行车',2200);
      if(sim.state.view==='poster') setView('poster');
      enterCinema();
    });
    sim.on('arrive',d=>{
      hud.banner(d.stabled?'回库完毕 · '+line.returnDepot.name:'本次值乘完成 · '+line.odTo+'站',
        d.stabled?sim.state.displayServiceId+' · 已对标停妥 · 车门保持关闭':'终到乘降完毕 · 车门关闭',4600);
    });
    sim.on('returnReady',d=>hud.banner('终到乘降完毕 · 更改 '+d.serviceId,
      '终到 '+d.station.name+'站 · 点击“回库”开往'+d.depot.name,4600));
    sim.on('originReady',d=>hud.banner('始发上客完毕 · '+d.station.name+'站',
      sim.state.serviceId+' · 车门关闭 · 可以发车',3000));
    sim.on('inspectionComplete',()=>hud.banner('车前检查完成',
      line.homeDepot?'出库联控已确认 · 点击“出库”开始运行':'始发乘降结束后即可发车',2800));
    sim.on('emergency',()=>hud.banner('紧急制动','牵引切除 · 最大常用制动施加',1800));
    sim.on('pause',d=>hud.banner(d.paused?'仿真暂停':'继续运行',isMobile?'点左侧暂停键恢复':'快捷键 P',1300));
    sim.on('cruise',d=>hud.banner(d.on?('定速巡航 '+Math.round(d.target)+' km/h'):'牵引切除',
      d.on?'自动匹配牵引与制动，保持这一速度':'列车转入惰行',1600));
    sim.on('reset',()=>{ if(guide) guide.reset(); passRun.lastKey=''; passRun.wait=0; stopPass(); exitCinema(); hud.hideGameOver(); hud.hideAlert(); setView('poster');
      hud.banner('已复位 · '+line.stations[0].name+'站',isMobile?'按住圆盘持续加速发车':'按 W 或点击「发车」开始运行',2000); });
    sim.on('jump',()=>{ setView('poster'); });
    sim.on('service',d=>hud.banner('车次档位 · '+d.service.tier,d.service.note,2200));
    sim.on('train',d=>hud.banner('车型 · '+d.train.short,
      'ATP '+d.train.atp+' km/h · '+(d.train.coupled?'重联':(d.train.long?'贯通长编':'单组'))+' · '+d.train.note,2400));
    sim.on('serviceChanged',()=>rebuildConsist());
    sim.on('train',()=>rebuildConsist());
    sim.on('weather',d=>{ world.setWeather(d.weather.id);
      hud.banner('天气 · '+d.weather.name,
        d.weather.note+(d.grace?(' · 限速有 '+d.grace+' 秒冗余'):''),2400); });
    /* 限速冗余：天气切换瞬间限速可能骤降，冗余期内只提示不记违规 */
    sim.on('limitGrace',d=>{
      hud.banner('限速冗余 · 剩 '+d.left+' 秒',
        '天气变化后限速降至 '+d.limit+' km/h（当前超 '+d.over+'）· 冗余期内不记违规，请尽快减速',2600);
    });
    sim.on('warning',d=>hud.alert(d));
    sim.on('violation',d=>hud.banner('违规 '+d.count+' / '+d.max+' · '+d.type,d.text,3000));
    sim.on('atpBrake',()=>hud.banner('ATP 超速防护','自动施加紧急制动',2000));
    /* 其它高铁接口：到站前后播报一次（郑州东 / 徐州东 / 西安北 / 兰州西 …） */
    sim.on('junction',d=>{
      const j=d.junction||{};
      hud.banner('线路接口 · '+(j.name||''),
        (j.lines||[]).join(' / ')+(j.note?' · '+j.note:''),3000);
    });
    sim.on('gameover',d=>{ exitCinema(); hud.gameOver(d); });
    sim.on('dwellStart',d=>{
      if(d.terminal){
        hud.banner('终到乘降 · '+d.station.name+'站',
          '车门开启 · 旅客下车 · '+Math.round(d.seconds)+' 秒后'+(line.returnDepot?'更改 0 次回库':'完成终到'),3200);
        return;
      }
      hud.banner((d.origin?'始发上客 · ':'乘降作业 · ')+d.station.name+'站',
        '车门开启（'+(d.doorSide==='left'?'左侧':'右侧')+'）· '+
        (d.platform?d.platform+' 站台 · ':'')+(d.yard?d.yard+' · ':'')+(d.cars?d.cars+' 辆 · ':'')+
        d.seconds+' 秒后允许发车',2600);
    });
    sim.on('dwellEnd',d=>hud.banner('乘降完毕 · '+(d.station||{}).name,'车门关闭 · '+(isMobile?'按住加速发车':'按 W 发车'),2200));
    sim.on('dwellBusy',()=>hud.banner('乘降作业中','车门未关闭，牵引已锁闭',1400));

    /* ---------- 主循环 ---------- */
    let last=performance.now(), frames=0, fpsT=0, lowT=0, hudAcc=0, monitorCount=2;
    let frameNo=0, slowT=0, speedT=0, degradeT=0, degraded=false;
    const pipEls=Array.from(document.querySelectorAll('.pip'));
    function shoot(cam,x,y,w,h,isPip){
      if(w<2||h<2)return;
      cam.aspect=w/h; cam.updateProjectionMatrix();
      if(isPip){
        renderer.setScissorTest(true);
        renderer.setViewport(x,y,w,h); renderer.setScissor(x,y,w,h);
        renderer.clear(true,true,false);
      }
      renderer.render(scene,cam);
    }
    function frame(now){
      requestAnimationFrame(frame);
      /* 切到后台 / 锁屏：不渲染也不推进仿真，回前台时重置时间基准避免大跳帧 */
      if(document.hidden){ last=now; return; }
      let dt=(now-last)/1000; last=now;
      dt=Math.max(0,Math.min(dt,.12));
      input.update(dt);
      /* 悬浮窗加速键按住期间持续增加牵引（与 W 键 / 手机按住手势一致） */
      if(hud.orbHolding && hud.orbHolding()){
        const s=sim.state;
        const canDrive=s.inspectionDone && !(s.dwellLeft>0) && !s.paused && !s.gameOver &&
          s.operationPhase!=='complete';
        if(canDrive){
          const next=Math.min(1,s.throttle+dt*.95);
          if(next>s.throttle+.001) sim.command('throttle',next);
        }
      }
      sim.step(dt);
      const km=sim.state.km, tz=-km*U_PER_KM;
      world.update(km,dt,sim.state);
      if(guide) guide.update(km,dt,sim.state.paused||document.hidden,sim.state.speed);
      main.group.position.z=tz;
      main.group.position.x=-sim.state.lateral;
      main.group.position.y=SIM.TRACK_GEOMETRY.RAIL_TOP+((sim.state.lift||0)>0.02?((sim.state.lift||0)+0.58):(sim.state.lift||0));
      main.group.rotation.y=0;
      main.parts.forEach(part=>{
        const baseZ=part.group.position.z;
        part.group.rotation.y=0;
        (part.group.userData.carGroups||[]).forEach(car=>{
          const sample=SIM.TRACK_GEOMETRY.routeAt(line,km-(baseZ+car.userData.centerZ)/U_PER_KM,sim.state.platPlan);
          car.position.x=sim.state.lateral-sample.lateral;
          car.position.y=sample.lift-sim.state.lift;
          car.rotation.y=sample.heading;
        });
      });
      main.setDoors(sim.state.doorsOpen,sim.state.doorSide);
      main.updateInspection(dt);
      /* 枢纽联络线：进入时播报一次（每段只播一次） */
      const hb=sim.state.hubNow;
      if(hb){
        if(passRun.hubKey!==hb.name+':'+hb.km){
          passRun.hubKey=hb.name+':'+hb.km;
          hud.banner('枢纽联络线 · '+(hb.name||'枢纽'),
            (hb.fromName&&hb.toName?hb.fromName+' → '+hb.toName+' · ':'')+
            '高架弯道 · 上跨邻线 · 横向 '+(hb.lateral||0)+' 单位 / 抬高 '+(hb.rise||0),2600);
        }
      } else if(passRun.hubKey) passRun.hubKey='';
      /* 大风 / 沙尘的横向作用：车体轻微侧摆，速度越高越明显（仅视觉） */
      const sway=sim.state.wind?Math.min(1,sim.state.speed/220)*(sim.state.weather==='sand'?.7:1):0;
      main.group.rotation.z=sway?Math.sin(performance.now()*.0016)*.006*sway:0;

      /* 对向来车：按国铁 5 分钟行车间隔排点通过，本务在站/进站时对向车在站外待避。
       * 这样既保证间隔，又不会出现「两侧同时来车」。
       */
      if(sim.state.opposite){
        oppClock+=dt*sim.state.timeScale;                 // 仿真秒
        const HW=sim.state.headway||300;                  // 300s = 5 分钟
        const phase=(oppClock%HW)/HW;
        const near=SIM.nextStation(line,km);
        const dNear=near?near.km-km:99;
        const dwell=sim.state.dwellLeft>0||sim.state.speed<20;
        const hold=dwell||dNear<3;
        sim.state.oppositeHold=hold;
        let z=tz-600+phase*1200;
        if(hold) z=Math.min(z,tz-240);                    // 待避：压在 8km 之外，不进入站区
        oppZ+=(z-oppZ)*Math.min(1,dt*6);                  // 平滑，避免跳变
        /* 交替换型：只有在两车都离得够远时才换，避免当着玩家面「变形」 */
        if(Math.abs(oppZ-tz)>340){
          const want=(Math.floor(oppClock/HW))&1;
          if(want!==oppKind){
            oppKind=want;
            oppFuxing.group.visible = oppKind===0;
            oppHexie.group.visible  = oppKind===1;
          }
        }
        const o=oppShown();
        o.group.visible=!passRun.on;          // 踩车通过时先让对向车退场，免得两车叠在一条线上
        (oppKind?oppFuxing:oppHexie).group.visible=false;
        o.group.position.z=oppZ;
      } else { sim.state.oppositeHold=false; oppFuxing.group.visible=false; oppHexie.group.visible=false; }

      /* ---------- 同向通过（踩车） ----------
       * 触发条件：本务已经停稳在做乘降（dwellLeft > 0），且担当的是小标杆 / 慢车。
       * 表现：邻线正线一列 300km/h 级别的车从车头方向直接跨站通过，
       * 本务停在站台边看着它过去 —— 这就是真实里的「被踩」。
       */
      if(passRun.on){
        passRun.z-=passRun.v*dt;
        const g=passRun.kind?passHexie:passFuxing;
        g.group.position.z=passRun.z;
        if(passRun.z < tz-700) stopPass();
      } else if(sim.state.dwellLeft>0 && sim.state.speed<3){
        /* 停稳后 1.2 秒再放车，让玩家先看清「我已经停住了」。
         * 同一个站只安排一次，避免停站 20 秒里连过三趟。 */
        passRun.wait=(passRun.wait||0)+dt;
        const svc=SIM.FLEET.service(sim.state.serviceId,line);
        const slow=(svc.kind==='semi'||svc.kind==='local');
        const st=sim.state.dwellStation;
        const key=st?(st.km+':'+st.name):'';
        if(passRun.wait>1.2 && slow && passRun.lastKey!==key){
          passRun.lastKey=key;
          if(Math.random()<.72){
            const fx=Math.random()<.5;
            launchPass({
              kind:fx?0:1,
              banner:{
                title:(fx?'复兴号':'和谐号')+' 从正线跨站通过',
                sub:(st?st.name+'站':'本站')+' · 本务'+(svc.tier||'慢车')+'待避 · 通过车不办客',
                ms:2600
              }
            });
          }
        }
      }
      /* 行驶中遇到自己不停的车站（跨站越行）：3 秒一次机会，同样走这套通过车 */
      if(!passRun.on && sim.state.crossing && sim.state.speed>40 && !sim.state.oppositeHold){
        passRun.crossT=(passRun.crossT||0)+dt;
        if(passRun.crossT>3){
          passRun.crossT=0;
          if(Math.random()<.4) launchPass({ from:tz+240, speed:120, tag:'cross' });
        }
      }
      if(sim.state.dwellLeft<=0) passRun.wait=0;

      /* 阴影：每 4 帧刷新一次；暂停 / 低速时更省 */
      frameNo++;
      if(renderer.shadowMap.enabled && (frameNo & 3)===0) renderer.shadowMap.needsUpdate=true;

      updateCameras();
      const W=innerWidth,H=innerHeight;
      renderer.setScissorTest(false);
      renderer.setViewport(0,0,W,H); renderer.setScissor(0,0,W,H);
      renderer.clear(true,true,false);   // 没开 stencil buffer，不用清
      renderer.toneMappingExposure=.88*(world.getWeather().exposure||1);
      const mainCam=cams[sim.state.view]||cams.poster;
      mainCam.aspect=W/H; mainCam.updateProjectionMatrix();
      shoot(mainCam,0,0,W,H,false);
      /* 画中画：降到 20 Hz（每 3 帧一次）。省下的是完整一遍场景渲染，
       * 手机上这一项通常比主画面还贵。 */
      if(sim.state.monitor && (frameNo % 3 === 0 || fps > 50)){
        hud.PIP_DEFS.slice(0,monitorCount).forEach((d,i)=>{
          const el=pipEls[i]; if(!el||el.style.display==='none')return;
          const r=el.getBoundingClientRect();
          shoot(cams[d.view],r.left,H-r.bottom,r.width,r.height,true);
        });
      }
      renderer.setScissorTest(false);
      frames++; fpsT+=dt;
      if(fpsT>=.6){
        fps=frames/fpsT; frames=0; fpsT=0;
        const frameMs = 1000/Math.max(1,fps);

        /* ---------- 自适应降载（移动端专门调过） ----------
         * 旧版每 0.6 秒就可能 setPixelRatio + setSize 一次，而 setSize 会重建
         * 帧缓冲（GPU 侧显存重分配），在鸿蒙 WebView 上这本身就会顿一下。
         * 现在：渲染尺度只在「连续两次都超预算」时下调，且两次调整间隔 ≥1.5s；
         * 回升更保守（只在稳定 55fps 以上），避免来回抖动。
         */
        if(frameMs>34){ slowT+=.6; } else { slowT=Math.max(0,slowT-.35); }
        speedT+=.6;
        if(speedT>=1.5){
          if(slowT>=1.2 && renderScale>0.6){
            renderScale=Math.max(.6, renderScale-.12);
            applyRenderQuality(sim.state.quality);
            slowT=0; speedT=0;
          }else if(frameMs<19 && renderScale<0.99 && fps>55){
            renderScale=Math.min(1, renderScale+.06);
            applyRenderQuality(sim.state.quality);
            speedT=0;
          }else speedT=0;
        }
        /* 监控墙：帧率不足先撤画中画（每路画中画都是一整遍场景渲染） */
        if(fps<42){ lowT+=.6; if(lowT>1.2 && monitorCount>0){ monitorCount--; lowT=0; } }
        else if(fps>56 && monitorCount<2){ monitorCount++; }
        else lowT=Math.max(0,lowT-.6);

        /* 持续 20fps 以下才落「流畅」档（关阴影、关色调映射），一次性提示 */
        if(fps<20){ degradeT+=.6; } else degradeT=Math.max(0,degradeT-.5);
        if(degradeT>2.4 && sim.state.quality!=='low'){
          sim.state.quality='low'; renderScale=1;
          applyRenderQuality('low'); world.setQuality('low');
          degradeT=0; degraded=true;
          hud.banner('已自动切到流畅画质','帧率偏低：关闭阴影与色调映射、降低渲染分辨率 · 可在设置里改回',3200);
        }
        pipEls.forEach((p,i)=>p.style.display=i<monitorCount?'':'none');
      }
      hudAcc+=dt;
      if(hudAcc>.08){ const step=hudAcc; hudAcc=0; hud.render(); touch.update(step); }
    }

    addEventListener('resize',()=>{
      applyRenderQuality(sim.state.quality);
      renderer.setSize(innerWidth,innerHeight,false);
    });
    /* 方向切换：重载并带上 dir 参数（与线路切换同一套做法，避免半途重建世界）。
     * 方向按钮已移入「发车前设置」面板，这里只同步面板里的分段控件状态。 */
    const dirSeg=$('#dirSeg');
    if(dirSeg){
      const dirBtns=dirSeg.querySelectorAll('button');
      for(const b of dirBtns) b.classList.toggle('on',(b.dataset.dir==='up')===isUp);
    }

    /* WebGL 上下文丢失（安卓后台回收 / 显存压力）：提示并自动重载，避免黑屏 */
    canvas.addEventListener('webglcontextlost',e=>{ e.preventDefault();
      try{ hud.showFatal('显卡上下文丢失，正在恢复…'); }catch(_){}
      setTimeout(()=>location.reload(),1200);
    },false);
    addEventListener('error',ev=>hud.showFatal((ev.error&&ev.error.stack)||((ev.message||ev)+'\n'+(ev.filename||'')+':'+(ev.lineno||''))));
    addEventListener('unhandledrejection',ev=>hud.showFatal(String(ev.reason)));

    world.setFog(sim.state.fog);
    applyTimeSetting(world.getTime().id);
    const initialView=params.get('view')||(location.hash||'').replace('#','');
    setView(cams[initialView]?initialView:'poster');
    hud.render();
    /* 发车前设置：默认打开，让玩家先选好线路/方向/车次/环境，再确认发车 */
    const timeSeg=$('#timeSeg');
    if(timeSeg){
      const tb=timeSeg.querySelectorAll('button');
      for(const b of tb) b.classList.toggle('on',b.dataset.time===world.getTime().id);
    }
    const qSeg=$('#qualitySeg');
    if(qSeg){
      const qb=qSeg.querySelectorAll('button');
      for(const b of qb) b.classList.toggle('on',b.dataset.quality===sim.state.quality);
    }
    const mSeg=$('#monitorSeg');
    if(mSeg){
      const mb=mSeg.querySelectorAll('button');
      for(const b of mb) b.classList.toggle('on',(b.dataset.monitor==='on')===!!sim.state.monitor);
    }
    const oSeg=$('#oppositeSeg');
    if(oSeg){
      const ob=oSeg.querySelectorAll('button');
      for(const b of ob) b.classList.toggle('on',(b.dataset.opposite==='on')===!!sim.state.opposite);
    }
    if(!params.get('setup')) hud.openSetup();else if(operations)operations.show();
    const svc0=SIM.FLEET.service(sim.state.serviceId,line);
    hud.banner(line.name+' · '+line.sub,
      (svc0.auto?('★ 推荐 '+svc0.id+' · '):'')+(svc0.tier||'列车')+' · 靠左行车 · ATP '+sim.state.atp+' · '+
      (isMobile?'按住加速发车':'按 W 发车')+' · ? 查看帮助',3800);
    hud.ready();
    if(params.get('cinema')==='1') enterCinema();
    requestAnimationFrame(frame);
    global.__SIM_READY__=true;
    global.SIM_APP={sim,world,main,oppFuxing,oppHexie,passFuxing,passHexie,hud,input,touch,renderer,scene,line,cams,setView,rebuildConsist,isMobile,launchPass,guide,operations};
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',boot);
  else boot();
})(window);
