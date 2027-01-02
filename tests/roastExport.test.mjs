import test from "node:test";
import assert from "node:assert/strict";
import {Recorder} from "../src/ble/recordings.ts";
import {editorSnapshot} from "../src/ble/sessions.ts";
import {readSample} from "../src/ble/temperature.ts";
import {exportRoast,readingsCsv,savedRecipe} from "../src/utils/roastExport.ts";

const recipe={version:1,profile_name:"Lot #1",device_token:"secret",metadata:{farm:"Farm",share_token:"secret",short_id:"secret"},
    curve_points:[{x:0,y:500},{x:3000,y:2531}],annotations:[{x:0,y:200}],meta_points:[{x:3700,y:180}]};
const batch={when:1700000000000,elapsed:3000,fc:2550,end:"Profile end",recipe,green:"50",roasted:"43.2",notes:"Mango, lime\nSweet",score:"8"};

test("exports long linked Live runs and the saved roast independently of the rolling chart",async()=>{
    const store=new Map();
    const recorder=new Recorder(()=>assert.fail(),async(run,row)=>{
        const rows=store.get(run.id)?.rows??[];
        if(row)rows.push(row);
        store.set(run.id,{run,rows});
    });
    const first=structuredClone(recipe);
    for(let i=0;i<800;i++){
        const raw={time:i*5,tempBelow:i===77?undefined:i===78?"bad":i,setpoint:2020,fanRpmMeasured:4800,heater:7};
        if(i===90)recorder.miss();
        recorder.append(i<400?"one":"two",{...readSample(raw),capturedAt:batch.when+i*500},raw,()=>editorSnapshot(first));
        first.profile_name="Lot #2";
    }
    recorder.close("Live stopped");
    const saved=JSON.parse(JSON.stringify({...batch,recordings:[...store.keys()]}));
    const data=await exportRoast(saved,async id=>structuredClone(store.get(id)));
    const copy=JSON.parse(JSON.stringify(data));
    assert.equal(copy.recordings.length,2);
    const [a,b]=copy.recordings;
    assert.equal(a.readings.length,400);
    assert.equal(a.readings[0].tempBelowC,0);
    assert.equal(a.readings[77].tempBelowC,null);
    assert.equal(a.readings[78].tempBelowC,null);
    assert.equal(a.readings[90].gapBefore,true);
    assert.equal(b.readings.at(-1).deviceSeconds,399.5);
    assert.equal(b.readings.at(-1).raw.heater,7);
    assert.equal(a.loadedRecipeAtFirstReading.name,"Lot #1");
    assert.equal(b.loadedRecipeAtFirstReading.name,"Lot #2");
    saved.recipe.curve_points[0].y=990;
    assert.equal(data.batch.loadedRecipeAtLog.inletTargets[0].celsius,50);
    assert.equal(copy.batch.loadedRecipeAtLog.cooling[0].seconds,370);
    assert.equal(copy.batch.developmentSeconds,45);
    assert.equal(copy.batch.dtrPercent,15);
    assert.equal(copy.batch.weightLossPercent,13.6);
    assert.equal(copy.batch.weightLossGrams,6.8);
    assert.equal(copy.batch.ratingOutOf10,8);
    assert.equal(copy.batch.notes,batch.notes);
    assert.doesNotMatch(JSON.stringify(data),/secret|device_token|share_token|short_id/);
    const csv=readingsCsv(data).trim().split("\r\n");
    assert.equal(csv.length,801);
    assert.equal(csv[78].split(",")[5],"");
    assert.equal(csv.at(-1).split(",")[3],"399.5");
    assert.equal(csv[1].split(",").length,csv[0].split(",").length);
    assert.match(csv[1],/6.8,13.6,8$/);
    assert.match(data.warnings.join(" "),/gaps/);
});

test("incomplete and missing runs are explicit and a partial export preserves all available data",async()=>{
    const partial=await exportRoast({...batch,recordings:["gone","ok","ok"],end:"Disconnected"},async id=>{
        if(id==="gone")throw Error("unavailable");
        return {run:{start:0,last:2,count:3,gaps:0,recipe:null},rows:[10,0].map((ticks,index)=>
            ({ticks,index,at:index,gap:false,raw:{fan:"=1+1",address:"secret"}}))};
    });
    assert.equal(partial.recordings.length,2);
    assert.equal(partial.recordings[0].unavailable,true);
    assert.equal(partial.recordings[1].readings.length,2);
    for(const text of ["unavailable","open or interrupted","missing samples","clock reset","duration"])
        assert.ok(partial.warnings.some(w=>w.includes(text)));
    assert.doesNotMatch(readingsCsv(partial),/=1\+1/);
    assert.doesNotMatch(JSON.stringify(partial),/secret/);
});

test("older batch without readings, weights or first crack remains exportable",async()=>{
    const data=await exportRoast({...batch,green:"",roasted:"",score:"",fc:null,recipe:null},()=>assert.fail());
    assert.equal(data.batch.weightLossPercent,null);
    assert.equal(data.batch.dtrPercent,null);
    assert.equal(data.batch.ratingOutOf10,null);
    assert.equal(data.recordings.length,0);
    assert.equal(data.warnings.length,2);
    assert.equal(savedRecipe(batch).inletTargets[1].celsius,253.1);
});

test("optional capacity leaves weights alone without inferring models from old weights",async()=>{
    const {home}=await import("../src/utils/home.ts");
    assert.equal(home(null).green,undefined);
    assert.equal(home(50).green,undefined);
    assert.equal(home(100).green,undefined);
    const legacy=await exportRoast(batch,()=>assert.fail());
    assert.equal(legacy.batch.model,null);
    assert.equal(legacy.batch.greenGrams,50);
    const data=await exportRoast({...batch,...home(100),green:"92.5"},()=>assert.fail());
    assert.equal(data.batch.model,"Home 2.0");
    assert.equal(data.batch.capacityGrams,100);
    assert.equal(data.batch.greenGrams,92.5);
    assert.deepEqual(data.batch.loadedRecipeAtLog,legacy.batch.loadedRecipeAtLog);
});
