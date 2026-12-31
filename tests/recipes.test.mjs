import test from 'node:test';
import assert from 'node:assert/strict';
import { templateSummary } from "../src/utils/templateSummary.ts";
import protobuf from 'protobufjs';
import { NEW_PROFILE_TEMPLATES as templates } from '../src/data/newProfileTemplates.ts';
import { base64ToUint8Array } from '../src/utils/base64.ts';
import { clampMetaPoints, alignLastAirflowPoint } from '../src/utils/points.ts';
import { toProtoProfile } from '../src/utils/encode.ts';
import * as rules from '../src/rules.ts';

const schema = protobuf.loadSync('public/proto/ikawa_profile.proto').lookupType('ikawa.IkawaProfile');
const decode = bytes => schema.decode(bytes).toJSON();
const normalized = (points, end) => clampMetaPoints(points, rules.MAX_ROAST_SECONDS * 10,
    end, rules.MIN_COOLDOWN_SECONDS * 10, true, rules.META_AIRFLOW_MIN_RAW,
    rules.META_AIRFLOW_MAX_RAW, rules.MAX_COOLDOWN_SECONDS * 10);

test('one unique recipe per picker combination', () => {
    assert.equal(templates.length, 60);
    assert.equal(new Set(templates.map(t => t.id)).size, 60);
    for (const process of ['Natural', 'Washed'])
        for (const category of ['Filter', 'Espresso'])
            for (const roastDegree of ['Light', 'Light-Medium', 'Medium', 'Medium-Dark', 'Dark'])
                for (const developmentTime of ['Low', 'Medium', 'High'])
                    assert.equal(templates.filter(t => t.process === process &&
                        t.category === category && t.roastDegree === roastDegree &&
                        t.developmentTime === developmentTime).length, 1);
});

test('all templates preserve curve values through the legacy encoder', () => {
    for (const t of templates) {
        const p = decode(base64ToUint8Array(t.roastProfileLink));
        assert.ok(p.curvePoints.length >= 2 && p.curvePoints.length <= 7, t.name);
        assert.ok(p.annotations.length >= 1 && p.annotations.length <= 3, t.name);
        assert.equal(p.metaPoints.length, 1, t.name);
        const encoded = schema.encode(toProtoProfile({
            profile_name: t.name, curve_points: p.curvePoints,
            annotations: alignLastAirflowPoint(p.annotations, p.curvePoints),
            meta_points: p.metaPoints,
        })).finish();
        const back = decode(encoded);
        assert.equal(back.profileName, t.name);
        for (const key of ['curvePoints', 'annotations', 'metaPoints'])
            assert.deepEqual(back[key], p[key], t.name);
    }
});

test('audit cooldown adjustments separately from encoding', t => {
    const adjusted = [];
    for (const template of templates) {
        const p = decode(base64ToUint8Array(template.roastProfileLink));
        const end = p.curvePoints.at(-1).x;
        const [raw] = p.metaPoints;
        const [out] = normalized(p.metaPoints, end);
        assert.ok(out.x >= end + 700 && out.x <= Math.min(7200, end + 1800));
        assert.ok(out.y >= 180 && out.y <= 225);
        if (out.x !== raw.x || out.y !== raw.y) adjusted.push(template.name);
    }
    t.diagnostic('Cooldown adjusted in ' + adjusted.length + ' templates: ' + adjusted.join(', '));
});

test('airflow follows a moved endpoint without modifying the input', () => {
    const fan = [{ x: 0, y: 210 }, { x: 2000, y: 190 }];
    assert.deepEqual(alignLastAirflowPoint(fan, [{ x: 2500, y: 1930 }]),
        [{ x: 0, y: 210 }, { x: 2500, y: 190 }]);
    assert.equal(fan[1].x, 2000);
});

test('cooldown clamps time and power including the total timeline boundary', () => {
    assert.deepEqual(normalized([{ x: 4299, y: 179 }], 3600), [{ x: 4300, y: 180 }]);
    assert.deepEqual(normalized([{ x: 5401, y: 226 }], 3600), [{ x: 5400, y: 225 }]);
    assert.deepEqual(normalized([{ x: 7201, y: 200 }], 6500), [{ x: 7200, y: 200 }]);
});

test('picker shows roast time excluding cooldown and peak target before drop', () => {
    const link = templates.find(t => t.name === 'Natural Filter Light (High Dev)').roastProfileLink;
    assert.equal(templateSummary(schema, link), 'Roast time 6:46 · Peak target 255.6 °C');
    assert.equal(templateSummary(null, link), null);
    assert.equal(templateSummary(schema, ''), null);
    for (const t of templates)
        assert.match(templateSummary(schema, t.roastProfileLink), /^Roast time \d+:\d{2} · Peak target \d+\.\d °C$/, t.name);
});

import { mapProfileToDeviceProfile } from "@freekawa/ikawa-home-protocol";
test("original Home URLs still decode for direct device mapping without link generation",()=>{
    for (const template of templates) {
        const token=template.roastProfileLink.split("?").at(-1);
        const data=decode(base64ToUint8Array("https://share.ikawa.support/profile_home/?"+token));
        const end=data.curvePoints.at(-1).x;
        const mapped=mapProfileToDeviceProfile({
            version:1,profileName:template.name,curvePoints:data.curvePoints,
            airflowPoints:alignLastAirflowPoint(data.annotations,data.curvePoints),
            cooldownPoints:normalized(data.metaPoints,end),metadata:{}
        },{schema:1});
        assert.ok(mapped,template.name);
    }
});
