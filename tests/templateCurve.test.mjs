import test from "node:test";
import assert from "node:assert/strict";
import protobuf from "protobufjs";
import {NEW_PROFILE_TEMPLATES} from "../src/data/newProfileTemplates.ts";
import {templateCurve} from "../src/utils/templateCurve.ts";
const schema=protobuf.loadSync("public/proto/ikawa_profile.proto").lookupType("ikawa.IkawaProfile");
test("all sixty template combinations provide preview and editor points",()=>{
    const seen=new Set();
    for(const t of NEW_PROFILE_TEMPLATES){
        seen.add([t.category,t.process,t.roastDegree,t.developmentTime].join("/"));
        const p=templateCurve(schema,t.roastProfileLink);
        assert.ok(p,t.name);
        const end=p.curve_points.at(-1).x;
        assert.equal(p.annotations.at(-1).x,end);
        assert.ok(p.meta_points[0].x>end);
        assert.deepEqual(p.curve_points[0],{x:0,y:500});
        const raw=schema.decode(Buffer.from(t.roastProfileLink.split("?").pop(),"base64"));
        assert.deepEqual(p.curve_points,raw.curvePoints.map(({x,y})=>({x,y})));
    }
    assert.equal(seen.size,60);
});
test("no preview for missing schema or bad data",()=>{
    assert.equal(templateCurve(null,""),null);
    assert.equal(templateCurve(schema,"invalid"),null);
});
