import test from "node:test";
import assert from "node:assert/strict";
import {originals} from "../src/data/originals.ts";
import {originalCurve,findOriginals} from "../src/utils/originals.ts";
import {MIN_COOLDOWN_SECONDS,MAX_COOLDOWN_SECONDS,MAX_RAW_Y,MAX_ROAST_SECONDS} from "../src/rules.ts";

test("the embedded archive is self contained and deduplicated",()=>{
    assert.equal(originals.length,99);
    assert.equal(new Set(originals.map(r=>r.id)).size,99);
    assert.equal(new Set(originals.map(r=>r.coffee)).size,45);
    assert.equal(new Set(originals.map(r=>JSON.stringify([r.temp,r.fan]))).size,99);
    assert.doesNotMatch(JSON.stringify(originals),/https?:|device_token|share_token/);
    assert.deepEqual(originals.filter(r=>originalCurve(r).reviewOnly).map(r=>r.id),
        ["home-15","home-51","home-100","home-101"]);
    assert.equal(originals.filter(r=>originalCurve(r).adjusted).length,12);
});
test("editor points are independent and preserve the original targets",()=>{
    for(const r of originals){
        const before=structuredClone(r);
        const {points:p,reviewOnly,originalCooling}=originalCurve(r);
        const end=p.curve_points.at(-1).x;
        assert.deepEqual(p.curve_points.map(({x,y})=>[x,y]),r.temp);
        assert.deepEqual(p.annotations.map(({x,y})=>[x,y]),r.fan);
        assert.equal(p.annotations.at(-1).x,end);
        assert.equal(p.meta_points[0].x-end,Math.max(originalCooling,MIN_COOLDOWN_SECONDS*10));
        assert.ok(p.meta_points[0].x-end<=MAX_COOLDOWN_SECONDS*10);
        assert.ok(p.meta_points[0].x<=MAX_ROAST_SECONDS*10);
        assert.ok(p.curve_points.every(pt=>pt.y<=MAX_RAW_Y));
        if(!reviewOnly)assert.ok(r.temp.every(([x],i)=>!i||x>r.temp[i-1][0]));
        p.curve_points[0].y=0;
        p.annotations[0].y=0;
        p.meta_points[0].x=0;
        assert.deepEqual(r,before);
    }
});
test("filters distinguish fermentation from process, and exclude mislinked coffees",()=>{
    assert.equal(findOriginals("","All","Anaerobic").length,4);
    assert.equal(findOriginals("anaerobic","Filter","Natural")[0].coffee,"Koke G1 Natural, Ethiopia");
    assert.equal(findOriginals("anaerobic","Filter","Honey")[0].coffee,"Finca La Pradera, Colombia");
    assert.equal(findOriginals("boia","All","Natural").length,2);
    for(const coffee of ["Kemgin","Ayehu"])assert.deepEqual(findOriginals(coffee,"Espresso","All"),[]);
});

test("Experimental combines overlapping methods, including generically tagged coffees",()=>{
    const all=findOriginals("","All","Experimental");
    assert.equal(all.length,8);
    assert.deepEqual(findOriginals("experimental","All","All"),all);
    const byMethod=method=>findOriginals("","All","Experimental","All",method);
    assert.equal(byMethod("Anaerobic").length,4);
    assert.deepEqual(byMethod("Yeast"),byMethod("Infused"));
    assert.deepEqual(byMethod("Yeast").map(r=>r.id),["home-26","home-27"]);
    assert.deepEqual(byMethod("Supernatural").map(r=>r.id),["home-57","home-58"]);
    assert.deepEqual(byMethod("Other experimental").map(r=>r.id),["home-85","home-86"]);
    assert.equal(new Set(all.map(r=>r.id)).size,all.length);
});

test("variety combines with brew, process, method and search",()=>{
    const result=findOriginals("koke","Filter","Experimental","Heirloom","Anaerobic");
    assert.deepEqual(result.map(r=>r.id),["home-53"]);
    assert.deepEqual(findOriginals("","Filter","Natural","Heirloom","Yeast"),result);
    assert.equal(findOriginals("","All","Honey","Pacamara").length,2);
    assert.equal(findOriginals("","All","Experimental","Gesha").length,0);
    assert.equal(findOriginals("","All","All").length,99);
});
