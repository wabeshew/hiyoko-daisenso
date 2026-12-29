// ひよこ だいせんそう スモークテスト（ブラウザなしで動く）
// 使い方: node tests/smoke.test.js
// index.html の <script> を取り出し、canvas / DOM / localStorage をスタブして、ぼうけんを早送りで回す。
// 最後の "})();" の直前にデバッグ用フック window.__dbg を差し込んでいる点に注意。
// Math.random は たねつきに さしかえるので、結果は 毎回 同じ。
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
let js = html.match(/<script>([\s\S]*?)<\/script>/)[1];
js = js.replace(/\}\)\(\);\s*$/, 'window.__dbg={newsUnread,openNews,NEWS,newRun,loadRun,newRelics,openMap,stageAgain,carryMate,debugBattle,offerMates,goNode,startBattle,nextNodes,makeMap,battleDef,update,draw,deploy,upgradePurse,fireCannon,spawn,newBattle,hitBase,mateCard,' +
  'fast,rushTag,strike,target,foeFace,skipWin,pinch,damage,waveHit,fxDemo,warmPlan,warmMap,SLOW_MUL,poseH,unitScale,BOSS_SCALE,trail,showOverlay,tapBlocked,setCalm,get REDUCED(){return REDUCED},updateCamera,focusX,softShake,feel,SHAKE_GAP,FRZ,WAVE_FRZ,KB_DIST,HIT_RATES,SND_GAP,get hitV(){return hitV},frame,viewW,chargeX:typeof chargeX==="function"?chargeX:()=>NaN,STOP,WIN_T,CHARGE_T,KO_T,PINCH,RUSH,GUN,get stopT(){return stopT},get W(){return W},FLOORS,COLS,RELICS,UNITS,FOES,MOVES,UNIT_ORDER,PURSE,LV_MUL,get run(){return run},set run(v){run=v},get hardSel(){return hardSel},set hardSel(v){hardSel=v},REIN,reinX,offerMates,wins,setMode,openTitle,fxDemo2:fxDemo,get G(){return G},get mode(){return mode},get picks(){return picks}};\n})();');

function seeded(s) { return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
Math.random = seeded(7);

// 描画の命令は 何もしないが、NaN や Infinity が わたされたら すぐ 落とす
const fills = [];
function mkCtx() {
  return new Proxy({}, {
    get(o, p) {
      if (p in o) return o[p];
      if (p === 'measureText') return () => ({ width: 100 });
      if (p === 'fill') return () => { fills.push(o.fillStyle); };   // どの 色で ぬったか（HP の バーの たしかめ）
      return (...a) => { for (const v of a) if (typeof v === 'number' && !isFinite(v)) throw new Error('非有限の値: ' + String(p)); return { addColorStop() {} }; };
    },
    set(o, p, v) { if (typeof v === 'number' && !isFinite(v)) throw new Error('非有限の値: ' + String(p)); o[p] = v; return true; }
  });
}
const els = {};
function mkEl() {
  return {
    style: { setProperty() {} }, dataset: {}, hidden: false, textContent: '', innerHTML: '', scrollTop: 0, clientHeight: 400,
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    on: [], addEventListener(type, f, capture) { this.on.push({ type, f, capture }); }, setAttribute() {}, setPointerCapture() {}, appendChild() {},
    querySelector: () => mkEl(), getContext: () => mkCtx(),
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 390, height: 330 })
  };
}
global.window = global;
window.addEventListener = () => {};
window.devicePixelRatio = 2;
global.document = {
  hidden: false, addEventListener() {},
  getElementById: id => els[id] || (els[id] = mkEl()),
  querySelectorAll: () => [mkEl(), mkEl(), mkEl(), mkEl(), mkEl()],
  createElement: () => mkEl()
};
const store = {};
global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
const sstore = {};
global.sessionStorage = { getItem: k => (k in sstore ? sstore[k] : null), setItem: (k, v) => { sstore[k] = String(v); }, removeItem: k => { delete sstore[k]; } };
global.requestAnimationFrame = () => {};
Object.defineProperty(global, 'navigator', { value: { maxTouchPoints: 0 }, configurable: true });
new Function(js)();
const D = window.__dbg;
const SAVE = 'hiyoko-daisenso-v2';

// ちず：どの マスも 1だんめから たどりつけて、さいごの だんまで つづいている。線は ×に こうさ しない
for (let s = 1; s <= 300; s++) {
  const { nodes, edges } = D.makeMap(seeded(s));
  const out = nodes.map((n, i) => edges.filter(e => e[0] === i).map(e => e[1]));
  const inn = nodes.map((n, i) => edges.some(e => e[1] === i));
  nodes.forEach((n, i) => {
    if (n.r > 0) assert.ok(inn[i], 'たどりつけない マス seed=' + s);
    if (n.r < D.FLOORS - 1) assert.ok(out[i].length, 'いきどまりの マス seed=' + s);
    assert.strictEqual(n.t, n.r === 0 ? 'fight' : n.r === 3 ? 'chest' : n.r === D.FLOORS - 1 ? 'rest' : n.t);
  });
  for (const [a, b] of edges) for (const [c, d] of edges) {
    const A = nodes[a], B = nodes[b], C = nodes[c], E = nodes[d];
    if (A.r === C.r && A.c < C.c) assert.ok(!(B.c > E.c), '線が こうさ している seed=' + s);
  }
  assert.ok(nodes.filter(n => n.r === 0).length >= 2, '1だんめの マスが すくない seed=' + s);
  out.forEach((o, i) => assert.ok(!o.length || o.some(j => nodes[j].t !== 'elite'), '💥しか いけない マスが ある seed=' + s));
  assert.ok(nodes.some(n => n.t === 'shop'), 'おみせが ない seed=' + s);
}
console.log('ok  ちず（300とおり）');

// 1/30 びょうずつ 進める。ときどき 描いて、描画で 落ちないかも見る。結果が出たあとの 演出も 回す
function fight(strat) {
  const dt = 1 / 30;
  for (let n = 0; n < 900 * 30 && !D.G.result; n++) {
    if (strat) strat();
    D.update(dt);
    if (n % 15 === 0) D.draw();
  }
  for (let n = 0; n < 90 && D.mode === 'playing'; n++) { D.update(dt); D.draw(); }
}
// ふつうの 7さいの あそびかた：0.7びょうごとに ボタンを おす。ひかっている（だせる）ボタンを よく おし、
// えさばこと コケコッコー！も ときどき つかう（バランスは この あそびかたで きめた。docs/balance.md を 見る）
function kid() {
  const G = D.G;
  G._k = (G._k || 0) + 1 / 30;
  if (G._k < 0.7) return;
  G._k = 0;
  const P = D.PURSE[G.purse];
  if (G.cannon >= G.cannonCd && (G._c = (G._c || 0) + 1) > 2 && Math.random() < 0.7) { G._c = 0; D.fireCannon(); return; }
  if (P.up && G.grain >= P.up + 100 && Math.random() < 0.3) { D.upgradePurse(); return; }
  const ok = G.slots.map((k, i) => i).filter(i => G.grain >= D.UNITS[G.slots[i]].cost * G.mods.cost && !(G.cool[G.slots[i]] > 0));
  const pool = ok.length && Math.random() < 0.75 ? ok : G.slots.map((k, i) => i);
  D.deploy(pool[Math.floor(Math.random() * pool.length)]);
}
// ちずでは いちばん 左の マス、えらぶ がめんでは かえる いちばん 上（おみせで かえる ものが なければ でる。いれかえでは Lv の いちばん ひくい なかまを かえす）を えらんで、さいごまで すすむ。まけても ハートが あれば やりなおす
function playRun(strat) {
  D.newRun();
  D.openMap();
  const log = [];
  for (let guard = 0; guard < 600; guard++) {
    if (D.mode === 'map') {
      const nx = D.nextNodes();
      const i = nx.slice().sort((a, b) => a === 'boss' ? 0 : D.run.map.nodes[a].c - D.run.map.nodes[b].c)[0];
      const kind = i === 'boss' ? 'boss' : D.run.map.nodes[i].t;
      D.goNode(i);
      if (D.mode === 'playing') { fight(strat); log.push(kind + (D.mode === 'lose' ? '✗' : '')); }
      else log.push(kind);
    } else if (D.mode === 'pick' && els.pickTitle.textContent === 'だれと いれかえる？') {
      const lv = p => +p.html.match(/Lv(\d)/)[1];
      D.picks.reduce((a, p) => lv(p) < lv(a) ? p : a).go();
    } else if (D.mode === 'pick') { const p = D.picks.find(p => !p.off); if (p) p.go(); else D.picks.skip(); }
    else if (D.mode === 'lose' && D.run.hearts > 0) { D.startBattle(D.G.info.node, D.G.info.kind); fight(strat); log.push('もういちど' + (D.mode === 'lose' ? '✗' : '')); }
    else break;
  }
  return { mode: D.mode, log, run: D.run };
}

// バランスしらべ（BALANCE=1 の ときは ここから tests/balance.js だけ）
if (process.env.BALANCE) return require('./balance.js')({ D, fight, kid, seeded, store, SAVE, els });

// なにもしないと さいしょの たたかいで ハートが なくなるまで まけて、ぼうけんが おわる（セーブも きえる）
let r = playRun(null);
assert.strictEqual(r.mode, 'lose', 'なにもしないのに まけない');
assert.strictEqual(r.run.hearts, 0);
assert.strictEqual(r.log.length, 3, 'ハートの 数だけ たたかって いない: ' + r.log.join(' '));
assert.strictEqual(store[SAVE], undefined, 'まけたのに セーブが のこっている');
assert.ok(!els.stageName.innerHTML.includes('❤️'), 'まけたのに 上の ハートが へらない: ' + els.stageName.innerHTML);
console.log('ok  なにもしないと まける');

// ふつうの 7さいの あそびかたで、ボスまで いって かてる（ハートを つかっても よい）。
// いれかえで からぴよを おうちに かえして まける ことも あるので、ステージ1 の クマは 20ぼうけん中 13いじょう、3つの ステージ ぜんぶは 8いじょう
// （この たねの 40ぼうけんで クマ 33・ぜんぶ 24。2026-11-23）。6ぼうけん だと、たたかいの ながさが かわって 乱数が ずれる だけで おちたので 20 に した
let wins = 0, stage1 = 0;
for (let s = 1; s <= 20; s++) {
  Math.random = seeded(s * 101);
  r = playRun(kid);
  const party = D.UNIT_ORDER.filter(k => r.run.party[k]).map(k => k + r.run.party[k]).join(' ');
  console.log((r.mode === 'win' ? 'ok  ' : 'NG  ') + 'ぼうけん' + s + '：' + r.log.join(' → ') + '｜' + party + '｜レリック ' + r.run.relics.length + '｜❤️' + r.run.hearts);
  if (r.mode === 'win') { wins++; assert.strictEqual(store[SAVE], undefined, 'クリアしたのに セーブが のこっている'); }
  if (r.mode === 'win' || r.run.act >= 1) stage1++;
  assert.ok(Object.keys(r.run.party).length <= r.run.slots, 'なかまが わくより おおい');
}
assert.ok(stage1 >= 13, 'ふつうの あそびかたで クマに かてない ぼうけんが おおい: ' + stage1 + '/20');
assert.ok(wins >= 8, 'ふつうの あそびかたで さいごまで いけない ぼうけんが おおい: ' + wins + '/20');

