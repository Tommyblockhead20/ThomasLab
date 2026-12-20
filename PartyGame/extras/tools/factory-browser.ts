import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const url = 'http://127.0.0.1:' + (process.env.FACTORY_PORT || 3198) + '/party/';
const browser = await chromium.launch({
  executablePath: process.env.FACTORY_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
});
try {
  const host = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const phone = await browser.newPage({ viewport: { width: 375, height: 740 }, isMobile: true, hasTouch: true });
  const errors: string[] = [];
  for (const page of [host, phone]) {
    page.setDefaultTimeout(15000);
    page.on('pageerror', (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
  }
  await host.goto(url + '#host');
  const code = await host.locator('.code').first().innerText();
  await phone.goto(url + '?room=' + code);
  await phone.getByPlaceholder('Name').fill('Alex');
  await phone.getByRole('button', { name: 'Join', exact: true }).click();
  await host.getByText('Alex', { exact: true }).first().waitFor();
  await host.locator('.settings-fab').click();
  await host.getByText('+3 bots', { exact: true }).click();
  await host.getByRole('button', { name: 'Close', exact: true }).click();
  await host.getByText('Start Toy Works', { exact: true }).press('Enter');
  await phone.getByText(/Your workshop/).waitFor();
  await phone.getByRole('button', { name: /Move rack/ }).click();
  await phone.getByRole('button', { name: /Left counter/ }).click();
  await phone.getByRole('button', { name: /Flip both/ }).click();
  await phone.getByRole('button', { name: /Rotate right/ }).click();
  await phone.getByRole('img', { name: /Rack by saw, Left left, Right left/ }).waitFor();
  if (process.env.FACTORY_SHOTS) {
    await phone.screenshot({ path: process.env.FACTORY_SHOTS + '/toy-layout.png' });
    await host.screenshot({ path: process.env.FACTORY_SHOTS + '/toy-arrange.png' });
  }
  await phone.getByRole('button', { name: /Rotate right/ }).click();
  await phone.getByRole('button', { name: /Flip both/ }).click();
  await phone.getByRole('button', { name: /Move rack/ }).click();
  await host.getByRole('button', { name: 'Skip ahead' }).click();
  await phone.getByText('Make Wheels', { exact: false }).first().waitFor();
  await phone.locator('.tw-lag select').selectOption('2000');
  await phone.getByRole('button', { name: /Make Wheels/ }).click();
  await phone.locator('.tw-tool').waitFor();
  if (process.env.FACTORY_SHOTS) await phone.screenshot({ path: process.env.FACTORY_SHOTS + '/toy-tool.png' });
  const pins = await phone
    .locator('.tw-jig span')
    .evaluateAll((nodes) => nodes.flatMap((el, i) => (el.classList.contains('mark') ? [i] : [])));
  assert.equal(pins.length, 3);
  for (const pin of pins) await phone.locator('.tw-jig button').nth(pin).click();
  await phone.locator('.tw-tool input[type=range]').press('End');
  await phone.getByRole('button', { name: 'Stamp metal' }).click();
  await phone
    .getByText(/Sending/)
    .first()
    .waitFor();
  await phone
    .getByText(/Queued/)
    .first()
    .waitFor();
  assert.equal(await host.locator('.tw-floor').count(), 2);
  assert.equal(await host.locator('.tw-order').count(), 8);
  assert.equal(await host.locator('.tw-order.tw-first').count(), 2);
  assert.equal(await phone.locator('.tw-bay').count(), 4);
  assert.equal(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await host.locator('.tw-trip').filter({ hasText: 'Alex' }).filter({ hasText: 'Press' }).waitFor();
  await host.locator('.tw-theatre canvas').waitFor();
  assert.deepEqual((await host.locator('.tw-tag').allTextContents()).sort(), ['1', '2', '3', '4']);
  assert.equal(await phone.locator('.tw-theatre canvas').count(), 0);
  await host.waitForFunction(() => [...document.querySelectorAll<HTMLElement>('.tw-tag')].every((t) => t.style.left));
  if (process.env.FACTORY_SHOTS) {
    await host.waitForTimeout(3300);
    await host.screenshot({ path: process.env.FACTORY_SHOTS + '/toy-host.png' });
    await phone.screenshot({ path: process.env.FACTORY_SHOTS + '/toy-phone.png' });
    await host.setViewportSize({ width: 1920, height: 1080 });
    await host.waitForTimeout(900);
    await host.screenshot({ path: process.env.FACTORY_SHOTS + '/toy-host-hd.png' });
  }
  await host
    .locator('.tw-theatre canvas')
    .evaluate((canvas) => canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true })));
  await host.locator('.tw-tv .tw-floors').waitFor();
  await phone.reload();
  await phone.locator('.tw-pad').waitFor();
  assert.equal(await phone.locator('.tw-lag select').inputValue(), '2000');
  assert.deepEqual(errors, []);
  console.log('Host, phone, three bots, delayed work and seat resume passed.');
} finally {
  await browser.close();
}
