// Each recording is a synchronized four-camera mosaic. Trajectory replays are marked individually.
(() => {
  const base = 'media/scenes/';
  const row = byId('camera-row');
  const picker = byId('take-picker');
  const source = byId('camera-source');
  const viewPicker = byId('compare-view');
  const cameraViews = ['head', 'left', 'right', 'third'];
  const sources = [...source.querySelectorAll('[data-source]')];
  const sample = (t, mode) => base + 'samples/' + (mode === 'isaac_rtx' ? '' : mode + '-') + t.id;
  const options = new URLSearchParams(location.search);
  const slug = t => t.id.replaceAll('_', '-');
  const matched = t => base + 'comparison/' + t.id;
  let task = tasks.find(t => slug(t) === options.get('demo')) || tasks.find(t => t.id === 'open_laptop');
  let engine = sources.find(b => b.dataset.source === options.get('render'))?.dataset.source || 'isaac_rtx';
  const pose = (item, mode) => base + 'poses/' + item.id + '-' + mode + '.webp';
  const modesFor = item => fixed ? item.comparison.poses : item.comparison.modes;
  const compareLink = location.hash === '#compare-renders' || (location.hash === '#cameras' && !options.has('render'));
  let fixed = options.has('format') ? options.get('format') === 'pose' : compareLink;
  const labelView = view => {
    const [, en, cn] = cameras.find(camera => camera[0] === view);
    return label(en, cn);
  };
  viewPicker.setAttribute('aria-label', label('Camera for comparison', '对比机位'));
  let activeView;
  function setView(view) {
    activeView = view;
    for (const button of viewPicker.children) button.setAttribute('aria-pressed', button.dataset.view === view);
  }
  // An external view keeps the work surface and mobile targets in frame.
  const thumbnail = id => ['pour_drink', 'put_bottles_dustbin_mobile', 'place_pizza_oven_mobile'].includes(id) ? 'third' : 'all';
  let preferredView = cameraViews.find(view => view === options.get('view'));

  function drawPoses() {
    const compare = engine === 'compare';
    const modes = compare ? modesFor(task) : cameraViews.map(() => engine);
    row.replaceChildren();
    modes.forEach((mode, i) => {
      const view = compare ? activeView : cameraViews[i];
      const name = sources.find(b => b.dataset.source === mode).textContent;
      const button = document.createElement('button');
      button.innerHTML = `<span class="pose-frame" data-view="${view}"><img src="${pose(task, mode)}" alt=""></span>
        <span>${compare ? name : labelView(view)} <i aria-hidden="true">↗</i></span>`;
      bind(button, 'poses', [task[lang], name, labelView(view)].join(' · '));
      row.append(button);
    });
  }

  function tile(text, mode, view) {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-haspopup', 'dialog');
    button.innerHTML = `<span class="frame"><canvas width="480" height="360"></canvas></span>
      <span>${text} <i aria-hidden="true">↗</i></span>`;
    button.onclick = () => replayExample(task.id, view || activeView, mode, true);
    row.append(button);
    return button.querySelector('canvas');
  }

  function makeClip() {
    const video = document.createElement('video');
    video.playsInline = video.loop = video.muted = true;
    return video;
  }
  // A comparison is one video with a four-camera mosaic per renderer.
  // All canvases use the same decoded frame, including after a seek or pause.
  const video = makeClip();
  function loadSample(path, panels, columns) {
    video.dataset.src = path + '.mp4';
    const frameIndex = panel => cameraViews.indexOf(panel.view || activeView);
    video.refreshView = () => {
      for (const panel of panels) {
        const frame = panel.canvas.parentElement;
        const index = frameIndex(panel);
        frame.style.backgroundImage = 'url("' + new URL(path + '.webp', document.baseURI) + '")';
        frame.style.backgroundSize = columns * 200 + '% 200%';
        const x = (2 * panel.column + index % 2) / (columns * 2 - 1);
        frame.style.backgroundPosition = x * 100 + '% ' + Math.floor(index / 2) * 100 + '%';
      }
      draw();
    };
    function draw() {
      if (video.readyState < 2) return;
      for (const panel of panels) {
        const i = frameIndex(panel);
        const x = panel.column * 960 + i % 2 * 480;
        panel.canvas.getContext('2d').drawImage(video, x, Math.floor(i / 2) * 360, 480, 360, 0, 0, 480, 360);
        panel.canvas.parentElement.classList.add('live');
      }
      row.classList.add('live');
    }
    video.refreshView();
    if (!video.requestVideoFrameCallback) {
      video.ontimeupdate = draw;
      return;
    }
    function animate() {
      draw();
      if (!video.paused) video.frameCallback = video.requestVideoFrameCallback(animate);
    }
    video.onplaying = () => {
      if (video.frameCallback) video.cancelVideoFrameCallback(video.frameCallback);
      animate();
    };
  }

  function selectTask(next) {
    task = next;
    const compare = engine === 'compare';
    const external = thumbnail(task.id) === 'third' || task.id === 'open_laptop';
    setView(preferredView || (external ? 'third' : 'head'));
    const locale = document.querySelector('.locale');
    const params = new URLSearchParams({ lang: label('zh', 'en'), demo: slug(task) });
    params.set('format', fixed ? 'pose' : 'motion');
    if (compare) params.set('view', activeView);
    else params.set('render', engine);
    locale.search = params;
    if (compare) locale.hash = 'compare-renders';
    else locale.hash = location.hash === '#compare-renders' ? 'cameras' : location.hash;
    byId('take-name').textContent = task[lang];
    const count = modesFor(task).length;
    byId('take-physics').textContent = compare
      ? label(count + ' renderers', count + ' 种渲染器')
      : fixed ? label('Initial state', '初始状态') : recordingPhysics(task, engine);
    byId('pose-mode').setAttribute('aria-pressed', fixed);
    byId('motion-mode').setAttribute('aria-pressed', !fixed);
    for (const button of sources) {
      button.disabled = !modesFor(task).includes(button.dataset.source);
    }
    for (const button of picker.children) button.setAttribute('aria-pressed', button.dataset.take === task.id);
    video.pause();
    if (video.frameCallback) video.cancelVideoFrameCallback(video.frameCallback);
    delete video.dataset.src;
    video.removeAttribute('src');
    video.load();
    row.replaceChildren();
    row.classList.remove('live');
    row.classList.toggle('comparison', compare);
    viewPicker.hidden = !compare;
    byId('camera-play').hidden = fixed;
    byId('play-all').hidden = fixed || compare;
    byId('scene-camera-note').hidden = fixed || compare;
    byId('match-note').hidden = fixed || !compare;
    byId('pose-note').hidden = !fixed;
    byId('geometry-note').hidden = !compare || task.comparison.poses.includes('mujoco');
    if (fixed) {
      drawPoses();
      return;
    }
    if (compare) {
      const panels = task.comparison.modes.map((mode, column) => {
        const button = sources.find(b => b.dataset.source === mode);
        const replay = mode === 'lambdasim' && task.lambdaReplay;
        const title = button.textContent + (replay ? label(' · Trajectory replay', ' · 轨迹回放') : '');
        return { column, canvas: tile(title, mode) };
      });
      loadSample(matched(task), panels, panels.length);
    } else {
      loadSample(sample(task, engine), cameraViews.map(view => ({
        column: 0, view, canvas: tile(labelView(view), engine, view),
      })), 1);
    }
    video.dispatchEvent(new Event('sourcechange'));
  }
  function renderSamples(next) {
    engine = next;
    for (const button of source.children) button.setAttribute('aria-pressed', (button.dataset.source || 'compare') === engine);
    const available = tasks.filter(t => engine === 'compare' || modesFor(t).includes(engine));
    picker.replaceChildren();
    const compare = engine === 'compare';
    for (const item of available) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.take = item.id;
      button.dataset.view = thumbnail(item.id);
      const names = compare ? sources.filter(b => modesFor(item).includes(b.dataset.source)) : [];
      button.title = [item[lang], ...names.map(b => b.textContent)].join(' · ');
      const path = fixed ? pose(item, compare ? 'isaac_rtx' : engine)
        : (compare ? matched(item) : sample(item, engine)) + '.webp';
      button.innerHTML = `<img fetchpriority="low" src="${path}" alt="${item[lang]}">`;
      if (compare && !fixed) {
        const count = item.comparison.modes.length;
        button.firstChild.style.width = count * 200 + '%';
        if (button.dataset.view === 'third') button.firstChild.style.transform = `translate(-${50 / count}%, -50%)`;
      }
      button.onclick = () => selectTask(item);
      picker.append(button);
    }
    selectTask(available.includes(task) ? task : available[0]);
  }
  function chooseFormat(usePose) {
    fixed = usePose;
    renderSamples(modesFor(task).includes(engine) ? engine : 'compare');
  }
  byId('pose-mode').onclick = () => chooseFormat(true);
  byId('motion-mode').onclick = () => chooseFormat(false);
  for (const button of sources) button.onclick = () => renderSamples(button.dataset.source);
  function comparePoses() {
    fixed = true;
    renderSamples('compare');
  }
  byId('compare-renders').onclick = comparePoses;
  document.querySelector('a[href="#compare-renders"]').addEventListener('click', comparePoses);
  for (const view of cameraViews) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.view = view;
    button.textContent = labelView(view);
    button.onclick = () => {
      preferredView = view;
      setView(view);
      const locale = document.querySelector('.locale');
      const url = new URL(locale.href);
      url.searchParams.set('view', view);
      locale.href = url;
      if (fixed) drawPoses();
      else video.refreshView();
    };
    viewPicker.append(button);
  }
  byId('play-all').onclick = () => replayExample(task.id, 'all', engine, true);
  renderSamples(compareLink ? 'compare' : engine);
  window.addEventListener('hashchange', () => {
    if (location.hash === '#compare-renders' && (engine !== 'compare' || !fixed)) comparePoses();
  });

  function playGroup(videos, region, control, pause, play) {
    previews.observe(videos, region, control, null, active => {
      control.textContent = active ? pause : play;
    });
  }
  playGroup(video, row, byId('camera-play'), label('Pause views', '暂停画面'), label('Play views', '播放画面'));

  // The last two values give the orthographic frame width in mm and the
  // bottom of the visible object in the 448 px image, for a common baseline.
  const objects = [
    ['oven', 'Oven', '烤箱', 'place_pizza_oven_mobile', 1180.3, 417],
    ['microwave', 'Microwave', '微波炉', 'open_microwave', 549.7, 373],
    ['pizza', 'Pizza pan', '披萨烤盘', 'place_pizza_oven_mobile', 207.0, 336],
    ['laptop', 'Laptop', '笔记本电脑', 'open_laptop', 480.2, 405],
    ['notebook', 'Gold laptop', '金色笔记本电脑', 'open_laptop', 490.4, 373],
    ['cabinet', 'Drawers', '抽屉柜', 'put_object_cabinet', 567.8, 408],
    ['switch', 'Switch', '开关', 'turn_switch', 139.7, 416],
    ['rack', 'Tube rack', '试管架', 'autobio_transfer_tube', 262.5, 342],
    ['tube', 'Test tube', '试管', 'autobio_transfer_tube', 139.1, 416],
    ['toy', 'Toy car', '玩具车', 'put_object_cabinet', 105.0, 366],
    ['pinkcar', 'Pink toy car', '粉色玩具车', 'put_object_cabinet', 101.0, 357],
    ['greencar', 'Green toy car', '绿色玩具车', 'put_object_cabinet', 93.6, 344],
    ['cube', 'Puzzle cube', '魔方', 'put_object_cabinet', 118.3, 417],
    ['puzzle', 'Color cube', '彩色魔方', 'put_object_cabinet', 102.1, 416],
    ['tea', 'Tea box', '茶叶盒', 'put_object_cabinet', 135.3, 398],
    ['coffee', 'Coffee box', '咖啡盒', 'put_object_cabinet', 89.6, 404],
    ['cola', 'Cola bottle', '可乐瓶', 'pour_drink', 282.0, 417],
    ['soda', 'Soda bottle', '汽水瓶', 'pour_drink', 281.9, 416],
    ['cup', 'Red mug', '红色马克杯', 'pour_drink', 141.4, 417],
    ['mug', 'Orange mug', '橙色马克杯', 'pour_drink', 142.0, 416],
    ['glass', 'Cup', '水杯', 'pour_drink', 136.9, 417],
    ['shirt', 'T-shirt', '短袖上衣', 'fold_cloth', 517.5, 405],
    ['plaid', 'Plaid shirt', '格纹衬衫', 'fold_cloth', 494.5, 396],
    ['sweater', 'Knit sweater', '针织衫', 'fold_cloth', 494.0, 397],
  ];
  const rooms = [
    ['lounge','Living room','客厅'], ['cafe','Reading café','阅读咖啡厅'],
    ['library','Library','图书馆'], ['kitchen','Kitchen','厨房'],
  ];
  const lights = [
    ['studio','Soft studio light','影棚柔光'], ['warm','Warm lab light','实验室暖光'], ['daylight','Cool lab light','实验室冷光'],
  ];
  const related = byId('related-demo');
  const study = byId('study');
  const viewer = byId('study-media');
  const sheet = byId('object-sheet');
  const collection = document.querySelector('.collection');
  let slides;
  let position;
  function show(index) {
    position = (index + slides.length) % slides.length;
    const item = slides[position];
    const title = item.getAttribute('aria-label');
    byId('study-title').textContent = pad(position + 1) + ' / ' + pad(slides.length) + '   ·   ' + title;
    const match = tasks.find(t => t.id === item.dataset.task);
    related.hidden = !match;
    if (match) {
      related.textContent = label('Related demo · ', '相关演示 · ') + match[lang] + ' ↗';
      related.onclick = () => {
        study.close();
        replayExample(match.id, 'all', 'isaac_rtx');
      };
    }
    if (item.dataset.set === 'poses') {
      viewer.dataset.set = 'poses';
      viewer.replaceChildren(item.querySelector('.pose-frame').cloneNode(true));
      return;
    }
    const original = item.querySelector('video, img');
    const media = original.cloneNode();
    media.setAttribute('aria-label', title);
    media.classList.toggle('wide', item === collection || item.dataset.set === 'maps');
    viewer.dataset.set = item.dataset.set;
    viewer.replaceChildren(media);
    if (media.tagName === 'VIDEO') {
      media.controls = media.muted = true;
      media.src = original.dataset.src;
      if (!previews.suspended()) media.play().catch(() => {});
    } else {
      media.loading = 'eager';
    }
  }
  function bind(item, set, name) {
    item.classList.add('zoomable');
    item.dataset.set = set;
    item.type = 'button';
    item.setAttribute('aria-label', name);
    item.setAttribute('aria-haspopup', 'dialog');
    item.onclick = () => {
      slides = [...document.querySelectorAll('.zoomable[data-set="' + set + '"]')];
      show(slides.indexOf(item));
      study.showModal();
    };
  }
  bind(collection, 'objects', collection.textContent.trim());
  const views = byId('object-view');
  for (const option of views.children) {
    option.onclick = () => {
      sheet.classList.toggle('scaled', option === views.firstElementChild);
      for (const button of views.children) button.setAttribute('aria-pressed', button === option);
    };
  }
  for (const [id, en, cn, demo, width, bottom] of objects) {
    const button = document.createElement('button');
    button.dataset.task = demo;
    button.title = label(en, cn);
    button.style.setProperty('--frame-mm', width);
    button.style.setProperty('--bottom', bottom);
    bind(button, 'objects', button.title);
    button.innerHTML = `<img loading="lazy" width="448" height="448" src="${base}objects/${id}.webp" alt="">`;
    sheet.append(button);
  }
  // Renderer tiles link to fixed poses. Physics tiles open expert recordings.
  const shots = byId('engine-shots');
  const shelf = byId('engine-objects');
  const rendererTasks = ['open_laptop', 'turn_switch', 'open_microwave', 'put_object_cabinet'];
  const choices = {
    newton: ['open_laptop','put_object_cabinet','turn_switch','place_pizza_oven_mobile'],
    mujoco: ['autobio_transfer_tube','autobio_screw_loose'],
    lambda: ['pour_drink','fold_cloth'],
  };
  const groups = {
    isaac: 'microwave rack glass puzzle shirt pinkcar laptop',
    ovrtx: 'notebook microwave cup cabinet soda pizza plaid',
    newton: 'laptop microwave cabinet cube switch pizza oven',
    mujoco: 'tube rack',
    lambda: 'cola cup glass soda plaid shirt sweater',
    lambdarender: 'mug cola glass cup sweater shirt plaid',
    physx: 'laptop microwave cabinet toy switch cube pizza',
    opengl: 'switch microwave greencar notebook tube rack laptop',
  };
  const renderModes = { isaac: 'isaac_rtx', ovrtx: 'ovrtx', opengl: 'mujoco', lambdarender: 'lambdasim' };
  function presentEngine(key) {
    shelf.replaceChildren();
    shots.replaceChildren();
    for (const id of groups[key].split(' ')) {
      const image = document.createElement('img');
      image.loading = 'lazy';
      image.alt = '';
      image.src = base + 'objects/' + id + '.webp';
      shelf.append(image);
    }
    const mode = renderModes[key];
    for (const id of (mode ? rendererTasks : choices[key] || [])) {
      const example = tasks.find(t => t.id === id);
      const button = document.createElement('button');
      button.type = 'button';
      button.title = example[lang];
      if (mode) {
        button.dataset.view = id === 'open_laptop' ? 'third' : 'head';
        button.innerHTML = `<img loading="lazy" src="${pose(example, mode)}" alt="${example[lang]}">`;
        button.onclick = () => {
          task = example;
          preferredView = button.dataset.view;
          comparePoses();
          byId('cameras').scrollIntoView();
          byId('compare-renders').focus({ preventScroll: true });
        };
      } else {
        button.setAttribute('aria-haspopup', 'dialog');
        button.innerHTML = `<img loading="lazy" src="${sample(example, 'isaac_rtx')}.webp" alt="${example[lang]}">`;
        button.dataset.view = thumbnail(id);
        button.onclick = () => replayExample(id, button.dataset.view, 'isaac_rtx', true);
      }
      shots.append(button);
    }
  }
  for (const button of document.querySelectorAll('[data-engine]')) {
    button.addEventListener('click', () => {
      const key = button.dataset.engine;
      presentEngine(key);
      if (renderModes[key]) {
        fixed = true;
        if (!modesFor(task).includes(renderModes[key])) task = tasks.find(t => t.id === rendererTasks[0]);
        renderSamples(renderModes[key]);
      } else if (choices[key]) {
        fixed = false;
        task = tasks.find(t => t.id === choices[key][0]);
        renderSamples('isaac_rtx');
      }
    });
  }
  presentEngine('isaac');

  const wall = byId('room-studies');
  for (const [id, en, cn] of rooms) {
    const button = document.createElement('button');
    bind(button, 'rooms', label(en, cn));
    const file = base + 'rooms/' + id;
    button.innerHTML = `<video loop muted playsinline poster="${file}.webp" data-src="${file}.mp4" preload="none"></video>
      <span>${label(en, cn)}</span>`;
    wall.append(button);
  }
  playGroup([...wall.querySelectorAll('video')], wall, byId('rooms-play'),
    label('Pause tours', '暂停漫游'), label('Play tours', '播放漫游'));

  for (const [id, en, cn] of lights) {
    const figure = document.createElement('figure');
    const name = label(en, cn);
    const file = base + 'light/' + id;
    figure.innerHTML = `<button><img loading="lazy" src="${file}.webp" width="1440" height="1080" alt=""></button>
      <figcaption><button><img loading="lazy" src="${file}-map.webp" width="640" height="320" alt=""></button>
      <span>${name}<small>${label('HDR environment map', 'HDR 环境贴图')}</small></span></figcaption>`;
    bind(figure.firstElementChild, 'lighting', name + label(' · Microwave and glass', ' · 微波炉与玻璃杯'));
    bind(figure.querySelector('figcaption button'), 'maps', name + label(' · HDR map', ' · HDR 贴图'));
    byId('light-studies').append(figure);
  }
  for (const [id, en, cn, step] of [['prev','Previous','上一个',-1],['next','Next','下一个',1],['close','Close','关闭',0]]) {
    const control = byId('study-' + id);
    control.setAttribute('aria-label', label(en, cn));
    control.onclick = () => step ? show(position + step) : study.close();
  }
  study.onkeydown = e => {
    if (e.target.tagName === 'VIDEO') return;
    if (e.key === 'ArrowLeft') show(position - 1);
    if (e.key === 'ArrowRight') show(position + 1);
  };
  study.onclick = e => { if (e.target === study) study.close(); };
  study.onclose = () => viewer.replaceChildren();
})();
