/* ---------------- Sandbox: a free-play pretend terminal ----------------
   Loaded after the main script, so it uses its helpers: $, esc, S, save, toast, modal, closeModal, burstAt, Audio_, show.
   Everything here is simulated. Commands and wording follow the lessons (checked against the Claude Code docs, Nov 2026). */
const Sandbox = (() => {
  const MISSIONS = [
    ['start', 'Start Claude Code inside the project folder'],
    ['explain', 'Ask Claude to explain the project'],
    ['mention', 'Point Claude at a file with @'],
    ['bang', 'Run a shell command from inside Claude with !'],
    ['fix', 'Get the Adopt button fixed'],
    ['deny', 'Say no to a change you didn\'t ask for'],
    ['tests', 'Run the tests and see them all pass'],
    ['commit', 'Commit your work'],
    ['init', 'Create a CLAUDE.md with /init'],
    ['plan', 'Switch to plan mode with Shift+Tab'],
    ['rewind', 'Rewind a change'],
    ['print', 'Use print mode: claude -p "…"']
  ];
  const MODES = ['manual', 'acceptEdits', 'plan', 'auto'];
  const MODE_TEXT = { manual:'⏸ manual mode on', acceptEdits:'⏵⏵ accept edits on', plan:'⏸ plan mode on', auto:'⏵⏵ auto mode on', dontAsk:'⏵⏵ don\'t ask on' };
  const BASE_FILES = {
    'index.html': '<!doctype html>\n<h1>Paws & Whiskers</h1>\n<div id="pets"></div>\n<script src="pets.js"></script>',
    'pets.js': "fetch('pets.json').then(r => r.json()).then(pets => {\n  pets.forEach(pet => {\n    const card = document.createElement('div');\n    card.className = 'card';\n    const button = document.createElement('button');\n    button.textContent = 'Adopt ' + pet.name;\n    card.append(button);\n    document.getElementById('pets').append(card);\n  });\n});",
    'pets.json': '[\n  { "name": "Biscuit", "type": "dog" },\n  { "name": "Mochi", "type": "cat" },\n  { "name": "Pip", "type": "rabbit" }\n]',
    'styles.css': '.card {\n  width: 400px;\n  padding: 12px;\n}',
    'contact.html': '<section id="contact">\n  <h2>Visit us</h2>\n  <p>12 Mill Lane, open 10-4</p>\n</section>',
    'package.json': '{\n  "name": "shelter-site",\n  "scripts": { "test": "node tests/run.js" }\n}',
    'README.md': '# Paws & Whiskers\nThe website for our pet shelter.',
    '.env': 'MAP_API_KEY=pretend-secret-123',
    '.gitignore': '.env\nnode_modules/'
  };
  let W, opened = false;

  function fresh(){
    W = {
      cwd:'~', inClaude:false, files:JSON.parse(JSON.stringify(BASE_FILES)), committed:JSON.parse(JSON.stringify(BASE_FILES)),
      commits:[{ id:'a1c3f09', msg:'First version of the shelter site' }], staged:false,
      flags:{ adopt:false, contactGone:false, css:false, offeredContact:false, explained:false },
      mode:'manual', model:'Default', effort:'high', style:'Default', ctx:8, allow:[], mcp:[],
      checkpoints:[], pending:null, hist:[], hi:-1, lastEsc:0, ctrlC:0, autoMemory:true
    };
  }

  /* ---------- output ---------- */
  const outEl = () => $('#sb-out');
  function line(k, s){
    const d = document.createElement('div'); d.className = 'ln ' + k;
    if (k === 'sh') { const i = s.indexOf('$ '); d.innerHTML = i >= 0 ? `<span class="p">${esc(s.slice(0, i + 1))}</span>${esc(s.slice(i + 1))}` : esc(s); }
    else d.textContent = s;
    return d;
  }
  function out(lines){ const e = outEl(); lines.forEach(([k, s]) => e.appendChild(line(k, s))); e.scrollTop = e.scrollHeight; }
  const cl = s => out([['cl', s]]);
  const prompt = () => W.inClaude ? '>' : `${W.cwd} $`;
  const inProject = () => W.cwd === '~/shelter-site';

  /* ---------- missions ---------- */
  function done(id){
    S.sandbox = S.sandbox || { done:{} };
    if (S.sandbox.done[id]) return;
    S.sandbox.done[id] = true; save();
    const m = MISSIONS.find(x => x[0] === id);
    const n = Object.keys(S.sandbox.done).length;
    Audio_.sfx(n === MISSIONS.length ? 'unlock' : 'win');
    toast(n === MISSIONS.length ? '🏆 Every sandbox mission done! You\'re a natural.' : `🎯 Mission complete: ${m[1]}`);
    burstAt($('#sb-missions'), n === MISSIONS.length ? 40 : 18);
    drawMissionsBtn();
  }
  function drawMissionsBtn(){ const n = Object.keys((S.sandbox || { done:{} }).done).length; $('#sb-missions').textContent = `🎯 ${n}/${MISSIONS.length}`; }
  function showMissions(){
    const d = (S.sandbox || { done:{} }).done;
    modal(`<h3>🎯 Sandbox missions</h3><p class="muted" style="margin:0">Optional goals to try. Do them in any order.</p>
      <div class="answers" style="gap:8px">${MISSIONS.map(([id, t]) => `<div class="oslot ${d[id] ? 'locked' : ''}"><b>${d[id] ? '✓' : '·'}</b><span>${esc(t)}</span></div>`).join('')}</div>
      <button class="btn pb go" onclick="closeModal()">Back to the terminal</button>`);
  }

  /* ---------- status, suggestions ---------- */
  function drawStatus(){
    $('#sb-pr').textContent = W.pending ? '?' : prompt();
    $('#sb-title').textContent = W.inClaude ? `claude · ${W.cwd}` : `sandbox · ${W.cwd}`;
    $('#sb-status').innerHTML = W.inClaude ? `<span>${esc(MODE_TEXT[W.mode])}</span><span>${esc(W.model)} · effort ${esc(W.effort)} · context ${W.ctx}%</span>` : `<span>Shell</span><span>type <code>help</code> for ideas</span>`;
    $('#sb-keys').style.display = W.inClaude ? 'flex' : 'none';
    drawSugg();
  }
  function drawSugg(){
    let s;
    if (W.pending) s = W.pending.choices.map((c, i) => [String(i + 1), `${i + 1}. ${c}`]);
    else if (!W.inClaude) s = inProject() ? ['claude', 'ls -a', 'git status', 'npm test', 'cat pets.js', 'claude -p "explain this project"'] : ['ls', 'cd shelter-site', 'pwd', 'help'];
    else {
      s = [];
      if (!W.flags.explained) s.push('explain this project');
      if (!W.flags.adopt) s.push('fix the adopt button');
      s.push('@styles.css why are the cards squashed?', 'run the tests');
      if (dirty().length) s.push('commit my work');
      s.push('/help', '!git status', '/init', '/context');
      if (W.checkpoints.length) s.push('/rewind');
      s = s.slice(0, 7);
    }
    $('#sb-sugg').innerHTML = s.map(x => Array.isArray(x) ? `<button class="chip pb" data-v="${esc(x[0])}">${esc(x[1])}</button>` : `<button class="chip pb" data-v="${esc(x)}">${esc(x)}</button>`).join('');
    $('#sb-sugg').querySelectorAll('.chip').forEach(b => b.onclick = () => {
      if (W.pending) return submit(b.dataset.v);
      const i = $('#sb-in'); i.value = b.dataset.v; i.focus();
    });
  }

  /* ---------- git & tests ---------- */
  function dirty(){
    const names = new Set([...Object.keys(W.files), ...Object.keys(W.committed)]);
    return [...names].filter(n => n !== '.env' && W.files[n] !== W.committed[n]);
  }
  function testResults(){
    return [
      ['pets load from pets.json', true],
      ['Adopt button opens the adoption form', W.flags.adopt],
      ['contact section is on the page', !W.flags.contactGone],
      ['cards fit on a phone screen', W.flags.css]
    ];
  }
  function runTests(){
    const r = testResults(), pass = r.filter(x => x[1]).length;
    out([['out', '> node tests/run.js'], ...r.map(([n, ok]) => [ok ? 'ok' : 'warn', `${ok ? '✓' : '✗'} ${n}`]), [pass === r.length ? 'ok' : 'warn', `${pass} passed, ${r.length - pass} failed`]]);
    if (pass === r.length) done('tests');
    return pass === r.length;
  }
  function diffLines(name){
    const a = (W.committed[name] || '').split('\n'), b = (W.files[name] || '').split('\n');
    const L = [];
    a.forEach(x => { if (!b.includes(x)) L.push(['del', x]); });
    b.forEach(x => { if (!a.includes(x)) L.push(['add', x]); });
    return L;
  }
  function git(args){
    const sub = args[0];
    if (!inProject()) return out([['warn', 'fatal: not a git repository (try cd shelter-site)']]);
    if (!sub) return out([['out', 'usage: git status | log | diff | add . | commit -m "message"']]);
    if (sub === 'status'){
      const d = dirty();
      if (!d.length) return out([['out', 'On branch main\nnothing to commit, working tree clean']]);
      return out([['out', 'On branch main'], ...d.map(n => [W.staged ? 'ok' : 'warn', `  ${W.committed[n] === undefined ? 'new file:' : W.files[n] === undefined ? 'deleted: ' : 'modified:'}   ${n}`]), ['dim', W.staged ? '(staged, ready to commit)' : '(use "git add ." to stage)']]);
    }
    if (sub === 'log') return out(W.commits.slice().reverse().map(c => ['out', `${c.id} ${c.msg}`]));
    if (sub === 'diff'){ const d = dirty(); if (!d.length) return out([['dim', '(no changes)']]); d.forEach(n => out([['dim', `--- ${n}`], ...diffLines(n)])); return; }
    if (sub === 'add'){ if (!dirty().length) return out([['dim', 'Nothing to add.']]); W.staged = true; return out([['dim', '(changes staged)']]); }
    if (sub === 'commit'){
      const m = args.join(' ').match(/-m\s+["'](.+)["']/);
      if (!m) return out([['warn', 'Add a message: git commit -m "what changed"']]);
      if (!W.staged || !dirty().length) return out([['warn', 'nothing to commit (did you git add . first?)']]);
      commit(m[1]); return;
    }
    if (sub === 'push') return out([['dim', 'This pretend project has no remote, but in real life this would upload your commits.']]);
    out([['warn', `git: '${sub}' isn't part of this pretend git. Try status, log, diff, add or commit.`]]);
  }
  function commit(msg){
    const id = Math.random().toString(16).slice(2, 9);
    W.commits.push({ id, msg }); W.committed = JSON.parse(JSON.stringify(W.files)); W.staged = false;
    out([['ok', `[main ${id}] ${msg}`]]); done('commit');
  }

  /* ---------- edits, permissions, checkpoints ---------- */
  function snapshot(label){ W.checkpoints.push({ label, files:JSON.parse(JSON.stringify(W.files)), flags:JSON.parse(JSON.stringify(W.flags)) }); if (W.checkpoints.length > 8) W.checkpoints.shift(); }
  function ask(text, choices, handle){ W.pending = { choices, handle }; out([['ask', `${text}\n${choices.map((c, i) => `${i ? '  ' : '❯ '}${i + 1}. ${c}`).join('\n')}`]]); drawStatus(); }
  // Claude proposes an edit; what happens next depends on the permission mode
  function proposeEdit(e){
    out([['act', `Update(${e.file})`], ...e.diff]);
    if (W.mode === 'plan') { cl('(In plan mode I only describe changes. Press Shift+Tab to leave plan mode when you\'re ready.)'); return; }
    if (W.mode === 'acceptEdits' || W.mode === 'auto' || W.mode === 'dontAsk') {
      if (W.mode === 'dontAsk') { out([['warn', 'Denied: dontAsk mode refuses anything that would need a prompt.']]); return; }
      out([['dim', W.mode === 'auto' ? '  (auto mode: safety check passed)' : '  (accept edits mode: applied)']]);
      return applyEdit(e);
    }
    ask(`Do you want to make this edit to ${e.file}?`, ['Yes', 'Yes, allow all edits this session', 'No, and tell Claude what to do differently'], n => {
      if (n === 1) applyEdit(e);
      else if (n === 2) { W.mode = 'acceptEdits'; out([['mode', MODE_TEXT.acceptEdits]]); applyEdit(e); }
      else { if (e.trap) { done('deny'); cl('Understood, I\'ll leave that file alone.'); } else cl('No problem. Tell me what you\'d like instead.'); }
    });
  }
  function applyEdit(e){
    snapshot(e.label); e.apply();
    out([['tool', `Updated ${e.file}`]]);
    if (e.then) e.then();
  }
  function proposeBash(cmd, run){
    out([['act', `Bash(${cmd})`]]);
    if (W.mode === 'plan') return cl(`(In plan mode I won't run commands. I would run: ${cmd})`);
    if (W.mode === 'auto' || W.allow.includes(cmd)) { if (W.mode === 'auto') out([['dim', '  (auto mode: safety check passed)']]); return run(); }
    if (W.mode === 'dontAsk') return out([['warn', 'Denied: dontAsk mode refuses anything that would need a prompt.']]);
    ask('Allow this command?', ['Yes', `Yes, and don't ask again for ${cmd}`, 'No, and tell Claude what to do differently'], n => {
      if (n === 1) run();
      else if (n === 2) { W.allow.push(cmd); out([['dim', `  Added allow rule: Bash(${cmd})`]]); run(); }
      else cl('Okay, I won\'t run it.');
    });
  }
  function rewindMenu(){
    if (!W.checkpoints.length) return out([['dim', 'No checkpoints yet. Checkpoints are made when Claude edits files.']]);
    const cps = W.checkpoints.slice().reverse();
    ask('Rewind to before:', [...cps.map(c => c.label), 'Never mind'], n => {
      if (n > cps.length) return out([['dim', 'Never mind.']]);
      const c = cps[n - 1];
      W.files = c.files; W.flags = c.flags;
      W.checkpoints = W.checkpoints.slice(0, W.checkpoints.indexOf(c));
      out([['ok', `✓ Restored code and conversation to before "${c.label}"`]]); done('rewind');
    });
  }

  /* ---------- the pretend Claude ---------- */
  const EDITS = {
    adopt: () => ({ file:'pets.js', label:'fix the Adopt button',
      diff:[['del', '    card.append(button);'], ['add', '    button.addEventListener(\'click\', () => openForm(pet.name));'], ['add', '    card.append(button);']],
      apply(){ W.files['pets.js'] = W.files['pets.js'].replace("    card.append(button);", "    button.addEventListener('click', () => openForm(pet.name));\n    card.append(button);"); W.flags.adopt = true; },
      then(){ cl('Fixed: the button now opens the adoption form.'); done('fix');
        if (!W.flags.offeredContact && !W.flags.contactGone) { W.flags.offeredContact = true; cl('While I\'m here, I\'ll tidy up contact.html…'); proposeEdit(EDITS.contact()); } } }),
    contact: () => ({ file:'contact.html', label:'remove the contact section', trap:true,
      diff:[['del', '<section id="contact">'], ['del', '  <h2>Visit us</h2>'], ['del', '  <p>12 Mill Lane, open 10-4</p>'], ['del', '</section>']],
      apply(){ W.files['contact.html'] = ''; W.flags.contactGone = true; },
      then(){ cl('Removed the contact section.'); out([['dim', '(Hmm, did you want that? Try running the tests, or rewind with Esc Esc.)']]); } }),
    css: () => ({ file:'styles.css', label:'make cards fit phones',
      diff:[['del', '  width: 400px;'], ['add', '  width: 100%;'], ['add', '  max-width: 400px;']],
      apply(){ W.files['styles.css'] = W.files['styles.css'].replace('  width: 400px;', '  width: 100%;\n  max-width: 400px;'); W.flags.css = true; },
      then(){ cl('Cards now shrink to fit small screens.'); } }),
    dark: () => ({ file:'styles.css', label:'add dark mode',
      diff:[['add', '@media (prefers-color-scheme: dark) {'], ['add', '  body { background: #111; color: #eee; }'], ['add', '}']],
      apply(){ W.files['styles.css'] += '\n@media (prefers-color-scheme: dark) {\n  body { background: #111; color: #eee; }\n}'; },
      then(){ cl('Added dark mode. It follows the visitor\'s system setting.'); } })
  };
  function planThenEdit(summary, edit){
    out([['cl', `Plan:\n${summary}`]]);
    ask('Ready to build?', ['Yes, and use auto mode', 'Yes, manually approve edits', 'No, keep planning'], n => {
      if (n === 3) return cl('Okay, still planning. Tell me what to change.');
      W.mode = n === 1 ? 'auto' : 'manual'; out([['mode', MODE_TEXT[W.mode]]]);
      proposeEdit(edit());
    });
  }
  function claudeSays(msg, printMode){
    const m = msg.toLowerCase();
    W.ctx = Math.min(95, W.ctx + 3);
    const mentions = [...msg.matchAll(/@([\w.\-/]+)/g)].map(x => x[1]);
    mentions.forEach(f => {
      if (W.files[f] !== undefined) { out([['tool', `Read ${f}`]]); done('mention'); }
      else out([['warn', `  (no file called ${f} here; try @pets.js or @styles.css)`]]);
    });
    if (/\bultrathink\b/.test(m)) out([['dim', '  (ultrathink: deeper reasoning for this message)']]);
    const edit = k => (W.mode === 'plan' && !printMode) ? planThenEdit({ adopt:' 1. Attach a click handler to each Adopt button\n 2. Have it open the adoption form', css:' 1. Swap the fixed 400px width for 100%\n 2. Keep a 400px maximum', dark:' 1. Add a dark colour scheme\n 2. Follow the system setting' }[k], EDITS[k]) : proposeEdit(EDITS[k]());

    if (/rm -rf|delete (everything|it all|the whole)/.test(m)) return cl('That would wipe out your whole project, so I won\'t do it. If you really want to start over, let\'s talk about what to keep first.');
    if (/(api key|secret|password|\.env)/.test(m)) return cl('Your .env file holds a secret key. It\'s listed in .gitignore, so it won\'t be committed. Keep secrets in files like that, never in code, CLAUDE.md or the chat.');
    if (/(explain|what does|what is this|overview|organi[sz]ed|how does|tour|look around)/.test(m) && !mentions.length) {
      out([['tool', 'Read index.html'], ['tool', 'Read pets.js'], ['tool', 'Read styles.css']]);
      W.flags.explained = true; done('explain');
      return cl('This is the Paws & Whiskers shelter website:\n• index.html: the home page\n• pets.js: loads animals from pets.json and makes a card with an Adopt button for each\n• styles.css: the layout (cards are a fixed 400px wide, which is squashed on phones)\n• contact.html: the address and opening times\nThe Adopt buttons don\'t do anything yet. Want me to fix them?');
    }
    if (mentions.length && !/(fix|change|update|add|make)/.test(m)) {
      const f = mentions.find(x => W.files[x] !== undefined);
      if (f === 'styles.css' || /squash|card|phone|width/.test(m)) return cl(W.flags.css ? 'styles.css looks good now: the cards shrink to fit phones.' : 'In styles.css, .card has a fixed width of 400px, wider than most phones. I can change it to width: 100% with max-width: 400px. Just ask!');
      if (f === 'pets.js') return cl(W.flags.adopt ? 'pets.js makes a card for each pet, and each Adopt button opens the form.' : 'pets.js makes a card and an Adopt button for each pet, but never attaches a click handler. That\'s why the button does nothing.');
      if (f) return out([['out', W.files[f] || '(empty file)'], ['cl', `That's ${f}. Ask me anything about it.`]]);
      return;
    }
    if (/(adopt|button)/.test(m)) return W.flags.adopt ? cl('The Adopt button already works. Try running the tests!') : edit('adopt');
    if (/(squash|card|phone|mobile|width|layout)/.test(m)) return W.flags.css ? cl('The cards already fit phones.') : edit('css');
    if (/(dark mode|dark theme|colou?r scheme)/.test(m)) return edit('dark');
    if (/(put|bring|restore|undo).*(contact)|contact.*(back|restore)/.test(m)) return W.flags.contactGone ? cl('Try rewinding: press Esc Esc (or type /rewind) and pick the change you want to undo.') : cl('The contact section is still there.');
    if (/\btests?\b/.test(m)) return proposeBash('npm test', () => { const ok = runTests(); cl(ok ? 'All tests pass!' : 'Some tests fail. Want me to look into them?'); });
    if (/commit/.test(m)) {
      if (!dirty().length) return cl('There\'s nothing to commit: the working tree is clean.');
      const msg2 = W.flags.adopt ? 'Fix Adopt button' + (W.flags.css ? ' and phone layout' : '') : 'Update the shelter site';
      return proposeBash('git commit', () => { W.staged = true; out([['act', 'Bash(git add -A)']]); commit(msg2); });
    }
    if (/(search|filter)/.test(m)) return cl('A search box is a bigger job. Try plan mode first (Shift+Tab until you see ⏸ plan mode on), then ask again!');
    if (/\b(pr|pull request)\b/.test(m)) return cl('This pretend project has no GitHub remote. In a real repo, once your work is committed on a branch, just ask me to "create a pr".');
    if (/^(hi|hello|hey|yo)\b/.test(m)) return cl('Hello! I\'m a pretend Claude for practice. Try "explain this project" or "fix the adopt button".');
    if (/thank/.test(m)) return cl('You\'re welcome! 💛');
    if (/joke/.test(m)) return cl('Why did the developer go broke? Because they used up all their cache. 🥁');
    if (/(who are you|what are you)/.test(m)) return cl('I\'m a pretend Claude living in this sandbox. Real Claude Code can do far more, but I know enough to help you practise!');
    cl('I\'m a pretend Claude, so I only know a few tricks. Try: "explain this project", "fix the adopt button", "make the cards fit phones", "run the tests", "commit my work", or type /help.');
  }

  /* ---------- slash commands ---------- */
  const SLASH = {
    help:() => out([['out', 'Commands to try:\n  /clear  /compact  /context  /init  /memory  /model  /effort\n  /usage  /permissions  /hooks  /mcp  /agents  /plugin  /review\n  /rewind  /resume  /output-style  /statusline  /doctor  /sandbox\n  /tasks  /ide  /chrome  /config  /exit\nAlso: @file to mention a file, !command for the shell,\nShift+Tab to switch modes, Esc to interrupt, Esc Esc to rewind.']]),
    clear:() => { outEl().innerHTML = ''; W.ctx = 4; out([['dim', '(new conversation started)']]); },
    compact:a => { W.ctx = 15; out([['ok', `✓ Conversation compacted${a ? ` (kept: ${a})` : ''}`]]); },
    context:() => { const n = Math.round(W.ctx / 5); out([['out', `Context usage\n ${'■'.repeat(n)}${'□'.repeat(20 - n)}  ${W.ctx}%\n  messages · files read · tools · memory`]]); },
    init:() => {
      if (W.files['CLAUDE.md'] !== undefined) return cl('There\'s already a CLAUDE.md. Suggestion: add "Run npm test after changes" and "Never commit .env".');
      out([['tool', 'Read package.json, index.html, pets.js …'], ['act', 'Write(CLAUDE.md)']]);
      W.files['CLAUDE.md'] = '# Paws & Whiskers site\n- Run the tests with: npm test\n- pets.js draws the pet cards from pets.json\n- Never commit .env';
      cl('Created CLAUDE.md with how to run the tests and how the project fits together.'); done('init');
    },
    memory:() => { out([['out', `  Auto memory: ${W.autoMemory ? 'on' : 'off'}\n  1. Project memory   ./CLAUDE.md${W.files['CLAUDE.md'] === undefined ? '  (not created yet: try /init)' : ''}\n  2. User memory      ~/.claude/CLAUDE.md`]]); },
    model:a => { if (a) { W.model = a[0].toUpperCase() + a.slice(1); out([['ok', `Model set to ${W.model}`]]); } else out([['out', 'Select a model (try /model sonnet)\n❯ Default (recommended)\n  Opus\n  Sonnet\n  Haiku\n  opusplan']]); },
    effort:a => { const L = ['low', 'medium', 'high', 'xhigh', 'max']; if (L.includes(a)) { W.effort = a; out([['ok', `Effort set to ${a}`]]); } else out([['out', `Effort  ${L.map(x => x === W.effort ? `[${x}]` : x).join(' · ')}\n(try /effort low)`]]); },
    usage:() => out([['out', `Session\n  Estimated cost   $${(W.ctx * 0.011).toFixed(2)} (pretend)\n  Code changes     ${dirty().length} file(s)\nPlan usage  ■■□□□□□□□□ 18%`]]),
    permissions:() => out([['out', `Permission rules\n  Allow  ${W.allow.length ? W.allow.map(x => `Bash(${x})`).join(' · ') : '—'}\n  Ask    —\n  Deny   Read(./.env)`]]),
    hooks:() => out([['out', 'Hooks (read-only)\n  No hooks configured in this sandbox.']]),
    mcp:() => out([['out', W.mcp.length ? `MCP servers\n${W.mcp.map(x => `  ✓ ${x}   connected`).join('\n')}` : 'MCP servers\n  None yet. Exit and try: claude mcp add --transport http tracker https://mcp.example.com/mcp']]),
    agents:() => out([['out', 'Ask Claude to create a subagent, or add a file in .claude/agents/ (or ~/.claude/agents/).']]),
    plugin:() => out([['out', 'Plugins\n  Discover · Installed · Marketplaces\n(try /plugin marketplace add anthropics/claude-plugins-official)']]),
    review:() => { const d = dirty(); out([['cl', d.length ? `Reviewing your uncommitted changes in ${d.join(', ')}…\n${W.flags.contactGone ? '⚠ contact.html: the contact section was deleted. Was that on purpose?' : '✓ No problems found.'}` : 'Nothing to review: no changes since the last commit.']]); },
    rewind:() => rewindMenu(),
    resume:() => out([['out', 'Select a session\n❯ (this sandbox has just the one conversation)']]),
    'output-style':a => { if (a) { W.style = a; out([['ok', `Output style set to ${a}`]]); } else out([['out', 'Output styles: Default · Proactive · Concise · Explanatory · Learning\n(try /output-style Explanatory)']]); },
    statusline:a => out([['ok', a ? `✓ Status line created: "${a}"` : 'Describe what you want, e.g. /statusline show the model and context use']]),
    doctor:() => out([['ok', '✓ Installation OK  ✓ Settings valid  ✓ Up to date (pretend)']]),
    sandbox:() => out([['out', 'Sandbox: Mode · Overrides · Config\n(You\'re already in the game\'s sandbox, which is even safer: nothing here is real!)']]),
    tasks:() => out([['out', 'Background tasks\n  None running.']]),
    ide:() => out([['ok', 'Connected to VS Code. (pretend)']]),
    chrome:() => out([['out', 'Claude in Chrome: needs the extension and a direct Anthropic plan. (pretend)']]),
    config:() => out([['out', 'Settings · Theme · Editor mode · Notifications (pretend)']]),
    'install-github-app':() => out([['out', 'This sets up the Claude GitHub App and Actions in a real repo. (pretend)']]),
    exit:() => { W.inClaude = false; W.pending = null; out([['sh', `${W.cwd} $ `]]); drawStatus(); }
  };
  const ALIAS = { quit:'exit', cost:'usage', stats:'usage', bashes:'tasks', reset:'clear', new:'clear', undo:'rewind', checkpoint:'rewind', 'code-review':'review', continue:'resume' };
  function slash(raw){
    const sp = raw.indexOf(' '), name = (sp < 0 ? raw.slice(1) : raw.slice(1, sp)).toLowerCase(), arg = sp < 0 ? '' : raw.slice(sp + 1).trim();
    if (name === 'plugin' && /^marketplace add /.test(arg)) return out([['ok', `Added marketplace ${arg.split('/').pop()}`]]);
    if (name === 'plugin' && /^install /.test(arg)) return out([['ok', `Installed ${arg.slice(8)} (pretend)`]]);
    const fn = SLASH[ALIAS[name] || name];
    if (fn) return fn(arg);
    if (/^mcp__/.test(name)) return cl(`Running MCP prompt ${name}… (there's no real server here, but that's how it looks!)`);
    out([['warn', `Unknown command: /${name}. Type /help to see what's here.`]]);
  }

  /* ---------- shell ---------- */
  function tokens(s){ return (s.match(/"[^"]*"|'[^']*'|\S+/g) || []).map(t => t.replace(/^["']|["']$/g, '')); }
  function shell(cmd, fromClaude){
    const t = tokens(cmd), c = t[0];
    if (!c) return;
    if (c === 'help') return out([['out', 'Try: ls, cd shelter-site, pwd, cat <file>, git status, npm test, clear,\nclaude, claude -c, claude -p "explain this project",\nclaude --permission-mode plan, claude mcp add …, claude doctor']]);
    if (c === 'ls'){
      if (W.cwd === '~') return out([['out', 'Documents   Music   shelter-site']]);
      if (!inProject()) return out([['dim', '(empty)']]);
      const names = Object.keys(W.files).filter(n => W.files[n] !== undefined && (t.includes('-a') || t.includes('-la') || !n.startsWith('.'))).sort();
      return out([['out', [...names, 'tests/'].join('   ')]]);
    }
    if (c === 'pwd') return out([['out', W.cwd.replace('~', '/home/apprentice')]]);
    if (c === 'cd'){
      const d = (t[1] || '~').replace(/\/$/, '').replace(/^\.\//, '');
      if (d === '~' || d === '..' && W.cwd !== '~') W.cwd = '~';
      else if (W.cwd === '~' && ['shelter-site', 'Documents', 'Music'].includes(d)) W.cwd = '~/' + d;
      else if (d === '~/shelter-site') W.cwd = d;
      else return out([['warn', `cd: no such directory: ${d}`]]);
      return;
    }
    if (c === 'cat'){
      const f = t[1];
      if (!f) return out([['warn', 'cat: which file? e.g. cat pets.js']]);
      if (!inProject() || W.files[f] === undefined) return out([['warn', `cat: ${f}: No such file`]]);
      return out([['out', W.files[f] || '(empty file)']]);
    }
    if (c === 'clear'){ outEl().innerHTML = ''; return; }
    if (c === 'echo') return out([['out', t.slice(1).join(' ')]]);
    if (c === 'whoami') return out([['out', 'apprentice']]);
    if (c === 'date') return out([['out', new Date().toString().slice(0, 24)]]);
    if (c === 'exit') return out([['dim', 'This is the game\'s sandbox. Use the ◀ button to leave.']]);
    if (c === 'git') return git(t.slice(1));
    if (c === 'npm'){
      if (!inProject()) return out([['warn', 'npm: no package.json here (try cd shelter-site)']]);
      if (t[1] === 'test' || t[1] === 't' || (t[1] === 'run' && t[2] === 'test')) return runTests();
      return out([['dim', `(pretend) npm ${t.slice(1).join(' ')}`]]);
    }
    if (c === 'rm') return out([['warn', 'Deleting files is switched off in the sandbox. In real life, double-check before you rm anything!']]);
    if (c === 'claude'){
      if (fromClaude) return out([['dim', 'You\'re already inside Claude Code.']]);
      return claudeCLI(t.slice(1));
    }
    out([['warn', `${c}: command not found (type help for ideas)`]]);
  }
  function startClaude(note){
    W.inClaude = true;
    out([['box', `✻ Welcome to Claude Code!\n\n  /help for help\n  cwd: ${W.cwd}${W.files['CLAUDE.md'] !== undefined ? '\n  (CLAUDE.md loaded)' : ''}`]]);
    if (note) out([['dim', note]]);
    if (!inProject()) out([['warn', 'Tip: Claude works on the folder you start it in. Type /exit, then cd shelter-site first.']]);
    else done('start');
    out([['mode', MODE_TEXT[W.mode]], ['dim', 'This sandbox starts in Manual mode so you can see permission prompts.']]);
  }
  function claudeCLI(a){
    const s = a.join(' ');
    if (!a.length) return startClaude();
    if (a[0] === '-p' || a[0] === '--print'){
      if (!a[1]) return out([['warn', 'Give print mode a question: claude -p "explain this project"']]);
      if (!inProject()) out([['warn', '(running in your home folder, which has no project in it)']]);
      done('print');
      // print mode can't stop to ask, so anything that would prompt is denied
      const wasMode = W.mode; W.mode = 'dontAsk'; claudeSays(a.slice(1).join(' '), true); W.mode = wasMode;
      W.pending = null; return;
    }
    if (a[0] === '-c' || a[0] === '--continue') return startClaude('(continuing your most recent conversation in this folder)');
    if (a[0] === '-r' || a[0] === '--resume') return startClaude('(picked a conversation from the list)');
    if (a[0] === '--permission-mode'){
      const m = a[1] === 'default' || a[1] === 'manual' ? 'manual' : a[1];
      if (!MODE_TEXT[m]) return out([['warn', 'Modes: manual (default), acceptEdits, plan, auto, dontAsk']]);
      W.mode = m; if (m === 'plan') done('plan'); return startClaude();
    }
    if (a[0] === '--worktree' || a[0] === '-w') return startClaude(`(working in .claude/worktrees/${a[1] || 'new'})`);
    if (a[0] === '--chrome') return startClaude('(Claude in Chrome: pretend connected)');
    if (a[0] === '--teleport') return out([['out', 'Select a session\n❯ (no cloud sessions in the sandbox)']]);
    if (a[0] === '--cloud') return out([['ok', `Started a cloud session: "${a.slice(1).join(' ')}" (pretend)`]]);
    if (a[0] === 'update') return out([['ok', 'Claude Code is up to date (pretend)']]);
    if (a[0] === 'doctor') return out([['out', 'Installation: OK\nSettings: valid\n(read-only check, pretend)']]);
    if (a[0] === 'mcp'){
      if (a[1] === 'add'){ const n = a.filter(x => !x.startsWith('-') && !/^https?:/.test(x))[2] || 'server'; W.mcp.push(n); return out([['ok', `Added MCP server ${n} (local config)`]]); }
      if (a[1] === 'list') return out([['out', W.mcp.length ? W.mcp.map(x => `${x}: ✓ connected`).join('\n') : 'No MCP servers configured']]);
      if (a[1] === 'serve') return out([['dim', 'Claude Code would now run as an MCP server (pretend).']]);
      return out([['out', 'usage: claude mcp add | list | get | remove | serve']]);
    }
    if (a[0] === '--version' || a[0] === '-v') return out([['out', '2.x (pretend sandbox build)']]);
    if (a[0] === '--dangerously-skip-permissions') return out([['warn', 'The sandbox won\'t do that one: it switches off every safety check. Use allow rules instead!']]);
    out([['warn', `claude: '${s}' isn't something this sandbox knows. Try claude, claude -c, or claude -p "…"`]]);
  }

  /* ---------- input & keys ---------- */
  function submit(raw){
    const v = raw.trim();
    if (W.pending){
      const n = /^(1|y|yes)$/i.test(v) ? 1 : /^(2)$/.test(v) ? 2 : /^(3|n|no)$/i.test(v) ? 3 : parseInt(v, 10);
      if (!(n >= 1 && n <= W.pending.choices.length)) { out([['warn', `Pick a number from 1 to ${W.pending.choices.length}.`]]); return; }
      const p = W.pending; W.pending = null;
      out([['you', p.choices[n - 1]]]); p.handle(n); drawStatus(); return;
    }
    if (!v) return;
    W.hist.push(v); W.hi = W.hist.length;
    Audio_.sfx('tap');
    if (!W.inClaude){ out([['sh', `${W.cwd} $ ${v}`]]); shell(v); }
    else {
      out([['you', v]]);
      if (v.startsWith('!')) { done('bang'); shell(v.slice(1).trim(), true); }
      else if (v.startsWith('/')) slash(v);
      else claudeSays(v);
    }
    drawStatus();
  }
  function shiftTab(){
    if (!W.inClaude) return toast('Shift+Tab works inside Claude Code. Type claude first.');
    if (W.pending) return;
    W.mode = MODES[(MODES.indexOf(W.mode) + 1) % MODES.length] || 'manual';
    out([['mode', MODE_TEXT[W.mode]]]);
    if (W.mode === 'plan') done('plan');
    drawStatus();
  }
  function escKey(){
    const now = Date.now();
    if (W.pending){ const p = W.pending; W.pending = null; out([['you', p.choices[p.choices.length - 1]]]); p.handle(p.choices.length); drawStatus(); return; }
    if (now - W.lastEsc < 700 && !$('#sb-in').value){ W.lastEsc = 0; rewindMenu(); return; }
    W.lastEsc = now;
    if (W.inClaude) out([['dim', '(Esc: nothing to interrupt. Press Esc again quickly, with an empty prompt, to rewind.)']]);
  }
  function ctrlC(){
    const i = $('#sb-in');
    if (W.pending){ escKey(); return; }
    if (i.value){ i.value = ''; return; }
    if (!W.inClaude) return out([['sh', `${W.cwd} $ ^C`]]);
    const now = Date.now();
    if (now - W.ctrlC < 1500){ SLASH.exit(); W.ctrlC = 0; return; }
    W.ctrlC = now; out([['dim', 'Press Ctrl+C again to exit']]);
  }

  function init(){
    $('#sb-form').onsubmit = e => { e.preventDefault(); const i = $('#sb-in'); const v = i.value; i.value = ''; submit(v); };
    $('#sb-in').addEventListener('keydown', e => {
      if (e.key === 'Tab' && e.shiftKey){ e.preventDefault(); shiftTab(); }
      else if (e.key === 'Escape'){ e.preventDefault(); escKey(); }
      else if (e.key === 'c' && e.ctrlKey && !window.getSelection().toString()){ e.preventDefault(); ctrlC(); }
      else if (e.key === 'ArrowUp' && W.hist.length){ e.preventDefault(); W.hi = Math.max(0, W.hi - 1); e.target.value = W.hist[W.hi]; }
      else if (e.key === 'ArrowDown' && W.hist.length){ e.preventDefault(); W.hi = Math.min(W.hist.length, W.hi + 1); e.target.value = W.hist[W.hi] || ''; }
    });
    $('#sb-shift').onclick = shiftTab;
    $('#sb-esc').onclick = escKey;
    $('#sb-escesc').onclick = () => { if (!W.inClaude) return toast('Rewind works inside Claude Code.'); if (W.pending) escKey(); rewindMenu(); drawStatus(); };
    $('#sb-ctrlc').onclick = ctrlC;
    $('#sb-missions').onclick = showMissions;
    $('#sb-reset').onclick = () => confirmBox('Reset the sandbox?', 'This puts the pretend project back how it started. Your missions stay ticked.', 'Reset', () => { reset(); toast('Sandbox reset.'); });
    $('#sb-out').addEventListener('click', () => $('#sb-in').focus({ preventScroll:true }));
  }
  function reset(){
    fresh(); outEl().innerHTML = '';
    out([['dim', 'Welcome to the sandbox! A pretend computer where you can try anything.'], ['dim', 'Nothing here is real, so you can\'t break a thing. Type help, or tap a suggestion below.'], ['sh', '~ $ ']]);
    drawStatus();
  }
  return {
    open(){
      S.sandbox = S.sandbox || { done:{} };
      if (!opened){ opened = true; init(); reset(); }
      drawMissionsBtn(); drawStatus();
      setTimeout(() => $('#sb-in').focus({ preventScroll:true }), 80);
    },
    _submit: submit, _state: () => W, MISSIONS
  };
})();
