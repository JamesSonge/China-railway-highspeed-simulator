/* ============================================================
 *  train.js  —  动车组精细 3D 建模（禁止体素化 / 像素化）
 *  局部坐标：鼻尖 z=0，车身沿 +z 延伸，前进方向 -z，轨面 y=0
 * ============================================================ */
(function (global) {
  const SIM = global.SIM = global.SIM || {};
  const T = global.THREE;

  const HEAD = 13.0;      // 流线鼻锥长度
  const CAR  = 25.0;      // 中间车长度
  const HALF_W = 1.68;    // 车体半宽
  const TOP = 4.02, BOT = 0.44;

  const PALETTES = {
    phoenix: { name:'金凤凰', body:'#d5dce2', stripe:'#d81f2a', edge:'#f8c723', rim:'#2b3038',
               badge:'#e8b93c', glass:'#0d1218', blue:false },
    dragon:  { name:'红神龙', body:'#d9e0e6', stripe:'#c8121f', edge:'#f0f3f6', rim:'#2a2f36',
               badge:'#d8dee4', glass:'#0c1117', blue:false },
    crh:     { name:'和谐号', body:'#f0f2f4', stripe:'#12499b', edge:'#d9a53a', rim:'#20344f',
               badge:'#1d4c94', glass:'#101820', blue:true }
  };

  /* ---------- 工具 ---------- */
  const clamp = (v,a,b)=>Math.max(a,Math.min(b,v));
  function canvas2d(w,h){ const c=document.createElement('canvas'); c.width=w; c.height=h; return c; }
  function texture(canvas, repeat){
    const t = new T.CanvasTexture(canvas);
    t.encoding = T.sRGBEncoding;
    t.anisotropy = 8;
    if (repeat){ t.wrapS = t.wrapT = T.RepeatWrapping; }
    return t;
  }
  function signPow(v,p){ return Math.sign(v)*Math.pow(Math.abs(v),p); }

  /* ---------- 截面：扁宽的“鸭嘴”鼻锥 → 标准车体 ---------- */
  function makeSection(L){
    return function section(z){
      let t;
      if (z < HEAD) t = z/HEAD;
      else if (z > L-HEAD) t = (L-z)/HEAD;
      else t = 1;
      t = clamp(t,0,1);
      // 衡山参考：扁宽“鸭嘴”鼻尖 + 从前倾额顶升起的斜面（黑色前风挡所在面）
      const w   = 0.93 + (HALF_W-0.93)*Math.pow(t,0.72);
      const yT  = TOP - 1.67*Math.pow(1-t,1.95);
      const yB  = BOT + 0.86*Math.pow(1-t,2.10);
      return { w, yT, yB, cy:(yT+yB)/2, hh:(yT-yB)/2, t };
    };
  }

  /* ---------- 车壳：参数化放样曲面 ---------- */
  const shellCache = {};
  function buildShellGeometry(L){
    if (shellCache[L]) return shellCache[L];
    const section = makeSection(L);
    const M = 64;                       // 环向分段
    const zs = [];
    for (let z=0; z<HEAD; z+=0.28) zs.push(z);
    zs.push(HEAD);
    for (let z=HEAD+2.2; z<L-HEAD; z+=2.2) zs.push(z);
    zs.push(L-HEAD);
    for (let z=L-HEAD+0.28; z<L; z+=0.28) zs.push(z);
    zs.push(L);

    const pos=[], uv=[], idx=[];
    for (let i=0;i<zs.length;i++){
      const z=zs[i], s=section(z);
      for (let j=0;j<M;j++){
        const th=j/M*Math.PI*2, c=Math.cos(th), sn=Math.sin(th);
        pos.push((s.w)*signPow(c,0.66), s.cy+(s.hh)*signPow(sn,0.72), z);
        uv.push(j/M, 1-z/L);
      }
    }
    for (let i=0;i<zs.length-1;i++){
      for (let j=0;j<M;j++){
        const j2=(j+1)%M;
        const a=i*M+j, b=(i+1)*M+j, d=i*M+j2, c=(i+1)*M+j2;
        idx.push(a,d,b, b,d,c);  // 绕序保证法线朝外（车内看穿）
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos,3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv,2));
    g.setIndex(idx);
    g.computeVertexNormals();
    shellCache[L]=g;
    return g;
  }

  /* ---------- 车身涂装贴图（银灰金属 / 黑色窗带 / 前风挡 / 车门） ---------- */
  const paintCache = {};
  function buildPaint(L,pal){
    const key=L+'_'+pal.name;
    if (paintCache[key]) return paintCache[key];
    const W=1024,H=2048, c=canvas2d(W,H), x=c.getContext('2d');
    const py=z=>z/L*H, px=u=>u*W;

    // 1. 环向金属底色：侧面亮银、车顶深灰、车底深灰
    const g=x.createLinearGradient(0,0,W,0);
    const body = pal.blue ? '#e9edf1' : '#b7c1ca';
    const lite = pal.blue ? '#ffffff' : '#d5dde5';
    const mid  = pal.blue ? '#c0cbd6' : '#8a96a2';
    [[0,body],[0.055,lite],[0.13,mid],[0.25,'#3b4149'],[0.37,mid],[0.445,lite],
     [0.5,body],[0.555,lite],[0.63,mid],[0.75,'#4b525b'],[0.87,mid],[0.945,lite],[1,body]]
      .forEach(s=>g.addColorStop(s[0],s[1]));
    x.fillStyle=g; x.fillRect(0,0,W,H);

    // 2. 纵向金属拉丝与柔和反光
    for(let i=0;i<260;i++){
      const px0=Math.random()*W;
      x.fillStyle='rgba(255,255,255,'+(Math.random()*0.035).toFixed(3)+')';
      x.fillRect(px0,0,Math.random()*2.2+0.4,H);
    }
    const sheen=x.createLinearGradient(0,0,W,0);
    sheen.addColorStop(0,'rgba(255,255,255,.16)'); sheen.addColorStop(.09,'rgba(255,255,255,0)');
    sheen.addColorStop(.41,'rgba(255,255,255,.12)'); sheen.addColorStop(.5,'rgba(255,255,255,0)');
    sheen.addColorStop(.91,'rgba(255,255,255,.14)'); sheen.addColorStop(1,'rgba(255,255,255,0)');
    x.fillStyle=sheen; x.fillRect(0,0,W,H);

    // 3. 车顶设备槽 / 车底裙板分界
    x.fillStyle='rgba(20,26,33,.55)'; x.fillRect(px(.232),0,px(.036),H);
    x.fillStyle='rgba(255,255,255,.07)'; x.fillRect(px(.248),0,px(.004),H);
    x.fillStyle='rgba(12,16,22,.30)'; x.fillRect(px(.70),0,px(.10),H);

    // 4. 侧窗带（左右各一条，位于侧面上半部）
    const bands=[{a:.046,b:.142},{a:.358,b:.454}];
    const z0=HEAD+1.0, z1=L-HEAD-1.4;
    bands.forEach(bd=>{
      const bx=px(bd.a), bw=px(bd.b-bd.a);
      x.fillStyle='#0a0e13'; x.fillRect(bx,py(z0),bw,py(z1)-py(z0));
      // 每段车窗：淡蓝反光 + 窗框
      for(let z=z0+0.7; z<z1-1; z+=2.55){
        const h=py(Math.min(z+2.1,z1))-py(z);
        const rg=x.createLinearGradient(bx,py(z),bx+bw,py(z)+h);
        rg.addColorStop(0,'rgba(92,126,157,.42)'); rg.addColorStop(.45,'rgba(28,42,60,.55)');
        rg.addColorStop(1,'rgba(120,150,180,.20)');
        x.fillStyle=rg; x.fillRect(bx+2,py(z),bw-4,h);
        x.fillStyle='rgba(255,255,255,.10)'; x.fillRect(bx+2,py(z),bw-4,1.5);
      }
      x.strokeStyle='rgba(190,205,220,.30)'; x.lineWidth=2;
      x.strokeRect(bx+1,py(z0),bw-2,py(z1)-py(z0));
    });

    // 5-6. 黑色大前风挡：鼻尖上半圈一整块玻璃，向后收成两条侧窗带
    //      （衡山参考图里最醒目的特征：车头前倾额面几乎全黑）
    const noseEnd=py(HEAD+1.0);
    const glassGrad=x.createLinearGradient(0,0,W,0);
    glassGrad.addColorStop(0,'#0a1017'); glassGrad.addColorStop(.10,'#1b2a38');
    glassGrad.addColorStop(.25,'#05090e'); glassGrad.addColorStop(.40,'#1b2a38');
    glassGrad.addColorStop(.50,'#0a1017');
    const glassPanel=(pts)=>{
      x.beginPath(); x.moveTo(px(pts[0][0]),pts[0][1]);
      for(let i=1;i<pts.length;i++) x.lineTo(px(pts[i][0]),pts[i][1]);
      x.closePath(); x.fillStyle=glassGrad; x.fill();
      x.strokeStyle='rgba(196,218,238,.34)'; x.lineWidth=2.5; x.stroke();
    };
    glassPanel([[.015,0],[.250,0],[.142,noseEnd],[.046,noseEnd]]);
    glassPanel([[.250,0],[.485,0],[.454,noseEnd],[.358,noseEnd]]);
    // 玻璃上的天空反光斜条
    x.save();
    x.beginPath(); x.rect(0,0,W,noseEnd); x.clip();
    x.globalAlpha=.10; x.fillStyle='#bcd8f2';
    for(let i=0;i<9;i++){
      x.beginPath();
      const u0=.02+i*.055;
      x.moveTo(px(u0),0); x.lineTo(px(u0+.02),0);
      x.lineTo(px(u0+.085),noseEnd); x.lineTo(px(u0+.065),noseEnd);
      x.closePath(); x.fill();
    }
    x.restore(); x.globalAlpha=1;
    // 风挡下沿的银色亮边（与红色飘带之间的分界）
    x.fillStyle='rgba(226,236,245,.30)'; x.fillRect(0,noseEnd-2,W,2);

    // 7. 车门缝、车厢分界
    for(let k=0;k<Math.round((L-2*HEAD)/CAR)+1;k++){
      const z=HEAD+k*CAR+2.0;
      if(z>L-HEAD-2) break;
      [.008,.466].forEach(u=>{
        x.fillStyle='rgba(70,82,95,.55)'; x.fillRect(px(u),py(z),2.5,py(z+2.55)-py(z));
        x.fillStyle='rgba(255,255,255,.20)'; x.fillRect(px(u)+3,py(z),1,py(z+2.55)-py(z));
      });
      x.fillStyle='rgba(60,70,82,.35)'; x.fillRect(0,py(z),W,2);
    }
    // 8. 白蓝 CRH 的车身蓝色腰带
    if(pal.blue){
      x.fillStyle='#12499b'; x.fillRect(px(.028),0,px(.035),H); x.fillRect(px(.437),0,px(.035),H);
      x.fillStyle='rgba(18,73,155,.85)'; x.fillRect(px(.70),0,px(.10),H);
    }
    const t=texture(c);
    paintCache[key]=t;
    return t;
  }

  /* ---------- 曲面飘带：贴着车壳外扩的 ribbon ---------- */
  function ribbonGeometry(L, section, side, zFrom, zTo, centerFn, halfFn, push, steps){
    const pos=[], idx=[], uv=[];
    const sgn = side==='right' ? 1 : -1;
    for(let i=0;i<=steps;i++){
      const z=zFrom+(zTo-zFrom)*i/steps;
      const thC = side==='right' ? centerFn(z) : Math.PI-centerFn(z);
      const hw=halfFn(z);
      for(let k=0;k<2;k++){
        const th=thC+(k===0?-hw:hw)*sgn;
        const s=section(z), c=Math.cos(th), sn=Math.sin(th);
        pos.push((s.w+push)*signPow(c,0.66), s.cy+(s.hh+push)*signPow(sn,0.72), z);
        uv.push(k,i/steps);
      }
      if(i<steps){ const a=i*2; idx.push(a,a+1,a+2, a+1,a+3,a+2); }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  }

  function stripeCenter(z){
    if(z<HEAD) return -0.80+0.96*Math.pow(clamp(z/HEAD,0,1),0.82);
    return 0.16-0.10*clamp((z-HEAD)/9,0,1);   // 车身段：水平细带
  }
  function stripeHalf(z){ return z<2 ? 0.062 : (z<HEAD ? 0.118 : 0.086); }

  /* ---------- 小型 canvas 贴图 ---------- */
  function labelTexture(title,sub,bg,fg){
    const c=canvas2d(256,64), x=c.getContext('2d');
    x.fillStyle=bg||'#0b1118'; x.fillRect(0,0,256,64);
    x.fillStyle=fg||'#f6b93b'; x.font='bold 30px sans-serif'; x.textAlign='center';
    x.fillText(title,128,36);
    if(sub){ x.fillStyle='rgba(255,255,255,.65)'; x.font='12px sans-serif'; x.fillText(sub,128,55); }
    return texture(c);
  }
  function screenTexture(title,lines){
    const c=canvas2d(256,160), x=c.getContext('2d');
    x.fillStyle='#07131b'; x.fillRect(0,0,256,160);
    x.strokeStyle='#2ad7c8'; x.lineWidth=2; x.strokeRect(4,4,248,152);
    x.fillStyle='#2ad7c8'; x.font='bold 18px monospace'; x.fillText(title,16,28);
    x.fillStyle='rgba(180,230,240,.85)'; x.font='13px monospace';
    lines.forEach((l,i)=>x.fillText(l,16,56+i*22));
    x.fillStyle='rgba(42,215,200,.18)';
    for(let i=0;i<8;i++) x.fillRect(16+i*28,132,18,8+i%3*4);
    return texture(c);
  }

  /* ============================================================
   *  buildTrain(opts) → { group, L, palette, headlights, cabinLights }
   * ============================================================ */
  SIM.buildTrain = function(opts){
    const o=Object.assign({palette:'phoenix',cars:6,x:0,interior:false,lights:true,label:'G1024'},opts||{});
    const pal=PALETTES[o.palette]||PALETTES.phoenix;
    const L=HEAD*2+o.cars*CAR;
    const section=makeSection(L);
    const group=new T.Group(); group.name='train_'+o.palette;
    group.position.x=o.x;

    const metal=(color,m,r)=>new T.MeshStandardMaterial({color:color,roughness:r,metalness:m,envMapIntensity:1.15});
    const matSilver=metal(0xd3dae1,0.55,0.26);
    const matDark  =metal(0x20262e,0.55,0.42);
    const matBlack =new T.MeshStandardMaterial({color:0x0c1116,roughness:0.32,metalness:0.35});

    /* --- 车壳 --- */
    const shellMat=new T.MeshStandardMaterial({
      map:buildPaint(L,pal), color:0xffffff, metalness:0.48, roughness:0.30,
      envMapIntensity:1.25, side:T.FrontSide
    });
    const shell=new T.Mesh(buildShellGeometry(L),shellMat);
    shell.name='shell'; group.add(shell);

    /* --- 飘带（主色 + 亮边 + 深色描边） --- */
    const ribbonMat=(color,rough)=>new T.MeshStandardMaterial({
      color, roughness:rough||0.28, metalness:0.22, side:T.DoubleSide,
      envMapIntensity:0.9
    });
    const mkRib=(centerFn,halfFn,push,color,rough)=>{
      ['right','left'].forEach(side=>{
        const g=ribbonGeometry(L,section,side,0.55,L-0.55,centerFn,halfFn,push,190);
        group.add(new T.Mesh(g,ribbonMat(color,rough)));
      });
    };
    // 深色外描边 → 亮边 → 主色（逐层缩小，形成层次）
    mkRib(z=>stripeCenter(z)+0.012, z=>stripeHalf(z)+0.055, 0.014, pal.rim, 0.4);
    mkRib(z=>stripeCenter(z)+0.012, z=>stripeHalf(z)+0.030, 0.020, pal.edge, 0.24);
    mkRib(stripeCenter,             z=>stripeHalf(z),        0.026, pal.stripe, 0.28);

    /* --- 前风挡玻璃罩：整片包住车头前倾额面 ---
       参考衡山照片：黑色玻璃从车顶斜下来，两侧一直连到侧窗带 */
    const windshield=(function(){
      const Nz=48,Nt=44,pos=[],idx=[],uv=[];
      const zA=0.28,zB=HEAD*0.99;
      for(let i=0;i<=Nz;i++){
        const z=zA+(zB-zA)*i/Nz, s=section(z);
        // 鼻尖处包到侧下方（大黑玻璃），向车身逐渐收成上半圈
        const thA=-0.56+0.58*clamp((z-zA)/(zB-zA),0,1);
        for(let j=0;j<=Nt;j++){
          const th=thA+(Math.PI-2*thA)*j/Nt;
          const c=Math.cos(th),sn=Math.sin(th);
          pos.push((s.w+0.020)*signPow(c,0.66),
                   s.cy+(s.hh+0.020)*signPow(sn,0.72),z);
          uv.push(j/Nt,1-z/L);
        }
      }
      for(let i=0;i<Nz;i++)for(let j=0;j<Nt;j++){
        const a=i*(Nt+1)+j,b=(i+1)*(Nt+1)+j,d=a+1,c=b+1;
        idx.push(a,d,b,b,d,c);
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      g.setIndex(idx); g.computeVertexNormals();
      return new T.Mesh(g,new T.MeshPhysicalMaterial({
        color:0x05090e,metalness:0.18,roughness:0.14,
        clearcoat:0.65,clearcoatRoughness:0.10,envMapIntensity:0.35,
        transparent:true,opacity:0.94,side:T.DoubleSide
      }));
    })();
    group.add(windshield);
    // 两根雨刷贴在玻璃下沿
    [-1,1].forEach(s=>{
      const w=new T.Mesh(new T.CylinderGeometry(0.024,0.024,1.18,6),matBlack);
      w.position.set(s*0.96,2.86,5.7);
      w.rotation.z=s*0.48; w.rotation.x=0.34; group.add(w);
      const arm=new T.Mesh(new T.CylinderGeometry(0.016,0.016,0.42,6),matBlack);
      arm.position.set(s*1.18,2.62,5.9); arm.rotation.z=s*0.9; group.add(arm);
    });

    /* --- 车钩：主车做开敞舱（衡山晴日图），其余做封闭罩盖（暮色图） --- */
    if(o.couplerOpen){
      const bayDark=new T.MeshStandardMaterial({color:0x070a0d,roughness:0.9,metalness:0.1});
      const bay=new T.Mesh(new T.BoxGeometry(1.34,0.70,0.10),bayDark);
      bay.position.set(0,1.50,-0.085); group.add(bay);
      // 舱口金属框
      [[0,1.84,1.42,0.06],[0,1.16,1.42,0.06],[-0.68,1.50,0.08,0.72],[0.68,1.50,0.08,0.72]]
        .forEach(d=>{
          const f=new T.Mesh(new T.BoxGeometry(d[2],d[3],0.07),matSilver);
          f.position.set(d[0],d[1],-0.13); group.add(f);
        });
      // 伸出的自动车钩与软管
      const hook=new T.Mesh(new T.CylinderGeometry(0.10,0.12,0.62,12),matDark);
      hook.rotation.x=Math.PI/2; hook.position.set(0,1.45,-0.38); group.add(hook);
      const hookHead=new T.Mesh(new T.BoxGeometry(0.46,0.22,0.22),matDark);
      hookHead.position.set(0,1.45,-0.72); group.add(hookHead);
      [-0.38,0.38].forEach(s=>{
        const hose=new T.Mesh(new T.TorusGeometry(0.14,0.032,7,14,Math.PI),matDark);
        hose.position.set(s,1.29,-0.12); hose.rotation.y=Math.PI/2; group.add(hose);
      });
      // 半掀起的银色罩盖
      const lid=new T.Mesh(new T.SphereGeometry(1,28,18),matSilver);
      lid.scale.set(0.76,0.30,0.15); lid.position.set(0,1.96,-0.09);
      lid.rotation.x=-0.28; group.add(lid);
    }else{
      const seal=new T.Mesh(new T.SphereGeometry(1,32,20),matDark);
      seal.scale.set(0.68,0.455,0.14); seal.position.set(0,1.82,-0.005); group.add(seal);
      const cover=new T.Mesh(new T.SphereGeometry(1,32,20),matSilver);
      cover.scale.set(0.61,0.395,0.16); cover.position.set(0,1.82,-0.075); group.add(cover);
      const ring=new T.Mesh(new T.TorusGeometry(0.48,0.014,8,32),
        new T.MeshStandardMaterial({color:0xd8e2ea,metalness:0.9,roughness:0.14}));
      ring.scale.set(1,0.64,1); ring.position.set(0,1.82,-0.195); group.add(ring);
    }

    /* --- 排障器 / 裙板 --- */
    const plow=new T.Mesh(new T.BoxGeometry(2.05,0.32,1.15),matDark);
    plow.position.set(0,0.62,1.5); group.add(plow);
    const skirtMat=new T.MeshStandardMaterial({color:0x4b535c,metalness:0.6,roughness:0.4});
    [-1,1].forEach(s=>{
      const sk=new T.Mesh(new T.BoxGeometry(0.10,0.42,L-2*HEAD),skirtMat);
      sk.position.set(s*1.63,0.72,L/2); group.add(sk);
    });

    /* --- 前照灯：两道斜向白色 LED 灯条（衡山暮色图） --- */
    const headlights=[];
    const lampMat=new T.MeshBasicMaterial({color:0xfff6e0,side:T.DoubleSide});
    ['right','left'].forEach(side=>{
      const g=ribbonGeometry(L,section,side,2.0,6.4,()=>1.02,()=>0.085,0.048,26);
      group.add(new T.Mesh(g,lampMat));
      const glow=ribbonGeometry(L,section,side,2.4,6.0,()=>1.02,()=>0.030,0.052,20);
      group.add(new T.Mesh(glow,new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide})));
    });
    if(o.lights){
      [-1,1].forEach(s=>{
        const p=new T.PointLight(0xfff0cf,0.0,26,2);
        p.position.set(s*0.95,1.55,-0.9); group.add(p); headlights.push(p);
      });
    }
    // 尾灯
    [-1,1].forEach(s=>{
      const tl=new T.Mesh(new T.BoxGeometry(0.26,0.10,0.05),
        new T.MeshBasicMaterial({color:0xff2535}));
      tl.position.set(s*0.95,1.75,L-0.35); group.add(tl);
    });

    /* --- 侧面徽标 / 车次牌 --- */
    const badgeMat=new T.MeshStandardMaterial({color:pal.badge,metalness:0.85,roughness:0.25,
      emissive:new T.Color(pal.badge).multiplyScalar(0.16)});
    const bs=section(4.9), bx=bs.w+0.02, by=bs.cy-0.26;
    [-1,1].forEach(s=>{
      const bd=new T.Mesh(new T.TorusGeometry(0.19,0.031,8,28),badgeMat);
      bd.position.set(s*bx,by,4.9); bd.rotation.y=s*Math.PI/2; group.add(bd);
      const bd2=new T.Mesh(new T.CircleGeometry(0.15,24),badgeMat);
      bd2.position.set(s*(bx+0.008),by,4.9); bd2.rotation.y=s*Math.PI/2; group.add(bd2);
    });
    [1,-1].forEach(s=>{
      const p=new T.Mesh(new T.PlaneGeometry(1.05,0.26),
        new T.MeshBasicMaterial({map:labelTexture(o.label,'CR400BF', '#0a0f15','#f7b733'),side:T.DoubleSide}));
      p.position.set(s*1.687,2.55,HEAD+3.3); p.rotation.y=s*Math.PI/2; group.add(p);
    });

    /* --- 车顶设备 / 受电弓 --- */
    const roofMat=new T.MeshStandardMaterial({color:0x555e68,metalness:0.65,roughness:0.42});
    for(let i=0;i<o.cars;i++){
      const z=HEAD+i*CAR+CAR/2;
      const ac=new T.Mesh(new T.BoxGeometry(1.35,0.055,2.2),roofMat);
      ac.position.set(0,TOP-0.025,z); group.add(ac);
    }
    (function pantograph(){
      const z=HEAD+CAR*1.5;
      const bar=new T.MeshStandardMaterial({color:0x2b313a,metalness:0.8,roughness:0.3});
      const add=(a,b,r)=>{
        const d=new T.Vector3().subVectors(b,a), m=new T.Mesh(new T.CylinderGeometry(r,r,d.length(),6),bar);
        m.position.copy(a).add(b).multiplyScalar(0.5);
        m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.clone().normalize());
        group.add(m);
      };
      const A=new T.Vector3(-0.65,TOP+0.05,z), B=new T.Vector3(0.65,TOP+0.05,z+2.2);
      const C=new T.Vector3(0,TOP+0.95,z+1.1);
      add(A,C,0.035); add(B,C,0.035);
      add(new T.Vector3(-0.9,TOP+0.98,z+1.1),new T.Vector3(0.9,TOP+0.98,z+1.1),0.028);
    })();
    [-0.55,0.55].forEach(sx=>{
      const ant=new T.Mesh(new T.CylinderGeometry(0.018,0.028,0.42,6),matDark);
      ant.position.set(sx,TOP+0.2,HEAD-2.5); group.add(ant);
    });

    /* --- 转向架 + 车轮（InstancedMesh，控制 draw call） --- */
    (function bogies(){
      const bogieZ=[];
      for(let i=0;i<o.cars+2;i++){
        const zc=HEAD+(i-0.5)*CAR;
        if(zc>HEAD+1 && zc<L-HEAD-1){ bogieZ.push(zc-7.6,zc+7.6); }
      }
      const n=bogieZ.length;
      const frameG=new T.BoxGeometry(0.30,0.52,3.0);
      const frames=new T.InstancedMesh(frameG,matDark,n*2);
      const wheelG=new T.CylinderGeometry(0.43,0.43,0.14,16);
      wheelG.rotateZ(Math.PI/2);
      const wheels=new T.InstancedMesh(wheelG,
        new T.MeshStandardMaterial({color:0x3a4048,metalness:0.75,roughness:0.45}),n*4);
      const m=new T.Matrix4(), q=new T.Quaternion(), sc=new T.Vector3(1,1,1);
      let fi=0,wi=0;
      bogieZ.forEach(z=>{
        [-1.02,1.02].forEach(sx=>{
          m.compose(new T.Vector3(sx,0.72,z),q,sc); frames.setMatrixAt(fi++,m);
        });
        [-0.72,0.72].forEach(sx=>{
          [-1.05,1.05].forEach(dz=>{
            m.compose(new T.Vector3(sx,0.45,z+dz),q,sc); wheels.setMatrixAt(wi++,m);
          });
        });
      });
      frames.instanceMatrix.needsUpdate=true; wheels.instanceMatrix.needsUpdate=true;
      group.add(frames,wheels);
    })();

    /* --- 假阴影（车底柔和投影，避免实时阴影开销） --- */
    const shadowC=canvas2d(128,128), sx=shadowC.getContext('2d');
    const sg=sx.createRadialGradient(64,64,4,64,64,62);
    sg.addColorStop(0,'rgba(0,0,0,.55)'); sg.addColorStop(1,'rgba(0,0,0,0)');
    sx.fillStyle=sg; sx.fillRect(0,0,128,128);
    const shadow=new T.Mesh(new T.PlaneGeometry(4.3,L+8),
      new T.MeshBasicMaterial({map:texture(shadowC),transparent:true,depthWrite:false,opacity:.55}));
    shadow.rotation.x=-Math.PI/2; shadow.position.set(0,0.035,L/2);
    group.add(shadow);

    /* --- 车内（仅主列车） --- */
    const cabinLights=[];
    if(o.interior){
      const inner=new T.Group(); inner.name='interior'; group.add(inner);
      const dark=new T.MeshStandardMaterial({color:0x1b222b,roughness:0.72,metalness:0.12,side:T.DoubleSide});
      const panel=new T.MeshStandardMaterial({color:0x303a45,roughness:0.6,metalness:0.2,side:T.DoubleSide});
      const fabric=new T.MeshStandardMaterial({color:0x2f4a68,roughness:0.9,metalness:0.02,side:T.DoubleSide});
      const emissive=new T.MeshBasicMaterial({color:0xdfefff});

      // 驾驶室
      const cabFloor=new T.Mesh(new T.BoxGeometry(3.1,0.08,9.5),dark);
      cabFloor.position.set(0,1.34,9.6); inner.add(cabFloor);
      const desk=new T.Mesh(new T.BoxGeometry(2.95,0.52,1.15),panel);
      desk.position.set(0,1.76,7.15); inner.add(desk);
      const deskTop=new T.Mesh(new T.BoxGeometry(2.95,0.06,1.25),dark);
      deskTop.position.set(0,2.05,7.1); deskTop.rotation.x=-0.18; inner.add(deskTop);
      // 三块显示屏（朝 +z，面向司机）
      [['ATP / 控车',['目标 350 km/h','允许 350 km/h','当前 000 km/h','L5 绿灯']],
       ['线路状态',['衡山西 → 广州南','区间 42.6 km','接触网 25 kV','弓网 正常']],
       ['监控',['CAM01 CAB','CAM02 PLT','CAM03 WAY','REC ●']]].forEach((s,i)=>{
        const scr=new T.Mesh(new T.PlaneGeometry(0.78,0.49),
          new T.MeshBasicMaterial({map:screenTexture(s[0],s[1]),side:T.DoubleSide}));
        scr.position.set((i-1)*0.92,2.30,6.46); inner.add(scr);
        const glow=new T.PointLight(0x66d9ff,0.18,2.4); glow.position.copy(scr.position); inner.add(glow);
      });
      // 牵引 / 制动手柄
      const lever=new T.Mesh(new T.CylinderGeometry(0.045,0.055,0.34,8),
        new T.MeshStandardMaterial({color:0x11161c,metalness:0.6,roughness:0.35}));
      lever.position.set(0.72,2.18,7.32); lever.rotation.x=0.32; inner.add(lever);
      const knob=new T.Mesh(new T.SphereGeometry(0.075,12,10),
        new T.MeshStandardMaterial({color:0xd6a33a,metalness:0.7,roughness:0.3}));
      knob.position.set(0.72,2.36,7.37); inner.add(knob);
      // 座椅
      const seat=new T.Mesh(new T.BoxGeometry(0.62,0.12,0.58),fabric);
      seat.position.set(0,1.62,10.2); inner.add(seat);
      const back=new T.Mesh(new T.BoxGeometry(0.62,0.85,0.12),fabric);
      back.position.set(0,2.06,10.48); back.rotation.x=-0.10; inner.add(back);
      // A 柱 / 顶棚 / 侧衬
      [-1,1].forEach(s=>{
        const pillar=new T.Mesh(new T.CylinderGeometry(0.055,0.07,2.1,8),dark);
        pillar.position.set(s*1.02,2.75,5.9); pillar.rotation.z=s*0.30; pillar.rotation.x=0.42; inner.add(pillar);
        const wall=new T.Mesh(new T.BoxGeometry(0.07,1.5,7.6),panel);
        wall.position.set(s*1.55,2.55,9.7); inner.add(wall);
      });
      const ceil=new T.Mesh(new T.BoxGeometry(3.0,0.07,7.6),panel);
      ceil.position.set(0,3.78,9.7); inner.add(ceil);
      const cabLamp=new T.Mesh(new T.BoxGeometry(1.6,0.025,0.16),emissive);
      cabLamp.position.set(0,3.73,9.4); inner.add(cabLamp);
      const cl=new T.PointLight(0xcfe2ff,0.45,7); cl.position.set(0,3.5,9.6); inner.add(cl); cabinLights.push(cl);

      // 客室（第一节中间车）
      const cz0=HEAD+1.2, cz1=HEAD+CAR-1.0, cz=(cz0+cz1)/2, clen=cz1-cz0;
      const floor=new T.Mesh(new T.BoxGeometry(3.12,0.07,clen),
        new T.MeshStandardMaterial({color:0x2a2f38,roughness:0.95,side:T.DoubleSide}));
      floor.position.set(0,1.32,cz); inner.add(floor);
      [-1,1].forEach(s=>{
        const up=new T.Mesh(new T.BoxGeometry(0.07,1.05,clen),panel);
        up.position.set(s*1.60,3.45,cz); inner.add(up);
        const dn=new T.Mesh(new T.BoxGeometry(0.07,0.62,clen),panel);
        dn.position.set(s*1.60,1.62,cz); inner.add(dn);
        const rack=new T.Mesh(new T.BoxGeometry(0.30,0.04,clen),
          new T.MeshStandardMaterial({color:0x9fb4c6,transparent:true,opacity:0.28,roughness:0.15,metalness:0.5}));
        rack.position.set(s*1.42,2.92,cz); inner.add(rack);
        const lamp=new T.Mesh(new T.BoxGeometry(0.13,0.025,clen),emissive);
        lamp.position.set(s*0.72,3.80,cz); inner.add(lamp);
      });
      const winGlass=new T.MeshStandardMaterial({color:0x8fb6d6,transparent:true,opacity:0.10,
        roughness:0.06,metalness:0.1,side:T.DoubleSide,depthWrite:false});
      for(let z=cz0+0.8;z<cz1;z+=2.45){
        [-1,1].forEach(s=>{
          const pillar=new T.Mesh(new T.BoxGeometry(0.10,1.18,0.13),panel);
          pillar.position.set(s*1.60,2.40,z); inner.add(pillar);
          const win=new T.Mesh(new T.PlaneGeometry(2.25,1.10),winGlass);
          win.position.set(s*1.585,2.40,z+1.2); win.rotation.y=s*Math.PI/2; inner.add(win);
        });
      }
      // 座椅：4 列 × 7 排，用 InstancedMesh 合并
      const seatGeo=new T.BoxGeometry(0.50,0.14,0.52);
      const backGeo=new T.BoxGeometry(0.50,0.72,0.13);
      const headGeo=new T.BoxGeometry(0.36,0.13,0.12);
      const positions=[];
      for(let row=0;row<7;row++) for(const sx of [-1.16,-0.47,0.47,1.16]) positions.push([sx,cz0+2.3+row*2.85]);
      const sm=new T.InstancedMesh(seatGeo,fabric,positions.length);
      const bm=new T.InstancedMesh(backGeo,fabric,positions.length);
      const hm=new T.InstancedMesh(headGeo,
        new T.MeshStandardMaterial({color:0x9fb0c0,roughness:0.9}),positions.length);
      const mm=new T.Matrix4(),qq=new T.Quaternion(),one=new T.Vector3(1,1,1);
      positions.forEach((p,i)=>{
        mm.compose(new T.Vector3(p[0],1.62,p[1]),qq,one); sm.setMatrixAt(i,mm);
        mm.compose(new T.Vector3(p[0],2.00,p[1]+0.26),qq,one); bm.setMatrixAt(i,mm);
        mm.compose(new T.Vector3(p[0],2.42,p[1]+0.26),qq,one); hm.setMatrixAt(i,mm);
      });
      sm.instanceMatrix.needsUpdate=bm.instanceMatrix.needsUpdate=hm.instanceMatrix.needsUpdate=true;
      inner.add(sm,bm,hm);
      const cabinLight=new T.PointLight(0xdcecff,0.55,16);
      cabinLight.position.set(0,3.5,cz); inner.add(cabinLight); cabinLights.push(cabinLight);
      // 端部信息屏
      const info=new T.Mesh(new T.PlaneGeometry(1.5,0.34),
        new T.MeshBasicMaterial({map:labelTexture('G1024','衡山西 → 广州南','#07131b','#f7b733'),side:T.DoubleSide}));
      info.position.set(0,3.25,cz1-0.15); inner.add(info);
    }

    return { group, L, HEAD, palette:pal, headlights, cabinLights, shell, windshield };
  };

  SIM.TRAIN_CONST = { HEAD, CAR, HALF_W, TOP, BOT, PALETTES };
})(window);
