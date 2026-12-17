/* ============================================================
 *  app.js  —  3D 运行仿真 / 多机位 / 分屏实时监控 / HUD
 * ============================================================ */
(function (global) {
  const SIM=global.SIM=global.SIM||{}, T=global.THREE;
  const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const ROUTE=42600;  // 区间长度（米）

  const VIEW_INFO={
    poster:  {label:'站台蓝本机位',code:'CAM 00 · POSTER VIEW',group:'车外'},
    chase:   {label:'前方引导跟拍',code:'CAM 01 · FRONT CHASE',group:'车外'},
    side:    {label:'侧向跟拍',    code:'CAM 02 · SIDE TRACK',group:'车外'},
    aerial:  {label:'高空俯瞰',    code:'CAM 03 · AERIAL',group:'车外'},
    cab:     {label:'司机室视角',  code:'CAM 04 · DRIVER CAB',group:'车内'},
    cabin:   {label:'客室视角',    code:'CAM 05 · PASSENGER CABIN',group:'车内'},
    platform:{label:'站台监控机位',code:'CAM 06 · PLATFORM CCTV',group:'监控'},
    wayside: {label:'轨旁监控机位',code:'CAM 07 · WAYSIDE CCTV',group:'监控'}
  };
  const VIEW_KEYS=['poster','chase','side','aerial','cab','cabin','platform','wayside'];

  /* ---------------- 渲染器 / 场景 ---------------- */
  const canvas=$('#scene');
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(global.devicePixelRatio||1,1.5));
  renderer.setSize(innerWidth,innerHeight,false);
  renderer.outputEncoding=T.sRGBEncoding;
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=0.98;
  renderer.autoClear=false;
  const scene=new T.Scene();
  const world=SIM.buildWorld(scene,renderer);
  const C=SIM.TRAIN_CONST;

  /* ---------------- 三列动车组 ---------------- */
  const main=SIM.buildTrain({palette:'phoenix',cars:6,x:2.0,interior:true,lights:true,couplerOpen:true,label:'G1024'});
  const neighbor=SIM.buildTrain({palette:'dragon',cars:5,x:-4.4,interior:false,lights:false,label:'G2076'});
  const crh=SIM.buildTrain({palette:'crh',cars:5,x:-10.8,interior:false,lights:false,label:'D312'});
  main.group.position.z=0;
  neighbor.group.position.z=3.2;      // 邻线车头略靠后（蓝本透视）
  crh.group.position.z=9.0;           // 白蓝 CRH 只露出车头一角
  scene.add(main.group,neighbor.group,crh.group);
  const allTrains=[main,neighbor,crh];

  /* ---------------- 相机 ---------------- */
  const cams={};
  VIEW_KEYS.forEach(k=>{
    const c=new T.PerspectiveCamera(42,innerWidth/innerHeight,0.08,3200);
    cams[k]=c;
  });
  let currentView='poster';

  function updateCameras(){
    const tz=-state.distance;
    // 蓝本机位：停靠时贴着车头；发车后自动退到安全线后，避免穿模
    const retreat=clamp(state.distance*0.85,0,26);
    cams.poster.position.set(6.6+retreat*0.12,1.78+retreat*0.035,-12.0-retreat);
    cams.poster.lookAt(-3.0,2.10,20);
    // 车外：前方引导、侧向、俯瞰
    cams.chase.position.set(2+9.2,4.5,tz-20);
    cams.chase.lookAt(1.4,2.25,tz+16);
    cams.side.position.set(2+23,3.4,tz+34);
    cams.side.lookAt(2,2.15,tz+34);
    cams.aerial.position.set(2+17,33,tz+44);
    cams.aerial.lookAt(1,0,tz+30);
    // 车内
    cams.cab.position.set(2+0.12,2.74,tz+9.7);
    cams.cab.lookAt(1.9,2.12,tz-52);
    const cz=tz+C.HEAD+C.CAR*0.55;
    cams.cabin.position.set(1.85,1.90,cz);
    cams.cabin.lookAt(8.5,2.32,cz-9.5);
    // 监控
    cams.platform.position.set(11.6,7.8,27);
    cams.platform.lookAt(-1.2,1.6,7);
    cams.wayside.position.set(-13.5,6.0,tz-27);
    cams.wayside.lookAt(2,2.15,tz+9);
  }

  /* ---------------- 运行状态 ---------------- */
  const state={
    distance:0, speed:0, accel:0, throttle:0, brake:0,
    emergency:false, running:false, paused:false, arrived:false,
    doorsOpen:true, elapsed:0, timeScale:1, night:false, monitor:true,
    voxel:true, hud:true, fog:.34
  };

  /* ---------------- 监控墙 DOM ---------------- */
  const PIP_DEFS=[
    {view:'cab',id:'CH 04',name:'司机室 / CAB'},
    {view:'platform',id:'CH 06',name:'站台 / PLATFORM'},
    {view:'wayside',id:'CH 07',name:'轨旁 / WAYSIDE'}
  ];
  const pipLayer=$('#pipLayer');
  PIP_DEFS.forEach((d,i)=>{
    const el=document.createElement('div');
    el.className='pip'; el.dataset.view=d.view;
    el.innerHTML='<div class="pip-corner tl"></div><div class="pip-corner br"></div>'+
      '<div class="pip-osd"><div class="osd-top"><span class="cam-id">'+d.id+' '+d.name+'</span>'+
      '<span class="rec-dot"><i></i> LIVE</span></div>'+
      '<div class="osd-bottom"><span id="pipTime'+i+'">--:--:--</span><span>1080P · '+d.id+'</span></div></div>';
    el.addEventListener('click',()=>setView(d.view));
    pipLayer.appendChild(el);
  });
  const pipEls=$$('.pip');
  let monitorCount=3;

  function setView(v){
    if(!VIEW_INFO[v])return;
    currentView=v;
    $$('#viewTabs button').forEach(b=>b.classList.toggle('active',b.dataset.view===v));
    pipEls.forEach(el=>el.classList.toggle('active',el.dataset.view===v));
    $('#mainCamLabel').textContent=VIEW_INFO[v].label;
    $('#cornerLabel').textContent=VIEW_INFO[v].code;
    // 车内视角：降低前风挡遮挡、加强车内照明
    const inCab=(v==='cab'), inTrain=(v==='cab'||v==='cabin');
    allTrains.forEach(t=>{ t.windshield.material.opacity=inCab?0.10:0.62; });
    main.cabinLights.forEach(l=>l.intensity=inTrain?1.15:0.45);
  }

  /* ---------------- UI 绑定 ---------------- */
  const throttleInput=$('#throttle'), brakeInput=$('#brake');
  function syncDriveUI(){
    throttleInput.value=Math.round(state.throttle*100);
    brakeInput.value=Math.round(state.brake*100);
    $('#throttleLabel').textContent=Math.round(state.throttle*100);
    $('#brakeLabel').textContent=Math.round(state.brake*100);
  }
  throttleInput.addEventListener('input',e=>{
    state.throttle=+e.target.value/100;
    if(state.throttle>0){state.brake=0;brakeInput.value=0;state.running=true;state.doorsOpen=false;}
    syncDriveUI();
  });
  brakeInput.addEventListener('input',e=>{
    state.brake=+e.target.value/100;
    if(state.brake>0){state.throttle=0;throttleInput.value=0;}
    syncDriveUI();
  });
  $('#startBtn').addEventListener('click',()=>{
    if(state.arrived){resetSim();return;}
    if(!state.running || state.speed<0.5){
      state.running=true; state.emergency=false; state.doorsOpen=false;
      state.throttle=.72; state.brake=0;
      if(currentView==='poster') setView('chase');   // 发车自动转到车外跟拍
    }else{
      state.throttle=0; state.brake=.85;
    }
    syncDriveUI();
  });
  $('#ebBtn').addEventListener('click',()=>{
    state.emergency=true; state.throttle=0; state.brake=1; syncDriveUI();
  });
  $('#resetBtn').addEventListener('click',resetSim);
  function resetSim(){
    Object.assign(state,{distance:0,speed:0,accel:0,throttle:0,brake:0,emergency:false,
      running:false,paused:false,arrived:false,doorsOpen:true,elapsed:0});
    syncDriveUI(); setView('poster'); updateHUD(true);
  }
  $$('#viewTabs button').forEach(b=>b.addEventListener('click',()=>setView(b.dataset.view)));
  $('#monitorBtn').addEventListener('click',e=>{
    state.monitor=!state.monitor;
    e.target.classList.toggle('on',state.monitor);
    e.target.textContent='监控墙 '+(state.monitor?'开':'关');
    pipLayer.style.display=state.monitor?'':'none';
  });
  $('#dayBtn').addEventListener('click',e=>{
    state.night=world.setNight(!state.night);
    e.target.classList.toggle('on',state.night);
    $('#weather').textContent=state.night?'站内 · 暮色':'站内 · 晴';
    main.headlights.forEach(p=>p.intensity=state.night?2.4:.35);
    main.cabinLights.forEach(l=>l.intensity=state.night?.9:.45);
  });
  $('#pixelBtn').addEventListener('click',e=>{
    state.voxel=!state.voxel; world.setVoxel(state.voxel);
    e.target.classList.toggle('on',state.voxel);
    e.target.textContent='体素环境 '+(state.voxel?'开':'关');
  });
  $('#fog').addEventListener('input',e=>{
    state.fog=+e.target.value/100; world.setFog(state.fog);
  });
  $('#hudBtn').addEventListener('click',e=>{
    state.hud=!state.hud; $('#hud').classList.toggle('hidden',!state.hud);
    e.target.textContent=state.hud?'隐藏 HUD':'显示 HUD';
  });
  $('#fullBtn').addEventListener('click',()=>{
    if(!document.fullscreenElement) document.documentElement.requestFullscreen&&document.documentElement.requestFullscreen();
    else document.exitFullscreen&&document.exitFullscreen();
  });
  // 仿真倍率
  const rateBtn=document.createElement('button');
  rateBtn.className='toggle'; rateBtn.textContent='仿真倍率 ×1';
  $('.option-row .fog-box').before(rateBtn);
  rateBtn.addEventListener('click',()=>{
    state.timeScale=state.timeScale===1?4:(state.timeScale===4?8:1);
    rateBtn.textContent='仿真倍率 ×'+state.timeScale;
    rateBtn.classList.toggle('on',state.timeScale>1);
  });
  // 蓝本对照
  const refPanel=$('#refPanel'),refImg=refPanel.querySelector('img');
  $('#refBtn').addEventListener('click',()=>{refPanel.classList.toggle('hidden');$('#refBtn').classList.toggle('on');});
  $('#refClose').addEventListener('click',()=>{refPanel.classList.add('hidden');$('#refBtn').classList.remove('on');});
  $('#refOpacity').addEventListener('input',e=>refImg.style.opacity=+e.target.value/100);
  (function dragRef(){
    const head=refPanel.querySelector('.ref-head');
    let dragging=false,ox=0,oy=0;
    head.addEventListener('mousedown',e=>{
      dragging=true; const r=refPanel.getBoundingClientRect();
      ox=e.clientX-r.left; oy=e.clientY-r.top;
      refPanel.style.transform='none'; refPanel.style.left=r.left+'px'; refPanel.style.top=r.top+'px';
    });
    addEventListener('mousemove',e=>{
      if(!dragging)return;
      refPanel.style.left=(e.clientX-ox)+'px'; refPanel.style.top=(e.clientY-oy)+'px';
    });
    addEventListener('mouseup',()=>dragging=false);
  })();
  $$('.ref-tabs button').forEach(b=>b.addEventListener('click',()=>{
    $$('.ref-tabs button').forEach(x=>x.classList.remove('on'));
    b.classList.add('on'); refImg.src=b.dataset.src;
  }));
  // 键盘
  addEventListener('keydown',e=>{
    const k=e.key.toLowerCase();
    if(['arrowup','arrowdown',' '].includes(k)||k==='w'||k==='s') e.preventDefault();
    if(k==='w'||k==='arrowup'){state.throttle=clamp(state.throttle+.08,0,1);state.brake=0;state.emergency=false;state.running=true;state.doorsOpen=false;}
    else if(k==='s'||k==='arrowdown'){state.brake=clamp(state.brake+.10,0,1);state.throttle=0;state.emergency=false;}
    else if(k===' '){state.emergency=true;state.throttle=0;state.brake=1;}
    else if(k==='p'){state.paused=!state.paused;}
    else if(k==='r'){resetSim();}
    else if(k==='h'){$('#hudBtn').click();}
    else if(k>='1'&&k<='8'){setView(VIEW_KEYS[+k-1]);}
    if(['w','s','arrowup','arrowdown',' '].includes(k)){syncDriveUI();}
  });
  addEventListener('resize',()=>{
    renderer.setPixelRatio(Math.min(global.devicePixelRatio||1,1.5));
    renderer.setSize(innerWidth,innerHeight,false);
  });
  addEventListener('error',ev=>{
    const f=$('#fatal'); f.classList.remove('hidden');
    f.textContent='运行出错：\n'+(ev.message||ev)+'\n'+(ev.filename||'')+':'+(ev.lineno||'');
  });

  /* ---------------- HUD ---------------- */
  let hudT=0;
  function fmtTime(s){
    const m=Math.floor(s/60),ss=Math.floor(s%60);
    return String(m).padStart(2,'0')+':'+String(ss).padStart(2,'0');
  }
  function updateHUD(force){
    const sp=state.speed;
    $('#speedVal').textContent=Math.round(sp);
    $('#gaugeFill').style.width=(sp/350*100)+'%';
    $('#throttleVal').textContent=Math.round(state.throttle*100)+'%';
    $('#brakeVal').textContent=Math.round(state.brake*100)+'%';
    $('#throttleBar').style.width=(state.throttle*100)+'%';
    $('#brakeBar').style.width=(state.brake*100)+'%';
    $('#accVal').textContent=(state.accel/3.6).toFixed(2)+' m/s²';
    $('#distVal').textContent=(state.distance/1000).toFixed(3)+' km';
    $('#elapsed').textContent=fmtTime(state.elapsed);
    const remain=Math.max(0,ROUTE-state.distance);
    $('#remainVal').textContent=(remain/1000).toFixed(2)+' km';
    const pct=clamp(state.distance/ROUTE*100,0,100);
    $('#progressPct').textContent=pct.toFixed(1)+'%';
    $('#rpFill').style.width=pct+'%';
    $('#rpTrain').style.left=pct+'%';
    let st='站台停靠',cls='warn';
    if(state.arrived){st='到站停车';cls='ok';}
    else if(state.emergency&&sp>0){st='紧急制动';cls='warn';}
    else if(state.brake>.05&&sp>0){st='制动减速';cls='warn';}
    else if(sp>1&&state.accel>0.25){st='加速运行';cls='ok';}
    else if(sp>1){st='恒速运行';cls='ok';}
    else if(state.paused){st='仿真暂停';cls='warn';}
    $('#runState').textContent=st; $('#runState').className=cls;
    $('#doorVal').textContent=state.doorsOpen?'开启':'关闭';
    $('#doorVal').className=state.doorsOpen?'warn':'ok';
    $('#signalVal').textContent=remain<3000?'L2 · 黄灯':(state.speed<1?'L0 · 停车':'L5 · 绿灯');
    $('#signalVal').className=remain<3000?'warn':'ok';
    const lat=(27.20+state.distance/111000*0.42).toFixed(3);
    $('#gpsVal').textContent='N'+lat+'° E112.72°';
    const now=new Date();
    const ts=now.toLocaleTimeString('zh-CN',{hour12:false});
    $('#clock').textContent=ts;
    for(let i=0;i<monitorCount;i++){const el=$('#pipTime'+i);if(el)el.textContent=ts;}
    $('#startBtn').textContent=state.arrived?'↺ 重新发车':(state.running&&state.speed>.5?'■ 减速停车':'▶ 发车');
    $('#startBtn').classList.toggle('running',state.running&&state.speed>.5);
    $('#fps').textContent=fps.toFixed(0)+' FPS';
    $('#camCount').textContent=monitorCount+' CAM · LIVE';
  }

  /* ---------------- 物理 ---------------- */
  function physics(dt){
    if(state.paused)return;
    const d=dt*state.timeScale;
    let a;
    if(state.emergency) a=-9.2;
    else a=state.throttle*4.6-state.brake*6.4-0.0019*state.speed-0.035;
    if(state.distance>ROUTE-900){a=Math.min(a,-2.4);state.throttle=0;state.brake=Math.max(state.brake,.6);}
    const prev=state.speed;
    state.speed=clamp(state.speed+a*d,0,350);
    state.accel=d>0?(state.speed-prev)/d:0;
    if(state.speed<0.05){state.speed=0;state.accel=0;}
    state.distance+=state.speed/3.6*d;
    state.elapsed+=d;
    if(state.emergency&&state.speed===0)state.emergency=false;
    if(state.distance>=ROUTE){
      state.distance=ROUTE;
      if(state.speed<0.1){state.arrived=true;state.running=false;state.doorsOpen=true;state.throttle=0;state.brake=0;syncDriveUI();}
    }
    world.update(state.distance);
    main.group.position.z=-state.distance;
  }

  /* ---------------- 渲染 ---------------- */
  let fps=60,frames=0,fpsT=0,lowT=0,last=performance.now(),hudAcc=0;
  function shoot(cam,x,y,w,h,isPip){
    cam.aspect=w/h; cam.updateProjectionMatrix();
    if(isPip){
      renderer.setScissorTest(true);
      renderer.setViewport(x,y,w,h);
      renderer.setScissor(x,y,w,h);
      renderer.clear(true,true,false);
    }
    renderer.render(scene,cam);
  }
  function frame(now){
    requestAnimationFrame(frame);
    let dt=(now-last)/1000; last=now;
    if(dt>0.12)dt=0.12;
    physics(dt);
    updateCameras();

    const W=innerWidth,H=innerHeight;
    renderer.setScissorTest(false);
    renderer.setViewport(0,0,W,H);
    renderer.setScissor(0,0,W,H);
    renderer.clear(true,true,true);
    shoot(cams[currentView],0,0,W,H,false);

    if(state.monitor){
      for(let i=0;i<monitorCount;i++){
        const el=pipEls[i], r=el.getBoundingClientRect();
        if(r.width<2||r.height<2)continue;
        const y=H-r.bottom;
        shoot(cams[PIP_DEFS[i].view],r.left,y,r.width,r.height,true);
      }
    }
    renderer.setScissorTest(false);

    // FPS 与自适应画质
    frames++;fpsT+=dt;
    if(fpsT>=0.6){fps=frames/fpsT;frames=0;fpsT=0;
      if(fps<24){lowT+=0.6;if(lowT>4.2&&monitorCount>2){monitorCount--;lowT=0;}}
      else lowT=Math.max(0,lowT-.6);
      for(let i=monitorCount;i<3;i++){pipEls[i].style.display='none';}
      for(let i=0;i<monitorCount;i++){pipEls[i].style.display='';}
    }
    hudAcc+=dt;
    if(hudAcc>0.1){hudAcc=0;updateHUD();}
  }

  /* ---------------- 启动 ---------------- */
  world.setFog(state.fog);
  world.setVoxel(state.voxel);
  main.headlights.forEach(p=>p.intensity=.35);
  const initialView=(location.hash||'').replace('#','');
  setView(VIEW_INFO[initialView]?initialView:'poster');
  if(/night=1/.test(location.search)) $('#dayBtn').click();
  syncDriveUI();
  updateHUD(true);
  requestAnimationFrame(frame);
  setTimeout(()=>{const l=$('#loading');l.classList.add('fade');setTimeout(()=>l.remove(),700);},420);
})(window);
