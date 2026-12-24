import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const url = 'http://' + (process.env.FACTORY_HOST || '127.0.0.1') + ':' + (process.env.FACTORY_PORT || 3198) + '/party/';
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
  const shelf = host.getByRole('navigation', { name: 'Games' });
  if (process.env.FACTORY_PACK === '1') assert((await shelf.getByRole('button').count()) > 1);
  await shelf.getByRole('button', { name: /Toy Works/ }).click();
  await phone.addInitScript(() => sessionStorage.setItem('factory-debug', '1'));
  await phone.goto(url + '?room=' + code);
  await phone.getByPlaceholder('Name').fill('Alex');
  await phone.getByRole('button', { name: 'Join', exact: true }).click();
  await host.getByText('Alex', { exact: true }).first().waitFor();
  const dev = host.locator('.dev-toggle');
  if (await dev.isVisible()) {
    await dev.click();
    await host.locator('.dev-panel').getByRole('button', { name: '+3 bots', exact: true }).click();
    await host.locator('.dev-panel').getByRole('button', { name: 'Close', exact: true }).click();
  } else {
    await host.locator('.settings-fab').click();
    await host.getByText('+3 bots', { exact: true }).click();
    await host.getByRole('button', { name: 'Close', exact: true }).click();
  }
  await host.getByText('Start Toy Works', { exact: true }).press('Enter');
  await phone.getByText(/Your workshop/).waitFor();
  const map = phone.locator('.tw-map-edit');
  const rack = map.getByRole('button', { name: /^Rack, column/ });
  // The floor tiles follow the background rect, one per square in row order.
  const square = async (c: number, r: number) => {
    const box = (await map.locator('rect').nth(1 + r * 8 + c).boundingBox())!;
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const dragTo = async (c: number, r: number) => {
    // The setup screen keeps growing while it loads; wait until the map stops moving.
    for (let last = ''; ; await phone.waitForTimeout(250)) {
      const now = JSON.stringify(await map.boundingBox());
      if (now === last) break;
      last = now;
    }
    const from = (await rack.boundingBox())!;
    const to = await square(c, r);
    await phone.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await phone.mouse.down();
    await phone.mouse.move(to.x, to.y, { steps: 6 });
    await phone.mouse.up();
  };
  await rack.click();
  assert((await map.locator('.tw-anchor').count()) > 5);
  await dragTo(3, 4);
  await map.getByRole('button', { name: 'Rack, column 4, row 5' }).waitFor();
  await dragTo(0, 4); // would block the left belt's open end
  await phone.getByText(/^Blocked: every station/).waitFor();
  await map.getByRole('button', { name: 'Rack, column 4, row 5' }).waitFor();
  await map.getByRole('button', { name: /^Left belt, column/ }).click();
  await phone.getByRole('button', { name: '↻ Rotate belt' }).click();
  await map.getByText('Out ← In').nth(1).waitFor(); // both belts now run right to left
  await phone.getByRole('group', { name: /^Workshop layout: .*Rack 4-5/ }).waitFor();
  if (process.env.FACTORY_SHOTS) await phone.screenshot({ path: process.env.FACTORY_SHOTS + '/toy-layout.png' });
  await host.getByRole('button', { name: 'Skip ahead' }).click();

  const nav = phone.getByRole('navigation', { name: 'Walk to' });
  const local = phone.getByRole('region', { name: 'Station controls' });
  const metal = nav.getByRole('button', { name: 'Metal', exact: true });
  await metal.waitFor();
  assert.equal(await host.locator('.tw-order').count(),2);
  const before = (await nav.boundingBox())!.y;
  assert.equal(await local.getByRole('button', { name: 'Pick up Metal' }).count(), 0);
  await phone.locator('.tw-lag select').selectOption('2000');
  await metal.click();
  assert.equal(await nav.getByRole('button', { name: 'Press', exact: true }).isDisabled(), true);
  await local.getByRole('button', { name: 'Pick up Metal' }).click();
  await local.getByText('Holding Metal').waitFor();
  assert.equal(await local.getByRole('button', { name: 'Put in Press' }).count(), 0);
  await nav.getByRole('button', { name: 'Press', exact: true }).click();
  await local.getByRole('button', { name: 'Put in Press', exact: true }).click();
  await local.getByRole('button', { name: /round die/ }).click();
  const tool = local.locator('.tw-tool');
  await tool.waitFor();
  assert.equal(Math.round((await nav.boundingBox())!.y), Math.round(before));
  const pins = await tool
    .locator('.tw-jig span')
    .evaluateAll((nodes) => nodes.flatMap((node, i) => (node.classList.contains('mark') ? [i] : [])));
  assert.equal(pins.length, 2);
  for (const pin of pins) await tool.locator('.tw-jig button').nth(pin).click();
  await tool.locator('input[type=range]').press('End');
  await tool.getByRole('button', { name: 'Stamp metal' }).click();
  await local.getByRole('button', { name: 'Pick up Wheels' }).waitFor();
  assert.equal(await host.locator('.tw-floor').count(), 2);
  for (const place of ['Timber', 'Metal', 'Dock', 'Left belt'])
    assert.equal(await host.locator('.tw-world').getByText(new RegExp('^'+place)).count(), 2);
  assert.equal(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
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
  console.log(
    'Game picker, rack drag, belt rotation, fixed controller, delayed station actions and reconnect passed.',
  );
} finally {
  await browser.close();
}
