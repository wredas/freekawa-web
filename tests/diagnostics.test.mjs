import test from "node:test";
import assert from "node:assert/strict";
import { IkawaCommandTimeoutError, mapProfileToDeviceProfile } from "@freekawa/ikawa-home-protocol";
import { Diagnostics, sendAndRead } from "../src/ble/diagnostics.ts";

const sent = mapProfileToDeviceProfile({
    profileName: "PRIVATE_NAME", metadata: {origin: "PRIVATE_ORIGIN"},
    curvePoints: [{x: 0, y: 1500}, {x: 600, y: 2000}],
    airflowPoints: [{x: 0, y: 200}], cooldownPoints: [{x: 1400, y: 210}],
}, {schema: 2});

test("live diagnostics separate missing, invalid, zero, timeout and absent payload", async () => {
    const log = new Diagnostics();
    log.setCurve(sent);
    for (const data of [{tempBelow: 0}, {}, {tempBelow: NaN}]) {
        await log.track("poll", async () => ({respMachStatusGetAll: {time: 300, setpoint: 1755, ...data}}));
    }
    await log.track("poll", async () => ({}));
    await assert.rejects(log.track("poll", async () => { throw new IkawaCommandTimeoutError(); }));
    const {events, summary} = log.report();
    assert.equal(summary.polls, 5);
    assert.equal(summary.replies, 4);
    for (const key of ["validTemperature", "missingTemperature", "invalidTemperature", "timeouts", "noPayload"]) {
        assert.equal(summary[key], 1);
    }
    assert.equal(events[0].details.tempBelowC, 0);
    assert.equal(events[0].details.setpointMinusLinearRecipeC, 0.5);
    assert.equal(events[1].details.tempBelowC, null);
    assert.ok(!("tempBelow" in events[1].details.raw));
});

test("connection, error and profile logs exclude names, tokens, IDs and error text", async () => {
    const log = new Diagnostics();
    await log.track("picker", async () => ({name: "PRIVATE_NAME"}));
    await log.track("connect", async () => ({deviceName: "PRIVATE_DEVICE", deviceId: "PRIVATE_ID", mtu: 128}));
    await log.track("getMachineId", async () => ({respMachId: {id_: 88776655}}));
    await log.track("initialProfile", async () => ({respProfileGet: {profile: {...sent, id: "PRIVATE_TOKEN"}}}));
    await assert.rejects(log.track("getProfile", async () => { throw new Error("PRIVATE_EXCEPTION"); }));
    log.mark("disconnected");
    const report = log.report();
    assert.equal(report.events[1].details.mtu, 128);
    assert.equal(report.summary.disconnects, 1);
    assert.doesNotMatch(JSON.stringify(report), /PRIVATE|88776655/);
});

test("bounded retention reports evictions and includes pending commands", async () => {
    const log = new Diagnostics(2);
    log.mark("start");
    log.mark("stop");
    const pending = log.track("poll", async () => ({}));
    assert.equal(log.report().summary.pending, 1);
    await pending;
    assert.equal(log.report().droppedEvents, 1);
    assert.equal(log.report().events.length, 2);
});

test("compare device units after a reply, even if OK hides a mismatch", async () => {
    for (const key of ["match", "fanPoints", "tempPoints", "cooldownFan", "schema", "tempSensor"]) {
        const stored = structuredClone(sent);
        if (key === "fanPoints") stored.fanPoints[0].power++;
        if (key === "tempPoints") stored.tempPoints[0].temp++;
        if (key === "cooldownFan") stored.cooldownFan.time++;
        if (key === "schema" || key === "tempSensor") delete stored[key];
        const log = new Diagnostics();
        const result = await sendAndRead({
            setProfile: async () => ({seq: 3, resp: "OK"}),
            isConnected: () => true,
            getProfile: async () => ({seq: 4, respProfileGet: {profile: stored}}),
        }, sent, log);
        assert.deepEqual(result.differences, key === "match" ? [] : [key]);
        const {events} = log.report();
        assert.deepEqual(events.map(e => e.operation), ["setProfile", "readback", "comparison"]);
        assert.equal(events[0].details.resp, "OK");
        assert.equal(events[0].details.sent.cooldownFan.time, 1400);
        assert.doesNotMatch(JSON.stringify(events), /PRIVATE|"id"/);
    }
});

