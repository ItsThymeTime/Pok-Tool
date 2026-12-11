// Generates docs/mockups/*.html from real dataset values (Phase 0 theme review).
//   node scripts/mockups/generate-mockups.mjs .
import fs from 'node:fs';
import path from 'node:path';

const root = process.argv[2];
const data = path.join(root, 'Pokerole-Data', 'v3.0');
const out = path.join(root, 'docs', 'mockups');
fs.mkdirSync(out, { recursive: true });

const SHA = '5c926e9f96664aceb110ffa675411a7f525532db';
const RAW = `https://raw.githubusercontent.com/Pokerole-Software-Development/Pokerole-Data/${SHA}/images`;
const book = (img) => `${RAW}/BookSprites/${img}`;
const readJson = (folder, name) =>
  JSON.parse(fs.readFileSync(path.join(data, folder, `${name}.json`), 'utf8'));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

const TYPE_COLORS = {
  Normal: '#A8A77A',
  Fire: '#EE8130',
  Water: '#6390F0',
  Electric: '#F7D02C',
  Grass: '#7AC74C',
  Ice: '#96D9D6',
  Fighting: '#C22E28',
  Poison: '#A33EA1',
  Ground: '#E2BF65',
  Flying: '#A98FF3',
  Psychic: '#F95587',
  Bug: '#A6B91A',
  Rock: '#B6A136',
  Ghost: '#735797',
  Dragon: '#6F35FC',
  Dark: '#705746',
  Steel: '#B7B7CE',
  Fairy: '#D685AD',
};
const typeChip = (t) => `<span class="type" style="--type:${TYPE_COLORS[t]}">${t}</span>`;
const types = (p) => [p.Type1, p.Type2].filter(Boolean).map(typeChip).join('');

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@500;600;700&family=Inter:wght@400;500;600&display=swap');
:root {
  --shell: #d6332b; --shell-dark: #a3221c; --shell-light: #ef5a4f; --hinge: #7d1813;
  --lens: #2f9be8; --lens-ring: #f4f6f8;
  --bezel: #23272e; --screen: #e7f2ec; --screen-2: #d6e8de; --ink: #17302a; --ink-soft: #4a6359;
  --accent: #137d6f; --accent-soft: #c3e3d8; --line: #b9d3c7;
  --male: #2f7de1; --female: #e0457b;
  --font-ui: 'Chakra Petch', system-ui, sans-serif; --font-body: 'Inter', system-ui, sans-serif;
  --radius: 14px;
}
* { box-sizing: border-box; }
body.preview { margin: 0; padding: 24px; background: #1b1d22; color: #e8e8e8; font-family: var(--font-body); }
.preview-note { max-width: 1480px; margin: 0 auto 20px; font-family: var(--font-ui); letter-spacing: .04em; }
.preview-note h1 { margin: 0 0 4px; font-size: 20px; }
.preview-note p { margin: 0; color: #a9adb6; font-size: 14px; }
.frames { display: flex; gap: 32px; align-items: flex-start; flex-wrap: wrap; justify-content: center; }
.frame-label { font-family: var(--font-ui); font-size: 13px; color: #a9adb6; margin-bottom: 8px; text-transform: uppercase; letter-spacing: .08em; }
.frame-desktop { width: 1040px; }
.frame-phone { width: 390px; }

/* ---------- Device shell ---------- */
.device { container-type: inline-size; background: linear-gradient(160deg, var(--shell-light), var(--shell) 35%, var(--shell-dark)); border-radius: 28px; padding: 18px 18px 14px; box-shadow: inset 0 2px 0 rgba(255,255,255,.25), inset 0 -4px 0 rgba(0,0,0,.25), 0 18px 40px rgba(0,0,0,.45); color: var(--ink); font-family: var(--font-body); }
.device-top { display: flex; align-items: center; gap: 16px; padding: 2px 4px 16px; border-bottom: 3px solid var(--hinge); margin-bottom: 16px; }
.lens { width: 64px; height: 64px; flex: none; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #9bd6ff 0 12%, var(--lens) 38%, #145d9c 100%); border: 6px solid var(--lens-ring); box-shadow: 0 0 0 3px #b8bec6, 0 4px 10px rgba(0,0,0,.35); }
.leds { display: flex; gap: 8px; align-self: flex-start; padding-top: 4px; }
.led { width: 14px; height: 14px; border-radius: 50%; border: 2px solid rgba(0,0,0,.35); }
.led.red { background: #ff5a5a; box-shadow: 0 0 6px #ff5a5a; } .led.yellow { background: #ffd84a; } .led.green { background: #5fd36a; }
.brand { font-family: var(--font-ui); font-weight: 700; font-size: 22px; letter-spacing: .12em; color: #fff; text-shadow: 0 2px 0 var(--hinge); text-transform: uppercase; }
.device-nav { margin-left: auto; display: flex; gap: 10px; }
.dev-btn { font-family: var(--font-ui); font-weight: 600; font-size: 15px; letter-spacing: .06em; text-transform: uppercase; color: #fff; text-decoration: none; padding: 9px 18px; border-radius: 999px; background: var(--hinge); box-shadow: inset 0 -3px 0 rgba(0,0,0,.35), 0 2px 0 rgba(255,255,255,.15); }
.dev-btn.active { background: #ffd84a; color: #3a2a00; box-shadow: inset 0 -3px 0 rgba(0,0,0,.2), 0 0 12px rgba(255,216,74,.6); }
.bezel { position: relative; background: var(--bezel); border-radius: 18px; padding: 14px; box-shadow: inset 0 3px 8px rgba(0,0,0,.6); }
.screen { background: var(--screen); background-image: repeating-linear-gradient(0deg, rgba(0,0,0,.025) 0 1px, transparent 1px 3px); border-radius: 8px; min-height: 540px; padding: 18px; box-shadow: inset 0 0 0 2px #0e1512, inset 0 6px 14px rgba(0,0,0,.18); }
.screen-title { display: flex; justify-content: space-between; align-items: baseline; font-family: var(--font-ui); text-transform: uppercase; letter-spacing: .1em; font-weight: 700; color: var(--accent); border-bottom: 2px solid var(--line); padding-bottom: 8px; margin-bottom: 14px; }
.screen-title small { color: var(--ink-soft); font-weight: 500; letter-spacing: .06em; }
.dice-tab { position: absolute; right: 30px; bottom: -14px; font-family: var(--font-ui); font-weight: 700; text-transform: uppercase; letter-spacing: .08em; font-size: 13px; color: #3a2a00; background: #ffd84a; border: 0; border-radius: 10px 10px 4px 4px; padding: 8px 14px; box-shadow: 0 3px 0 #b8901c; display: flex; gap: 8px; align-items: center; }
.die { width: 16px; height: 16px; border-radius: 4px; background: #fff; border: 2px solid #3a2a00; position: relative; }
.die::after { content: ''; position: absolute; width: 4px; height: 4px; border-radius: 50%; background: #3a2a00; top: 4px; left: 4px; box-shadow: 0 0 0 0 #3a2a00; }
.device-bottom { display: flex; align-items: center; gap: 12px; padding: 22px 6px 2px; }
.grille { display: flex; gap: 5px; } .grille span { width: 34px; height: 5px; border-radius: 3px; background: var(--hinge); }
.bottom-nav { display: none; }
.type { display: inline-block; font-family: var(--font-ui); font-weight: 600; font-size: 12px; letter-spacing: .06em; text-transform: uppercase; color: #fff; background: var(--type); padding: 3px 10px; border-radius: 999px; text-shadow: 0 1px 1px rgba(0,0,0,.35); margin-right: 4px; }
.chip { display: inline-flex; align-items: center; gap: 6px; font-family: var(--font-ui); font-weight: 600; font-size: 13px; padding: 6px 12px; border-radius: 999px; background: var(--screen-2); border: 1.5px solid var(--line); color: var(--ink); }
.chip.on { background: var(--accent); border-color: var(--accent); color: #fff; }
.rank { font-family: var(--font-ui); font-weight: 700; font-size: 12px; letter-spacing: .08em; text-transform: uppercase; background: var(--ink); color: var(--screen); padding: 3px 10px; border-radius: 6px; }
.btn { font-family: var(--font-ui); font-weight: 700; letter-spacing: .06em; text-transform: uppercase; font-size: 14px; border: 0; border-radius: 10px; padding: 10px 16px; background: var(--ink); color: var(--screen); }

/* ---------- Dex home ---------- */
.search { display: flex; align-items: center; gap: 10px; background: #fff; border: 2px solid var(--ink); border-radius: 12px; padding: 10px 14px; font-size: 16px; color: var(--ink-soft); }
.search::before { content: ''; width: 14px; height: 14px; border: 2.5px solid var(--ink); border-radius: 50%; }
.filters { display: flex; gap: 8px; flex-wrap: wrap; margin: 12px 0 16px; }
.dex-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
.dex-card { background: #fff; border: 1.5px solid var(--line); border-radius: 12px; padding: 10px; display: flex; gap: 10px; align-items: center; }
.dex-card img { width: 60px; height: 60px; object-fit: contain; background: radial-gradient(circle, var(--accent-soft) 0 62%, transparent 63%); flex: none; }
.dex-num { font-family: var(--font-ui); font-size: 12px; color: var(--ink-soft); letter-spacing: .08em; }
.dex-name { font-family: var(--font-ui); font-weight: 700; font-size: 16px; margin: 1px 0 4px; }
.dex-card .type { font-size: 10px; padding: 2px 7px; }

/* ---------- Dex entry ---------- */
.entry { display: grid; grid-template-columns: 340px 1fr; gap: 18px; }
.scan { position: relative; aspect-ratio: 1; background: radial-gradient(circle at 50% 55%, #fff 0 45%, var(--accent-soft) 70%, var(--screen-2)); border: 2px solid var(--ink); border-radius: 14px; display: grid; place-items: center; }
.scan img { width: 78%; height: 78%; object-fit: contain; }
.scan::before, .scan::after { content: ''; position: absolute; width: 26px; height: 26px; border: 3px solid var(--accent); }
.scan::before { top: 10px; left: 10px; border-right: 0; border-bottom: 0; }
.scan::after { bottom: 10px; right: 10px; border-left: 0; border-top: 0; }
.plate { margin-top: 12px; background: var(--ink); color: var(--screen); border-radius: 12px; padding: 10px 14px; }
.plate .num { font-family: var(--font-ui); letter-spacing: .1em; opacity: .75; font-size: 13px; }
.plate .name { font-family: var(--font-ui); font-weight: 700; font-size: 26px; letter-spacing: .06em; text-transform: uppercase; }
.plate .cat { font-size: 14px; opacity: .85; margin-bottom: 8px; }
.facts { display: flex; gap: 8px; margin-top: 10px; }
.fact { flex: 1; background: #fff; border: 1.5px solid var(--line); border-radius: 10px; padding: 6px 10px; }
.fact b { display: block; font-family: var(--font-ui); font-size: 11px; letter-spacing: .1em; text-transform: uppercase; color: var(--ink-soft); }
.flavor { margin-top: 10px; font-size: 14px; line-height: 1.5; background: #fff; border: 1.5px solid var(--line); border-radius: 10px; padding: 10px 12px; }
.panel { background: #fff; border: 1.5px solid var(--line); border-radius: 12px; padding: 12px 14px; margin-bottom: 12px; }
.panel h3 { margin: 0 0 10px; font-family: var(--font-ui); font-size: 13px; letter-spacing: .12em; text-transform: uppercase; color: var(--accent); }
.stat-head { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin-bottom: 10px; }
.hp { font-family: var(--font-ui); font-weight: 700; font-size: 15px; }
.attr { display: grid; grid-template-columns: 96px 1fr 48px; align-items: center; gap: 8px; padding: 3px 0; font-size: 14px; }
.attr span:first-child { font-family: var(--font-ui); font-weight: 600; text-transform: uppercase; letter-spacing: .06em; font-size: 13px; }
.dots { display: flex; gap: 5px; }
.dot { width: 16px; height: 16px; border-radius: 50%; border: 2px solid var(--ink); }
.dot.base { background: var(--ink); }
.dot.max { border-style: solid; border-color: var(--ink-soft); background: repeating-linear-gradient(45deg, transparent 0 3px, var(--accent-soft) 3px 5px); }
.dot.off { border-color: #d5e2db; }
.attr .val { font-family: var(--font-ui); font-weight: 600; text-align: right; color: var(--ink-soft); }
.ability { border-top: 1.5px dashed var(--line); padding: 8px 0; font-size: 14px; }
.ability:first-of-type { border-top: 0; padding-top: 0; }
.ability b { font-family: var(--font-ui); font-size: 15px; }
.ability p { margin: 3px 0 0; color: var(--ink-soft); }
.evo { display: flex; align-items: center; gap: 12px; }
.evo-mon { text-align: center; font-family: var(--font-ui); font-weight: 600; font-size: 13px; }
.evo-mon img { width: 76px; height: 76px; object-fit: contain; display: block; margin: 0 auto 2px; background: radial-gradient(circle, var(--accent-soft) 0 62%, transparent 63%); }
.evo-mon.current img { background: radial-gradient(circle, var(--accent-soft) 0 58%, var(--accent) 59% 63%, transparent 64%); }
.evo-branches { display: grid; gap: 8px; }
.evo-step { display: flex; align-items: center; gap: 10px; }
.evo-arrow { font-size: 12px; color: var(--ink-soft); max-width: 150px; text-align: center; border-top: 2px solid var(--ink); padding-top: 4px; position: relative; }
.evo-arrow::after { content: ''; position: absolute; right: -2px; top: -7px; border: 6px solid transparent; border-left: 9px solid var(--ink); }
.learnset { display: grid; gap: 8px; }
.learn-rank { display: grid; grid-template-columns: 96px 1fr; gap: 8px; align-items: start; }
.learn-moves { display: flex; flex-wrap: wrap; gap: 6px; }
.move { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; background: var(--screen); border: 1.5px solid var(--line); border-radius: 8px; padding: 3px 8px; text-decoration: underline; text-decoration-color: var(--line); text-underline-offset: 3px; }
.move i { width: 9px; height: 9px; border-radius: 50%; background: var(--type); }

/* ---------- Box screen ---------- */
.trainer { display: flex; gap: 14px; align-items: center; background: var(--ink); color: var(--screen); border-radius: 12px; padding: 10px 14px; margin-bottom: 14px; }
.avatar { width: 52px; height: 52px; border-radius: 50%; background: var(--accent); display: grid; place-items: center; font-family: var(--font-ui); font-weight: 700; font-size: 22px; color: #fff; border: 3px solid var(--screen); flex: none; }
.t-name { font-family: var(--font-ui); font-weight: 700; font-size: 20px; letter-spacing: .05em; }
.t-sub { font-size: 13px; opacity: .8; }
.t-stats { margin-left: auto; display: flex; gap: 18px; align-items: center; font-family: var(--font-ui); white-space: nowrap; }
.t-stats b { display: block; font-size: 11px; letter-spacing: .1em; opacity: .7; text-transform: uppercase; }
.badges { display: flex; gap: 4px; } .badges i { width: 14px; height: 14px; border-radius: 4px; transform: rotate(45deg); border: 2px solid var(--screen); opacity: .35; } .badges i.got { background: #ffd84a; border-color: #ffd84a; opacity: 1; }
.boxwrap { display: grid; grid-template-columns: 300px minmax(0, 1fr); gap: 16px; }
.boxwrap > div { min-width: 0; }
.party-title { display: flex; align-items: center; gap: 8px; font-family: var(--font-ui); font-weight: 700; text-transform: uppercase; letter-spacing: .08em; background: var(--ink); color: var(--screen); border-radius: 999px; padding: 7px 14px; margin-bottom: 10px; font-size: 14px; }
.party { display: grid; gap: 8px; }
.pmon { display: grid; grid-template-columns: 1fr 64px; align-items: center; background: #fff; border: 1.5px solid var(--line); border-radius: 12px; padding: 8px 10px; min-height: 72px; }
.pmon .top { display: flex; align-items: center; gap: 8px; }
.pmon .nick { font-family: var(--font-ui); font-weight: 700; font-size: 17px; margin-top: 4px; }
.pmon img { width: 64px; height: 64px; object-fit: contain; }
.g-m, .g-f { font-size: 18px; line-height: 1; font-weight: 700; } .g-m { color: var(--male); } .g-f { color: var(--female); }
.boxhead { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; }
.boxhead .arrow { width: 36px; height: 36px; border-radius: 50%; background: var(--ink); color: var(--screen); display: grid; place-items: center; font-family: var(--font-ui); font-weight: 700; }
.boxhead .boxname { flex: 1; text-align: center; font-family: var(--font-ui); font-weight: 700; font-size: 17px; letter-spacing: .08em; text-transform: uppercase; background: var(--screen-2); border: 2px solid var(--ink); border-radius: 999px; padding: 6px; }
.grid { display: grid; grid-template-columns: repeat(6, 1fr); gap: 6px; }
.cell { aspect-ratio: 1; background: var(--screen-2); border: 1.5px solid var(--line); border-radius: 10px; display: grid; place-items: center; position: relative; }
.cell img { width: 84%; height: 84%; object-fit: contain; }
.cell.sel { background: #ffe58a; border: 2.5px solid #b8901c; }
.cell .tip { position: absolute; bottom: -26px; left: 50%; transform: translateX(-50%); white-space: nowrap; background: var(--ink); color: var(--screen); font-family: var(--font-ui); font-size: 12px; padding: 4px 9px; border-radius: 6px; z-index: 2; }
.boxactions { display: flex; gap: 10px; margin-top: 12px; }
.boxactions .btn { flex: 1; }
.note { margin-top: 14px; font-size: 12px; color: var(--ink-soft); }

/* ---------- Phone layout (container width) ---------- */
@container (max-width: 600px) {
  .device { border-radius: 24px; }
  .device-top { padding-bottom: 12px; margin-bottom: 12px; }
  .lens { width: 46px; height: 46px; border-width: 4px; }
  .brand { font-size: 17px; }
  .device-top .device-nav { display: none; }
  .bezel { padding: 8px; }
  .screen { padding: 12px; min-height: 620px; }
  .bottom-nav { display: flex; gap: 6px; margin-left: auto; }
  .bottom-nav .dev-btn { padding: 8px 12px; font-size: 13px; }
  .grille { display: none; }
  .device-bottom { padding-top: 22px; }
  .dex-grid { grid-template-columns: 1fr; }
  .entry { grid-template-columns: 1fr; }
  .scan { max-width: 240px; margin: 0 auto; }
  .learn-rank { grid-template-columns: 1fr; }
  .trainer { flex-wrap: wrap; }
  .t-stats { margin-left: 0; width: 100%; justify-content: space-between; }
  .boxwrap { grid-template-columns: minmax(0, 1fr); }
  .t-stats { display: grid; grid-template-columns: repeat(3, auto); gap: 8px 14px; }
  .t-stats > div:last-child { grid-column: 1 / -1; }
  .boxactions { flex-wrap: wrap; }
  .boxactions .btn { flex: 1 1 40%; }
  .grid { gap: 4px; }
  .party { grid-template-columns: repeat(6, 104px); overflow-x: auto; padding-bottom: 6px; }
  .pmon { grid-template-columns: 1fr; text-align: center; padding: 6px; }
  .pmon img { width: 56px; height: 56px; margin: 0 auto; order: -1; }
  .pmon .top { justify-content: center; }
  .pmon .nick { font-size: 14px; }
  .evo { flex-direction: column; align-items: flex-start; }
}
`;

function device(active, content) {
  const nav = ['Dex', 'Box', 'Dice', 'GM']
    .map((n) => `<a class="dev-btn${n === active ? ' active' : ''}" href="#">${n}</a>`)
    .join('');
  return `<div class="device">
  <header class="device-top">
    <div class="lens"></div>
    <div class="leds"><span class="led red"></span><span class="led yellow"></span><span class="led green"></span></div>
    <div class="brand">PokéTool</div>
    <nav class="device-nav">${nav}</nav>
  </header>
  <div class="bezel">
    <div class="screen">${content}</div>
    <button class="dice-tab"><span class="die"></span>Roll dice</button>
  </div>
  <div class="device-bottom"><div class="grille"><span></span><span></span><span></span></div><nav class="bottom-nav">${nav}</nav></div>
</div>`;
}

function page(title, description, active, content) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>PokéTool mockup — ${title}</title>
<style>${CSS}</style>
</head>
<body class="preview">
<!-- Approved theme: Colton approved these mockups on 2026-12-10 (round 2). Decisions: device shell, screen palette and fonts (Chakra Petch + Inter) as shown; art is never clipped (circles are drawn behind images); Book sprites everywhere, including the Box screen. -->
<header class="preview-note"><h1>PokéTool mockup — ${title}</h1><p>${description} Sprites load from the dataset on GitHub, so this page needs an internet connection.</p></header>
<div class="frames">
  <section class="frame frame-desktop"><div class="frame-label">Desktop</div>${device(active, content)}</section>
  <section class="frame frame-phone"><div class="frame-label">Phone (390px)</div>${device(active, content)}</section>
</div>
</body>
</html>
`;
}

// ---------- Device shell: the Dex home ----------
const homeMons = [
  'Bulbasaur',
  'Charmander',
  'Squirtle',
  'Pikachu',
  'Eevee',
  'Snover',
  'Flabebe',
  'Charcadet',
].map((n) => readJson('Pokedex', n));
const cards = homeMons
  .map(
    (p) =>
      `<div class="dex-card"><img src="${book(p.Image)}" alt=""><div><div class="dex-num">#${p.DexID}</div><div class="dex-name">${esc(p.Name)}</div>${types(p)}</div></div>`,
  )
  .join('');
const homeContent = `<div class="screen-title"><span>Pokédex</span><small>1,200 entries</small></div>
<div class="search">Search by name or number…</div>
<div class="filters"><span class="chip on">All</span><span class="chip">Type ▾</span><span class="chip">Suggested rank ▾</span><span class="chip">Legendary</span><span class="chip">Good starter</span><span class="chip">Moves</span><span class="chip">Abilities</span></div>
<div class="dex-grid">${cards}</div>`;
fs.writeFileSync(
  path.join(out, 'device-shell.html'),
  page(
    'Device shell',
    'The app frame: red Pokédex shell, lens and status lights, screen panel, device buttons (Dex · Box · Dice · GM) and the Roll dice tab that opens the dice drawer from any screen. Shown here on the Pokédex home.',
    'Dex',
    homeContent,
  ),
);

// ---------- Dex entry: Charcadet ----------
const c = readJson('Pokedex', 'Charcadet');
const ATTRS = ['Strength', 'Dexterity', 'Vitality', 'Special', 'Insight'];
const DOT_SLOTS = 7;
const attrRows = ATTRS.map((a) => {
  const base = c[a],
    max = c[`Max${a}`];
  const dots = Array.from(
    { length: DOT_SLOTS },
    (_, i) => `<span class="dot ${i < base ? 'base' : i < max ? 'max' : 'off'}"></span>`,
  ).join('');
  return `<div class="attr"><span>${a}</span><span class="dots">${dots}</span><span class="val">${base} / ${max}</span></div>`;
}).join('');
const abilities = [c.Ability1, c.Ability2]
  .filter(Boolean)
  .map((n) => {
    const a = readJson('Abilities', n);
    return `<div class="ability"><b>${esc(a.Name)}</b><p>${esc(a.Effect)}</p></div>`;
  })
  .join('');
const RANKS = ['Starter', 'Rookie', 'Standard', 'Advanced', 'Expert', 'Ace', 'Master', 'Champion'];
const learn = RANKS.map((r) => {
  const ms = c.Moves.filter((m) => m.Learned === r);
  if (!ms.length) return '';
  const chips = ms
    .map((m) => {
      const mv = readJson('Moves', m.Name);
      return `<span class="move" style="--type:${TYPE_COLORS[mv.Type]}"><i></i>${esc(mv.Name)}</span>`;
    })
    .join('');
  return `<div class="learn-rank"><span class="rank">${r}</span><div class="learn-moves">${chips}</div></div>`;
}).join('');
const evoTargets = c.Evolutions.filter((e) => e.To)
  .map((e) => {
    const t = readJson('Pokedex', e.To);
    return `<div class="evo-step"><div class="evo-arrow">${esc(e.Special || e.Speed || e.Kind)}</div><div class="evo-mon"><img src="${book(t.Image)}" alt="">${esc(t.Name)}</div></div>`;
  })
  .join('');
const entryContent = `<div class="screen-title"><span>Pokédex entry</span><small>◀ #0934 · #0936 ▶</small></div>
<div class="entry">
  <div>
    <div class="scan"><img src="${book(c.Image)}" alt="${esc(c.Name)}"></div>
    <div class="plate"><div class="num">#${c.DexID}</div><div class="name">${esc(c.Name)}</div><div class="cat">${esc(c.DexCategory)}</div>${types(c)}</div>
    <div class="facts"><div class="fact"><b>Height</b>${c.Height.Meters} m · ${c.Height.Feet} ft</div><div class="fact"><b>Weight</b>${c.Weight.Kilograms} kg · ${c.Weight.Pounds} lbs</div></div>
    <div class="flavor">${esc(c.DexDescription)}</div>
  </div>
  <div>
    <div class="panel"><h3>Base stats</h3>
      <div class="stat-head"><span class="hp">Base HP ${c.BaseHP}</span><span class="rank">Suggested: ${c.RecommendedRank}</span>${c.GoodStarter ? '<span class="chip on">Good starter</span>' : ''}</div>
      ${attrRows}
      <p class="note">● base score &nbsp; ◍ can be trained up to the limit</p>
    </div>
    <div class="panel"><h3>Abilities</h3>${abilities}</div>
    <div class="panel"><h3>Evolution</h3><div class="evo"><div class="evo-mon current"><img src="${book(c.Image)}" alt="">${esc(c.Name)}</div><div class="evo-branches">${evoTargets}</div></div></div>
    <div class="panel"><h3>Learnable moves by rank</h3><div class="learnset">${learn}</div></div>
  </div>
</div>`;
fs.writeFileSync(
  path.join(out, 'dex-entry.html'),
  page(
    'Pokédex entry',
    'A Pokédex entry styled as a scan result, using Charcadet’s real data: scan window, name plate, type badges, size, flavor text, base attributes as dots (filled = base, hatched = trainable up to the limit), abilities, evolution line with conditions, and the learnset grouped by rank.',
    'Dex',
    entryContent,
  ),
);

// ---------- Box screen ----------
const party = [
  ['Charcadet', 'Cinder', 'Standard', 'm'],
  ['Pikachu', 'Sparky', 'Rookie', 'f'],
  ['Eevee', 'Biscuit', 'Rookie', 'm'],
  ['Snover', 'Frosty', 'Standard', 'f'],
  ['Flabebe', 'Petal', 'Starter', 'f'],
  ["Farfetch'd", 'Sir Leek', 'Standard', 'm'],
];
const sprite = (p) => `<img src="${book(p.Image)}" alt="">`;
const partyCards = party
  .map(([n, nick, rank, g]) => {
    const p = readJson('Pokedex', n);
    return `<div class="pmon"><div><div class="top"><span class="rank">${rank}</span><span class="${g === 'm' ? 'g-m' : 'g-f'}">${g === 'm' ? '♂' : '♀'}</span></div><div class="nick">${esc(nick)}</div></div>${sprite(p)}</div>`;
  })
  .join('');
const boxMons = {
  0: ['Pichu', 'Pip', 'Starter'],
  1: ['Bulbasaur', 'Sprout', 'Rookie'],
  2: ['Growlithe', 'Rusty', 'Standard'],
  7: ['Squirtle', 'Bubbles', 'Rookie'],
  9: ['Rotom', 'Zap', 'Advanced'],
  14: ['Gengar', 'Grin', 'Expert'],
};
const cells = Array.from({ length: 30 }, (_, i) => {
  const m = boxMons[i];
  if (!m) return '<div class="cell"></div>';
  const p = readJson('Pokedex', m[0]);
  const sel = i === 0;
  return `<div class="cell${sel ? ' sel' : ''}">${sel ? `<span class="tip">${m[1]} · ${m[2]}</span>` : ''}${sprite(p)}</div>`;
}).join('');
const boxContent = `<div class="screen-title"><span>Box</span><small>Trainer · party · PC</small></div>
<div class="trainer"><div class="avatar">C</div><div><div class="t-name">Chase</div><div class="t-sub">Rookie · Teen · Nature: Adamant</div></div>
  <div class="t-stats"><div><b>HP</b>7 / 7</div><div><b>Will</b>4 / 4</div><div><b>Money</b>₽2,000</div><div><b>Badges</b><span class="badges"><i class="got"></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span></div></div></div>
<div class="boxwrap">
  <div><div class="party-title">● Current party</div><div class="party">${partyCards}</div></div>
  <div>
    <div class="boxhead"><span class="arrow">◀</span><span class="boxname">Box 1</span><span class="arrow">▶</span></div>
    <div class="grid">${cells}</div>
    <div class="boxactions"><button class="btn">▦ All boxes</button><button class="btn">⌕ Search</button><button class="btn">⇩ Export</button></div>
    <p class="note">Drag between party and box on desktop; tap a Pokémon, then tap a slot to move it on phones. Tap a Pokémon to open its full sheet.</p>
  </div>
</div>`;
fs.writeFileSync(
  path.join(out, 'box-screen.html'),
  page(
    'Box screen',
    'Trainer card, party and PC on one screen (sprites: the corebook art from the dataset), following the layout of the group’s screenshot: party down the left (rank badge instead of level, gender, nickname, sprite), the current box as a 6×5 grid on the right with box switching, All boxes and Search.',
    'Box',
    boxContent,
  ),
);
console.log('wrote', fs.readdirSync(out));
