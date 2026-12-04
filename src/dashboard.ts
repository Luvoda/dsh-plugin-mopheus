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
    --border: #e4e6eb;
    --text: #1c1f23;
    --muted: #7a8089;
    --accent: #2f6fed;
    --shadow: 0 1px 2px rgba(20, 24, 32, .06);
  }
  @media (prefers-color-scheme: dark) {
    :root {
      --bg: #16181c;
      --panel: #1e2126;
      --border: #2c3037;
      --text: #e8eaed;
      --muted: #939aa4;
      --accent: #6d9bff;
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
  }
  header {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 12px 16px;
    border-bottom: 1px solid var(--border);
    background: var(--panel);
    flex-wrap: wrap;
  }
  h1 { font-size: 15px; margin: 0 8px 0 0; font-weight: 600; }
  select, input, button {
    font: inherit;
    color: var(--text);
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 7px;
    padding: 5px 9px;
    outline: none;
  }
  select:focus, input:focus { border-color: var(--accent); }
  input { min-width: 180px; flex: 1 1 180px; max-width: 320px; }
  button { cursor: pointer; }
  button:hover { border-color: var(--accent); }
  button.primary { background: var(--accent); border-color: var(--accent); color: #fff; }
  .spacer { flex: 1; }
  .meta { color: var(--muted); font-size: 12px; white-space: nowrap; }
  main { flex: 1; overflow: auto; padding: 12px 16px 24px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 10px; }
  .card {
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 11px 13px;
    box-shadow: var(--shadow);
    display: flex;
    flex-direction: column;
    gap: 7px;
  }
  .card-head { display: flex; align-items: flex-start; gap: 8px; }
  .num { color: var(--muted); font-variant-numeric: tabular-nums; font-size: 12px; padding-top: 1px; }
  .title { font-weight: 550; word-break: break-word; }
  .badges { display: flex; gap: 6px; flex-wrap: wrap; }
  .badge {
    font-size: 11px;
    padding: 1px 7px;
    border-radius: 999px;
    border: 1px solid var(--border);
    color: var(--muted);
    white-space: nowrap;
  }
  .badge.status { color: #fff; border: none; }
  .badge.p-high { color: #b25d00; border-color: #e9b57a; }
  .badge.p-urgent { color: #c62828; border-color: #e88f8f; }
  .card-foot { display: flex; justify-content: space-between; gap: 8px; color: var(--muted); font-size: 11px; }
  .empty, .error { color: var(--muted); padding: 32px; text-align: center; }
  .error { color: #c62828; }
  .pager { display: flex; align-items: center; justify-content: center; gap: 10px; padding: 14px 0 4px; }
  .pager button[disabled] { opacity: .45; cursor: default; }
</style>
</head>
<body>
<header>
  <h1>Mopheus 工单</h1>
  <select id="project"><option value="">全部项目</option></select>
  <select id="status">
    <option value="">全部状态</option>
    <option value="todo">待办</option>
    <option value="in_progress">进行中</option>
    <option value="in_review">评审中</option>
    <option value="done">已完成</option>
    <option value="blocked">阻塞</option>
  </select>
  <input id="search" type="search" placeholder="搜索标题或描述" />
  <span class="spacer"></span>
  <span class="meta" id="count"></span>
  <button id="refresh">刷新</button>
</header>
<main>
  <div id="list" class="grid"></div>
  <div class="pager">
    <button id="prev">上一页</button>
    <span class="meta" id="page"></span>
    <button id="next">下一页</button>
  </div>
</main>
<script>
(function () {
  var state = { page: 1, limit: 60, total: 0, totalPages: 1 };
  var el = function (id) { return document.getElementById(id); };
  var list = el('list');
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  };
  var statusLabels = {
    backlog: '待办池', todo: '待办', in_progress: '进行中', in_review: '评审中',
    done: '已完成', blocked: '阻塞', cancelled: '已取消', archived: '已归档'
  };
  var priorityLabels = { low: '低', normal: '普通', high: '高', urgent: '紧急' };
  var statusLabel = function (name) { return statusLabels[name] || name || '未知状态'; };
  var priorityLabel = function (name) { return priorityLabels[name] || name || ''; };
  var statusColor = function (name) {
    return ({
      done: '#2f8f5b', in_progress: '#2f6fed', in_review: '#7a55c7',
      blocked: '#c0392b', cancelled: '#8a8f98', archived: '#8a8f98'
    })[name] || '#6b7280';
  };
  var priorityClass = function (name) {
    if (name === 'urgent') return 'p-urgent';
    if (name === 'high') return 'p-high';
    return '';
  };
  var fmt = function (iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
  };
  var render = function (data) {
    var tickets = data.tickets || [];
    state.total = data.total || 0;
    state.totalPages = data.totalPages || 1;
    el('count').textContent = '共 ' + state.total + ' 个';
    el('page').textContent = state.page + ' / ' + Math.max(1, state.totalPages);
    el('prev').disabled = state.page <= 1;
    el('next').disabled = state.page >= state.totalPages;
    if (!tickets.length) {
      list.innerHTML = '<div class="empty">没有匹配的工单</div>';
      return;
    }
    list.innerHTML = tickets.map(function (t) {
      var status = statusLabel(t.statusName);
      var statusKey = t.statusName || '';
      var priority = priorityLabel(t.priorityName);
      var priorityKey = t.priorityName || '';
      var assignee = t.assigneeId ? ('负责人 ' + String(t.assigneeId).slice(0, 8)) : '未指派';
      return '<article class="card">'
        + '<div class="card-head"><span class="num">#' + esc(t.number) + '</span>'
        + '<span class="title">' + esc(t.title) + '</span></div>'
        + '<div class="badges">'
        + '<span class="badge status" style="background:' + statusColor(statusKey) + '">' + esc(status) + '</span>'
        + (priority ? '<span class="badge ' + priorityClass(priorityKey) + '">' + esc(priority) + '</span>' : '')
        + '</div>'
        + '<div class="card-foot"><span>' + esc(assignee) + '</span><span>' + esc(fmt(t.updatedAt)) + '</span></div>'
        + '</article>';
    }).join('');
  };
  var load = function () {
    var params = new URLSearchParams();
    var project = el('project').value, status = el('status').value, search = el('search').value.trim();
    if (project) params.set('project', project);
    if (status) params.set('status', status);
    if (search) params.set('q', search);
    params.set('page', String(state.page));
    params.set('limit', String(state.limit));
    list.innerHTML = '<div class="empty">加载中…</div>';
    fetch('/api/tickets?' + params.toString())
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(render)
      .catch(function (e) { list.innerHTML = '<div class="error">加载失败：' + esc(e.message) + '</div>'; });
  };
  var loadProjects = function () {
    fetch('/api/projects')
      .then(function (r) { return r.json(); })
      .then(function (data) {
        var projects = data.projects || [];
        var select = el('project');
        projects.forEach(function (p) {
          var option = document.createElement('option');
          option.value = p.id;
          option.textContent = p.name + ' (' + (p.completedCount || 0) + '/' + (p.ticketCount || 0) + ')';
          select.appendChild(option);
        });
      })
      .catch(function () {});
  };
  el('project').addEventListener('change', function () { state.page = 1; load(); });
  el('status').addEventListener('change', function () { state.page = 1; load(); });
  el('refresh').addEventListener('click', function () { load(); });
  var timer;
  el('search').addEventListener('input', function () {
    clearTimeout(timer);
    timer = setTimeout(function () { state.page = 1; load(); }, 250);
  });
  el('prev').addEventListener('click', function () { if (state.page > 1) { state.page--; load(); } });
  el('next').addEventListener('click', function () { if (state.page < state.totalPages) { state.page++; load(); } });
  loadProjects();
  load();
})();
</script>
</body>
</html>`
}
