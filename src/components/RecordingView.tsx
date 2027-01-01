import {useEffect,useState} from "react";
import {listRuns,readRun,type Recording,type Reading} from "../ble/recordings";
import {clock} from "../utils/editor";

const time=(ticks:number|null)=>ticks==null?"—":clock(Math.round(ticks/10)*10);
const temp=(v:number|null)=>v==null?"—":v.toFixed(1)+"°C";

function Plot({run,rows,fc}:{run:Recording;rows:Reading[];fc:number|null}){
    const [index,seek]=useState(0);
    const point=rows[Math.min(index,rows.length-1)];
    const x=(r:Reading)=>320*(r.at-run.start)/Math.max(1,run.last-run.start);
    const top=rows.reduce((max,r)=>Math.max(max,r.actual??0,r.setpoint??0),280);
    const y=(v:number)=>116-110*v/top;
    const crack=fc==null?null:rows.find(r=>r.ticks!=null&&r.ticks>=fc);
    function path(k:"actual"|"setpoint"){
        return rows.map((r,i)=>r[k]==null?"":(r.gap||rows[i-1]?.[k]==null?"M":"L")+x(r)+" "+y(r[k])).join(" ");
    }
    const raw=point.raw;
    return <>
        <p>{rows.length} readings · {time(rows[0].ticks)} – {time(rows[rows.length-1].ticks)} · {run.gaps} gaps<br/>
            {run.end||"Open or interrupted"} · Last reading {new Date(run.last).toLocaleTimeString()}</p>
        <svg viewBox="-4 0 328 122" role="img" aria-label="Measured temperature in orange and setpoint in white over elapsed time"
            style={{display:"block",width:"100%",background:"#242621",borderRadius:8}}>
            <path d="M0 30H320 M0 60H320 M0 90H320 M80 0V122 M160 0V122 M240 0V122" stroke="#ffffff25"/>
            <path d={path("setpoint")} fill="none" stroke="#eee" strokeDasharray="4 2"/>
            <path d={path("actual")} fill="none" stroke="#ff8247" strokeWidth="2"/>
            {crack&&<line x1={x(crack)} x2={x(crack)} y2="122" stroke="#90d5bb" strokeDasharray="2 2"/>}
            <line x1={x(point)} x2={x(point)} y2="122" stroke="#fff"/>
        </svg>
        <input aria-label="Inspect reading" style={{width:"100%",accentColor:"#d55720"}} type="range"
            min={0} max={rows.length-1} value={index} onChange={e=>seek(+e.target.value)}/>
        <div className="fk-meters">
            <div>Time<b>{time(point.ticks)}</b></div>
            <div>Actual<b>{temp(point.actual)}</b></div>
            <div>Setpoint<b>{temp(point.setpoint)}</b></div>
        </div>
        <p>Fan {raw.fanRpmMeasured??"—"} / {raw.fanRpmSetpoint??"—"} RPM · Fan raw {raw.fan??"—"}{point.gap?" · Gap before reading":""}</p>
        <button onClick={()=>{
            const url=URL.createObjectURL(new Blob([JSON.stringify({run,rows})],{type:"application/json"}));
            const a=document.createElement("a");
            a.href=url;a.download="ROASTWORKS-"+run.start+".json";a.click();
            setTimeout(()=>URL.revokeObjectURL(url),30000);
        }}>Export readings (JSON)</button>
    </>;
}

export function Trace({id,fc=null,label="Live recording"}:{id:string;fc?:number|null;label?:string}){
    const [open,set]=useState(false);
    const [version,refresh]=useState(0);
    const [trace,show]=useState<Awaited<ReturnType<typeof readRun>>|null>(null);
    const [error,fail]=useState(false);
    useEffect(()=>{
        if(!open){show(null);return}
        let active=true;
        fail(false);
        readRun(id).then(t=>{if(active)show(t)},()=>{if(active)fail(true)});
        return ()=>{active=false};
    },[open,id,version]);
    return <details onToggle={e=>set(e.currentTarget.open)}>
        <summary>{label}</summary>
        {error?<p>Recording unavailable on this device.</p>:trace?<Plot {...trace} fc={fc}/>:<p>Loading…</p>}
        {(error||!trace?.run.end)&&<button onClick={()=>refresh(v=>v+1)}>Refresh</button>}
    </details>;
}

export function Unlinked({linked,current}:{linked:string[];current?:string}){
    const [runs,set]=useState<Recording[]|null>([]);
    useEffect(()=>{
        let active=true;
        listRuns().then(r=>{if(active)set(r)},()=>{if(active)set(null)});
        return ()=>{active=false};
    },[current]);
    const other=runs?.filter(r=>!linked.includes(r.id));
    return <article className="fk-box"><h3>Live recordings</h3>
        <p>{other?"Live saves readings in this browser. Recordings linked to saved batches appear above.":"Recording storage unavailable."}</p>
        {other?.map(r=><Trace key={r.id} id={r.id} label={new Date(r.start).toLocaleString()+" · "+(r.recipe?.name||"Unknown profile")}/>)}
    </article>
}
