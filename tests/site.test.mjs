import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';

const file = name => fileURLToPath(new URL('../' + name, import.meta.url));
const read = name => readFileSync(file(name), 'utf8');
const tasks = runInNewContext(read('tasks.js') + '\ntasks');
const { scores, pairedScores, averageRates } = runInNewContext(
  read('scores.js') + '\n({ scores, pairedScores, averageRates })',
);

test('both pages reference existing files and in-page anchors', () => {
  for (const page of ['index.html', 'leaderboard.html']) {
    const html = read(page);
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
    assert.equal(new Set(ids).size, ids.length, page + ' has duplicate IDs');
    for (const [, path] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
      if (path.startsWith('https://')) {
        assert.ok(new URL(path).hostname, path);
        continue;
      }
      if (path.startsWith('media/') && !existsSync(file('media'))) continue;
      if (path.startsWith('#')) assert.ok(html.includes('id="' + path.slice(1) + '"'), path);
      else assert.ok(existsSync(file(path)), path);
    }
  }
});

test('the cover credits both development partners in English and Chinese', () => {
  const credit = read('index.html').split('class="collaboration"')[1].split('</p>')[0];
  assert.ok(credit.includes('data-zh="项目共创">Joint development'));
  assert.ok(credit.includes('href="https://github.com/Scalelab-Evolve"'));
  assert.ok(credit.includes('src="ui/brand/scalelab.png"'));
  assert.ok(credit.includes('>ScaleLab'));
  assert.ok(credit.includes('href="https://en.mthreads.com/"'));
  assert.ok(credit.includes('data-zh-href="https://www.mthreads.com/"'));
  assert.ok(credit.includes('src="ui/brand/moore-threads.png"'));
  assert.ok(credit.includes('alt="Moore Threads" data-zh-alt="摩尔线程"'));
});

test('both pages have a shared footer with a working return target', () => {
  for (const name of ['index.html', 'leaderboard.html']) {
    const html = read(name);
    assert.match(html, /<footer\b/);
    assert.ok(html.includes('id="top"'), name);
  }
  const footer = read('ui/site.js').split("querySelector('footer').innerHTML")[1].split('`;')[0];
  assert.ok(footer.includes('href="#top"'));
  assert.ok(footer.includes('href="${docs}"'));
  assert.match(footer, /href="https:\/\/github\.com\/Scalelab-Evolve/);
});

test('ten distinct tasks have bilingual titles and a duration', () => {
  assert.equal(tasks.length, 10);
  assert.equal(new Set(tasks.map(task => task.id)).size, tasks.length);
  for (const task of tasks) {
    assert.match(task.id, /^[a-z0-9_]+$/);
    assert.ok(task.en && task.zh && task.seconds > 0, task.id);
  }
});

test('the overview covers all ALOHA task families and its featured video', () => {
  const counts = {};
  for (const { group } of tasks) counts[group] = (counts[group] ?? 0) + 1;
  assert.deepEqual(counts, { tabletop: 4, mobile: 2, autobio: 2, fluid: 1, cloth: 1 });
  const [, featured] = read('index.html').match(/data-task="([^"]+)"/);
  assert.ok(tasks.some(task => task.id === featured));
});

test('the leaderboard covers each task exactly once and preserves missing scores', () => {
  assert.deepEqual([...scores].map(row => row.id).sort(), [...tasks].map(task => task.id).sort());
  for (const { id, name, sft, peak, ode } of scores) {
    assert.ok(name && Number.isFinite(sft), id);
    for (const rate of [sft, peak, ode]) {
      if (rate === null) continue;
      assert.ok(Number.isFinite(rate) && rate >= 0 && rate <= 100, id);
    }
  }
  assert.match(read('leaderboard.html'), /<strong>π0\.5<\/strong>/);
  assert.equal(scores.at(-1).id, 'autobio_screw_loose');
  assert.equal(scores.filter(row => Number.isFinite(row.peak)).length, 8);
  assert.equal(scores.find(row => row.id === 'put_bottles_dustbin_mobile').peak, 70.12);
  assert.equal(scores.find(row => row.id === 'open_microwave').ode, 100);
});

