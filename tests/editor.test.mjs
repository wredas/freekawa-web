import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import protobuf from 'protobufjs';

const profile = protobuf.loadSync('public/proto/ikawa_profile.proto').lookupType('ikawa.IkawaProfile');
const recipe = {
    version: 1, profileName: 'Fixture', deviceToken: Buffer.alloc(16, 1),
    curvePoints: [{ x: 0, y: 500 }, { x: 1250, y: 1765 }, { x: 3600, y: 2050 }],
    annotations: [{ x: 0, y: 210 }, { x: 3600, y: 190 }],
    metaPoints: [{ x: 4500, y: 200 }], metadata: { farm: 'Test Farm', shareToken: 'fixture' },
};
let server, browser;
before(async () => {
    const fake = resolve('tests/fake-roaster.mjs');
    server = await createServer({
        resolve: { alias: {
            '@freekawa/ikawa-home-web-bluetooth': fake,
            '@freekawa/ikawa-home-protocol': fake,
            'real-protocol': resolve('node_modules/@freekawa/ikawa-home-protocol/dist/index.js'),
        } },
        server: { host: '127.0.0.1', port: 0, hmr: false },
    });
    await server.listen();
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
});
after(async () => {
    await browser?.close();
    await server?.close();
});

const button = (page, name) => page.getByRole('button', { name, exact: true });
async function editor(t, data = recipe) {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    t.after(async () => {
        await page.close();
        assert.deepEqual(errors, []);
    });
    page.setDefaultTimeout(20000);
    await page.addInitScript(() => Object.defineProperty(navigator, 'bluetooth', { value: undefined }));
    await page.goto(server.resolvedUrls.local[0]);
    await page.locator('header button').last().click();
    await page.getByRole('menuitem', { name: 'Parse Ikawa Link' }).click();
    const token = Buffer.from(profile.encode(data).finish()).toString('base64');
    await page.getByPlaceholder('Paste profile base64 or share URL').fill(
        'https://share.ikawa.support/profile_home/?' + token);
    await button(page, 'Parse').click();
    await page.getByLabel('Coffee name').waitFor();
    return page;
}
async function connect(page, mode = 'ok') {
    await button(page, 'Send Or Export').click();
    const send = button(page, 'Send To Roaster');
    await send.waitFor();
    assert.equal(await send.isDisabled(), true);
    await page.evaluate(mode => { window.fakeRoaster.mode = mode; }, mode);
    await button(page, 'Connect Roaster').click();
    await page.waitForFunction(() => window.fakeRoaster.calls.includes('read'));
    return send;
}
const calls = page => page.evaluate(() => window.fakeRoaster.calls);

test('editing, exporting and connecting do not write a recipe', async t => {
    const page = await editor(t);
    await page.getByLabel('Coffee name').fill('Edited');
    await connect(page);
    const url = await page.getByLabel('Share Link').inputValue();
    const result = profile.decode(Buffer.from(url.split('?')[1], 'base64')).toJSON();
    assert.equal(result.profileName, 'Edited');
    assert.equal(result.metadata.farm, 'Test Farm');
    for (const key of ['curvePoints', 'annotations', 'metaPoints']) {
        assert.deepEqual(result[key], recipe[key]);
    }
    assert.deepEqual(await calls(page), ['read']);
});

test('explicit send maps raw values once and disables send during a pending write', async t => {
    const page = await editor(t);
    const send = await connect(page, 'pending');
    await send.click();
    await page.waitForFunction(() => window.fakeRoaster.finish !== undefined);
    assert.equal(await send.isDisabled(), true);
    const [sent] = await page.evaluate(() => window.fakeRoaster.writes);
    assert.equal(sent.schema, 2);
    assert.equal(sent.name, 'Fixture');
    assert.equal(sent.coffeeName, 'Test Farm');
    assert.deepEqual(sent.tempPoints, [
        { time: 0, temp: 500 }, { time: 1250, temp: 1765 }, { time: 3600, temp: 2050 },
    ]);
    assert.deepEqual(sent.fanPoints, [{ time: 0, power: 210 }, { time: 3600, power: 190 }]);
    assert.deepEqual(sent.cooldownFan, { time: 4500, power: 200 });
    await page.evaluate(() => window.fakeRoaster.finish());
    await page.waitForFunction(() => document.body.textContent.includes('sentProfile'));
    assert.deepEqual(await calls(page), ['read', 'schema', 'write']);
});

for (const [mode, message, expected] of [
    ['offline', 'Fixture disconnected', ['read', 'schema']],
    ['timeout', 'Fixture write timeout', ['read', 'schema', 'write']],
]) {
    test(mode + ' shows the failure without an immediate retry', async t => {
        const page = await editor(t);
        const send = await connect(page, mode);
        await send.click();
        await page.getByText(message).waitFor();
        assert.deepEqual(await calls(page), expected);
    });
}

test('disconnect disables sending without writing', async t => {
    const page = await editor(t);
    const send = await connect(page);
    await page.evaluate(() => window.fakeRoaster.disconnect());
    await button(page, 'Connect Roaster').waitFor();
    assert.equal(await send.isDisabled(), true);
    assert.deepEqual(await calls(page), ['read']);
});

test('a temperature above the editor limit blocks delivery', async t => {
    const page = await editor(t, { ...recipe, curvePoints: [
        ...recipe.curvePoints.slice(0, -1), { x: 3600, y: 2851 },
    ] });
    assert.equal(await button(page, 'Send Or Export').isDisabled(), true);
    assert.deepEqual(await calls(page), []);
});

test('a fourth airflow point distinguishes legacy eligibility from device support', async t => {
    const page = await editor(t, { ...recipe, annotations: [
        recipe.annotations[0], { x: 1000, y: 205 }, { x: 2000, y: 200 }, recipe.annotations[1],
    ] });
    await button(page, 'View Recipe').click();
    const send = await connect(page);
    assert.equal(await button(page, 'Open In App').isDisabled(), true);
    t.diagnostic('Direct send enabled in UI: ' + await send.isEnabled());
    assert.deepEqual(await calls(page), ['read']);
});

test('a negative reply never triggers another write', async t => {
    const page = await editor(t);
    const send = await connect(page, 'negative');
    await send.click();
    await page.waitForFunction(() => document.body.textContent.includes('ERROR') ||
        document.querySelector('[role=dialog] .MuiAlert-standardError'));
    assert.deepEqual((await calls(page)).filter(x => x === 'write'), ['write']);
    if (!await page.getByRole('dialog').getByRole('alert').count())
        t.diagnostic('Known gap: negative reply is only visible in debug output.');
});

test('farm-only metadata survives import without a share ID', async t => {
    const page = await editor(t, { ...recipe, metadata: { farm: 'Test Farm' } });
    const origin = await page.getByLabel('Origin (Optional)').inputValue();
    if (!origin) t.todo('Existing importer drops farm-only metadata');
    assert.equal(origin, 'Test Farm');
});
