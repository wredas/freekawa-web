import test from "node:test";
import assert from "node:assert/strict";
import { Recorder } from "../src/ble/recordings.ts";
import { readSample } from "../src/ble/temperature.ts";

test("full session retains early readings, gaps and independent profile across clock reset",()=>{
    const writes=[];
    const recorder=new Recorder(assert.fail,async(run,row)=>writes.push({run,row}));
    let name="Original";
    function add(session,time,at){
        const raw={time,tempBelow:500,fanRpmMeasured:0,credentials:"private"};
        recorder.append(session,{...readSample(raw),capturedAt:at},raw,()=>({name}));
    }
    for(let i=0;i<650;i++)add("R1",5*i,500*i);
    name="Edited";
    recorder.miss();
    add("R1",3250,325000);
    add("R1",3300,330000);
    add("R2",0,330500);
    recorder.close("Disconnected");
    assert.equal(writes[0].row.ticks,0);
    assert.equal(writes[0].row.setpoint,null);
    assert.equal(writes[0].row.actual,50);
    assert.equal(writes[0].row.raw.fanRpmMeasured,0);
    assert.equal(writes[0].row.raw.credentials,undefined);
    assert.equal(writes[652].run.count,652);
    assert.equal(writes[652].run.gaps,2);
    assert.equal(writes[652].run.recipe.name,"Original");
    assert.notEqual(writes[652].run.id,writes[653].run.id);
    assert.equal(writes[654].run.count,1);
    assert.equal(writes[654].run.end,"Disconnected");
});
test("storage failure warns without blocking Live or continuing a broken series",async()=>{
    let errors=0,writes=0;
    const recorder=new Recorder(()=>errors++,async()=>{writes++;throw Error("quota")});
    const add=()=>recorder.append("R1",readSample({time:10}),{},()=>null);
    add();
    await Promise.resolve();
    add();
    recorder.close("Disconnected");
    assert.equal(errors,1);
    assert.equal(writes,1);
});

test("pending storage includes the last sample and close until both settle",async()=>{
    const done=[];
    const recorder=new Recorder(assert.fail,()=>new Promise(resolve=>done.push(resolve)));
    recorder.append("R1",readSample({time:10}),{},()=>null);
    recorder.close("Disconnected");
    assert.equal(recorder.saving,true);
    done[0]();
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(recorder.saving,true);
    done[1]();
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(recorder.saving,false);
});
