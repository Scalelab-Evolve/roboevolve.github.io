const table = document.querySelector('.ledger table');
const filters = document.querySelectorAll('.score-tools button');
const columns = table.querySelectorAll('button[data-sort]');
const byId = id => document.getElementById(id);
const tasksById = new Map(tasks.map(task => [task.id, task]));
const taskName = row => label(row.name, tasksById.get(row.id).zh);
const groups = {
  tabletop: label('Tabletop', '桌面操作'),
  mobile: label('Mobile', '移动操作'),
  autobio: 'AutoBio',
  fluid: label('Fluid', '流体'),
  cloth: label('Cloth', '柔性体'),
};
const paired = averageRates(pairedScores);
const complete = averageRates(scores);
const largest = rankScores(pairedScores, 'gain', false)[0];
const improved = pairedScores.filter(row => gain(row) > 0).length;
const peaks = scores.filter(row => Number.isFinite(row.peak)).length;
const signed = (value, digits) => (value > 0 ? '+' : '') + value.toFixed(digits);
table.setAttribute('aria-label', label('Task success rates', '任务成功率'));
filters[0].parentElement.setAttribute('aria-label', label('Tasks', '任务范围'));
byId('protocol').href = docs + 'reports/';
const wins = improved === paired.count ? `all ${paired.count}` : `${improved} of ${paired.count}`;
const comparison = improved === paired.count
  ? `在 ${paired.count} 项可对比任务中，在线 RL 的成功率均高于 SFT。`
  : `在 ${paired.count} 项可对比任务中，有 ${improved} 项的在线 RL 成功率高于 SFT。`;
byId('finding').textContent = label(
  `Online RL improved success on ${wins} matched tasks. ${taskName(largest)} gained the most, rising from ${largest.sft}% to ${largest.ode}%.`,
  `${comparison}「${taskName(largest)}」提升最大，从 ${largest.sft}% 升至 ${largest.ode}%。`,
);
byId('coverage').textContent = label(
  `Mean success across ${paired.count} matched tasks`, `${paired.count} 项可对比任务的平均成功率`,
);
document.querySelectorAll('.means div').forEach((item, index) => {
  const rate = [paired.sft, paired.ode][index];
  item.querySelector('b').textContent = rate.toFixed(2) + '%';
  item.querySelector('i').style.setProperty('--rate', rate + '%');
});
byId('mean-gain').textContent = signed(gain(paired), 2);
byId('averaging').textContent = label(
  `SFT covers ${scores.length} tasks, ODE evaluation ${paired.count}, and training peaks ${peaks}. Each task has equal weight. The comparison uses only tasks with both evaluation scores. A mean is shown only when the entire group has results.`,
  `SFT 覆盖 ${scores.length} 项任务，ODE 评测覆盖 ${paired.count} 项，训练峰值覆盖 ${peaks} 项。每项任务权重相同。比较提升时只取两种评测都有结果的任务。只有整组数据齐全时才显示该列均值。`,
);

function addRates(row, rates, mean = false) {
  const plot = row.insertCell();
  plot.className = 'range';
  plot.setAttribute('aria-hidden', 'true');
  const line = document.createElement('i');
  line.style.setProperty('--sft', rates.sft + '%');
  if (Number.isFinite(rates.ode)) line.style.setProperty('--ode', rates.ode + '%');
  else line.className = 'baseline';
  plot.append(line);
  const values = { sft: rates.sft, ode: rates.ode, gain: gain(rates), peak: rates.peak };
  for (const [key, value] of Object.entries(values)) {
    const cell = row.insertCell();
    if (!Number.isFinite(value)) {
      cell.className = 'missing';
      cell.textContent = value === 'pending' ? label('Pending', '待补充') : '—';
    } else if (key === 'gain') {
      cell.textContent = signed(value, mean ? 2 : 0);
    } else {
      cell.textContent = value.toFixed(mean || key === 'peak' ? 2 : 0) + '%';
    }
  }
}

function addTask(score) {
  const task = tasksById.get(score.id);
  const body = table.tBodies[0];
  const row = body.insertRow();
  const title = document.createElement('th');
  title.scope = 'row';
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = taskName(score);
  const group = document.createElement('small');
  group.textContent = groups[task.group];
  button.append(group);
  title.append(button);
  row.append(title);
  addRates(row, score);

  const detail = body.insertRow();
  detail.className = 'criterion';
  detail.id = 'goal-' + task.id.replaceAll('_', '-');
  detail.hidden = true;
  const cell = detail.insertCell();
  cell.colSpan = table.rows[0].cells.length;
  const demo = document.createElement('a');
  demo.href = localLink('index.html') + '&demo=' + task.id.replaceAll('_', '-') + '#cameras';
  demo.textContent = label('Expert demo', '专家示范') + ' ↗';
  cell.append(task.goal[lang], ' ', demo);
  button.setAttribute('aria-controls', detail.id);
  button.setAttribute('aria-expanded', 'false');
  button.onclick = () => {
    detail.hidden = !detail.hidden;
    button.setAttribute('aria-expanded', String(!detail.hidden));
  };
}

function addMean(rates) {
  const row = table.tFoot.insertRow();
  const title = document.createElement('th');
  title.scope = 'row';
  title.textContent = label(`Average (${rates.count} tasks)`, `平均（${rates.count} 项）`);
  row.append(title);
  addRates(row, rates, true);
}

let selection = scores;
let sortKey;
let ascending = false;

function drawScores() {
  table.tBodies[0].replaceChildren();
  table.tFoot.replaceChildren();
  const rows = sortKey ? rankScores(selection, sortKey, ascending) : selection;
  rows.forEach(addTask);
  addMean(paired);
  if (selection === scores) addMean(complete);
}

filters.forEach((button, index) => {
  const rows = index === 0 ? scores : pairedScores;
  button.querySelector('small').textContent = rows.length;
  button.onclick = () => {
    selection = rows;
    for (const tab of filters) tab.setAttribute('aria-pressed', String(tab === button));
    drawScores();
  };
});
for (const button of columns) {
  button.onclick = () => {
    ascending = sortKey === button.dataset.sort && !ascending;
    sortKey = button.dataset.sort;
    for (const column of columns) column.parentElement.removeAttribute('aria-sort');
    button.parentElement.setAttribute('aria-sort', ascending ? 'ascending' : 'descending');
    drawScores();
  };
}
drawScores();
