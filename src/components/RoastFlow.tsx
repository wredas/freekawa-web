import {copyEntry,copyName,type Entry,nameError,NameConflict,upgradeLibrary,LibraryConflict,saveEntry} from "../utils/library";
import {generateDeviceToken} from "../utils/deviceToken";
import {Trace,Unlinked} from "./RecordingView";
import {useEffect, useState} from "react";
import type {IkawaProfile as Recipe} from "../types/profile";
import {advance, development, nextStep, sameSettings, type Batch} from "../utils/roastLog";
import {clock} from "../utils/editor";
import type {LiveSample} from "../ble/temperature";

type Store = {recipes:Entry[], batches:Batch[]};
const key = "fk01.roastFlow.v1";
function read():Store {
    const data = JSON.parse(localStorage.getItem(key) || '{"recipes":[],"batches":[]}');
    if (!Array.isArray(data.recipes) || !Array.isArray(data.batches)) throw Error();
    if(data.recipes.length && data.recipes.every((r:Recipe)=>Array.isArray(r.curve_points))){
        data.recipes=upgradeLibrary(data.recipes);
        localStorage.setItem(key,JSON.stringify(data));
    }
    if(!data.recipes.every((e:Entry)=>e.id && e.recipe))throw Error();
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
function Review({batch,save,repeat,primary,pending=false}:{pending?:boolean;primary:boolean;batch:Batch;save:(b:Batch)=>void;repeat:(p:Recipe)=>void}){
    const [b,set]=useState(batch);
    const loss=Number(b.green)>0 && Number(b.roasted)>0 && +b.roasted<+b.green
        ? ((1-Number(b.roasted)/Number(b.green))*100).toFixed(1)+"%" : "—";
    return <article className="fk-box">
        <small>{new Date(b.when).toLocaleString()} · {b.end}</small>
        <h3>{name(b.recipe)}</h3><Metrics batch={b}/>
        <div className="fk-row">
            {!pending && b.recipe && <button className={primary?"primary":""} onClick={()=>repeat(b.recipe!)}>Repeat roast</button>}
            <span>Loss {loss} · {b.score?b.score+"/10":"Unrated"}</span>
        </div>
        {b.recordings?.map((id,i)=><Trace key={id} id={id} fc={b.fc} label={"Live recording"+(b.recordings!.length>1?" "+(i+1):"")}/>)}
        <form onSubmit={event=>{event.preventDefault();save(b)}}>
            <details open={pending || undefined}><summary>Weights &amp; cupping notes</summary>
                <div className="fk-row">
                    {(["green","roasted","score"] as const).map(field=><label key={field}>
                        {{green:"Green (g)",roasted:"Roasted (g)",score:"Rating / 10"}[field]}
                        <input type="number" step={field==="score"?1:0.1} min={field==="score"?1:0.1}
                            max={field==="score"?10:field==="green"?50:Math.round(+b.green*10-1)/10}
                            value={b[field]} onChange={e=>set({...b,[field]:e.target.value})}/>
                    </label>)}
                </div>
                <label>Notes<textarea value={b.notes} onChange={e=>set({...b,notes:e.target.value})}/></label>
                {!pending&&<button>Save details</button>}
            </details>
            {pending&&<div className="fk-row"><button className="primary">Save roast</button></div>}
        </form>
    </article>
}

function EditorActions({draft,recipes,ownId,valid,save,roast}:{
    draft:Recipe; recipes:Entry[]; ownId?:string; valid:boolean; save:(variant?:string)=>boolean; roast:()=>void;
}){
    const [variant,setVariant]=useState<string|null>(null);
    if(variant!==null){
        const taken=nameError(recipes,variant);
        return <form className="fk-box" onSubmit={e=>{
            e.preventDefault();
            if(valid && !taken && variant.trim() && save(variant))setVariant(null);
        }}>
            <label>New recipe name
                <input autoFocus required value={variant} onChange={e=>setVariant(e.target.value)}/>
            </label>
            {taken&&<p role="status">{taken}</p>}
            <div className="fk-row">
                <button className="primary" disabled={!valid||!!taken}>Save as new recipe</button>
                <button type="button" onClick={()=>setVariant(null)}>Cancel</button>
            </div>
        </form>;
    }
    const problem=nameError(recipes,draft.profile_name,ownId);
    return <div className="fk-row">
        {problem&&<div role="status">{problem} Change Coffee name in Recipe details &amp; settings or use Save as…</div>}
        <button className="primary" disabled={!valid||!!problem} onClick={()=>save()}>Save</button>
        <button disabled={!valid} onClick={()=>setVariant(copyName(recipes,draft))}>Save as…</button>
        <button disabled={!valid} onClick={roast}>Use for roast →</button>
    </div>;
}

export function useRoastFlow(p:{
    source:Entry|null; setSource:(s:Entry)=>void;
    recordingId?:string; storageError:boolean;
    supported:boolean; busy:boolean; valid:boolean; connect:()=>void; startLive:()=>void;
    editor:()=>void; importLink:()=>void; roast:()=>void;
    selected:Recipe|null; loaded:Recipe|null; connected:boolean; running:boolean;
    sample:LiveSample|null; select:(r:Recipe,edit:boolean)=>void;
    library:()=>void; create:()=>void; transfer:()=>void; history:()=>void;
}){
    const [data,setData]=useState<Store|null>(()=>{try{return read()}catch{return null}});
    const [message,notify]=useState("");
    const [batch,setBatch]=useState<Batch|null>(null);
    const {selected,loaded,sample,running,connected,recordingId}=p;
    const ticks=sample?.validClock?Math.round(sample.roastTimeSeconds*10):0;
    useEffect(()=>{
        if(!connected) setBatch(b=>b&&!b.end?{...b,end:"Disconnected"}:b);
        else if(running && sample?.validClock) setBatch(b=>{
            if(!b||b.end)return b;
            const next=advance(b,ticks);
            if(!recordingId||next.end==="Clock reset"||b.recordings?.includes(recordingId))return next;
            return {...next,recordings:[...(b.recordings??[]),recordingId]};
        });
    },[sample,connected,running,ticks,recordingId]);

    function persist(update:(s:Store)=>Store,notice:string){
        try {
            const next=update(read());
            localStorage.setItem(key,JSON.stringify(next));
            setData(next); notify(notice);return true;
        }catch(error){
            notify(error instanceof NameConflict?error.message:error instanceof LibraryConflict
                ?"Library changed. Reopen the recipe or use Save as… to keep your edits."
                :"Could not save. Check browser storage.");
            return false;
        }
    }
    function saveRecipe(variant?:string){
        if(!selected)return false;
        const draft=variant?copyEntry(selected,variant,generateDeviceToken()):selected;
        const source=variant?null:p.source;
        let saved:Entry;
        if(!persist(s=>{
            const result=saveEntry(s.recipes,draft,source);
            saved=result.entry;
            return {...s,recipes:result.recipes};
        },"Recipe saved in Library."))return false;
        if(variant || draft.profile_name!==saved!.recipe.profile_name)
            p.select(structuredClone(saved!.recipe),true);
        p.setSource(saved!);
        pick(null);
        return true;
    }
    function duplicate(original:Recipe){
        let id:string;
        if(persist(s=>{
            const copy=copyEntry(original,copyName(s.recipes,original),generateDeviceToken());
            const result=saveEntry(s.recipes,copy,null);
            id=result.entry.id;
            return {...s,recipes:result.recipes};
        },"Duplicate selected in Library."))pick(id!);
    }
    function saveBatch(b:Batch){
        return persist(s=>({...s,batches:[b,...s.batches.filter(i=>i.when!==b.when)].sort((a,b)=>b.when-a.when)}),"Batch saved on this device.");
    }
    function mark(first:boolean){
        if(!running||!sample||!ticks||Date.now()-sample.capturedAt>=2000){
            notify("Waiting for a fresh roast time.");return;
        }
        const b=advance(batch??{recordings:recordingId?[recordingId]:[],recipe:structuredClone(loaded),when:Date.now(),elapsed:0,fc:null,
            green:"50",roasted:"",notes:"",score:""},ticks);
        if(b.end){setBatch(b);return}
        notify("");
        setBatch(first?{...b,fc:b.elapsed}:batch?{...b,end:"Marked cooling"}:b);
    }
    const match=selected && loaded && loaded.curve_points.length>0 && sameSettings(selected,loaded);
    const select=(r:Recipe,edit=false,library?:Entry)=>{
        if (selected && (edit || JSON.stringify(selected)!==JSON.stringify(r))
            && !data?.recipes.some(saved=>JSON.stringify(saved.recipe)===JSON.stringify(selected))
            && !confirm("Replace the unsaved editor recipe? Cancel to save it first.")) return;
        notify("");
        pick(null);
        p.select(structuredClone(r),edit);
        if(library)p.setSource(library);
    };
    const review=(b:Batch,i:number)=><Review primary={i===0} key={b.when} batch={b} save={saveBatch} repeat={r=>select(r)}/>;
    useEffect(()=>{
        if(!batch)return;
        const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue=true};
        window.addEventListener("beforeunload",warn);
        return ()=>window.removeEventListener("beforeunload",warn);
    },[!!batch]);
    const step=nextStep({selected:!!selected,connected,supported:p.supported,busy:p.busy,
        valid:p.valid,matches:!!match,running,ticks,batch,end:loaded?.curve_points.slice(-1)[0]?.x});
    const live=["resume","watch","crack","cooling"].includes(step);
    const recipes=data?.recipes??[];
    const [picked,pick]=useState<string|null>(null);
    useEffect(()=>pick(null),[selected]);
    const chosen=recipes.find(e=>e.id===(picked??p.source?.id))??recipes[0];
    const canChoose=!!chosen;
    return {
        locked:!!batch&&!batch.end,
        notice:p.storageError?<div role="alert">Live recording failed. Check browser storage and reload before the next roast.</div>:(!data||message)&&<div role="status" className="fk-row">{message||"Local storage unavailable."}{message&&<button onClick={()=>notify("")}>OK</button>}</div>,
        editorActions:selected&&<EditorActions ownId={p.source?.id} draft={selected} recipes={recipes} valid={p.valid}
            save={saveRecipe} roast={()=>{p.roast();window.scrollTo(0,0)}}/>,
        roast:batch?.end?<div>
            <Review key={batch.when} pending primary={false} batch={batch} repeat={()=>{}}
                save={b=>{if(saveBatch(b)){setBatch(null);p.history();window.scrollTo(0,0)}}}/>
            <div className="fk-row"><button onClick={()=>{if(confirm("Discard batch details? Live readings will remain in History."))setBatch(null)}}>Discard details</button></div>
        </div>:live?<article className="fk-box">
            <small>{batch?.end|| (running?"Live log":"Log paused")} · {name(batch?batch.recipe:loaded)}</small>
            {batch&&<Metrics batch={batch}/>}
                <div className="fk-row">
                    {step==="crack"&&<button className="primary" onClick={()=>mark(true)}>Mark first crack</button>}
                    {step==="resume"&&<button disabled={p.busy} onClick={p.startLive}>Resume Live</button>}
                    {!batch&&step==="crack"&&<button onClick={()=>mark(false)}>Log batch</button>}
                    {batch?.fc!=null&&<button onClick={()=>setBatch({...batch,fc:null})}>Undo first crack</button>}
                    {batch&&<button disabled={!running} onClick={()=>mark(false)}>Mark cooling</button>}
                </div>
                <p>{step==="cooling"?"Recipe time reached. Waiting for the clock to reset.":!running?"Resume Live to continue.":loaded?"Log stops at recipe end. Mark cooling if it starts early.":"No profile read. Mark cooling manually."} Live readings are saved in this browser.</p>
            {batch&&<button onClick={()=>{if(confirm("Discard batch details? Live readings will remain in History."))setBatch(null)}}>Discard details</button>}
        </article>:<article className="fk-box">
            {!selected?<div className="studio-screen fk-empty">
                <small>Roast · IKAWA Home</small>
                <svg viewBox="0 0 310 140" aria-hidden="true">
 <defs><pattern id="grid" width="15" height="15" patternUnits="userSpaceOnUse"><path d="M15 0H0V15" stroke="#ffffff22" fill="none"/></pattern>
 <linearGradient id="steel"><stop stop-color="#878b80"/><stop offset=".18" stop-color="#eeeee5"/><stop offset=".57" stop-color="#c5c6bb"/><stop offset=".95" stop-color="#83867e"/><stop offset="1" stop-color="#b1b2a7"/></linearGradient></defs>
 <rect width="310" height="140" fill="url(#grid)"/>
 <g fill="none" stroke="#c5cabc" strokeDasharray="3 4"><path d="M0 113H94M216 113H310M0 41H108M202 41H310"/></g>
 <ellipse cx="153" cy="127" rx="72" ry="7" fill="#141614"/>
 <g stroke="#191d19" strokeWidth="1.5" fill="url(#steel)">
 <rect x="106" y="34" width="69" height="92" rx="10"/><rect x="109" y="28" width="63" height="10" rx="4" fill="#353933"/>
 <path d="M120 16H161L153 29H128Z"/><rect x="116" y="12" width="49" height="6" rx="3"/>
 <path d="M174 35H182V25H204Q211 25 211 32V42H190V49H174Z"/>
 <path d="M188 42H213V86L208 90H193L188 86Z" fill="#91958b" fillOpacity=".4" stroke="#b8bdb0"/>
 <path d="M192 47V84" stroke="white" opacity=".6"/><rect x="185" y="87" width="31" height="8" rx="3"/>
 <rect x="181" y="95" width="39" height="29" rx="6" fill="#696c64"/><rect x="180" y="94" width="41" height="6" rx="3"/>
 <rect x="105" y="117" width="71" height="10" rx="4" fill="#42453e"/>
 <circle cx="140" cy="77" r="13" fill="#373a35"/><circle cx="140" cy="77" r="9" stroke="#b0b4a9" fill="#262924"/>
 </g><g stroke="#484b44" strokeWidth="2" strokeDasharray="1 3"><path d="M116 47H165M116 52H165M116 57H165M116 100H165M116 105H165M116 110H165"/></g>
 </svg>
                <h1>What are we roasting?</h1>
                <p>Choose a recipe to see its curve and roast time.</p>
            </div>:<div className="studio-screen fk-selected">
                <small>Selected recipe</small><h1>{name(selected)}</h1>
                <Preview recipe={selected}/>
                <p>{mmss(selected.curve_points.slice(-1)[0]?.x??NaN)} roast · {selected.curve_points.length} temperature points</p>
            </div>}
            {connected&&selected&&step!=="ready"&&<p>Last read · {loaded?name(loaded):"No profile confirmed"} {loaded&&!match&&"· Different curves"}</p>}
            {step==="ready"&&<div className="fk-ready" role="status">
                <strong>✓ Ready</strong> · Recipe matched
                <p>{running?"Start on the roaster. Live is on.":"Tap Live to follow the batch. Start on the roaster."}</p>
            </div>}
            {step==="wait"&&<p role="status">Checking roaster…</p>}
            <div className="fk-row">
                {step==="choose"&&<button className="primary" onClick={p.library}>Choose recipe →</button>}
                {step==="connect"&&<button id="connect-roaster" className="primary" onClick={p.connect}>Connect roaster</button>}
                {step==="send"&&<button className="primary" onClick={p.transfer}>Review &amp; send</button>}
                {step==="edit"&&<button className="primary" onClick={p.editor}>Review recipe errors</button>}
                {selected&&<button onClick={p.library}>Change recipe</button>}
                {selected&&step!=="edit"&&<button onClick={p.editor}>Edit recipe</button>}
                {!selected&&loaded&&<button onClick={()=>select(loaded)}>Use roaster recipe</button>}
            </div>
        </article>,
        last:!batch&&!running&&data?.batches.length?<><h3>Last batch</h3>{review(data.batches[0],1)}</>:null,
        library:<>
            <div className="fk-row"><h3>Choose recipe</h3>{canChoose&&<button onClick={p.create}>+ New recipe</button>}</div>
            <article className="fk-box">
                {!canChoose?<><h3>Your library is empty</h3><p>{selected?"Save your current recipe or start from a template.":"Pick a starting profile, then adjust it in Editor."}</p></>:
                recipes.map(({id,recipe:r})=><button key={id} className="fk-pick" aria-pressed={id===chosen.id} onClick={()=>pick(id)}>
                    <span><strong>{id===chosen.id?"✓ ":""}{name(r)}</strong><small>{mmss(r.curve_points.slice(-1)[0]?.x??NaN)} roast</small></span>
                    <Preview recipe={r}/>
                </button>)}
                <div className="fk-row">
                    {canChoose?<><button className="primary" onClick={()=>select(chosen.recipe,false,chosen)}>Use recipe →</button>
                        <button onClick={()=>select(chosen.recipe,true,chosen)}>Edit</button>
                        <button onClick={()=>duplicate(chosen.recipe)}>Duplicate</button></>:
                        selected?<button className="primary" onClick={()=>saveRecipe()}>Save current recipe</button>:
                        <button className="primary" onClick={p.create}>Choose template →</button>}
                    {!canChoose&&selected&&<button onClick={p.create}>New recipe</button>}
                    <button onClick={p.importLink}>Import IKAWA link</button>
                </div>
            </article>
        </>,
        history:<>{data?.batches.length?data.batches.map(review):<article className="fk-box"><h3>No batches yet</h3><p>Start Live and log a batch in Roast.</p><div className="fk-row"><button className="primary" onClick={p.roast}>Go to Roast</button></div></article>}<Unlinked current={recordingId} linked={data?.batches.flatMap(b=>b.recordings??[])??[]}/></>
    }
}
