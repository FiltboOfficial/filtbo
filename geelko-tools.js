/* Geelko AI tools: Upload files, Plugins (GitHub) and press-and-hold.
   The GitHub key is saved only on this phone and is sent only to api.github.com. */
(function () {
  'use strict';
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
  const btn = (cls, text, run) => { const b = el('button', cls, text); b.type = 'button'; if (run) b.onclick = () => run(b); return b; };
  const user = () => String((window.filtboGeelkoUser && window.filtboGeelkoUser()) || '').toLowerCase();

  /* ---------- Upload files ---------- */
  const MAX_BYTES = 4 * 1024 * 1024, MAX_TEXT = 100000;
  const MEDIA = { pdf: 'application/pdf', mp3: 'audio/mp3', wav: 'audio/wav', m4a: 'audio/mp4', aac: 'audio/aac', ogg: 'audio/ogg', oga: 'audio/ogg', flac: 'audio/flac' };
  const TEXT = /\.(html?|css|js|mjs|cjs|jsx|ts|tsx|json|jsonc|md|txt|csv|xml|svg|ya?ml|toml|ini|py|java|kt|swift|c|h|cpp|cs|go|rs|rb|php|sh|sql|dart|vue|webmanifest|srt|log)$/i;

  async function readFile(file) {
    const name = String(file.name || 'file').slice(0, 120);
    const ext = (name.split('.').pop() || '').toLowerCase();
    if (MEDIA[ext]) {
      if (file.size > MAX_BYTES) throw new Error('That file is too big. Music and PDF files can be up to 4 MB.');
      const url = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(new Error('I couldn’t open that file.')); r.readAsDataURL(file); });
      return { name, mime: MEDIA[ext], data: String(url).split(',')[1] };
    }
    if (TEXT.test(name) || /^text\//.test(file.type)) {
      if (file.size > MAX_BYTES) throw new Error('That file is too big. Please choose one under 4 MB, or connect GitHub for large code files.');
      const text = await file.text();
      return { name, text: text.slice(0, MAX_TEXT), cut: text.length > MAX_TEXT };
    }
    throw new Error('I can open music, PDF, HTML, code and text files, pictures and videos. That file type isn’t supported yet.');
  }

  /* ---------- Press and hold (1 second) ---------- */
  function hold(node, run) {
    let timer = 0, x = 0, y = 0, fired = false;
    const stop = () => { clearTimeout(timer); node.classList.remove('gk-held'); };
    node.addEventListener('pointerdown', e => {
      if (e.button || e.target.closest('button')) return;
      fired = false; x = e.clientX; y = e.clientY; node.classList.add('gk-held');
      timer = setTimeout(() => { stop(); fired = true; navigator.vibrate?.(15); run(); }, 1000);
    });
    node.addEventListener('pointermove', e => { if (Math.hypot(e.clientX - x, e.clientY - y) > 10) stop(); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => node.addEventListener(n, stop));
    node.addEventListener('click', e => { if (fired) { fired = false; e.stopPropagation(); e.preventDefault(); } }, true);
    node.addEventListener('contextmenu', e => { e.preventDefault(); if (e.pointerType === 'mouse') { stop(); run(); } });
  }

  // Bottom sheet in the app's style. items: [{label, run, danger, confirm}]
  function sheet(title, items) {
    document.querySelector('.gk-veil')?.remove();
    const veil = el('div', 'gk-veil'), panel = el('div', 'gk-sheet'), opened = Date.now();
    veil.setAttribute('role', 'dialog'); veil.setAttribute('aria-label', title);
    panel.append(el('div', 'gk-grip'), el('h3', '', title));
    items.forEach(it => panel.appendChild(btn('gk-row' + (it.danger ? ' danger' : ''), it.label, b => {
      if (it.confirm && !b.dataset.sure) { b.dataset.sure = '1'; b.textContent = it.confirm; return; }
      veil.remove(); it.run();
    })));
    veil.appendChild(panel);
    // Ignore the tap made by lifting the finger after the hold.
    veil.addEventListener('click', e => { if (Date.now() - opened < 400) { e.stopPropagation(); e.preventDefault(); } else if (e.target === veil) veil.remove(); }, true);
    document.body.appendChild(veil);
    return { veil, panel };
  }

  function ask(title, value, save) {
    const s = sheet(title, []);
    const input = el('input', 'gk-input'); input.value = value; input.maxLength = 60; input.setAttribute('aria-label', title);
    const done = () => { const v = input.value.trim(); if (!v) return; s.veil.remove(); save(v); };
    input.onkeydown = e => { if (e.key === 'Enter') done(); };
    s.panel.append(input, btn('gk-main', 'Save', done), btn('gk-row', 'Cancel', () => s.veil.remove()));
    setTimeout(() => { input.focus(); input.select(); }, 450);
  }

  /* ---------- GitHub plugin ---------- */
  // Only these accounts see Plugins. They must be signed in with Google; typing the email is not enough.
  // The server keeps the same list in src/api/geelko.js.
  const PLUGIN_EMAILS = ['joshwinnerbtc@gmail.com', 'joshuaorah5@gmail.com', 'gospelanimationlcc@gmail.com'];
  const allowed = () => {
    let u = null; try { u = window.firebase.auth().currentUser; } catch (e) {}
    const email = String(u?.email || '').toLowerCase();
    return !!u && u.emailVerified && email === user() && PLUGIN_EMAILS.includes(email);
  };
  const SVG = {
    github: 'M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.4 7.4 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z',
    repo: 'M2 2.5A2.5 2.5 0 0 1 4.5 0h8.75c.41 0 .75.34.75.75v12.5c0 .41-.34.75-.75.75h-2.5a.75.75 0 0 1 0-1.5h1.75v-2h-8a1 1 0 0 0-.71 1.7.75.75 0 1 1-1.07 1.05A2.5 2.5 0 0 1 2 11.5zm10.5-1h-8a1 1 0 0 0-1 1v6.71c.31-.14.65-.21 1-.21h8z',
    web: 'M8 0a8 8 0 1 0 0 16A8 8 0 0 0 8 0zM1.6 7a6.5 6.5 0 0 1 4-5C4.9 3.3 4.5 5.1 4.5 7zm0 2h2.9c0 1.9.4 3.7 1.1 5a6.5 6.5 0 0 1-4-5zM6 9h4c-.1 2.9-1.2 5-2 5s-1.9-2.1-2-5zm0-2c.1-2.9 1.2-5 2-5s1.9 2.1 2 5zm4.4 7c.7-1.3 1.1-3.1 1.1-5h2.9a6.5 6.5 0 0 1-4 5zm1.1-7c0-1.9-.4-3.7-1.1-5a6.5 6.5 0 0 1 4 5z',
    lock: 'M4 4a4 4 0 0 1 8 0v2h.25c.97 0 1.75.78 1.75 1.75v5.5c0 .97-.78 1.75-1.75 1.75h-8.5C2.78 15 2 14.22 2 13.25v-5.5C2 6.78 2.78 6 3.75 6H4zm6.5 2V4a2.5 2.5 0 0 0-5 0v2z'
  };
  function icon(name) {
    const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path');
    s.setAttribute('viewBox', '0 0 16 16'); s.setAttribute('class', 'gk-icon'); s.setAttribute('aria-hidden', 'true');
    p.setAttribute('d', SVG[name]); s.appendChild(p); return s;
  }
  const key = () => 'filtboGeelkoGithub:' + user();
  const load = () => { try { return JSON.parse(localStorage.getItem(key())) || null; } catch (e) { return null; } };
  const save = v => { try { v ? localStorage.setItem(key(), JSON.stringify(v)) : localStorage.removeItem(key()); } catch (e) {} paintChip(); };
  const active = () => { const g = allowed() && load(); return g && g.on && g.repo ? g : null; };

  async function gh(path, opts = {}, token) {
    const r = await fetch('https://api.github.com' + path, {
      method: opts.method || 'GET', cache: 'no-store',
      headers: { Authorization: 'Bearer ' + (token || load()?.token), Accept: opts.raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json' },
      body: opts.body ? JSON.stringify(opts.body) : undefined
    });
    if (!r.ok) {
      const why = r.status === 401 ? 'GitHub did not accept the key. Connect again in Plugins.'
        : r.status === 403 ? 'GitHub refused. Check the key allows Contents and Pull requests (read and write).'
        : r.status === 404 ? 'GitHub could not find that file or project (or the key cannot see it).'
        : 'GitHub error ' + r.status + '.';
      const err = new Error(why); err.status = r.status; throw err;
    }
    return opts.raw ? r.text() : r.json();
  }
  const enc = p => p.split('/').map(encodeURIComponent).join('/');
  const clean = p => String(p || '').trim().replace(/^\/+|\/+$/g, '').replace(/^\.$/, '');
  const fileText = (g, path) => gh('/repos/' + g.repo + '/contents/' + enc(path) + '?ref=' + encodeURIComponent(g.branch), { raw: true });
  const short = line => line.length > 300 ? line.slice(0, 300) + ' …[long line cut]' : line;

  // One look at the project: list, read or find.
  async function look(g, verb, path, extra) {
    path = clean(path);
    if (verb === 'list') {
      const d = await gh('/repos/' + g.repo + '/contents/' + enc(path) + '?ref=' + encodeURIComponent(g.branch));
      return (Array.isArray(d) ? d : [d]).slice(0, 200).map(x => x.type + ' ' + x.path + (x.type === 'file' ? ' (' + x.size + ' bytes)' : '')).join('\n');
    }
    const lines = (await fileText(g, path)).split('\n');
    if (verb === 'read') {
      const m = /(\d+)\s*-\s*(\d+)/.exec(extra || '');
      const from = m ? Math.max(1, +m[1]) : 1, to = Math.min(lines.length, m ? +m[2] : from + 199, from + 249);
      return path + ' lines ' + from + '-' + to + ' of ' + lines.length + ':\n' + lines.slice(from - 1, to).map(short).join('\n').slice(0, 16000);
    }
    const want = String(extra || '').toLowerCase(), hits = [];
    if (!want) return 'Give the words to find.';
    for (let i = 0; i < lines.length && hits.length < 12; i++) {
      if (!lines[i].toLowerCase().includes(want)) continue;
      hits.push('--- line ' + (i + 1) + ' ---\n' + lines.slice(Math.max(0, i - 3), i + 6).map(short).join('\n'));
      i += 5;
    }
    return hits.length ? hits.join('\n').slice(0, 16000) : 'No match for "' + extra + '" in ' + path + '.';
  }

  // Reads "FILE: path / <<<<<<< OLD / ======= / >>>>>>> NEW" blocks.
  function parseEdits(text) {
    const edits = [], re = /FILE:[ \t]*(.+?)[ \t]*\r?\n<<<<<<< OLD\r?\n([\s\S]*?)=======\r?\n([\s\S]*?)>>>>>>> NEW/g;
    let m;
    while ((m = re.exec(text))) edits.push({ path: clean(m[1].replace(/`/g, '')), old: m[2].replace(/\r?\n$/, ''), new: m[3].replace(/\r?\n$/, '') });
    return edits;
  }

  // Applies the edits to the newest copy of each file. Each OLD part must match exactly once.
  async function build(g, edits, base) {
    const files = new Map();
    for (const e of edits) {
      if (!e.path || e.path.split('/').includes('..')) throw new Error('That file name is not allowed.');
      if (!files.has(e.path)) {
        let text = null;
        try { text = await fileText(Object.assign({}, g, { branch: base || g.branch }), e.path); }
        catch (err) { if (err.status !== 404) throw err; }
        files.set(e.path, text);
      }
      let text = files.get(e.path);
      const crlf = text !== null && text.includes('\r\n');
      const old = crlf ? e.old.replace(/\r?\n/g, '\r\n') : e.old, neu = crlf ? e.new.replace(/\r?\n/g, '\r\n') : e.new;
      if (!e.old) {
        if (text !== null) throw new Error(e.path + ' already exists, so the OLD part must not be empty.');
        files.set(e.path, neu + '\n');
      } else {
        const at = text === null ? -1 : text.indexOf(old);
        if (at < 0) throw new Error('The OLD part was not found in ' + e.path + '. Read the file again and copy it exactly.');
        if (text.indexOf(old, at + 1) >= 0) throw new Error('The OLD part appears more than once in ' + e.path + '. Include more lines around it.');
        files.set(e.path, text.slice(0, at) + neu + text.slice(at + old.length));
      }
    }
    return files;
  }

  // Saves to a new branch and opens a pull request. The live branch is never written to.
  async function publish(g, title, edits) {
    const repo = '/repos/' + g.repo;
    const head = (await gh(repo + '/git/ref/heads/' + enc(g.branch))).object.sha;
    const files = await build(g, edits, head);
    const tree = [];
    for (const [path, content] of files) {
      const blob = await gh(repo + '/git/blobs', { method: 'POST', body: { content, encoding: 'utf-8' } });
      tree.push({ path, mode: '100644', type: 'blob', sha: blob.sha });
    }
    const parent = await gh(repo + '/git/commits/' + head);
    const made = await gh(repo + '/git/trees', { method: 'POST', body: { base_tree: parent.tree.sha, tree } });
    const commit = await gh(repo + '/git/commits', { method: 'POST', body: { message: 'Geelko AI: ' + title, tree: made.sha, parents: [head] } });
    const branch = 'geelko/' + Date.now();
    await gh(repo + '/git/refs', { method: 'POST', body: { ref: 'refs/heads/' + branch, sha: commit.sha } });
    try {
      const pr = await gh(repo + '/pulls', { method: 'POST', body: { title: 'Geelko AI: ' + title, head: branch, base: g.branch, body: 'Made with Geelko AI. Check the changes, then merge to publish.' } });
      return { url: pr.html_url, label: 'Open the pull request' };
    } catch (e) {
      return { url: 'https://github.com/' + g.repo + '/compare/' + g.branch + '...' + branch, label: 'Open your changes' };
    }
  }

  // The card that shows a proposed change and asks before saving it.
  function card(g, title, edits) {
    const wrap = document.getElementById('aiChatMessages');
    const box = el('div', 'gk-card');
    box.append(el('strong', '', title), el('small', '', g.repo + ' · not saved yet'));
    edits.forEach(e => {
      const d = el('details'); d.open = edits.length === 1;
      d.appendChild(el('summary', '', e.path));
      const pre = el('pre');
      if (e.old) e.old.split('\n').forEach(l => pre.appendChild(el('span', 'gk-del', '- ' + short(l))));
      e.new.split('\n').forEach(l => pre.appendChild(el('span', 'gk-add', '+ ' + short(l))));
      d.appendChild(pre); box.appendChild(d);
    });
    const bar = el('div', 'gk-bar'), note = el('p');
    bar.append(btn('gk-main', 'Apply to GitHub', async b => {
      b.disabled = true; b.textContent = 'Saving…'; note.textContent = '';
      try {
        const done = await publish(g, title, edits);
        bar.remove(); box.querySelector('small').textContent = g.repo + ' · saved. Merge it to publish.';
        const a = el('a', 'gk-main', done.label); a.href = done.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; box.appendChild(a);
      } catch (e) { b.disabled = false; b.textContent = 'Apply to GitHub'; note.textContent = e.message; }
    }), btn('gk-ghost', 'Cancel', () => box.remove()));
    box.append(bar, note);
    wrap.appendChild(box); wrap.scrollTop = wrap.scrollHeight;
  }

  /* Runs Geelko's GitHub steps until it has an answer.
     send(github) asks Geelko again and returns [response, data]; think(label) shows what it is doing. */
  async function agent(res, data, send, think) {
    const g = active(), log = [];
    for (let step = 0; g && res?.ok && data?.github; step++) {
      const order = String(data.github).trim();
      const m = /^GITHUB:\s*(list|read|find|edit)\s*(?:\|([^\n]*))?/i.exec(order);
      if (!m) return [res, { reply: order.replace(/^GITHUB:\s*/i, '') }];
      const verb = m[1].toLowerCase(), parts = String(m[2] || '').split('|').map(x => x.trim());
      let result;
      if (verb === 'edit') {
        const title = (parts[0] || 'Update code').slice(0, 72), edits = parseEdits(order);
        think('Checking the change against your code…');
        try {
          if (!edits.length) throw new Error('No edit blocks found. Use the exact format.');
          await build(g, edits);
          card(g, title, edits);
          return [res, { reply: 'I’ve prepared the change “' + title + '”. Check the card above, then tap **Apply to GitHub**. Your live app stays the same until you merge it.', streamed: false }];
        } catch (e) { result = 'ERROR: ' + e.message; }
      } else {
        think((verb === 'list' ? 'Looking through ' : verb === 'read' ? 'Reading ' : 'Searching ') + (clean(parts[0]) || 'your project') + '…');
        try { result = await look(g, verb, parts[0], parts.slice(1).join('|')); }
        catch (e) { result = 'ERROR: ' + e.message; }
      }
      log.push({ call: order.slice(0, 6000), result });
      while (log.length > 1 && JSON.stringify(log).length > 70000) log.shift();
      if (step >= 7) return [res, { reply: 'I looked through several parts of your project but couldn’t finish in one go. Tell me the file or the exact words on the screen you want changed, and I’ll continue.' }];
      think('Thinking about your code…');
      [res, data] = await send({ repo: g.repo, branch: g.branch, log });
    }
    return [res, data];
  }

  /* ---------- Plugins screen ---------- */
  function overlay(title) {
    document.querySelector('.gk-veil')?.remove();
    const s = sheet(title, []);
    s.panel.appendChild(btn('gk-x', '×', () => s.veil.remove())).setAttribute('aria-label', 'Close');
    return s.panel;
  }

  function pluginRow(box, mark, name, about, action, run) {
    const row = el('div', 'gk-plugin'), copy = el('div');
    copy.append(el('strong', '', name), el('small', '', about));
    row.append(icon(mark), copy, btn('gk-ghost', action, run)); box.appendChild(row);
  }

  function plugins() {
    if (!allowed()) return;
    const p = overlay('Plugins'), g = load(), web = document.getElementById('aiPref_web');
    pluginRow(p, 'github', 'GitHub', !g ? 'Let Geelko read and update your code' : g.repo ? g.repo + (g.on ? ' · on' : ' · off') : 'Choose a repository', g ? 'Manage' : 'Add', github);
    if (web) pluginRow(p, 'web', 'Live web search', web.checked ? 'On' : 'Off', web.checked ? 'Turn off' : 'Turn on', () => { web.checked = !web.checked; web.dispatchEvent(new Event('change')); plugins(); });
  }

  async function myRepos(token) {
    const all = [];
    for (let page = 1; page <= 5; page++) {
      const list = await gh('/user/repos?per_page=100&sort=pushed&page=' + page, {}, token);
      all.push(...list);
      if (list.length < 100) break;
    }
    return all.filter(r => r.permissions?.push);
  }

  // The list of repositories: tap the one Geelko should work on.
  function chooseRepo() {
    if (!allowed() || !load()) return;
    const p = overlay('Choose a repository');
    const find = el('input', 'gk-input'); find.type = 'search'; find.placeholder = 'Search repositories'; find.setAttribute('aria-label', 'Search repositories');
    const list = el('div', 'gk-repos'), note = el('p', 'gk-note', 'Loading your repositories…');
    p.append(find, note, list, btn('gk-row', 'Back', github));
    let repos = [];
    const paint = () => {
      const want = find.value.trim().toLowerCase(), now = load()?.repo;
      const shown = repos.filter(r => r.full_name.toLowerCase().includes(want));
      list.textContent = '';
      shown.forEach(r => {
        const row = btn('gk-repo', undefined, () => { save(Object.assign(load(), { repo: r.full_name, branch: r.default_branch, on: true })); github(); });
        const copy = el('span');
        copy.append(el('strong', '', r.name), el('small', '', r.owner.login + ' · ' + (r.private ? 'Private' : 'Public')));
        row.append(icon(r.private ? 'lock' : 'repo'), copy);
        if (r.full_name === now) { row.setAttribute('aria-current', 'true'); row.appendChild(el('b', '', '✓')); }
        list.appendChild(row);
      });
      note.textContent = shown.length ? '' : repos.length ? 'No repository matches that search.' : 'This key has no repositories it can edit.';
    };
    find.oninput = paint;
    myRepos().then(found => { repos = found; paint(); }).catch(e => { note.textContent = e.message; });
  }

  function github() {
    if (!allowed()) return;
    const p = overlay('GitHub'), g = load();
    if (!g) {
      const steps = el('ol');
      ['Tap “Create a GitHub key”.', 'Choose the repositories Geelko may edit.', 'Set “Contents” and “Pull requests” to Read and write.', 'Copy the key, paste it below and tap Connect.'].forEach(t => steps.appendChild(el('li', '', t)));
      p.appendChild(steps);
      const a = el('a', 'gk-ghost', 'Create a GitHub key'); a.href = 'https://github.com/settings/personal-access-tokens/new'; a.target = '_blank'; a.rel = 'noopener noreferrer';
      const input = el('input', 'gk-input'); input.type = 'password'; input.placeholder = 'Paste your key'; input.autocomplete = 'off'; input.setAttribute('aria-label', 'GitHub key');
      const note = el('p', 'gk-note');
      p.append(a, input, btn('gk-main', 'Connect', async b => {
        const token = input.value.trim(); if (!token) return;
        b.disabled = true; note.textContent = 'Connecting…';
        try {
          if (!(await myRepos(token)).length) throw new Error('This key has no repositories it can edit.');
          save({ token, repo: '', branch: '', on: false });
          chooseRepo();
        } catch (e) { b.disabled = false; note.textContent = e.message; }
      }), note, el('p', 'gk-note', 'The key stays on this phone. When Geelko works on code, the parts it reads are sent to Google’s Gemini, so never keep passwords or secret keys in your files.'));
      return;
    }
    if (g.repo) pluginRow(p, 'repo', g.repo, g.on ? 'Connected and on in chat' : 'Connected, off in chat', 'Change', chooseRepo);
    else p.appendChild(btn('gk-main', 'Choose a repository', chooseRepo));
    if (g.repo) p.appendChild(btn('gk-main', g.on ? 'Turn off in chat' : 'Turn on in chat', () => { save(Object.assign(load(), { on: !load().on })); github(); }));
    p.appendChild(btn('gk-row danger', 'Disconnect GitHub', b => { if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Tap again to disconnect'; return; } save(null); plugins(); }));
  }

  /* ---------- "GitHub is on" chip above the message box ---------- */
  function paintChip() {
    const chip = document.getElementById('gkGhChip'); if (!chip) return;
    const g = active();
    chip.hidden = !g; if (g) chip.querySelector('span').textContent = 'GitHub: ' + g.repo;
  }

  const bar = document.querySelector('#screen-ai-chat .ai-chat-inputbar');
  if (bar) {
    const chip = el('div'); chip.id = 'gkGhChip'; chip.hidden = true;
    const x = btn('', '×', () => save(Object.assign(load(), { on: false }))); x.setAttribute('aria-label', 'Turn GitHub off');
    chip.append(icon('github'), el('span'), x); bar.parentNode.insertBefore(chip, bar);
    new MutationObserver(paintChip).observe(document.getElementById('screen-ai-chat'), { attributes: true, attributeFilter: ['class'] });
    paintChip();
  }

  // The Geelko logo in the middle of AI settings opens Plugins.
  const head = document.querySelector('#aiSettingsModal .ai-history-head'), logo = document.querySelector('#screen-ai-chat .ai-chat-avatar img');
  if (head && logo) {
    const b = btn('gk-hub', undefined, plugins);
    const img = el('img'); img.alt = ''; img.src = logo.src;
    b.append(img, el('span', '', 'Plugins'));
    b.hidden = true;
    head.after(b);
  }

  // Shows or hides Plugins whenever the sign-in changes.
  function refresh() {
    const b = document.querySelector('.gk-hub'); if (b) b.hidden = !allowed();
    paintChip();
  }
  let watching = false;
  function watch() {
    if (watching) return;
    try { window.firebase.auth().onAuthStateChanged(() => { refresh(); setTimeout(refresh, 1500); }); watching = true; } catch (e) {}
  }
  watch();
  window.addEventListener('filtbo-firebase-ready', watch);
  ['aiSettingsModal', 'screen-ai-chat'].forEach(id => {
    const n = document.getElementById(id);
    if (n) new MutationObserver(() => { watch(); refresh(); }).observe(n, { attributes: true, attributeFilter: ['class', 'style', 'hidden'] });
  });

  window.GeelkoTools = { readFile, hold, sheet, ask, active, agent, plugins };
})();

;document.head.appendChild(Object.assign(document.createElement('script'), { src: '/newyear.js' }));
