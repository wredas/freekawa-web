import test from "node:test";
import assert from "node:assert/strict";
import {advance,development,sameSettings,nextStep} from "../src/utils/roastLog.ts";
import {readSample} from "../src/ble/temperature.ts";
const recipe={curve_points:[{x:3200,y:2370}],annotations:[{x:0,y:123}],meta_points:[{x:4300,y:190}]};
const batch={elapsed:2400,fc:2400,recipe};

test("live development uses actual elapsed time and freezes through cooling",()=>{
    assert.deepEqual(development(batch),{duration:0,ratio:"0.0%"});
    assert.deepEqual(development(advance(batch,3000)),{duration:600,ratio:"20.0%"});
    const end=advance(batch,3204);
    assert.deepEqual(development(end),{duration:800,ratio:"25.0%"});
    assert.equal(advance(end,4100),end);
    assert.equal(advance(end,0),end);
});
test("manual cooling, reset, undo, missing clock and zero",()=>{
    const early={...batch,elapsed:3000,end:"Marked cooling"};
    assert.equal(advance(early,3160),early);
    assert.equal(advance(batch,0).end,"Clock reset");
    assert.equal(development({...batch,fc:null}),null);
    assert.equal(development({elapsed:0,fc:0}),null);
    for(const time of [undefined,null,"",false,-1,"invalid"]) assert.equal(readSample({time}).validClock,false);
    assert.equal(readSample({time:"0"}).validClock,true);
});
test("compare all three curves, independent of title",()=>{
    assert.ok(sameSettings(recipe,{...recipe,profile_name:"copy"}));
    for(const k of Object.keys(recipe)) assert.ok(!sameSettings(recipe,{...recipe,[k]:[{x:0,y:0}]}));
});

test("preparation prioritises choice, validation, connection and readback",()=>{
    const step=changes=>nextStep({selected:true,connected:true,supported:true,busy:false,
        valid:true,matches:false,running:false,ticks:0,batch:null,...changes});
    assert.equal(step({selected:false,connected:false}),"choose");
    assert.equal(step({connected:false}),"connect");
    assert.equal(step({supported:false}),"unsupported");
    assert.equal(step({}),"send");
    assert.equal(step({matches:true}),"ready");
    assert.equal(step({matches:true,valid:false}),"edit");
    assert.equal(step({matches:true,busy:true}),"wait");
    assert.equal(step({matches:true,connected:false}),"connect");
});
test("live workflow takes priority and removes the prompt after first crack",()=>{
    const step=changes=>nextStep({running:true,ticks:2500,end:3200,batch:null,...changes});
    assert.equal(step({}),"crack");
    assert.equal(step({batch:{fc:2430}}),"watch");
    assert.equal(step({batch:{fc:null},running:false}),"resume");
    assert.equal(step({ticks:3210}),"cooling");
    assert.equal(step({batch:{fc:2430,end:"Profile end"}}),"save");
});
