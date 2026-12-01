const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'data.js'), 'utf8');
const ctx = { window: {}, module: { exports: {} } };
vm.createContext(ctx);
vm.runInContext(src, ctx);
const D = ctx.module.exports && Object.keys(ctx.module.exports).length ? ctx.module.exports : ctx.window.DATA;

test('azkar lists have the expected sizes and unique ids', () => {
  assert.strictEqual(D.MORNING.length, 19);
  assert.strictEqual(D.EVENING.length, 17);
  const ids = [...D.MORNING, ...D.EVENING].map((z) => z.id);
  assert.strictEqual(new Set(ids).size, ids.length);
});

test('every azkar item has Arabic text and a positive count', () => {
  for (const z of [...D.MORNING, ...D.EVENING]) {
    assert.ok(z.text && /[؀-ۿ]/.test(z.text), z.id);
    assert.ok(Number.isInteger(z.count) && z.count > 0, z.id);
  }
});

test('cities have coordinates and a time zone', () => {
  assert.ok(D.CITIES.length >= 5);
  for (const c of D.CITIES) {
    assert.ok(typeof c.lat === 'number' && typeof c.lon === 'number' && c.tz, c.id);
  }
});
