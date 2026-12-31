import {useEffect, useState} from "react";
import type {IkawaProfile as Recipe} from "../types/profile";
import {advance, development, sameSettings, type Batch} from "../utils/roastLog";
import {clock} from "../utils/editor";
import type {LiveSample} from "../ble/temperature";

type Store = {recipes:Recipe[], batches:Batch[]};
const key = "fk01.roastFlow.v1";
function read():Store {
    const data = JSON.parse(localStorage.getItem(key) || '{"recipes":[],"batches":[]}');
    if (!Array.isArray(data.recipes) || !Array.isArray(data.batches)) throw Error();
    return data;
}
const name = (p:Recipe|null) => p?.profile_name || (p?"Untitled recipe":"Unknown profile");
const mmss = (ticks:number) => clock(Math.round(ticks/10)*10);
function Preview({recipe}:{recipe:Recipe}){
    const points=recipe.curve_points;
    const end=points[points.length-1]?.x;
    if(!end)return null;
    const top=Math.max(2600,...points.map(pt=>pt.y));
    const line=points.map(pt=>[pt.x/end*320,84-80*pt.y/top].join(",")).join(" ");
    return <svg viewBox="-4 -4 328 94" role="img" aria-label="Target temperature over roast time"
        style={{display:"block",width:"100%",maxHeight:150,background:"#242621",borderRadius:8}}>
        <path d="M0 21H320 M0 42H320 M0 63H320 M80 0V84 M160 0V84 M240 0V84" stroke="#ffffff20"/>
        <polyline points={line} fill="none" stroke="#ff8247" strokeWidth="2" strokeLinejoin="round"/>
    </svg>
}
function Metrics({batch:b}:{batch:Batch}){
    const dev=development(b);
    return <div className="fk-meters">
        <div>Roast<b>{mmss(b.elapsed)}</b></div>
        <div>First crack<b>{b.fc==null?"—":mmss(b.fc)}</b></div>
        <div>Development<b>{dev?mmss(dev.duration):"—"}</b></div>
        <div>DTR<b>{dev?.ratio??"—"}</b></div>
    </div>;
}
function Review({batch,save,repeat}:{batch:Batch;save:(b:Batch)=>void;repeat:(p:Recipe)=>void}){
    const [b,set]=useState(batch);
    const loss=Number(b.green)>0 && Number(b.roasted)>0 && +b.roasted<+b.green
        ? ((1-Number(b.roasted)/Number(b.green))*100).toFixed(1)+"%" : "—";
    return <article className="fk-box">
        <small>{new Date(b.when).toLocaleString()} · {b.end}</small>
        <h3>{name(b.recipe)}</h3><Metrics batch={b}/>
        <div className="fk-row">
            {b.recipe && <button className="primary" onClick={()=>repeat(b.recipe!)}>Repeat</button>}
            <span>Loss {loss} · {b.score?b.score+"/10":"Unrated"}</span>
        </div>
        <details><summary>Weights &amp; cupping notes</summary>
            <form onSubmit={event=>{event.preventDefault();save(b)}}>
                <div className="fk-row">
                    {(["green","roasted","score"] as const).map(field=><label key={field}>
                        {{green:"Green (g)",roasted:"Roasted (g)",score:"Rating / 10"}[field]}
                        <input type="number" step={field==="score"?1:0.1} min={field==="score"?1:0.1}
                            max={field==="score"?10:field==="green"?50:Math.round(+b.green*10-1)/10}
                            value={b[field]} onChange={e=>set({...b,[field]:e.target.value})}/>
                    </label>)}
                </div>
                <label>Notes<textarea value={b.notes} onChange={e=>set({...b,notes:e.target.value})}/></label>
                <button>Save details</button>
            </form>
        </details>
    </article>
}

