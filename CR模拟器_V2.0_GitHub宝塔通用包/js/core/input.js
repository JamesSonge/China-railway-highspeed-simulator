/* ==========================================================================
 * input.js — 统一交互逻辑（唯一键位表 / 唯一鼠标环视规则）
 * --------------------------------------------------------------------------
 * 牵引、制动、出入所、车前检查和三个视角共用一套键位。
 * 键盘优先按 e.code 识别（KeyW/A/S/D / 方向键），中文输入法或非 QWERTY
 * 键盘布局下也能稳定响应；A / D 在任意机位左右环视。
 * 所有输入只调用 sim.command() 或回调，不直接操作 DOM / 3D 对象。
 * ========================================================================== */
(function (global) {
  const SIM = global.SIM = global.SIM || {};
  const clamp = SIM.U.clamp;
  const CODE_KEYS = {
    KeyW:'w', KeyA:'a', KeyS:'s', KeyD:'d',
    ArrowUp:'arrowup', ArrowDown:'arrowdown', ArrowLeft:'arrowleft', ArrowRight:'arrowright',
    Space:' '
  };
  const HELD = ['w','arrowup','s','arrowdown','a','d','arrowleft','arrowright'];

  SIM.createInput = function(cfg){
    const sim=cfg.sim, cb=cfg.callbacks||{};
    const keys=new Set();
    function keyOf(e){
      return CODE_KEYS[e.code] || String(e.key || '').toLowerCase();
    }
    function isTyping(e){
      const t=e.target;
      return !!(t && ((t.tagName==='INPUT' && t.type!=='range' && t.type!=='button' && t.type!=='checkbox') ||
        t.tagName==='TEXTAREA' || t.tagName==='SELECT' || t.isContentEditable));
    }
    const MAP={
      ' ':'emergency', 'p':'pause', 'r':'reset', 'h':'hud', 'v':'nextView',
      'g':'cruise', 'j':'nextStation', 'escape':'exitCinema', 'c':'cinema'
    };
    /* 这些键会改动「发车前设置」里的项目（时段 / 蓝本 / 全屏 / 帮助）。
     * 发车后不可更改，因此只有设置面板打开时才响应。 */
    const SETUP_KEYS={ 'n':'time', 'b':'ref', 'f':'fullscreen', '?':'help', '/':'help' };
    function onKeyDown(e){
      if(e.ctrlKey || e.metaKey || e.altKey) return;
      const k=keyOf(e);
      if(isTyping(e)) return;
      /* 中文输入法不影响物理 WASD；文本输入框仍由 isTyping 排除。 */
      if(e.isComposing && !CODE_KEYS[e.code]) return;
      const held=HELD.indexOf(k)>=0;
      if(held||k===' ') e.preventDefault();
      if(held){
        /* 重复 keydown 也补登记：首次事件若发生在窗口聚焦前，按住仍能生效。 */
        keys.add(k);
        if(e.repeat) return;
        const s=sim.state;
        if(k==='w'||k==='arrowup'){
          const next=Math.min(1,Math.max(.18,s.throttle+.08));
          if(next>s.throttle+.001) sim.command('throttle',next);
        }else if(k==='s'||k==='arrowdown'){
          const next=Math.min(1,Math.max(.18,s.brake+.10));
          if(next>s.brake+.001) sim.command('brake',next);
        }else if(cb.onLook){
          cb.onLook((k==='d'||k==='arrowright')?12:-12,0);
        }
        return;
      }
      if(e.repeat) return;
      keys.add(k);
      if(k>='1'&&k<='9'){
        const v=SIM.HUD_VIEWS[+k-1];
        if(v) cb.onView && cb.onView(v.key);
        return;
      }
      if(k==='0'){
        const v=SIM.HUD_VIEWS[9];
        if(v) cb.onView && cb.onView(v.key);
        return;
      }
      /* 设置类按键：仅在设置面板打开时生效 */
      if(SETUP_KEYS[k]){
        if(cb.isSetupOpen && cb.isSetupOpen()){ doAction(SETUP_KEYS[k]); }
        return;
      }
      const act=MAP[k];
      if(!act) return;
      doAction(act);
    }
    function doAction(act){
      switch(act){
        case 'emergency': sim.command('emergency'); break;
        case 'pause':     sim.command('pause'); break;
        case 'reset':     sim.command('reset'); break;
        case 'hud':       sim.command('toggle','hud'); break;
        case 'nextView':  if(cb.onNextView) cb.onNextView(); break;
        case 'time':      if(cb.onTime) cb.onTime(); break;
        case 'monitor':   sim.command('toggle','monitor'); break;
        case 'ref':       sim.command('toggle','refPanel'); break;
        case 'fullscreen':if(cb.onFullscreen) cb.onFullscreen(); break;
        case 'help':      sim.command('toggle','helpPanel'); break;
        case 'cruise':    sim.command('cruise', sim.state.speed); break;
        case 'nextStation':
          if(cb.onJump){
            const next=SIM.nextStation(sim.line,sim.state.km);
            cb.onJump(Math.max(0,next.km-.35));
          }
          break;
        case 'exitCinema': if(cb.onExitCinema) cb.onExitCinema(); break;
        case 'cinema':     if(cb.onCinema) cb.onCinema(); break;
      }
    }
    function onKeyUp(e){ keys.delete(keyOf(e)); }
    function onBlur(){ keys.clear(); }
    function onVisibility(){ if(document.hidden) keys.clear(); }
    addEventListener('keydown',onKeyDown);
    addEventListener('keyup',onKeyUp);
    addEventListener('blur',onBlur);
    document.addEventListener('visibilitychange',onVisibility);
    /* 捕获阶段兜底：窗口失焦后未收到 keyup 时立刻清空按键，避免牵引卡死。 */
    addEventListener('pointerdown',()=>{ try{ if(document.activeElement&&document.activeElement.blur)document.activeElement.blur(); }catch(_){} },true);

    /* 鼠标拖拽环视：统一插值，驾驶室内幅度更大 */
    let dragging=false,lx=0,ly=0;
    const canvas=document.querySelector('#scene');
    canvas.addEventListener('pointerdown',e=>{
      dragging=true; lx=e.clientX; ly=e.clientY; canvas.classList.add('grabbing');
    });
    addEventListener('pointermove',e=>{
      if(!dragging)return;
      const dx=e.clientX-lx, dy=e.clientY-ly;
      lx=e.clientX; ly=e.clientY;
      if(cb.onLook) cb.onLook(dx,dy);
    });
    addEventListener('pointerup',()=>{ dragging=false; canvas.classList.remove('grabbing'); });
    addEventListener('pointercancel',()=>{ dragging=false; canvas.classList.remove('grabbing'); });

    /* 每帧施加「按住连续牵引 / 制动」；只在数值实际变化时下发，
     * 避免停站 / 未检查时每帧重复触发锁定事件，也避免满牵引后空转。 */
    function update(dt){
      const s=sim.state;
      const canDrive=s.inspectionDone && !(s.dwellLeft>0) && !s.paused && !s.gameOver &&
        s.operationPhase!=='complete';
      if(canDrive){
        if(keys.has('w')||keys.has('arrowup')){
          const next=Math.min(1,s.throttle+dt*1.45);
          if(next>s.throttle+.001) sim.command('throttle',next);
        }
        if(keys.has('s')||keys.has('arrowdown')){
          const next=Math.min(1,s.brake+dt*1.55);
          if(next>s.brake+.001) sim.command('brake',next);
        }
      }
      const turn=(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0);
      if(turn && cb.onLook) cb.onLook(turn*dt*280,0);
    }
    return {
      update, keys,
      dispose(){
        removeEventListener('keydown',onKeyDown);
        removeEventListener('keyup',onKeyUp);
        removeEventListener('blur',onBlur);
        document.removeEventListener('visibilitychange',onVisibility);
      }
    };
  };
})(window);
