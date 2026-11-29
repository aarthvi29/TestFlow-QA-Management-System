// ---------- helpers ----------
const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];

function showToast(message, tone = 'success'){
  const stack = $('#toastStack');
  if(!stack) return;
  const toast = document.createElement('div');
  toast.className = `toast toast-${tone}`;
  toast.innerHTML = `<span class="toast-mark">${tone === 'success' ? '✓' : '!'}</span><span>${escapeHTML(message)}</span>`;
  stack.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add('show'));
  window.setTimeout(() => {
    toast.classList.remove('show');
    window.setTimeout(() => toast.remove(), 180);
  }, 3200);
}

const priorityChip = p => `<span class="chip priority-${p.toLowerCase()}">${p}</span>`;
const statusChip = s => `<span class="chip status-${s.toLowerCase().replace(/\s/g,'')}">${s}</span>`;
const severityChip = s => `<span class="chip severity-${s.toLowerCase()}">${s}</span>`;
const escapeHTML = value => String(value).replace(/[&<>"']/g, char => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
}[char]));

const COLORS = {
  green:'#20c997', red:'#f14668', orange:'#ff9f43', blue:'#4d7cfe', purple:'#7c4dff', gray:'#c7c9de'
};

let charts = {}; // keep refs to destroy on re-render
let activeProjectName = null;
let activeModuleName = null;
let activeExecutionProject = 'E-Commerce Web App';

const DEFAULT_PROJECT_MODULES = {
  'E-Commerce Web App':['Authentication','Product Catalog','Shopping Cart','Checkout & Payments'],
  'Student Portal':['Authentication','Course Catalog','Enrollment','Student Profile'],
  'Banking System':['Authentication','Accounts','Fund Transfers','Statements'],
  'Inventory System':['Product Inventory','Stock Control','Purchase Orders','Alerts'],
  'HR Management System':['Employee Records','Leave Management','Payroll','Recruitment']
};

function getProjects(){
  const saved = localStorage.getItem('testflow-projects');
  if(saved) return JSON.parse(saved).map(project => ({
    ...project,
    modules:project.modules && project.modules.length
      ? project.modules
      : (DEFAULT_PROJECT_MODULES[project.name] || ['Core Workflow','Integrations','Reporting'])
  }));
  const apiProjects = JSON.parse(localStorage.getItem('testflow-api-projects') || '[]');
  if(apiProjects.length) return apiProjects.map(project => ({
    name:project.name,
    description:project.description || 'Project workspace.',
    status:'Active',
    passed:TEST_CASES.filter(testCase => testCase.project === project.name && testCase.status === 'Passed').length,
    total:TEST_CASES.filter(testCase => testCase.project === project.name).length,
    modules:DEFAULT_PROJECT_MODULES[project.name] || ['Core Workflow','Integrations','Reporting']
  }));
  return PROJECTS.map(project => ({
    ...project,
    status:'Active',
    description:`Quality assurance workspace for ${project.name}.`,
    modules:DEFAULT_PROJECT_MODULES[project.name] || ['Core Workflow','Integrations','Reporting']
  }));
}

function saveProjects(projects){
  localStorage.setItem('testflow-projects', JSON.stringify(projects));
}

function getSavedSettings(){
  return JSON.parse(localStorage.getItem('testflow-settings') || '{}');
}

function applyTheme(appearance = 'light'){
  const theme = appearance === 'system'
    ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
    : appearance;
  document.body.dataset.theme = theme;
}

const DEFAULT_NOTIFICATIONS = [
  {id:'test-run-completed', title:'Test run completed', message:'E-Commerce Web App test run results are ready to review.', time:'Today', view:'execution', read:false},
  {id:'critical-bug-reported', title:'Critical bug needs attention', message:'BUG-001: Login page shows error on valid login.', time:'Today', view:'bugs', read:false},
  {id:'project-coverage-updated', title:'Project coverage updated', message:'Student Portal test coverage is ready to review.', time:'Yesterday', view:'projects', read:false}
];

function getNotifications(){
  const saved = localStorage.getItem('testflow-notifications');
  if(saved !== null) return JSON.parse(saved);
  localStorage.setItem('testflow-notifications', JSON.stringify(DEFAULT_NOTIFICATIONS));
  return DEFAULT_NOTIFICATIONS;
}

function saveNotifications(notifications){
  localStorage.setItem('testflow-notifications', JSON.stringify(notifications));
}

function renderNotifications(){
  const notifications = getNotifications();
  const unreadCount = notifications.filter(notification => !notification.read).length;
  const badge = $('#notificationBadge');
  const unreadLabel = $('#notificationUnreadCount');
  const list = $('#notificationList');
  const markReadButton = $('#markAllNotificationsRead');
  if(!badge || !unreadLabel || !list || !markReadButton) return;

  badge.textContent = unreadCount > 9 ? '9+' : String(unreadCount);
  badge.hidden = unreadCount === 0;
  $('#notificationButton').setAttribute('aria-label', unreadCount ? `Notifications, ${unreadCount} unread` : 'Notifications');
  unreadLabel.textContent = `${unreadCount} unread`;
  markReadButton.disabled = unreadCount === 0;
  list.innerHTML = notifications.length ? notifications.map(notification => `
    <button class="notification-item ${notification.read ? 'is-read' : 'is-unread'}" type="button" data-notification-id="${escapeHTML(notification.id)}" data-notification-view="${escapeHTML(notification.view)}">
      <span class="notification-dot" aria-hidden="true"></span>
      <span class="notification-copy"><strong>${escapeHTML(notification.title)}</strong><span>${escapeHTML(notification.message)}</span><small>${escapeHTML(notification.time)}</small></span>
    </button>
  `).join('') : '<p class="notification-empty">You are all caught up.</p>';
}

function closeNotificationDropdown(){
  const button = $('#notificationButton');
  const dropdown = $('#notificationDropdown');
  if(!button || !dropdown) return;
  dropdown.hidden = true;
  button.setAttribute('aria-expanded', 'false');
}

function destroyCharts(){
  Object.values(charts).forEach(c => c && c.destroy());
  charts = {};
}

// ---------- icon svg snippets for stat cards ----------
const ICONS = {
  total:'<path d="M4 4h16v16H4z M4 9h16 M9 4v16"/>',
  check:'<path d="M20 6L9 17l-5-5"/>',
  cross:'<path d="M18 6L6 18M6 6l12 12"/>',
  block:'<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM4.9 4.9l14.2 14.2"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/>',
};

// ---------- VIEW RENDERERS ----------

function renderDashboard(){
  return `
  <div class="filter-bar">
    <div class="select-pill">${selectHTML(['All Projects','E-Commerce Web App','Student Portal','Banking System','Inventory System','HR Management System'])}</div>
    <div class="select-pill">${selectHTML(['Last 30 Days','Last 7 Days','Last 90 Days'])}</div>
    <div class="spacer"></div>
  </div>

  <div class="stat-grid">
    ${statCard('Total Test Cases', SUMMARY.totalTestCases, 'blue', ICONS.total)}
    ${statCard('Passed', SUMMARY.passed, 'green', ICONS.check)}
    ${statCard('Failed', SUMMARY.failed, 'red', ICONS.cross)}
    ${statCard('Blocked', SUMMARY.blocked, 'orange', ICONS.block)}
    ${statCard('Pending', SUMMARY.pending, 'purple', ICONS.clock)}
  </div>

  <div class="row-3">
    <div class="panel">
      <div class="panel-head"><h3>Test Execution Summary</h3></div>
      <div class="donut-wrap">
        <div class="donut-canvas-box"><canvas id="execDonut"></canvas>
          <div class="donut-center"><div class="n">${SUMMARY.totalTestCases}</div><div class="t">Total</div></div>
        </div>
        <div class="legend">
          <div class="legend-item"><span class="dot" style="background:${COLORS.green}"></span>Passed <b>${SUMMARY.passed} (${pct(SUMMARY.passed,SUMMARY.totalTestCases)}%)</b></div>
          <div class="legend-item"><span class="dot" style="background:${COLORS.red}"></span>Failed <b>${SUMMARY.failed} (${pct(SUMMARY.failed,SUMMARY.totalTestCases)}%)</b></div>
          <div class="legend-item"><span class="dot" style="background:${COLORS.orange}"></span>Blocked <b>${SUMMARY.blocked} (${pct(SUMMARY.blocked,SUMMARY.totalTestCases)}%)</b></div>
          <div class="legend-item"><span class="dot" style="background:${COLORS.blue}"></span>Pending <b>${SUMMARY.pending} (${pct(SUMMARY.pending,SUMMARY.totalTestCases)}%)</b></div>
        </div>
      </div>
    </div>

    <div class="panel">
      <div class="panel-head"><h3>Bug Summary</h3></div>
      <div class="donut-wrap">
        <div class="donut-canvas-box"><canvas id="bugDonut"></canvas>
          <div class="donut-center"><div class="n">${SUMMARY.totalBugs}</div><div class="t">Total</div></div>
        </div>
        <div class="legend">
          <div class="legend-item"><span class="dot" style="background:${COLORS.red}"></span>Open <b>${SUMMARY.bugsOpen} (${pct(SUMMARY.bugsOpen,SUMMARY.totalBugs)}%)</b></div>
          <div class="legend-item"><span class="dot" style="background:${COLORS.green}"></span>Fixed <b>${SUMMARY.bugsFixed} (${pct(SUMMARY.bugsFixed,SUMMARY.totalBugs)}%)</b></div>
          <div class="legend-item"><span class="dot" style="background:${COLORS.blue}"></span>Closed <b>${SUMMARY.bugsClosed} (${pct(SUMMARY.bugsClosed,SUMMARY.totalBugs)}%)</b></div>
        </div>
      </div>
    </div>

    <div class="panel">
      <div class="panel-head">
        <h3>Bugs by Severity</h3>
        <span class="panel-meta">${SUMMARY.totalBugs} total</span>
      </div>
      <div class="severity-summary" aria-label="Bug severity summary">
        <span><i style="background:${COLORS.red}"></i><b>${SUMMARY.severity.critical}</b> Critical</span>
        <span><i style="background:${COLORS.orange}"></i><b>${SUMMARY.severity.major}</b> Major</span>
      </div>
      <div class="bar-canvas-box"><canvas id="severityBar" role="img" aria-label="Bugs grouped by severity"></canvas></div>
    </div>
  </div>

  <div class="row-2">
    <div class="panel">
      <div class="panel-head">
        <h3>Test Execution Trend</h3>
        <span class="panel-meta">${TREND.labels[0]} - ${TREND.labels[TREND.labels.length - 1]}</span>
        <div class="trend-legend">
          <span><span class="dot" style="background:${COLORS.green}"></span>Passed</span>
          <span><span class="dot" style="background:${COLORS.red}"></span>Failed</span>
          <span><span class="dot" style="background:${COLORS.orange}"></span>Blocked</span>
          <span><span class="dot" style="background:${COLORS.blue}"></span>Pending</span>
        </div>
      </div>
      <div style="height:220px"><canvas id="trendLine"></canvas></div>
    </div>

    <div class="panel">
      <div class="panel-head"><h3>Top 5 Projects</h3></div>
      <div class="top-list">
        ${PROJECTS.map(p => `
          <div class="top-list-item">
            <div class="top-list-head"><span class="name">${p.name}</span><span class="frac">${p.passed} / ${p.total}</span></div>
            <div class="bar-track"><div class="bar-fill" style="width:${pct(p.passed,p.total)}%"></div></div>
          </div>
        `).join('')}
      </div>
    </div>
  </div>
  `;
}

