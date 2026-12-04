/** Self-contained HTML for the Mopheus ticket dashboard served to the iframe. */

export function renderDashboardHtml(): string {
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Mopheus 工单</title>
<style>
  :root {
    color-scheme: light dark;
    --bg: #f6f7f9;
    --panel: #ffffff;
    --panel-2: #f1f3f6;
    --border: #e4e6eb;
    --text: #1c1f23;
    --muted: #7a8089;
    --accent: #2f6fed;
    --danger: #c0392b;
    --shadow: 0 1px 2px rgba(20, 24, 32, .06);
  }
  @media (prefers-color-scheme: dark) {
    :root {
      --bg: #16181c;
      --panel: #1e2126;
      --panel-2: #24272d;
      --border: #2c3037;
      --text: #e8eaed;
      --muted: #939aa4;
      --accent: #6d9bff;
      --danger: #ef6b5e;
      --shadow: 0 1px 2px rgba(0, 0, 0, .35);
    }
  }
  * { box-sizing: border-box; }
  html, body { margin: 0; height: 100%; }
  body {
    background: var(--bg);
    color: var(--text);
    font: 13px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", sans-serif;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
  header {
    padding: 10px 14px;
    border-bottom: 1px solid var(--border);
    background: var(--panel);
    display: flex;
    flex-direction: column;
    gap: 8px;
    flex: 0 0 auto;
  }
  .row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  h1 { font-size: 14px; margin: 0 4px 0 0; font-weight: 600; white-space: nowrap; }
  .spacer { flex: 1; }
  select, input, button {
    font: inherit;
    color: var(--text);
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 7px;
    padding: 4px 9px;
    outline: none;
  }
  select:focus, input:focus { border-color: var(--accent); }
  input { flex: 1 1 160px; max-width: 300px; min-width: 140px; }
  button { cursor: pointer; }
  button:hover { border-color: var(--accent); }
  .views { display: inline-flex; border: 1px solid var(--border); border-radius: 7px; overflow: hidden; }
  .views button { border: 0; border-radius: 0; padding: 4px 11px; background: var(--panel); color: var(--muted); }
  .views button + button { border-left: 1px solid var(--border); }
  .views button.active { background: var(--accent); color: #fff; }
  .meta { color: var(--muted); font-size: 12px; white-space: nowrap; }
  #projects { display: flex; gap: 6px; overflow-x: auto; padding-bottom: 2px; }
  .chip {
    border: 1px solid var(--border);
    background: var(--panel);
    color: var(--text);
    border-radius: 999px;
    padding: 3px 11px;
    white-space: nowrap;
    font-size: 12px;
    cursor: pointer;
  }
  .chip small { color: var(--muted); margin-left: 5px; }
  .chip.active { background: var(--accent); border-color: var(--accent); color: #fff; }
  .chip.active small { color: rgba(255,255,255,.8); }
  main { flex: 1; min-height: 0; overflow: auto; padding: 12px 14px 20px; }
  .summary {
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 10px 13px;
    margin-bottom: 10px;
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  .summary .name { font-weight: 600; font-size: 13px; }
  .summary .desc { color: var(--muted); font-size: 12px; white-space: pre-wrap; }
  .bar { height: 5px; border-radius: 999px; background: var(--panel-2); overflow: hidden; }
  .bar > i { display: block; height: 100%; background: #2f8f5b; border-radius: 999px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(270px, 1fr)); gap: 10px; }
  .card {
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 10px 12px;
    box-shadow: var(--shadow);
    display: flex;
    flex-direction: column;
    gap: 7px;
    cursor: pointer;
    transition: border-color .12s ease, transform .12s ease;
  }
  .card:hover { border-color: var(--accent); transform: translateY(-1px); }
  .card-head { display: flex; align-items: flex-start; gap: 7px; }
  .num { color: var(--muted); font-variant-numeric: tabular-nums; font-size: 12px; padding-top: 1px; flex: 0 0 auto; }
  .title { font-weight: 550; word-break: break-word; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
  .badges { display: flex; gap: 5px; flex-wrap: wrap; }
  .badge { font-size: 11px; padding: 1px 7px; border-radius: 999px; border: 1px solid var(--border); color: var(--muted); white-space: nowrap; }
  .badge.status { color: #fff; border: none; }
  .badge.p-high { color: #b25d00; border-color: #e9b57a; }
  .badge.p-urgent { color: var(--danger); border-color: #e88f8f; }
  .card-foot { display: flex; justify-content: space-between; gap: 8px; color: var(--muted); font-size: 11px; }
  .empty, .error, .loading { color: var(--muted); padding: 30px; text-align: center; }
  .error { color: var(--danger); }
  .pager { display: flex; align-items: center; justify-content: center; gap: 10px; padding: 14px 0 4px; }
  .pager button[disabled] { opacity: .45; cursor: default; }
  .board { display: flex; gap: 10px; align-items: flex-start; overflow-x: auto; padding-bottom: 10px; }
  .col { flex: 0 0 264px; background: var(--panel); border: 1px solid var(--border); border-radius: 10px; }
  .col-head { padding: 8px 10px; border-bottom: 1px solid var(--border); display: flex; align-items: center; justify-content: space-between; }
  .col-head .dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block; margin-right: 6px; }
  .col-body { padding: 8px; display: flex; flex-direction: column; gap: 8px; max-height: calc(100vh - 300px); overflow: auto; }
  .col-body .card { padding: 8px 10px; }
  .col-empty { color: var(--muted); font-size: 12px; text-align: center; padding: 10px 0; }
  .backdrop {
    position: fixed; inset: 0; background: rgba(0,0,0,.28);
    opacity: 0; pointer-events: none; transition: opacity .16s ease; z-index: 30;
  }
  .backdrop.open { opacity: 1; pointer-events: auto; }
  .drawer {
    position: fixed; top: 0; right: 0; bottom: 0;
    width: min(520px, 94vw);
    background: var(--panel);
    border-left: 1px solid var(--border);
    box-shadow: -8px 0 28px rgba(0,0,0,.16);
    transform: translateX(100%);
    transition: transform .18s ease;
    z-index: 40;
    display: flex;
    flex-direction: column;
  }
  .drawer.open { transform: translateX(0); }
  .drawer-head {
    display: flex; align-items: center; gap: 8px;
    padding: 11px 14px; border-bottom: 1px solid var(--border); flex: 0 0 auto;
  }
  .drawer-head .num { font-size: 12px; }
  .drawer-head .ttl { font-weight: 600; flex: 1; min-width: 0; word-break: break-word; }
  .drawer-body { overflow: auto; padding: 12px 14px 28px; display: flex; flex-direction: column; gap: 12px; }
  .section-title { font-size: 11px; font-weight: 600; color: var(--muted); text-transform: uppercase; letter-spacing: .04em; margin-bottom: 5px; }
  .kv { display: grid; grid-template-columns: 76px 1fr; gap: 4px 10px; font-size: 12px; }
  .kv dt { color: var(--muted); }
  .kv dd { margin: 0; word-break: break-all; }
  .prose { font-size: 12.5px; line-height: 1.65; white-space: pre-wrap; word-break: break-word; }
  .prose code { background: var(--panel-2); padding: 1px 4px; border-radius: 4px; font-size: 11.5px; }
  .prose h4 { margin: 10px 0 4px; font-size: 12.5px; }
  .comment { border: 1px solid var(--border); border-radius: 9px; padding: 9px 11px; background: var(--panel-2); }
  .comment-head { display: flex; justify-content: space-between; gap: 8px; color: var(--muted); font-size: 11px; margin-bottom: 6px; }
  .run { border: 1px solid var(--border); border-radius: 9px; padding: 8px 10px; display: flex; flex-direction: column; gap: 3px; font-size: 12px; }
  .run .err { color: var(--danger); font-size: 11.5px; white-space: pre-wrap; word-break: break-word; }
  .muted { color: var(--muted); font-size: 12px; }
</style>
</head>
<body>
<header>
  <div class="row">
    <h1>Mopheus 工单</h1>
    <div class="views">
      <button id="viewListBtn" class="active" data-view="list">列表</button>
      <button id="viewBoardBtn" data-view="board">看板</button>
    </div>
    <span class="spacer"></span>
    <span class="meta" id="count"></span>
    <button id="refresh">刷新</button>
  </div>
  <div class="row" id="projects"></div>
  <div class="row">
    <select id="status">
      <option value="">全部状态</option>
      <option value="backlog">待办池</option>
      <option value="todo">待办</option>
      <option value="in_progress">进行中</option>
      <option value="in_review">评审中</option>
      <option value="blocked">阻塞</option>
      <option value="done">已完成</option>
      <option value="cancelled">已取消</option>
    </select>
    <select id="priority">
      <option value="">全部优先级</option>
      <option value="urgent">紧急</option>
      <option value="high">高</option>
      <option value="normal">普通</option>
      <option value="low">低</option>
    </select>
    <input id="search" type="search" placeholder="搜索标题或描述" />
  </div>
</header>
<main>
  <div id="summary"></div>
  <div id="list" class="grid"></div>
  <div id="board" class="board" style="display:none"></div>
  <div class="pager">
    <button id="prev">上一页</button>
    <span class="meta" id="page"></span>
    <button id="next">下一页</button>
  </div>
</main>
<div class="backdrop" id="backdrop"></div>
<aside class="drawer" id="drawer">
  <div class="drawer-head">
    <span class="num" id="drawerNum"></span>
    <span class="ttl" id="drawerTitle">工单详情</span>
    <button id="closeDrawer">关闭</button>
  </div>
  <div class="drawer-body" id="drawerBody"></div>
</aside>
<script>
(function () {
  var state = { project: '', status: '', priority: '', q: '', page: 1, limit: 60, view: 'list' };
  var statusLabels = {
    backlog: '待办池', todo: '待办', in_progress: '进行中', in_review: '评审中',
    done: '已完成', blocked: '阻塞', cancelled: '已取消', archived: '已归档'
  };
  var priorityLabels = { low: '低', normal: '普通', high: '高', urgent: '紧急' };
  var statusColors = {
    done: '#2f8f5b', in_progress: '#2f6fed', in_review: '#7a55c7',
    blocked: '#c0392b', cancelled: '#8a8f98', archived: '#8a8f98', todo: '#6b7280', backlog: '#6b7280'
  };
  var boardColumns = [
    { key: 'todo', label: '待办' },
    { key: 'in_progress', label: '进行中' },
    { key: 'in_review', label: '评审中' },
    { key: 'blocked', label: '阻塞' },
    { key: 'done', label: '已完成' },
    { key: 'other', label: '其他' }
  ];
  var el = function (id) { return document.getElementById(id); };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  };
  var md = function (text) {
    var s = esc(text || '');
    s = s.replace(/^#### (.*)$/gm, '<h4>$1</h4>');
    s = s.replace(/^### (.*)$/gm, '<h4>$1</h4>');
    s = s.replace(/^## (.*)$/gm, '<h4>$1</h4>');
    s = s.replace(/^# (.*)$/gm, '<h4>$1</h4>');
    s = s.replace(/\\*\\*([^*]+)\\*\\*/g, '<strong>$1</strong>');
    s = s.replace(/\\x60([^\\x60]+)\\x60/g, '<code>$1</code>');
    return s;
  };
  var statusLabel = function (key) { return statusLabels[key] || key || '未知状态'; };
  var priorityLabel = function (key) { return priorityLabels[key] || key || ''; };
  var statusColor = function (key) { return statusColors[key] || '#6b7280'; };
  var priorityClass = function (key) { return key === 'urgent' ? 'p-urgent' : key === 'high' ? 'p-high' : ''; };
  var shortId = function (id) { return id ? String(id).slice(0, 8) : ''; };
  var fmt = function (iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
  };
  var badgeHtml = function (t) {
    var status = statusLabel(t.statusName);
    var priority = priorityLabel(t.priorityName);
    return '<div class="badges">'
      + '<span class="badge status" style="background:' + statusColor(t.statusName) + '">' + esc(status) + '</span>'
      + (priority ? '<span class="badge ' + priorityClass(t.priorityName) + '">' + esc(priority) + '</span>' : '')
      + '</div>';
  };
  var cardHtml = function (t) {
    var assignee = t.assigneeId
      ? ((t.assigneeTypeName ? t.assigneeTypeName + ' ' : '') + shortId(t.assigneeId))
      : '未指派';
    return '<article class="card" data-id="' + esc(t.id) + '">'
      + '<div class="card-head"><span class="num">#' + esc(t.number) + '</span>'
      + '<span class="title">' + esc(t.title) + '</span></div>'
      + badgeHtml(t)
      + '<div class="card-foot"><span>' + esc(assignee) + '</span><span>' + esc(fmt(t.updatedAt)) + '</span></div>'
      + '</article>';
  };
  var bindCards = function (root) {
    Array.prototype.forEach.call(root.querySelectorAll('.card[data-id]'), function (card) {
      card.addEventListener('click', function () { openTicket(card.getAttribute('data-id')); });
    });
  };
  var renderList = function (data) {
    var tickets = data.tickets || [];
    var list = el('list');
    list.innerHTML = tickets.length ? tickets.map(cardHtml).join('') : '<div class="empty">没有匹配的工单</div>';
    bindCards(list);
  };
  var renderBoard = function (data) {
    var tickets = data.tickets || [];
    var groups = {};
    boardColumns.forEach(function (c) { groups[c.key] = []; });
    tickets.forEach(function (t) {
      var key = groups[t.statusName] ? t.statusName : 'other';
      groups[key].push(t);
    });
    el('board').innerHTML = boardColumns.map(function (c) {
      var items = groups[c.key];
      return '<section class="col">'
        + '<div class="col-head"><span><span class="dot" style="background:' + statusColor(c.key === 'other' ? '' : c.key) + '"></span>' + esc(c.label) + '</span>'
        + '<span class="meta">' + items.length + '</span></div>'
        + '<div class="col-body">' + (items.length ? items.map(cardHtml).join('') : '<div class="col-empty">暂无</div>') + '</div>'
        + '</section>';
    }).join('');
    bindCards(el('board'));
  };
  var render = function (data) {
    state.total = data.total || 0;
    state.totalPages = data.totalPages || 1;
    el('count').textContent = '共 ' + state.total + ' 个';
    el('page').textContent = state.page + ' / ' + Math.max(1, state.totalPages);
    el('prev').disabled = state.page <= 1;
    el('next').disabled = state.page >= state.totalPages;
    var list = el('list'), board = el('board');
    list.style.display = state.view === 'list' ? '' : 'none';
    board.style.display = state.view === 'board' ? 'flex' : 'none';
    if (state.view === 'list') renderList(data); else renderBoard(data);
  };
  var setView = function (view) {
    state.view = view;
    el('viewListBtn').className = view === 'list' ? 'active' : '';
    el('viewBoardBtn').className = view === 'board' ? 'active' : '';
    load();
  };
  var load = function () {
    var params = new URLSearchParams();
    if (state.project) params.set('project', state.project);
    if (state.status) params.set('status', state.status);
    if (state.priority) params.set('priority', state.priority);
    if (state.q) params.set('q', state.q);
    params.set('page', String(state.page));
    params.set('limit', String(state.limit));
    el('list').innerHTML = '<div class="loading">加载中…</div>';
    fetch('/api/tickets?' + params.toString())
      .then(function (r) { if (!r.ok) return r.json().then(function (e) { throw new Error(e.error || ('HTTP ' + r.status)); }); return r.json(); })
      .then(function (data) { render(data); })
      .catch(function (e) {
        el('board').style.display = 'none';
        el('list').style.display = '';
        el('list').innerHTML = '<div class="error">加载失败：' + esc(e.message) + '</div>';
        el('count').textContent = '';
      });
  };
  var renderSummary = function (project) {
    var box = el('summary');
    if (!project) { box.innerHTML = ''; return; }
    if (state.project === '__none__') {
      box.innerHTML = '<div class="summary"><div class="name">未归属项目的工单</div>'
        + '<div class="desc">这些工单没有关联到任何项目。</div></div>';
      return;
    }
    var total = project.ticketCount || 0, done = project.completedCount || 0;
    var pct = total ? Math.round(done * 100 / total) : 0;
    box.innerHTML = '<div class="summary">'
      + '<div class="name">' + esc(project.name) + '</div>'
      + (project.description ? '<div class="desc">' + esc(project.description) + '</div>' : '')
      + '<div class="row"><span class="meta">进度 ' + done + ' / ' + total + '（' + pct + '%）</span>'
      + '<span class="spacer"></span><span class="meta">' + esc(fmt(project.updatedAt)) + '</span></div>'
      + '<div class="bar"><i style="width:' + pct + '%"></i></div>'
      + '</div>';
  };
  var loadSummary = function () {
    if (state.project === '__none__') {
      el('summary').innerHTML = '<div class="summary"><div class="name">未归属项目的工单</div><div class="desc">这些工单没有关联到任何项目。</div></div>';
      return;
    }
    if (!state.project) { el('summary').innerHTML = ''; return; }
    fetch('/api/project/' + encodeURIComponent(state.project))
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(renderSummary)
      .catch(function () { el('summary').innerHTML = ''; });
  };
  var selectProject = function (id) {
    state.project = id;
    state.page = 1;
    Array.prototype.forEach.call(el('projects').querySelectorAll('.chip'), function (chip) {
      chip.className = chip.getAttribute('data-id') === id ? 'chip active' : 'chip';
    });
    loadSummary();
    load();
  };
  var loadProjects = function () {
    fetch('/api/projects')
      .then(function (r) { if (!r.ok) return r.json().then(function (e) { throw new Error(e.error || ('HTTP ' + r.status)); }); return r.json(); })
      .then(function (list) {
        var box = el('projects');
        var html = '<button class="chip active" data-id="">全部</button>'
          + '<button class="chip" data-id="__none__">未归属项目</button>';
        list.forEach(function (p) {
          html += '<button class="chip" data-id="' + esc(p.id) + '">' + esc(p.name)
            + '<small>' + (p.completedCount || 0) + '/' + (p.ticketCount || 0) + '</small></button>';
        });
        box.innerHTML = html;
        Array.prototype.forEach.call(box.querySelectorAll('.chip'), function (chip) {
          chip.addEventListener('click', function () { selectProject(chip.getAttribute('data-id')); });
        });
      })
      .catch(function (e) {
        el('projects').innerHTML = '<span class="error">项目加载失败：' + esc(e.message) + '</span>';
      });
  };
  var section = function (title, body) {
    return '<section><div class="section-title">' + esc(title) + '</div>' + body + '</section>';
  };
  var kv = function (pairs) {
    return '<dl class="kv">' + pairs.filter(function (p) { return p[1]; }).map(function (p) {
      return '<dt>' + esc(p[0]) + '</dt><dd>' + esc(p[1]) + '</dd>';
    }).join('') + '</dl>';
  };
  var renderDetail = function (data) {
    var t = data.ticket || {};
    var body = '';
    body += section('概要', kv([
      ['状态', statusLabel(t.statusName)],
      ['优先级', priorityLabel(t.priorityName)],
      ['负责人', t.assigneeId ? ((t.assigneeTypeName || '') + ' ' + shortId(t.assigneeId)) : '未指派'],
      ['创建人', t.creatorId ? ((t.creatorTypeName || '') + ' ' + shortId(t.creatorId)) : ''],
      ['所属项目', state.project && state.project !== '__none__' ? '当前项目' : (t.projectId ? shortId(t.projectId) : '未归属')],
      ['创建时间', fmt(t.createdAt)],
      ['更新时间', fmt(t.updatedAt)],
      ['截止时间', fmt(t.dueDate)],
      ['父工单', t.parentTicketId ? shortId(t.parentTicketId) : ''],
      ['依赖阻塞', t.dependencyBlocked ? '是' : '']
    ]));
    body += section('描述', '<div class="prose">' + (t.description ? md(t.description) : '<span class="muted">无描述</span>') + '</div>');
    var criteria = Array.isArray(t.acceptanceCriteria) ? t.acceptanceCriteria : [];
    body += section('验收标准', criteria.length
      ? '<ul class="prose">' + criteria.map(function (c) { return '<li>' + md(typeof c === 'string' ? c : JSON.stringify(c)) + '</li>'; }).join('') + '</ul>'
      : '<span class="muted">无</span>');
    var deps = data.dependencies;
    var depItems = deps && Array.isArray(deps.dependencies) ? deps.dependencies : (Array.isArray(deps) ? deps : []);
    body += section('依赖', depItems.length
      ? depItems.map(function (d) { return '<div class="muted">' + esc(d.id ? shortId(d.id) : JSON.stringify(d)) + '</div>'; }).join('')
      : '<span class="muted">无依赖</span>');
    var comments = Array.isArray(data.comments) ? data.comments : [];
    body += section('评论（' + comments.length + '）', comments.length
      ? comments.map(function (c) {
        return '<div class="comment"><div class="comment-head"><span>'
          + esc((c.authorTypeName || 'user') + ' ' + shortId(c.authorId)) + '</span><span>'
          + esc(fmt(c.createdAt)) + '</span></div><div class="prose">' + md(c.content) + '</div></div>';
      }).join('')
      : '<span class="muted">暂无评论</span>');
    var runs = Array.isArray(data.runs) ? data.runs : [];
    body += section('运行记录（' + runs.length + '）', runs.length
      ? runs.map(function (r) {
        return '<div class="run"><div><strong>' + esc(r.statusName || r.status) + '</strong>'
          + (r.attempt ? ' · 第 ' + esc(r.attempt) + ' 次' : '') + '</div>'
          + '<div class="muted">' + esc(fmt(r.startedAt || r.createdAt)) + (r.completedAt ? ' → ' + esc(fmt(r.completedAt)) : '') + '</div>'
          + (r.error ? '<div class="err">' + esc(r.error) + '</div>' : '') + '</div>';
      }).join('')
      : '<span class="muted">暂无运行记录</span>');
    var errors = Array.isArray(data.partialErrors) ? data.partialErrors : [];
    if (errors.length) body += section('部分数据加载失败', '<div class="error" style="padding:0;text-align:left">' + errors.map(esc).join('<br>') + '</div>');
    el('drawerBody').innerHTML = body;
  };
  var openTicket = function (id) {
    if (!id) return;
    el('drawerNum').textContent = '';
    el('drawerTitle').textContent = '加载中…';
    el('drawerBody').innerHTML = '<div class="loading">加载工单详情…</div>';
    el('drawer').className = 'drawer open';
    el('backdrop').className = 'backdrop open';
    fetch('/api/ticket/' + encodeURIComponent(id))
      .then(function (r) { if (!r.ok) return r.json().then(function (e) { throw new Error(e.error || ('HTTP ' + r.status)); }); return r.json(); })
      .then(function (data) {
        var t = data.ticket || {};
        el('drawerNum').textContent = '#' + (t.number == null ? '' : t.number);
        el('drawerTitle').textContent = t.title || '工单详情';
        renderDetail(data);
      })
      .catch(function (e) {
        el('drawerTitle').textContent = '加载失败';
        el('drawerBody').innerHTML = '<div class="error">' + esc(e.message) + '</div>';
      });
  };
  var closeDrawer = function () {
    el('drawer').className = 'drawer';
    el('backdrop').className = 'backdrop';
  };
  el('closeDrawer').addEventListener('click', closeDrawer);
  el('backdrop').addEventListener('click', closeDrawer);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeDrawer(); });
  el('refresh').addEventListener('click', function () { loadProjects(); loadSummary(); load(); });
  el('status').addEventListener('change', function () { state.status = el('status').value; state.page = 1; load(); });
  el('priority').addEventListener('change', function () { state.priority = el('priority').value; state.page = 1; load(); });
  var timer;
  el('search').addEventListener('input', function () {
    clearTimeout(timer);
    timer = setTimeout(function () { state.q = el('search').value.trim(); state.page = 1; load(); }, 250);
  });
  el('prev').addEventListener('click', function () { if (state.page > 1) { state.page--; load(); } });
  el('next').addEventListener('click', function () { if (state.page < state.totalPages) { state.page++; load(); } });
  el('viewListBtn').addEventListener('click', function () { setView('list'); });
  el('viewBoardBtn').addEventListener('click', function () { setView('board'); });
  loadProjects();
  load();
})();
</script>
</body>
</html>`
}
