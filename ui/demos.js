const groups = {
  tabletop: label('Tabletop', '桌面操作'),
  mobile: label('Mobile', '移动操作'),
  autobio: 'AutoBio',
  fluid: label('Fluid', '流体'),
  cloth: label('Cloth', '柔性体'),
};
const byId = id => document.getElementById(id);
const pad = n => String(n).padStart(2, '0');
const clock = t => Math.floor(t / 60) + ':' + pad(Math.floor(t % 60));
const gallery = document.querySelector('.gallery');
const coverage = [...document.querySelectorAll('#renderer option')].map(option => {
  const count = tasks.filter(task => recordingSeconds(task, option.value)).length;
  return option.textContent + ' ' + count + '/' + tasks.length;
});
document.querySelector('.availability').textContent = label('Task coverage · ', '录像覆盖任务数 · ') + coverage.join(' · ');
const modal = document.querySelector('dialog');
const stage = document.querySelector('.stage');
const cinema = document.querySelector('.cinema');
const player = cinema.querySelector('video');
const preview = byId('preview-play');
const renderer = byId('renderer');
renderer.setAttribute('aria-label', label('Renderer', '渲染器'));
const physicsDemos = byId('physics-demos');
physicsDemos.setAttribute('aria-label', label('Physics examples', '物理仿真示例'));
let featured;
let resumePreview = false;
const progress = document.querySelector('.progress');
const timeline = byId('timeline');
let selection = tasks;
let galleryRun = 1;
let playlist = tasks;
let current;
let measured = false;
let comparing = false;
let run = 1;
const runPicker = byId('runs');
runPicker.setAttribute('aria-label', label('Expert runs', '专家回合'));
let speed = 1;

const filters = byId('filters');
for (const [key, name] of Object.entries({ all: label('All', '全部'), ...groups })) {
  const filter = document.createElement('button');
  filter.type = 'button';
  filter.textContent = name;
  filter.setAttribute('aria-pressed', key === 'all');
  filter.onclick = () => {
    for (const button of filters.children) button.setAttribute('aria-pressed', button === filter);
    selection = key === 'all' ? tasks : tasks.filter(task => task.group === key);
    for (const [index, task] of tasks.entries()) gallery.children[index].hidden = !selection.includes(task);
  };
  filters.append(filter);
}

tasks.forEach((task, index) => {
  const card = document.createElement('button');
  card.className = 'card';
  card.type = 'button';
  card.setAttribute('aria-haspopup', 'dialog');
  card.innerHTML = `
    <span class="poster">
      <img src="media/${task.id}.jpg" alt="" loading="${index < 5 ? 'eager' : 'lazy'}">
      <canvas width="320" height="240" aria-hidden="true"></canvas>
      <span class="play-icon" aria-hidden="true"></span>
    </span>
    <span class="caption">
      <strong>${task[lang]}</strong>
      <span class="duration">${clock(task.seconds)}</span>
    </span>
    <span class="card-physics">${physicsByGroup[task.group]} · ${task.runs}${label(' runs', ' 回合')}</span>`;
  card.onclick = () => {
    playlist = selection;
    openTask(playlist.indexOf(task), false, 'isaac_rtx', galleryRun);
  };
  gallery.append(card);
});

// The source mosaic is [head, left wrist] over [right wrist, third person].
const cameras = [
  ['third', 'Third person', '第三视角'],
  ['head', 'Head', '头部'],
  ['left', 'Left wrist', '左腕'],
  ['right', 'Right wrist', '右腕'],
  ['all', 'All views', '四宫格'],
];
for (const [view, en, cn] of cameras) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label(en, cn);
  button.onclick = () => {
    player.dataset.view = view;
    byId('camera-note').textContent = view === 'all'
      ? label('Three policy cameras and one observer view.', '三路策略相机和一路旁观视角。')
      : view === 'third'
        ? label('Third person is for viewing only.', '第三视角仅供观看。')
        : label('This view is a policy input.', '此视角是策略输入之一。');
    for (const item of byId('views').children) item.setAttribute('aria-pressed', item === button);
  };
  byId('views').append(button);
}
byId('views').firstElementChild.click();

function play() {
  player.play().catch(() => {
    if (player.error) byId('unavailable').hidden = false;
  });
}

function seekToMoment(point, button) {
  player.pause();
  // Seek just past the presentation timestamp to avoid landing on the preceding frame.
  player.currentTime = point.time + 0.001;
  byId('explain').textContent = point.note[lang];
  for (const item of byId('moments').children) item.setAttribute('aria-pressed', item === button);
}