// かったら マスが すすんで、なかまを えらべて、セーブされる
Math.random = seeded(3);
D.newRun(); D.openMap();
D.goNode(D.nextNodes()[0]);
fight(kid);
assert.strictEqual(D.mode, 'pick', 'かったのに なかまを えらぶ がめんに ならない');
assert.ok(D.picks.length >= 1 && D.picks.length <= 3 && D.picks.skip, 'なかまの こうほが おかしい');
const before = JSON.stringify(D.run.party);
D.picks[0].go();
assert.notStrictEqual(JSON.stringify(D.run.party), before, 'えらんだ なかまが ふえない');
const saved = JSON.parse(store[SAVE]);
assert.strictEqual(saved.path.length, 1);
assert.strictEqual(saved.coins, 30, 'かっても コインが もらえない');
assert.deepStrictEqual(saved.party, D.run.party);
assert.strictEqual(D.mode, 'map');
console.log('ok  かったら なかまを えらべて セーブされる');

// おみせ：コインで かえる。かった ものは うりきれ。コインが たりないと かえない。でると ちずに もどる
Math.random = seeded(5);
D.newRun(); D.openMap();
D.run.coins = 120;
D.goNode(D.run.map.nodes.findIndex(n => n.t === 'shop'));
assert.strictEqual(D.mode, 'pick', 'おみせが ひらかない');
const n0 = D.picks.length;
assert.ok(n0 >= 3, 'おみせの しなものが すくない: ' + n0);
D.picks.find(p => !p.off).go();
assert.ok(D.run.coins < 120, 'かっても コインが へらない');
assert.strictEqual(D.picks.length, n0 - 1, 'かった ものが うりきれに ならない');
assert.strictEqual(JSON.parse(store[SAVE]).coins, D.run.coins, 'コインが セーブされない');
D.run.coins = 0;
const shopBefore = JSON.stringify(D.run);
D.picks[0].go();
assert.strictEqual(JSON.stringify(D.run), shopBefore, 'コインが ないのに かえた');
D.picks.skip();
assert.strictEqual(D.mode, 'map', 'おみせを でても ちずに もどらない');
console.log('ok  おみせ');

// わくが いっぱいの ときに あたらしい なかまを かうと、だれかと いれかえる（やめると なにも かわらない）。わくを かうと ふえる
Math.random = seeded(9);
D.newRun(); D.openMap();
D.run.party = { piyo: 3, kara: 3, haya: 3, mame: 3, kokko: 3 };
D.run.coins = 999;
D.goNode(D.run.map.nodes.findIndex(n => n.t === 'shop'));
const swapIn = () => D.picks.find(p => p.html.includes('いれかえ'));
assert.ok(swapIn(), 'わくが いっぱいだと あたらしい なかまが でない');
swapIn().go();
assert.strictEqual(D.picks.length, 5, 'いれかえる なかまを えらべない');
D.picks.skip();
assert.strictEqual(D.run.coins, 999, 'いれかえを やめたのに コインが へった');
assert.strictEqual(Object.keys(D.run.party).length, 5);
swapIn().go();
D.picks[0].go();
assert.ok(!D.run.party.piyo && Object.keys(D.run.party).length === 5, 'いれかえ られない: ' + JSON.stringify(D.run.party));
assert.ok(D.run.coins < 999, 'いれかえても コインが へらない');
assert.ok(!swapIn(), 'いっぱいの ときに あたらしい なかまが 2人 でた');
D.picks.find(p => p.html.includes('なかまの わく')).go();
assert.strictEqual(D.run.slots, 6, 'わくを かっても ふえない');
D.picks.skip();
assert.strictEqual(D.mode, 'map');
D.offerMates(D.openMap);
const mate2 = D.picks.find(p => p.html.includes('あたらしい なかま'));
assert.ok(mate2 && !mate2.html.includes('いれかえ'), 'わくが あいたのに いれかえに なる');
mate2.go();
assert.strictEqual(Object.keys(D.run.party).length, 6, 'あいた わくに はいらない');
assert.strictEqual(JSON.parse(store[SAVE]).slots, 6, 'わくが セーブされない');
D.newBattle(D.battleDef(0, 'fight'), { node: 0, kind: 'fight', r: 0 });
assert.strictEqual(D.G.slots.length, 6, 'たたかいで 6人 だせない');
console.log('ok  いれかえと なかまの わく');

// ボスを おいかえすと つぎの ステージ（あたらしい ちずの 1だんめから、ハートは 3つに もどる、コイン・レリック・なかまの ごほうび）。
// 3つめの ゴリラで ぜんぶ クリア
Math.random = seeded(11);
D.newRun(); D.openMap();
['クマ', 'ライオン', 'ゴリラ'].forEach((name, act) => {
  assert.strictEqual(D.run.act, act);
  D.run.hearts = 1;
  D.run.path = [D.run.map.nodes.findIndex(n => n.r === D.FLOORS - 1)];
  assert.deepStrictEqual(D.nextNodes(), ['boss']);
  D.goNode('boss');
  assert.strictEqual(D.G.st.name, name + 'の とりで');
  const coins = D.run.coins;
  D.hitBase('ally', 1e9);
  fight(null);
  if (act === 2) return;
  assert.strictEqual(D.mode, 'pick', name + 'に かっても つぎに すすまない');
  assert.strictEqual(D.run.act, act + 1);
  assert.strictEqual(D.run.path.length, 0);
  assert.strictEqual(D.run.hearts, 3, 'ハートが もどらない');
  assert.strictEqual(D.run.coins, coins + 100, 'ボスの コインが もらえない');
  assert.strictEqual(JSON.parse(store[SAVE]).act, act + 1, 'つぎの ステージが セーブされない');
  for (let n = 0; n < 5 && D.mode === 'pick'; n++) D.picks[0].go();
  assert.strictEqual(D.mode, 'map');
  assert.ok(D.nextNodes().every(i => D.run.map.nodes[i].r === 0), 'つぎの ステージが 1だんめから はじまらない');
});
assert.strictEqual(D.mode, 'win', 'ゴリラに かっても クリアに ならない');
assert.strictEqual(store[SAVE], undefined, 'クリアしたのに セーブが のこっている');
console.log('ok  3つの ステージと ボス');

// レリックと レベルが なかまに きく
D.run.relics = ['pepper', 'shell', 'coupon'];
D.run.party.piyo = 3;
D.newBattle(D.battleDef(0, 'fight'), { node: 0, kind: 'fight', r: 0 });
const e = D.spawn('ally', 'piyo'), u = D.UNITS.piyo;
assert.ok(Math.abs(e.atk - u.atk * D.LV_MUL[3] * 1.3) < 1e-9, 'こうげきが つよく ならない');
assert.ok(Math.abs(e.max - u.hp * D.LV_MUL[3] * 1.3) < 1e-9, 'HPが ふえない');
console.log('ok  レリックと レベル');

// はじけまめ：まめぴよが いる ときだけ でる。まめが あたると、ちかくの てき 1たいにも はんぶん（はなれた てきには とばない）
D.run.relics = []; D.run.party = { piyo: 1 };
assert.ok(!D.newRelics().includes('hajike'), 'まめぴよが いないのに はじけまめが でる');
D.run.party.mame = 1;
assert.ok(D.newRelics().includes('hajike'), 'まめぴよが いるのに はじけまめが でない');
for (const rel of [[], ['hajike']]) {
  D.newRun(); D.openMap(); D.run.relics = rel; D.run.party.mame = 1;
  D.startBattle(D.nextNodes()[0], 'fight');
  D.G.waves.length = 0;
  const mm = D.spawn('ally', 'mame'), fs3 = [0, 40, 300].map(dx => { const f = D.spawn('foe', 'hebi'); f.x = mm.x + 150 + dx; f.speed = 0; return f; });
  for (let n = 0; n < 30 * 1.5; n++) D.update(1 / 30);
  const lost = fs3.map(f => Math.round(f.max - f.hp)).join(' ');
  assert.strictEqual(lost, rel.length ? '24 12 0' : '24 0 0', 'はじけまめの ダメージが おかしい: ' + lost);
}
console.log('ok  はじけまめ');

// クマの 大わざ：かならず warn びょう てを あげてから たたく。てを あげて いる あいだに コケコッコー！で ふっとばすと とまる
for (const stopIt of [false, true]) {
  D.newRun(); D.openMap(); D.startBattle(D.nextNodes()[0], 'fight');
  D.G.waves.length = 0;
  const kuma = D.spawn('foe', 'kuma', 1.3), kara = D.spawn('ally', 'kara');
  kara.x = kuma.x - 40; kara.speed = 0;
  let upT = 0, slams = 0, stops = 0;
  for (let n = 0; n < 30 * 14; n++) {
    const was = kuma.up;
    if (stopIt && kuma.up && upT > 0.5) { D.G.cannon = 999; D.fireCannon(); }
    D.update(1 / 30);
    if (kuma.up) { upT += 1 / 30; continue; }
    if (was && kuma.st === 'atk') { slams++; assert.ok(upT >= D.MOVES.slam.warn - 0.08, 'てを あげずに 大わざ: ' + upT.toFixed(2)); }
    if (was && kuma.st === 'kb') stops++;
    upT = 0;
  }
  if (stopIt) assert.ok(slams === 0 && stops >= 1, 'コケコッコー！で 大わざが とまらない: ' + slams + ' ' + stops);
  else assert.ok(slams >= 1 && kara.hp < kara.max - 4 * kuma.atk, '大わざが こない: ' + slams);
}
// てを あげた まま おいかえされたら、大わざの しるしは のこらない
D.newRun(); D.openMap(); D.startBattle(D.nextNodes()[0], 'fight'); D.G.waves.length = 0;
const k2 = D.spawn('foe', 'kuma', 1.3), p2 = D.spawn('ally', 'kara'); p2.x = k2.x - 20; p2.speed = 0;   // からぴよの とどく 24 の なか
for (let n = 0; n < 30 * 10 && !k2.up; n++) D.update(1 / 30);
assert.ok(k2.up, 'クマが てを あげない');
k2.hp = 1;
for (let n = 0; n < 30 * 3 && k2.st !== 'gone'; n++) D.update(1 / 30);
assert.ok(k2.st === 'gone' && !k2.up, 'おいかえされても てを あげた まま: ' + JSON.stringify([k2.st, k2.up, k2.hp, p2.st, p2.hp, D.mode]));
console.log('ok  クマの 大わざ');

// ボスの カットイン：ステージの ボスが でると カットイン。その あいだは 時間が とまり、ボタンも きかない。おわると つづきから。中ボスには でない
for (const [act, kind, want] of [[0, 'boss', true], [0, 'elite', false]]) {
  D.debugBattle({ act, r: kind === 'boss' ? D.FLOORS : 3, kind, party: { piyo: 1 } });
  D.G.foe.hp = D.G.foe.max * 0.6; D.G.grain = 400;
  for (let n = 0; n < 30 && !D.G.bossOut; n++) D.update(1 / 30);
  assert.ok(D.G.bossOut, 'ボスが でない');
  if (!want) { assert.ok(!D.G.cutin, '中ボスに カットインが でた'); continue; }
  assert.ok(D.G.cutin, 'ボスの カットインが でない');
  const snap = () => JSON.stringify([D.G.t, D.G.grain, D.G.cannon, D.G.ents.map(e => [e.type, e.x, e.hp, e.st]), D.G.shots.length, D.G.waves.map(w => w.next)]);
  const before = snap();
  D.deploy(0); D.fireCannon(); D.upgradePurse();
  for (let n = 0; n < 30; n++) D.update(1 / 30);
  assert.strictEqual(snap(), before, 'カットインの あいだに 時間が すすんだ／ボタンが きいた');
  for (let n = 0; n < 30; n++) D.update(1 / 30);
  const t0 = D.G.t;
  D.update(1 / 30);
  assert.ok(D.G.t > t0, 'カットインの あとで 時間が すすまない');
}
console.log('ok  ボスの カットイン');