function statCard(label, value, color, iconPath){
  return `
  <div class="stat-card">
    <div><div class="label">${label}</div><div class="value">${value}</div></div>
    <div class="stat-icon ${color}"><svg viewBox="0 0 24 24">${iconPath}</svg></div>
  </div>`;
}

function pct(n, total){ return ((n/total)*100).toFixed(1); }

function selectHTML(options){
  return `<select>${options.map(o=>`<option>${o}</option>`).join('')}</select>`;
}

function renderTestCases(){
  const projectName = activeProjectName;
  const moduleName = activeModuleName;
  const cases = TEST_CASES.filter(testCase =>
    (!projectName || testCase.project === projectName) &&
    (!moduleName || testCase.module?.toLowerCase() === moduleName.toLowerCase())
  );
  return `
  ${moduleName ? `<div class="module-case-context"><div><span class="projects-eyebrow">${escapeHTML(projectName || 'PROJECT')} / MODULE</span><h2>${escapeHTML(moduleName)}</h2><p>Test cases for ${escapeHTML(projectName || 'all projects')}.</p></div><button class="btn-outline" id="clearModuleFilter" type="button">Back to modules</button></div>` : ''}
  <div class="filter-bar">
    <div class="search-pill">
      <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg>
      <input placeholder="Search test cases...">
    </div>
    <div class="select-pill">${selectHTML(['All Projects','E-Commerce Web App','Student Portal','Banking System','Inventory System','HR Management System'])}</div>
    <div class="select-pill">${selectHTML(['All Modules','Authentication','Course Catalog','Fund Transfers','Inventory','Leave Management'])}</div>
    <div class="select-pill">${selectHTML(['All Priority','High','Medium','Low'])}</div>
    <div class="select-pill">${selectHTML(['All Status','Passed','Failed','Pending','Blocked'])}</div>
    <div class="spacer"></div>
    <button class="btn-primary" id="newTestCaseBtn">+ New Test Case</button>
  </div>

  <div class="panel">
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr>
          <th>TC ID</th><th>Title</th><th>Project</th><th>Priority</th><th>Status</th><th>Created By</th><th>Actions</th>
        </tr></thead>
        <tbody>
          ${cases.length ? cases.map(tc => `
            <tr>
              <td class="cell-id">${tc.id}</td>
              <td class="cell-title">${tc.title}</td>
              <td>${tc.project}</td>
              <td>${priorityChip(tc.priority)}</td>
              <td>${statusChip(tc.status)}</td>
              <td>${tc.by}</td>
              <td class="row-actions">
                <button title="View"><svg viewBox="0 0 24 24"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3"/></svg></button>
                <button title="Edit"><svg viewBox="0 0 24 24"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z"/></svg></button>
                <button title="Delete" data-delete-test-case="${tc.id}"><svg viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg></button>
              </td>
            </tr>
          `).join('') : `<tr><td colspan="7" class="module-empty">No test cases are assigned to ${moduleName ? escapeHTML(moduleName) : 'this project'} yet.</td></tr>`}
        </tbody>
      </table>
    </div>
    <div class="table-footer">
      <span>Showing ${cases.length} test ${cases.length === 1 ? 'case' : 'cases'}${projectName ? ` in ${escapeHTML(projectName)}` : ''}</span>
      ${pagination()}
    </div>
  </div>
  `;
}

function getExecutionStore(){
  return JSON.parse(localStorage.getItem('testflow-executions') || '{}');
}

function getExecutionStatus(testCase){
  const store = getExecutionStore();
  return store[testCase.project]?.statuses?.[testCase.id] || testCase.status;
}

function renderExecution(){
  const projects = getProjects();
  const projectNames = activeExecutionProject === 'All Projects'
    ? projects.map(project => project.name)
    : [activeExecutionProject];
  const testCases = TEST_CASES.filter(testCase => projectNames.includes(testCase.project));
  const counts = {Passed:0, Failed:0, Blocked:0, Pending:0};
  testCases.forEach(testCase => {
    const status = getExecutionStatus(testCase);
    counts[status] = (counts[status] || 0) + 1;
  });
  const finished = counts.Passed + counts.Failed + counts.Blocked;
  const progress = testCases.length ? Math.round((finished / testCases.length) * 100) : 0;
  const store = getExecutionStore();
  const active = projectNames.some(name => store[name]?.active);
  const startedAt = projectNames.map(name => store[name]?.startedAt).filter(Boolean).sort().pop();

  return `
  <div class="execution-heading">
    <div><p class="execution-eyebrow">QUALITY / RUNS</p><h2>Test Execution</h2><p>Run test cases and record outcomes for each project.</p></div>
    <label class="execution-project-picker"><span>Project</span><select id="executionProject">${['All Projects', ...projects.map(project => project.name)].map(name => `<option value="${escapeHTML(name)}" ${name === activeExecutionProject ? 'selected' : ''}>${escapeHTML(name)}</option>`).join('')}</select></label>
  </div>
  <section class="execution-runbar">
    <div class="execution-run-info"><span class="run-state ${active ? 'is-running' : ''}"><i></i>${active ? 'Run in progress' : 'Ready to run'}</span><span class="run-timestamp">${startedAt ? `Started ${new Date(startedAt).toLocaleString()}` : 'No run started for this selection'}</span></div>
    <div class="execution-run-actions"><button class="btn-outline" id="startExecutionBtn" type="button" ${testCases.length ? '' : 'disabled'}>${active ? 'Start new run' : 'Start run'}</button>${active ? '<button class="btn-primary" id="finishExecutionBtn" type="button">Finish run</button>' : ''}</div>
  </section>
  <div class="execution-summary">
    ${executionStat('Total cases', testCases.length, 'neutral')}
    ${executionStat('Passed', counts.Passed, 'passed')}
    ${executionStat('Failed', counts.Failed, 'failed')}
    ${executionStat('Blocked', counts.Blocked, 'blocked')}
    ${executionStat('Pending', counts.Pending, 'pending')}
  </div>
  <section class="execution-panel">
    <div class="execution-panel-head"><div><h3>Test cases</h3><p>${finished} of ${testCases.length} completed</p></div><div class="execution-progress"><div class="execution-progress-track"><span style="width:${progress}%"></span></div><strong>${progress}%</strong></div></div>
    ${testCases.length ? `<div class="table-wrap"><table class="data-table execution-table"><thead><tr><th>Test case</th><th>Priority</th><th>Current result</th><th>Record result</th></tr></thead><tbody>
      ${testCases.map(testCase => {
        const status = getExecutionStatus(testCase);
        const priorityClass = `priority-${testCase.priority.toLowerCase()}`;
        return `<tr><td><span class="cell-id">${escapeHTML(testCase.id)}</span><span class="execution-case-title">${escapeHTML(testCase.title)}</span><small class="execution-case-owner">Assigned to ${escapeHTML(testCase.by)}</small></td><td><span class="chip ${priorityClass}">${escapeHTML(testCase.priority)}</span></td><td>${statusChip(status)}</td><td><div class="execution-actions" role="group" aria-label="Set result for ${escapeHTML(testCase.id)}">
          ${['Passed','Failed','Blocked'].map(result => `<button type="button" data-exec-result="${result}" data-test-id="${escapeHTML(testCase.id)}" class="execution-result ${status === result ? `selected result-${result.toLowerCase()}` : ''}" ${active ? '' : 'disabled'}>${result}</button>`).join('')}
        </div></td></tr>`;
      }).join('')}
    </tbody></table></div>` : '<div class="execution-empty">No test cases are available for this project yet.</div>'}
  </section>`;
}

function executionStat(label, value, tone){
  return `<div class="execution-stat ${tone}"><span>${label}</span><strong>${value}</strong></div>`;
}