function showMoments(points) {
  const list = byId('moments');
  list.replaceChildren();
  byId('explain').textContent = '';
  byId('checkpoints').hidden = !points;
  for (const point of points || []) {
    const button = document.createElement('button');
    button.type = 'button';
    const value = point.ml === undefined ? label('Passed', '通过') : point.ml.toFixed(1) + ' mL';
    button.innerHTML = `<span>${point[lang]}</span><b>${value}</b>`;
    button.setAttribute('aria-pressed', 'false');
    button.onclick = () => seekToMoment(point, button);
    list.append(button);
  }
}

function clearMoment() {
  byId('explain').textContent = '';
  const button = byId('moments').querySelector('[aria-pressed="true"]');
  if (button) button.setAttribute('aria-pressed', 'false');
}

byId('inspect').onclick = () => {
  playlist = tasks;
  openTask(playlist.indexOf(current), true);
};
byId('switch-run').onclick = () => openTask(playlist.indexOf(current), !measured);
player.addEventListener('playing', () => {
  if (!player.paused) clearMoment();
});

function showRuns(task) {
  runPicker.hidden = comparing || measured || renderer.value !== 'isaac_rtx';
  runPicker.replaceChildren();
  if (runPicker.hidden) return;
  for (let number = 1; number <= task.runs; number++) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label('Run ', '回合 ') + pad(number);
    button.setAttribute('aria-pressed', number === run);
    button.onclick = () => {
      if (number !== run) {
        loadTask(task, false, number);
        runPicker.children[run - 1].focus({ preventScroll: true });
      }
      play();
    };
    runPicker.append(button);
  }
}

function recordingPhysics(task, mode) {
  const physics = physicsByGroup[task.group];
  if (mode !== 'lambdasim') return physics;
  return task.lambdaReplay ? physics + label(' · Trajectory replay', ' · 轨迹回放') : 'LambdaSim';
}

function loadTask(task, inspect = false, number = 1) {
  current = task;
  const group = comparing && task.comparison;
  if (group && !group.modes.includes(renderer.value)) renderer.value = 'isaac_rtx';
  run = group && renderer.value === 'isaac_rtx' ? group.run : number;
  for (const option of renderer.options) option.disabled = group ? !group.modes.includes(option.value) : !recordingSeconds(task, option.value);
  if (inspect || !recordingSeconds(task, renderer.value)) renderer.value = 'isaac_rtx';
  const standard = renderer.value === 'isaac_rtx';
  const hasAlternative = [...renderer.options].some(o => o.value !== 'isaac_rtx' && !o.disabled);
  renderer.disabled = renderer.parentElement.hidden = !hasAlternative;
  byId('fixed-renderer').hidden = hasAlternative;
  measured = inspect;
  showRuns(task);
  const canInspect = !comparing && standard && task.measuredFile;
  byId('inspect').hidden = byId('switch-run').hidden = !canInspect;
  byId('switch-run').textContent = measured
    ? label('← Back to featured demo', '← 返回推荐演示')
    : label('Inspect measured run →', '查看实测回合 →');
  showMoments(measured ? task.checkpoints : null);
  byId('family').textContent = groups[task.group];
  byId('backend').textContent = byId('feature-physics').textContent = recordingPhysics(task, renderer.value);
  byId('task-goal').textContent = task.goal[lang];
  byId('inputs').textContent = task.group === 'mobile'
    ? label('Head and wrist RGB images, arm and gripper joints, plus base pose and velocity.',
            '头部与双腕 RGB 图像、双臂与夹爪关节状态，以及底盘位姿和速度。')
    : label('Head and wrist RGB images, plus arm and gripper joint states.',
            '头部与双腕 RGB 图像，以及双臂与夹爪的关节状态。');
  if (standard) stage.style.backgroundImage = 'url(media/' + task.id + '.jpg)';
  byId('feature-name').textContent = task[lang];
  byId('watch').setAttribute('aria-label', label('Expand ', '展开播放 · ') + task[lang]);
  byId('movie-title').textContent = task[lang];
  byId('unavailable').hidden = true;
  timeline.value = 0;
  progress.style.transform = 'scaleX(0)';
  byId('time').textContent = run === 1 ? '0:00 / ' + clock(recordingSeconds(task, renderer.value)) : '0:00';
  player.classList.remove('ready');
  if (measured) player.preload = 'auto';
  if (measured) player.src = 'media/' + task.measuredFile;
  else if (!standard) player.src = 'media/' + renderer.value + '/' + task.id + '.mp4';
  else if (run > 1) player.src = 'media/runs/' + task.id + '-' + run + '.mp4';
  else player.src = 'media/' + task.id + '.mp4';
  player.defaultPlaybackRate = speed;
  player.playbackRate = speed;
  updatePlay();
}

