/* 分步值乘计划：全路网最短径路 + 无直达时按同城车站回退匹配真实车次。 */
(function(global){
  const SIM=global.SIM=global.SIM||{};
  const SAME_CITY={
    '北京':['北京南','北京','北京西','北京朝阳','北京大兴','北京北','北京丰台'],
    '上海':['上海虹桥','上海','上海南','上海松江','上海西'],
    '广州':['广州南','广州白云','广州','广州北'],
    '深圳':['深圳北','深圳','深圳东','深圳坪山','福田'],
    '杭州':['杭州东','杭州西','杭州','杭州南'],
    '南京':['南京南','南京'],
    '成都':['成都东','成都西','成都南','成都'],
    '重庆':['重庆北','重庆西','重庆'],
    '武汉':['武汉','汉口','武昌'],
    '西安':['西安北','西安'],
    '郑州':['郑州东','郑州'],
    '长沙':['长沙南','长沙'],
    '天津':['天津南','天津西','天津'],
    '济南':['济南西','济南','济南东'],
    '青岛':['青岛北','青岛'],
    '沈阳':['沈阳北','沈阳','沈阳南'],
    '大连':['大连北','大连'],
    '哈尔滨':['哈尔滨西','哈尔滨'],
    '香港':['香港西九龙']
  };
  function cityOf(name){
    for(const city in SAME_CITY)if(SAME_CITY[city].indexOf(name)>=0)return city;
    return '';
  }
  function makeJourney(from,to,vias,opt){
    const H=SIM.HUB,o=Object.assign({distanceOnly:true},opt||{}),via=(vias||[]).slice(0,5);
    if(!via.length) return H.makeRoute(from,to,o);
    const keys=[from].concat(via,[to]),names=[];
    for(let i=0;i<keys.length;i++){
      const p=H.parseKey(keys[i]); if(!p)return{error:'第 '+(i+1)+' 个站点无效'};
      if(names.length&&names[names.length-1]===p.name)return{error:'相邻停车站不能相同'};
      names.push(p.name);
    }
    let chain=[];
    for(let i=0;i<names.length-1;i++){
      const part=H.shortestPath(names[i],names[i+1],o.via||null,true);
      if(!part||!part.length)return{error:names[i]+' → '+names[i+1]+' 没有可用径路'};
      chain=chain.concat(part);
    }
    const steps=H.chainToSteps(chain),line=H.compose(steps,{note:'指定停车站最短径路'});
    if(!line.stations.length)return{error:'最短径路拼接失败'};
    const used=line.usedLines.map(id=>(SIM.LINES[id]||{}).name).filter(Boolean);
    line.name=used.filter((v,i,a)=>a.indexOf(v)===i).join(' · ')||'跨线径路';
    line.odFromKey=from;line.odToKey=to;line.requiredStops=names.slice(1,-1);
    line.routeNote=steps.map(s=>s.from+'→'+s.to).join(' | ');
    return{line,note:'经 '+names.join(' → ')+' · '+line.totalKm.toFixed(1)+' km'};
  }
  function keyForStation(name){
    const list=(SIM.STATION_PACK&&SIM.STATION_PACK.stations)?SIM.STATION_PACK.stations():[];
    for(let i=0;i<list.length;i++)if(list[i].name===name)return SIM.HUB.key(list[i].lineId,name);
    return '';
  }
  function hasUsableService(r,viaKeys){
    if(!r||r.error||!r.line)return false;
    const via=(viaKeys||[]).map(k=>{const p=SIM.HUB.parseKey(k);return p&&p.name;}).filter(Boolean);
    const list=SIM.FLEET.matchServices(r.line,{limit:2000});
    return list.some(sv=>via.every(n=>(sv.stops||[]).indexOf(n)>=0));
  }
  function withCityFallback(from,to,vias,opt,base){
    const H=SIM.HUB,pf=H.parseKey(from),pt=H.parseKey(to);
    if(!pf||!pt)return base;
    const cf=cityOf(pf.name),ct=cityOf(pt.name);
    if(!cf&&!ct)return base;
    const af=(SAME_CITY[cf]||[]).filter(n=>n!==pf.name).map(keyForStation).filter(Boolean);
    const at=(SAME_CITY[ct]||[]).filter(n=>n!==pt.name).map(keyForStation).filter(Boolean);
    const tries=[];
    af.forEach(k=>tries.push([k,to]));
    at.forEach(k=>tries.push([from,k]));
    af.forEach(kf=>at.forEach(kt=>tries.push([kf,kt])));
    for(let i=0;i<tries.length;i++){
      const r=makeJourney(tries[i][0],tries[i][1],vias,opt);
      if(!hasUsableService(r,vias))continue;
      const ef=H.parseKey(tries[i][0]),et=H.parseKey(tries[i][1]);
      const fallback={
        requestedFrom:pf.name,requestedTo:pt.name,
        selectedFrom:ef.name,selectedTo:et.name,
        fromKey:tries[i][0],toKey:tries[i][1],
        note:'所选“'+pf.name+'→'+pt.name+'”无直达车，同城站改用“'+ef.name+'→'+et.name+'”'
      };
      r.cityFallback=fallback;
      r.line.cityFallback=fallback;
      r.line.odFrom=ef.name;r.line.odTo=et.name;
      r.line.odFromKey=tries[i][0];r.line.odToKey=tries[i][1];
      r.line.sub=ef.name+' → '+et.name;
      r.note=(r.note||'')+' · '+fallback.note;
      return r;
    }
    return base;
  }
  function plan(from,to,vias,opt){
    const ids=Object.keys(SIM.LINES||{}).filter(id=>SIM.lineHasData&&SIM.lineHasData(id));
    return Promise.all(ids.map(id=>SIM.loadLineData(id))).then(()=>{
      return SIM.ensureTrainDb().then(()=>{
        const r=makeJourney(from,to,vias,opt);
        if(r.error||hasUsableService(r,vias))return r;
        return withCityFallback(from,to,vias,opt,r);
      });
    });
  }
  SIM.JOURNEY={plan,makeJourney,SAME_CITY};
})(window);
