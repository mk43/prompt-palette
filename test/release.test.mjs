import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

test('public manifest, bundle patch, and client module agree', () => {
  assert.equal(manifest.name, 'prompt-palette');
  assert.match(manifest.version, /^\d+\.\d+\.\d+$/);
  assert.equal(manifest.private, undefined);
  assert.equal(manifest.license, 'MIT');
  assert.equal(manifest.publishConfig.access, 'public');
  assert.equal(manifest.main, './index.js');
  assert.equal(manifest.dsh.bundle.patch, './cordis.patch.yml');
  assert.ok(Object.values(manifest.peerDependencies).every((range) => range === '*'));

  const patch = fs.readFileSync(path.join(root, 'cordis.patch.yml'), 'utf8');
  const client = fs.readFileSync(path.join(root, 'client.js'), 'utf8');
  assert.match(patch, /name: 'prompt-palette'/);
  assert.match(client, /id: 'prompt-palette'/);
  assert.doesNotMatch(client, /@local\/prompt-palette/);

  for (const file of ['index.js', 'client.js', 'cordis.patch.yml', 'README.md', 'LICENSE', 'icon.svg', 'locale/zh.json', 'locale/en.json']) {
    assert.ok(fs.statSync(path.join(root, file)).isFile(), file);
  }
});

test('host plugin registers routes and tools against an isolated store', async (context) => {
  const previousHome = process.env.DSH_HOME;
  const temporaryHome = fs.mkdtempSync(path.join(os.tmpdir(), 'prompt-palette-test-'));
  process.env.DSH_HOME = temporaryHome;
  context.after(() => {
    if (previousHome === undefined) delete process.env.DSH_HOME;
    else process.env.DSH_HOME = previousHome;
    fs.rmSync(temporaryHome, { recursive: true, force: true });
  });

  const { apply, inject } = await import('../index.js');
  assert.deepEqual(inject, ['web', 'agents', 'webServer', 'tools']);

  const routes = new Map();
  const tools = new Map();
  const disposers = [];
  const ctx = {
    agents: { get: () => null },
    web: {},
    webServer: {
      getOrigin: () => 'http://127.0.0.1:1234',
      register: (route) => {
        routes.set(route.path, route);
        return () => routes.delete(route.path);
      },
    },
    tools: {
      register: (tool) => {
        tools.set(tool.name, tool);
        return () => tools.delete(tool.name);
      },
    },
    effect: (callback) => {
      const dispose = callback();
      if (typeof dispose === 'function') disposers.push(dispose);
    },
  };
  context.after(() => {
    for (const dispose of disposers.reverse()) dispose();
  });

  apply(ctx);
  assert.deepEqual([...routes.keys()].sort(), [
    '/prompt-palette/curated',
    '/prompt-palette/event',
    '/prompt-palette/mine',
    '/prompt-palette/search',
    '/prompt-palette/stats',
  ]);
  assert.deepEqual([...tools.keys()].sort(), ['prompt_palette_ingest', 'prompt_palette_list']);

  const saved = await tools.get('prompt_palette_ingest').execute({
    topic: '测试',
    items: [{
      title: '合成测试提示词',
      text: '请把以下合成内容整理成三条可核实的测试结论，并注明不确定之处。',
      url: 'https://example.com/prompt',
      score: 8,
      weight: 1.2,
    }],
  });
  assert.equal(saved.saved, 1);
  assert.equal(saved.total, 1);

  const listed = await tools.get('prompt_palette_list').execute();
  assert.equal(listed.total, 1);
  assert.equal(listed.items[0].title, '合成测试提示词');
  assert.equal(listed.items[0].host, 'example.com');
  assert.ok(fs.statSync(path.join(temporaryHome, 'storages', 'prompt-palette', 'market.json')).isFile());

  // Ingest also schedules a best-effort, debounced stats write. Let it finish
  // before removing the temporary home so no later write can recreate it.
  await new Promise((resolve) => setTimeout(resolve, 1600));
});