function renderBugs(){
  return `
  <div class="filter-bar">
    <div class="search-pill">
      <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg>
      <input placeholder="Search bugs...">
    </div>
    <div class="select-pill">${selectHTML(['All Projects','E-Commerce Web App','Student Portal','Banking System','Inventory System','HR Management System'])}</div>
    <div class="select-pill">${selectHTML(['All Severity','Critical','Major','Minor','Trivial'])}</div>
    <div class="select-pill">${selectHTML(['All Status','Open','In Progress','Fixed','Closed'])}</div>
    <div class="select-pill">${selectHTML(['All Priority','High','Medium','Low'])}</div>
    <div class="spacer"></div>
    <button class="btn-primary" id="reportBugBtn" type="button">+ Report Bug</button>
  </div>

  <div class="panel">
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr>
          <th>Bug ID</th><th>Title</th><th>Project</th><th>Severity</th><th>Priority</th><th>Status</th><th>Assigned To</th><th>Actions</th>
        </tr></thead>
        <tbody>
          ${BUGS.map(b => `
            <tr>
              <td class="cell-id">${b.id}</td>
              <td class="cell-title link" data-bug-id="${b.id}">${b.title}</td>
              <td>${b.project}</td>
              <td>${severityChip(b.severity)}</td>
              <td>${priorityChip(b.priority)}</td>
              <td>${statusChip(b.status)}</td>
              <td>${b.assignee}</td>
              <td class="row-actions">
                <button title="View" data-bug-id="${b.id}"><svg viewBox="0 0 24 24"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3"/></svg></button>
                <button title="Edit" data-bug-id="${b.id}"><svg viewBox="0 0 24 24"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z"/></svg></button>
                <button title="Delete" data-delete-bug="${b.id}"><svg viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg></button>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
    <div class="table-footer">
      <span>Showing 1 to ${BUGS.length} of 38 entries</span>
      ${pagination()}
    </div>
  </div>
  `;
}

function renderReports(){
  return `
  <div class="filter-bar">
    <div class="select-pill">${selectHTML(['Last 30 Days','Last 7 Days','Last 90 Days'])}</div>
    <div class="spacer"></div>
    <button class="btn-outline">⭳ Export Report</button>
  </div>

  <div class="stat-grid" style="grid-template-columns:repeat(4,1fr)">
    ${statCard('Total Test Cases', SUMMARY.totalTestCases, 'blue', ICONS.total)}
    ${statCard('Total Bugs', SUMMARY.totalBugs, 'red', ICONS.cross)}
    ${statCard('Test Pass %', pct(SUMMARY.passed,SUMMARY.totalTestCases)+'%', 'green', ICONS.check)}
    ${statCard('Bug Open %', pct(SUMMARY.bugsOpen,SUMMARY.totalBugs)+'%', 'orange', ICONS.block)}
  </div>

  <div class="row-3" style="grid-template-columns:1fr 1fr;">
    <div class="panel">
      <div class="panel-head"><h3>Test Execution Summary</h3></div>
      <div class="donut-wrap">
        <div class="donut-canvas-box"><canvas id="execDonutR"></canvas>
          <div class="donut-center"><div class="n">${SUMMARY.totalTestCases}</div><div class="t">Total</div></div>
        </div>
        <div class="legend">
          <div class="legend-item"><span class="dot" style="background:${COLORS.green}"></span>Passed <b>${SUMMARY.passed} (${pct(SUMMARY.passed,SUMMARY.totalTestCases)}%)</b></div>
          <div class="legend-item"><span class="dot" style="background:${COLORS.red}"></span>Failed <b>${SUMMARY.failed} (${pct(SUMMARY.failed,SUMMARY.totalTestCases)}%)</b></div>
          <div class="legend-item"><span class="dot" style="background:${COLORS.orange}"></span>Blocked <b>${SUMMARY.blocked} (${pct(SUMMARY.blocked,SUMMARY.totalTestCases)}%)</b></div>
          <div class="legend-item"><span class="dot" style="background:${COLORS.blue}"></span>Pending <b>${SUMMARY.pending} (${pct(SUMMARY.pending,SUMMARY.totalTestCases)}%)</b></div>
        </div>
      </div>
    </div>
    <div class="panel">
      <div class="panel-head"><h3>Bug Summary</h3></div>
      <div class="donut-wrap">
        <div class="donut-canvas-box"><canvas id="bugDonutR"></canvas>
          <div class="donut-center"><div class="n">${SUMMARY.totalBugs}</div><div class="t">Total</div></div>
        </div>
        <div class="legend">
          <div class="legend-item"><span class="dot" style="background:${COLORS.red}"></span>Open <b>${SUMMARY.bugsOpen} (${pct(SUMMARY.bugsOpen,SUMMARY.totalBugs)}%)</b></div>
          <div class="legend-item"><span class="dot" style="background:${COLORS.green}"></span>Fixed <b>${SUMMARY.bugsFixed} (${pct(SUMMARY.bugsFixed,SUMMARY.totalBugs)}%)</b></div>
          <div class="legend-item"><span class="dot" style="background:${COLORS.blue}"></span>Closed <b>${SUMMARY.bugsClosed} (${pct(SUMMARY.bugsClosed,SUMMARY.totalBugs)}%)</b></div>
        </div>
      </div>
    </div>
  </div>

  <div class="panel">
    <div class="panel-head"><h3>Test Execution by Tester</h3></div>
    <div class="table-wrap">
      <table class="data-table tester-table">
        <thead><tr><th>Tester</th><th>Total</th><th>Passed</th><th>Failed</th><th>Blocked</th><th>Pending</th><th>Pass %</th></tr></thead>
        <tbody>
          ${TESTERS.map(t => `
            <tr>
              <td>${t.name}</td><td>${t.total}</td><td>${t.passed}</td><td>${t.failed}</td><td>${t.blocked}</td><td>${t.pending}</td>
              <td><b>${pct(t.passed,t.total)}%</b></td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  </div>
  `;
}

function renderPlaceholder(title, desc){
  return `
  <div class="panel" style="text-align:center;padding:64px 24px;">
    <h3 style="font-size:18px;margin-bottom:8px;">${title}</h3>
    <p style="color:var(--text-600);font-size:13.5px;">${desc}</p>
  </div>`;
}

function renderProjects(){
  const projects = getProjects();
  if(activeProjectName){
    const project = projects.find(item => item.name === activeProjectName);
    if(project) return renderProjectModules(project);
    activeProjectName = null;
  }

  return `
  <div class="projects-heading">
    <div><p class="projects-eyebrow">WORKSPACE / DELIVERY</p><h2>Projects</h2><p>Organize test coverage by product area and team.</p></div>
    <button class="btn-primary" id="newProjectBtn" type="button"><span aria-hidden="true">+</span> New project</button>
  </div>
  <div class="projects-toolbar">
    <label class="project-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg><input id="projectSearch" type="search" placeholder="Search projects" aria-label="Search projects"></label>
    <span class="project-count">${projects.length} ${projects.length === 1 ? 'project' : 'projects'}</span>
  </div>
  <div class="project-grid" id="projectGrid">
    ${projects.map((project, index) => {
      const progress = project.total ? Math.round((project.passed / project.total) * 100) : 0;
      const modules = project.modules || [];
      return `<article class="project-card" data-project-search="${escapeHTML(`${project.name} ${project.description} ${project.status}`.toLowerCase())}">
        <div class="project-card-top"><span class="project-symbol project-symbol-${index % 5}">${escapeHTML(project.name.split(/\s+/).slice(0,2).map(word => word[0]).join('').toUpperCase())}</span><span class="project-status"><i></i>${escapeHTML(project.status || 'Active')}</span></div>
        <h3>${escapeHTML(project.name)}</h3>
        <p class="project-description">${escapeHTML(project.description || 'Project workspace')}</p>
        <div class="project-metrics"><span><strong>${project.total || 0}</strong> test cases</span><span><strong>${modules.length}</strong> modules</span></div>
        <div class="project-progress-label"><span>Pass rate</span><strong>${progress}%</strong></div>
        <div class="project-progress"><span style="width:${progress}%"></span></div>
        <button class="project-open" type="button" data-open-project="${escapeHTML(project.name)}">View modules <span aria-hidden="true">&#8594;</span></button>
      </article>`;
    }).join('')}
  </div>
  <p class="project-empty" id="projectEmpty" hidden>No projects match that search.</p>
  <div class="modal-overlay" id="createProjectModal" aria-hidden="true">
    <form class="modal project-create-form" id="createProjectForm">
      <div class="modal-header"><div><div class="crumbs">Projects / <span>New project</span></div><h2>Create project</h2></div><button class="icon-btn" type="button" data-close-modal aria-label="Close"><svg viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"/></svg></button></div>
      <div class="modal-body"><label class="settings-field">Project name<input name="name" maxlength="60" required placeholder="e.g. Customer Portal"></label><label class="settings-field">Description<textarea name="description" maxlength="180" rows="3" placeholder="What are you testing in this project?"></textarea></label></div>
      <p class="project-form-feedback" id="projectFormFeedback" aria-live="polite"></p>
      <div class="modal-footer"><button class="btn-outline" type="button" data-close-modal>Cancel</button><button class="btn-primary" type="submit">Create project</button></div>
    </form>
  </div>`;
}

function renderProjectModules(project){
  const modules = project.modules || [];
  const projectCases = TEST_CASES.filter(testCase => testCase.project === project.name);
  const passedCases = projectCases.filter(testCase => testCase.status === 'Passed').length;
  return `
  <div class="projects-heading module-heading">
    <div><button class="project-back" id="backToProjects" type="button"><span aria-hidden="true">&#8592;</span> All projects</button><p class="projects-eyebrow">PROJECT / MODULES</p><h2>${escapeHTML(project.name)}</h2><p>${escapeHTML(project.description || 'Project workspace')}</p></div>
    <span class="project-status"><i></i>${escapeHTML(project.status || 'Active')}</span>
  </div>
  <div class="module-stats">
    <div><span>Total test cases</span><strong>${projectCases.length}</strong></div>
    <div><span>Passed</span><strong>${passedCases}</strong></div>
    <div><span>Pass rate</span><strong>${projectCases.length ? Math.round((passedCases / projectCases.length) * 100) : 0}%</strong></div>
    <div><span>Modules</span><strong>${modules.length}</strong></div>
  </div>
  <section class="module-panel">
    <div class="module-panel-heading"><div><h3>Project modules</h3><p>Open a module to review its test cases and execution status.</p></div></div>
    <form class="module-add-form" id="addModuleForm"><label class="sr-only" for="moduleName">Module name</label><input id="moduleName" name="name" maxlength="60" placeholder="New module name" required><button class="btn-primary" type="submit">Add module</button></form>
    <p class="module-feedback" id="moduleFeedback" aria-live="polite"></p>
    ${modules.length ? `<div class="module-card-grid">${modules.map((module, index) => {
      const cases = projectCases.filter(testCase => testCase.module?.toLowerCase() === module.toLowerCase());
      const passed = cases.filter(testCase => testCase.status === 'Passed').length;
      const failed = cases.filter(testCase => testCase.status === 'Failed').length;
      const coverage = cases.length ? Math.round((passed / cases.length) * 100) : 0;
      return `<article class="module-card">
        <div class="module-card-top"><span class="module-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 5h6v6H4zM14 5h6v6h-6zM4 15h6v6H4zM14 15h6v6h-6z"/></svg></span><span class="module-number">${String(index + 1).padStart(2, '0')}</span><button class="module-remove" type="button" data-remove-module="${index}" aria-label="Remove ${escapeHTML(module)}" title="Remove module"><svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M5 7l1 14h12l1-14M9 7V4h6v3"/></svg></button></div>
        <h4>${escapeHTML(module)}</h4><p>${cases.length} test ${cases.length === 1 ? 'case' : 'cases'} assigned</p>
        <div class="module-card-metrics"><span><b>${passed}</b> passed</span><span><b>${failed}</b> failed</span></div>
        <div class="project-progress-label"><span>Pass rate</span><strong>${coverage}%</strong></div><div class="project-progress"><span style="width:${coverage}%"></span></div>
        <button class="module-view-cases" type="button" data-open-module="${escapeHTML(module)}">View test cases <span aria-hidden="true">&#8594;</span></button>
      </article>`;
    }).join('')}</div>` : '<div class="module-empty">No modules yet. Add your first module above to organize this project.</div>'}
  </section>`;
}

function getUsers(){
  const saved = localStorage.getItem('testflow-users');
  if(saved) return JSON.parse(saved);
  const roles = ['QA Engineer','QA Lead','Test Analyst'];
  return TESTERS.map((tester, index) => ({
    id:`user-${index + 1}`,
    name:tester.name,
    email:`${tester.name.toLowerCase().replace(/\s+/g, '.')}@testflow.example`,
    role:roles[index] || 'QA Engineer',
    status:'Active',
    total:tester.total,
    passed:tester.passed
  }));
}

function saveUsers(users){
  localStorage.setItem('testflow-users', JSON.stringify(users));
}

function renderUsers(){
  const users = getUsers();
  const activeCount = users.filter(user => user.status === 'Active').length;
  const adminCount = users.filter(user => user.role === 'Admin').length;
  return `
  <div class="users-heading">
    <div><p class="users-eyebrow">WORKSPACE / TEAM</p><h2>Users</h2><p>Manage team access, roles, and QA ownership.</p></div>
    <button class="btn-primary" id="inviteUserBtn" type="button"><span aria-hidden="true">+</span> Invite member</button>
  </div>
  <div class="users-summary">
    <div><span>Team members</span><strong>${users.length}</strong></div>
    <div><span>Active</span><strong>${activeCount}</strong></div>
    <div><span>Admins</span><strong>${adminCount}</strong></div>
  </div>
  <section class="users-panel">
    <div class="users-toolbar">
      <label class="users-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg><input id="usersSearch" type="search" placeholder="Search by name or email" aria-label="Search users"></label>
      <label class="users-filter"><span class="sr-only">Filter by role</span><select id="usersRoleFilter"><option value="">All roles</option><option>Admin</option><option>QA Lead</option><option>QA Engineer</option><option>Test Analyst</option><option>Viewer</option></select></label>
      <span class="users-count">${users.length} ${users.length === 1 ? 'member' : 'members'}</span>
    </div>
    <div class="table-wrap"><table class="data-table users-table"><thead><tr><th>Member</th><th>Role</th><th>Test cases</th><th>Status</th><th>Actions</th></tr></thead><tbody id="usersTableBody">
      ${users.map(user => renderUserRow(user)).join('')}
    </tbody></table></div>
    <p class="users-empty" id="usersEmpty" hidden>No team members match these filters.</p>
  </section>
  <div class="modal-overlay" id="inviteUserModal" aria-hidden="true">
    <form class="modal invite-user-form" id="inviteUserForm">
      <div class="modal-header"><div><div class="crumbs">Users / <span>Invite member</span></div><h2>Invite a team member</h2></div><button class="icon-btn" type="button" data-close-modal aria-label="Close"><svg viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"/></svg></button></div>
      <div class="modal-body"><label class="settings-field">Full name<input name="name" maxlength="80" autocomplete="name" required></label><label class="settings-field">Work email<input name="email" type="email" maxlength="120" autocomplete="email" required></label><label class="settings-field">Role<select name="role"><option>QA Engineer</option><option>QA Lead</option><option>Test Analyst</option><option>Viewer</option><option>Admin</option></select></label><p class="invite-feedback" id="inviteFeedback" aria-live="polite"></p></div>
      <div class="modal-footer"><button class="btn-outline" type="button" data-close-modal>Cancel</button><button class="btn-primary" type="submit">Add member</button></div>
    </form>
  </div>`;
}

function renderUserRow(user){
  const initials = user.name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
  const encodedId = escapeHTML(user.id);
  return `<tr data-user-row data-user-search="${escapeHTML(`${user.name} ${user.email}`.toLowerCase())}" data-user-role="${escapeHTML(user.role)}">
    <td><div class="member-cell"><span class="member-avatar">${initials}</span><span><strong>${escapeHTML(user.name)}</strong><small>${escapeHTML(user.email)}</small></span></div></td>
    <td><select class="member-role-select" data-user-role-select="${encodedId}" aria-label="Role for ${escapeHTML(user.name)}">${['Admin','QA Lead','QA Engineer','Test Analyst','Viewer'].map(role => `<option ${user.role === role ? 'selected' : ''}>${role}</option>`).join('')}</select></td>
    <td><span class="member-tests">${Number(user.total) || 0}</span><small class="member-passed">${Number(user.passed) || 0} passed</small></td>
    <td><button class="member-status ${user.status === 'Active' ? 'is-active' : 'is-inactive'}" type="button" data-user-status="${encodedId}" aria-label="Set ${escapeHTML(user.name)} ${user.status === 'Active' ? 'inactive' : 'active'}">${escapeHTML(user.status)}</button></td>
    <td><button class="member-remove" type="button" data-remove-user="${encodedId}" aria-label="Remove ${escapeHTML(user.name)}" title="Remove member"><svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M5 7l1 14h12l1-14M9 7V4h6v3"/></svg></button></td>
  </tr>`;
}

function renderSettings(){
  const saved = getSavedSettings();
  const profile = saved.profile || {};
  const preferences = saved.preferences || {};
  const notifications = saved.notifications || {};
  const testing = saved.testing || {};
  const checked = (group, key, fallback = false) => (group[key] ?? fallback) ? 'checked' : '';
  const selected = (value, expected) => value === expected ? 'selected' : '';

  return `
  <div class="settings-heading">
    <div><p class="settings-eyebrow">WORKSPACE / PERSONAL</p><h2>Settings</h2><p>Manage your profile, workspace experience, and test execution defaults.</p></div>
    <div class="settings-avatar">AG</div>
  </div>
  <div class="settings-layout">
    <nav class="settings-nav" aria-label="Settings sections">
      <a href="#profile-settings">Profile</a>
      <a href="#password-settings">Password</a>
      <a href="#notification-settings">Notifications</a>
      <a href="#application-settings">Application</a>
      <a href="#account-settings">Account</a>
      <a href="#testing-settings">Testing</a>
    </nav>
    <div class="settings-sections">
      <section class="settings-section" id="profile-settings">
        <div class="settings-section-head"><div><span class="settings-kicker">01 / IDENTITY</span><h3>Profile settings</h3><p>Your personal details shown to teammates.</p></div></div>
        <form data-settings-form="profile">
          <div class="settings-form-grid">
            <label class="settings-field">Full name<input name="name" value="${profile.name || 'Aarthvi Gupta'}" autocomplete="name" required></label>
            <label class="settings-field">Email address<input name="email" type="email" value="${profile.email || 'aarthvi.gupta@example.com'}" autocomplete="email" required></label>
            <label class="settings-field">Role<input name="role" value="${profile.role || 'QA Engineer'}"></label>
            <label class="settings-field">Time zone<select name="timezone"><option ${selected(profile.timezone, 'Asia/Kolkata') || 'selected'}>Asia/Kolkata</option><option ${selected(profile.timezone, 'UTC')}>UTC</option><option ${selected(profile.timezone, 'America/New_York')}>America/New_York</option><option ${selected(profile.timezone, 'Europe/London')}>Europe/London</option></select></label>
          </div>
          <div class="settings-actions"><span class="settings-feedback" aria-live="polite"></span><button class="btn-primary" type="submit">Save profile</button></div>
        </form>
      </section>

      <section class="settings-section" id="password-settings">
        <div class="settings-section-head"><div><span class="settings-kicker">02 / SECURITY</span><h3>Password settings</h3><p>Choose a strong password you do not use elsewhere.</p></div><span class="security-mark">Protected</span></div>
        <form data-settings-form="password">
          <div class="settings-form-grid password-grid">
            <label class="settings-field">Current password<input name="currentPassword" type="password" autocomplete="current-password" required></label>
            <span></span>
            <label class="settings-field">New password<input name="newPassword" type="password" autocomplete="new-password" minlength="8" required></label>
            <label class="settings-field">Confirm new password<input name="confirmPassword" type="password" autocomplete="new-password" minlength="8" required></label>
          </div>
          <div class="settings-actions"><span class="settings-feedback" aria-live="polite"></span><button class="btn-primary" type="submit">Update password</button></div>
        </form>
      </section>

      <section class="settings-section" id="notification-settings">
        <div class="settings-section-head"><div><span class="settings-kicker">03 / UPDATES</span><h3>Notification settings</h3><p>Choose which activity should reach your inbox.</p></div></div>
        <form data-settings-form="notifications">
          <div class="settings-options">
            ${settingToggle('test-results', 'Test run results', 'Get notified when a test run completes.', checked(notifications, 'test-results', true))}
            ${settingToggle('bug-assignments', 'Bug assignments', 'Updates when bugs are assigned to you.', checked(notifications, 'bug-assignments', true))}
            ${settingToggle('project-mentions', 'Project mentions', 'When someone mentions you in a project update.', checked(notifications, 'project-mentions', true))}
            ${settingToggle('weekly-summary', 'Weekly summary', 'A Monday digest of your team activity.', checked(notifications, 'weekly-summary'))}
          </div>
          <div class="settings-actions"><span class="settings-feedback" aria-live="polite"></span><button class="btn-primary" type="submit">Save notifications</button></div>
        </form>
      </section>

      <section class="settings-section" id="application-settings">
        <div class="settings-section-head"><div><span class="settings-kicker">04 / EXPERIENCE</span><h3>Application preferences</h3><p>Adjust how TestFlow looks and behaves for you.</p></div></div>
        <form data-settings-form="preferences">
          <div class="settings-form-grid">
            <label class="settings-field appearance-setting">Theme<select name="appearance"><option value="light" ${selected(preferences.appearance, 'light') || (!preferences.appearance ? 'selected' : '')}>Light</option><option value="dark" ${selected(preferences.appearance, 'dark')}>Dark</option><option value="system" ${selected(preferences.appearance, 'system')}>Use device setting</option></select><small>Choose light, dark, or follow your device setting.</small></label>
            <label class="settings-field">Interface density<select name="density"><option value="comfortable" ${selected(preferences.density, 'comfortable') || 'selected'}>Comfortable</option><option value="compact" ${selected(preferences.density, 'compact')}>Compact</option></select></label>
            <label class="settings-field">Language<select name="language"><option value="en" ${selected(preferences.language, 'en') || 'selected'}>English</option><option value="hi" ${selected(preferences.language, 'hi')}>Hindi</option></select></label>
            <label class="settings-field">Date format<select name="dateFormat"><option value="DD MMM YYYY" ${selected(preferences.dateFormat, 'DD MMM YYYY') || 'selected'}>DD MMM YYYY</option><option value="MM/DD/YYYY" ${selected(preferences.dateFormat, 'MM/DD/YYYY')}>MM/DD/YYYY</option><option value="YYYY-MM-DD" ${selected(preferences.dateFormat, 'YYYY-MM-DD')}>YYYY-MM-DD</option></select></label>
          </div>
          <div class="settings-options compact-options">
            ${settingToggle('reduce-motion', 'Reduce motion', 'Limit non-essential interface animations.', checked(preferences, 'reduce-motion'))}
          </div>
          <div class="settings-actions"><span class="settings-feedback" aria-live="polite"></span><button class="btn-primary" type="submit">Save preferences</button></div>
        </form>
      </section>

      <section class="settings-section" id="account-settings">
        <div class="settings-section-head"><div><span class="settings-kicker">05 / ACCOUNT</span><h3>Account settings</h3><p>Manage your active session and account data.</p></div></div>
        <div class="account-row"><div><strong>Active session</strong><span>This device · signed in as Aarthvi Gupta</span></div><button class="btn-outline" id="logoutBtn" type="button">Log out</button></div>
        <div class="account-row"><div><strong>Export your data</strong><span>Download a copy of your profile and saved preferences.</span></div><button class="btn-outline" id="exportSettingsBtn" type="button">Export data</button></div>
        <p class="settings-feedback account-feedback" aria-live="polite"></p>
      </section>

      <section class="settings-section" id="testing-settings">
        <div class="settings-section-head"><div><span class="settings-kicker">06 / EXECUTION</span><h3>Testing preferences</h3><p>Set defaults for your test runs and case creation.</p></div></div>
        <form data-settings-form="testing">
          <div class="settings-form-grid">
            <label class="settings-field">Default browser<select name="browser"><option value="Chrome" ${selected(testing.browser, 'Chrome') || 'selected'}>Chrome</option><option value="Firefox" ${selected(testing.browser, 'Firefox')}>Firefox</option><option value="Edge" ${selected(testing.browser, 'Edge')}>Microsoft Edge</option><option value="Safari" ${selected(testing.browser, 'Safari')}>Safari</option></select></label>
            <label class="settings-field">Execution timeout<select name="timeout"><option value="30" ${selected(testing.timeout, '30') || 'selected'}>30 seconds</option><option value="60" ${selected(testing.timeout, '60')}>60 seconds</option><option value="120" ${selected(testing.timeout, '120')}>2 minutes</option><option value="300" ${selected(testing.timeout, '300')}>5 minutes</option></select></label>
            <label class="settings-field">Retry failed tests<select name="retries"><option value="0" ${selected(testing.retries, '0') || 'selected'}>Never</option><option value="1" ${selected(testing.retries, '1')}>Once</option><option value="2" ${selected(testing.retries, '2')}>Twice</option><option value="3" ${selected(testing.retries, '3')}>Three times</option></select></label>
            <label class="settings-field">Default priority<select name="priority"><option value="Medium" ${selected(testing.priority, 'Medium') || 'selected'}>Medium</option><option value="High" ${selected(testing.priority, 'High')}>High</option><option value="Low" ${selected(testing.priority, 'Low')}>Low</option></select></label>
          </div>
          <div class="settings-options compact-options">
            ${settingToggle('capture-screenshots', 'Capture screenshots on failure', 'Attach a screenshot to failed test results.', checked(testing, 'capture-screenshots', true))}
            ${settingToggle('stop-on-failure', 'Stop run on first failure', 'End the current run after the first failed test.', checked(testing, 'stop-on-failure'))}
          </div>
          <div class="settings-actions"><span class="settings-feedback" aria-live="polite"></span><button class="btn-primary" type="submit">Save testing settings</button></div>
        </form>
      </section>
    </div>
  </div>`;
}

function settingToggle(name, title, description, isChecked){
  return `<label class="setting-option"><span><strong>${title}</strong><small>${description}</small></span><input type="checkbox" name="${name}" ${isChecked}><span class="toggle-track" aria-hidden="true"></span></label>`;
}

function pagination(){
  return `<div class="pagination">
    <button>‹</button>
    <button class="active">1</button>
    <button>2</button><button>3</button><button>4</button><button>5</button>
    <button>›</button>
  </div>`;
}

// ---------- CHART BUILDERS ----------

function buildDonut(canvasId, data, colors, labels, showPercentages = false){
  const ctx = document.getElementById(canvasId);
  if(!ctx) return;
  const total = data.reduce((sum, value) => sum + value, 0);
  if(typeof Chart === 'undefined'){
    const box = ctx.parentElement;
    let start = 0;
    const stops = data.map((value, index) => {
      const degrees = total ? (value / total) * 360 : 0;
      const stop = `${colors[index]} ${start}deg ${start + degrees}deg`;
      start += degrees;
      return stop;
    }).join(', ');
    ctx.style.display = 'none';
    box.style.background = `conic-gradient(${stops || '#e7e9f3 0deg 360deg'})`;
    box.style.borderRadius = '50%';
    box.style.position = 'relative';
    box.style.transform = 'none';
    box.style.setProperty('--fallback-donut', '1');
    const center = box.querySelector('.donut-center');
    if(center) center.style.cssText += ';inset:14%;border-radius:50%;background:var(--card);z-index:2;';
    return;
  }
  const percentageLabels = {
    id:`${canvasId}PercentageLabels`,
    afterDatasetsDraw(chart){
      if(!showPercentages) return;
      const {ctx:canvasContext} = chart;
      const arcs = chart.getDatasetMeta(0).data;
      arcs.forEach((arc, index) => {
        const percentage = total ? data[index] / total * 100 : 0;
        if(percentage < 6) return;
        const {x, y} = arc.getCenterPoint();
        canvasContext.save();
        canvasContext.fillStyle = '#fff';
        canvasContext.font = '700 10px Inter, sans-serif';
        canvasContext.textAlign = 'center';
        canvasContext.textBaseline = 'middle';
        canvasContext.fillText(`${Math.round(percentage)}%`, x, y);
        canvasContext.restore();
      });
    }
  };
  charts[canvasId] = new Chart(ctx, {
    type: 'doughnut',
    data: { labels, datasets: [{ data, backgroundColor: colors, borderWidth: 0, hoverOffset: 4 }] },
    options: {
      cutout: '72%',
      plugins: {
        legend: { display:false },
        tooltip: {
          enabled:true,
          callbacks:{
            label(context){
              const value = context.raw;
              const percentage = total ? (value / total * 100).toFixed(1) : '0.0';
              return `${context.label}: ${value} (${percentage}%)`;
            }
          }
        }
      },
      animation:{ duration:600 }
    },
    plugins:[percentageLabels]
  });
}

function buildSeverityBar(){
  const ctx = document.getElementById('severityBar');
  if(!ctx) return;
  if(typeof Chart === 'undefined'){
    const s = SUMMARY.severity;
    const values = [
      ['Critical', s.critical, COLORS.red],
      ['Major', s.major, COLORS.orange],
      ['Minor', s.minor, COLORS.blue],
      ['Trivial', s.trivial, COLORS.gray]
    ];
    const max = Math.max(...values.map(([, value]) => value), 1);
    ctx.style.display = 'none';
    ctx.parentElement.innerHTML = `
      <div class="severity-bar-fallback">
        ${values.map(([label, value, color]) => `
          <div class="severity-bar-row">
            <span>${label}</span>
            <div><i style="width:${(value / max) * 100}%;background:${color}"></i></div>
            <b>${value}</b>
          </div>`).join('')}
      </div>`;
    return;
  }
  const s = SUMMARY.severity;
  const textColor = document.body.dataset.theme === 'dark' ? '#b0b5c5' : '#5b5f77';
  const gridColor = document.body.dataset.theme === 'dark' ? '#303543' : '#f0f1f8';
  charts.severityBar = new Chart(ctx, {
    type:'bar',
    data:{
      labels:['Critical','Major','Minor','Trivial'],
      datasets:[{
        data:[s.critical, s.major, s.minor, s.trivial],
        backgroundColor:[COLORS.red, COLORS.orange, COLORS.blue, COLORS.gray],
        borderRadius:6, maxBarThickness:44
      }]
    },
    options:{
      plugins:{legend:{display:false}, tooltip:{enabled:true}},
      scales:{
        y:{ beginAtZero:true, grid:{color:gridColor}, ticks:{color:textColor,font:{size:11}} },
        x:{ grid:{display:false}, ticks:{color:textColor,font:{size:11}} }
      },
      animation:{duration:600}
    }
  });
}

function buildTrendLine(){
  const ctx = document.getElementById('trendLine');
  if(!ctx) return;
  if(typeof Chart === 'undefined'){
    const allValues = [...TREND.passed, ...TREND.failed, ...TREND.blocked, ...TREND.pending];
    const max = Math.max(...allValues, 10);
    const plotWidth = 350;
    const plotHeight = 150;
    const left = 38;
    const top = 18;
    const point = (value, index) => {
      const x = left + (TREND.labels.length === 1 ? 0 : (index * plotWidth) / (TREND.labels.length - 1));
      const y = top + plotHeight - (value / max) * plotHeight;
      return `${x},${y}`;
    };
    const series = [
      ['Passed', TREND.passed, COLORS.green],
      ['Failed', TREND.failed, COLORS.red],
      ['Blocked', TREND.blocked, COLORS.orange],
      ['Pending', TREND.pending, COLORS.blue]
    ];
    ctx.style.display = 'none';
    ctx.parentElement.innerHTML = `
      <svg class="trend-fallback" viewBox="0 0 400 220" role="img" aria-label="Test execution trend">
        ${[0,25,50,75,100].map(percent => {
          const y = top + plotHeight - (percent / 100) * plotHeight;
          return `<line x1="${left}" y1="${y}" x2="${left + plotWidth}" y2="${y}" class="trend-grid-line"/><text x="3" y="${y + 4}" class="trend-axis-label">${Math.round(max * percent / 100)}</text>`;
        }).join('')}
        ${TREND.labels.map((label, index) => {
          const x = left + (TREND.labels.length === 1 ? 0 : (index * plotWidth) / (TREND.labels.length - 1));
          return `<text x="${x}" y="198" text-anchor="middle" class="trend-axis-label">${label.replace(' May','')}</text>`;
        }).join('')}
        ${series.map(([, values, color]) => `
          <polyline points="${values.map(point).join(' ')}" fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
          ${values.map((value, index) => {
            const [cx, cy] = point(value, index).split(',');
            return `<circle cx="${cx}" cy="${cy}" r="3.5" fill="#fff" stroke="${color}" stroke-width="2"/>`;
          }).join('')}
        `).join('')}
      </svg>`;
    return;
  }
  const textColor = document.body.dataset.theme === 'dark' ? '#b0b5c5' : '#5b5f77';
  const gridColor = document.body.dataset.theme === 'dark' ? '#303543' : '#f0f1f8';
  const mkDataset = (label, data, color) => ({
    label, data, borderColor: color, backgroundColor: color,
    tension:.4, pointRadius:3, pointBackgroundColor:'#fff', pointBorderColor:color, pointBorderWidth:2, borderWidth:2.4
  });
  charts.trendLine = new Chart(ctx, {
    type:'line',
    data:{
      labels: TREND.labels,
      datasets:[
        mkDataset('Passed', TREND.passed, COLORS.green),
        mkDataset('Failed', TREND.failed, COLORS.red),
        mkDataset('Blocked', TREND.blocked, COLORS.orange),
        mkDataset('Pending', TREND.pending, COLORS.blue),
      ]
    },
    options:{
      plugins:{legend:{display:false}},
      scales:{
        y:{ beginAtZero:true, grid:{color:gridColor}, ticks:{color:textColor,font:{size:11}} },
        x:{ grid:{display:false}, ticks:{color:textColor,font:{size:11}} }
      },
      animation:{duration:700}
    }
  });
}

function initDashboardCharts(){
  buildDonut('execDonut', [SUMMARY.passed, SUMMARY.failed, SUMMARY.blocked, SUMMARY.pending],
    [COLORS.green, COLORS.red, COLORS.orange, COLORS.blue], ['Passed', 'Failed', 'Blocked', 'Pending']);
  buildDonut('bugDonut', [SUMMARY.bugsOpen, SUMMARY.bugsFixed, SUMMARY.bugsClosed],
    [COLORS.red, COLORS.green, COLORS.blue], ['Open', 'Fixed', 'Closed']);
  buildSeverityBar();
  buildTrendLine();
}

function initReportCharts(){
  buildDonut('execDonutR', [SUMMARY.passed, SUMMARY.failed, SUMMARY.blocked, SUMMARY.pending],
    [COLORS.green, COLORS.red, COLORS.orange, COLORS.blue], ['Passed', 'Failed', 'Blocked', 'Pending'], true);
  buildDonut('bugDonutR', [SUMMARY.bugsOpen, SUMMARY.bugsFixed, SUMMARY.bugsClosed],
    [COLORS.red, COLORS.green, COLORS.blue], ['Open', 'Fixed', 'Closed'], true);
}

// ---------- VIEW ROUTER ----------

const VIEWS = {
  dashboard: { title:'Dashboard', render: renderDashboard, after: initDashboardCharts },
  projects:  { title:'Projects', render: renderProjects },
  testcases: { title:'Test Cases', render: renderTestCases },
  execution: { title:'Test Execution', render: renderExecution },
  bugs:      { title:'Bugs', render: renderBugs },
  reports:   { title:'Reports', render: renderReports, after: initReportCharts },
  users:     { title:'Users', render: renderUsers },
  settings:  { title:'Settings', render: renderSettings },
};

function navigate(viewKey){
  const activeViewKey = VIEWS[viewKey] ? viewKey : 'dashboard';
  const view = VIEWS[activeViewKey];
  $$('.nav-item').forEach(btn => {
    const isActive = btn.dataset.view === activeViewKey;
    btn.classList.toggle('active', isActive);
    if(isActive) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  });

  destroyCharts();
  $('#pageTitle').textContent = view.title;
  $('#content').innerHTML = view.render();
  if (view.after) view.after();
  bindContentEvents();

  document.querySelector('.sidebar').classList.remove('open');
}

// ---------- EVENT BINDING ----------

function bindContentEvents(){
  const newTC = $('#newTestCaseBtn');
  if(newTC) newTC.addEventListener('click', () => {
    const modal = $('#createTestCaseModal');
    const selects = modal.querySelectorAll('.form-grid select');
    const projectSelect = selects[0];
    const moduleSelect = selects[1];
    const projects = getProjects();
    projectSelect.replaceChildren(...projects.map(project => new Option(project.name, project.name)));
    const updateModules = () => {
      const project = projects.find(item => item.name === projectSelect.value);
      const modules = project?.modules || [];
      moduleSelect.replaceChildren(...modules.map(module => new Option(module, module)));
      if(activeModuleName && projectSelect.value === activeProjectName && modules.includes(activeModuleName)){
        moduleSelect.value = activeModuleName;
      }
    };
    projectSelect.onchange = updateModules;
    projectSelect.value = projects.some(project => project.name === activeProjectName)
      ? activeProjectName
      : (projects[0]?.name || '');
    updateModules();
    openModal('#createTestCaseModal');
  });

  const saveTestCase = $('#saveTestCaseBtn');
  if(saveTestCase) saveTestCase.addEventListener('click', async () => {
    const modal = $('#createTestCaseModal');
    const fields = modal.querySelectorAll('.form-grid select');
    const title = modal.querySelector('.field.full input[type="text"]').value.trim();
    const preconditions = modal.querySelectorAll('.field.full textarea')[0].value.trim();
    const steps = $$('#stepsBody tr').map(row => ({
      description:row.querySelectorAll('input')[0].value.trim(),
      expected_result:row.querySelectorAll('input')[1].value.trim()
    }));
    const payload = {
      project:fields[0].value,
      module:fields[1].value,
      priority:fields[2].value,
      title,
      preconditions,
      steps
    };

    saveTestCase.disabled = true;
    try {
      const response = await fetch('/api/testcases', {
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify(payload)
      });
      const result = await response.json();
      if(!response.ok) throw new Error(result.error || 'Could not save test case.');
      closeModals();
      showToast(`Test case ${result.custom_id} created successfully.`);
      navigate('testcases');
    } catch(error) {
      console.error(error);
      showToast(error.message || 'Could not save test case.', 'error');
    } finally {
      saveTestCase.disabled = false;
    }
  });

  const newProject = $('#newProjectBtn');
  if(newProject) newProject.addEventListener('click', () => {
    if(!$('#createProjectModal')) navigate('projects');
    openModal('#createProjectModal');
    $('#createProjectForm input[name="name"]')?.focus();
  });

  $('#inviteUserBtn')?.addEventListener('click', () => {
    openModal('#inviteUserModal');
    $('#inviteUserForm input[name="name"]')?.focus();
  });

  const filterUsers = () => {
    const query = ($('#usersSearch')?.value || '').trim().toLowerCase();
    const role = $('#usersRoleFilter')?.value || '';
    const rows = $$('[data-user-row]');
    let visible = 0;
    rows.forEach(row => {
      const matches = row.dataset.userSearch.includes(query) && (!role || row.dataset.userRole === role);
      row.hidden = !matches;
      if(matches) visible++;
    });
    $('#usersEmpty').hidden = visible > 0;
  };
  $('#usersSearch')?.addEventListener('input', filterUsers);
  $('#usersRoleFilter')?.addEventListener('change', filterUsers);

  $('#inviteUserForm')?.addEventListener('submit', event => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form).entries());
    const users = getUsers();
    if(users.some(user => user.email.toLowerCase() === values.email.trim().toLowerCase())){
      $('#inviteFeedback').textContent = 'A member with this email already exists.';
      return;
    }
    users.push({
      id:`user-${Date.now()}`,
      name:values.name.trim(),
      email:values.email.trim(),
      role:values.role,
      status:'Active',
      total:0,
      passed:0
    });
    saveUsers(users);
    closeModals();
    navigate('users');
  });

  $('#inviteUserModal')?.addEventListener('click', event => {
    if(event.target === event.currentTarget) closeModals();
  });

  $$('#usersTableBody [data-user-role-select]').forEach(select => select.addEventListener('change', () => {
    const users = getUsers();
    const user = users.find(item => item.id === select.dataset.userRoleSelect);
    if(!user) return;
    user.role = select.value;
    saveUsers(users);
    navigate('users');
  }));

  $$('#usersTableBody [data-user-status]').forEach(button => button.addEventListener('click', () => {
    const users = getUsers();
    const user = users.find(item => item.id === button.dataset.userStatus);
    if(!user) return;
    user.status = user.status === 'Active' ? 'Inactive' : 'Active';
    saveUsers(users);
    navigate('users');
  }));

  $$('#usersTableBody [data-remove-user]').forEach(button => button.addEventListener('click', () => {
    const users = getUsers();
    const user = users.find(item => item.id === button.dataset.removeUser);
    if(!user || !window.confirm(`Remove ${user.name} from this workspace?`)) return;
    saveUsers(users.filter(item => item.id !== user.id));
    navigate('users');
  }));

  $('#executionProject')?.addEventListener('change', event => {
    activeExecutionProject = event.target.value;
    navigate('execution');
  });

  $('#startExecutionBtn')?.addEventListener('click', () => {
    const projects = activeExecutionProject === 'All Projects'
      ? getProjects().map(project => project.name)
      : [activeExecutionProject];
    const cases = TEST_CASES.filter(testCase => projects.includes(testCase.project));
    const store = getExecutionStore();
    projects.forEach(projectName => {
      const projectCases = cases.filter(testCase => testCase.project === projectName);
      if(!projectCases.length) return;
      store[projectName] = {
        statuses:Object.fromEntries(projectCases.map(testCase => [testCase.id, 'Pending'])),
        active:true,
        startedAt:new Date().toISOString()
      };
    });
    localStorage.setItem('testflow-executions', JSON.stringify(store));
    navigate('execution');
  });

  $('#finishExecutionBtn')?.addEventListener('click', () => {
    const projects = activeExecutionProject === 'All Projects'
      ? getProjects().map(project => project.name)
      : [activeExecutionProject];
    const store = getExecutionStore();
    projects.forEach(projectName => {
      if(store[projectName]){
        store[projectName].active = false;
        store[projectName].finishedAt = new Date().toISOString();
      }
    });
    localStorage.setItem('testflow-executions', JSON.stringify(store));
    navigate('execution');
  });

  $$('[data-exec-result]').forEach(button => button.addEventListener('click', () => {
    const testCase = TEST_CASES.find(item => item.id === button.dataset.testId);
    if(!testCase) return;
    const store = getExecutionStore();
    const projectState = store[testCase.project];
    if(!projectState?.active) return;
    projectState.statuses[testCase.id] = button.dataset.execResult;
    store[testCase.project] = projectState;
    localStorage.setItem('testflow-executions', JSON.stringify(store));
    navigate('execution');
  }));

  $('#projectSearch')?.addEventListener('input', event => {
    const query = event.target.value.trim().toLowerCase();
    const cards = $$('.project-card');
    let visibleCount = 0;
    cards.forEach(card => {
      const matches = card.dataset.projectSearch.includes(query);
      card.hidden = !matches;
      if(matches) visibleCount++;
    });
    $('#projectEmpty').hidden = visibleCount !== 0;
  });

  $$('.project-open').forEach(button => button.addEventListener('click', () => {
    activeProjectName = button.dataset.openProject;
    activeModuleName = null;
    navigate('projects');
  }));

  $('#backToProjects')?.addEventListener('click', () => {
    activeProjectName = null;
    activeModuleName = null;
    navigate('projects');
  });

  $('#createProjectForm')?.addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const name = formData.get('name').trim();
    const description = formData.get('description').trim() || 'New project workspace.';
    const feedback = $('#projectFormFeedback');
    const submitButton = form.querySelector('button[type="submit"]');
    const projects = getProjects();
    if(projects.some(project => project.name.toLowerCase() === name.toLowerCase())){
      feedback.textContent = 'A project with this name already exists.';
      return;
    }
    submitButton.disabled = true;
    feedback.textContent = '';
    try {
      const response = await fetch('/api/projects', {
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({name, description})
      });
      const result = await response.json();
      if(!response.ok) throw new Error(result.error || 'Could not create project.');

      projects.unshift({
        name:result.project.name,
        description:result.project.description || description,
        status:'Active',
        passed:0,
        total:0,
        modules:DEFAULT_PROJECT_MODULES[name] || ['Core Workflow','Integrations','Reporting']
      });
      saveProjects(projects);
      activeProjectName = name;
      activeModuleName = null;
      navigate('projects');
      closeModals();
      showToast('Project created successfully.');
    } catch(error) {
      feedback.textContent = error.message || 'Could not create project. Please try again.';
    } finally {
      submitButton.disabled = false;
    }
  });

  $('#createProjectModal')?.addEventListener('click', event => {
    if(event.target === event.currentTarget) closeModals();
  });

  $$('#content [data-close-modal]').forEach(button => button.addEventListener('click', closeModals));

  $('#addModuleForm')?.addEventListener('submit', event => {
    event.preventDefault();
    const form = event.currentTarget;
    const name = new FormData(form).get('name').trim();
    const projects = getProjects();
    const project = projects.find(item => item.name === activeProjectName);
    if(!project) return;
    project.modules = project.modules || [];
    if(project.modules.some(module => module.toLowerCase() === name.toLowerCase())){
      $('#moduleFeedback').textContent = 'This module already exists in the project.';
      return;
    }
    project.modules.push(name);
    saveProjects(projects);
    navigate('projects');
    showToast(`Module "${name}" added.`);
  });

  $$('[data-remove-module]').forEach(button => button.addEventListener('click', () => {
    const projects = getProjects();
    const project = projects.find(item => item.name === activeProjectName);
    if(!project) return;
    project.modules.splice(Number(button.dataset.removeModule), 1);
    saveProjects(projects);
    navigate('projects');
    showToast('Module removed.');
  }));

  $$('[data-open-module]').forEach(button => button.addEventListener('click', () => {
    activeModuleName = button.dataset.openModule;
    navigate('testcases');
  }));

  $('#clearModuleFilter')?.addEventListener('click', () => {
    activeModuleName = null;
    navigate('projects');
  });

  const reportBug = $('#reportBugBtn');
  if(reportBug) reportBug.addEventListener('click', () => openModal('#createBugModal'));

  $('#createBugForm')?.addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const submitButton = form.querySelector('button[type="submit"]');
    const feedback = $('#createBugFeedback');
    const data = Object.fromEntries(new FormData(form).entries());
    submitButton.disabled = true;
    feedback.textContent = '';
    try {
      const response = await fetch('/api/bugs', {
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify(data)
      });
      const result = await response.json();
      if(!response.ok) throw new Error(result.error || 'Could not report bug.');
      form.reset();
      closeModals();
      showToast(`Bug ${result.custom_id} reported successfully.`);
      navigate('bugs');
    } catch(error) {
      feedback.textContent = error.message;
      showToast(error.message || 'Could not report bug.', 'error');
    } finally {
      submitButton.disabled = false;
    }
  });

  const updateBug = $('#updateBugBtn');
  if(updateBug) updateBug.addEventListener('click', async () => {
    const modal = $('#bugDetailsModal');
    const selects = modal.querySelectorAll('.bug-detail-side select');
    const bugId = $('#bugDetailId').textContent.trim();
    const comment = modal.querySelector('.bug-detail-side textarea').value.trim();
    const payload = {
      status:selects[0].value,
      priority:selects[1].value,
      severity:selects[2].value,
      comment
    };

    updateBug.disabled = true;
    try {
      const response = await fetch(`/api/bugs/${encodeURIComponent(bugId)}`, {
        method:'PATCH',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify(payload)
      });
      const result = await response.json();
      if(!response.ok) throw new Error(result.error || 'Could not update bug.');
      closeModals();
      showToast(`${bugId} updated successfully.`);
      navigate('bugs');
    } catch(error) {
      console.error(error);
      showToast(error.message || 'Could not update bug.', 'error');
    } finally {
      updateBug.disabled = false;
    }
  });

  $$('[data-settings-form]').forEach(form => form.addEventListener('submit', event => {
    event.preventDefault();
    const formData = new FormData(form);
    const values = Object.fromEntries(formData.entries());
    form.querySelectorAll('input[type="checkbox"]').forEach(input => { values[input.name] = input.checked; });
    const settings = JSON.parse(localStorage.getItem('testflow-settings') || '{}');
    const category = form.dataset.settingsForm;
    if(category === 'password'){
      if(values.newPassword !== values.confirmPassword){
        form.querySelector('.settings-feedback').textContent = 'New passwords do not match.';
        return;
      }
      if(values.newPassword.length < 8){
        form.querySelector('.settings-feedback').textContent = 'Use at least 8 characters for your new password.';
        return;
      }
      form.reset();
      form.querySelector('.settings-feedback').textContent = 'Password updated for this demo session.';
      return;
    }
    settings[category] = values;
    localStorage.setItem('testflow-settings', JSON.stringify(settings));
    if(category === 'preferences') applyTheme(values.appearance || 'light');
    if(category === 'profile'){
      const name = values.name.trim();
      const role = values.role.trim();
      const initials = name.split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
      $('.sidebar-user .user-name').textContent = name;
      $('.sidebar-user .user-role').textContent = role;
      $('.user-pill > span').textContent = name;
      $$('.avatar').forEach(avatar => { avatar.textContent = initials; });
      $('.settings-avatar').textContent = initials;
    }
    form.querySelector('.settings-feedback').textContent = 'Changes saved.';
  }));

  $('#logoutBtn')?.addEventListener('click', recordLogout);
  $('#exportSettingsBtn')?.addEventListener('click', () => {
    const data = localStorage.getItem('testflow-settings') || '{}';
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([data], { type:'application/json' }));
    link.download = 'testflow-settings.json';
    link.click();
    URL.revokeObjectURL(link.href);
  });

  $$('[data-bug-id]').forEach(el => {
    el.addEventListener('click', () => {
      populateBugModal(el.dataset.bugId);
      openModal('#bugDetailsModal');
    });
  });

  $$('[data-delete-bug]').forEach(button => button.addEventListener('click', async () => {
    const bugId = button.dataset.deleteBug;
    if(!window.confirm(`Delete ${bugId}?`)) return;
    try {
      const response = await fetch(`/api/bugs/${encodeURIComponent(bugId)}`, {method:'DELETE'});
      const result = await response.json();
      if(!response.ok) throw new Error(result.error || 'Could not delete bug.');
      const index = BUGS.findIndex(bug => bug.id === bugId);
      if(index >= 0) BUGS.splice(index, 1);
      showToast(`${bugId} deleted successfully.`);
      navigate('bugs');
    } catch(error) {
      showToast(error.message || 'Could not delete bug.', 'error');
    }
  }));

  $$('[data-delete-test-case]').forEach(button => button.addEventListener('click', async () => {
    const testCaseId = button.dataset.deleteTestCase;
    if(!window.confirm(`Delete ${testCaseId}?`)) return;
    try {
      const response = await fetch(`/api/testcases/${encodeURIComponent(testCaseId)}`, {method:'DELETE'});
      const result = await response.json();
      if(!response.ok) throw new Error(result.error || 'Could not delete test case.');
      const index = TEST_CASES.findIndex(testCase => testCase.id === testCaseId);
      if(index >= 0) TEST_CASES.splice(index, 1);
      showToast(`${testCaseId} deleted successfully.`);
      navigate('testcases');
    } catch(error) {
      showToast(error.message || 'Could not delete test case.', 'error');
    }
  }));
}

