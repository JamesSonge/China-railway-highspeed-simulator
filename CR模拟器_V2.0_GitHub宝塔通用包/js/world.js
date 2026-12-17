/* ============================================================
 *  world.js  —  车站 / 雨棚 / 轨道 / Minecraft 体素环境
 *  环境刻意低细节 + 雾化，列车保持精细（需求）
 * ============================================================ */
(function (global) {
  const SIM=global.SIM=global.SIM||{}, T=global.THREE;
  const TRACK_X=[2.0,-4.4,-10.8,-17.2];   // 主列车 / 邻线 / CRH / 空线
  const SEG=120, SEG_N=7;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

  function c2d(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
  function tex(c,nearest,repeat){
    const t=new T.CanvasTexture(c); t.encoding=T.sRGBEncoding; t.anisotropy=4;
    if(nearest){t.magFilter=T.NearestFilter;t.minFilter=T.NearestMipmapNearestFilter;}
    if(repeat){t.wrapS=t.wrapT=T.RepeatWrapping;}
    return t;
  }
  /* 16×16 像素方块纹理 —— Minecraft 观感 */
  function pixelTex(base,spread,seed){
    const c=c2d(16,16),x=c.getContext('2d');
    let s=seed||7; const rnd=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};
    const col=new T.Color(base);
    for(let j=0;j<16;j++)for(let i=0;i<16;i++){
      const d=(rnd()-.5)*spread;
      const r=clamp(col.r+d,0,1)*255|0, g=clamp(col.g+d,0,1)*255|0, b=clamp(col.b+d,0,1)*255|0;
      x.fillStyle='rgb('+r+','+g+','+b+')'; x.fillRect(i,j,1,1);
    }
    // 少量深色“像素颗粒”
    for(let k=0;k<12;k++){
      x.fillStyle='rgba(0,0,0,'+(0.06+rnd()*.10).toFixed(2)+')';
      x.fillRect(rnd()*16|0,rnd()*16|0,1,1);
    }
    return tex(c,true,true);
  }
  function windowTex(){
    const c=c2d(64,64),x=c.getContext('2d');
    x.fillStyle='#8d99a5'; x.fillRect(0,0,64,64);
    for(let j=0;j<8;j++)for(let i=0;i<8;i++){
      const on=((i*7+j*13)%5)<3;
      x.fillStyle=on?'#3f6f92':'#243c52';
      x.fillRect(i*8+1,j*8+2,6,5);
      x.fillStyle='rgba(255,255,255,.13)'; x.fillRect(i*8+1,j*8+2,6,1);
    }
    return tex(c,true,true);
  }
  function gradientTex(stops){
    const c=c2d(8,256),x=c.getContext('2d');
    const g=x.createLinearGradient(0,0,0,256);
    stops.forEach(s=>g.addColorStop(s[0],s[1]));
    x.fillStyle=g;x.fillRect(0,0,8,256);
    return tex(c);
  }

  /* ---------- 各类重复纹理 ---------- */
  function ballastTex(){
    const c=c2d(256,256),x=c.getContext('2d');
    x.fillStyle='#6b6d6c';x.fillRect(0,0,256,256);
    for(let i=0;i<900;i++){
      const v=90+Math.random()*70|0;
      x.fillStyle='rgba('+v+','+v+','+v+','+(.25+Math.random()*.5).toFixed(2)+')';
      x.fillRect(Math.random()*256|0,Math.random()*256|0,2+Math.random()*4|0,2+Math.random()*3|0);
    }
    // 枕木
    x.fillStyle='#39322c';x.fillRect(10,104,236,46);
    x.fillStyle='#4b4138';x.fillRect(10,104,236,7);
    x.fillStyle='rgba(0,0,0,.35)';x.fillRect(10,146,236,5);
    [-0.7175,0.7175].forEach(()=>{});
    return tex(c,false,true);
  }
  function platformTex(){
    const c=c2d(256,256),x=c.getContext('2d');
    x.fillStyle='#b9b6ae';x.fillRect(0,0,256,256);
    for(let j=0;j<8;j++)for(let i=0;i<8;i++){
      x.fillStyle=(i+j)%2?'#c2bfb7':'#b4b1a9';x.fillRect(i*32+1,j*32+1,30,30);
      x.strokeStyle='rgba(90,88,84,.28)';x.lineWidth=1;x.strokeRect(i*32+.5,j*32+.5,32,32);
    }
    // 棕色导向条带（原图站台显著特征）
    x.fillStyle='rgba(122,86,61,.55)';x.fillRect(36,0,52,256);
    x.fillStyle='rgba(150,110,78,.28)';x.fillRect(88,0,10,256);
    x.fillStyle='rgba(60,55,50,.18)';
    for(let j=0;j<256;j+=4)x.fillRect(36,j,52,1);
    return tex(c,false,true);
  }
  function brownStripeTex(){
    const c=c2d(128,128),x=c.getContext('2d');
    x.fillStyle='#8b5547'; x.fillRect(0,0,128,128);
    for(let i=0;i<128;i+=3){
      x.fillStyle='rgba(48,26,22,.42)'; x.fillRect(i,0,1.2,128);
      x.fillStyle='rgba(196,146,122,.16)'; x.fillRect(i+1.4,0,.6,128);
    }
    for(let j=0;j<128;j+=16){x.fillStyle='rgba(30,16,14,.18)';x.fillRect(0,j,128,1);}
    return tex(c,false,true);
  }
  function tactileTex(){
    const c=c2d(64,64),x=c.getContext('2d');
    x.fillStyle='#d8a51f';x.fillRect(0,0,64,64);
    x.fillStyle='#e9bd3c';
    for(let j=4;j<64;j+=12)for(let i=4;i<64;i+=12){x.beginPath();x.arc(i,j,3.4,0,7);x.fill();}
    x.fillStyle='rgba(120,80,10,.25)';
    for(let j=10;j<64;j+=12)for(let i=10;i<64;i+=12){x.beginPath();x.arc(i,j,3.4,0,7);x.fill();}
    return tex(c,false,true);
  }
  function roofGridTex(){
    const c=c2d(256,256),x=c.getContext('2d');
    x.fillStyle='#2b3037';x.fillRect(0,0,256,256);
    x.strokeStyle='rgba(206,216,226,.44)';x.lineWidth=1.1;
    for(let i=0;i<=256;i+=16){x.beginPath();x.moveTo(i,0);x.lineTo(i,256);x.stroke();}
    for(let j=0;j<=256;j+=16){x.beginPath();x.moveTo(0,j);x.lineTo(256,j);x.stroke();}
    x.strokeStyle='rgba(150,166,182,.30)';x.lineWidth=.6;
    for(let i=0;i<=256;i+=8){x.beginPath();x.moveTo(i,0);x.lineTo(i,256);x.stroke();}
    // 顶灯点阵
    for(let i=0;i<26;i++){
      const px=Math.random()*256|0,py=Math.random()*256|0;
      const g=x.createRadialGradient(px,py,0,px,py,4);
      g.addColorStop(0,'rgba(255,250,225,.95)');g.addColorStop(1,'rgba(255,250,225,0)');
      x.fillStyle=g;x.fillRect(px-4,py-4,8,8);
    }
    return tex(c,false,true);
  }
  function glassWallTex(){
    const c=c2d(128,128),x=c.getContext('2d');
    x.fillStyle='#1b3145';x.fillRect(0,0,128,128);
    for(let j=0;j<8;j++)for(let i=0;i<8;i++){
      const g=x.createLinearGradient(i*16,j*16,i*16+16,j*16+16);
      g.addColorStop(0,'#315d7d');g.addColorStop(.5,'#1d3d58');g.addColorStop(1,'#466b89');
      x.fillStyle=g;x.fillRect(i*16+1,j*16+1,14,14);
      x.fillStyle='rgba(255,255,255,.07)';x.fillRect(i*16+2,j*16+2,3,12);
    }
    return tex(c,false,true);
  }
  function signTex(main,sub,w,h,bg,fg){
    w=w||512;h=h||160;
    const c=c2d(w,h),x=c.getContext('2d');
    x.fillStyle=bg||'#0d2536';x.fillRect(0,0,w,h);
    x.strokeStyle='rgba(255,255,255,.35)';x.lineWidth=3;x.strokeRect(6,6,w-12,h-12);
    x.fillStyle=fg||'#ffffff';x.textAlign='center';
    x.font='bold '+(h*.44|0)+'px "PingFang SC",sans-serif';x.fillText(main,w/2,h*.55);
    x.fillStyle='rgba(255,255,255,.72)';x.font=(h*.17|0)+'px sans-serif';x.fillText(sub,w/2,h*.82);
    return tex(c);
  }
  function groundMarkTex(){
    const c=c2d(512,300),x=c.getContext('2d');
    x.fillStyle='#e7be25';x.fillRect(0,0,512,300);
    x.strokeStyle='#3a2c08';x.lineWidth=8;x.strokeRect(12,12,488,276);
    x.fillStyle='#26200c';x.textAlign='center';
    x.font='bold 66px "PingFang SC",sans-serif';x.fillText('小心站台间隙',256,132);
    x.font='bold 34px sans-serif';x.fillText('CAUTION!  MIND THE GAP',256,196);
    x.font='22px sans-serif';x.fillText('请勿靠近 · 注意安全',256,246);
    return tex(c);
  }
  function crhMarkTex(){
    const c=c2d(256,256),x=c.getContext('2d');
    x.fillStyle='#0f4c8a';x.beginPath();x.arc(128,128,120,0,7);x.fill();
    x.strokeStyle='#f0c33c';x.lineWidth=9;x.beginPath();x.arc(128,128,108,0,7);x.stroke();
    x.fillStyle='#fff';x.textAlign='center';x.font='bold 62px sans-serif';x.fillText('CRH',128,138);
    x.font='24px sans-serif';x.fillText('和谐号',128,180);
    return tex(c);
  }

  /* ---------- 圆柱连接杆 ---------- */
  function rod(a,b,r,mat,parent){
    const d=new T.Vector3().subVectors(b,a);
    const m=new T.Mesh(new T.CylinderGeometry(r,r,d.length(),7),mat);
    m.position.copy(a).add(b).multiplyScalar(.5);
    m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.clone().normalize());
    parent.add(m); return m;
  }

  /* ============================================================ */
  SIM.buildWorld=function(scene,renderer){
    const root=new T.Group(); root.name='world'; scene.add(root);
    const station=new T.Group(); root.add(station);       // 固定车站
    const voxelRoot=new T.Group(); root.add(voxelRoot);   // 可循环体素段
    const segments=[];

    /* --- 天空 / 环境反射 --- */
    // 衡山晴日：通透蓝天；暮色：粉紫晚霞
    const skyTex=gradientTex([[0,'#3f79bd'],[.36,'#78a9d8'],[.62,'#b7d3e8'],[.83,'#dfeaf0'],[1,'#c9d2cd']]);
    scene.background=skyTex;
    const envTex=gradientTex([[0,'#dfe9f4'],[.38,'#aebccb'],[.52,'#8b9299'],[.56,'#5e666d'],[1,'#30363c']]);
    envTex.mapping=T.EquirectangularReflectionMapping;
    const pmrem=new T.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    scene.environment=pmrem.fromEquirectangular(envTex).texture;
    pmrem.dispose();

    const fogColor=new T.Color(0xb6c6d6);
    scene.fog=new T.FogExp2(fogColor,0.0032);
    const hemi=new T.HemisphereLight(0xe6f0fb,0x4f555c,0.80); scene.add(hemi);
    const sun=new T.DirectionalLight(0xfff4e2,1.05); sun.position.set(26,48,-34); scene.add(sun);
    const fill=new T.DirectionalLight(0xbcd6f2,0.45); fill.position.set(-32,22,40); scene.add(fill);
    const platformLights=[];
    for(let z=-6;z<170;z+=44){
      const p=new T.PointLight(0xfff2d8,0.45,34,2); p.position.set(2.5,9.5,z); scene.add(p);
      platformLights.push(p);
    }

    /* --- 地面 --- */
    const groundTex=pixelTex('#59634f',.12,19); groundTex.repeat.set(80,80);
    const ground=new T.Mesh(new T.PlaneGeometry(2400,2400),
      new T.MeshStandardMaterial({map:groundTex,roughness:1,metalness:0}));
    ground.rotation.x=-Math.PI/2; ground.position.y=-0.12; root.add(ground);

    /* --- 四股道 --- */
    const ballast=ballastTex(); ballast.repeat.set(1,900);
    const railMat=new T.MeshStandardMaterial({color:0xa9b1b8,metalness:0.9,roughness:0.22});
    const sleeperMat=new T.MeshStandardMaterial({map:ballast,roughness:0.95,metalness:0.05});
    TRACK_X.forEach(cx=>{
      const bed=new T.Mesh(new T.PlaneGeometry(3.7,2200),sleeperMat);
      bed.rotation.x=-Math.PI/2; bed.position.set(cx,0.012,0); root.add(bed);
      [-0.7175,0.7175].forEach(dx=>{
        const rail=new T.Mesh(new T.BoxGeometry(0.075,0.15,2200),railMat);
        rail.position.set(cx+dx,0.16,0); root.add(rail);
        const head=new T.Mesh(new T.BoxGeometry(0.11,0.035,2200),
          new T.MeshStandardMaterial({color:0xd3dbe1,metalness:0.95,roughness:0.16}));
        head.position.set(cx+dx,0.245,0); root.add(head);
      });
    });

    /* --- 接触网：接触线 / 承力索 / 吊弦 / 腕臂支柱（衡山两张照片最显著的线条） --- */
    const wireMat=new T.MeshStandardMaterial({color:0x4b545c,metalness:.85,roughness:.35});
    const wireHi=new T.MeshStandardMaterial({color:0x79838c,metalness:.80,roughness:.38});
    TRACK_X.forEach(cx=>{
      [-0.13,0.13].forEach(dx=>{
        const w=new T.Mesh(new T.BoxGeometry(.018,.018,2200),wireMat);
        w.position.set(cx+dx,5.62,0); root.add(w);
      });
      const cw=new T.Mesh(new T.BoxGeometry(.024,.024,2200),wireHi);
      cw.position.set(cx,6.62,0); root.add(cw);
    });
    (function hangers(){
      const n=TRACK_X.length*270;
      const im=new T.InstancedMesh(new T.BoxGeometry(.012,1.0,.012),wireHi,n);
      const m=new T.Matrix4(),q=new T.Quaternion(),v=new T.Vector3(1,1,1);
      let k=0;
      TRACK_X.forEach(cx=>{ for(let i=0;i<270;i++){
        m.compose(new T.Vector3(cx,6.12,-1080+i*8),q,v); im.setMatrixAt(k++,m);
      }});
      im.instanceMatrix.needsUpdate=true; root.add(im);
    })();
    (function catenaryPoles(){
      const zs=[]; for(let z=-1080;z<200;z+=46) zs.push(z);
      const pm=new T.MeshStandardMaterial({color:0x9aa3ab,metalness:.55,roughness:.5});
      const insM=new T.MeshStandardMaterial({color:0xd9d2c4,roughness:.7});
      const pole=new T.InstancedMesh(new T.BoxGeometry(.24,7.3,.24),pm,zs.length);
      const arm =new T.InstancedMesh(new T.BoxGeometry(3.6,.13,.13),pm,zs.length);
      const ins =new T.InstancedMesh(new T.BoxGeometry(.16,.34,.16),insM,zs.length);
      const m=new T.Matrix4(),q=new T.Quaternion(),v=new T.Vector3(1,1,1);
      zs.forEach((z,i)=>{
        const x=-7.6;
        m.compose(new T.Vector3(x,3.65,z),q,v); pole.setMatrixAt(i,m);
        m.compose(new T.Vector3(x+1.8,6.85,z),q,v); arm.setMatrixAt(i,m);
        m.compose(new T.Vector3(x+3.3,6.62,z),q,v); ins.setMatrixAt(i,m);
      });
      pole.instanceMatrix.needsUpdate=arm.instanceMatrix.needsUpdate=ins.instanceMatrix.needsUpdate=true;
      root.add(pole,arm,ins);
    })();

    /* --- 站台 --- */
    const platTop=platformTex(); platTop.repeat.set(3,74);
    const plat=new T.Mesh(new T.BoxGeometry(9.0,1.10,224),
      [new T.MeshStandardMaterial({color:0x8e9296,roughness:.9}),
       new T.MeshStandardMaterial({color:0x8e9296,roughness:.9}),
       new T.MeshStandardMaterial({map:platTop,roughness:.85}),
       new T.MeshStandardMaterial({color:0x55595d,roughness:.9}),
       new T.MeshStandardMaterial({color:0x8e9296,roughness:.9}),
       new T.MeshStandardMaterial({color:0x8e9296,roughness:.9})]);
    plat.position.set(8.5,0.55,80); station.add(plat);
    // 红棕色条纹导向带（衡山站台特征：轨道 → 红棕条纹 → 白线 → 黄色盲道）
    const bt=brownStripeTex(); bt.repeat.set(1,90);
    const brownBand=new T.Mesh(new T.PlaneGeometry(1.65,224),
      new T.MeshStandardMaterial({map:bt,roughness:.9}));
    brownBand.rotation.x=-Math.PI/2; brownBand.position.set(4.92,1.107,80);
    station.add(brownBand);
    const tp=tactileTex(); tp.repeat.set(1,110);
    const tactile=new T.Mesh(new T.PlaneGeometry(1.05,224),
      new T.MeshStandardMaterial({map:tp,roughness:.85}));
    tactile.rotation.x=-Math.PI/2; tactile.position.set(6.65,1.106,80); station.add(tactile);
    const safety=new T.Mesh(new T.PlaneGeometry(0.075,224),
      new T.MeshBasicMaterial({color:0xf3f3ee}));
    safety.rotation.x=-Math.PI/2; safety.position.set(6.02,1.108,80); station.add(safety);
    // 地标贴（蓝本右下角的黄色“小心站台间隙”）
    const mark=new T.Mesh(new T.PlaneGeometry(1.75,1.02),
      new T.MeshStandardMaterial({map:groundMarkTex(),roughness:.8,side:T.DoubleSide}));
    mark.rotation.x=-Math.PI/2; mark.rotation.z=0.06; mark.position.set(4.95,1.118,-3.0);
    station.add(mark);
    for(const z of [22,64,116]){
      const cm=new T.Mesh(new T.PlaneGeometry(1.35,1.35),
        new T.MeshStandardMaterial({map:crhMarkTex(),transparent:true,roughness:.8,side:T.DoubleSide}));
      cm.rotation.x=-Math.PI/2; cm.position.set(7.85,1.117,z); station.add(cm);
    }
    // 站台白色护栏（远端）
    const railWhite=new T.MeshStandardMaterial({color:0xe9edf0,metalness:.35,roughness:.42});
    for(let z=58;z<186;z+=4){
      const post=new T.Mesh(new T.CylinderGeometry(.035,.035,1.05,6),railWhite);
      post.position.set(4.45,1.62,z); station.add(post);
    }
    [2.05,1.35].forEach(y=>{
      const bar=new T.Mesh(new T.BoxGeometry(.045,.045,132),railWhite);
      bar.position.set(4.45,y,122); station.add(bar);
    });
    // 站台信息柱与吊牌
    const pillarMat=new T.MeshStandardMaterial({color:0xf0f2f4,metalness:.25,roughness:.5});
    for(const z of [12,58,104,150]){
      const p=new T.Mesh(new T.BoxGeometry(.48,3.5,.48),pillarMat);
      p.position.set(9.6,2.85,z); station.add(p);
      const scr=new T.Mesh(new T.PlaneGeometry(.40,.62),
        new T.MeshBasicMaterial({map:signTex('1','站台',128,200,'#0b1b28','#8fe6ff')}));
      scr.position.set(9.35,3.05,z); scr.rotation.y=-Math.PI/2; station.add(scr);
    }
    const board=new T.Mesh(new T.PlaneGeometry(4.4,1.25),
      new T.MeshBasicMaterial({map:signTex('衡 山 西 站','HENGSHANXI  ·  PLATFORM 1'),side:T.DoubleSide}));
    board.position.set(6.6,6.2,26); board.rotation.y=-.18; station.add(board);

    /* --- 大跨度树枝状雨棚 --- */
    const roofTex=roofGridTex(); roofTex.repeat.set(3,14);
    const roof=new T.Mesh(new T.PlaneGeometry(50,232),
      new T.MeshStandardMaterial({map:roofTex,side:T.DoubleSide,roughness:.72,metalness:.22}));
    roof.rotation.x=Math.PI/2; roof.position.set(-1.0,11.6,80); station.add(roof);
    // 屋顶边梁
    const beamMat=new T.MeshStandardMaterial({color:0xdfe5ea,metalness:.35,roughness:.4});
    [-24,22].forEach(x=>{
      const b=new T.Mesh(new T.BoxGeometry(.32,.55,232),beamMat);
      b.position.set(x,11.55,80); station.add(b);
    });
    // 树状柱：主干 + 四向分叉，全部 InstancedMesh
    const colMat=new T.MeshStandardMaterial({color:0xd7dee4,metalness:.22,roughness:.46});
    const trunkGeo=new T.CylinderGeometry(.22,.34,6.4,10);
    const branchGeo=new T.CylinderGeometry(.085,.16,5.2,8);
    const colZ=[]; for(let z=12;z<190;z+=26) colZ.push(z);
    const colX=[-8.0,7.6];
    const trunks=new T.InstancedMesh(trunkGeo,colMat,colZ.length*colX.length);
    const branches=new T.InstancedMesh(branchGeo,colMat,colZ.length*colX.length*4);
    const mtx=new T.Matrix4(),q=new T.Quaternion(),one=new T.Vector3(1,1,1),up=new T.Vector3(0,1,0);
    let ti=0,bi=0;
    colZ.forEach(z=>colX.forEach(cx=>{
      mtx.compose(new T.Vector3(cx,3.2,z),q,one); trunks.setMatrixAt(ti++,mtx);
      const top=new T.Vector3(cx,6.4,z);
      [[-1,0],[1,0],[0,-1],[0,1]].forEach(d=>{
        const end=new T.Vector3(cx+d[0]*3.4,11.35,z+d[1]*3.4);
        const dir=new T.Vector3().subVectors(end,top);
        qqSet(q,up,dir);
        mtx.compose(new T.Vector3().addVectors(top,end).multiplyScalar(.5),q,
          new T.Vector3(1,dir.length()/5.2,1));
        branches.setMatrixAt(bi++,mtx);
      });
    }));
    function qqSet(quat,from,to){
      quat.setFromUnitVectors(from,to.clone().normalize());
    }
    trunks.instanceMatrix.needsUpdate=branches.instanceMatrix.needsUpdate=true;
    station.add(trunks,branches);
    // 柱间斜撑
    for(let i=0;i<colZ.length-1;i++){
      const z=colZ[i],z2=colZ[i+1];
      rod(new T.Vector3(-8,6.6,z),new T.Vector3(-8,10.6,z2),.075,beamMat,station);
      rod(new T.Vector3(7.6,6.6,z),new T.Vector3(7.6,10.6,z2),.075,beamMat,station);
    }

    /* --- 背景玻璃幕墙 --- */
    const gw=glassWallTex(); gw.repeat.set(14,3);
    const glassMat=new T.MeshStandardMaterial({map:gw,metalness:.45,roughness:.28});
    const backWall=new T.Mesh(new T.PlaneGeometry(84,10),glassMat);
    backWall.position.set(-3,8.2,186); station.add(backWall);
    const sideWall=new T.Mesh(new T.PlaneGeometry(210,9),glassMat.clone());
    sideWall.material.map=gw.clone(); sideWall.material.map.repeat.set(34,3); sideWall.material.map.needsUpdate=true;
    sideWall.position.set(15.5,8.0,80); sideWall.rotation.y=-Math.PI/2; station.add(sideWall);
    const frameMat=new T.MeshStandardMaterial({color:0xb9c3cc,metalness:.5,roughness:.4});
    for(let z=-20;z<184;z+=12){
      const f=new T.Mesh(new T.BoxGeometry(.28,9,.28),frameMat);
      f.position.set(15.4,8,z); station.add(f);
    }

    /* --- 体素环境（可循环） --- */
    const leafTex=pixelTex('#3f7a3a',.20,31);
    const trunkTex=pixelTex('#6b4b2e',.14,53);
    const grassTex=pixelTex('#5b7448',.16,77);
    const stoneTex=pixelTex('#8a9099',.10,91);
    const cloudTex=pixelTex('#eef3f6',.04,101);
    const winMat=new T.MeshStandardMaterial({map:windowTex(),roughness:.72,metalness:.15});
    const leafMat=new T.MeshStandardMaterial({map:leafTex,roughness:.95});
    const trunkMat=new T.MeshStandardMaterial({map:trunkTex,roughness:.95});
    const stoneMat=new T.MeshStandardMaterial({map:stoneTex,roughness:.9});
    const cloudMat=new T.MeshBasicMaterial({map:cloudTex,transparent:true,opacity:.88});
    const poleMat=new T.MeshStandardMaterial({color:0x8b949d,metalness:.55,roughness:.5});
    const cube=new T.BoxGeometry(1,1,1);
    let seed=1234; const rnd=()=>{seed=(seed*1103515245+12345)>>>0;return seed/4294967296;};

    for(let s=0;s<SEG_N;s++){
      const g=new T.Group(); g.position.z=-60-s*SEG; voxelRoot.add(g); segments.push(g);
      const treeCount=8;
      const tr=new T.InstancedMesh(cube,trunkMat,treeCount);
      const lv=new T.InstancedMesh(cube,leafMat,treeCount*7);
      const mm=new T.Matrix4(),qq=new T.Quaternion(),sc=new T.Vector3(1,1,1);
      let li=0;
      for(let i=0;i<treeCount;i++){
        const side=rnd()<.5?-1:1;
        const x=side*(20+rnd()*36), z=rnd()*SEG-SEG/2, h=2.4+rnd()*2.4, bw=1.1+rnd()*.7;
        mm.compose(new T.Vector3(x,h/2,z),qq,new T.Vector3(bw,h,bw)); tr.setMatrixAt(i,mm);
        const layers=[[0,0,1.9],[.9,.2,1.7],[-.8,-.3,1.6],[.2,.9,1.5],[-.2,-.9,1.5],[.5,.5,1.3],[-.5,-.5,1.3]];
        layers.forEach((d,k)=>{
          const size=bw*(d[2]+rnd()*.5);
          mm.compose(new T.Vector3(x+d[0],h+0.5+k*.62,z+d[1]),qq,
            new T.Vector3(size,size*.9,size)); lv.setMatrixAt(li++,mm);
        });
      }
      tr.instanceMatrix.needsUpdate=lv.instanceMatrix.needsUpdate=true; g.add(tr,lv);

      // 方块建筑
      for(let i=0;i<3;i++){
        const side=rnd()<.5?-1:1;
        const w=7+rnd()*9, h=9+rnd()*24, d=7+rnd()*10;
        const bx=side*(42+rnd()*55), bz=rnd()*SEG-SEG/2;
        const b=new T.Mesh(cube,winMat.clone());
        b.material.map=windowTex(); b.material.map.repeat.set(Math.max(2,w/4|0),Math.max(3,h/4|0));
        b.scale.set(w,h,d); b.position.set(bx,h/2,bz); g.add(b);
        const cap=new T.Mesh(cube,stoneMat);
        cap.scale.set(w+1,.6,d+1); cap.position.set(bx,h+.3,bz); g.add(cap);
      }
      // 声屏障 / 挡土墙
      for(const side of [-1,1]){
        const wall=new T.Mesh(cube,stoneMat);
        wall.scale.set(.8,3.4,SEG*.72);
        wall.position.set(side*19,1.7,(rnd()-.5)*10); g.add(wall);
      }
      // 接触网杆 + 摄像头
      for(let i=0;i<3;i++){
        const z=-SEG/2+i*(SEG/5)+rnd()*6, x=-14+rnd()*3;
        const p=new T.Mesh(new T.BoxGeometry(.22,7.2,.22),poleMat);
        p.position.set(x,3.6,z); g.add(p);
        const arm=new T.Mesh(new T.BoxGeometry(3.2,.14,.14),poleMat);
        arm.position.set(x+1.5,6.7,z); g.add(arm);
        const lamp=new T.Mesh(new T.BoxGeometry(.22,.22,.22),
          new T.MeshBasicMaterial({color:i%3?0x37e07a:0xff5b4a}));
        lamp.position.set(x+2.5,6.7,z); g.add(lamp);
      }
      // 方块云
      const clouds=new T.InstancedMesh(cube,cloudMat,7);
      for(let i=0;i<7;i++){
        const size=4+rnd()*9;
        mm.compose(new T.Vector3((rnd()-.5)*150,24+rnd()*22,rnd()*SEG-SEG/2),qq,
          new T.Vector3(size*2.2,size*.55,size));
        clouds.setMatrixAt(i,mm);
      }
      clouds.instanceMatrix.needsUpdate=true; g.add(clouds);
      // 阶梯状远山
      for(let i=0;i<2;i++){
        const side=rnd()<.5?-1:1, bx=side*(95+rnd()*80), bz=rnd()*SEG-SEG/2;
        for(let k=0;k<4;k++){
          const step=new T.Mesh(cube,new T.MeshStandardMaterial({map:grassTex,roughness:1}));
          const w=16-k*3.4, h=6+rnd()*4;
          step.scale.set(w,h,w); step.position.set(bx,h/2+k*3.2,bz+k*1.5); g.add(step);
        }
      }
    }

    /* --- 衡山远景：体素山峦 / 站区白墙楼房 / 行道树（固定，不随区间循环） --- */
    (function hengshan(){
      const mMat=new T.MeshStandardMaterial({map:grassTex,roughness:1});
      const blocks=[];
      for(let i=0;i<11;i++){
        const x=-190+i*36, z=250+(i%3)*46, h=16+((i*29)%24);
        for(let k=0;k<5;k++){
          const w=40-k*6.4;
          blocks.push({x:x+k*2.0,y:(k+1)*h*.14,z:z+k*2.5,w:w,h:h*.28,d:w});
        }
      }
      const mi=new T.InstancedMesh(cube,mMat,blocks.length);
      const mm=new T.Matrix4(),qq=new T.Quaternion(),one=new T.Vector3(1,1,1);
      blocks.forEach((b,i)=>{
        mm.compose(new T.Vector3(b.x,b.y,b.z),qq,new T.Vector3(b.w,b.h,b.d));
        mi.setMatrixAt(i,mm);
      });
      mi.instanceMatrix.needsUpdate=true; station.add(mi);
      const houseTex=(function(){
        const c=c2d(64,64),x=c.getContext('2d');
        x.fillStyle='#e2e6e6'; x.fillRect(0,0,64,64);
        for(let j=0;j<8;j++)for(let i=0;i<8;i++){
          x.fillStyle=(i+j)%3?'#4c5f70':'#6b8194'; x.fillRect(i*8+2,j*8+2,5,4);
        }
        return tex(c,true,true);
      })();
      const hMat=new T.MeshStandardMaterial({map:houseTex,roughness:.85});
      for(let i=0;i<9;i++){
        const w=10+(i%3)*4,h=11+(i%4)*3,d=9;
        const b=new T.Mesh(cube,hMat);
        b.scale.set(w,h,d); b.position.set(-34-(i%3)*15,h/2,20+Math.floor(i/3)*38);
        station.add(b);
        const cap=new T.Mesh(cube,stoneMat);
        cap.scale.set(w+1,.5,d+1); cap.position.set(b.position.x,h+.25,b.position.z);
        station.add(cap);
      }
      const tCount=54;
      const htr=new T.InstancedMesh(cube,trunkMat,tCount);
      const hlv=new T.InstancedMesh(cube,leafMat,tCount*4);
      let ti=0,li=0;
      for(let i=0;i<tCount;i++){
        const side=i%2?1:-1;
        const x=side*(25+rnd()*22), z=-30+rnd()*230, h=3+rnd()*3, bw=1.3+rnd()*.8;
        mm.compose(new T.Vector3(x,h/2,z),qq,new T.Vector3(bw,h,bw)); htr.setMatrixAt(ti++,mm);
        for(let k=0;k<4;k++){
          const s=bw*(1.8-k*.18);
          mm.compose(new T.Vector3(x+(k%2?.6:-.5),h+.4+k*.7,z+(k>1?.5:-.5)),qq,
            new T.Vector3(s,s*.85,s)); hlv.setMatrixAt(li++,mm);
        }
      }
      htr.instanceMatrix.needsUpdate=hlv.instanceMatrix.needsUpdate=true;
      station.add(htr,hlv);
    })();

    /* --- 昼夜 / 雾 / 体素开关 --- */
    let night=false, fogAmount=.34;
    const daySky=skyTex, nightSky=gradientTex([[0,'#182642'],[.40,'#3c4a68'],[.66,'#816781'],[.84,'#c58f88'],[1,'#5a4b53']]);
    function applyFog(){
      scene.fog.density=0.0014+fogAmount*0.0105;
      scene.fog.color.copy(night?new T.Color(0x263445):fogColor);
    }
    function applyDay(){
      scene.background=night?nightSky:daySky;
      hemi.intensity=night?.30:.80;
      sun.intensity=night?.16:1.05;
      fill.intensity=night?.18:.45;
      platformLights.forEach(p=>p.intensity=night?1.2:.45);
      roof.material.color.set(night?0x8f9aa8:0xffffff);
      applyFog();
    }
    applyFog();

    return {
      root,station,voxelRoot,segments,TRACK_X,roof,platformLights,
      update(distance){
        const trainZ=-distance;
        segments.forEach(seg=>{
          if(seg.position.z>trainZ+300) seg.position.z-=SEG*SEG_N;
        });
      },
      setFog(v){fogAmount=clamp(v,0,1);applyFog();},
      setNight(v){night=!!v;applyDay();return night;},
      setVoxel(v){voxelRoot.visible=!!v;},
      isNight(){return night;}
    };
  };
})(window);