test('averages use matched tasks and leave incomplete columns blank', () => {
  const paired = averageRates(pairedScores);
  const all = averageRates(scores);
  assert.equal(paired.count, 8);
  assert.equal(paired.sft.toFixed(2), '42.25');
  assert.equal(paired.ode.toFixed(2), '74.63');
  assert.equal(paired.peak.toFixed(2), '69.63');
  assert.equal(all.count, 10);
  assert.equal(all.sft.toFixed(2), '45.40');
  assert.equal(all.ode, null);
  assert.equal(all.peak, null);
});

test('leaderboard gains compare matched evaluations only and sorting keeps gaps last', () => {
  const { gain, rankScores } = runInNewContext(read('scores.js') + '\n({ gain, rankScores })');
  assert.equal(gain(averageRates(pairedScores)).toFixed(2), '32.38');
  assert.equal(gain(averageRates(scores)), null);
  assert.deepEqual(Array.from(scores, gain), [35, 20, 74, 37, 21, 24, 15, 33, null, null]);
  for (const key of ['sft', 'ode', 'gain', 'peak']) {
    for (const ascending of [true, false]) {
      const sorted = rankScores(scores, key, ascending);
      const values = Array.from(sorted, row => key === 'gain' ? gain(row) : row[key]);
      const reported = values.filter(Number.isFinite);
      assert.deepEqual(values.slice(0, reported.length), reported.sort((a, b) => ascending ? a - b : b - a));
    }
  }
  assert.equal(rankScores(scores, 'gain', false)[0].id, 'open_microwave');
  assert.equal(rankScores(scores, 'gain', true)[0].id, 'place_pizza_oven_mobile');
  assert.equal(scores[0].id, 'turn_switch');
});

test('local demo media matches each card', { skip: !existsSync(file('media')) }, () => {
  for (const { id, seconds } of tasks) {
    assert.ok(existsSync(file('media/' + id + '.jpg')), id);
    const video = probe(id + '.mp4');
    assert.deepEqual([video.width, video.height], [1280, 960], id);
    assert.equal(Math.round(video.duration), seconds, id);
  }
});

test('the platform preview shows three layers from one camera', () => {
  const section = read('index.html').split('id="scene-layers"')[1].split('</figure>')[0];
  const layers = [...section.matchAll(/src="media\/third-([a-z]+)\.png"/g)].map(match => match[1]);
  assert.deepEqual(layers, ['foreground', 'background', 'composite']);
  assert.equal([...section.matchAll(/aria-pressed="true"/g)].length, 1);
});

test('platform examples reuse tasks from the gallery', () => {
  const examples = [...read('index.html').matchAll(/data-example="([^"]+)"/g)];
  assert.ok(examples.length);
  for (const [, id] of examples) assert.ok(tasks.some(task => task.id === id), id);
});

test('the physics section demonstrates all four physics categories with actual tasks', () => {
  const demos = [...read('index.html').matchAll(/data-demo="([^"]+)"/g)];
  const groups = demos.map(([, id]) => tasks.find(task => task.id === id).group);
  assert.deepEqual(groups, ['autobio', 'tabletop', 'fluid', 'cloth']);
});

const seconds = runInNewContext(read('tasks.js') + '\nrecordingSeconds');
const renderers = ['isaac_rtx', 'ovrtx', 'mujoco', 'lambdasim'];

