/* 站场股道、道岔与列车走行共用的一条中心线。 */
(function (global) {
  const SIM = global.SIM = global.SIM || {};
  const PITCH = 14.8, THROAT_GAP = 42, TURN_LEN = 34, RAIL_TOP = .3825;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const smooth = t => t * t * (3 - 2 * t);
  function turnoutPoint(x0, x1, z0, len, dir, t) {
    const u = clamp(t, 0, 1), s = smooth(u);
    return {
      x:x1 + (x0 - x1) * s,
      z:z0 + dir * len * u,
      tangentX:(x0 - x1) * 6 * u * (1 - u),
      tangentZ:dir * len
    };
  }
  function stationLength(st) {
    return st && (st.kind === 'hub' || st.kind === 'terminal') ? 340 : st && st.kind === 'major' ? 290 : 245;
  }
  function turnoutStart(st, index) {
    const last = Math.max(1, Math.round(st && st.tracks || 4) - 2);
    return stationLength(st) / 2 + 12 + (last - index) * THROAT_GAP;
  }
  function throatLength(st) {
    return turnoutStart(st, 1) + TURN_LEN;
  }
  function stationAt(line, plan) {
    if (!plan || !(plan.target > 0)) return null;
    return (line.stations || []).find(st => st.name === plan.name && Math.abs(st.km - plan.km) < .01) || null;
  }
  function stationSample(line, st, track, km) {
    if (!st || !(track > 0)) return { lateral:0, heading:0 };
    const U = (line.spec && line.spec.unitPerKm) || 30;
    const z = -(km - st.km) * U;
    let lateral = 0, heading = 0;
    for (let i = 1; i <= track; i++) {
      const z0 = turnoutStart(st, i);
      if (z >= 0) {
        const u = clamp((z0 + TURN_LEN - z) / TURN_LEN, 0, 1);
        lateral += PITCH * smooth(u);
        heading += PITCH * 6 * u * (1 - u) / TURN_LEN;
      } else {
        const u = clamp((-z - z0) / TURN_LEN, 0, 1);
        lateral += PITCH * (1 - smooth(u));
        heading -= PITCH * 6 * u * (1 - u) / TURN_LEN;
      }
    }
    return { lateral, heading };
  }
  function routeAt(line, km, plan) {
    const st = stationAt(line, plan);
    const a = stationSample(line, st, plan && plan.target, km);
    let lateral = a.lateral, heading = a.heading, lift = 0, hub = null;
    const links = line.hubLinks || [];
    for (let i = 0; i < links.length; i++) {
      const h = links[i];
      if (km < h.from || km > h.to) continue;
      const quiet = !plan || km < plan.km - (plan.app || 3.4) || km > plan.km + (plan.ret || 2.6);
      hub = h;
      if (quiet) {
        const L = Math.max(.1, h.to - h.from), t = (km - h.from) / L;
        const s = Math.sin(Math.PI * t), side = h.side || -1;
        lateral = side * h.lateral * s * s;
        lift = (h.rise || 0) * s * s;
        heading = side * h.lateral * 2 * s * Math.cos(Math.PI * t) * Math.PI / L;
      }
      break;
    }
    const U = (line.spec && line.spec.unitPerKm) || 30;
    return { lateral, heading:clamp(Math.atan2(-heading / U, 1), -.22, .22), lift, hub,
      trackRole:plan && plan.target > 0 && Math.abs(lateral) > .05 ? 'siding' : 'main',
      trackIndex:plan && plan.target > 0 ? Math.max(0, Math.round(lateral / PITCH)) : 0 };
  }
  SIM.TRACK_GEOMETRY = { PITCH, THROAT_GAP, TURN_LEN, RAIL_TOP, stationLength, turnoutStart, throatLength,
    smooth, turnoutPoint, stationSample, routeAt };
})(window);