test("failure, timeout, disconnect and empty readback never retry writes or record a match", async () => {
    for (const mode of ["rejected", "timeout", "disconnected", "readTimeout", "empty"]) {
        let writes = 0;
        const log = new Diagnostics();
        await assert.rejects(sendAndRead({
            setProfile: async () => {
                writes++;
                if (mode === "rejected") throw new Error("rejected");
                if (mode === "timeout") throw new IkawaCommandTimeoutError();
                return {resp: "OK"};
            },
            isConnected: () => mode !== "disconnected",
            getProfile: async () => {
                if (mode === "readTimeout") throw new IkawaCommandTimeoutError();
                return {};
            },
        }, sent, log));
        assert.equal(writes, 1);
        assert.ok(!log.report().events.some(e => e.operation === "comparison"));
    }
});

test("disconnect callback and command count once, gaps exclude stopped intervals", async () => {
    const log = new Diagnostics();
    const poll = () => log.track("poll", async () => ({respMachStatusGetAll: {time: 1}}));
    await poll();
    log.mark("stop");
    log.mark("start");
    await poll();
    await log.track("disconnect", async () => { log.mark("disconnected"); });
    assert.equal(log.report().summary.longestSampleGapMs, null);
    assert.equal(log.report().summary.disconnects, 1);
});

test("preserve distinct sensor channels without assuming which drives regulation", async () => {
    const log = new Diagnostics();
    log.setCurve(sent);
    const raw = {time: 300, tempAbove: 1600, tempBelow: 1800, tempAboveFiltered: 1590,
        tempBelowFiltered: 1790, pidSensor: 1, setpoint: 1755};
    await log.track("poll", async () => ({respMachStatusGetAll: raw}));
    const {details} = log.report().events[0];
    assert.deepEqual(details.raw, raw);
    assert.equal(details.tempBelowC, 180);
    assert.equal(details.setpointC, 175.5);
    assert.equal(details.linearRecipeC, 175);
    assert.equal(details.setpointMinusLinearRecipeC, 0.5);
    assert.ok(!("deviationC" in details));
});

test("usage counts one event per request and tracks rollover without clearing on export", async () => {
    const log = new Diagnostics(2);
    const updates = [];
    const unsubscribe = log.subscribe(() => updates.push(log.getSnapshot()));
    assert.equal(log.getSnapshot().count, 0);
    assert.equal(log.getSnapshot().oldest, undefined);
    const request = log.track("poll", async () => ({respMachStatusGetAll: {tempBelow: 0}}));
    const pending = log.getSnapshot();
    await request;
    assert.equal(pending.count, 1);
    assert.equal(log.getSnapshot(), pending);
    const second = log.mark("stop");
    assert.equal(log.getSnapshot().dropped, 0);
    const third = log.mark("start");
    const usage = log.getSnapshot();
    assert.deepEqual(usage, {count: 2, capacity: 2, dropped: 1, oldest: second.at, latest: third.at});
    assert.equal(log.report().events.length, usage.count);
    assert.equal(log.getSnapshot(), usage);
    unsubscribe();
    log.mark("stop");
    assert.equal(updates.length, 3);
});

test("preflight rejects activity, missing fields, disconnect and a late Live start before writing", async()=>{
    const {guardedTransfer}=await import("../src/ble/diagnostics.ts");
    for(const mode of ["idle","time","heater","fan","fanRpmMeasured","missing","timeout","disconnect","live","negativeReply","unknownReply"]){
        let writes=0, reads=0, connected=true, live=false;
        const client={
            isConnected:()=>connected,
            getStatus:async()=>{
                if(mode==="timeout")throw new IkawaCommandTimeoutError();
                connected=mode!=="disconnect";
                live=mode==="live";
                const status={time:0,heater:0,fan:0,state:2,[mode]:1};
                if(mode==="missing")delete status.time;
                return {respMachStatusGetAll:status};
            },
            setProfile:async()=>{writes++;return {resp:mode==="negativeReply"?"A":mode==="unknownReply"?undefined:"OK"}},
            getProfile:async()=>{reads++;return {respProfileGet:{profile:sent}}}
        };
        const result=guardedTransfer(client,sent,new Diagnostics(),undefined,()=>live);
        if(mode==="idle")assert.deepEqual((await result).differences,[]);
        else await assert.rejects(result);
        assert.equal(writes,Number(["idle","negativeReply","unknownReply"].includes(mode)),mode);
        assert.equal(reads,Number(mode==="idle"),mode);
    }
});