// ゴリラの 大わざ：しょうげきはが おしろまで はしって、とおった なかま ぜんいん（とんで いても）と おしろに あたる。てを あげて いる あいだに とめると でない
for (const stopIt of [false, true]) {
  D.newRun(); D.openMap(); D.run.party.king = 1; D.startBattle(D.nextNodes()[0], 'fight'); D.G.waves.length = 0;
  const go = D.spawn('foe', 'gorira', 1.3), kara = D.spawn('ally', 'kara'), far = D.spawn('ally', 'piyo'), sky = D.spawn('ally', 'king');
  kara.x = go.x - 40; far.x = 300; sky.x = 500; for (const a of [kara, far, sky]) a.speed = 0;
  go.hits = D.MOVES.quake.every - 1;   // つぎの こうげきが 大わざ
  const home = D.G.home.hp;
  let upT = 0, quakes = 0;
  for (let n = 0; n < 30 * 9; n++) {
    if (stopIt && go.up && upT > 0.5) { D.G.cannon = 999; D.fireCannon(); }
    D.update(1 / 30);
    upT = go.up ? upT + 1 / 30 : 0;
    quakes = Math.max(quakes, D.G.quakes.length);
  }
  const lost = [far.max - far.hp, sky.max - sky.hp, home - D.G.home.hp].map(Math.round).join(' '), dmg = Math.round(go.atk * D.MOVES.quake.mul);
  if (stopIt) assert.strictEqual(lost, '0 0 0', 'とめたのに しょうげきはが きた: ' + lost);
  else assert.strictEqual(lost, [dmg, dmg, dmg].join(' '), 'しょうげきはが ぜんいんと おしろに あたらない: ' + lost + '（' + dmg + '）');
}
console.log('ok  ゴリラの 大わざ');

// ライオンの 大わざ：かがんで から とっしん。からぴよに ぶつかると とまって、その うしろの なかまと おしろは ぶじ。
// からぴよが いないと おしろまで いって、とちゅうの なかまと おしろに あたる。とんで いる なかまの 下は くぐる
for (const wall of [true, false]) {
  D.newRun(); D.openMap(); D.run.party.king = 1; D.startBattle(D.nextNodes()[0], 'fight'); D.G.waves.length = 0;
  const li = D.spawn('foe', 'raion', 1.3), a = D.spawn('ally', 'piyo'), b = D.spawn('ally', 'piyo'), sky = D.spawn('ally', 'king');
  li.x = 900; a.x = 820; b.x = 300; sky.x = 600; li.hits = D.MOVES.dash.every - 1;
  const k = wall ? D.spawn('ally', 'kara') : null; if (k) k.x = 500;
  for (const x of [a, b, sky, k]) if (x) x.speed = 0;
  const home = D.G.home.hp;
  let dashed = false;
  for (let n = 0; n < 30 * 8; n++) { D.update(1 / 30); dashed = dashed || li.st === 'dash'; }
  const hurt = x => x.hp < x.max;
  assert.ok(dashed && hurt(a) && !hurt(sky), 'ライオンが とっしん しない: ' + [dashed, a.hp, sky.hp]);
  if (wall) assert.ok(hurt(k) && k.st !== 'kb' && !hurt(b) && D.G.home.hp === home, 'からぴよで とまらない: ' + [k.hp, k.st, b.hp, D.G.home.hp]);
  else assert.ok(hurt(b) && D.G.home.hp < home, 'おしろまで とどかない: ' + [b.hp, D.G.home.hp]);
}
console.log('ok  ライオンの 大わざ');

// コケコッコー！で てきが ふっとぶ
D.newRun(); D.openMap();
D.goNode(D.nextNodes()[0]);
for (let n = 0; n < 30 * 8; n++) D.update(1 / 30);
const foe = D.G.ents.find(x => x.side === 'foe' && x.st !== 'gone');
assert.ok(foe, 'てきが でていない');
D.G.cannon = 999;
D.fireCannon();
assert.strictEqual(D.G.cannon, 0);
let flew = false;
for (let n = 0; n < 30 * 1.2; n++) { D.update(1 / 30); flew = flew || foe.st === 'kb' || foe.st === 'gone'; }
assert.ok(flew, 'コケコッコー！の 波が とどいても ふっとばない: ' + foe.st);
console.log('ok  コケコッコー！');

// おしろが はんぶんを きると、おしろが じぶんで コケコッコー！（1回だけ。4ぶんの1で もう1回）
D.newRun(); D.openMap();
D.goNode(D.nextNodes()[0]);
const waves = () => D.G.fx.filter(f => f.k === 'wave').length;
D.hitBase('foe', D.G.home.max * 0.4);
assert.strictEqual(waves(), 0, 'まだ はんぶん あるのに コケコッコー！した');
D.hitBase('foe', D.G.home.max * 0.2);
D.hitBase('foe', 1);
assert.strictEqual(waves(), 1, 'おしろが はんぶんを きっても コケコッコー！しない');
D.hitBase('foe', D.G.home.max * 0.3);
assert.strictEqual(waves(), 2, 'おしろが 4ぶんの1を きっても コケコッコー！しない');
assert.ok(D.mateCard('king').includes('class="gic"></i>600') && D.mateCard('king').includes('えさばこを'), 'なかまの カードに つぶが 出ない');
console.log('ok  おしろの コケコッコー！');
// ステージ2・3 の あたらしい てき：サイは むれ（3びき）で でる。ゾウは おしかえす（kb が 1 の からぴよ・きしぴよは おされない）
Math.random = seeded(13);
D.newRun(); D.openMap();
assert.ok(!D.battleDef(5, 'fight', 0).waves.some(w => w[0] === 'sai' || w[0] === 'zou'), 'ステージ1 に あたらしい てきが いる');
D.run.act = 1;
D.startBattle(D.nextNodes()[0], 'fight');
const herd = D.G.waves.find(w => w.type === 'sai');
assert.ok(herd, 'ステージ2 に サイが いない');
herd.next = 0; D.update(1 / 30);
assert.strictEqual(D.G.ents.filter(x => x.type === 'sai').length, 3, 'サイが むれで でない');
D.run.act = 2;
D.startBattle(D.nextNodes()[0], 'fight');
assert.ok(D.G.waves.some(w => w.type === 'zou'), 'ステージ3 に ゾウが いない');
D.G.waves.length = 0;   // ほかの てきは ださない
const zou = D.spawn('foe', 'zou'), piyo = D.spawn('ally', 'piyo'), kara = D.spawn('ally', 'kara');
piyo.x = kara.x = zou.x - 30;
let pushed = false, karaPushed = false;
for (let n = 0; n < 30 * 1.5; n++) { D.update(1 / 30); pushed = pushed || piyo.st === 'kb'; karaPushed = karaPushed || kara.st === 'kb'; }
assert.ok(pushed, 'ゾウが ぴよを おしかえさない');
assert.ok(!karaPushed, 'ゾウが からぴよを おしかえした');
console.log('ok  サイの むれと ゾウ');