function populateBugModal(bugId){
  const b = BUGS.find(x => x.id === bugId);
  if(!b) return;
  $('#bugDetailId').textContent = b.id;
  $('#bugDetailTitle').textContent = b.title;
  $('#bugMetaProject').textContent = b.project;
  $('#bugMetaReporter').textContent = b.reporter;
  $('#bugMetaAssignee').textContent = b.assignee;
  $('#bugMetaDate').textContent = b.date;
  $('#bugMetaDesc').textContent = b.desc;
  const pr = $('#bugMetaPriority'); pr.textContent = b.priority; pr.className = `chip priority-${b.priority.toLowerCase()}`;
  const sv = $('#bugMetaSeverity'); sv.textContent = b.severity; sv.className = `chip severity-${b.severity.toLowerCase()}`;
}

function openModal(sel){
  const modal = $(sel);
  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
}
function closeModals(){
  $$('.modal-overlay').forEach(modal => {
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
  });
}

// ---------- GLOBAL LISTENERS ----------

$('#dashboardBrand')?.addEventListener('click', event => {
  event.preventDefault();
  activeProjectName = null;
  activeModuleName = null;
  navigate('dashboard');
});

$$('.nav-item').forEach(btn => {
  btn.addEventListener('click', () => navigate(btn.dataset.view));
});

