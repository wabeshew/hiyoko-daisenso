// バランスしらべ：BALANCE=1 node tests/smoke.test.js（N=40 がふつう。ONLY=ふつう,ゆっくり10 で しぼれる。40ぼうけんで 5〜10ぷん）
// smoke.test.js の じゅんび（スタブ・fight・kid）を そのまま つかう。7さいの あそびかたを まねして、
// ①1かいめの ぼうけんで どの ボスまで いけるか と ステージごとの ざこ・💥の まけ率（やりなおし なし）、
// ②ハートが なくなっても「ステージの はじめから」（3かいまで）と「つれて いく なかま」（3ぼうけんまで）で さいごまで いけるか を 出す
module.exports = ({ D, fight, kid, seeded, store, SAVE, els }) => {
  // なれていない：1.5びょうごとに てきとうな ボタン、えさばこなし、コケコッコー！は はんぶん
  function novice() {
    const G = D.G; G._k = (G._k || 0) + 1 / 30; if (G._k < 1.5) return; G._k = 0;
    if (G.cannon >= G.cannonCd && Math.random() < 0.5) { D.fireCannon(); return; }
    D.deploy(Math.floor(Math.random() * G.slots.length));
  }
  // ゆっくり N：N びょうに 1かい、だせる ボタンを おす（コケコッコー！は はんぶん）
  const slow = N => function () {
    const G = D.G; G._k = (G._k || 0) + 1 / 30; if (G._k < N) return; G._k = 0;
    if (G.cannon >= G.cannonCd && Math.random() < 0.5) { D.fireCannon(); return; }
    const ok = G.slots.map((k, i) => i).filter(i => G.grain >= D.UNITS[G.slots[i]].cost * G.mods.cost && !(G.cool[G.slots[i]] > 0));
    if (ok.length) D.deploy(ok[Math.floor(Math.random() * ok.length)]);
  };
  // のこす：ふつうと おなじ はやさで おすが、つぶを 120 のこす。たいほうが ひかって いる・とんで いる・てきが うしろに いる ときだけ つかいきる
  function saver() {
    const G = D.G; G._k = (G._k || 0) + 1 / 30; if (G._k < 0.7) return; G._k = 0;
    if (G.cannon >= G.cannonCd && Math.random() < 0.7) { D.fireCannon(); return; }
    const front = Math.max(-1, ...G.ents.filter(e => e.side === 'ally' && e.st !== 'gone').map(e => e.x));
    const danger = (G.gun && G.gun.warned) || G.lobs.length || G.ents.some(e => e.side === 'foe' && e.st !== 'gone' && e.x < front - 30);
    const P = D.PURSE[G.purse], spare = danger ? 0 : 120;
    if (!danger && P.up && G.grain >= P.up + 100 && Math.random() < 0.3) { D.upgradePurse(); return; }
    const ok = G.slots.map((k, i) => i).filter(i => G.grain - D.UNITS[G.slots[i]].cost * G.mods.cost >= spare && !(G.cool[G.slots[i]] > 0));
    if (ok.length) D.deploy(ok[Math.floor(Math.random() * ok.length)]);
  }
  // みて とめる：ふつうと おなじ。ただし ボスが 大わざの まえに てを あげて 0.6びょう たったとき、コケコッコー！が たまって いたら おす（とっておきは しない）
  function watcher() {
    const G = D.G, boss = G.ents.find(e => e.up && e.st !== 'gone');
    if (boss && boss.cd <= D.MOVES[boss.d.move].warn - 0.6 && G.cannon >= G.cannonCd) { D.fireCannon(); return; }
    kid();
  }
  // だしまくり（むずかしい モードの ものさし）：0.7びょうごとに だせる なかまを だす。コケコッコー！は たまるたび うつ。えさばこは えさが あまったら
  // order＝どの なかまから：cheap（やすい）・dear（たかい）・round（ボタンを じゅんばんに。だせなくても つぎへ）
  const spam = order => function () {
    const G = D.G; G._k = (G._k || 0) + 1 / 30; if (G._k < 0.7) return; G._k = 0;
    if (G.cannon >= G.cannonCd) { D.fireCannon(); return; }
    const P = D.PURSE[G.purse];
    if (P.up && G.grain >= P.up + 300) { D.upgradePurse(); return; }
    const cost = i => D.UNITS[G.slots[i]].cost * G.mods.cost;
    if (order === 'round') { G._r = ((G._r ?? -1) + 1) % G.slots.length; D.deploy(G._r); return; }
    const ok = G.slots.map((k, i) => i).filter(i => G.grain >= cost(i) && !(G.cool[G.slots[i]] > 0)).sort((a, b) => order === 'cheap' ? cost(a) - cost(b) : cost(b) - cost(a));
    if (ok.length) D.deploy(ok[0]);
  };
  // さくせん：えさを 250 のこして、ぞうえんの しるし・うしろの てき・タカ・たいほうの ときに つかいきる。タカには とおくから うてる なかま。
  // コケコッコー！は ボスが てを あげた とき・むれ・ぞうえんが でた ときに うつ（ほかは とっておく。たまって 20びょう すぎたら うつ）
  function tactic() {
    const G = D.G, alive = e => e.st !== 'gone';
    const boss = G.ents.find(e => e.up && alive(e));
    const front = Math.max(-1, ...G.ents.filter(e => e.side === 'ally' && alive(e)).map(e => e.x));
    const behind = G.ents.filter(e => e.side === 'foe' && alive(e) && !e.d.high && e.x < front - 30);
    const hawk = G.ents.some(e => e.d.high && alive(e));
    const rein = G.rein && G.rein.on;
    if (G.cannon >= G.cannonCd && ((boss && boss.cd <= D.MOVES[boss.d.move].warn - 0.6) || behind.length >= 3 || G.idleC > 20)) { D.fireCannon(); return; }
    G._k = (G._k || 0) + 1 / 30; if (G._k < 0.7) return; G._k = 0;
    const danger = rein || behind.length || hawk || (G.gun && G.gun.warned) || G.lobs.length;
    const P = D.PURSE[G.purse], spare = danger ? 0 : 250;
    if (!danger && P.up && G.grain >= P.up + 250) { D.upgradePurse(); return; }
    const cost = i => D.UNITS[G.slots[i]].cost * G.mods.cost;
    let ok = G.slots.map((k, i) => i).filter(i => G.grain - cost(i) >= spare && !(G.cool[G.slots[i]] > 0));
    if (hawk && ok.some(i => D.UNITS[G.slots[i]].range >= 100)) ok = ok.filter(i => D.UNITS[G.slots[i]].range >= 100);
    if (ok.length) D.deploy(ok[Math.floor(Math.random() * ok.length)]);
  }
  // ちずでは いちばん 左、えらぶ がめんでは いちばん 上（いれかえは Lv の ひくい なかまを かえす）。conts＝「ステージの はじめから」の 上限
  function play(strat, carry, conts) {
    D.newRun(carry); D.openMap();
    const fights = [[0, 0], [0, 0], [0, 0]], boss = [];
    const fight0 = fight;
    fight = st => { const act = D.run.act; fight0(st); const G = D.G; stat.push({ boss: G.info.kind === 'boss', act, win: G.result === 'win', t: G.t, hp: G.home.hp / G.home.max, rush: !!G.rush }); };
    let used = 0;
    for (let guard = 0; guard < 1500; guard++) {
      if (D.mode === 'map') {
        const nx = D.nextNodes();
        const i = nx.slice().sort((a, b) => a === 'boss' ? 0 : D.run.map.nodes[a].c - D.run.map.nodes[b].c)[0];
        const act = D.run.act, kind = i === 'boss' ? 'boss' : D.run.map.nodes[i].t;
        D.goNode(i);
        if (D.mode !== 'playing') continue;
        fight(strat);
        while (D.mode === 'lose' && D.run.hearts > 0) {
          if (kind !== 'boss') fights[act][1]++;
          D.startBattle(D.G.info.node, D.G.info.kind); fight(strat);
        }
        if (kind !== 'boss') { fights[act][0]++; if (D.mode === 'lose') fights[act][1]++; }
        else if (D.mode !== 'lose') boss[act] = true;
      } else if (D.mode === 'pick' && els.pickTitle.textContent === 'だれと いれかえる？') {
        const lv = p => +p.html.match(/Lv(\d)/)[1];
        D.picks.reduce((a, p) => lv(p) < lv(a) ? p : a).go();
      } else if (D.mode === 'pick') {
        const far = strat === tactic && !D.UNIT_ORDER.some(k => D.run.party[k] && D.UNITS[k].range >= 100) && D.picks.find(p => !p.off && /まめぴよ|カウボーイぴよ|むらさきドラゴン|おうさまぴよ/.test(p.html));
        const p = far || D.picks.find(p => !p.off); if (p) p.go(); else D.picks.skip();
      }
      else if (D.mode === 'lose' && store[SAVE + (D.run.hard ? '-hard' : '')] && used < conts) { used++; D.stageAgain(); }
      else break;
    }
    fight = fight0;
    return { win: D.mode === 'win', boss, fights, used, party: D.run.party };
  }
  let stat = [];
  const STRATS = { ふつう: kid, みてとめる: watcher, のこす: saver, なれていない: novice, ゆっくり3: slow(3), ゆっくり6: slow(6), ゆっくり10: slow(10),
    やすいから: spam('cheap'), たかいから: spam('dear'), じゅんばん: spam('round'), さくせん: tactic };
  // HARD=1 で むずかしい モード。むずかしいの ものさしは だしまくり 3しゅ（やすいから・たかいから・じゅんばん）と さくせん
  D.hardSel = !!process.env.HARD;
  const N = +(process.env.N || 40), only = process.env.ONLY;
  for (const [name, st] of Object.entries(STRATS)) {
    if (only && !only.split(',').includes(name)) continue;
    const boss = [0, 0, 0], f = [[0, 0], [0, 0], [0, 0]];
    let one = 0, oneCp = 0, used = 0, sess = 0;
    stat = [];
    for (let s = 1; s <= N; s++) {
      Math.random = seeded(s * 7919 + 13);
      const r = play(st, null, 0);
      r.boss.forEach((b, i) => b && boss[i]++); r.fights.forEach((x, i) => { f[i][0] += x[0]; f[i][1] += x[1]; });
      if (r.win) one++;
      if (process.env.QUICK) continue;   // QUICK=1：1かいめの ぼうけん だけ
      Math.random = seeded(s * 7919 + 13);
      let carry = null;
      const st0 = stat.length;
      for (let a = 0; a < 3; a++) {
        const q = play(st, carry, 3);
        if (a === 0) { used += q.used; if (q.win) oneCp++; }
        if (q.win) { sess++; break; }
        carry = D.UNIT_ORDER.filter(k => q.party[k] && !['piyo', 'kara'].includes(k)).sort((x, y) => D.UNITS[y].cost - D.UNITS[x].cost)[0] || null;   // いちばん つよい なかまを つれて いく
      }
      stat.length = st0;   // かぞえるのは 1かいめの ぼうけん だけ
    }
    const pct = x => Math.round(100 * x[1] / Math.max(1, x[0] + x[1])) + '%';
    console.log(name.padEnd(6), '｜ボス クマ ' + boss[0] + '・ライオン ' + boss[1] + '・ゴリラ ' + boss[2] + ' /' + N,
      '｜ざこ・💥の まけ ' + f.map(pct).join(' '),
      '｜ステージの はじめから こみ ' + oneCp + '（' + used + 'かい）｜つれて いく こみ 3ぼうけんまでに ' + sess);
    // 1かいめの ぼうけんの たたかい：ボスの かち率（ステージごと）・かった ときの おしろの HP・たたかいの ながさ（へいきん びょう）
    const one1 = stat, avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
    const B = [0, 1, 2].map(a => one1.filter(x => x.boss && x.act === a)), Z = [0, 1, 2].map(a => one1.filter(x => !x.boss && x.act === a));
    console.log('      ｜ボスの かち率 ' + B.map(b => b.length ? Math.round(100 * b.filter(x => x.win).length / b.length) + '%(' + b.length + ')' : '-').join(' '),
      '｜かった ときの おしろ ' + Math.round(100 * avg(one1.filter(x => x.win).map(x => x.hp))) + '%',
      '｜ながさ ざこ ' + Z.map(z => Math.round(avg(z.map(x => x.t)))).join('/') + 'びょう・ボス ' + B.map(b => Math.round(avg(b.map(x => x.t)))).join('/') + 'びょう');
    // ながさの まんなか（中央値）と ラッシュが でた わりあい（ステージごと。かち・まけ こみ）
    const med = a => { const s = a.map(x => x.t).sort((x, y) => x - y); return s.length ? Math.round(s[s.length >> 1]) : '-'; };
    const rr = a => a.length ? Math.round(100 * a.filter(x => x.rush).length / a.length) + '%' : '-';
    console.log('      ｜ながさの まんなか ざこ ' + Z.map(med).join('/') + '・ボス ' + B.map(med).join('/') + 'びょう',
      '｜ラッシュが でた ざこ ' + Z.map(rr).join(' ') + '・ボス ' + B.map(rr).join(' '));
  }
};