// ハートが なくなっても、ステージ2 から あとは その ステージの はじめから（なかま・レリック・コイン・ハートは はいった ときの まま、ちずは あたらしく）。
// ステージ1 で なくなると セーブは きえて、つぎの ぼうけんに なかまを ひとり つれて いける
Math.random = seeded(17);
D.newRun();
Object.assign(D.run, { act: 1, party: { piyo: 2, kara: 1, kokko: 2 }, relics: ['bento'], coins: 77, hearts: 4 });
D.openMap();
Object.assign(D.run, { coins: 5, hearts: 1 }); D.run.party.kokko = 3;
D.goNode(D.nextNodes()[0]); D.hitBase('foe', 1e9); fight(null);
assert.strictEqual(D.mode, 'lose'); assert.strictEqual(D.run.hearts, 0);
const back = JSON.parse(store[SAVE] || 'null');
assert.ok(back && back.act === 1 && back.path.length === 0 && back.hearts === 4 && back.coins === 77 && back.party.kokko === 2 && back.relics[0] === 'bento', 'ステージの はじめに もどらない: ' + store[SAVE]);
D.stageAgain();
assert.strictEqual(D.mode, 'map'); assert.strictEqual(D.run.act, 1);
assert.ok(D.nextNodes().every(i => D.run.map.nodes[i].r === 0), 'ステージの 1だんめから はじまらない');
D.newRun(); D.openMap();
D.run.party.kokko = 2; D.run.hearts = 1;
D.goNode(D.nextNodes()[0]); D.hitBase('foe', 1e9); fight(null);
assert.strictEqual(store[SAVE], undefined, 'ステージ1 で おわったのに セーブが のこっている');
D.carryMate();
assert.strictEqual(D.mode, 'pick'); assert.strictEqual(D.picks.length, 1, 'つれて いける なかまが おかしい');
D.picks[0].go();
assert.deepStrictEqual(D.run.party, { piyo: 1, kara: 1, kokko: 1 }, 'つれて いった なかまが いない');
assert.strictEqual(D.run.act, 0); assert.strictEqual(D.mode, 'map');
console.log('ok  やりなおしと つれて いく なかま');
// ステージ3 の とりでの たいほう：うつ まえに しらせて、てきを まんなかに 3びき おとす（ステージ1・2 には ない）
Math.random = seeded(19);
D.newRun(); D.openMap();
assert.ok(!D.battleDef(3, 'fight', 1).gun && !D.battleDef(3, 'fight', 0).gun, 'ステージ1・2 に たいほうが ある');
assert.ok(D.battleDef(3, 'fight', 2).gun && D.battleDef(8, 'boss', 2).gun, 'ステージ3 に たいほうが ない');
D.run.act = 2;
D.startBattle(D.nextNodes()[0], 'fight');
D.G.waves.length = 0;
D.G.gun.next = D.G.t + 2.5;
for (let n = 0; n < 30 * 4; n++) D.update(1 / 30);
const dropped = D.G.ents.filter(x => x.type === 'hebi' && x.side === 'foe');
assert.strictEqual(dropped.length, 3, 'たいほうで てきが 3びき おちない');
assert.ok(dropped.every(x => Math.abs(x.x - D.G.len / 2) < D.G.len * 0.2), 'まんなかに おちない: ' + dropped.map(x => Math.round(x.x)));
console.log('ok  とりでの たいほう');
// はやおくり：てきが いない あいだは 2ばいそく。てきが いる・たいほうの よこく・おちて くる あいだ・カットインの あいだは ふつう
D.debugBattle({ act: 0, r: 3, kind: 'fight', party: { piyo: 1 } });
D.G.waves.length = 0;
assert.ok(D.fast(), 'てきが いないのに はやおくりに ならない');
const ff = D.spawn('foe', 'hebi');
assert.ok(!D.fast(), 'てきが いるのに はやおくり');
ff.st = 'gone';
assert.ok(D.fast(), 'てきが かえったのに はやおくりに もどらない');
D.debugBattle({ act: 2, r: 3, kind: 'fight', party: { piyo: 1 } });
D.G.waves.length = 0; D.G.gun.next = D.G.t + D.GUN.warn + 0.5;
assert.ok(D.fast(), 'ステージ3 で てきが いないのに はやおくりに ならない');
const seenFF = { warn: false, lob: false };
for (let n = 0; n < 30 * 4 && !D.G.ents.some(e => e.side === 'foe'); n++) {
  D.update(1 / 30);
  if (D.G.gun.warned) { seenFF.warn = true; assert.ok(!D.fast(), 'たいほうの よこくで はやおくり'); }
  if (D.G.lobs.length) { seenFF.lob = true; assert.ok(!D.fast(), 'ヘビが おちて くる あいだに はやおくり'); }
}
assert.ok(seenFF.warn && seenFF.lob, 'たいほうの よこく・おちて くる ところを とおらない: ' + JSON.stringify(seenFF));
assert.ok(!D.fast(), 'おちた ヘビが いるのに はやおくり');
D.debugBattle({ act: 0, r: D.FLOORS, kind: 'boss', party: { piyo: 1 } });
D.G.waves.length = 0; D.G.foe.hp = D.G.foe.max * 0.6;
for (let n = 0; n < 30 && !D.G.cutin; n++) D.update(1 / 30);
assert.ok(D.G.cutin, 'ボスの カットインが でない');
const tCut = D.G.t;
for (let n = 0; n < 10; n++) { assert.ok(!D.fast(), 'カットインの あいだに はやおくり'); D.update(1 / 30); }
assert.strictEqual(D.G.t, tCut, 'カットインの あいだに 時間が すすんだ');
console.log('ok  はやおくり');
// ラッシュタイム：RUSH.at びょうを すぎると、えさ・コケコッコー！・てきの でかたが はやく なり、バナーが でる
D.debugBattle({ act: 0, r: 3, kind: 'fight', party: { piyo: 1 } });
D.G.ents.length = 0;
const rushRate = () => {   // 1コマで ふえる えさと コケコッコー！、てきの つぎに でる までの びょう
  D.G.grain = 0; D.G.cannon = 0; D.G.ents.length = 0; const w = D.G.waves[0]; w.next = D.G.t;
  D.update(1 / 30); return [D.G.grain, D.G.cannon, w.next - D.G.t + 1 / 30];
};
while (D.G.t < D.RUSH.at - 1) { D.G.ents.length = 0; D.update(1 / 30); }   // てきは けして、たたかいを おわらせない
assert.ok(!D.G.rush, 'はやすぎる ラッシュ');
const rBefore = rushRate();
for (let n = 0; n < 60 && !D.G.rush; n++) { D.G.ents.length = 0; D.update(1 / 30); }
assert.ok(D.G.rush, 'ラッシュが はじまらない');
// はじまりは オレンジの 帯。あそびは とめない（時間・えさ・なかまを だす のは そのまま）。ふだの ばいりつは RUSH から
assert.ok(D.G.rushBand && D.G.rushBand.t < D.G.rushBand.life, 'ラッシュの 帯が でない');
assert.ok(!D.G.banner || D.G.banner.s !== 'ラッシュ タイム！', 'ラッシュで もじだけの バナーが でた');
assert.strictEqual(D.rushTag(), 'えさ×1.5');
{
  const t0 = D.G.t, b0 = D.G.rushBand.t; D.G.grain = 0; D.G.cool = {};
  D.update(1 / 30); D.draw();
  assert.ok(D.G.t > t0 && D.G.rushBand.t > b0 && D.G.grain > 0, '帯の あいだに あそびが とまった');
  D.G.grain = 1e4; const n0 = D.G.ents.length; D.deploy(0);
  assert.ok(D.G.ents.length > n0, '帯の あいだに なかまを だせない');
  for (let n = 0; n < 30 * 3; n++) { D.G.ents.length = 0; D.update(1 / 30); if (n % 10 === 0) D.draw(); }
  assert.ok(D.G.rushBand.t >= D.G.rushBand.life, '帯が きえない');
}
const rAfter = rushRate();
['えさ', 'コケコッコー！'].forEach((n, i) => assert.ok(Math.abs(rAfter[i] / rBefore[i] - D.RUSH[i ? 'cannon' : 'grain']) < 1e-6, n + 'が はやく ならない: ' + rBefore[i] + "→" + rAfter[i]));
assert.ok(Math.abs(rBefore[2] / rAfter[2] - D.RUSH.foe) < 1e-6, 'てきが はやく でない: ' + rBefore[2] + "→" + rAfter[2]);
// むずかしい モードでは RUSH.hard の ばいりつ（ふだも）
D.G.hard = true;
const rHard = rushRate();
['grain', 'cannon'].forEach((k, i) => assert.ok(Math.abs(rHard[i] / rBefore[i] - D.RUSH.hard[k]) < 1e-6, 'むずかしいの ラッシュ ' + k + ': ' + rBefore[i] + '→' + rHard[i]));
assert.ok(Math.abs(rBefore[2] / rHard[2] - D.RUSH.hard.foe) < 1e-6, 'むずかしいの ラッシュ foe');
assert.strictEqual(D.rushTag(), 'えさ×' + D.RUSH.hard.grain);
assert.notStrictEqual(D.RUSH.hard.grain, D.RUSH.grain, 'むずかしいの えさの ばいりつが ふつうと おなじ（この テストが ためせない）');
D.G.hard = false;
// ボスの バナーが でて いる あいだは まって から
D.debugBattle({ act: 0, r: D.FLOORS, kind: 'boss', party: { piyo: 1 } });
D.G.waves.length = 0; D.G.t = D.RUSH.at - 0.1; D.G.foe.hp = D.G.foe.max * 0.6;
for (let n = 0; n < 10; n++) D.update(1 / 30);
assert.ok(D.G.cutin && !D.G.rush, 'ボスの カットイン・こつより さきに ラッシュ');
for (let n = 0; n < 30 * 8 && !D.G.rush; n++) D.update(1 / 30);
assert.ok(D.G.rush && D.G.rushBand, 'ボスの こつの あとに ラッシュが はじまらない');
// 帯の とちゅうで ボスが でたら 帯は おわる（ボスの こつを かくさない）
D.debugBattle({ act: 0, r: D.FLOORS, kind: 'boss', party: { piyo: 1 } });
D.G.waves.length = 0; D.G.banner = null; D.G.t = D.RUSH.at - 0.01; D.update(1 / 30);
assert.ok(D.G.rushBand && D.G.rushBand.t < D.G.rushBand.life, 'ラッシュの 帯が でない（ボス）');
D.G.foe.hp = D.G.foe.max * 0.69; D.update(1 / 30);
assert.ok(D.G.cutin && D.G.bossOut, 'ボスが でない');
while (D.G.cutin && D.G.cutin.t < D.G.cutin.life) D.update(1 / 30);
for (let n = 0; n < 18; n++) D.update(1 / 30);
assert.ok(D.G.banner && D.G.banner.t < D.G.banner.life, 'ボスの こつが でて いない');
assert.ok(D.G.rushBand.t >= D.G.rushBand.life, 'ボスの こつの うえに ラッシュの 帯が のこって いる');
console.log('ok  ラッシュタイム');
// 見せ場の 演出（見た目だけ）：かち・コケコッコー！・ボスを おいかえす・おしろの ピンチ
{
  // かち：星の かずは おしろの のこりの HP。カードに なるまで WIN_T、タップで とばせる、なかまは ばんざい
  const winAt = hp => {
    D.debugBattle({ act: 0, r: 1, kind: 'fight', party: { piyo: 1 } });
    D.G.waves.length = 0; D.G.home.hp = D.G.home.max * hp; D.deploy(0); D.update(1 / 30);
    D.hitBase('ally', 1e9); return D.G.rank;
  };
  assert.deepStrictEqual([winAt(1), winAt(0.5), winAt(0.2)], [3, 2, 1], 'かちの 星の かず');
  assert.strictEqual(D.G.endT, D.WIN_T);
  assert.ok(!D.skipWin(), 'かった すぐ あとに とばせた（おした ゆびの つづき）');
  let n = 0;
  for (; D.mode === 'playing' && n < 30 * 5; n++) { D.update(1 / 30); D.draw(); if (n === 30) assert.ok(D.G.ents.some(e => e.st === 'cheer'), 'なかまが ばんざい しない'); }
  assert.ok(Math.abs(n / 30 - D.WIN_T) < 0.1, 'カードまでの ながさ: ' + n / 30);
  winAt(1); for (let i = 0; i < 15; i++) D.update(1 / 30);
  assert.ok(D.skipWin(), 'タップで とばせない'); D.update(1 / 30);
  assert.notStrictEqual(D.mode, 'playing', 'とばしても カードに ならない');
  // コケコッコー！：おすと CHARGE_T とめて ためる（波は すぐ できる＝けっかは まえと おなじ）。じどうの ときは とめない
  D.debugBattle({ act: 0, r: 1, kind: 'fight', party: { piyo: 1 } });
  D.update(1 / 30); D.G.cannon = D.G.cannonCd; D.fireCannon();
  assert.ok(Math.abs(D.stopT - D.CHARGE_T) < 1e-9 && D.G.charge && D.G.koke, 'コケコッコー！で ためない');
  assert.ok(D.G.fx.some(f => f.k === 'wave'), '波が できない');
  assert.ok(!D.G.banner || D.G.banner.s !== 'コケコッコー！', '共通の バナーが でた');
  D.draw();
  D.debugBattle({ act: 0, r: 1, kind: 'fight', party: { piyo: 1 } });
  D.update(1 / 30); const s0 = D.stopT; D.hitBase('foe', D.G.home.max * 0.55);
  assert.ok(D.G.kick && !D.G.charge && D.stopT === s0, 'じどうの コケコッコー！で とまった');
  // ピンチ：HP が PINCH より すくない あいだ
  assert.ok(!D.pinch()); D.hitBase('foe', D.G.home.hp - D.G.home.max * (D.PINCH - 0.01)); assert.ok(D.pinch(), 'ピンチに ならない'); D.draw();
  // ボス：ステージの ボスは スロー・えさぶくろ・よろこぶ、中ボスは もじ だけ。もらえる えさは まえと おなじ
  for (const [kind, r, top] of [['boss', D.FLOORS, true], ['elite', 2, false]]) {
    D.debugBattle({ act: 0, r, kind, party: { piyo: 1 } });
    D.G.waves.length = 0; D.G.foe.hp = D.G.foe.max * 0.6;
    while (!D.G.ents.some(e => e.boss)) D.update(1 / 30);
    while (D.G.cutin && D.G.cutin.t < D.G.cutin.life) D.update(1 / 30);
    const b = D.G.ents.find(e => e.boss); D.G.grain = 0; D.damage(b, b.hp + 1);
    assert.strictEqual(D.G.grain, b.d.grain, 'ボスの えさが かわった');
    assert.ok(D.G.ko && !D.G.ko.mid === top, kind + ' の よって スロー（中ボスは もじ だけ）');
    assert.strictEqual(D.G.fx.some(f => f.k === 'bag'), top, kind + ' の えさぶくろ');
    for (let i = 0; i < 30; i++) { D.update(1 / 30); D.draw(); }
  }
}
console.log('ok  見せ場の 演出');
// ふだんの 手ごたえ：ふっとび・つよい 一撃・ざこを おいかえす・乱戦の 音（2026-12-05）
{
  const duel = (u, foe) => {
    D.debugBattle({ act: 0, r: 1, kind: 'fight', party: { [u]: 1 } }); D.G.waves.length = 0; D.update(1 / 30);
    const a = D.spawn('ally', u, 0, 300), o = D.spawn('foe', foe, 0, 320), far = D.spawn('ally', 'piyo', 0, 150);
    return { a, o, far };
  };
  // 1. ふっとびの さかいめ：2たい だけ とまって（ほかは うごく）、そのあと とぶ。画面は ゆらさない
  let { a, o, far } = duel('piyo', 'inoshishi');
  const x0 = o.x, fx0 = far.x; D.G.shk = null;
  a.stun = 99; o.hp = o.max / 2 + 5; D.damage(o, 10, a);
  assert.strictEqual(o.st, 'kb', 'ふっとばない');
  assert.ok(Math.abs(o.frz - D.FRZ.min) < 1e-9 && Math.abs(a.frz - D.FRZ.min) < 1e-9, 'ぴよの ふっとびの 止めが FRZ.min で ない: ' + o.frz);
  assert.ok(!D.G.shk, 'ぴよの ふっとびで 画面が ゆれた');
  D.update(1 / 30);
  assert.strictEqual(o.x, x0, 'とめて いる あいだに とんだ'); assert.ok(far.x > fx0, 'ほかの なかままで とまった');
  for (let i = 0; i < 30 && o.st === 'kb'; i++) D.update(1 / 30);
  assert.ok(Math.abs(Math.abs(o.x - x0) - D.KB_DIST[0]) < 3, 'ぴよの ふっとぶ きょり: ' + Math.abs(o.x - x0));
  D.draw();
  // 2. つよい 一撃：止めは 20＋こうげき力×0.8 ミリびょう（上限 90）。画面は ゆれ（中）、ゆれて いる あいだは かさねない。ふっとびは とおく
  ({ a, o } = duel('king', 'zou'));
  D.G.shk = null; D.damage(o, 60, a);
  assert.ok(Math.abs(o.frz - 0.068) < 1e-9 && Math.abs(a.frz - 0.068) < 1e-9, 'こうげき力 60 の 止め: ' + o.frz);
  assert.ok(D.G.shk && D.G.shk.a === 4, 'つよい 一撃で ゆれない');
  const shk = D.G.shk; D.update(1 / 30); D.damage(o, 60, a);
  assert.strictEqual(D.G.shk, shk, 'ゆれて いる あいだに ゆれを かさねた');
  ({ a, o } = duel('king', 'zou')); const xz = o.x;
  a.stun = 99; D.damage(o, 200, a); assert.ok(Math.abs(o.frz - D.FRZ.max) < 1e-9, '止めの 上限');
  for (let i = 0; i < 40 && o.st === 'kb'; i++) D.update(1 / 30);
  assert.ok(Math.abs(Math.abs(o.x - xz) - D.KB_DIST[1]) < 5, 'つよい ふっとびの きょり: ' + Math.abs(o.x - xz));
  ({ a, o } = duel('piyo', 'zou')); D.G.shk = null; D.damage(o, 10, a);
  assert.ok(!(o.frz > 0) && !(a.frz > 0) && !D.G.shk, 'よわい ヒットで とまった・ゆれた');
  D.G.shk = null; D.hitBase('ally', 60); assert.ok(D.G.shk && D.G.shk.a === 2, 'とりでへの つよい 一撃で ゆれない');
  D.G.shk = null; D.hitBase('ally', 10); assert.ok(!D.G.shk, 'とりでへの よわい 一撃で ゆれた');
  // 3. ざこを おいかえす：2たい ちょっと とめて、ちいさな 星 5こ・けむり 0.8びょう・はずむ えさ。ボスは まえの まま
  ({ a, o } = duel('piyo', 'hebi')); D.G.fx.length = 0; D.G.snd.poof = -9;
  D.damage(o, o.hp + 1, a);
  assert.ok(Math.abs(o.frz - D.FRZ.defeat) < 1e-9 && Math.abs(a.frz - D.FRZ.defeat) < 1e-9, 'おいかえした ときの 止め');
  const st = D.G.fx.find(f => f.k === 'stars'), bm = D.G.fx.find(f => f.k === 'boom'), tx = D.G.fx.find(f => f.k === 'text');
  assert.ok(st && st.ps.length === 5 && bm && bm.life === 0.8 && tx && tx.hop, 'おいかえした ときの 星・けむり・えさ');
  for (let i = 0; i < 10; i++) D.draw();
  const o2 = D.spawn('foe', 'hebi', 0, 320); D.G.fx.length = 0; D.damage(o2, o2.hp + 1, a);
  assert.ok(!D.G.fx.some(f => f.k === 'stars'), 'つづけて おいかえすと 星が ふえすぎる');
  // 4. 乱戦の 音：しゅるいごとに SND_GAP びょうに 1かい。ヒットの 音は まえと ちがう しゅるい。つよい 一撃の ドンは べつに かぞえる
  ({ a, o } = duel('piyo', 'zou'));
  const v = []; for (let i = 0; i < 6; i++) { D.G.snd.hit = -9; D.damage(o, 1, a); v.push(D.hitV); }
  assert.ok(v.every((x, i) => !i || x !== v[i - 1]), 'おなじ ヒットの 音が つづいた: ' + v);
  D.G.snd.hit = D.G.t; const h = D.G.snd.hit; D.damage(o, 1, a); assert.strictEqual(D.G.snd.hit, h, 'SND_GAP の なかで ヒットの 音が なった');
  D.G.t += D.SND_GAP + 1e-6; D.damage(o, 1, a); assert.ok(D.G.snd.hit > h, 'SND_GAP の あとに ヒットの 音が ならない');
  D.G.snd.thud = D.G.t; D.G.snd.thudBig = -9; D.damage(o, 60, a);
  assert.strictEqual(D.G.snd.thudBig, D.G.t, 'つよい 一撃の ドンが ふつうの ドンの 間に まけた');
  D.G.snd.hit = D.G.t; const hv = D.hitV; D.damage(o, 1, a); assert.strictEqual(D.hitV, hv, '間引いて ならさなかった ヒットで しゅるいが かわった');
  // Sol の レビューの さいげん：あとから たたいた がわも とまる・波は つよい 一撃に しない・ゴリラの しょうげきはは とおくへ
  ({ a, o } = duel('king', 'zou')); const a2 = D.spawn('ally', 'king', 0, 290);
  D.damage(o, 90, a); D.damage(o, 90, a2);
  assert.ok(a2.frz > 0, 'あとから たたいた がわが とまらない');
  D.debugBattle({ act: 0, r: 1, kind: 'fight', party: { piyo: 1 } }); D.G.waves.length = 0; D.update(1 / 30);
  const h1 = D.spawn('foe', 'zou', 0, 300); D.G.shk = null;
  D.waveHit({ x: 0, t: 1, life: 1, hit: new Set() });
  assert.ok(Math.abs(h1.kbV * 0.45 - D.KB_DIST[0]) < 1e-6 && D.G.snd.thudBig === undefined, 'コケコッコー！の 波が つよい 一撃に なった');
  // コケコッコー！の 波：あたった てきは 1たいずつ WAVE_FRZ.t とまって おおきく ふるえる（おいかえした ざこも）。画面ぜんたいの 止めは さいしょの 1かいだけ。ボスを おいかえした ときは とめない
  assert.ok(Math.abs(h1.frz - D.WAVE_FRZ.t) < 1e-9 && h1.frzA === D.WAVE_FRZ.a && h1.st === 'kb', '波で ふっとぶ てきが とまらない');
  D.debugBattle({ act: 0, r: 1, kind: 'fight', party: { piyo: 1 } }); D.G.waves.length = 0; D.update(1 / 30);
  const ws = [0, 1, 2].map(i => D.spawn('foe', 'hebi', 0, 300 + i * 30)); D.G.fireT = -9;
  const fxN = D.G.fx.length, wf = { x: 0, t: 1, life: 1, hit: new Set() }; D.waveHit(wf);
  assert.ok(ws.every(e => e.st === 'gone' && Math.abs(e.frz - D.WAVE_FRZ.t) < 1e-9), '波で おいかえした ざこが とまらない');
  assert.ok(Math.abs(D.stopT - D.STOP.cannon) < 1e-9, '波の さいしょの 止め: ' + D.stopT);
  assert.deepStrictEqual(D.G.fx.slice(fxN).filter(f => f.k === 'stars').map(f => f.ps.length), [D.WAVE_FRZ.stars], '波で おいかえした ときの 星（ふつうの 星と かさならない・gap の なかは 1かい）');
  const y0 = ws[0].x; for (let i = 0; i < 3; i++) D.update(1 / 30);   // とめて いる あいだは とんで いかない
  assert.strictEqual(ws[0].x, y0, '波で おいかえした ざこが すぐ とんだ');
  const w4 = D.spawn('foe', 'hebi', 0, 400); D.waveHit(wf); assert.ok(w4.frz > 0, 'あとから きた てきも とまる');
  D.debugBattle({ act: 0, r: D.FLOORS, kind: 'boss', party: { piyo: 1 } }); D.G.waves.length = 0;
  const bk = D.spawn('foe', 'kuma', 0, 300); bk.boss = true; bk.hp = 50;
  D.waveHit({ x: 0, t: 1, life: 1, hit: new Set() });
  assert.ok(bk.st === 'gone' && !(bk.frz > 0) && Math.abs(D.stopT - D.STOP.boss) < 1e-9, 'ボスを 波で おいかえした ときの 止めが かわった');
  // Sol の レビュー：さきの 波の 止めが ボスの KO に のこらない・おしろの じどうの 波の 止めは まえの まま
  D.debugBattle({ act: 0, r: D.FLOORS, kind: 'boss', party: { piyo: 1 } }); D.G.waves.length = 0;
  const bk2 = D.spawn('foe', 'kuma', 0, 300); bk2.boss = true; bk2.hp = 150;
  D.waveHit({ x: 0, t: 1, life: 1, hit: new Set() }); assert.ok(bk2.frz > 0 && bk2.st !== 'gone');
  D.damage(bk2, 999); assert.ok(bk2.st === 'gone' && !(bk2.frz > 0), 'さきの 波の 止めで KO した ボスが とばない');
  D.debugBattle({ act: 0, r: 1, kind: 'fight', party: { piyo: 1 } }); D.G.waves.length = 0; D.update(1 / 30);
  D.spawn('foe', 'hebi', 0, 300); D.G.fireT = -9;
  D.waveHit({ x: 0, t: 1, life: 1, hit: new Set(), auto: true });
  assert.ok(Math.abs(D.stopT - D.STOP.cannonAuto) < 1e-9, 'じどうの 波の 止めが かわった: ' + D.stopT);
  ({ a, o } = duel('piyo', 'zou')); o.hp = o.max * 2 / 3 + 1;
  D.G.quakes.push({ x0: 330, x: 330, dir: 1, side: 'ally', dmg: 70, hit: new Set(), t: 0 }); D.update(1 / 30);
  assert.ok(o.st === 'kb' && o.kbV * 0.45 > D.KB_DIST[0] + 20, 'しょうげきはで ふっとぶ きょりが のびない');
}
console.log('ok  ふだんの 手ごたえ');
// ボス（中ボスも）が とりでの まえに いる あいだは、まとめて こうげき（コッコ・ドラゴン・おうさま）でも とりでに とどかない。ボスが いない・おいかえした あとは とどく
for (const [kind, r] of [['boss', D.FLOORS], ['elite', 2]]) for (const u of ['kokko', 'drake', 'king']) {
  D.debugBattle({ act: 0, r, kind, party: { [u]: 1 } }); D.G.waves.length = 0; D.update(1 / 30);
  const a = D.spawn('ally', u, 0, D.foeFace() - 30), hp0 = D.G.foe.hp;
  D.strike(a, D.target(a)); assert.strictEqual(D.G.foe.hp, hp0 - a.atk, u + ' ボスが いない ときに とりでに とどかない');
  const b = D.spawn('foe', D.G.st.boss[0], D.G.st.boss[1], D.foeFace() - 6), bh = b.hp, hp1 = D.G.foe.hp;
  D.strike(a, D.target(a));
  assert.ok(b.hp < bh && D.G.foe.hp === hp1, u + ' ボスを 貫通して とりでに あたった（' + kind + '）');
  b.hp = 1; b.kbLeft = 1; const hp2 = D.G.foe.hp; D.strike(a, D.target(a));
  assert.ok(b.st === 'gone' && D.G.foe.hp === hp2, u + ' ボスへの とどめが とりでにも はいった');
  D.strike(a, D.target(a)); assert.ok(D.G.foe.hp < hp1, u + ' ボスを おいかえした あとに とどかない');
}
// とりでへ とんで いる たま（まめぴよ）は、とちゅうで ボスが でたら とどかない
D.debugBattle({ act: 0, r: D.FLOORS, kind: 'boss', party: { mame: 1 } }); D.G.waves.length = 0; D.update(1 / 30);
const mm = D.spawn('ally', 'mame', 0, D.foeFace() - 60); D.strike(mm, D.target(mm));
assert.ok(D.G.shots.length === 1 && !D.G.shots[0].to, 'まめが とりでへ とばない');
const hpS = D.G.foe.hp; D.spawn('foe', D.G.st.boss[0], D.G.st.boss[1], D.foeFace() - 6);
for (let i = 0; i < 30; i++) D.update(1 / 30);
assert.strictEqual(D.G.foe.hp, hpS, 'とんで いる あいだに でた ボスを 貫通した');
console.log('ok  ボスを 貫通しない');
// Codex の レビュー（2026-12-05）の さいげん
{
  let ts = 1e7; const fr = () => D.frame(ts += 1000 / 60);
  const bossUp = (kind, r) => {
    D.debugBattle({ act: 0, r, kind, party: { piyo: 1 } });
    D.G.waves.length = 0; D.G.foe.hp = D.G.foe.max * 0.6;
    while (!D.G.ents.some(e => e.boss)) D.update(1 / 30);
    while (D.G.cutin && D.G.cutin.t < D.G.cutin.life) D.update(1 / 30);
    return D.G.ents.find(e => e.boss);
  };
  let b;
  const bad = [], chk = f => { try { f(); } catch (e) { bad.push(e.message); } };
  // 2. ボスの スローでも 1かいの update で すすむ ぶんは かわらない（わけかたが かわると かちまけが かわる）
  chk(() => {
    b = bossUp('boss', D.FLOORS); fr(); D.damage(b, b.hp + 1); assert.ok(D.G.ko);
    for (let n = 0; n < 90; n++) { const t0 = D.G.t; fr(); const k = (D.G.t - t0) * 60; assert.ok(Math.abs(k - Math.round(k)) < 1e-6, 'スローで update の すすむ ぶんが かわった: ' + k); }
  });
  // 3. 中ボスの「やっつけた！」・ステージの ボスを おいかえしても、ラッシュの はじまりは かわらない
  chk(() => {
    b = bossUp('elite', 2); D.G.banner = null; D.G.t = D.RUSH.at - 0.1; D.damage(b, b.hp + 1);
    for (let n = 0; n < 6; n++) D.update(1 / 30);
    assert.ok(D.G.rush, '中ボスの もじで ラッシュが おくれた');
    b = bossUp('boss', D.FLOORS); D.G.banner = { s: 'x', t: 0, life: 3.4 }; D.damage(b, b.hp + 1);
    assert.ok(D.G.banner.t < D.G.banner.life, 'ボスを おいかえして こつの バナーの じかんが かわった');
  });
  // 5. コケコッコー！の ためと はじめの 命中の 止めを あわせても 0.5びょう いない
  chk(() => {
    D.debugBattle({ act: 0, r: 1, kind: 'fight', party: { piyo: 1 } }); D.G.waves.length = 0;
    D.spawn('foe', 'hebi', 0, 115); D.G.cannon = D.G.cannonCd; fr(); D.fireCannon();
    let still = 0; for (let n = 0; n < 42; n++) { const t0 = D.G.t; fr(); if (D.G.t === t0) still++; }
    assert.ok(still <= 30, 'コケコッコー！の 止めが ながい: ' + still + 'コマ');
  });
  //    ボスを おいかえして すぐ かっても、かちの えんしゅつには スローが かからない
  chk(() => {
    b = bossUp('boss', D.FLOORS); fr(); D.damage(b, b.hp + 1); D.hitBase('ally', 1e9);
    let nf = 0; while (D.mode === 'playing' && nf < 400) { fr(); nf++; }
    assert.ok(nf <= (D.WIN_T + D.STOP.win) * 60 + 4, 'ボスと とりでが いっしょだと カードまで ながい: ' + (nf / 60).toFixed(2));
  });
  // 6. よる さき（おいかえした ボス・ためる おしろ）は がめんの なか
  chk(() => {
    b = bossUp('boss', D.FLOORS); D.G.cam = 0; D.G.hold = 99; b.x = D.G.len - 150; D.damage(b, b.hp + 1);
    const u = (D.G.ko.x - D.G.cam) / D.viewW(); assert.ok(u >= 0 && u <= 1, 'ボスが がめんの そと: ' + u.toFixed(2));
    D.debugBattle({ act: 0, r: 1, kind: 'fight', party: { piyo: 1 } }); D.G.cam = D.G.len; D.G.hold = 99; D.update(1 / 30);
    D.G.cannon = D.G.cannonCd; D.fireCannon(); const cx = D.chargeX(); assert.ok(cx >= 0 && cx <= D.W, 'おしろの ひかりが がめんの そと: ' + cx);
  });
  // 4. HP の バーは のこりを ぬる（ピンチの ときは 赤く てんめつ）
  chk(() => {
    D.debugBattle({ act: 0, r: 1, kind: 'fight', party: { piyo: 1 } }); D.update(1 / 30);
    fills.length = 0; D.draw(); const nCol = c => fills.filter(x => x === c).length;
    assert.ok(nCol('#6cd24a') >= 2 && nCol('#ff6b5b') >= 2, 'HP の バーの のこりが ぬられない');   // おしろ・とりでの うえの バーと、がめんの 上の バー
    D.G.home.hp = D.G.home.max * 0.2; const seen = new Set();
    for (let n = 0; n < 30; n++) { fills.length = 0; D.update(1 / 30); D.draw(); fills.forEach(c => seen.add(c)); }
    assert.ok(seen.has('#ff3b2f') && seen.has('#ffa59c'), 'ピンチで HP の バーが てんめつ しない');
  });
  assert.deepStrictEqual(bad, [], 'レビューの さいげん');
}
console.log('ok  レビューの さいげん');
// デバッグ：えらんだ ステージ・だん・なかまで たたかい、おわると デバッグに もどる。セーブには さわらない
Math.random = seeded(23);
D.newRun(); D.openMap();
const realSave = store[SAVE];
D.debugBattle({ act: 2, r: D.FLOORS, kind: 'fight', party: { king: 3, knight: 2 }, free: true });
assert.strictEqual(D.G.info.kind, 'boss'); assert.strictEqual(D.G.st.name, 'ゴリラの とりで');
assert.deepStrictEqual(D.G.slots, ['knight', 'king']);
D.update(1 / 30);
assert.ok(D.G.grain >= 1000, 'えさ むげんに ならない: ' + D.G.grain);
D.hitBase('ally', 1e9); fight(null);
assert.strictEqual(D.mode, 'debug', 'おわっても デバッグに もどらない: ' + D.mode);
assert.strictEqual(store[SAVE], realSave, 'デバッグで セーブが かわった');
console.log('ok  デバッグ');
// ?rush で ためしても、ふつうの セーブ（ハート・クリア回数）は かわらない。?rush の なかでは つづきから そのまま あそべる
Math.random = seeded(29);
D.newRun(); D.run.hearts = 3; D.openMap();
const normalSave = store[SAVE], normalWins = store['hiyoko-daisenso-wins'];
global.location = { search: '?rush' };
new Function(js)();
const R = window.__dbg;
delete global.location;
R.run = R.loadRun(); R.openMap();
assert.strictEqual(R.run.hearts, 3, '?rush で つづきから よめない');
R.startBattle(R.nextNodes()[0], 'fight');
R.hitBase('foe', 1e9);   // まける
for (let n = 0; n < 30 * 10 && R.mode === 'playing'; n++) R.update(1 / 30);
assert.strictEqual(R.run.hearts, 2);
assert.strictEqual(R.loadRun().hearts, 2, '?rush の なかの つづきから で ハートが もどった');
assert.strictEqual(store[SAVE], normalSave, '?rush で ふつうの セーブが かわった');
assert.strictEqual(store['hiyoko-daisenso-wins'], normalWins);
assert.strictEqual(D.loadRun().hearts, 3, 'フラグなしで つづきから ハートが へっている');
console.log('ok  ?rush と セーブ');
// ?fx=… で 見せ場を すぐ ためせる。ふつうの セーブ・クリア回数は かわらない
D.newRun(); D.run.coins = 178; D.openMap();   // セーブ ありで ひらく
for (const k of ['win', 'cannon', 'boss', 'midboss', 'pinch', 'knock', 'heavy', 'defeat', 'sound', 'mole', 'hawk']) {
  const before = JSON.stringify(store);
  global.location = { search: '?fx=' + k };
  new Function(js)();
  const F = window.__dbg;
  delete global.location;
  assert.strictEqual(F.mode, 'playing', '?fx=' + k + ' で たたかいに ならない');
  const seen = { ko: false, win: false, pinch: false, kb: false, frz: false, gone: false };
  if (k === 'cannon') F.fireCannon();
  for (let n = 0; n < 30 * 12; n++) {
    F.update(1 / 30); if (n % 5 === 0) F.draw();
    for (const e of F.G.ents) { seen.rein = seen.rein || !!e.rein; seen.hawk = seen.hawk || e.type === 'taka'; seen.kb = seen.kb || e.st === 'kb'; seen.frz = seen.frz || e.frz > 0; seen.gone = seen.gone || (e.side === 'foe' && e.st === 'gone'); }
    seen.ko = seen.ko || !!F.G.ko; seen.win = seen.win || F.G.result === 'win'; seen.pinch = seen.pinch || F.pinch();
  }
  if (k === 'win') assert.ok(seen.win, '?fx=win で かたない');
  if (k === 'boss' || k === 'midboss') assert.ok(seen.ko && seen.win, '?fx=' + k + ' で ボスを おいかえさない');
  if (k === 'pinch') assert.ok(seen.pinch && F.G.result !== 'lose', '?fx=pinch');
  if (k === 'cannon') assert.ok(F.G.cannon === F.G.cannonCd, '?fx=cannon で コケコッコー！が たまらない');
  if (['knock', 'heavy', 'defeat', 'sound'].includes(k)) assert.ok(seen.kb && seen.frz && (k !== 'defeat' || seen.gone) && !F.G.result, '?fx=' + k + ' で ぶつからない: ' + JSON.stringify(seen));
  if (k === 'mole') assert.ok(seen.rein && F.G.hard, '?fx=mole で ぞうえんが でない');
  if (k === 'hawk') assert.ok(seen.hawk && F.G.hard, '?fx=hawk で タカが でない');
  F.newRun(); F.openMap();   // おやすみ → タイトル → はじめから（1. ?fx の なかの ぼうけんも ふつうの セーブには かかない）
  assert.strictEqual(JSON.stringify(store), before, '?fx=' + k + ' で セーブが かわった');
}
console.log('ok  ?fx');
// むずかしい モード：セーブは べつの キー（ふつうの つづきは きえない）
Math.random = seeded(41);
D.hardSel = false; D.newRun(); store[SAVE] = JSON.stringify(Object.assign(JSON.parse(store[SAVE]), { coins: 77 }));
const normalKeep = store[SAVE];
D.hardSel = true; D.newRun(); D.openMap();
assert.ok(D.run.hard && store[SAVE + '-hard'], 'むずかしいの セーブが べつの キーに ない');
assert.strictEqual(store[SAVE], normalKeep, 'むずかしいを はじめたら ふつうの セーブが かわった');
assert.ok(D.loadRun().hard, 'むずかしいを えらぶと むずかしいの つづきが よめない');
D.startBattle(D.nextNodes()[0], 'fight'); D.hitBase('foe', 1e9); fight(null);   // まける → ハートが へる
assert.strictEqual(JSON.parse(store[SAVE + '-hard']).hearts, 2);
D.hardSel = false;
assert.strictEqual(D.loadRun().coins, 77, 'ふつうの つづきが よめない'); assert.ok(!D.loadRun().hard);
assert.strictEqual(store[SAVE], normalKeep, 'むずかしいで まけたら ふつうの セーブが かわった');
assert.ok(!D.battleDef(2, 'fight', 1).waves.some(w => w[0] === 'taka') && !D.battleDef(2, 'fight', 1).rein, 'ふつうに タカか ぞうえんが いる');
console.log('ok  むずかしい：セーブが べつ');
// うしろの ぞうえん：とりでの HP が 80%・40% を きると 1かいずつ。しるし（warn びょう）の あとに じめんから でて、おいかえすまで とりでの HP は ラインで とまる。ステージ1 の 1だんめは 80% だけ
D.hardSel = true;
D.debugBattle({ act: 0, r: 2, kind: 'fight', party: { piyo: 1 }, free: false });
D.G.waves.length = 0;
const reinN = () => D.G.ents.filter(e => e.rein && e.st !== 'gone').length;
D.hitBase('ally', 1e9);
assert.strictEqual(D.G.foe.hp, D.G.foe.max * 0.8, '大きな こうげきで 80% の ラインを とびこした');
assert.ok(D.G.rein.on && !D.G.result, 'ぞうえんが こない');
for (let n = 0; n < 30 * (D.REIN.warn - 0.2); n++) D.update(1 / 30);
assert.strictEqual(reinN(), 0, 'しるしの まえに ぞうえんが でた');
D.hitBase('ally', 500); assert.strictEqual(D.G.foe.hp, D.G.foe.max * 0.8, 'ぞうえんが いるのに とりでの HP が へった');
for (let n = 0; n < 30 * 0.4; n++) D.update(1 / 30);
assert.strictEqual(reinN(), D.REIN.foes[0].length, 'しるしの あとに ぞうえんが でない');
assert.ok(D.G.ents.filter(e => e.rein).every(e => Math.abs(e.x - D.reinX()) < 80), 'ぞうえんが おしろの ちかくに でない');
for (const e of D.G.ents) if (e.rein) D.damage(e, 1e9);
D.update(1 / 30);
assert.ok(!D.G.rein.on, 'ぞうえんを おいかえしても たてが きえない');
D.hitBase('ally', 1e9); assert.strictEqual(D.G.foe.hp, D.G.foe.max * 0.4, '40% の ラインで とまらない');
for (let n = 0; n < 30 * 3; n++) D.update(1 / 30);
for (const e of D.G.ents) if (e.rein) D.damage(e, 1e9);
D.update(1 / 30); D.hitBase('ally', 1e9);
assert.strictEqual(D.G.result, 'win', 'ぞうえんの あと とりでが こわれない');
D.debugBattle({ act: 0, r: 0, kind: 'fight', party: { piyo: 1 }, free: false });
assert.deepStrictEqual(D.G.rein.left, [0.8], 'ステージ1 の 1だんめの ラインが おかしい');
// むずかしいでは おしろの じどうの コケコッコー！は ない
D.hitBase('foe', D.G.home.max * 0.8);
assert.strictEqual(D.G.alarm, 0, 'むずかしいで おしろが じぶんで コケコッコー！');
assert.ok(!D.G.fx.some(f => f.k === 'wave'));
console.log('ok  むずかしい：うしろの ぞうえん と じどうの コケコッコー！なし');
// タカ：ステージ2 から。ちかくで たたく なかまは あたらず、とおくから うてる なかまと コケコッコー！は あたる。なかまの 上を こえて おしろへ
assert.ok(D.battleDef(2, 'fight', 1, true).waves.some(w => w[0] === 'taka') && !D.battleDef(2, 'fight', 0, true).waves.some(w => w[0] === 'taka'), 'タカの でる ステージが おかしい');
D.debugBattle({ act: 1, r: 2, kind: 'fight', party: { piyo: 1, mame: 1, kokko: 1 }, free: true });
D.G.waves.length = 0; D.G.banner = null;
const hawk = D.spawn('foe', 'taka', 0, D.foeFace() - 400);
const near = D.spawn('ally', 'piyo', 0, hawk.x - 20), far = D.spawn('ally', 'mame', 0, hawk.x - 100), kok = D.spawn('ally', 'kokko', 0, hawk.x - 30);
assert.notStrictEqual(D.target(near).o, hawk, 'ぴよが タカを ねらう');
assert.strictEqual(D.target(far).o, hawk, 'まめぴよが タカを ねらわない');
assert.strictEqual(D.target(hawk).o, null, 'タカが なかまを ねらう');
const hp0 = hawk.hp; D.strike(kok, D.target(kok)); assert.strictEqual(hawk.hp, hp0, 'コッコの まとめて こうげきが タカに あたった');
D.strike(far, D.target(far)); for (let n = 0; n < 30; n++) D.update(1 / 30);
assert.ok(hawk.hp < hp0, 'まめぴよの まめが タカに あたらない');
const hp1 = hawk.hp; D.G.cannon = D.G.cannonCd; D.fireCannon(); for (let n = 0; n < 45; n++) D.update(1 / 30);
assert.ok(hawk.hp < hp1 || hawk.st === 'gone', 'コケコッコー！が タカに あたらない');
console.log('ok  むずかしい：タカ');
// むずかしい：なかまが 30人の ときに だすと、いちばん まえの なかまが おうちに かえって いれかわる（ふつうは だせない）
for (const hard of [true, false]) {
  D.hardSel = hard;
  D.debugBattle({ act: 0, r: 2, kind: 'fight', party: { piyo: 1 }, free: true });
  D.G.waves.length = 0;
  for (let i = 0; i < 30; i++) D.spawn('ally', 'piyo', 0, 200 + i * 10);
  const front = D.G.ents.find(e => e.x === 490), n0 = D.G.deployed;
  D.deploy(0);
  const alive = D.G.ents.filter(e => e.side === 'ally' && e.st !== 'gone').length;
  assert.strictEqual(alive, 30);
  assert.strictEqual(D.G.deployed - n0, hard ? 1 : 0, 'なかまが いっぱいの ときの だしかたが おかしい hard=' + hard);
  assert.strictEqual(front.st === 'gone', hard, 'いちばん まえの なかまが かえらない hard=' + hard);
}
D.hardSel = true;
console.log('ok  むずかしい：なかまが いっぱいの ときは いれかわる');
// とおくから うてる なかまが いなければ、なかまの こうほに かならず 1人 でる
for (let s = 1; s <= 40; s++) {
  Math.random = seeded(s * 31);
  D.newRun(); D.run.party = s % 2 ? { piyo: 1, kara: 1 } : { piyo: 1, kara: 1, haya: 1, kokko: 1, shark: 1 };
  D.offerMates(() => {});
  assert.ok(D.picks.some(p => /まめぴよ|カウボーイぴよ|むらさきドラゴン|おうさまぴよ/.test(p.html)), 'とおくから うてる なかまが こうほに ない seed=' + s);
  assert.ok(D.picks.filter(p => p.html.includes('あたらしい なかま')).length <= (s % 2 ? 3 : 1) , 'いっぱいなのに あたらしい なかまが おおい');
}
D.hardSel = false;
console.log('ok  むずかしい：とおくから うてる なかまが かならず でる');
// Sol の レビュー（2026-12-05）の さいげん：むずかしい モード
const boot = q => { global.location = { search: q }; new Function(js)(); delete global.location; return window.__dbg; };
const MODE = 'hiyoko-daisenso-mode';
{
  // 2. ?rush・?fx で えらんだ むずかしいが、ふつうの URL に のこらない
  const keep = store[MODE]; delete store[MODE];
  boot('?rush').setMode(true);
  assert.ok(!boot('').hardSel, '?rush で えらんだ むずかしいが ふつうの URL に のこった');
  boot('?fx=knock').setMode(true);
  assert.ok(!boot('').hardSel, '?fx で えらんだ むずかしいが ふつうの URL に のこった');
  // 3. クリア 0かいでも ?hard なら ふつう ⇄ むずかしい を いったり きたり できる
  const w = store['hiyoko-daisenso-wins']; delete store['hiyoko-daisenso-wins'];
  const H = boot('?hard');
  H.setMode(false);
  assert.ok(!els.modeRow.hidden, '?hard で ふつうを えらぶと きりかえが きえる');
  H.setMode(true); assert.ok(H.hardSel);
  if (w !== undefined) store['hiyoko-daisenso-wins'] = w;
  // 5. むずかしいを えらんで いても ?fx=win・boss・midboss は ふつうで うごいて かつ
  store[MODE] = 'hard';
  for (const k of ['win', 'boss', 'midboss']) {
    const F = boot('?fx=' + k); let won = false;
    for (let n = 0; n < 30 * 12; n++) { F.update(1 / 30); won = won || F.G.result === 'win'; }
    assert.ok(won && !F.G.hard, 'むずかしいを えらんで いると ?fx=' + k + ' で かてない');
  }
  if (keep === undefined) delete store[MODE]; else store[MODE] = keep;
  // 6. ふつうでは なかまが 30人の ときに だしても なにも でない（「なかまが いっぱい！」は ださない）
  D.hardSel = false;
  D.debugBattle({ act: 0, r: 2, kind: 'fight', party: { piyo: 1 }, free: true });
  D.G.waves.length = 0;
  for (let i = 0; i < 30; i++) D.spawn('ally', 'piyo', 0, 200 + i * 10);
  const fx0 = D.G.fx.length; D.deploy(0);
  assert.strictEqual(D.G.fx.length, fx0, 'ふつうで なかまが いっぱいの ときに ひょうじが でた');
  // 4. ぞうえんの しらせは 2かいめ から も バナーで でる（地面の しるしが 画面の そとでも わかる）
  D.hardSel = true;
  D.debugBattle({ act: 0, r: 2, kind: 'fight', party: { piyo: 1 }, free: false });
  D.run.seen = { rein: 1 }; D.G.waves.length = 0; D.G.banner = null;
  D.hitBase('ally', 1e9);
  assert.ok(D.G.banner && /うしろ/.test(D.G.banner.s), '2かいめ からの ぞうえんに しらせが でない');
  D.hardSel = false;
}
console.log('ok  レビューの さいげん（むずかしい）');
// おしらせ：あたらしい じゅん・漢字なし、見る まえは NEW、ひらくと 見た ことに なり、あたらしい おしらせが ふえると また NEW
{
  const N = D.NEWS, K = 'hiyoko-daisenso-news';
  for (let i = 0; i < N.length; i++) {
    assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(N[i].d) && (i === 0 || N[i - 1].d >= N[i].d), 'おしらせが あたらしい じゅんに なって いない: ' + N[i].d);
    assert.ok(!/[\u4e00-\u9fff]/.test(N[i].t), 'おしらせに 漢字が ある: ' + N[i].t);
  }
  delete store[K];
  assert.ok(D.newsUnread(), 'はじめての ときに NEW が でない');
  D.openNews();
  assert.strictEqual(store[K], N[0].d, 'ひらいても 見た ことに ならない');
  assert.ok(!D.newsUnread(), '見た あとも NEW が でる');
  assert.ok(/12がつ 5にち/.test(els.newsList.innerHTML), 'おしらせの 日づけが でない');
  store[K] = '2026-12-01';
  assert.ok(D.newsUnread(), 'あたらしい おしらせが あるのに NEW が でない');
  delete store[K];
}
console.log('ok  おしらせ');
// 先づくりの 一覧：どの ステージ・だん・しゅるい でも battleDef() の てき・ボス・ぞうえん・たいほう・なかまが ぜんぶ 入って いる
{
  const party = { piyo: 1, kara: 2, kokko: 3 };
  for (const hard of [false, true]) for (let act = 0; act < 3; act++) for (let r = 0; r <= D.FLOORS; r++) {
    const kind = r === D.FLOORS ? 'boss' : r % 3 === 0 ? 'elite' : 'fight';
    const st = D.battleDef(r, kind, act, hard);
    const list = D.warmPlan(st, kind, party, act);
    const has = (k, h, white) => list.some(it => it.k === k && Math.abs(it.h - h) < 1e-6 && (white == null || it.white === white));
    for (const k in party) assert.ok(has(k, D.poseH(k, D.UNITS[k], D.unitScale(party[k])), false) && has(k, D.poseH(k, D.UNITS[k], D.unitScale(party[k])), true), 'なかまが ない: ' + k);
    for (const w of st.waves) { const h = D.poseH(w[0], D.FOES[w[0]], 1); assert.ok(has(w[0], h, false) && has(w[0], h, true), 'てきが ない: ' + w[0]); }
    if (st.boss) { const h = D.poseH(st.boss[0], D.FOES[st.boss[0]], D.BOSS_SCALE); assert.ok(has(st.boss[0], h, false) && has(st.boss[0], h, true), 'ボスが ない: ' + st.boss[0]); }
    if (st.rein) for (const fk of (st.boss ? D.REIN.boss : D.REIN.foes)[act]) { const h = D.poseH(fk, D.FOES[fk], 1); assert.ok(has(fk, h, false) && has(fk, h, true), 'ぞうえんが ない: ' + fk); }
    if (st.gun) assert.ok(has(D.GUN.foe, D.FOES[D.GUN.foe].h * 0.9, false), 'たいほうの てきが ない');
  }
}
// つぎの マスが たからばこ・やすみ だけでも、なかまは つくって おく
{
  D.newRun(); D.run.map.nodes.forEach(n => { n.t = 'rest'; });
  const list = D.warmMap();
  for (const k in D.run.party) { const h = D.poseH(k, D.UNITS[k], D.unitScale(D.run.party[k])); assert.ok(list.some(it => it.k === k && Math.abs(it.h - h) < 1e-6), 'たたかいの ない ちずで なかまが ない: ' + k); }
}
console.log('ok  先づくり');
// HP バーの へった ぶん：すぐには ちぢまず 0.3びょう のこり、2びょう いないに ほんたいと おなじに なる。つづけて へっても ちぢみつづける
{
  const b = { hp: 1000, max: 1000 };
  D.trail(b, 1 / 60); assert.strictEqual(b.tr, 1000);
  b.hp = 500; D.trail(b, 1 / 60); assert.strictEqual(b.tr, 1000, 'へった ちょくごに きえた');
  for (let i = 0; i < 12; i++) D.trail(b, 1 / 60);
  assert.strictEqual(b.tr, 1000, '0.3びょう まえに ちぢんだ');
  for (let i = 0; i < 120; i++) D.trail(b, 1 / 60);
  assert.strictEqual(b.tr, 500, '2びょう いないに ほんたいと おなじに ならない: ' + b.tr);
  // まいコマ すこしずつ へりつづけても ちぢみつづける
  const c = { hp: 1000, max: 1000 };
  D.trail(c, 1 / 60); c.hp -= 1; D.trail(c, 1 / 60);
  for (let i = 0; i < 60; i++) { c.hp -= 1; D.trail(c, 1 / 60); assert.ok(c.tr >= c.hp, 'ほんたいより みじかく なった'); }
  assert.ok(c.tr < 990, 'れんぞくで へると ちぢまない: ' + c.tr);
  // 負の HP は 0 として あつかう
  b.hp = -50; D.trail(b, 1 / 60);
  for (let i = 0; i < 180; i++) D.trail(b, 1 / 60);
  assert.strictEqual(b.tr, 0, '負の HP で 0 に ならない');
}
console.log('ok  HP バーの へった ぶん');
// れんだ ぼうし：画面を だした ちょくごは「早い」、0.35びょう あとは「早くない」。おみせの かいなおし（150ms）は 0.15びょう あと。たんまつの 時計が もどっても 止まらない
{
  const realNow = performance.now, realDate = Date.now; let t = Math.round(performance.now()) + 1e6;
  performance.now = () => t;
  // その 画面の click が（ボタンに とどく まえに）とめられるか
  const eaten = id => { let n = 0; for (const h of els[id].on) if (h.type === 'click' && h.capture) h.f({ stopPropagation() { n++; }, preventDefault() {} }); return n > 0; };
  try {
    D.showOverlay('pickScreen');
    assert.ok(D.tapBlocked(), 'だした ちょくごに とまらない');
    t += 340; assert.ok(D.tapBlocked(), '0.34びょうで とまらなくなった');
    t += 10; assert.ok(!D.tapBlocked(), '0.35びょうで おせる ように ならない');
    D.showOverlay('pickScreen', 150);
    assert.ok(D.tapBlocked()); t += 150; assert.ok(!D.tapBlocked(), 'かいなおしの 0.15びょうで おせる ように ならない');
    D.showOverlay('pauseScreen');
    assert.ok(!D.tapBlocked(), 'おやすみ 画面まで とまった');
    for (const id of ['mapScreen', 'pickScreen', 'winScreen', 'loseScreen']) {
      D.showOverlay(id); assert.ok(eaten(id), 'だした ちょくごの タップが とどいた: ' + id);
      t += 350; Date.now = () => realDate() - 3600e3;
      assert.ok(!eaten(id), 'たんまつの 時計が もどると おせなくなる: ' + id); Date.now = realDate;
    }
  } finally { performance.now = realNow; Date.now = realDate; }
}
console.log('ok  れんだ ぼうし');
// よわめ 設定：起動時には かきこまず、えらぶと ほぞん されて つぎの 起動で きく。?rush・?fx では ほぞん されない。よわめで たたかいを 描いても おちない
{
  const CK = 'hiyoko-daisenso-calm', keep = store[CK]; delete store[CK];
  const B0 = boot('');
  assert.ok(!(CK in store), '起動時に calm を かきこんだ');
  assert.strictEqual(B0.REDUCED, false);
  B0.setCalm(true);
  assert.strictEqual(store[CK], '1', 'よわめが ほぞん されない');
  assert.strictEqual(boot('').REDUCED, true, 'つぎの 起動で よわめが きかない');
  boot('?rush').setCalm(false);
  assert.strictEqual(store[CK], '1', '?rush で calm が ほぞん された');
  boot('?fx=win').setCalm(false);
  assert.strictEqual(store[CK], '1', '?fx で calm が ほぞん された');
  const C = boot(''); assert.strictEqual(C.REDUCED, true);
  C.debugBattle({ act: 2, r: C.FLOORS, kind: 'boss', party: { piyo: 2, kara: 2 } });
  C.G.cannon = C.G.cannonCd; C.fireCannon();
  for (let n = 0; n < 30; n++) { C.update(1 / 30); C.draw(); }
  C.setCalm(false); C.G.shk = { t: 0, life: 1, a: 4, ph: 0 }; C.G.flash = { t: 0, life: 1, white: 0.8 };
  C.setCalm(true); assert.ok(!C.G.shk && !C.G.flash, 'よわめに しても でて いた ゆれ・ひかりが のこる');
  C.setCalm(false);
  assert.strictEqual(store[CK], '0');
  if (keep === undefined) delete store[CK]; else store[CK] = keep;
}
console.log('ok  よわめ 設定');
// カメラの ゆれどめ：せんとうが きゅうに とおくへ いれかわっても 1コマの うごきは きょりの 1% みまん。2びょう あとに 10 以内。はやおくり でも 1コマの うごきは おなじ
{
  const vw = D.viewW(), setupCam = () => {
    D.debugBattle({ act: 0, r: 1, kind: 'fight', party: { piyo: 1 } }); D.G.waves.length = 0;
    const a = D.spawn('ally', 'piyo', 0, 200); D.G.aim = 200; D.G.cam = clampCam(200 - vw * 0.45);
    return a;
  };
  const clampCam = x => Math.max(0, Math.min(D.G.len - vw, x));
  // 目標が 200 -> 700 へ とぶ
  setupCam(); D.G.ents[0].x = 700;
  const c0 = D.G.cam, goal = clampCam(700 - vw * 0.45), dist = Math.abs(goal - c0);
  D.updateCamera(1 / 60);
  assert.ok(Math.abs(D.G.cam - c0) < dist * 0.01, '1コマで うごきすぎ: ' + Math.abs(D.G.cam - c0) + ' / ' + dist);
  for (let i = 1; i < 120; i++) D.updateCamera(1 / 60);
  assert.ok(Math.abs(D.G.cam - goal) <= 10, '2びょうで ちかづかない: ' + Math.abs(D.G.cam - goal));
  // 2ばいそく（てきが いない）の frame() でも 1コマの うごきは おなじ
  setupCam(); D.G.ents[0].x = 700; D.G.ents[0].stun = 99;
  const t0 = 2e7; D.frame(t0); const ca0 = D.G.cam; D.frame(t0 + 1000 / 60); const moveFast = Math.abs(D.G.cam - ca0);
  setupCam(); D.G.ents[0].x = 700; D.G.ents[0].stun = 99; const f0 = D.spawn('foe', 'hebi', 0, 700); f0.stun = 99;
  const t1 = 3e7; D.frame(t1); const cb0 = D.G.cam; D.frame(t1 + 1000 / 60); const moveNorm = Math.abs(D.G.cam - cb0);
  assert.ok(moveNorm > 0, 'frame() から カメラが うごいて いない');
  assert.ok(Math.abs(moveFast - moveNorm) < 1e-6, 'はやおくり で カメラの はやさが かわった: ' + moveFast + ' vs ' + moveNorm);
  // ぜんぶ 見えて いる（よこがめん）あいだに せんとうが もどったら、たてに もどした あと 古い 目標へ 走らない
  setupCam(); D.G.ents[0].x = 1000; for (let i = 0; i < 60; i++) D.updateCamera(1 / 60);
  const len = D.G.len, back = clampCam(200 - vw * 0.45); let far = 0;
  D.G.ents[0].x = 200; D.G.len = vw - 10; D.updateCamera(1 / 60); D.G.len = len;
  for (let i = 0; i < 120; i++) { D.updateCamera(1 / 60); far = Math.max(far, D.G.cam); }
  assert.ok(far <= back + 1, '画面の むきを かえた あと 古い 目標へ 走った: ' + far + ' / ' + back);
}
console.log('ok  カメラの ゆれどめ');
// ?slow：かずが なければ 0.25、0.05〜1 に まるめる。スイッチが なければ 1
for (const [q, v] of [['', 1], ['?slow', 0.25], ['?debug&slow=0.2', 0.2], ['?slow=0', 0.05], ['?slow=-0.2', 0.05], ['?slow=9', 1]]) assert.strictEqual(boot(q).SLOW_MUL, v, q + ' の ばいりつ');
console.log('ok  ゆっくり みる');
// つよい 一撃の ゆれの 間引き：0.4びょう あとの おなじ つよさは はじまらず、0.65びょう あとは はじまる。ちいさな ゆれの 0.3びょう あとの つよい ゆれは はじまる
{
  D.debugBattle({ act: 0, r: 1, kind: 'fight', party: { piyo: 1 } }); D.G.shk = null;
  D.softShake(2); const s1 = D.G.shk; assert.ok(s1 && s1.a === 4, 'さいしょの つよい ゆれが はじまらない');
  D.feel(0.4); D.softShake(2); assert.strictEqual(D.G.shk, s1, '0.4びょう あとに おなじ ゆれが はじまった');
  D.feel(0.25); D.softShake(2); assert.notStrictEqual(D.G.shk, s1, '0.65びょう あとに おなじ ゆれが はじまらない');
  D.G.shk = null; D.softShake(1); const s2 = D.G.shk; assert.ok(s2 && s2.a === 2);
  D.feel(0.3); D.softShake(2); assert.ok(D.G.shk !== s2 && D.G.shk.a === 4, 'ちいさな ゆれの 0.3びょう あとに つよい ゆれが はじまらない');
}
console.log('ok  ゆれの 間引き');
console.log('ぜんぶ OK');
