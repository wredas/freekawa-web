import test from "node:test";
import assert from "node:assert/strict";
import { mapProfileToDeviceProfile, IkawaCommandTimeoutError } from "@freekawa/ikawa-home-protocol";
import { Diagnostics, sendAndRead } from "../src/ble/diagnostics.ts";
import { editorSnapshot } from "../src/ble/sessions.ts";

function draft(name) {
    return {
        profile_name: name, version: 1, device_token: "SECRET",
        metadata: {origin: "El Puente", share_token: "SECRET", short_id: "SECRET", spare: "SECRET"},
        curve_points: [{x: 0, y: 1500}, {x: 4800, y: 2000.3, extra: "SECRET"}],
        annotations: [{x: 0, y: 220}], meta_points: [{x: 5700, y: 205}],
        roast_markers: [{stage: "FIRST_CRACK", label: "FC", time_raw: 4500}],
    };
}
function map(d) {
    return mapProfileToDeviceProfile({version: 1, profileName: d.profile_name,
        curvePoints: d.curve_points, airflowPoints: d.annotations,
        cooldownPoints: d.meta_points, metadata: d.metadata});
}
function client(profile) {
    return {isConnected: () => true, setProfile: async () => ({resp: "OK"}),
        getProfile: async () => ({respProfileGet: {profile}})};
}
const poll = (log, time) => log.track("poll", async () =>
    ({respMachStatusGetAll: {time, tempBelow: 1600, setpoint: 1700}}));
const json = log => JSON.parse(JSON.stringify(log.report()));

test("one export preserves two editor snapshots, mapped settings, readbacks and distinct samples", async () => {
    const log = new Diagnostics();
    for (const name of ["A", "B"]) {
        const d = draft(name), sent = map(d), stored = structuredClone(sent);
        if (name === "B") stored.tempPoints[1].temp = 1900;
        await sendAndRead(client(stored), sent, log, editorSnapshot(d));
        d.curve_points[1].y = 99;
        d.profile_name = "changed";
        log.mark("start");
        for (let t = 0; t <= 5700; t += 5) await poll(log, t);
        log.mark("stop");
    }
    const result = json(log);
    const [a,b] = result.sessions;
    assert.equal(result.sessions.length, 2);
    assert.notEqual(a.id, b.id);
    assert.equal(a.recipe.editor.name, "A");
    assert.equal(a.recipe.editor.curvePoints[1].y, 2000.3);
    assert.equal(a.recipe.sent.tempPoints[1].temp, 2000);
    assert.equal(a.recipe.association, "settings-match");
    assert.equal(b.recipe.association, "settings-differ");
    assert.equal(b.recipe.readback.tempPoints[1].temp, 1900);
    const samples = result.events.filter(e => e.sessionId === b.id && e.operation === "poll");
    assert.equal(samples.length, 1141);
    assert.equal(samples[480].details.linearRecipeC, 170);
    assert.equal(samples.at(-1).details.raw.time, 5700);
    assert.doesNotMatch(JSON.stringify(result), /SECRET/);
});

test("clock restart and manual markers split repeated batches without splitting on small jitter", async () => {
    const log = new Diagnostics();
    log.setCurve(map(draft("Same")));
    log.mark("start");
    for (const time of [0, 0, 5, 4, 200, undefined, 0, 5]) await poll(log, time);
    log.mark("manual-batch");
    await poll(log, 0);
    const report = json(log);
    assert.deepEqual(report.sessions.map(s => s.retainedPolls), [6, 2, 1]);
    assert.deepEqual(report.sessions.map(s => s.reason), ["start", "possible-clock-reset", "manual-batch"]);
    assert.equal(report.sessions[1].recipe.association, "read-only");
    assert.equal(report.sessions[1].recipe.readName, "Same");
    assert.equal(report.events.filter(e => e.operation === "poll")[6].sessionId, report.sessions[1].id);
    assert.deepEqual(json(log).sessions, report.sessions);
});

test("disconnect, changed readback and failed write cannot silently reuse the last recipe", async () => {
    const log = new Diagnostics();
    const a = map(draft("A"));
    log.setCurve(a);
    await poll(log, 55);
    log.setCurve(map(draft("B")));
    await poll(log, 60);
    log.mark("disconnected");
    log.mark("picker");
    await poll(log, 65);
    const missing = client(a);
    missing.getProfile = async () => { throw new IkawaCommandTimeoutError(); };
    await assert.rejects(sendAndRead(missing, a, log, editorSnapshot(draft("A"))));
    await poll(log, 70);
    const report = json(log);
    assert.deepEqual(report.sessions.map(s => s.recipe.readName), ["A", "B", undefined, undefined]);
    assert.equal(report.sessions[3].recipe.association, "unknown");
    assert.equal(report.sessions[3].recipe.editor.name, "A");
    assert.equal(report.events.at(-1).details.linearRecipeC, null);
    assert.equal(report.sessions[3].recipe.transferId, report.events.find(e => e.operation === "readback").transferId);
});

test("rolling log retains recipe context and flags missing first polls", async () => {
    const log = new Diagnostics(2);
    const d = draft("Test");
    await sendAndRead(client(map(d)), map(d), log, editorSnapshot(d));
    for (const time of [0, 5, 10]) await poll(log, time);
    const { sessions, events } = json(log);
    assert.equal(events.length, 2);
    assert.equal(sessions[0].truncated, true);
    assert.equal(sessions[0].recipe.editor.name, "Test");
    assert.equal(sessions[0].recipe.association, "settings-match");
});

test("a late reply stays with the request before a manual boundary", async () => {
    const log = new Diagnostics();
    const pending = poll(log, 120);
    log.mark("manual-batch");
    await pending;
    await poll(log, 0);
    assert.deepEqual(json(log).sessions.map(s => s.retainedPolls), [1, 1]);
});
