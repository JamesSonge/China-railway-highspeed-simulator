/* 出入所数据变换与第一人称车前检查交互。 */
(function(global){
  const SIM=global.SIM=global.SIM||{};
  const $=s=>document.querySelector(s);
  const CHECKS=[
    ['identity','核对车型、车号与出库端','确认值乘车型、编组、车号及出库端位与派班计划一致。'],
    ['front','前端设备与导流罩','确认前照灯、风挡、雨刷、导流罩和前端设备外观状态良好。'],
    ['antiskid','防溜与供断电确认','确认防溜措施、接地及供断电状态，取得出库联检与车载设备合格交接。'],
    ['cabinet','控制电源与开关柜','检查控制电源柜、转换开关柜和故障开关柜，各开关处于规定位置。'],
    ['activate','司机室占用与动车组上电','插入主控钥匙，激活出库端司机室，闭合蓄电池并启动高压设备。'],
    ['radio','CIR / LKJ / ATP 参数','输入本次交路、车次与司机参数，载入数据，核对列控车载设备和无线通信状态。'],
    ['dsd','警惕装置与呼唤应答','进行 DSD、指示灯和蜂鸣器试验，确认呼唤应答与车门联锁可用。'],
    ['brake','制动试验与出库联控','按规定完成制动试验，确认制动缓解、库门开启、信号开放及出库进路。']
  ];
  function prepareLine(raw){
    if(!raw||raw.operationsPrepared)return raw;
    const D=SIM.DEPOTS;if(!D)return raw;
    const sts=(raw.stations||[]).filter(s=>s.kind!=='yard'&&s.noService!==true);
    if(sts.length<2)return raw;
    const origin=sts.find(s=>s.name===raw.odFrom)||sts[0];
    const dest=sts.find(s=>s.name===raw.odTo)||sts[sts.length-1];
    const home=D.forStation(origin.name),away=D.forStation(dest.name);
    if(!home&&!away)return raw;
    const a=origin.km,b=dest.km,span=Math.abs(b-a),startD=home?home.distanceKm:0,endD=away?away.distanceKm:0;
    const shift=startD-Math.min(a,b),lo=Math.min(a,b),hi=Math.max(a,b);
    const copy=Object.assign({},raw),used=raw.usedLines&&raw.usedLines.length?raw.usedLines.slice():[raw.id];
    const inRange=(x)=>x>=lo-.001&&x<=hi+.001;
    const mapRange=(x,extra)=>{
      if(x.from==null&&x.km==null)return null;
      if(x.km!=null)return inRange(x.km)?Object.assign({},x,extra||{},{km:x.km+shift}):null;
      const f=Math.max(lo,x.from),t=Math.min(hi,x.to);if(t-f<=.001)return null;
      return Object.assign({},x,extra||{},{from:f+shift,to:t+shift});
    };
    const mapAll=(arr,extra)=>(arr||[]).map(x=>mapRange(x,extra)).filter(Boolean);
    copy.usedLines=used;copy.services=raw.services||null;
    copy.stations=(raw.stations||[]).filter(s=>inRange(s.km)).map(s=>Object.assign({},s,{km:s.km+shift}));
    if(home)copy.stations.unshift({name:home.name,km:0,kind:'yard',noService:true,depot:home,plat:0,tracks:8,terrain:'动车所'});
    if(away)copy.stations.push({name:away.name,km:startD+span+endD,kind:'yard',noService:true,depot:away,plat:0,tracks:8,terrain:'动车所'});
    copy.biomes=mapAll(raw.biomes);copy.landmarks=mapAll(raw.landmarks);copy.segments=mapAll(raw.segments);
    copy.atpSegments=mapAll(raw.atpSegments);copy.junctions=mapAll(raw.junctions);
    copy.underground=mapAll(raw.underground);copy.limitZones=mapAll(raw.limitZones);
    copy.hubLinks=mapAll(raw.hubLinks);copy.corridorSpans=mapAll(raw.corridorSpans);
    const biome=Object.assign({},(copy.biomes&&copy.biomes[0])||{id:'depot',name:'动车所',ground:'#7d827b',field:['#92988d'],leaf:['#47634b'],mountain:'#758078',sky:'#9ebed2',treeDensity:.25,houseDensity:.4,hill:.05,water:.05});
    if(home){copy.biomes.unshift(Object.assign({},biome,{from:0,to:startD,name:home.name}));copy.segments.unshift({from:0,to:startD,name:'0 次出库 · '+home.name});copy.atpSegments.unshift({from:0,to:startD,atp:80,name:'出库联络线'});copy.corridorSpans.unshift({from:0,to:startD,lineId:'',virtual:true,name:home.name});}
    if(away){copy.biomes.push(Object.assign({},biome,{from:startD+span,to:startD+span+endD,name:away.name}));copy.segments.push({from:startD+span,to:startD+span+endD,name:'0 次回库 · '+away.name});copy.atpSegments.push({from:startD+span,to:startD+span+endD,atp:80,name:'回库联络线'});copy.corridorSpans.push({from:startD+span,to:startD+span+endD,lineId:'',virtual:true,name:away.name});}
    copy.totalKm=startD+span+endD;copy.revenueStartKm=startD;copy.revenueEndKm=startD+span;
    copy.homeDepot=home;copy.returnDepot=away;copy.operationsPrepared=true;copy.id=raw.id;
    copy.sub=origin.name+' → '+dest.name;copy.odFrom=origin.name;copy.odTo=dest.name;
    return copy;
  }
  function createOperations(cfg){
    const sim=cfg.sim,line=cfg.line,cb=cfg.callbacks||{},panel=$('#inspectionPanel'),list=$('#inspectionList');
    const done=new Set();let open=false;
    function locationName(){return line.homeDepot?line.homeDepot.name:line.odFrom+'站司机室';}
    function render(){
      if(!panel)return;
      $('#inspectionLocation').textContent=locationName();
      $('#inspectionTrain').textContent=(line.homeDepot?SIM.DEPOTS.emptyCode(sim.state.serviceId)+' 出库 · ':'')+sim.state.serviceId+' · '+SIM.FLEET.train(sim.state.trainId).short;
      $('#inspectionProgress').textContent=done.size+' / '+CHECKS.length;
      $('#inspectionBar').style.width=(done.size/CHECKS.length*100)+'%';
      list.querySelectorAll('button').forEach(b=>b.classList.toggle('checked',done.has(b.dataset.check)));
      $('#inspectionDone').disabled=done.size!==CHECKS.length;
    }
    function show(){
      if(!panel||sim.state.inspectionDone)return;
      open=true;panel.classList.remove('hidden');document.body.classList.add('inspecting');
      if(cb.onView)cb.onView('cab');render();
    }
    function hide(){open=false;if(panel)panel.classList.add('hidden');document.body.classList.remove('inspecting');}
    if(list){
      list.innerHTML=CHECKS.map((c,i)=>'<button type="button" data-check="'+c[0]+'"><i>'+String(i+1).padStart(2,'0')+'</i><span><b>'+c[1]+'</b><small>'+c[2]+'</small></span><em>点击确认</em></button>').join('');
      list.addEventListener('click',e=>{
        const b=e.target.closest('button[data-check]');if(!b||done.has(b.dataset.check))return;
        done.add(b.dataset.check);b.classList.add('just-checked');setTimeout(()=>b.classList.remove('just-checked'),420);
        if(cb.onPulse)cb.onPulse(b.dataset.check);render();
      });
    }
    const finish=$('#inspectionDone');if(finish)finish.addEventListener('click',()=>{
      if(done.size!==CHECKS.length)return;
      sim.command('inspectionComplete');hide();
    });
    sim.on('inspectionRequired',()=>show());
    sim.on('reset',()=>{done.clear();show();});
    return{show,hide,render,isOpen:()=>open};
  }
  SIM.OPERATIONS={prepareLine,createOperations,CHECKS};
})(window);
