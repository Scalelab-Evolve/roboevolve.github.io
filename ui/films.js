// Each section starts decoding only while visible. Manual pauses survive scrolling.
const previews = (() => {
  const suspended = () => document.body.classList.contains('still') || navigator.connection?.saveData;
  const clips = [];
  function observe(input, viewport, toggle, src, onState) {
    const videos = Array.isArray(input) ? input : [input];
    const [video] = videos;
    let visible = false;
    let manual;
    const update = () => {
      const enabled = manual ?? !suspended();
      if (!visible || !enabled || document.querySelector('dialog[open]') || document.hidden) {
        for (const clip of videos) clip.pause();
        return;
      }
      for (const clip of videos) {
        const path = clip.dataset.src || src;
        if (!clip.src && !path) continue;
        if (!clip.src) clip.src = path;
        clip.play().catch(() => onState(false));
      }
    };
    function select(time, play = true) {
      manual = play;
      if (!play) video.preload = 'auto';
      if (!video.src) video.src = src;
      video.currentTime = time;
      update();
    }
    toggle.onclick = () => {
      manual = video.paused;
      update();
    };
    video.onplay = () => onState(true);
    video.onpause = () => onState(false);
    onState(false);
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    }, { threshold: .08 }).observe(viewport);
    document.addEventListener('motionchange', () => { manual = undefined; update(); });
    video.addEventListener('sourcechange', update);
    clips.push(update);
    return select;
  }
  function refresh() { clips.forEach(update => update()); }
  document.addEventListener('visibilitychange', refresh);
  const observer = new MutationObserver(refresh);
  for (const dialog of document.querySelectorAll('dialog')) {
    observer.observe(dialog, { attributes: true, attributeFilter: ['open'] });
  }
  return { observe, suspended };
})();

(() => {
  const { observe, suspended } = previews;
  function icon(button) {
    return playing => {
      button.classList.toggle('playing', playing);
      button.setAttribute('aria-label', playing ? label('Pause', '暂停') : label('Play', '播放'));
    };
  }

  // Landscape and portrait edits preserve the full camera image in every tile.
  const reel = byId('reel');
  const cut = matchMedia('(max-width: 620px)').matches ? 'portrait' : 'reel';
  reel.poster = 'media/' + cut + '.jpg';
  const jump = observe(reel, reel, byId('reel-play'), 'media/' + cut + '.mp4', icon(byId('reel-play')));
  const cuts = [...byId('cuts').children];
  for (const button of cuts) button.onclick = () => jump(Number(button.dataset.time));
  reel.ontimeupdate = () => {
    const active = cuts.findLast(button => Number(button.dataset.time) <= reel.currentTime);
    for (const button of cuts) button.setAttribute('aria-pressed', button === active);
  };
  reel.onclick = () => byId('reel-play').click();
  const fullscreen = byId('reel-full');
  fullscreen.setAttribute('aria-label', label('Fullscreen', '全屏'));
  fullscreen.onclick = async () => {
    const frame = reel.parentElement;
    if (document.fullscreenElement) return document.exitFullscreen();
    if (frame.classList.contains('expanded')) {
      frame.classList.remove('expanded');
      return;
    }
    try {
      await frame.requestFullscreen();
    } catch {
      frame.classList.add('expanded');
    }
  };
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') reel.parentElement.classList.remove('expanded');
  });

  // Each layer cues a different view and point in the same measured episode.
  const pour = tasks.find(t => t.measuredFile);
  const example = byId('case-clip');
  example.setAttribute('aria-label', pour[lang]);
  const cue = observe(example, example.parentElement, byId('case-play'),
    'media/' + pour.measuredFile, icon(byId('case-play')));
  const camera = view => {
    example.dataset.view = view;
    const [, en, cn] = cameras.find(item => item[0] === view);
    byId('case-camera').textContent = label(en, cn);
  };
  camera('third');
  example.onloadeddata = () => example.classList.add('ready');
  example.onclick = () => byId('case-play').click();
  document.querySelectorAll('[data-layer]').forEach((button, index) => {
    button.addEventListener('click', () => {
      const { view, at } = byId('layer-detail').children[index].dataset;
      camera(view);
      cue(Number(at) + .001, !suspended());
    });
  });
  byId('case-measurements').onclick = () => {
    playlist = tasks;
    openTask(tasks.indexOf(pour), true, 'isaac_rtx');
  };

  // A single small 5 × 2 video supplies all ten previews, even when a filter is active.
  const atlas = document.createElement('video');
  atlas.muted = atlas.loop = atlas.playsInline = true;
  const toggle = byId('preview-toggle');
  toggle.hidden = false;
  const cells = [...gallery.querySelectorAll('canvas')].map(canvas => canvas.getContext('2d'));
  let callback;
  function drawGrid() {
    cells.forEach((ctx, i) => {
      ctx.drawImage(atlas, i % 5 * 320, Math.floor(i / 5) * 240, 320, 240, 0, 0, 320, 240);
    });
    gallery.classList.add('animated');
  }
  function paint() {
    drawGrid();
    if (!atlas.paused) callback = atlas.requestVideoFrameCallback(paint);
  }
  atlas.onplaying = () => {
    if (callback) atlas.cancelVideoFrameCallback(callback);
    callback = atlas.requestVideoFrameCallback(paint);
  };
  if (atlas.requestVideoFrameCallback) {
    const scenes = byId('change-scenes');
    scenes.hidden = false;
    scenes.onclick = () => {
      galleryRun = galleryRun % 3 + 1;
      if (callback) atlas.cancelVideoFrameCallback(callback);
      atlas.onloadeddata = drawGrid;
      atlas.src = galleryRun === 1 ? 'media/previews.mp4' : 'media/previews-' + galleryRun + '.mp4';
      atlas.dispatchEvent(new Event('sourcechange'));
      for (const [i, card] of [...gallery.children].entries()) {
        card.querySelector('.duration').textContent = galleryRun === 1
          ? clock(tasks[i].seconds) : label('Run ', '回合 ') + pad(galleryRun);
      }
    };
    observe(atlas, gallery, toggle, 'media/previews.mp4', playing => {
      toggle.textContent = playing ? label('Pause previews', '暂停预览') : label('Play previews', '播放预览');
    });
  } else {
    toggle.hidden = true;
  }
})();
