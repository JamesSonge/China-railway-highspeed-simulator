/* ==========================================================================
 * util.js — 统一美术工具层（纹理 / 几何 / 批处理 / 文字牌）
 * 所有模块共用同一套色彩管理、确定性随机与 draw-call 合批规则，
 * 这是「统一美术」的基础；任何新线路、新景物都应复用这里的工厂。
 * ========================================================================== */
(function (global) {
  const SIM = global.SIM = global.SIM || {};
  const T = global.THREE;
  const U = SIM.U = {};

  const clamp = U.clamp = (v,a,b)=>Math.max(a,Math.min(b,v));
  const lerp  = U.lerp  = (a,b,t)=>a+(b-a)*t;
  const smooth= U.smooth= (t)=>{ t=clamp(t,0,1); return t*t*(3-2*t); };
  U.easeOut = (t,p)=>1-Math.pow(1-clamp(t,0,1),p||2);

  /* 确定性伪随机：同一里程每次刷新景物完全一致 */
  U.rng = function(seed){
    let s = (seed>>>0) || 1;
    return function(){ s = (Math.imul(s,1664525)+1013904223)>>>0; return s/4294967296; };
  };
  U.hash = function(n){
    const v = Math.sin(n*127.1+311.7)*43758.5453;
    return v-Math.floor(v);
  };

  /* ---------- Canvas / 贴图 ---------- */
  U.canvas = function(w,h){ const c=document.createElement('canvas'); c.width=w; c.height=h; return c; };
  U.texture = function(c, opt){
    opt = opt || {};
    const t = new T.CanvasTexture(c);
    t.encoding = T.sRGBEncoding;
    t.anisotropy = opt.aniso || 8;
    if (opt.repeat){
      t.wrapS = t.wrapT = T.RepeatWrapping;
      if (opt.repeatX) t.repeat.set(opt.repeatX[0], opt.repeatX[1]);
    }
    if (opt.nearest){ t.magFilter=T.NearestFilter; t.minFilter=T.NearestMipmapNearestFilter; }
    t.needsUpdate = true;
    return t;
  };
  U.gradient = function(stops, w, h){
    const c=U.canvas(w||16,h||256), x=c.getContext('2d');
    const g=x.createLinearGradient(0,0,0,h||256);
    stops.forEach(s=>g.addColorStop(s[0],s[1]));
    x.fillStyle=g; x.fillRect(0,0,w||16,h||256);
    return U.texture(c);
  };
  U.color = function(hex){ return new T.Color(hex); };
  U.mixHex = function(a,b,t){
    const ca=new T.Color(a), cb=new T.Color(b);
    return '#'+ca.lerp(cb,clamp(t,0,1)).getHexString();
  };

  /* 带细颗粒的材质贴图（道砟 / 田地 / 墙面 / 金属） */
  U.grain = function(opt){
    const o=Object.assign({ base:'#888888', size:128, amount:0.14, grain:1.6, seed:7, repeat:null, lines:0 },opt||{});
    const c=U.canvas(o.size,o.size), x=c.getContext('2d');
    x.fillStyle=o.base; x.fillRect(0,0,o.size,o.size);
    const rnd=U.rng(o.seed);
    for(let i=0;i<o.size*o.size*0.55;i++){
      const v=(rnd()-0.5)*o.amount*255|0;
      x.fillStyle = v>0 ? 'rgba(255,255,255,'+(v/255).toFixed(3)+')' : 'rgba(0,0,0,'+(-v/255).toFixed(3)+')';
      x.fillRect(rnd()*o.size|0, rnd()*o.size|0, o.grain, o.grain);
    }
    if(o.lines){
      x.strokeStyle='rgba(0,0,0,'+(o.lines).toString()+')'; x.lineWidth=1;
      for(let i=0;i<o.size;i+=8){ x.beginPath(); x.moveTo(i,0); x.lineTo(i,o.size); x.stroke(); }
    }
    return U.texture(c,{repeat:!!o.repeat,repeatX:o.repeat});
  };

  /* 通用文字牌：站牌 / 显示屏 / 车次牌 / 里程标 */
  U.plate = function(opt){
    const o=Object.assign({
      w:512,h:160, title:'', sub:'', titleSize:0.42,
      bg:'#0c2740', fg:'#ffffff', border:'rgba(150,205,245,.65)',
      accent:null, align:'center', font:'"PingFang SC","Microsoft YaHei",sans-serif',
      /* flipX：整幅画面水平镜像。
       * 用于 world 整组沿 x 镜像（root.scale.x=-1）的场景 —— 镜像会翻转三角形绕序，
       * 双面材质看到的是「背面」，文字变成反的。在画布上先翻一次最可靠，
       * 比 texture.repeat.x=-1 稳定（后者在 three r128 下对非 2 次幂贴图不可靠）。 */
      flipX:false
    },opt||{});
    const c=U.canvas(o.w,o.h), x=c.getContext('2d');
    if(o.flipX){ x.translate(o.w,0); x.scale(-1,1); }
    x.fillStyle=o.bg; x.fillRect(0,0,o.w,o.h);
    if(o.accent){
      const g=x.createLinearGradient(0,0,o.w,0);
      g.addColorStop(0,o.accent); g.addColorStop(1,'rgba(0,0,0,0)');
      x.fillStyle=g; x.fillRect(0,0,o.w,o.h);
    }
    x.strokeStyle=o.border; x.lineWidth=Math.max(2,o.h*0.018);
    x.strokeRect(x.lineWidth,x.lineWidth,o.w-x.lineWidth*2,o.h-x.lineWidth*2);
    x.textAlign=o.align;
    const tx=o.align==='left'? o.w*0.07 : o.w/2;
    x.fillStyle=o.fg; x.font='bold '+Math.round(o.h*o.titleSize)+'px '+o.font;
    x.fillText(o.title,tx,o.h*(o.sub?0.56:0.66));
    if(o.sub){
      x.fillStyle='rgba(255,255,255,.72)';
      x.font=Math.round(o.h*0.17)+'px '+o.font;
      x.fillText(o.sub,tx,o.h*0.83);
    }
    return U.texture(c);
  };

  /* ---------- 几何快捷工厂 ---------- */
  const BOX = U.BOX = new T.BoxGeometry(1,1,1);
  U.mat = function(color,opt){
    opt=opt||{};
    return new T.MeshStandardMaterial(Object.assign({
      color:color, roughness:0.78, metalness:0.05
    },opt));
  };
  U.box = function(parent,w,h,d,x,y,z,mat,rot){
    const m=new T.Mesh(BOX,mat);
    m.scale.set(w,h,d); m.position.set(x,y,z);
    if(rot){ if(rot.x)m.rotation.x=rot.x; if(rot.y)m.rotation.y=rot.y; if(rot.z)m.rotation.z=rot.z; }
    parent.add(m); return m;
  };
  U.plane = function(parent,w,h,mat,x,y,z,rx,ry){
    const m=new T.Mesh(U.owned(new T.PlaneGeometry(w,h)),mat);
    m.position.set(x,y,z);
    if(rx)m.rotation.x=rx; if(ry)m.rotation.y=ry;
    parent.add(m); return m;
  };
  U.cyl = function(parent,rt,rb,h,seg,mat,x,y,z,rot){
    const m=new T.Mesh(U.owned(new T.CylinderGeometry(rt,rb,h,seg||10)),mat);
    m.position.set(x,y,z); if(rot)m.rotation.copy(rot);
    parent.add(m); return m;
  };
  U.rod = function(parent,a,b,r,mat,seg){
    const d=new T.Vector3().subVectors(b,a);
    const m=new T.Mesh(U.owned(new T.CylinderGeometry(r,r,d.length(),seg||7)),mat);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.clone().normalize());
    parent.add(m); return m;
  };

  /* 合批：把同类 box 变成一次 draw call
   * items: [{w,h,d,x,y,z,rx,ry,rz,color?}]  color 省略则共用材质
   */
  U.batch = function(parent,mat,items){
    if(!items||!items.length) return null;
    const im=new T.InstancedMesh(BOX,mat,items.length);
    const m=new T.Matrix4(), q=new T.Quaternion(), e=new T.Euler(), p=new T.Vector3(), s=new T.Vector3();
    items.forEach((it,i)=>{
      p.set(it.x||0,it.y||0,it.z||0);
      s.set(it.w||1,it.h||1,it.d||1);
      e.set(it.rx||0,it.ry||0,it.rz||0);
      q.setFromEuler(e);
      m.compose(p,q,s);
      im.setMatrixAt(i,m);
    });
    im.instanceMatrix.needsUpdate=true;
    parent.add(im);
    return im;
  };

  /* 任意几何的实例化合批：与 U.batch 相同，但可指定 geometry（圆角体 / 圆管 / 弧面…）
   * 用途：客室内饰要摆脱「全是方块」的观感，座椅 / 行李架 / 头枕需要圆角与弧面，
   * 而 InstancedMesh 只接受单一 geometry —— 所以按「同形不同位」分组，每组一次 draw call。
   * items 支持 w/h/d 缩放（对圆角体是等比拉伸，视觉可接受），以及 rx/ry/rz 旋转。
   */
  U.batchGeo = function(parent,geo,mat,items){
    if(!items||!items.length) return null;
    const im=new T.InstancedMesh(geo,mat,items.length);
    const m=new T.Matrix4(), q=new T.Quaternion(), e=new T.Euler(), p=new T.Vector3(), s=new T.Vector3();
    items.forEach((it,i)=>{
      p.set(it.x||0,it.y||0,it.z||0);
      s.set(it.w==null?1:it.w, it.h==null?1:it.h, it.d==null?1:it.d);
      e.set(it.rx||0,it.ry||0,it.rz||0);
      q.setFromEuler(e);
      m.compose(p,q,s);
      im.setMatrixAt(i,m);
    });
    im.instanceMatrix.needsUpdate=true;
    parent.add(im);
    return im;
  };

  /* 圆角立方体：截面圆角矩形沿 z 挤出，带 bevel 倒角。
   * 尺寸 1×1×1 归一化，用实例矩阵的 w/h/d 缩放即可适配不同构件。
   * curveSegments/bevelSegments 压到最低档 —— 内饰是近景但数量多，够用即可。
   */
  U.roundedBox = (function(){
    let cache=null;
    return function(){
      if(cache) return cache;
      const r=0.18, w=1, h=1;
      const s=new T.Shape();
      const x=-w/2, y=-h/2;
      s.moveTo(x+r, y);
      s.lineTo(x+w-r, y);
      s.quadraticCurveTo(x+w, y, x+w, y+r);
      s.lineTo(x+w, y+h-r);
      s.quadraticCurveTo(x+w, y+h, x+w-r, y+h);
      s.lineTo(x+r, y+h);
      s.quadraticCurveTo(x, y+h, x, y+h-r);
      s.lineTo(x, y+r);
      s.quadraticCurveTo(x, y, x+r, y);
      const geo=new T.ExtrudeGeometry(s,{
        depth:1, bevelEnabled:true, bevelThickness:.10, bevelSize:.10,
        bevelSegments:2, curveSegments:3, steps:1
      });
      geo.translate(0,0,-0.5);          // 以中心为原点，便于按坐标摆放
      geo.computeVertexNormals();
      cache=geo;
      return geo;
    };
  })();

  /* 圆管（行李架横管 / 扶手）：半径 1、长度 1 沿 y 轴，实例矩阵里缩放 */
  U.tube = (function(){
    let cache=null;
    return function(){
      if(cache) return cache;
      const g=new T.CylinderGeometry(1,1,1,8,1,false);
      g.computeVertexNormals();
      cache=g;
      return g;
    };
  })();

  /* ---------- 实例网格合并：同几何 + 同材质的多个 InstancedMesh 合成一个 ----------
   * 场景里 U.batch / U.batchGeo 每调用一次就生成一个 InstancedMesh，
   * 同一分块内常出现 4~5 组「同几何同材质」的实例（栅栏柱 / 墙面 / 路缘…）。
   * 每个 InstancedMesh 都是一次 draw call，合并后只留一次。
   * 只合并「几何、材质、投影开关、实例色有无」四项都一致的组，保守安全。
   * @returns {number} 合并掉的 InstancedMesh 数量
   */
  U.compactInstanced = function(root){
    const groups=new Map();
    root.traverse(function(n){
      if(!n.isInstancedMesh) return;
      const key=[n.geometry.uuid, n.material.uuid, n.castShadow?1:0, n.receiveShadow?1:0,
                 n.instanceColor?1:0].join('|');
      let arr=groups.get(key);
      if(!arr){ arr=[]; groups.set(key,arr); }
      arr.push(n);
    });
    let merged=0;
    const m=new T.Matrix4(), c=new T.Color();
    groups.forEach(function(arr){
      if(arr.length<2) return;
      const parent=arr[0].parent;
      const total=arr.reduce((a,n)=>a+n.count,0);
      const im=new T.InstancedMesh(arr[0].geometry, arr[0].material, total);
      let off=0;
      arr.forEach(function(n){
        for(let i=0;i<n.count;i++){
          n.getMatrixAt(i,m);
          im.setMatrixAt(off+i,m);
          if(n.instanceColor && im.instanceColor){
            n.getColorAt(i,c);
            im.setColorAt(off+i,c);
          }
        }
        off+=n.count;
        if(n.parent) n.parent.remove(n);
        merged++;
      });
      im.instanceMatrix.needsUpdate=true;
      if(im.instanceColor) im.instanceColor.needsUpdate=true;
      im.castShadow=arr[0].castShadow; im.receiveShadow=arr[0].receiveShadow;
      im.frustumCulled=false;          // 实例分散在整块里，交给分块池控制可见性
      parent.add(im);
    });
    return merged;
  };

  /* ---------- 静态几何合并：把同材质的普通 Mesh 合并成单个 BufferGeometry ----------
   * 为什么需要：每个 Mesh 一次 draw call。场景里大量「同材质、位置不同」的小物件
   * （排水沟 / 接触网柱 / 栅栏柱 / 站台家具 …）各自一次 draw call，
   * 手机上每帧提交几百次绘制命令，CPU 直接成为瓶颈（GPU 反而闲着）。
   *
   * 只合并能满足以下条件的 Mesh：
   *   · 普通 Mesh（InstancedMesh 本来就只有一次 draw call，跳过）
   *   · 材质只有一个、且不透明（透明物体合并会破坏排序）
   *   · 有 position 属性；skipGeo / skipMat 里声明的不动（雨棚面、地面等需要单独控制的）
   *   · 未标 userData.noMerge
   * 合并后按 index 展开成非索引几何再拼接，法线用逆转置矩阵变换，UV 原样搬运。
   *
   * @returns {{before:number, after:number}} 合并前后的 draw call 数
   */
  U.mergeStatic = function(root, opts){
    const o = opts||{};
    const skipGeo = o.skipGeo||[], skipMat = o.skipMat||[];
    root.updateMatrixWorld(true);
    const invRoot = new T.Matrix4().copy(root.matrixWorld).invert();

    /* 以前按 material.uuid 分组，但场景里 U.mat() 每次 new 一个材质，
     * 同色同参数的墙面/栏杆会被拆成几十个材质 → 合批几乎无效（实测 305 call）。
     * 改为按「材质外观签名」分组：颜色/粗糙度/金属度/贴图相同即视为同材质。 */
    function matKey(m){
      return [m.type, m.color?m.color.getHexString():'', m.roughness, m.metalness,
              m.side, m.transparent?1:0, m.opacity, m.map?m.map.uuid:'',
              m.emissive?m.emissive.getHexString():'', m.flatShading?1:0,
              m.vertexColors?1:0, m.alphaTest, m.fog===false?0:1].join('|');
    }
    const groups = new Map();          // 材质签名 -> {mat, items[]}
    root.traverse(function(n){
      if(!n.isMesh || n.isInstancedMesh || n.isSprite) return;
      const g = n.geometry, m = n.material;
      if(!g || !g.attributes || !g.attributes.position) return;
      if(!m || Array.isArray(m) || m.transparent) return;
      if(skipGeo.indexOf(g)>=0) return;
      if(skipMat.indexOf(m)>=0) return;
      if(n.userData && n.userData.noMerge) return;
      const key = matKey(m);
      let grp = groups.get(key);
      if(!grp){ grp={ mat:m, items:[], shadow:false, receive:false }; groups.set(key, grp); }
      grp.items.push(n);
      if(n.castShadow) grp.shadow=true;
      if(n.receiveShadow) grp.receive=true;
    });

    let before = 0, after = 0;
    const mtx = new T.Matrix4(), nm3 = new T.Matrix3();
    const v = new T.Vector3(), nv = new T.Vector3();

    groups.forEach(function(grp){
      before += grp.items.length;
      if(grp.items.length < 2){ after += grp.items.length; return; }   // 单个无收益

      /* 先统计总顶点数（按 index 展开后的数量） */
      let total = 0, hasUV = true, hasNor = true;
      grp.items.forEach(function(n){
        const g=n.geometry, cnt = g.index ? g.index.count : g.attributes.position.count;
        total += cnt;
        if(!g.attributes.uv) hasUV=false;
        if(!g.attributes.normal) hasNor=false;
      });
      const pos = new Float32Array(total*3);
      const nor = hasNor ? new Float32Array(total*3) : null;
      const uvs = hasUV ? new Float32Array(total*2) : null;
      let p3=0, p2=0;

      grp.items.forEach(function(n){
        const g=n.geometry, pa=g.attributes.position, na=g.attributes.normal, ua=g.attributes.uv;
        const idx=g.index, cnt = idx?idx.count:pa.count;
        mtx.multiplyMatrices(invRoot, n.matrixWorld);
        nm3.getNormalMatrix(mtx);
        for(let i=0;i<cnt;i++){
          const j = idx ? idx.getX(i) : i;
          v.fromBufferAttribute(pa,j).applyMatrix4(mtx);
          pos[p3]=v.x; pos[p3+1]=v.y; pos[p3+2]=v.z; p3+=3;
          if(nor && na){
            nv.fromBufferAttribute(na,j).applyMatrix3(nm3).normalize();
            nor[p3-3]=nv.x; nor[p3-2]=nv.y; nor[p3-1]=nv.z;
          }
          if(uvs && ua){ uvs[p2]=ua.getX(j); uvs[p2+1]=ua.getY(j); }
          if(uvs) p2+=2;
        }
      });

      const geo=new T.BufferGeometry();
      geo.setAttribute('position', new T.BufferAttribute(pos,3));
      if(nor) geo.setAttribute('normal', new T.BufferAttribute(nor,3));
      if(uvs) geo.setAttribute('uv', new T.BufferAttribute(uvs,2));
      geo.computeBoundingSphere();
      geo.userData.owned=true;

      const mesh=new T.Mesh(geo, grp.mat);
      mesh.castShadow=grp.shadow; mesh.receiveShadow=grp.receive;
      mesh.name='merged_'+grp.mat.uuid.slice(0,6);
      root.add(mesh);
      after += 1;

      /* 移除并释放原 Mesh（几何是每次新建的，安全释放；InstancedMesh 已跳过） */
      grp.items.forEach(function(n){
        if(n.parent) n.parent.remove(n);
        if(n.geometry && n.geometry!==geo) n.geometry.dispose();
      });
    });

    return { before:before, after:after };
  };

  /* ---------- 组清理（chunk 复用时避免内存泄漏） ----------
   * 共享材质/几何由各模块缓存，不在此处释放；只释放 userData.owned 的几何。
   */
  U.clear = function(group){
    for(let i=group.children.length-1;i>=0;i--){
      const o=group.children[i];
      o.traverse(n=>{
        if(n.geometry && n.geometry.userData && n.geometry.userData.owned) n.geometry.dispose();
        if(n.material && n.material.userData && n.material.userData.owned){
          const mats=Array.isArray(n.material)?n.material:[n.material];
          mats.forEach(mm=>{ if(mm.map && mm.map.userData && mm.map.userData.owned) mm.map.dispose(); mm.dispose(); });
        }
      });
      group.remove(o);
    }
  };
  U.owned = function(geo){ geo.userData = geo.userData||{}; geo.userData.owned=true; return geo; };

  /* ---------- 参数曲线（列车车头外形） ---------- */
  // Catmull-Rom 采样：给定控制点 [ [t, v], ... ]，t∈[0,1] 单调递增
  U.curve = function(points){
    return function(t){
      t=clamp(t,0,1);
      let i=0;
      while(i<points.length-2 && t>points[i+1][0]) i++;
      const p0=points[Math.max(0,i-1)], p1=points[i], p2=points[Math.min(points.length-1,i+1)], p3=points[Math.min(points.length-1,i+2)];
      const span=Math.max(1e-6,p2[0]-p1[0]), u=(t-p1[0])/span;
      // Catmull-Rom（均匀参数化）
      const a=2*p1[1], b=p2[1]-p0[1], c=2*p0[1]-5*p1[1]+4*p2[1]-p3[1], d=-p0[1]+3*p1[1]-3*p2[1]+p3[1];
      return 0.5*(a+b*u+c*u*u+d*u*u*u);
    };
  };
})(window);