export function useRoastFlow(p:{
    selected:Recipe|null; loaded:Recipe|null; connected:boolean; running:boolean;
    sample:LiveSample|null; select:(r:Recipe,edit:boolean)=>void;
    library:()=>void; create:()=>void; transfer:()=>void; history:()=>void;
}){
    const [data,setData]=useState<Store|null>(()=>{try{return read()}catch{return null}});
    const [message,notify]=useState("");
    const [batch,setBatch]=useState<Batch|null>(null);
    const {selected,loaded,sample,running,connected}=p;
    const ticks=sample?.validClock?Math.round(sample.roastTimeSeconds*10):0;
    useEffect(()=>{
        if(!connected) setBatch(b=>b&&!b.end?{...b,end:"Disconnected"}:b);
        else if(running && sample?.validClock) setBatch(b=>b?advance(b,ticks):null);
    },[sample,connected,running,ticks]);

    function persist(update:(s:Store)=>Store,notice:string){
        try {
            const next=update(read());
            localStorage.setItem(key,JSON.stringify(next));
            setData(next); notify(notice);return true;
        }catch{notify("Could not save. Check browser storage.");return false}
    }
    function saveRecipe(){
        if(!selected)return;
        persist(s=>({...s,recipes:[structuredClone(selected),...s.recipes.filter(r=>JSON.stringify(r)!==JSON.stringify(selected))]}),"Recipe saved in Library.");
    }
    function saveBatch(b:Batch){
        return persist(s=>({...s,batches:[b,...s.batches.filter(i=>i.when!==b.when)].sort((a,b)=>b.when-a.when)}),"Batch saved on this device.");
    }
    function mark(first:boolean){
        if(!running||!sample||!ticks||Date.now()-sample.capturedAt>=2000){
            notify("Waiting for a fresh roast time.");return;
        }
        const b=advance(batch??{recipe:structuredClone(loaded),when:Date.now(),elapsed:0,fc:null,
            green:"50",roasted:"",notes:"",score:""},ticks);
        if(b.end){setBatch(b);return}
        notify("");
        setBatch(first?{...b,fc:b.elapsed}:batch?{...b,end:"Marked cooling"}:b);
    }
    const match=selected && loaded && sameSettings(selected,loaded);
    const select=(r:Recipe,edit=false)=>{
        if (selected && (edit || JSON.stringify(selected)!==JSON.stringify(r))
            && !data?.recipes.some(saved=>JSON.stringify(saved)===JSON.stringify(selected))
            && !confirm("Replace the unsaved editor recipe? Cancel to save it first.")) return;
        notify("");
        p.select(structuredClone(r),edit);
    };
    const review=(b:Batch)=><Review key={b.when} batch={b} save={saveBatch} repeat={r=>select(r)}/>;
    useEffect(()=>{
        if(!batch)return;
        const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue=true};
        window.addEventListener("beforeunload",warn);
        return ()=>window.removeEventListener("beforeunload",warn);
    },[!!batch]);
    const ready=connected && running && ticks>0 && (!loaded || ticks<(loaded.curve_points.slice(-1)[0]?.x||Infinity));
    return {
        locked:!!batch&&!batch.end,
        notice:(!data||message)&&<div role="status" className="fk-row">{message||"Local storage unavailable."}<button onClick={()=>notify("")}>OK</button></div>,
        saveRecipe,
        roast:<>
            {!batch && <article className="fk-box">
                <small>Selected recipe</small><h3>{selected?name(selected):"Choose a recipe"}</h3>
                {selected&&!running&&<Preview recipe={selected}/>}
                {selected&&<p>{mmss(selected.curve_points.slice(-1)[0]?.x??NaN)} roast · {selected.curve_points.length} temperature points</p>}
                <p>On roaster (last read) · {connected?loaded?name(loaded):"Read profile to check":"Disconnected"} {loaded&&selected&&(match?" · ✓ Curves match":" · Different curves")}</p>
                <div className="fk-row">
                    <button onClick={p.library}>{selected?"Change recipe":"Library"}</button>
                    {selected&&!match&&connected&&<button className="primary" onClick={p.transfer}>Review &amp; send</button>}
                    {!selected&&<button className="primary" onClick={p.create}>New recipe</button>}
                </div>
                {match&&<p>Start on the roaster. Tap Live to follow the batch.</p>}
            </article>}
            {(running||batch)&&<article className="fk-box">
                <small>{batch?.end|| (running?"Live log":"Log paused")} · {name(batch?batch.recipe:loaded)}</small>
                {batch&&<Metrics batch={batch}/>}
                {batch?.end?<div className="fk-row">
                    <button className="primary" onClick={()=>{if(saveBatch(batch)){setBatch(null);p.history()}}}>Save &amp; view history</button>
                </div>:<>
                    <div className="fk-row">
                        {!batch&&<button disabled={!ready} onClick={()=>mark(false)}>Log batch</button>}
                        {batch?.fc!=null?<button onClick={()=>setBatch({...batch,fc:null})}>Undo first crack</button>:
                        <button className="primary" disabled={!ready} onClick={()=>mark(true)}>Mark first crack</button>}
                        {batch&&<button disabled={!running} onClick={()=>mark(false)}>Mark cooling</button>}
                    </div>
                    <p>{!running?"Resume Live to continue.":!ready?"Waiting for roast time.":loaded?"Log stops at recipe end. Mark cooling if it starts early.":"No profile read. Mark cooling manually."} Logging only.</p>
                </>}
                {batch&&<button onClick={()=>{if(confirm("Discard this unsaved log?"))setBatch(null)}}>Discard log</button>}
            </article>}
        </>,
        last:!batch&&!running&&data?.batches.length?<><h3>Last batch</h3>{review(data.batches[0])}</>:null,
        library:<>
            <div className="fk-row"><h3>Recipes on this device</h3><button className="primary" onClick={p.create}>New recipe</button></div>
            {selected&&<article className="fk-box"><small>Current editor</small><h3>{name(selected)}</h3>
                <div className="fk-row"><button onClick={saveRecipe}>Save recipe</button><button onClick={()=>select(selected,true)}>Edit a copy</button></div></article>}
            {data?.recipes.map((r,i)=><article className="fk-box" key={i}><small>{mmss(r.curve_points.slice(-1)[0]?.x??NaN)} roast</small>
                <h3>{name(r)}</h3><div className="fk-row"><button className="primary" onClick={()=>select(r)}>Select for roast</button>
                <button onClick={()=>select(r,true)}>Edit a copy</button></div></article>)}
        </>,
        history:<>{data?.batches.length?data.batches.map(review):<p>No batches yet. Start Live and log a batch in Roast.</p>}</>
    }
}