// Renderer recordings are independent runs and can have different durations.
renderer.onchange = () => {
  const paused = player.paused;
  player.preload = 'auto';
  loadTask(current, false, renderer.value === 'isaac_rtx' ? current.comparison.run : 1);
  if (!paused) play();
};

// One video element moves between the overview and the multi-camera viewer.
function openTask(index, inspect = false, engine = renderer.value, number = 1) {
  if (!modal.open) resumePreview = !player.paused;
  const task = playlist.at(index % playlist.length);
  if (task !== current || inspect !== measured || renderer.value !== engine || comparing || number !== run) {
    renderer.value = engine;
    loadTask(task, inspect, number);
  }
  byId('position').textContent = pad(playlist.indexOf(task) + 1) + ' / ' + pad(playlist.length);
  byId('prev').disabled = byId('next').disabled = playlist.length === 1;
  if (!modal.open) {
    modal.prepend(cinema);
    modal.showModal();
    modal.scrollTop = 0;
  }
  if (inspect) player.pause();
  else play();
}
byId('watch').onclick = () => {
  playlist = tasks;
  openTask(playlist.indexOf(current));
};

function updateTime() {
  if (!player.duration) return;
  const fraction = player.currentTime / player.duration;
  timeline.value = fraction * 1000;
  progress.style.transform = 'scaleX(' + fraction + ')';
  byId('time').textContent = clock(player.currentTime) + ' / ' + clock(Math.round(player.duration));
}

function updatePlay() {
  const text = player.paused ? label('Play', '播放') : label('Pause', '暂停');
  byId('play').textContent = text;
  preview.setAttribute('aria-label', text);
  preview.classList.toggle('paused', player.paused);
}

timeline.oninput = () => {
  clearMoment();
  if (player.duration) player.currentTime = timeline.value * player.duration / 1000;
};
player.onloadeddata = () => player.classList.add('ready');
player.ontimeupdate = updateTime;
player.onloadedmetadata = () => {
  updateTime();
  if (measured) byId('moments').children[1].click();
};
player.onplay = player.onpause = updatePlay;
player.onerror = () => { byId('unavailable').hidden = false; };
preview.onclick = player.onclick = byId('play').onclick = () => player.paused ? play() : player.pause();
byId('prev').onclick = () => openTask(playlist.indexOf(current) - 1);
byId('next').onclick = () => openTask(playlist.indexOf(current) + 1);
byId('speed').onclick = () => {
  speed = speed === 4 ? 0.5 : speed * 2;
  player.playbackRate = speed;
  byId('speed').textContent = speed + '×';
};
function showDemo(task) {
  featured = task;
  byId('example-goal').textContent = task.goal[lang];
  for (const button of physicsDemos.children) {
    button.setAttribute('aria-pressed', button.dataset.demo === task.id);
  }
  loadTask(task);
}
for (const button of physicsDemos.children) {
  button.onclick = () => {
    showDemo(tasks.find(task => task.id === button.dataset.demo));
    play();
  };
}
showDemo(tasks.find(task => task.id === stage.dataset.task));
// Load the featured clip only once the reader reaches its section.
if (!matchMedia('(prefers-reduced-motion: reduce)').matches && !navigator.connection?.saveData) {
  let autoPlay = true;
  new IntersectionObserver(([entry]) => {
    if (modal.open) return;
    if (entry.intersectionRatio >= .3 && autoPlay && !document.body.classList.contains('still')) play();
    if (entry.intersectionRatio < .3 && !player.paused) player.pause();
  }, { threshold: .3 }).observe(stage);
  preview.addEventListener('click', () => { autoPlay = false; });
}

const full = byId('full');
function setExpanded(active) {
  modal.classList.toggle('expanded', active);
  full.setAttribute('aria-label', active ? label('Exit fullscreen', '退出全屏') : label('Fullscreen', '全屏'));
}

