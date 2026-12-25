import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const browser = await chromium.launch({channel:'chrome'});
try {
  const page = await browser.newPage({reducedMotion:'reduce'});
  await page.goto(new URL('../examples/themes.html',import.meta.url).href);
  for (const width of [320,768,1440]) {
    await page.setViewportSize({width,height:850});
    for (const mode of ['dark','light','reduced-contrast']) {
      await page.selectOption('select',mode);
      const metrics = await page.evaluate(() => ({
        width: document.documentElement.scrollWidth,
        mode: document.querySelector('main').dataset.dlgAppearance,
        panels: Array.from(document.querySelectorAll('section'), section => {
          const a = section.querySelector('a');
          const style = getComputedStyle(a);
          return a.getBoundingClientRect().height >= 48 &&
            section.scrollWidth <= section.clientWidth &&
            style.backgroundColor !== 'rgba(0, 0, 0, 0)';
        })
      }));
      assert.deepEqual(metrics,{width,mode,panels:Array(8).fill(true)});
      console.log(width,mode,'8 panels passed');
    }
  }
  await page.focus('select');
  await page.keyboard.press('Tab');
  assert(await page.locator('.dlg-action').first().evaluate(a =>
    a.matches(':focus-visible') && getComputedStyle(a).outlineStyle === 'solid'));
} finally {
  await browser.close();
}