test('camera previews and the player offer the same renderers and valid replay links', () => {
  const html = read('index.html');
  assert.deepEqual([...html.matchAll(/data-source="([^"]+)"/g)].map(m => m[1]), renderers);
  const select = html.split('<select id="renderer"')[1].split('</select>')[0];
  assert.deepEqual([...select.matchAll(/value="([^"]+)"/g)].map(m => m[1]), renderers);
  for (const [, id, mode] of html.matchAll(/data-example="([^"]+)"[^>]+data-renderer="([^"]+)"/g)) {
    assert.ok(seconds(tasks.find(t => t.id === id), mode), id + ' ' + mode);
  }
  for (const mode of renderers) assert.ok(tasks.some(task => seconds(task, mode)), mode);
  for (const task of tasks.filter(t => ['fluid', 'cloth'].includes(t.group))) {
    assert.equal(seconds(task, 'mujoco'), undefined, task.id);
  }
});

test('the platform overview explains all six layers independently of the example', () => {
  const html = read('index.html');
  assert.match(html, /id="platform-title" data-zh="仿真架构">Simulation architecture</);
  assert.match(html, /Example · Pouring success criteria/);
  assert.doesNotMatch(html.split('id="platform"')[1].split('</section>')[0], /<details/);
  const panel = html.split('id="layer-detail"')[1].split('</section>')[0];
  assert.equal((panel.match(/<h3[ >]/g) || []).length, 6);
});

test('the fixed-pose comparison covers each supported renderer and all four cameras', () => {
  const html = read('index.html');
  assert.match(html, /id="pose-mode".*data-zh="固定姿态">Fixed pose</);
  assert.match(html, /id="motion-mode".*data-zh="动作片段">Motion</);
  const files = [];
  for (const task of tasks) {
    const { poses, modes } = task.comparison;
    const deforming = ['fluid', 'cloth'].includes(task.group);
    const expected = renderers.filter(r => r !== 'mujoco' || !deforming);
    assert.deepEqual(Array.from(poses), expected, task.id);
    assert.deepEqual(Array.from(modes), renderers.filter(r => seconds(task, r)), task.id);
    for (const mode of poses) files.push(task.id + '-' + mode + '.webp');
  }
  assert.equal(files.length, 38);
  if (!existsSync(file('media'))) return;
  const folder = 'media/scenes/poses/';
  assert.deepEqual(readdirSync(file(folder)).sort(), files.sort());
  const hashes = new Set();
  for (const name of files) {
    const image = readFileSync(file(folder + name));
    assert.equal(image.toString('ascii', 8, 12), 'WEBP');
    const info = JSON.parse(execFileSync('ffprobe', [
      '-v', 'error', '-show_entries', 'stream=width,height', '-of', 'json', file(folder + name),
    ]));
    assert.deepEqual(info.streams, [{ width: 1280, height: 960 }], name);
    hashes.add(createHash('sha256').update(image).digest('hex'));
  }
  assert.equal(hashes.size, files.length);
});

test('comparison offers the same camera for independent recordings', () => {
  const html = read('index.html');
  const cameras = html.split('id="cameras"')[1].split('id="scenes"')[0];
  assert.match(cameras, /id="compare-renders"[^>]*data-zh="对比渲染">Compare</);
  assert.match(cameras, /id="compare-view" class="switcher" role="group" hidden/);
  assert.doesNotMatch(cameras, /<select/);
  assert.match(cameras, /按仿真时间同步/);
  assert.match(cameras, /independent runs/);
  const demos = [...html.matchAll(/data-example="open_laptop"[^>]*data-renderer="([^"]+)"/g)];
  const laptop = tasks.find(t => t.id === 'open_laptop');
  assert.deepEqual(demos.map(m => m[1]).sort(), renderers.filter(r => seconds(laptop, r)).sort());
});

test('LambdaRender recordings remain available in renderer comparisons', () => {
  const html = read('index.html');
  assert.ok(html.includes('<h3>LambdaRender</h3>'));
  assert.ok(html.includes('data-source="lambdasim">LambdaRender</button>'));
  assert.ok(html.includes('<option value="lambdasim">LambdaRender</option>'));
  assert.doesNotMatch(html, /id="native-(rendering|shots)"/);
  for (const task of tasks) {
    assert.equal(task.comparison.modes.includes('lambdasim'), Boolean(task.lambdasimSeconds), task.id);
    if (task.lambdaReplay) assert.ok(task.lambdasimSeconds);
    if (!task.lambdasimSeconds || !existsSync(file('media'))) continue;
    const path = 'media/scenes/samples/lambdasim-' + task.id;
    for (const extension of ['.webp', '.mp4']) assert.ok(existsSync(file(path + extension)), task.id);
  }
});

test('alternate renderers only list complete four-camera recordings', {
  skip: !existsSync(file('media')),
}, () => {
  for (const mode of renderers.slice(1)) {
    const expected = [];
    for (const task of tasks) {
      if (!seconds(task, mode)) continue;
      expected.push(task.id + '.mp4');
      const name = mode + '/' + task.id + '.mp4';
      const video = probe(name);
      assert.deepEqual([video.width, video.height], [1280, 960], name);
      assert.equal(Math.round(video.duration), seconds(task, mode), name);
    }
    assert.deepEqual(readdirSync(file('media/' + mode)).sort(), expected.sort());
  }
});

test('English is the default, including in Chinese browsers', () => {
  const setup = read('ui/site.js').split('document.documentElement.lang')[0];
  for (const [search, expected] of [['', 'en'], ['?lang=zh', 'zh'], ['?lang=en', 'en']]) {
    const { lang, docs } = runInNewContext(setup + '\n({ lang, docs })', {
      document: { body: { dataset: {} } },
      location: { search },
      navigator: { language: 'zh-CN' },
      URLSearchParams,
    });
    assert.equal(lang, expected);
    assert.ok(docs.includes('/docs/' + expected + '/'));
  }
});

test('the measured checkpoints follow the pouring sequence within the recording', () => {
  const pour = tasks.find(t => t.id === 'pour_drink');
  assert.equal(tasks.filter(t => t.checkpoints).length, 1);
  const [early, enough, returned] = pour.checkpoints;
  assert.equal(returned.ml, undefined);
  assert.ok(early.ml > 0 && early.ml < 150 && enough.ml >= 150);
  let previous = 0;
  for (const { time, en, zh, note } of pour.checkpoints) {
    assert.ok(en && zh && note.en && note.zh && time > previous);
    previous = time;
  }
});

test('the volume measurements match the reviewed recording', { skip: !existsSync(file('media')) }, () => {
  const pour = tasks.find(task => task.id === 'pour_drink');
  const measured = file('media/' + pour.measuredFile);
  const video = readFileSync(measured);
  const featured = readFileSync(file('media/' + pour.id + '.mp4'));
  assert.notEqual(pour.measuredFile, pour.id + '.mp4');
  assert.equal(createHash('sha256').update(featured).digest('hex'),
    '9fd207fc85acd219540b2a07af89d5ffae101cb405a7f203aa4ba673e5c98a28');
  const duration = Number(execFileSync('ffprobe', [
    '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=duration', '-of', 'csv=p=0', measured,
  ]));
  assert.ok(pour.checkpoints.every(point => point.time < duration));
  const digest = createHash('sha256').update(video).digest('hex');
  assert.equal(digest, 'eca3ddf7fe825db17b1350e38937987e2cbe821193155d2d612db12a1072f1d5',
    'Check the measured frames against the new recording before publishing');
});

test('the public pages omit run identifiers and launch commands', () => {
  for (const name of ['index.html', 'leaderboard.html', 'ui/site.js', 'ui/demos.js', 'ui/films.js', 'ui/scenes.js', 'tasks.js', 'scores.js', 'ui/leaderboard.js']) {
    assert.doesNotMatch(read(name), /\bseed[s]?\b|种子|提交号|\b\d{4}_\d+\b|\b\d{3}_[a-z][\w-]*\/\d+\b|\b3FO[A-Z0-9]{8,}\b|\b[0-9a-f]{7,40}\b|\.usd[ac]?\b|--task\b|\.sh --|#framework\b/i, name);
  }
});

test('the highlights have five cues for both screen formats', () => {
  const cues = [...read('index.html').matchAll(/data-time="(\d+)"/g)];
  assert.deepEqual(cues.map(m => Number(m[1])), [0, 4, 8, 12, 16]);
});

function probe(path) {
  const { streams } = JSON.parse(execFileSync('ffprobe', [
    '-v', 'error', '-show_entries', 'stream=width,height,duration,codec_name', '-of', 'json', file('media/' + path),
  ]));
  assert.equal(streams.length, 1, path);
  assert.equal(streams[0].codec_name, 'h264', path);
  return streams[0];
}

test('the highlights and gallery previews are silent and match the player layout', { skip: !existsSync(file('media')) }, () => {
  for (const [name, width, height, length] of [['reel', 1680, 840, 20], ['portrait', 832, 936, 20], ['previews', 1600, 480, 4], ['previews-2', 1600, 480, 4], ['previews-3', 1600, 480, 4]]) {
    const video = probe(name + '.mp4');
    assert.deepEqual([video.width, video.height], [width, height], name);
    assert.ok(Math.abs(video.duration - length) < 0.05, name);
  }
});

test('each task offers three to five complete expert runs', () => {
  assert.equal(tasks.reduce((total, task) => total + task.runs, 0), 39);
  for (const { runs } of tasks) assert.ok(runs >= 3 && runs <= 5);
});

test('the alternate recordings are distinct four-view clips', { skip: !existsSync(file('media')) }, () => {
  const hashes = new Set();
  for (const { id, runs } of tasks) {
    for (let i = 1; i <= runs; i++) {
      const path = i === 1 ? id + '.mp4' : 'runs/' + id + '-' + i + '.mp4';
      if (i > 1) {
        const video = probe(path);
        assert.deepEqual([video.width, video.height], [1280, 960], path);
        assert.ok(video.duration > 0, path);
      }
      const hash = createHash('sha256').update(readFileSync(file('media/' + path))).digest('hex');
      assert.ok(!hashes.has(hash), path);
      hashes.add(hash);
    }
  }
});

test('expert demos use the task checks and default physics from the ALOHA profile', () => {
  const physics = runInNewContext(read('tasks.js') + '\nphysicsByGroup');
  const counts = {};
  for (const { id, group, goal } of tasks) {
    assert.ok(goal.en && goal.zh && physics[group], id);
    assert.doesNotMatch(goal.en + goal.zh, /\d/, id);
    counts[physics[group]] = (counts[physics[group]] ?? 0) + 1;
  }
  assert.deepEqual(counts, { 'Newton MJWarp': 6, 'MuJoCo AutoBio': 2, LambdaSim: 2 });
  assert.match(read('index.html'), /data-task="pour_drink"/);
  assert.match(tasks.find(t => t.id === 'pour_drink').goal.en, /bottle upright/);
  assert.match(tasks.find(t => t.id === 'autobio_transfer_tube').goal.en, /test tube.*target slot/);
});

test('simulation performance offers three tasks with only measured environment counts', () => {
  const block = read('index.html').split('id="performance"')[1].split('</section>')[0];
  assert.match(block, /data-zh="仿真性能">Simulation performance</);
  assert.doesNotMatch(read('index.html'), /<details\b|<summary\b/);
  assert.match(block, /RTX 4090（48 GB）/);
  assert.match(block, /RTX 4090 \(48 GB\)/);
  assert.match(block, /320 × 240 RGB/);
  assert.doesNotMatch(block, /steps\/s|data-step-seconds|data-latency/);
  const controls = [...block.matchAll(/aria-controls="([^"]+)" aria-pressed="(true|false)"/g)];
  const groups = [...block.matchAll(/<tbody id="([^"]+)"( hidden)?>([\s\S]*?)<\/tbody>/g)];
  const ids = ['rigid-results', 'fluid-results', 'cloth-results'];
  assert.deepEqual(controls.map(c => c[1]), ids);
  assert.deepEqual(groups.map(g => g[1]), ids);
  assert.equal(controls.filter(c => c[2] === 'true').length, 1);
  for (const [i, [, id, hidden, body]] of groups.entries()) {
    assert.equal(Boolean(hidden), controls[i][2] === 'false', id);
    const rows = [...body.matchAll(/<tr data-envs="(\d+)" data-ms="([\d.]+)" data-mib="(\d+)"/g)];
    assert.ok(rows.length > 0, id);
    assert.equal(rows.length, body.match(/<tr\b/g).length, id);
    let previous = 0;
    for (const [, n, ms, mib] of rows) {
      assert.ok(+n > previous && +n <= 96, id);
      assert.ok(+ms > 0 && +mib > 0 && +mib <= 48 * 1024, id);
      previous = +n;
    }
  }
});

test('each camera batch yields one observation set per environment and reports memory in GiB', () => {
  const code = read('ui/demos.js');
  const fn = code.slice(code.indexOf('function batchMetrics'), code.indexOf('const scaleButtons'));
  const calculate = runInNewContext(fn + '\nbatchMetrics');
  const result = calculate({ envs: '8', ms: '250', mib: '6144' });
  assert.equal(result.sets, 32);
  assert.equal(result.gib, 6);
});

test('the overview gives each bilingual chapter its own heading and anchor', () => {
  const html = read('index.html');
  const chapters = [...html.matchAll(/<section [^>]*class="chapter[^"]*"[^>]*>[\s\S]*?<\/section>/g)];
  const ids = chapters.map(([chapter]) => {
    const [, heading] = chapter.match(/aria-labelledby="([^"]+)"/);
    const header = chapter.split('class="chapter-head"')[1]?.split('</h2>')[0];
    assert.ok(header?.includes('<h2 id="' + heading + '" data-zh="'), heading);
    return chapter.match(/id="([^"]+)"/)[1];
  });
  assert.deepEqual(ids, ['highlights', 'platform', 'engines', 'cameras', 'scenes', 'tasks', 'performance', 'coming-soon']);
  const nav = [...read('ui/site.js').matchAll(/class="jump" href="[^"]*#([a-z-]+)"/g)];
  assert.deepEqual(nav.map(m => m[1]), ids);
});

test('architecture layers and engine choices have matching bilingual descriptions', () => {
  const html = read('index.html');
  for (const [key, expected] of [
    ['layer', ['strategy', 'plugin', 'interface', 'observation', 'scene', 'engine']],
    ['engine', ['isaac', 'ovrtx', 'opengl', 'lambdarender', 'newton', 'mujoco', 'physx', 'lambda']],
  ]) {
    const buttons = [...html.matchAll(new RegExp('data-' + key + '="([^"]+)" aria-pressed="(true|false)"', 'g'))];
    assert.deepEqual(buttons.map(m => m[1]), expected);
    assert.equal(buttons.filter(m => m[2] === 'true').length, 1);
    const details = html.split('id="' + key + '-detail"')[1].split('</section>')[0];
    const descriptions = [...details.matchAll(/<h3[^>]*>[^<]+<\/h3>\s*<p data-zh="[^"]+">[^<]+<\/p>/g)];
    assert.equal(descriptions.length, buttons.length);
  }
});

test('renderers and physics backends sit on opposite sides of Fabric', () => {
  const map = read('index.html').split('class="engine-map"')[1].split('</figure>')[0];
  const [rendering, physics] = map.split('class="core"');
  const names = block => [...block.matchAll(/<button[^>]+>([^<]+)<\/button>/g)].map(m => m[1]);
  assert.deepEqual(names(rendering), ['Isaac RTX', 'OVRTX', 'MuJoCo', 'LambdaRender']);
  assert.match(physics, /Fabric/);
  assert.deepEqual(names(physics), ['Newton', 'MuJoCo', 'PhysX', 'LambdaSim']);
});

test('the camera selector has a silent synchronized excerpt per available task and renderer', {
  skip: !existsSync(file('media')),
}, () => {
  const folder = 'scenes/samples/';
  const expected = [];
  for (const task of tasks) {
    for (const mode of renderers) {
      if (!seconds(task, mode)) continue;
      const prefix = mode === 'isaac_rtx' ? '' : mode + '-';
      const name = prefix + task.id;
      expected.push(name + '.webp', name + '.mp4');
      const stream = probe(folder + name + '.mp4');
      assert.deepEqual([stream.width, stream.height], [960, 720], name);
      assert.ok(Number(stream.duration) > 3, name);
    }
  }
  assert.deepEqual(readdirSync(file('media/' + folder)).sort(), expected.sort());
});

test('the scene gallery uses only display renders and four silent room tours', {
  skip: !existsSync(file('media')),
}, () => {
  const list = folder => readdirSync(file('media/scenes/' + folder)).sort();
  const objects = read('ui/scenes.js').split('const objects = [')[1].split('  ];')[0];
  const entries = [...objects.matchAll(/\['([^']+)', '[^']+', '[^']+', '([^']+)', ([\d.]+), (\d+)\]/g)];
  const names = entries.map(m => m[1]).sort();
  assert.equal(new Set(names).size, 24);
  const garment = readFileSync(file('media/scenes/objects/shirt.webp'));
  assert.equal(createHash('sha256').update(garment).digest('hex'), '1b5e3f9352c2a602a41bcac94d23480d3d121406d4fc3d56e8791934b46c0e4e');
  for (const [, id, task, width, bottom] of entries) {
    assert.ok(tasks.some(t => t.id === task), id);
    assert.ok(+width > 0 && +bottom > 0 && +bottom <= 448, id);
  }
  assert.deepEqual(list('objects'), names.map(name => name + '.webp'));
  const image = JSON.parse(execFileSync('ffprobe', [
    '-v', 'error', '-show_entries', 'stream=width,height', '-of', 'json', file('media/scenes/collection.webp'),
  ]));
  assert.deepEqual(image.streams, [{ width: 2400, height: 1200 }]);
  const light = ['studio', 'daylight', 'warm'];
  assert.deepEqual(list('light'), light.flatMap(id => [id + '.webp', id + '-map.webp']).sort());
  const rooms = ['lounge', 'kitchen', 'library', 'cafe'];
  assert.deepEqual(list('rooms'), rooms.flatMap(id => [id + '.webp', id + '.mp4']).sort());
  for (const id of rooms) {
    const tour = probe('scenes/rooms/' + id + '.mp4');
    assert.deepEqual([tour.width, tour.height, Number(tour.duration)], [960, 720, 5]);
  }
});

test('scene assets group the object collection, backgrounds and lighting', () => {
  const scene = read('index.html').split('id="scenes"')[1].split('</section>')[0];
  assert.match(scene, /data-set="objects"/);
  for (const id of ['backgrounds', 'lighting']) {
    const part = scene.split('id="' + id + '" aria-labelledby="')[1];
    assert.ok(part, id);
    const title = part.split('"')[0];
    assert.ok(part.includes('<h3 id="' + title + '" data-zh="'), id);
  }
});

test('each comparison shares one timeline and resolves to real recordings', () => {
  const matched = tasks.filter(t => t.comparison);
  assert.equal(matched.length, tasks.length);
  for (const task of matched) {
    const { run, modes } = task.comparison;
    assert.ok(run >= 1 && run <= task.runs, task.id);
    assert.equal(modes[0], 'isaac_rtx');
    assert.equal(new Set(modes).size, modes.length);
    assert.ok(modes.length >= 2 && modes.every(mode => seconds(task, mode)));
    if (!existsSync(file('media'))) continue;
    const path = 'scenes/comparison/' + task.id;
    const v = probe(path + '.mp4');
    assert.deepEqual([v.width, v.height], [modes.length * 960, 720]);
    assert.ok(+v.duration > 3);
    assert.ok(existsSync(file('media/' + path + '.webp')));
  }
});
