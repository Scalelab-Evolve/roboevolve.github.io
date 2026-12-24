const table = document.querySelector('table');
table.setAttribute('aria-label', label('Single-task success rates', '单任务抽测成功率'));
const rate = entry => entry.successes / entry.trials;
for (const entry of [...scores].sort((a, b) => rate(b) - rate(a))) {
  const row = table.tBodies[0].insertRow();
  const policy = document.createElement('th');
  policy.scope = 'row';
  policy.textContent = entry.policy;
  row.append(policy);
  row.insertCell().textContent = label('Flip a switch', '拨动开关');
  row.insertCell().textContent = entry.successes + ' / ' + entry.trials;
  row.insertCell().textContent = (100 * rate(entry)).toFixed(2) + '%';
}