function recordLogout(){
  closeAccountDropdown();
  sessionStorage.removeItem('testflow-demo-auth');
  sessionStorage.setItem('testflow-logout-message', 'You have been logged out.');
  window.location.href = 'login.html';
}

$('#topLogoutBtn')?.addEventListener('click', recordLogout);

$('#notificationButton')?.addEventListener('click', () => {
  const button = $('#notificationButton');
  const dropdown = $('#notificationDropdown');
  const isOpen = button.getAttribute('aria-expanded') === 'true';
  if(isOpen){
    closeNotificationDropdown();
    return;
  }
  renderNotifications();
  dropdown.hidden = false;
  button.setAttribute('aria-expanded', 'true');
});

$('#markAllNotificationsRead')?.addEventListener('click', () => {
  const notifications = getNotifications().map(notification => ({...notification, read:true}));
  saveNotifications(notifications);
  renderNotifications();
});

$('#notificationSettingsLink')?.addEventListener('click', () => {
  closeNotificationDropdown();
  navigate('settings');
  $('#notification-settings')?.scrollIntoView({behavior:'smooth', block:'start'});
});

$('#notificationList')?.addEventListener('click', event => {
  const item = event.target.closest('[data-notification-id]');
  if(!item) return;
  const viewKey = item.dataset.notificationView;
  const notifications = getNotifications().map(notification => notification.id === item.dataset.notificationId
    ? {...notification, read:true}
    : notification);
  saveNotifications(notifications);
  renderNotifications();
  closeNotificationDropdown();
  navigate(viewKey);
});

