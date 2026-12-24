import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';

const file = name => fileURLToPath(new URL('../' + name, import.meta.url));
const read = name => readFileSync(file(name), 'utf8');
const tasks = runInNewContext(read('tasks.js') + '\ntasks');
const scores = runInNewContext(read('scores.js') + '\nscores');

test('both HTML pages load the checked-in styles and scripts', () => {
  for (const page of ['index.html', 'leaderboard.html']) {
    for (const [, path] of read(page).matchAll(/(?:src|href)="([^"]+)"/g)) {
      assert.ok(existsSync(file(path)), path);
    }
  }
});

test('ten distinct tasks have bilingual titles and a duration', () => {
  assert.equal(tasks.length, 10);
  assert.equal(new Set(tasks.map(task => task.id)).size, tasks.length);
  for (const task of tasks) {
    assert.match(task.id, /^[a-z0-9_]+$/);
    assert.ok(task.en && task.zh && task.seconds > 0, task.id);
  }
});

test('the pilot reports each policy once using valid counts', () => {
  assert.ok(scores.length);
  assert.equal(new Set(scores.map(row => row.policy)).size, scores.length);
  for (const { policy, successes, trials } of scores) {
    assert.ok(policy && Number.isInteger(successes) && Number.isInteger(trials));
    assert.ok(trials > 0 && successes >= 0 && successes <= trials, policy);
  }
});

test('local demo media matches each card', { skip: !existsSync(file('media')) }, () => {
  for (const { id, seconds } of tasks) {
    assert.ok(existsSync(file('media/' + id + '.jpg')), id);
    const data = execFileSync('ffprobe', [
      '-v', 'error', '-select_streams', 'v:0', '-show_entries',
      'stream=width,height,duration,codec_name', '-of', 'json', file('media/' + id + '.mp4'),
    ]);
    const [video] = JSON.parse(data).streams;
    assert.equal(video.codec_name, 'h264', id);
    assert.deepEqual([video.width, video.height], [1280, 960], id);
    assert.equal(Math.round(video.duration), seconds, id);
  }
});
