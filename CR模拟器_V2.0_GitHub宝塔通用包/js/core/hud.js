/* ==========================================================================
 * hud.js — 统一界面层（唯一的 HUD 实现，三段共用，线路无关）
 * --------------------------------------------------------------------------
 * 设计系统：深蓝玻璃面板 + 金色（线路强调）+ 青色（实时数据）+ 红色告警；
 * 所有面板、按钮、按键提示、线路图、三视角与到站播报由本文件生成，
 * 换线路时只调 setLine() 重建线路图 / 选择器，其余布局保持不变。
 * ========================================================================== */
(function (global) {
  const SIM = global.SIM = global.SIM || {};
  const $ = s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
  /* $$ 带作用域：$$in('button', root) 只在 root 内查找。
     早期写成 $$('button', seg) 时第二参被忽略，退化成「全页面所有 button」，
     导致点击任一按钮都触发所有分段控件的回调。 */
  const $$in=(sel,root)=>Array.from((root||document).querySelectorAll(sel));
  const pad=(n,l)=>String(n).padStart(l||2,'0');

  const VIEWS = [
    { key:'poster', name:'默认车外', group:'车外', code:'CAM 01 · EXTERIOR' },
    { key:'cab', name:'驾驶室', group:'车内', code:'CAM 02 · DRIVER CAB' },
    { key:'aerial', name:'俯视', group:'车外', code:'CAM 03 · OVERHEAD' }
  ];
  const PIP_DEFS = [];

  SIM.createHUD = function(cfg){
    const sim=cfg.sim, cb=cfg.callbacks||{};
    let line=sim.line, snap=sim.snapshot();
    const el={
      lineName:$('#lineName'), lineSub:$('#lineSub'), lineCode:$('#lineCode'),
      trainNo:$('#trainNo'), trainType:$('#trainType'),
      clock:$('#clock'), timeName:$('#timeName'), fps:$('#fps'),
      speed:$('#speedVal'), gauge:$('#gaugeFill'), limit:$('#speedLimit'),
      throttleBar:$('#throttleBar'), brakeBar:$('#brakeBar'),
      throttleVal:$('#throttleVal'), brakeVal:$('#brakeVal'),
      grid:$('#dataGrid'), progressPct:$('#progressPct'), rpFill:$('#rpFill'),
      rpTrain:$('#rpTrain'), rpLabels:$('#rpLabels'), rpStops:$('#rpStops'),
      mapSvg:$('#mapSvg'), mapWrap:$('#mapWrap'), mapTitle:$('#mapTitle'),
      metroList:$('#metroList'), metroFollow:$('#metroFollow'), metroDist:$('#metroDist'), metroTotal:$('#metroTotal'), metroPct:$('#metroPct'),
      segName:$('#segName'), biomeName:$('#biomeName'), specInfo:$('#specInfo'),
      viewTabs:$('#viewTabs'), dock:$('#dock'),
      pipLayer:$('#pipLayer'), corner:$('#cornerLabel'), camLabel:$('#mainCamLabel'),
      banner:$('#banner'), bannerText:$('#bannerText'), bannerSub:$('#bannerSub'),
      lineSelect:$('#lineSelect'), startBtn:$('#startBtn'), pauseBtn:$('#pauseBtn'),
      throttleInput:$('#throttle'), brakeInput:$('#brake'),
      throttleLabel:$('#throttleLabel'), brakeLabel:$('#brakeLabel'),
      timeBtn:$('#timeBtn'), monitorBtn:$('#monitorBtn'),
      hudBtn:$('#hudBtn'), fogInput:$('#fog'), qualityBtn:$('#qualityBtn'),
      refBtn:$('#refBtn'), helpBtn:$('#helpBtn'), fullBtn:$('#fullBtn'),
      /* v3 交互层 */
      setupPanel:$('#setupPanel'), setupClose:$('#setupClose'), setupGo:$('#setupGo'),
      setupNote:$('#setupNote'), settingsBtn:$('#settingsBtn'),
      dirSeg:$('#dirSeg'), timeSeg:$('#timeSeg'), qualitySeg:$('#qualitySeg'), viaSeg:$('#viaSeg'),
      monitorSeg:$('#monitorSeg'), oppositeSeg:$('#oppositeSeg'), refSeg:$('#refSeg'),
      viewSelect:$('#viewSelect'), weatherSelect:$('#weatherSelect'), fogLabel:$('#fogLabel'),
      orb:$('#orb'), orbSpeed:$('#orbSpeed'), orbState:$('#orbState'), orbCore:$('.orb-core'),
      orbAccel:$('#orbAccel'), orbCruise:$('#orbCruise'), orbBrake:$('#orbBrake'), orbPause:$('#orbPause'),
      ssSpeed:$('#ssSpeed'), ssWeather:$('#ssWeather'), ssLimit:$('#ssLimit'),
      ssSignal:$('#ssSignal'), ssToNext:$('#ssToNext'), ssRemain:$('#ssRemain'),
      hud:$('#hud'), loading:$('#loading'), fatal:$('#fatal'),
      narr:$('#narration'), narrTitle:$('#narrTitle'), narrText:$('#narrText'),
      narrFill:$('#narrFill'), narrSkip:$('#narrSkip'),
      cineBtn:$('#cineBtn'),
      serviceSelect:$('#serviceSelect'), trainSelect:$('#trainSelect'),
      fromSelect:$('#fromSelect'), toSelect:$('#toSelect'), routePreview:$('#routePreview'),
      fromInput:$('#fromInput'), toInput:$('#toInput'),
      fromValue:$('#fromValue'), toValue:$('#toValue'),
      fromMenu:$('#fromMenu'), toMenu:$('#toMenu'),
      fromPick:$('#fromPick'), toPick:$('#toPick'),
      fromClear:$('#fromClear'), toClear:$('#toClear'), setupHint:$('#setupHint'),
      wxChip:$('#wxChip'), vioChip:$('#vioChip'),
      sigCode:$('#sigCode'), sigText:$('#sigText'), sigLimit:$('#sigLimit'),
      sigAtp:$('#sigAtp'), sigAtpSeg:$('#sigAtpSeg'), sigGuide:$('#sigGuide'), sigCross:$('#sigCross'),
      sigZone:$('#sigZone'), sigWeather:$('#sigWeather'), sigHeadway:$('#sigHeadway'), sigTemp:$('#sigTemp'),
      junctionInfo:$('#junctionInfo'),
      sigLamps:$$('.sp-lamps i'),
      weatherBtn:$('#weatherBtn'), oppositeBtn:$('#oppositeBtn'),
      alertBox:$('#alertBox'), alertTitle:$('#alertTitle'), alertSub:$('#alertSub'),
      alertCount:$('#alertCount'), gameOver:$('#gameOver'), goLog:$('#goLog'),
      goReason:$('#goReason'), goRestart:$('#goRestart')
    };

    /* ---------- 静态区块生成 ---------- */
    function buildGrid(){
      const labels=[
        ['runState','运行状态'],['accVal','加速度'],['distVal','已运行里程'],['elapsed','运行时间'],
        ['nextStation','下一站'],['toNext','距到站'],['signalVal','信号 / 闭塞'],['doorVal','车门'],
        ['catenary','接触网'],['gpsVal','当前坐标'],['segmentVal','当前区段'],['terrainVal','沿线地貌'],
        ['platVal','停靠站台'],
        ['scaleVal','运行速度'],['camVal','当前机位']
      ];
      el.grid.innerHTML=labels.map(l=>'<div class="data-cell"><span>'+l[1]+'</span><b id="'+l[0]+'">--</b></div>').join('');
    }
    function buildViewTabs(){
      const groups=['车外','车内'];
      el.viewTabs.innerHTML=groups.map(g=>{
        const btns=VIEWS.filter(v=>v.group===g).map(v=>
          '<button data-view="'+v.key+'" data-key="'+(VIEWS.indexOf(v)+1)+'">'+
          '<i>'+(VIEWS.indexOf(v)+1)+'</i>'+v.name+'</button>').join('');
        return '<div class="tab-group"><span class="group-tag">'+g+'</span>'+btns+'</div>';
      }).join('');
      $$('#viewTabs button').forEach(b=>b.addEventListener('click',()=>{
        cb.onView && cb.onView(b.dataset.view);
      }));
    }
    function buildPIP(){
      el.pipLayer.innerHTML=PIP_DEFS.map((d,i)=>
        '<div class="pip" data-view="'+d.view+'">'+
        '<div class="pip-corner tl"></div><div class="pip-corner br"></div>'+
        '<div class="pip-osd"><div class="osd-top"><span class="cam-id">'+d.id+' '+d.name+'</span>'+
        '<span class="rec-dot"><i></i> LIVE</span></div>'+
        '<div class="osd-bottom"><span id="pipTime'+i+'">--:--:--</span><span>1080P · '+d.id+'</span></div></div></div>').join('');
      $$('.pip').forEach(p=>p.addEventListener('click',()=>cb.onView&&cb.onView(p.dataset.view)));
    }
    function buildLineSelector(){
      /* V2：不再提供「线路」下拉，线路由始发终到自动分配。
         元素保留为可选（旧版 HTML / 外部嵌入时仍可用）。 */
      if(!el.lineSelect) return;
      const lines=SIM.listLines();
      /* 懒加载下：数据文件尚未注入的线路槽位 enabled=false，
         但只要有数据文件就算「可选」，切换时由 app 重新加载该线路。 */
      const hasData=id=>SIM.lineHasData(id)||(SIM.LINES[id]&&SIM.LINES[id].enabled);
      el.lineSelect.innerHTML=lines.map(l=>{
        const ok=hasData(l.id);
        return '<option value="'+l.id+'"'+(l.id===line.id?' selected':'')+(ok?'':' disabled')+'>'+
        l.name+(ok?'':' · 数据接入中')+'</option>';
      }).join('');
      el.lineSelect.onchange=e=>{ if(cb.onLineChange) cb.onLineChange(e.target.value); };
    }
    /* ---------- 车次与车型 ----------
     * 车型下拉按「350 / 310 / 250 / 动卧」四组分开，本线不准入的车型
     * 仍然列出但置灰，并在 title 里写明原因 —— 分级规则在 UI 上直接可读。
     * 车次会改变 CRH2C 这类「区间限行」车型的可选性，所以换车次后重算一次。
     */
    function buildTrainSelector(){
      const F=SIM.FLEET;
      if(!F||!el.trainSelect) return;
      const cur=sim.state.trainId;
      if(F.classGroups){
        const groups=F.classGroups(line, sim.state.serviceId);
        el.trainSelect.innerHTML=groups.map(g=>{
          const opts=g.trains.map(t=>{
            /* 选型提示：本线不准入 → 写原因；可上 → 写真实配属路局（emu.pasearch 数据） */
            const bur=F.bureaus?F.bureaus(t.id):[];
            const burTxt=bur.length?('配属 '+bur.map(b=>b[0]+' '+b[1]).join(' / ')):'';
            const tip=t.ok?burTxt:(t.reason+(burTxt?' · '+burTxt:''));
            return '<option value="'+t.id+'"'+(t.ok?'':' disabled')+
              (tip?' title="'+tip+'"':'')+'>'+
              t.name+' · ATP '+t.train.atp+(t.ok?'':' · 本线不准入')+'</option>';
          }).join('');
          return '<optgroup label="'+g.name+'">'+opts+'</optgroup>';
        }).join('');
        /* 当前车型若被禁用（例如换到了不准入的线路/车次），
         * 用该组第一辆可选车型占位，避免下拉框显示成空白。 */
        const all=groups.reduce((a,g)=>a.concat(g.trains),[]);
        const curOk=all.some(t=>t.id===cur&&t.ok);
        if(!curOk){
          const first=all.find(t=>t.ok);
          if(first&&F.trainRaw(first.id)) el.trainSelect.value=first.id;
        } else {
          el.trainSelect.value=cur;
        }
      } else {
        el.trainSelect.innerHTML=F.TRAINS.map(v=>
          '<option value="'+v.id+'">'+v.name+' · ATP '+v.atp+'</option>').join('');
        el.trainSelect.value=cur;
      }
      el.trainSelect.onchange=e=>cb.onTrain&&cb.onTrain(e.target.value);
    }
    let setupServicePick = null;
    function buildServiceSelector(){
      const F=SIM.FLEET;
      if(!F) return;
      const svcs = F.servicesFor ? F.servicesFor(line) : F.SERVICES;
      el.serviceSelect.innerHTML=svcs.map(v=>
        '<option value="'+v.id+'" title="'+(v.note||'').replace(/"/g,'&quot;')+'">'+
        (v.auto?'★ ':'')+v.id+' · '+v.name+
        (v.match?(' · '+v.match.score+' 分'+(v.match.approximate?' · 近似':'')):'')+
        '</option>').join('');
      el.serviceSelect.value=sim.state.serviceId;
      el.serviceSelect.onchange=e=>{
        if(setupServicePick && el.setupPanel && el.setupPanel.classList.contains('on')){
          setupServicePick(e.target.value);return;
        }
        if(cb.onService) cb.onService(e.target.value);
        buildTrainSelector();
        /* 车次一换，停站着色必须立刻重算（暂停时 renderMetro 不跑，不能只靠它） */
        markMetroStops(true);
      };
      buildTrainSelector();
    }
    /* ---------- 发车前设置：机位与天气选项 ---------- */
    /* ---------- 始发 / 终到（跨线径路入口） ----------
     * 数据源 = HUB.stations()：全部已接入线路的办客站，按线路分组。
     * 选完两端立刻在预览条里算一次径路（里程 / 站数 / 限速 / 是否限 CRH2A），
     * 真正切换要等「确认发车」，避免每改一个下拉就整页重载。 */
    function odEnds(){
      const H = SIM.HUB;
      if (H && H.odEnds) return H.odEnds(line);
      const serve = line.stations.filter(s => s.kind !== 'yard' && s.noService !== true);
      return { from: H ? H.key(line.id, serve[0].name) : '', to: H ? H.key(line.id, serve[serve.length - 1].name) : '' };
    }
    /* ---------- 始发 / 终到：搜索式选择器（全路网 500 站） ----------
     * 21 条线路、500 个办客站，optgroup 下拉已经不可用，改成「输入即筛选」。
     * 匹配：站名子串 / 线路名子串；前缀命中优先、枢纽站加权（见 station_pack.find）。
     * 选中后 input 只显示站名（不带 K 里程，跨线时里程会让人误解），
     * 真实值 lineId@站名 藏在 hidden 里。 */
    const OD = { from: '', to: '', active: -1 };

    /* 同名站在多条线上会重复出现（上海虹桥 ×4、北京 ×3…），合并成一条，
       lineId 取等级最高的那条线（350 干线优先），同线区间判定才不容易跑偏。 */
    function odCollapse(raw) {
      const m = new Map(), out = [];
      raw.forEach(s => {
        const k = s.node || s.name, e = m.get(k);
        if (!e) {
          const it = {
            node: k, name: s.node || s.name, key: SIM.HUB.key(s.lineId, s.name),
            lines: [s.lineName], lineId: s.lineId, km: s.km, hub: !!s.hub, rank: s.rank || 0
          };
          m.set(k, it); out.push(it);
        } else {
          if (e.lines.indexOf(s.lineName) < 0) e.lines.push(s.lineName);
          if ((s.rank || 0) > e.rank) {
            e.rank = s.rank || 0; e.lineId = s.lineId;
            e.key = SIM.HUB.key(s.lineId, s.name);
          }
          e.hub = e.hub || !!s.hub;
        }
      });
      return out;
    }

    /* 直接按 id 现查节点：hud 的 el 快照在面板重绘后会指向旧节点，
     * 搜索框这种高频交互不做快照，避免「事件绑上了但永远不触发」。 */
    const odDom = side => ({
      input: document.getElementById(side === 'from' ? 'fromInput' : 'toInput'),
      menu: document.getElementById(side === 'from' ? 'fromMenu' : 'toMenu'),
      pick: document.getElementById(side === 'from' ? 'fromPick' : 'toPick'),
      clear: document.getElementById(side === 'from' ? 'fromClear' : 'toClear'),
      hidden: document.getElementById(side === 'from' ? 'fromValue' : 'toValue')
    });
    const odSideOf = t => (t && t.id === 'fromInput') ? 'from' : ((t && t.id === 'toInput') ? 'to' : null);

    function odRender(side, kw) {
      const d = odDom(side);
      if (!d.menu) return;
      const P = SIM.STATION_PACK;
      if (!P || !SIM.HUB) {
        d.menu.innerHTML = '<div class="od-empty">站点数据尚未载入…</div>';
        d.menu.hidden = false; return;
      }
      const all = P.stations();
      const list = kw ? odCollapse(P.find(kw, 90)) : odCollapse(all.filter(s => s.hub)).slice(0, 60);
      OD.active = -1;
      if (!list.length) {
        d.menu.innerHTML = '<div class="od-empty">没找到「' + kw + '」。可只输站名前两个字，或直接输线路名（京广 / 沪昆 / 沿海 / 青太）。</div>';
      } else {
        d.menu.innerHTML =
          (kw ? '' : '<div class="od-sec">枢纽换乘站 · 输入可检索全路网 ' + all.length + ' 站</div>') +
          list.map(it =>
            '<div class="od-item" data-k="' + it.key + '" title="' + it.lines.join(' / ') + '">' +
            '<span class="od-nm">' + it.name + '</span>' +
            (it.hub ? '<span class="od-hub">枢纽</span>' : '') +
            '<span class="od-ln">' + it.lines.slice(0, 2).join(' / ') + '</span></div>'
          ).join('');
      }
      d.menu.hidden = false;
      if (d.pick) d.pick.classList.add('open');
    }

    function odClose(side) {
      const d = odDom(side);
      if (d.menu) d.menu.hidden = true;
      if (d.pick) d.pick.classList.remove('open');
      OD.active = -1;
    }

    function odApply(side, key, silent) {
      const p = SIM.HUB.parseKey(key);
      if (!p) return;
      const d = odDom(side);
      if (d.hidden) d.hidden.value = key;
      if (d.input) d.input.value = (SIM.HUB.norm ? SIM.HUB.norm(p.name) : p.name);
      if (d.pick) d.pick.classList.add('filled');
      OD[side] = key;
      odClose(side);
      if (!silent) updateRoutePreview();
    }

    /* 清掉「已选中」状态。keepText=true 时保留输入框文字（用户正在改输入，
     * 把文字抹掉会让人以为输入没生效）。 */
    function odEmpty(side, keepText) {
      const d = odDom(side);
      OD[side] = '';
      if (d.hidden) d.hidden.value = '';
      if (d.input && !keepText) d.input.value = '';
      if (d.pick) d.pick.classList.remove('filled');
    }

    /* 事件全部委托到 document，只绑一次：面板重绘 / 多次 openSetup 都不会失效。 */
    function buildOdPickers() {
      if (!SIM.HUB || !document.getElementById('fromInput')) return;
      if (!buildOdPickers.bound) {
        buildOdPickers.bound = 1;

        document.addEventListener('focusin', e => {
          const s = odSideOf(e.target); if (!s) return;
          try { e.target.select(); } catch (err) { }
          odRender(s, OD[s] ? '' : e.target.value.trim());
        });

        document.addEventListener('input', e => {
          const s = odSideOf(e.target); if (!s) return;
          const v = e.target.value.trim();
          const cur = OD[s] ? SIM.HUB.parseKey(OD[s]) : null;
          if (!cur || cur.name !== v) odEmpty(s, true);
          odRender(s, v);
          updateRoutePreview();
        });

        document.addEventListener('keydown', e => {
          const s = odSideOf(e.target); if (!s) return;
          const menu = odDom(s).menu;
          const items = menu ? $$('#' + menu.id + ' .od-item') : [];
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            if (!menu || menu.hidden) { odRender(s, e.target.value.trim()); return; }
            if (!items.length) return;
            OD.active = OD.active < 0 ? 0 : OD.active + (e.key === 'ArrowDown' ? 1 : -1);
            if (OD.active < 0) OD.active = items.length - 1;
            if (OD.active >= items.length) OD.active = 0;
            items.forEach((n, i) => n.classList.toggle('on', i === OD.active));
            if (items[OD.active]) items[OD.active].scrollIntoView({ block: 'nearest' });
            return;
          }
          if (e.key === 'Enter') {
            e.preventDefault();
            const it = items[OD.active] || items[0];
            if (it) odApply(s, it.getAttribute('data-k'));
            return;
          }
          if (e.key === 'Escape') { odClose(s); e.target.blur(); }
        });

        document.addEventListener('mousedown', e => {
          const it = e.target && e.target.closest ? e.target.closest('.od-item') : null;
          if (it) {
            const menu = it.closest('.od-menu');
            const s = menu && menu.id === 'fromMenu' ? 'from' : (menu && menu.id === 'toMenu' ? 'to' : null);
            if (!s) return;
            e.preventDefault();
            odApply(s, it.getAttribute('data-k'));
            return;
          }
          const cl = e.target && e.target.closest ? e.target.closest('.od-clear') : null;
          if (cl) {
            const s = cl.id === 'fromClear' ? 'from' : (cl.id === 'toClear' ? 'to' : null);
            if (!s) return;
            e.preventDefault();
            odEmpty(s); odClose(s); updateRoutePreview();
          }
        });

        document.addEventListener('focusout', e => {
          const s = odSideOf(e.target); if (!s) return;
          setTimeout(() => odClose(s), 180);
        });
      }

      const ends = odEnds();
      if (ends.from) odApply('from', ends.from, true);
      if (ends.to) odApply('to', ends.to, true);
      updateRoutePreview();
    }

    const journeyUI={ plan:null, options:[], via:[], tier:'express', slot:'morning', busy:false, initialized:false };
    function renderPickedService(svc){
      if(!svc)return;
      $('#matchedService').textContent=svc.id+' · '+svc.tier+' · '+svc.slotName+' '+svc.slotRange;
      $('#matchedStops').textContent='真实时刻 '+svc.depart+' 开 → '+svc.arrive+' 到 · '+svc.stops.join(' → ');
      if(el.serviceSelect && el.serviceSelect.value!==svc.id)el.serviceSelect.value=svc.id;
    }
    setupServicePick = function(id){
      const svc=(journeyUI.options||[]).find(x=>x.id===id);
      if(!svc||!journeyUI.plan)return;
      journeyUI.plan.service=svc;
      renderPickedService(svc);
    };
    function routeSignature(){
      const f=$('#fromValue').value,t=$('#toValue').value;
      return f+'>'+journeyUI.via.join(',')+'>'+t;
    }
    function updateRoutePreview(){
      journeyUI.plan=null;journeyUI.options=[];
      $('#serviceStep').classList.add('locked');
      $('#routeStep').classList.remove('confirmed');
      el.setupGo.disabled=true;el.setupGo.textContent='先确定径路';
      $('#matchedService').textContent='等待确定径路';
      $('#matchedStops').textContent='第二步按车次类型与出发时段从 12306 时刻库自动匹配';
      el.routePreview.className='setup-route';
      el.routePreview.textContent='站点已变更，请点击“确定径路”重新计算实际里程最短路径。';
      if(el.serviceSelect){el.serviceSelect.innerHTML='<option value="">无</option>';el.serviceSelect.disabled=true;}
    }
    function renderViaStops(){
      $('#viaStops').innerHTML=journeyUI.via.map((k,i)=>{
        const p=SIM.HUB.parseKey(k);
        return '<span class="via-stop"><i>'+(i+1)+'</i>'+p.name+'<button type="button" data-remove-stop="'+i+'" aria-label="删除">×</button></span>';
      }).join('');
      $('#stopCount').textContent=journeyUI.via.length+' / 5';
    }
    function matchTier(){
      if(!journeyUI.plan)return;
      const r=SIM.FLEET.matchService(journeyUI.plan.line,journeyUI.tier,{
        via:journeyUI.via.map(k=>SIM.HUB.parseKey(k).name),slot:journeyUI.slot
      });
      if(r.error || !r.options || !r.options.length){
        journeyUI.plan.service=null;journeyUI.options=[];
        el.setupGo.disabled=true;el.setupGo.textContent='当前条件下无可用车次';
        $('#matchedService').textContent='无';
        $('#matchedStops').textContent=r.error||'当前条件下没有符合条件的真实车次。';
        if(el.serviceSelect){el.serviceSelect.innerHTML='<option value="">无</option>';el.serviceSelect.disabled=true;}
        return;
      }
      journeyUI.options=r.options.slice();
      el.serviceSelect.disabled=false;
      el.serviceSelect.innerHTML=r.options.map(sv=>
        '<option value="'+sv.id+'" title="'+(sv.note||'').replace(/"/g,'&quot;')+'">'+
        sv.id+' · '+sv.depart+'开 → '+sv.arrive+'到 · '+sv.stops.length+'站</option>').join('');
      el.serviceSelect.value=r.options[0].id;
      journeyUI.plan.service=r.options[0];
      renderPickedService(r.options[0]);
      el.setupGo.disabled=false;el.setupGo.textContent='确认任务 · 进入车前检查';
    }
    function buildJourneySetup(){
      const select=$('#viaSelect');
      if(!journeyUI.initialized){
        journeyUI.initialized=true;
        journeyUI.via=(new URL(location.href)).searchParams.getAll('stop').filter(k=>SIM.HUB.parseKey(k)).slice(0,5);
        const tier=(new URL(location.href)).searchParams.get('tier');
        if(['express','semi','local'].includes(tier))journeyUI.tier=tier;
        journeyUI.slot=SIM.FLEET.normalizeSlot((new URL(location.href)).searchParams.get('slot'));
      }
      const seen=new Set();
      const opts=SIM.STATION_PACK.stations().filter(s=>{if(seen.has(s.name))return false;seen.add(s.name);return true;})
        .sort((a,b)=>a.name.localeCompare(b.name,'zh-CN'));
      select.innerHTML='<option value="">选择沿途停车站…</option>'+opts.map(s=>'<option value="'+SIM.HUB.key(s.lineId,s.name)+'">'+s.name+'</option>').join('');
      $('#tierSeg').querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.tier===journeyUI.tier));
      $('#departSeg').querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.slot===journeyUI.slot));
      const db=SIM.TRAIN_DB;
      if($('#dbCoverage')&&db&&db.list){
        $('#dbCoverage').textContent='12306 '+db.snap+' 已内嵌 '+db.total+' 车次：'+db.ok+
          ' 条完整时刻 / '+db.failed+' 条暂无时刻 · '+db.stops+' 条停站记录';
      }
      renderViaStops();
    }

    function buildSetupOptions(){
      if(el.viewSelect){
        el.viewSelect.innerHTML=VIEWS.map(v=>
          '<option value="'+v.key+'">'+v.name+' · '+v.code.split('·')[1].trim()+'</option>').join('');
        el.viewSelect.value=sim.state.view||'poster';
      }
      const F=SIM.FLEET;
      if(el.weatherSelect && F){
        const ids=F.weatherPool?F.weatherPool(line):F.WEATHER.map(w=>w.id);
        el.weatherSelect.innerHTML=ids.map(id=>{
          const w=F.weather(id);
          return '<option value="'+id+'"'+(id===sim.state.weather?' selected':'')+'>'+
            w.name+(w.limit?(' · 限速 '+w.limit):'')+'</option>';
        }).join('');
      }
      buildOdPickers();buildJourneySetup();
    }
    /* ---------- 线路图滚动跟随 ----------
     * 原来 renderMetro 每帧把列表拽回「当前站居中」，用户想看后面的站根本滚不住。
     * 现在：滚轮 / 触摸 / 拖滚动条 = 暂停跟随，并弹出「回到当前站」胶囊；
     * 点胶囊或点任意站名即恢复。 */
    let metroFollow = true, metroProg = false, metroProgTimer = 0;
    const metroBox = () => document.getElementById('metroList');
    const metroBtn = () => document.getElementById('metroFollow');

    function metroPause(){
      if(!metroFollow) return;
      metroFollow = false;
      const b = metroBtn(); if(b) b.hidden = false;
    }
    function metroResume(scroll){
      metroFollow = true;
      const b = metroBtn(); if(b) b.hidden = true;
      if(scroll) metroCenter();
    }
    /* 程序滚动：设个短标记，避免被 scroll 监听当成「用户操作」而暂停跟随 */
    function metroScrollTo(box, top){
      metroProg = true;
      box.scrollTop = top;
      clearTimeout(metroProgTimer);
      metroProgTimer = setTimeout(() => { metroProg = false; }, 150);
    }
    function metroCenter(){
      const box = metroBox(); if(!box) return;
      const nodes = box.children; if(!nodes.length) return;
      let cur = 0;
      for(let i=0;i<nodes.length;i++){ if(nodes[i].classList.contains('cur')){ cur = i; break; } }
      const base = nodes[0] ? nodes[0].offsetTop : 0;
      const h = nodes[cur].offsetHeight || 0;
      metroScrollTo(box, Math.max(0, nodes[cur].offsetTop - base - box.clientHeight/2 + h/2));
    }

    /* ---------- 停站 / 通过 着色 ----------
     * 颜色只表示「当前车次停不停」：停站金，通过白。
     * 车次切换后要重算，所以用 key 缓存（车次 id + 线路 + 站数）。 */
    let metroStopKey = '';
    function markMetroStops(force){
      const box = metroBox();
      if(!box) return;
      const sid = sim.state.serviceId;
      const key = line.id + '|' + sid + '|' + box.children.length;
      if(!force && key === metroStopKey) return;
      metroStopKey = key;
      let stops = [];
      try {
        const F = SIM.FLEET;
        const svc = F && F.service ? F.service(sid, line) : null;
        stops = (svc && svc.stops) || [];
      } catch(e) { stops = []; }
      const set = Object.create(null);
      stops.forEach(n => { set[n] = 1; });
      const hasInfo = stops.length > 0;
      Array.prototype.forEach.call(box.children, g=>{
        const el2 = g.querySelector('.m-name');
        const nm = el2 ? el2.textContent : '';
        const isStop = hasInfo ? !!set[nm] : true;   /* 没有停站表时按「全停」显示 */
        g.classList.toggle('stop', isStop);
        g.classList.toggle('pass', !isStop);
      });
    }

    /* ---------- 地铁式线路显示屏：全部车站 + 已运行距离 ---------- */
    function buildMetro(){
      const st=line.stations;
      const box=metroBox();
      if(!box) return;
      box.innerHTML=st.map((s,i)=>{
        const big=s.kind==='hub'||s.kind==='terminal'||s.kind==='major'||s.kind==='under';
        return '<div class="mst'+(big?' hub':'')+'" data-idx="'+i+'" data-km="'+s.km+'">'+
          '<i class="m-dot"></i>'+
          '<span class="m-name">'+s.name+'</span>'+
          '<span class="m-km">K'+s.km+'</span></div>';
      }).join('');
      Array.prototype.forEach.call(box.children, g=>{
        g.addEventListener('click',()=>{
          if(cb.onJump) cb.onJump(Number(g.dataset.km));
          metroResume(false);            /* 点站 = 明确想看这站，恢复跟随 */
        });
      });
      if(el.metroTotal) el.metroTotal.textContent=line.totalKm;
      if(el.mapTitle) el.mapTitle.textContent=line.name+' · 全线 '+st.length+' 站'+
        (line.junctions && line.junctions.length?' · '+line.junctions.length+' 接口':'');

      /* 交互绑定只做一次（容器不会被重建） */
      if(!box.getAttribute('data-follow')){
        box.setAttribute('data-follow','1');
        ['wheel','touchstart'].forEach(ev=>{
          box.addEventListener(ev, ()=>metroPause(), {passive:true});
        });
        box.addEventListener('pointerdown', e=>{
          if(e.target && e.target.closest && e.target.closest('.mst')) return;  /* 点站交给 click */
          metroPause();
        });
        box.addEventListener('scroll', ()=>{ if(!metroProg) metroPause(); }, {passive:true});
        const b = metroBtn();
        if(b) b.addEventListener('click', ()=>metroResume(true));
      }
      metroResume(false);
      metroScrollTo(box, 0);
      markMetroStops(true);
    }
    /* 每一帧刷新显示屏：已过 / 当前 / 下一站 三态 + 已运行距离 */
    let metroCur=-2, metroDistTxt='';
    function renderMetro(snap){
      markMetroStops();                 /* 车次切换后自动重算停站着色 */
      const st=line.stations, km=snap.km;
      let curIdx=-1;
      for(let i=0;i<st.length;i++){ if(st[i].km<=km+.001){ curIdx=i; } else break; }
      const box=metroBox();
      const nodes=box?box.children:[];
      /* 站点高亮只在「当前站」变化时才写 DOM：原来 12.5Hz 对 60 个站各做 3 次
       * classList.toggle，等于每秒 2250 次样式重算，是中低端手机的主要卡顿源之一。 */
      if(curIdx!==metroCur || nodes.length!==st.length){
        metroCur=curIdx;
        for(let i=0;i<nodes.length;i++){
          const n=nodes[i];
          n.classList.toggle('done',i<curIdx);
          n.classList.toggle('cur',i===curIdx);
          n.classList.toggle('next',i===curIdx+1);
        }
      }
      const dt=km.toFixed(1);
      if(el.metroDist && dt!==metroDistTxt){ metroDistTxt=dt; el.metroDist.textContent=dt; }
      if(el.metroPct) el.metroPct.textContent=snap.progress.toFixed(0)+'%';
      /* 只有「跟随中」才自动居中；阈值放到 55% 可视高度，避免每帧小幅抖动 */
      if(!metroFollow || curIdx<0 || !nodes[curIdx] || !box) return;
      const base=nodes[0]?nodes[0].offsetTop:0;
      const h=nodes[curIdx].offsetHeight||0;
      const top=nodes[curIdx].offsetTop-base-box.clientHeight/2+h/2;
      if(Math.abs(box.scrollTop-top)>box.clientHeight*.55) metroScrollTo(box, Math.max(0, top));
    }

    buildGrid(); buildViewTabs(); buildPIP(); buildLineSelector(); buildServiceSelector(); buildMetro(); buildSetupOptions();

    /* ---------- 控件绑定（统一走 cb，逻辑只在 input/app 里） ---------- */
    const bind=(node,ev,fn)=>{ if(node) node.addEventListener(ev,fn); };
    bind(el.startBtn,'click',()=>cb.onCommand&&cb.onCommand('start'));
    bind($('#ebBtn'),'click',()=>cb.onCommand&&cb.onCommand('emergency'));
    bind($('#resetBtn'),'click',()=>cb.onCommand&&cb.onCommand('reset'));
    bind(el.pauseBtn,'click',()=>cb.onCommand&&cb.onCommand('pause'));
    bind(el.helpBtn,'click',()=>cb.onToggle&&cb.onToggle('helpPanel'));
    bind(el.narrSkip,'click',()=>cb.onNarrSkip&&cb.onNarrSkip());
    bind(el.fullBtn,'click',()=>cb.onFullscreen&&cb.onFullscreen());
    // 沉浸模式：发车后画面占满全屏，只留浮动控制条
    bind(el.goRestart,'click',()=>cb.onRestart&&cb.onRestart());

    /* ---------- 球形悬浮窗：加速 / 定速 / 制动 / 暂停 ----------
     * 统一用 pointerdown 立即响应 + 指针捕获：按下即生效，手指轻微滑出
     * 不会取消；鼠标 / 触摸 / 触控笔一致。键盘回车（click detail=0）走兜底。 */
    function bindOrbPress(btn, onDown, onUp){
      if(!btn) return;
      let active=null, lastDown=0;
      const down=e=>{
        if(active!==null) return;
        if(e.pointerType==='mouse' && e.button!==0) return;
        active=e.pointerId;
        lastDown=performance.now();
        if(e.cancelable) e.preventDefault();
        e.stopPropagation();
        try{ btn.setPointerCapture && btn.setPointerCapture(e.pointerId); }catch(_){}
        btn.classList.add('pressed');
        try{ if(navigator.vibrate) navigator.vibrate(8); }catch(_){}
        onDown && onDown(e);
      };
      const up=e=>{
        if(active===null) return;
        if(e && e.pointerId!==undefined && e.pointerId!==active) return;
        active=null;
        btn.classList.remove('pressed');
        onUp && onUp(e);
      };
      btn.addEventListener('pointerdown',down);
      btn.addEventListener('pointerup',up);
      btn.addEventListener('pointercancel',up);
      btn.addEventListener('lostpointercapture',up);
      btn.addEventListener('contextmenu',e=>e.preventDefault());
      btn.addEventListener('click',e=>{
        if(performance.now()-lastDown<800) return;   // 已由 pointerdown 处理过
        if(e.detail===0){ onDown && onDown(e); onUp && onUp(e); }
      });
    }
    /* 加速：按下立即给 18% 牵引并在主循环里持续加牵引，松手保持当前牵引 */
    let orbHolding=false;
    bindOrbPress(el.orbAccel,
      ()=>{ orbHolding=true; cb.onCommand&&cb.onCommand('throttle', Math.min(1, Math.max(sim.state.throttle,.18))); },
      ()=>{ orbHolding=false; });
    bindOrbPress(el.orbCruise, ()=>{
      const st=sim.state;
      if(st.gameOver) return;
      if(st.speed<1.5){
        banner('速度过低 · 无法定速','先按住「加速」把车速提起来再点定速',1800);
        return;
      }
      cb.onCommand&&cb.onCommand('cruise', st.speed);
      banner('定速巡航 '+Math.round(st.speed)+' km/h','点「≡ 定速」重新锁定当前速度',1600);
    });
    bindOrbPress(el.orbBrake, ()=>{
      if(sim.state.gameOver) return;
      cb.onCommand&&cb.onCommand('emergency');
      banner('紧急制动','最大制动已施加 · 制动按钮亮起',1500);
    });
    bindOrbPress(el.orbPause, ()=>{
      if(sim.state.gameOver) return;
      cb.onCommand&&cb.onCommand('pause');
    });

    /* ---------- 发车前设置面板 ---------- */
    bind(el.settingsBtn,'click',()=>openSetup());
    bind(el.setupClose,'click',()=>closeSetup());
    bind($('#addStop'),'click',()=>{
      const k=$('#viaSelect').value;if(!k)return;
      const p=SIM.HUB.parseKey(k),f=SIM.HUB.parseKey($('#fromValue').value),t=SIM.HUB.parseKey($('#toValue').value);
      if(journeyUI.via.length>=5){banner('最多添加 5 个停车站','请删除一个后再添加',2200);return;}
      if((f&&f.name===p.name)||(t&&t.name===p.name)){banner('停车站与端点重复','始发、终到站无需重复添加',1800);return;}
      if(journeyUI.via.includes(k)||journeyUI.via.some(v=>SIM.HUB.parseKey(v).name===p.name)){banner('该停车站已添加','请另选一站',1600);return;}
      journeyUI.via.push(k);renderViaStops();updateRoutePreview();
    });
    bind($('#viaStops'),'click',e=>{
      const b=e.target.closest('button[data-remove-stop]');if(!b)return;
      journeyUI.via.splice(+b.dataset.removeStop,1);renderViaStops();updateRoutePreview();
    });
    bind($('#routeConfirm'),'click',()=>{
      if(journeyUI.busy)return;
      const f=$('#fromValue').value,t=$('#toValue').value;
      if(!f||!t){el.routePreview.className='setup-route bad';el.routePreview.textContent='请先选择始发站和终到站。';return;}
      if(f===t){el.routePreview.className='setup-route bad';el.routePreview.textContent='始发站与终到站不能相同。';return;}
      const sig=routeSignature();journeyUI.busy=true;
      const btn=$('#routeConfirm');btn.disabled=true;btn.textContent='正在计算全路网最短径路…';
      el.routePreview.className='setup-route';el.routePreview.textContent='正在载入完整本地路网并计算，请稍候。';
      SIM.JOURNEY.plan(f,t,journeyUI.via,{distanceOnly:true}).then(r=>{
        if(sig!==routeSignature())return;
        journeyUI.busy=false;btn.disabled=false;btn.textContent='重新确定径路';
        if(r.error){el.routePreview.className='setup-route bad';el.routePreview.textContent=r.error;return;}
        journeyUI.plan=r;
        if(r.cityFallback&&r.line.odFromKey&&r.line.odToKey){
          const ef=SIM.HUB.parseKey(r.line.odFromKey),et=SIM.HUB.parseKey(r.line.odToKey);
          if(ef&&et){
            OD.from=r.line.odFromKey;OD.to=r.line.odToKey;
            $('#fromValue').value=r.line.odFromKey;$('#toValue').value=r.line.odToKey;
            $('#fromInput').value=ef.name;$('#toInput').value=et.name;
          }
        }
        const names=(r.line.requiredStops||[]);
        el.routePreview.innerHTML='<div class="rp-main">已确定实际里程最短径路 · <b>'+r.line.totalKm.toFixed(1)+' km</b></div>'+
          '<div class="rp-metric">'+r.line.name+' · '+r.line.stations.filter(s=>s.kind!=='yard').length+' 个办客站</div>'+
          (r.cityFallback?'<div class="rp-note">同城站点：'+r.cityFallback.note+'</div>':'')+
          '<div class="rp-note">径路 '+(r.line.routeNote||r.note)+(names.length?' · 必经 '+names.join('、'):'')+'</div>';
        $('#serviceStep').classList.remove('locked');$('#routeStep').classList.add('confirmed');matchTier();
      }).catch(err=>{
        journeyUI.busy=false;btn.disabled=false;btn.textContent='确定径路 · 计算最短路径';
        el.routePreview.className='setup-route bad';el.routePreview.textContent='径路计算失败：'+(err&&err.message||err);
      });
    });
    bind(el.setupGo,'click',()=>{
      if(!journeyUI.plan||!journeyUI.plan.service){updateRoutePreview();return;}
      const sel={from:$('#fromValue').value,to:$('#toValue').value,stops:journeyUI.via.slice(),tier:journeyUI.tier,slot:journeyUI.slot,service:journeyUI.plan.service.id};
      closeSetup();
      if(cb.onConfirmDepart)cb.onConfirmDepart(sel);else if(cb.onDepart)cb.onDepart();
    });
    /* 分段控件 */
    function segBind(seg,attr,fn){
      if(!seg) return;
      const btns=$$in('button',seg);
      for(const b of btns) b.addEventListener('click',()=>{
        for(const x of btns) x.classList.remove('on');
        b.classList.add('on');
        fn(b.dataset[attr],b);
      });
    }
    segBind(el.dirSeg,'dir',v=>{ if(cb.onSetupChange) cb.onSetupChange('dir',v); });
    segBind(el.timeSeg,'time',v=>{ if(cb.onSetupChange) cb.onSetupChange('time',v); });
    segBind(el.qualitySeg,'quality',v=>{ if(cb.onSetupChange) cb.onSetupChange('quality',v); });
    segBind($('#tierSeg'),'tier',v=>{journeyUI.tier=v;matchTier();});
    segBind($('#departSeg'),'slot',v=>{journeyUI.slot=SIM.FLEET.normalizeSlot(v);matchTier();});
    segBind(el.oppositeSeg,'opposite',v=>{ if(cb.onSetupChange) cb.onSetupChange('opposite',v==='on'); });
    segBind(el.refSeg,'ref',v=>{ if(cb.onSetupChange) cb.onSetupChange('ref',v==='on'); });
    bind(el.viewSelect,'change',e=>{ if(cb.onSetupChange) cb.onSetupChange('view',e.target.value); });
    bind(el.weatherSelect,'change',e=>{ if(cb.onSetupChange) cb.onSetupChange('weather',e.target.value); });
    bind(el.fogInput,'input',e=>{
      const v=+e.target.value;
      if(el.fogLabel) el.fogLabel.textContent=v+'%';
      if(cb.onFog) cb.onFog(v/100);
    });
    bind($('#refClose'),'click',()=>$('#refPanel').classList.add('hidden'));
    bind($('#helpClose'),'click',()=>$('#helpPanel').classList.add('hidden'));
    $$('.ref-tabs button').forEach(b=>b.addEventListener('click',()=>{
      $$('.ref-tabs button').forEach(x=>x.classList.remove('on'));
      b.classList.add('on'); $('#refImg').src=b.dataset.src;
    }));
    bind($('#refOpacity'),'input',e=>$('#refImg').style.opacity=+e.target.value/100);
    // 参考浮层可拖动
    (function drag(){
      const p=$('#refPanel'),head=p.querySelector('.ref-head');
      let dragging=false,ox=0,oy=0;
      head.addEventListener('mousedown',e=>{
        dragging=true; const r=p.getBoundingClientRect();
        ox=e.clientX-r.left; oy=e.clientY-r.top;
        p.style.transform='none'; p.style.left=r.left+'px'; p.style.top=r.top+'px';
      });
      addEventListener('mousemove',e=>{
        if(!dragging)return;
        p.style.left=(e.clientX-ox)+'px'; p.style.top=(e.clientY-oy)+'px';
      });
      addEventListener('mouseup',()=>dragging=false);
    })();

    /* ---------- 渲染 ---------- */
    let bannerTimer=null;
    function openSetup(){
      if(el.setupPanel) el.setupPanel.classList.add('on');
      if(cb.onSetupOpen) cb.onSetupOpen();
    }
    function closeSetup(){
      if(el.setupPanel) el.setupPanel.classList.remove('on');
      try{ if(document.activeElement && document.activeElement.blur) document.activeElement.blur(); }catch(_){}
    }
    function isSetupOpen(){ return !!(el.setupPanel && el.setupPanel.classList.contains('on')); }
    function fmtTime(s){ return pad(Math.floor(s/60))+':'+pad(Math.floor(s%60)); }
    let lastPct='';
    /* getElementById 结果缓存在 Map 里：每帧几十次 DOM 查询在移动端也要几毫秒 */
    const nodeCache=new Map();
    function setText(id,v){
      let n=nodeCache.get(id);
      if(n===undefined){ n=document.getElementById(id); nodeCache.set(id,n); }
      if(n && n.textContent!==v) n.textContent=v;
    }
    function render(){
      snap=sim.snapshot();
      const s=sim.state;
      const now=new Date();
      setText('clock',now.toLocaleTimeString('zh-CN',{hour12:false}));
      if(el.timeName) el.timeName.textContent=cb.getTimeName?cb.getTimeName():'晴日';
      el.speed.textContent=Math.round(snap.speed);
      el.gauge.style.width=(snap.speed/line.spec.maxSpeed*100)+'%';
      el.limit.textContent=line.spec.maxSpeed;
      el.throttleBar.style.width=(s.throttle*100)+'%';
      el.brakeBar.style.width=(s.brake*100)+'%';
      el.throttleVal.textContent=Math.round(s.throttle*100)+'%';
      el.brakeVal.textContent=Math.round(s.brake*100)+'%';
      if(el.throttleInput) el.throttleInput.value=Math.round(s.throttle*100);
      if(el.brakeInput) el.brakeInput.value=Math.round(s.brake*100);
      if(el.throttleLabel) el.throttleLabel.textContent=Math.round(s.throttle*100);
      if(el.brakeLabel) el.brakeLabel.textContent=Math.round(s.brake*100);
      const nRun=document.getElementById('runState');
      setText('runState',snap.status);
      if(nRun) nRun.className=(snap.emergency||snap.paused||snap.atStation)?'warn':'ok';
      setText('accVal',(snap.accel/3.6).toFixed(2)+' m/s²');
      setText('distVal',snap.km.toFixed(2)+' km');
      setText('elapsed',fmtTime(snap.elapsed));
      setText('nextStation',snap.next.name);
      setText('toNext',snap.toNext.toFixed(2)+' km');
      const sigText=snap.signal==='L0'?'L0 · 停车':snap.signal==='L2'?'L2 · 黄灯':'L5 · 绿灯';
      setText('signalVal',sigText);
      const nSig=document.getElementById('signalVal');
      if(nSig) nSig.className=snap.signal==='L5'?'ok':'warn';
      setText('doorVal',snap.doorsOpen?'开启':'关闭');
      const nDoor=document.getElementById('doorVal');
      if(nDoor) nDoor.className=snap.doorsOpen?'warn':'ok';
      setText('catenary','25 kV / 50 Hz');
      const f=snap.km/line.totalKm;
      const g=line.spec.geo||{lat0:39.89,lon0:116.32,lat1:22.99,lon1:113.27};
      setText('gpsVal','N'+(g.lat0+(g.lat1-g.lat0)*f).toFixed(3)+'° E'+(g.lon0+(g.lon1-g.lon0)*f).toFixed(3)+'°');
      setText('segmentVal',snap.segment.name);
      setText('terrainVal',snap.biome.name);
      /* V0.2：停靠站台 / 开门侧 / 编组，以及枢纽联络线提示 */
      setText('platVal', snap.platformLabel
        ? snap.platformLabel
        : (snap.hubNow ? ('枢纽联络线 · '+(snap.hubNow.name||'高架弯道')) : '—'));
      const nPlat=document.getElementById('platVal');
      if(nPlat) nPlat.title=snap.platformLabel
        ? (snap.platformLabel+' · '+(snap.doorSide==='left'?'左侧':'右侧')+'开门 · '+snap.cars+' 辆'+
           (snap.platformNote?(' · '+snap.platformNote):''))
        : (snap.platformNote||'');
      setText('scaleVal','常速 · 定速 '+(snap.cruiseOn?Math.round(snap.cruiseTarget):'关'));
      setText('camVal',(VIEWS.find(v=>v.key===s.view)||{}).name||'--');
      const pct=snap.progress.toFixed(1);
      if(pct!==lastPct){
        lastPct=pct;
        el.progressPct.textContent=pct+'%';
        el.rpFill.style.width=pct+'%';
        el.rpTrain.style.left=pct+'%';
      }
      // 线路图列车点
      renderMetro(snap);
      const ts=now.toLocaleTimeString('zh-CN',{hour12:false});
      for(let i=0;i<PIP_DEFS.length;i++)setText('pipTime'+i,ts);
      // 按钮态
      el.startBtn.textContent=snap.operationPhase==='returnReady'?'▶ 回库':(snap.operationPhase==='depotReady'?'▶ 出库':(snap.arrived?'● 已完成':(s.running&&snap.speed>.5?'■ 减速停车':'▶ 发车')));
      el.startBtn.classList.toggle('running',s.running&&snap.speed>.5);
      el.startBtn.classList.toggle('reverse',!!snap.arrived);
      el.pauseBtn.classList.toggle('on',s.paused);
      el.pauseBtn.textContent=s.paused?'▶ 继续':'❚❚ 暂停';
      if(el.hudBtn) el.hudBtn.textContent=s.hud?'隐藏 HUD':'显示 HUD';
      el.fps.textContent=(cb.getFPS?cb.getFPS():0).toFixed(0)+' FPS';
      // 车次 / 车型 / 信号机 / 限速 / 天气 / 违规
      el.trainNo.textContent=(snap.displayServiceId||snap.service.id)+' · '+(snap.service.tier||snap.service.name);
      el.trainNo.title=snap.service.note||'';
      el.trainType.textContent=snap.train.short+' · ATP '+snap.atp;
      el.limit.textContent=snap.limit;
      if(el.serviceSelect && el.serviceSelect.value!==snap.service.id) el.serviceSelect.value=snap.service.id;
      if(el.trainSelect && el.trainSelect.value!==snap.train.id) el.trainSelect.value=snap.train.id;
      el.sigCode.textContent=snap.signal;
      el.sigText.textContent=snap.signalText;
      el.sigLimit.textContent=snap.limit+' km/h';
      el.sigLimit.className=snap.limit<300?'alert':'ok';
      el.sigAtp.textContent='ATP '+snap.atp;
      el.sigAtp.title=snap.trainAtp!==snap.atp?('机车 '+snap.trainAtp+' / 区段 '+snap.atp):('ATP '+snap.atp);
      if(el.sigAtpSeg) el.sigAtpSeg.textContent=snap.atpSeg||'—';
      el.sigGuide.textContent=snap.guide?('引导 · '+(snap.guideStation||{}).name):'—';
      el.sigCross.textContent=snap.crossing?'跨站越行':'—';
      const zoneLabel = snap.zoneKind==='tunnel'?'隧道'
        : snap.zoneKind==='underwater'?'水下隧道'
        : snap.zoneKind==='wind'?'风区'
        : snap.zoneKind==='limit'?'区段'
        : snap.zoneKind==='underground'?'地下段':'大桥';
      el.sigZone.textContent=snap.inZone?(zoneLabel+' · '+snap.zoneName):'—';
      el.sigWeather.textContent=snap.weather==='clear'?'正常'
        : (snap.weatherLimit?(snap.weatherName+' '+snap.weatherLimit):snap.weatherName);
      if(el.sigHeadway){
        const hw=snap.headway||300;
        el.sigHeadway.textContent=(hw/60).toFixed(0)+' 分 · '+hw+' s'+(snap.oppositeHold?' · 待避':'');
        el.sigHeadway.className=snap.oppositeHold?'alert':'ok';
        el.sigHeadway.title='同向追踪与对向会车均按 5 分钟（300 仿真秒）排点';
      }
      /* 沿线气温：高寒线（京哈）显示实时气温与低温限速，其余线路显示 — */
      if(el.sigTemp){
        const t=snap.temperature;
        el.sigTemp.textContent = (t==null) ? '—'
          : (Math.round(t)+' ℃' + (snap.coldLimit ? (' · 限速 '+snap.coldLimit) : ''));
        el.sigTemp.className = snap.coldLimit ? 'alert' : 'ok';
        el.sigTemp.title = snap.coldName || (t==null?'本线无气温数据':'沿线冬季典型最低气温');
      }
      if(el.junctionInfo){
        const jn=snap.junctionNow||snap.junctionNext;
        el.junctionInfo.textContent=jn?((jn.name||'')+' · '+(jn.lines||[]).join('/')):'—';
        el.junctionInfo.title=jn?(jn.note||''):'本线无其它高铁接口';
      }
      el.wxChip.textContent=snap.weatherName;
      el.vioChip.textContent='违规 '+snap.violations+' / '+snap.maxViolations;
      el.sigLamps.forEach(i=>i.classList.toggle('on',i.dataset.l===snap.signal));

      /* ---------- 顶栏状态小字条 ---------- */
      if(el.ssSpeed){
        el.ssSpeed.textContent=Math.round(snap.speed);
        el.ssSpeed.className=snap.speed>snap.limit+2?'alert':(snap.speed>snap.limit-20?'warn':'');
        el.ssWeather.textContent=snap.weatherName;
        el.ssWeather.className=snap.weather==='clear'?'':'warn';
        el.ssLimit.textContent=snap.limit;
        el.ssLimit.className=snap.limit<line.spec.maxSpeed?'warn':'';
        el.ssSignal.textContent=snap.signal;
        el.ssSignal.dataset.l=snap.signal;
        el.ssToNext.textContent=snap.toNext.toFixed(1);
        el.ssRemain.textContent=snap.remain.toFixed(1);
      }

      /* ---------- 球形悬浮窗 ---------- */
      if(el.orbSpeed){
        el.orbSpeed.textContent=Math.round(snap.speed);
        el.orbState.textContent=snap.status;
        el.orbCore.classList.toggle('warn',snap.emergency||snap.paused||!!snap.atStation);
        el.orbCore.classList.toggle('alert',snap.guide||snap.inZone||snap.limit<line.spec.maxSpeed);
        el.orbCruise.classList.toggle('on',snap.cruiseOn);
        el.orbBrake.classList.toggle('on',snap.emergency||snap.brake>.05);
        el.orbPause.classList.toggle('on',snap.paused);
        el.orbPause.querySelector('b').textContent=snap.paused?'▶':'❚❚';
        el.orbPause.querySelector('span').textContent=snap.paused?'继续':'暂停';
        /* 加速按钮的牵引进度环 */
        const deg=Math.round(s.throttle*360);
        el.orbAccel.style.setProperty('--throttle',deg+'deg');
        el.orbAccel.classList.toggle('on',s.throttle>.02);
      }
      if(el.cineBtn){
        el.cineBtn.classList.toggle('on',document.body.classList.contains('cinema'));
        el.cineBtn.textContent='沉浸'+(document.body.classList.contains('cinema')?' · 开':'');
      }
      el.segName.textContent=snap.segment.name+(snap.inUnder?' · 地下段':'')+(snap.segment.opened?' · '+snap.segment.opened:'');
      el.biomeName.textContent=snap.biome.name;
      el.specInfo.textContent='K'+snap.km.toFixed(1)+' · '+line.spec.control+' · '+line.spec.track;
      el.pipLayer.style.display=s.monitor?'':'none';
      el.hud.classList.toggle('hidden',!s.hud);
      const refWasHidden = $('#refPanel').classList.contains('hidden');
      $('#refPanel').classList.toggle('hidden',!s.refPanel);
      /* 参考照片懒加载：首屏不下 3.5 MB 的隐藏大图，首次打开对照面板时才取 */
      if(refWasHidden && s.refPanel){
        const im=$('#refImg');
        if(im && !im.getAttribute('src')){
          const onBtn=$('.ref-tabs button.on');
          im.src=(onBtn && onBtn.dataset.src) || 'reference/蓝本原图.jpg';
        }
      }
      $('#helpPanel').classList.toggle('hidden',!s.helpPanel);
      if(el.refBtn) el.refBtn.classList.toggle('on',s.refPanel);
      el.helpBtn.classList.toggle('on',s.helpPanel);
    }

    /* ---------- 沿途讲解旁白条 ----------
     * 与 banner 分开两条轨道：banner 报道岔 / 到站这类短事件，
     * 讲解是有正文的长时间阅读，挤在一个位置会互相顶掉。
     */
    function narrate(d){
      if(!el.narr) return;
      el.narrTitle.textContent=d.title||'讲解';
      el.narrText.textContent=d.text||'';
      if(el.narrFill) el.narrFill.style.width='100%';
      el.narr.classList.add('on');
      document.body.classList.add('narrating');
    }
    function hideNarr(){
      if(el.narr) el.narr.classList.remove('on');
      document.body.classList.remove('narrating');
    }
    function narrProgress(p){
      if(!el.narrFill) return;
      el.narrFill.style.width=(Math.max(0,Math.min(1,p))*100).toFixed(1)+'%';
    }

    function banner(title,sub,ms){
      el.bannerText.textContent=title;
      el.bannerSub.textContent=sub||'';
      el.banner.classList.add('on');
      clearTimeout(bannerTimer);
      bannerTimer=setTimeout(()=>el.banner.classList.remove('on'),ms||2600);
    }
    function setView(v){
      const info=VIEWS.find(x=>x.key===v)||VIEWS[0];
      $$('#viewTabs button').forEach(b=>b.classList.toggle('active',b.dataset.view===v));
      $$('.pip').forEach(p=>p.classList.toggle('active',p.dataset.view===v));
      el.corner.textContent=info.code;
      el.camLabel.textContent=info.name;
    }
    function setLine(newLine){
      line=newLine;
      el.lineName.textContent=line.name;
      el.lineSub.textContent=line.sub;
      el.lineCode.textContent=line.code;
      el.trainNo.textContent='标杆';
      el.trainType.textContent=line.spec.train;
      el.rpLabels.innerHTML='<span>'+line.stations[0].name+'</span><span>'+
        line.stations[Math.floor(line.stations.length/2)].name+'</span><span>'+
        line.stations[line.stations.length-1].name+'</span>';
      buildLineSelector(); buildMetro(); buildSetupOptions();
      render();
    }
    /* ---------- 限速预警弹窗 / 事故结算 ---------- */
    let alertTimer=null;
    function alert(d){
      el.alertTitle.textContent='前方限速 '+d.limit+' km/h';
      el.alertSub.textContent=(d.name||'限速区段')+' · 约 '+Math.max(1,Math.ceil(d.seconds))+' 秒后进入';
      el.alertBox.classList.add('on');
      let n=5; el.alertCount.textContent=String(n);
      clearInterval(alertTimer);
      alertTimer=setInterval(()=>{
        n--; el.alertCount.textContent=String(Math.max(0,n));
        if(n<=0){ clearInterval(alertTimer); setTimeout(hideAlert,9000); }
      },1000);
    }
    function hideAlert(){ el.alertBox.classList.remove('on'); clearInterval(alertTimer); }
    function gameOver(d){
      el.goReason.textContent='累计违规 '+d.count+' 次（上限 '+sim.state.maxViolations+' 次），行车许可已收回。';
      el.goLog.innerHTML=(d.log||[]).map((v,i)=>
        '<div>'+(i+1)+'. K'+v.km+' · '+v.type+' · '+v.text+'</div>').join('')||'<div>无记录</div>';
      el.gameOver.classList.remove('hidden');
    }
    function hideGameOver(){ el.gameOver.classList.add('hidden'); }
    function setCinema(on){
      document.body.classList.toggle('cinema',!!on);
      render();
    }
    function showFatal(msg){
      el.fatal.classList.remove('hidden');
      el.fatal.textContent='运行出错：\n'+msg;
      el.loading.classList.add('fade');
    }
    function ready(){ el.loading.classList.add('fade'); setTimeout(()=>el.loading.remove(),700); }
    setLine(line);
    return { render, banner, narrate, hideNarr, narrProgress, setView, setLine, setCinema, showFatal, ready,
      orbHolding:()=>orbHolding,
      alert, hideAlert, gameOver, hideGameOver, VIEWS, PIP_DEFS, el,
      openSetup, closeSetup, isSetupOpen, buildSetupOptions };
  };
  SIM.HUD_VIEWS = VIEWS;
})(window);
