import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(path,'utf8');
const css = read('desert-liquid-glass/dlg.css');
const panels = read('desert-liquid-glass/panels.css');
const gallery = read('examples/themes.html');

test('every theme supplies all required roles and has one example', () => {
  const themes = [...css.matchAll(/\[data-dlg-theme="([\w-]+)"\] \{([^}]+)\}/g)];
  assert.equal(new Set(themes.map(m=>m[1])).size,8);
  const examples = [...gallery.matchAll(/data-dlg-theme="([\w-]+)"/g)].map(m=>m[1]);
  assert.deepEqual(examples.sort(),themes.map(m=>m[1]).sort());
  for (const [,name,body] of themes) {
    for (const [,role] of panels.matchAll(/var\((--pcw-[\w-]+)\)/g))
      assert(body.includes(role+':'), name+' missing '+role);
  }
  for (const mode of ['light','dark','reduced-contrast']) {
    assert(css.includes('data-dlg-appearance="'+mode+'"'));
    assert(gallery.includes('value="'+mode+'"'));
  }
});
test('child theme versions and styles agree', () => {
  const php = read('desert-liquid-glass/functions.php');
  const version = read('desert-liquid-glass/style.css').match(/^Version: ([\d.]+)/m)[1];
  assert(php.includes("'CHILD_THEME_DESERT_LIQUID_GLASS_VERSION', '"+version+"'"));
  for (const name of ['dlg.css','panels.css']) {
    assert(php.includes('/'+name));
    assert(gallery.includes('/'+name));
  }
});