full.onclick = async () => {
  if (document.fullscreenElement) return document.exitFullscreen();
  if (modal.classList.contains('expanded')) return setExpanded(false);
  if (!document.fullscreenEnabled) return setExpanded(true);
  try {
    await cinema.requestFullscreen();
  } catch {
    // An embedded browser may only allow a window-sized player.
    setExpanded(true);
  }
};
document.onfullscreenchange = () => setExpanded(Boolean(document.fullscreenElement));
modal.oncancel = event => {
  if (modal.classList.contains('expanded')) {
    event.preventDefault();
    setExpanded(false);
  }
};
byId('close').onclick = () => modal.close();
modal.onclick = event => { if (event.target === modal) modal.close(); };
modal.onclose = () => {
  if (document.fullscreenElement) document.exitFullscreen();
  setExpanded(false);
  player.pause();
  stage.prepend(cinema);
  byId('views').firstElementChild.click();
  const wasComparing = comparing;
  comparing = false;
  if (wasComparing || measured || run > 1 || current !== featured || renderer.value !== 'isaac_rtx') {
    renderer.value = 'isaac_rtx';
    loadTask(featured);
  }
  if (resumePreview && !document.body.classList.contains('still')) play();
};
modal.onkeydown = event => {
  if (event.target === timeline || event.target === renderer) return;
  if (event.key === 'ArrowLeft') byId('prev').click();
  if (event.key === 'ArrowRight') byId('next').click();
};
if (zh) {
  for (const [id, value] of Object.entries({
    prev: '上一个任务', next: '下一个任务', full: '全屏', close: '关闭',
    timeline: '播放进度', views: '相机视角', speed: '播放速度',
  })) byId(id).setAttribute('aria-label', value);
} else {
  byId('speed').setAttribute('aria-label', 'Playback speed');
}

// One active layer or engine at a time. Details follow the order in the diagram.
function connectDiagram(selector, detailId) {
  const buttons = document.querySelectorAll(selector);
  const detail = byId(detailId);
  const panels = [...detail.children];
  buttons.forEach((button, index) => {
    button.onclick = () => {
      buttons.forEach(item => item.setAttribute('aria-pressed', item === button));
      panels.forEach((panel, i) => { panel.hidden = i !== index; });
      if (matchMedia('(max-width: 940px)').matches) {
        const target = detail.closest('.case-study') || detail;
        target.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      }
    };
  });
}
connectDiagram('[data-layer]', 'layer-detail');
connectDiagram('[data-engine]', 'engine-detail');
for (const path of document.querySelectorAll('.traces path')) {
  const pulse = path.cloneNode();
  pulse.classList.add('pulse');
  path.after(pulse);
}

// All three layers are outputs from one third-person camera capture.
byId('engine-guide').href = docs + 'engine/';
const layers = byId('scene-layers');
const sceneImage = byId('scene-image');
const descriptions = [
  label('Robot and laptop at a wooden table', '机器人和木桌上的笔记本电脑'),
  label('Reconstructed room with shelves and chairs', '3DGS 重建的房间，可以看到书架和座椅'),
  label('Robot facing the laptop in the reconstructed room', '合成画面中，机器人面对房间里的笔记本电脑'),
];
function showLayer(button, index) {
  for (const item of layers.children) item.setAttribute('aria-pressed', item === button);
  sceneImage.src = button.querySelector('img').src;
  sceneImage.alt = descriptions[index];
}
for (const [index, button] of [...layers.children].entries()) {
  button.onclick = () => showLayer(button, index);
  if (button.getAttribute('aria-pressed') === 'true') sceneImage.alt = descriptions[index];
}
function replayExample(id, view, engine, compare = false) {
  comparing = compare;
  playlist = compare ? tasks.filter(t => t.comparison) : tasks;
  byId('views').children[cameras.findIndex(camera => camera[0] === view)].click();
  openTask(playlist.findIndex(task => task.id === id), false, engine);
}
for (const button of document.querySelectorAll('[data-example]')) {
  const { example, view, renderer } = button.dataset;
  button.onclick = () => replayExample(example, view || 'third', renderer);
}

// A batch produces one three-camera observation set per environment.
function batchMetrics({ envs, ms, mib }) {
  return { sets: envs * 1000 / ms, gib: mib / 1024 };
}

const scaleButtons = document.querySelectorAll('.scale-picker button');
const scales = [...byId('task-performance').querySelectorAll('tbody tr')];
const maxEnvs = Math.max(...scales.map(row => row.dataset.envs));
for (const row of scales) {
  const { sets, gib } = batchMetrics(row.dataset);
  const { envs } = row.dataset;
  row.style.setProperty('--scale', 100 * envs / maxEnvs + '%');
  row.innerHTML = `<th scope="row"><span>${envs}<i aria-hidden="true"></i></span></th>
    <td>${sets.toFixed(2)}</td><td>${gib.toFixed(2)}</td>`;
}
for (const button of scaleButtons) {
  const group = byId(button.getAttribute('aria-controls'));
  button.querySelector('b').textContent = Math.max(...Array.from(group.rows, row => row.dataset.envs));
  button.onclick = () => {
    for (const tab of scaleButtons) {
      tab.setAttribute('aria-pressed', tab === button);
      byId(tab.getAttribute('aria-controls')).hidden = tab !== button;
    }
  };
}
