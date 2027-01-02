import {home} from "./home.ts";
import {development,weights,type Batch} from "./roastLog.ts";
import {editorSnapshot,type EditorSnapshot} from "../ble/sessions.ts";
import type {readRun,Reading} from "../ble/recordings.ts";

function snapshot(p:EditorSnapshot){
    const fan=({x,y}:{x:number;y:number})=>({seconds:x/10,fanRaw:y});
    return {
        name:p.name,version:p.version,origin:p.origin,farm:p.farm,
        inletTargets:p.curvePoints.map(({x,y})=>({seconds:x/10,celsius:y/10})),
        airflow:p.airflowPoints.map(fan),cooling:p.cooldownPoints.map(fan),
        markers:p.markers?.map(m=>({stage:m.stage,label:m.label,seconds:m.time_raw/10})),
        cooldownMinimumEnforced:p.cooldownMinimumEnforced,
    };
}

export function savedRecipe(b:Batch){
    return b.recipe?snapshot(editorSnapshot(b.recipe)):null;
}

function sample(r:Reading){
    const {time,fan,state,heater,setpoint,boardTemp,tempBelow,tempBelowFiltered,
        fanRpmMeasured,fanRpmSetpoint,fanPower,relayState,pidSensor,rorBelow}=r.raw;
    return {
        index:r.index,capturedAt:new Date(r.at).toISOString(),
        deviceSeconds:r.ticks==null?null:r.ticks/10,gapBefore:r.gap,
        tempBelowC:r.actual??null,setpointC:r.setpoint??null,
        raw:{time,fan,state,heater,setpoint,boardTemp,tempBelow,tempBelowFiltered,
            fanRpmMeasured,fanRpmSetpoint,fanPower,relayState,pidSensor,rorBelow}
    };
}

export async function exportRoast(b:Batch,read:typeof readRun){
    const dev=development(b);
    const warnings:string[]=[];
    const ids=[...new Set(b.recordings)];
    const {greenGrams,roastedGrams,loss}=weights(b);
    if(!b.recipe)warnings.push("No recipe snapshot saved for this batch.");
    if(!ids.length)warnings.push("No Live recording linked to this batch.");
    if(b.end==="Disconnected"||b.end==="Clock reset"||!b.end)
        warnings.push("The logged duration may not represent the full roast.");
    const recordings=[];
    for(const [index,id] of ids.entries()){
        const number=index+1;
        const data=await read(id).catch(()=>null);
        if(!data || !data.rows.length){
            warnings.push("Recording "+number+" is unavailable.");
            recordings.push({number,unavailable:true,readings:[]});
            continue;
        }
        const {run,rows}=data;
        const warn=(message:string)=>warnings.push("Recording "+number+" "+message);
        if(!run.end)warn("is open or interrupted. Only readings saved so far are included.");
        if(run.end==="Disconnected")warn("ended on disconnect.");
        if(run.gaps||rows.some(r=>r.gap))warn("contains gaps.");
        if(rows.length!==run.count||rows.some((r,i)=>r.index!==i))warn("is missing samples.");
        if(rows.some((r,i)=>i>0&&r.ticks!=null&&r.ticks<(rows[i-1].ticks??0)))
            warn("contains a device clock reset and may span multiple batches.");
        recordings.push({
            number,startedAt:new Date(run.start).toISOString(),lastReadingAt:new Date(run.last).toISOString(),
            end:run.end??null,expectedSamples:run.count,gaps:run.gaps,
            loadedRecipeAtFirstReading:run.recipe?snapshot(run.recipe):null,readings:rows.map(sample),
        });
    }
    return {
        format:"FreeKawa.roast.v1",exportedAt:new Date().toISOString(),
        batch:{
            model:home(b.capacityGrams).model,capacityGrams:home(b.capacityGrams).capacityGrams,
            loggedAt:new Date(b.when).toISOString(),endReason:b.end??null,
            durationSeconds:b.elapsed/10,firstCrackSeconds:b.fc==null?null:b.fc/10,
            developmentSeconds:dev?dev.duration/10:null,
            dtrPercent:dev?Number((dev.duration*100/b.elapsed).toFixed(2)):null,
            greenGrams,roastedGrams,weightLossGrams:loss?.grams??null,weightLossPercent:loss?.percent??null,
            ratingOutOf10:b.score?Number(b.score):null,notes:b.notes,
            loadedRecipeAtLog:savedRecipe(b),
        },
        conventions:{
            timestamps:"UTC. loggedAt is when logging began, not the physical roast start.",
            recipe:"Loaded profile snapshots, not the current editor. Seconds from profile start including cooling. Fan raw 0–255.",
            recordings:"All readings in each linked Live segment, possibly including preheat, cooling or other batches.",
            signals:"tempBelowC is a reported sensor of unconfirmed location. setpointC is device-reported. raw contains protocol values without unit conversion.",
        },
        warnings,recordings
    };
}

type RoastExport=Awaited<ReturnType<typeof exportRoast>>;
// CSV contains numeric telemetry, fixed model labels and ISO timestamps. Free text stays in JSON.
export function readingsCsv(data:RoastExport){
    const b=data.batch;
    const columns=["segment","index","captured_at_utc","device_s","gap_before","temp_below_c","setpoint_c",
        "fan_raw","fan_rpm","fan_target_rpm","heater_raw","state_raw","roast_s","first_crack_s","development_s",
        "dtr_pct","model","capacity_g","green_g","roasted_g","loss_g","loss_pct","rating_out_of_10"];
    const numeric=(n:unknown)=>typeof n==="number"&&Number.isFinite(n)?n:
        typeof n==="string"&&/^-?\d+(\.\d+)?$/.test(n)?Number(n):null;
    const lines=[columns.join(",")];
    for(const segment of data.recordings)for(const r of segment.readings){
        const {fan,fanRpmMeasured,fanRpmSetpoint,heater,state}=r.raw;
        lines.push([segment.number,r.index,r.capturedAt,r.deviceSeconds,Number(r.gapBefore),r.tempBelowC,r.setpointC,
            ...[fan,fanRpmMeasured,fanRpmSetpoint,heater,state].map(numeric),b.durationSeconds,b.firstCrackSeconds,
            b.developmentSeconds,b.dtrPercent,b.model,b.capacityGrams,b.greenGrams,b.roastedGrams,b.weightLossGrams,b.weightLossPercent,b.ratingOutOf10].join(","));
    }
    return lines.join("\r\n")+"\r\n";
}
