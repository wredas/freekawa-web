import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeResponsePayload, loadIkawaCommandSchema } from '@freekawa/ikawa-home-protocol';
import { readSample, delta, readingStatus } from '../src/ble/temperature.ts';

test('status decoding distinguishes omitted temperatures from explicit zero', async () => {
    const { responseType } = await loadIkawaCommandSchema();
    for (const raw of [{}, {tempBelow: 0, setpoint: 0}, {tempBelow: 1984, setpoint: 2000}]) {
        const bytes = responseType.encode({respMachStatusGetAll: raw}).finish();
        const response = await decodeResponsePayload(bytes);
        const sample = readSample(response.respMachStatusGetAll);
        assert.equal(sample.beanTempC, raw.tempBelow == null ? null : raw.tempBelow / 10);
        assert.equal(sample.setpointC, raw.setpoint == null ? null : raw.setpoint / 10);
    }
});

test('invalid temperatures create gaps without losing the other channel', () => {
    for (const bad of [undefined, null, NaN, Infinity, '', ' ', 'invalid', false, 2.5]) {
        const sample = readSample({tempBelow: bad, setpoint: '2000'});
        assert.equal(sample.beanTempC, null);
        assert.equal(sample.setpointC, 200);
        assert.equal(delta(sample.beanTempC, 200), null);
    }
    assert.equal(readSample({tempBelow: '0'}).beanTempC, 0);
    assert.equal(delta(0, 200), -200);
    assert.equal(delta(198, null), null);
    assert.equal(readSample(undefined), null);
});

test('old, stopped or disconnected samples cannot appear live', () => {
    assert.equal(readingStatus(true, true, 1999, 0), 'Live');
    assert.equal(readingStatus(true, true, 2000, 198), '2s ago');
    assert.equal(readingStatus(true, true, 0, null), 'No reading');
    assert.equal(readingStatus(true, false, 15, 198), 'Paused');
    assert.equal(readingStatus(false, true, 0, 198), 'Disconnected');
});
