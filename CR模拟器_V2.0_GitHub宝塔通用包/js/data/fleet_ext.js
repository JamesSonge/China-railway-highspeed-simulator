/* 车型扩展表（V1.51 清理版）
 * --------------------------------------------------------------------------
 * 2026-12-04 全表排查，删除三类：
 *   1) 不存在：CRH380DL / CRH1A-200 / CRH1A-250 / CRH2-300 / CRH2H / CRH3E / CRH5H；
 *   2) 未上线：CR450AF/BF 及其长编（样车，未商业运营）、CR300BF-H（2026 年试验）、
 *      CR300AF-H（无实车）；
 *   3) 无实车证据：CR400AF-EX / CR400BF-AX / CR400BF-GX / CR400BF—S / CR400AF-BS 等。
 * 只保留在役（或已配属待上线）的真实车型，参数为公开资料量级，非精确值。
 * -------------------------------------------------------------------------- */
window.SIM = window.SIM || {};
SIM.EXTRA_TRAINS = [
  /* ---- 250 档 ---- */
  { id:'cr300af',  cls:'250', name:'CR300AF · 8辆',        short:'CR300AF',   head:'af',      livery:'cr300af', units:[8],  atp:250, family:'fuxing', platform:'CR300', coupled:false, length:209,   seats:613, note:'复兴号 250 档 · 昆明 / 成都 / 济南局在役' },
  { id:'crh2g',    cls:'250', cold:true, sand:true, name:'CRH2G · 8辆高寒防风沙', short:'CRH2G', head:'h2', livery:'crh2', units:[8], atp:250, family:'hexie', platform:'CRH2', coupled:false, length:209, seats:576, note:'高寒防风沙 · 兰新 / 河西走廊' },
  { id:'crh5g',    cls:'250', cold:true, sand:true, name:'CRH5G · 8辆高寒防风沙', short:'CRH5G', head:'h5', livery:'crh5', units:[8], atp:250, family:'hexie', platform:'CRH5', coupled:false, length:209, seats:576, note:'高寒防风沙 · 兰新 / 东北' },
  { id:'crh5e',    cls:'250', cold:true, sand:true, sleeper:true, name:'CRH5E · 16辆高寒动卧', short:'CRH5E', head:'h5', livery:'crh5', units:[16], atp:250, family:'hexie', platform:'CRH5', long:true, coupled:false, length:401, seats:630, note:'高寒动卧 · 仅兰新（乌鲁木齐局配属）' },

  /* ---- 城际 / 市域 ---- */
  { id:'crh6aa',   cls:'200', city:true, name:'CRH6A-A · 4辆市域',  short:'CRH6A-A', head:'h6', livery:'crh6', units:[4],  atp:200, family:'hexie', platform:'CRH6', coupled:false, length:101, seats:184, note:'市域动车组 · 仅金山 / 广珠' },
  { id:'crh6f',    cls:'200', city:true, name:'CRH6F · 8辆城际',    short:'CRH6F',   head:'h6', livery:'crh6', units:[8],  atp:200, family:'hexie', platform:'CRH6', coupled:false, length:201, seats:586, note:'市域动车组 · 仅金山 / 广珠' },
  { id:'crh6fa',   cls:'200', city:true, name:'CRH6F-A · 4辆市域',  short:'CRH6F-A', head:'h6', livery:'crh6', units:[4],  atp:200, family:'hexie', platform:'CRH6', coupled:false, length:101, seats:184, note:'市域动车组 · 仅金山 / 广珠' },
  { id:'crh3aa',   cls:'200', name:'CRH3A-A · 4辆城际',  short:'CRH3A-A', head:'h3a', livery:'crh3', units:[4], atp:200, family:'hexie', platform:'CRH3', coupled:false, length:101, seats:184, note:'贵阳环线定制城际 · 4 辆编组' },

  /* ---- 350 档 · 17 辆长编（B 系列全路通用） / 京沪技术提升 ---- */
  { id:'cr400afb',  cls:'350', anywhere:true, name:'CR400AF-B · 17辆',          short:'CR400AF-B',  head:'af',  livery:'af',  units:[17], atp:350, family:'fuxing', platform:'CR400', long:true, coupled:false, length:440, seats:1283, note:'17 辆编组 · 全路通用' },
  { id:'cr400bfb',  cls:'350', anywhere:true, name:'CR400BF-B · 17辆',          short:'CR400BF-B',  head:'bf',  livery:'bf',  units:[17], atp:350, family:'fuxing', platform:'CR400', long:true, coupled:false, length:440, seats:1283, note:'17 辆编组 · 全路通用' },
  { id:'cr400afbz', cls:'350', anywhere:true, name:'CR400AF-BZ · 17辆智能',     short:'CR400AF-BZ', head:'afz', livery:'afz', units:[17], atp:350, family:'fuxing', platform:'CR400', long:true, coupled:false, length:440, seats:1283, note:'17 辆智能编组 · 全路通用' },
  { id:'cr400bfbz', cls:'350', anywhere:true, name:'CR400BF-BZ · 17辆智能',     short:'CR400BF-BZ', head:'bfz', livery:'bfz', units:[17], atp:350, family:'fuxing', platform:'CR400', long:true, coupled:false, length:440, seats:1283, note:'17 辆智能编组 · 全路通用' },
  { id:'cr400afbs', cls:'350', anywhere:true, name:'CR400AF-BS · 17辆技术提升', short:'CR400AF-BS', head:'afz', livery:'afz', units:[17], atp:350, family:'fuxing', platform:'CR400', long:true, coupled:false, length:440, seats:1283, note:'17 辆技术提升型 · 全路通用' },
  { id:'cr400bfbs', cls:'350', anywhere:true, name:'CR400BF-BS · 17辆技术提升', short:'CR400BF-BS', head:'bfz', livery:'bfz', units:[17], atp:350, family:'fuxing', platform:'CR400', long:true, coupled:false, length:440, seats:1283, note:'17 辆技术提升型 · 全路通用' },
  { id:'cr400bfs',  cls:'350', routes:['jinghu','xichang'], name:'CR400BF-S · 8辆技术提升（京沪）',  short:'CR400BF-S',  head:'bfz', livery:'bfz', units:[8],  atp:350, family:'fuxing', platform:'CR400', coupled:false, length:209, seats:578, note:'8 辆技术提升型 · 京沪高铁专用' },

  /* ---- 350 档 · 技术提升 / 智能 ---- */
  { id:'cr400afs',  cls:'350', name:'CR400AF-S · 8辆智能技术提升',  short:'CR400AF-S',  head:'afz', livery:'afz', units:[8],  atp:350, family:'fuxing', platform:'CR400', coupled:false, length:209, seats:578, note:'智能技术提升型 · 2024-12 起载客' },
  { id:'cr400afas', cls:'350', name:'CR400AF-AS · 16辆智能技术提升', short:'CR400AF-AS', head:'afz', livery:'afz', units:[16], atp:350, family:'fuxing', platform:'CR400', long:true, coupled:false, length:414, seats:1254, note:'长编技术提升型 · 定员 1254' },
  { id:'cr400bfas', cls:'350', name:'CR400BF-AS · 16辆智能技术提升', short:'CR400BF-AS', head:'bfz', livery:'bfz', units:[16], atp:350, family:'fuxing', platform:'CR400', long:true, coupled:false, length:416, seats:1254, note:'长编技术提升型 · 定员 1254' },
  { id:'cr400afaz', cls:'350', name:'CR400AF-AZ · 16辆智能',        short:'CR400AF-AZ', head:'afz', livery:'afz', units:[16], atp:350, family:'fuxing', platform:'CR400', long:true, coupled:false, length:414, seats:1193, note:'智能动车长编' },
  { id:'cr400bfaz', cls:'350', name:'CR400BF-AZ · 16辆智能',        short:'CR400BF-AZ', head:'bfz', livery:'bfz', units:[16], atp:350, family:'fuxing', platform:'CR400', long:true, coupled:false, length:414, seats:1193, note:'智能动车长编' },
  { id:'cr400afc',  cls:'350', name:'CR400AF-C · 8辆（京雄）',      short:'CR400AF-C',  head:'af',  livery:'af',  units:[8],  atp:350, family:'fuxing', platform:'CR400', coupled:false, length:209, seats:576, note:'京雄城际 · 时速 350 自动驾驶' },
  { id:'cr400bfc',  cls:'350', name:'CR400BF-C · 8辆（京雄）',      short:'CR400BF-C',  head:'bf',  livery:'bf',  units:[8],  atp:350, family:'fuxing', platform:'CR400', coupled:false, length:209, seats:576, note:'京雄城际 · 时速 350 自动驾驶' }
];
/* 注册到车队：fleet.js 先于本文件加载，这里主动注册（重复 id 会被 register 跳过） */
(function () {
  var SIM = window.SIM;
  if (!SIM || !SIM.FLEET || !SIM.FLEET.register) return;
  SIM.FLEET.register(SIM.EXTRA_TRAINS);
})(window);