function closeAccountDropdown(){
  const button = $('#accountMenuButton');
  const menu = $('#accountDropdown');
  if(!button || !menu) return;
  menu.hidden = true;
  button.setAttribute('aria-expanded', 'false');
}

$('#accountMenuButton')?.addEventListener('click', () => {
  const button = $('#accountMenuButton');
  const menu = $('#accountDropdown');
  const isOpen = button.getAttribute('aria-expanded') === 'true';
  button.setAttribute('aria-expanded', String(!isOpen));
  menu.hidden = isOpen;
});

document.addEventListener('click', event => {
  if(!event.target.closest('.account-menu')) closeAccountDropdown();
  if(!event.target.closest('.notification-menu')) closeNotificationDropdown();
});

$$('[data-close-modal]').forEach(btn => btn.addEventListener('click', closeModals));
$$('.modal-overlay').forEach(overlay => {
  overlay.addEventListener('click', e => { if(e.target === overlay) closeModals(); });
});
document.addEventListener('keydown', e => {
  if(e.key === 'Escape'){
    closeModals();
    closeAccountDropdown();
    closeNotificationDropdown();
  }
});

$('#menuToggle')?.addEventListener('click', () => {
  document.querySelector('.sidebar').classList.toggle('open');
});

// Add-step button in create-test-case modal
document.addEventListener('click', e => {
  if(e.target.id === 'addStepBtn'){
    const body = $('#stepsBody');
    const n = body.children.length + 1;
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${n}</td><td><input placeholder="Step description"></td><td><input placeholder="Expected result"></td><td><button class="icon-btn tiny" data-del-step>✕</button></td>`;
    body.appendChild(tr);
  }
  if(e.target.closest('[data-del-step]')){
    e.target.closest('tr').remove();
    $$('#stepsBody tr').forEach((tr,i) => tr.children[0].textContent = i+1);
  }
});

// ---------- INIT ----------
async function refreshApiData(){
  try {
    const [projectsResponse, testCasesResponse, bugsResponse, usersResponse] = await Promise.all([
      fetch('/api/projects'),
      fetch('/api/testcases'),
      fetch('/api/bugs'),
      fetch('/api/users')
    ]);
    if(projectsResponse.ok){
      const result = await projectsResponse.json();
      const apiProjects = result.projects || [];
      if(apiProjects.length){
        localStorage.setItem('testflow-api-projects', JSON.stringify(apiProjects));
      }
    }
    if(testCasesResponse.ok){
      const rows = await testCasesResponse.json();
      if(Array.isArray(rows)){
        TEST_CASES.splice(0, TEST_CASES.length, ...rows.map(row => ({
          id:row.custom_id,
          title:row.title,
          project:row.project,
          module:row.module,
          priority:row.priority,
          status:row.status,
          by:row.created_by
        })));
        const projectCounts = new Map();
        TEST_CASES.forEach(testCase => {
          const counts = projectCounts.get(testCase.project) || {passed:0,total:0};
          counts.total += 1;
          if(testCase.status === 'Passed') counts.passed += 1;
          projectCounts.set(testCase.project, counts);
        });
        PROJECTS.splice(0, PROJECTS.length, ...[...projectCounts.entries()].map(([name, counts]) => ({
          name,
          passed:counts.passed,
          total:counts.total
        })).sort((a,b) => b.passed - a.passed).slice(0,5));
      }
    }
    if(bugsResponse.ok){
      const rows = await bugsResponse.json();
      if(Array.isArray(rows)){
        BUGS.splice(0, BUGS.length, ...rows.map(row => ({
          id:row.custom_id,
          title:row.title,
          project:row.project,
          severity:row.severity,
          priority:row.priority,
          status:row.status,
          assignee:row.assignee,
          reporter:row.reporter,
          date:row.created_at ? new Date(row.created_at).toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'}) : '',
          desc:row.description || '',
          steps:[],
          actual:row.actual_result || '',
          expected:row.expected_result || ''
        })));
      }
    }
    SUMMARY.totalTestCases = TEST_CASES.length;
    SUMMARY.passed = TEST_CASES.filter(testCase => testCase.status === 'Passed').length;
    SUMMARY.failed = TEST_CASES.filter(testCase => testCase.status === 'Failed').length;
    SUMMARY.blocked = TEST_CASES.filter(testCase => testCase.status === 'Blocked').length;
    SUMMARY.pending = TEST_CASES.filter(testCase => testCase.status === 'Pending').length;
    SUMMARY.totalBugs = BUGS.length;
    SUMMARY.bugsOpen = BUGS.filter(bug => bug.status === 'Open' || bug.status === 'In Progress').length;
    SUMMARY.bugsFixed = BUGS.filter(bug => bug.status === 'Fixed').length;
    SUMMARY.bugsClosed = BUGS.filter(bug => bug.status === 'Closed').length;
    SUMMARY.severity = {
      critical:BUGS.filter(bug => bug.severity === 'Critical').length,
      major:BUGS.filter(bug => bug.severity === 'Major').length,
      minor:BUGS.filter(bug => bug.severity === 'Minor').length,
      trivial:BUGS.filter(bug => bug.severity === 'Trivial').length
    };
    if(usersResponse.ok){
      const result = await usersResponse.json();
      if(Array.isArray(result.users)){
        localStorage.setItem('testflow-users', JSON.stringify(result.users.map((user, index) => ({
          id:`user-${user.user_id || index + 1}`,
          name:user.name,
          email:user.email,
          role:user.role,
          status:'Active',
          total:0,
          passed:0
        }))));
      }
    }
  } catch(error) {
    console.warn('API synchronization is unavailable; using local demo data.', error);
  }
  navigate(document.querySelector('.nav-item.active')?.dataset.view || 'dashboard');
}

applyTheme(getSavedSettings().preferences?.appearance || 'light');
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
  if(getSavedSettings().preferences?.appearance === 'system') applyTheme('system');
});
const sessionUser = JSON.parse(sessionStorage.getItem('testflow-session') || 'null');
if(sessionUser){
  const name = sessionUser.name || 'Aarthvi Gupta';
  const role = sessionUser.role || 'QA Engineer';
  const initials = name.split(/\s+/).slice(0,2).map(part => part[0]).join('').toUpperCase();
  document.querySelectorAll('.sidebar-user .user-name').forEach(el => el.textContent = name);
  document.querySelectorAll('.sidebar-user .user-role').forEach(el => el.textContent = role);
  document.querySelectorAll('.user-pill > span').forEach(el => el.textContent = name);
  document.querySelectorAll('.avatar').forEach(el => el.textContent = initials);
}
renderNotifications();
refreshApiData();
