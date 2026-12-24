const groups = {
  cloth: label('Cloth', '柔性体'),
  fluid: label('Fluid', '流体'),
  mobile: label('Mobile', '移动操作'),
  tabletop: label('Tabletop', '桌面操作'),
  autobio: 'AutoBio',
};
const byId = id => document.getElementById(id);
const pad = n => String(n).padStart(2, '0');
const clock = t => Math.floor(t / 60) + ':' + pad(Math.floor(t % 60));
const gallery = document.querySelector('.gallery');
const modal = document.querySelector('dialog');
const player = document.querySelector('video');
const timeline = byId('timeline');
let current = 0;
let speed = 1;

tasks.forEach((task, index) => {
  const card = document.createElement('button');
  card.className = 'card ' + task.group;
  card.type = 'button';
  card.setAttribute('aria-haspopup', 'dialog');
  card.innerHTML = `
    <span class="poster">
      <img src="media/${task.id}.jpg" alt="" loading="${index < 3 ? 'eager' : 'lazy'}">
      <span class="tag">${groups[task.group]}</span>
      <span class="play-icon" aria-hidden="true"></span>
    </span>
    <span class="caption">
      <strong>${task[lang]}</strong>
      <span class="duration">${clock(task.seconds)}</span>
    </span>`;
  card.onclick = () => openTask(index);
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

function openTask(index) {
  current = (index + tasks.length) % tasks.length;
  const task = tasks[current];
  byId('position').textContent = pad(current + 1) + ' / ' + tasks.length;
  byId('movie-title').textContent = task[lang];
  byId('unavailable').hidden = true;
  timeline.value = 0;
  byId('time').textContent = '0:00 / ' + clock(task.seconds);
  player.src = 'media/' + task.id + '.mp4';
  player.defaultPlaybackRate = speed;
  player.playbackRate = speed;
  if (!modal.open) modal.showModal();
  play();
}

function updateTime() {
  if (!player.duration) return;
  timeline.value = player.currentTime / player.duration * 1000;
  byId('time').textContent = clock(player.currentTime) + ' / ' + clock(Math.round(player.duration));
}

function updatePlay() {
  byId('play').textContent = player.paused ? label('Play', '播放') : label('Pause', '暂停');
}

timeline.oninput = () => {
  if (player.duration) player.currentTime = timeline.value * player.duration / 1000;
};
player.onloadedmetadata = player.ontimeupdate = updateTime;
player.onplay = player.onpause = updatePlay;
player.onerror = () => { byId('unavailable').hidden = false; };
player.onclick = byId('play').onclick = () => player.paused ? play() : player.pause();
byId('prev').onclick = () => openTask(current - 1);
byId('next').onclick = () => openTask(current + 1);
byId('speed').onclick = () => {
  speed = speed === 4 ? 0.5 : speed * 2;
  player.playbackRate = speed;
  byId('speed').textContent = speed + '×';
};
updatePlay();

const cinema = document.querySelector('.cinema');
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
  player.removeAttribute('src');
  player.load();
};
modal.onkeydown = event => {
  if (event.target === timeline) return;
  if (event.key === 'ArrowLeft') openTask(current - 1);
  if (event.key === 'ArrowRight') openTask(current + 1);
};
if (zh) {
  for (const [id, value] of Object.entries({
    prev: '上一个任务', next: '下一个任务', full: '全屏', close: '关闭',
    timeline: '播放进度', views: '相机视角', speed: '播放速度',
  })) byId(id).setAttribute('aria-label', value);
} else {
  byId('speed').setAttribute('aria-label', 'Playback speed');
}
