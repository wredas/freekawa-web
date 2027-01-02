import {home,type Capacity} from "../utils/home";
import chamber from "../assets/chamber.webp";
import {copyEntry,copyName,type Entry,nameError,NameConflict,upgradeLibrary,LibraryConflict,saveEntry} from "../utils/library";
import {generateDeviceToken} from "../utils/deviceToken";
import {RoastExport} from "./RoastExport";
import {Trace,Unlinked} from "./RecordingView";
import {useEffect, useLayoutEffect, useRef, useState} from "react";
import type {IkawaProfile as Recipe} from "../types/profile";
import {advance, development, nextStep, sameSettings, weights, withWeightLoss, type Batch} from "../utils/roastLog";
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
    const {loss}=weights(b);
    const dirty=b.green!==batch.green||b.roasted!==batch.roasted||b.score!==batch.score||b.notes!==batch.notes;
    return <article className="fk-box">
        <small>{new Date(b.when).toLocaleString()} · {b.end} · {home(b.capacityGrams).model??"Unknown model"}{b.capacityGrams?" · "+b.capacityGrams+" g":""}</small>
        <h3>{name(b.recipe)}</h3><Metrics batch={b}/>
        <div className="fk-row">
            {!pending && b.recipe && <button className={primary?"primary":""} onClick={()=>repeat(b.recipe!)}>Repeat roast</button>}
            <span aria-live="polite">Weight loss <strong>{loss?loss.grams.toFixed(1)+" g · "+loss.percent.toFixed(1)+"%":"—"}</strong></span>
            <span>{b.score?b.score+"/10":"Unrated"}</span>
        </div>
        {b.recordings?.map((id,i)=><Trace key={id} id={id} fc={b.fc} label={"Live recording"+(b.recordings!.length>1?" "+(i+1):"")}/>)}
        <form onSubmit={event=>{event.preventDefault();save(b)}}>
            <details open={pending || undefined}><summary>Weights &amp; cupping notes</summary>
                <div className="fk-row">
                    {(["green","roasted","score"] as const).map(field=><label key={field}>
                        {{green:"Green (g)",roasted:"Roasted (g)",score:"Rating / 10"}[field]}
                        <input type="number" step={field==="score"?1:0.1} min={field==="score"?1:0.1}
                            max={field==="score"?10:field==="green"?b.capacityGrams??100:b.green?Math.round(+b.green*10-1)/10:b.capacityGrams??100}
                            value={b[field]} onChange={e=>set({...b,[field]:e.target.value})}/>
                    </label>)}
                </div>
                <p>{loss?"Weight loss · "+loss.grams.toFixed(1)+" g ("+loss.percent.toFixed(1)+"%)":b.green&&b.roasted?"Roasted weight must be less than green weight.":"Enter both weights to calculate weight loss."}</p>
                <label>Notes<textarea value={b.notes} onChange={e=>set({...b,notes:e.target.value})}/></label>
                {!pending&&<button>Save details</button>}
            </details>
            {pending&&<div className="fk-row"><button className="primary">Save roast</button></div>}
        </form>
        {!pending&&<RoastExport batch={batch} dirty={dirty}/>}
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
    capacity:Capacity; recordingId?:string; storageError:boolean;
    supported:boolean; busy:boolean; valid:boolean; connect:()=>void; startLive:()=>void;
    editor:()=>void; importLink:()=>void; roast:()=>void;
    selected:Recipe|null; loaded:Recipe|null; connected:boolean; running:boolean;
    sample:LiveSample|null; select:(r:Recipe,edit:boolean)=>void;
    library:()=>void; explore:()=>void; create:()=>void; transfer:()=>void; history:()=>void;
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
        return persist(s=>({...s,batches:[withWeightLoss(b),...s.batches.filter(i=>i.when!==b.when)].sort((a,b)=>b.when-a.when)}),"Batch saved on this device.");
    }
    function mark(first:boolean){
        if(!running||!sample||!ticks||Date.now()-sample.capturedAt>=2000){
            notify("Waiting for a fresh roast time.");return;
        }
        const b=advance(batch??{recordings:recordingId?[recordingId]:[],recipe:structuredClone(loaded),when:Date.now(),elapsed:0,fc:null,
            ...home(p.capacity),roasted:"",notes:"",score:""},ticks);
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
    // This hook stays mounted across tabs. Animate only a change of state,
    // never a tab remount, a timer tick or an edit to a curve point.
    const screen=useRef<HTMLElement|null>(null);
    const bindScreen=(node:HTMLElement|null)=>{screen.current=node};
    const hasRecipe=!!selected;
    const marked=batch?.fc!=null;
    const cooling=batch?.end==="Marked cooling";
    const previous=useRef({hasRecipe,marked,cooling});
    useLayoutEffect(()=>{
        const before=previous.current;
        previous.current={hasRecipe,marked,cooling};
        const panel=screen.current;
        if(!panel)return;
        if(hasRecipe&&!before.hasRecipe&&panel.classList.contains("fk-selected"))
            panel.classList.add("fk-reveal-curve");
        if(marked&&!before.marked&&panel.classList.contains("fk-live"))
            panel.classList.add("fk-reveal-dev");
        if(cooling&&!before.cooling)panel.classList.add("fk-reveal-cooling");
        return ()=>panel.classList.remove("fk-reveal-curve","fk-reveal-dev","fk-reveal-cooling");
    },[hasRecipe,marked,cooling]);
    const recipes=data?.recipes??[];
    const [picked,pick]=useState<string|null>(null);
    useEffect(()=>pick(null),[selected]);
    const chosen=recipes.find(e=>e.id===(picked??p.source?.id))??recipes[0];
    const canChoose=!!chosen;
    return {
        entries:recipes,
        unsaved:()=>!!selected && !recipes.some(e=>JSON.stringify(e.recipe)===JSON.stringify(selected)),
        locked:!!batch&&!batch.end,
        notice:p.storageError?<div role="alert">Live recording failed. Check browser storage and reload before the next roast.</div>:(!data||message)&&<div role="status" className="fk-row">{message||"Local storage unavailable."}{message&&<button onClick={()=>notify("")}>OK</button>}</div>,
        editorActions:selected&&<EditorActions ownId={p.source?.id} draft={selected} recipes={recipes} valid={p.valid}
            save={saveRecipe} roast={()=>{p.roast();window.scrollTo(0,0)}}/>,
        roast:batch?.end?<div ref={bindScreen} className={cooling?"fk-marked-cooling":undefined}>
            <Review key={batch.when} pending primary={false} batch={batch} repeat={()=>{}}
                save={b=>{if(saveBatch(b)){setBatch(null);p.history();window.scrollTo(0,0)}}}/>
            <div className="fk-row"><button onClick={()=>{if(confirm("Discard batch details? Live readings will remain in History."))setBatch(null)}}>Discard details</button></div>
        </div>:live?<article ref={bindScreen} className="fk-box fk-live">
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
                <div className="fk-chamber" aria-hidden="true"
                    onPointerMove={event=>{
                        const face=event.currentTarget;
                        const rect=face.getBoundingClientRect();
                        face.style.setProperty("--shine-x",((event.clientX-rect.left)/rect.width-.5)*16+"%");
                        face.style.setProperty("--shine-y",((event.clientY-rect.top)/rect.height-.5)*16+"%");
                    }}
                    onPointerLeave={event=>event.currentTarget.removeAttribute("style")}
                    onPointerCancel={event=>event.currentTarget.removeAttribute("style")}>
                    <img src={chamber} alt="" width="640" height="640" draggable={false}/>
                </div>
                <h1>What are we roasting?</h1>
                <p>Choose a recipe to see its curve and roast time.</p>
            </div>:<div ref={bindScreen} className="studio-screen fk-selected">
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
            <div className="fk-row">
                <button onClick={p.explore}>Explore IKAWA originals →</button>
            </div>
            <div className="fk-row"><h3>Choose recipe</h3>{canChoose&&<button onClick={p.create}>+ New recipe</button>}</div>
            <article className="fk-box">
                {!canChoose?<><h3>No saved recipes yet</h3><p>{selected?"Save your current recipe or start from a template.":"Pick a starting profile, then adjust it in Editor."}</p></>:
                recipes.map(({id,recipe:r})=><button key={id} className="fk-pick" aria-pressed={id===chosen.id} onClick={()=>pick(id)}>
                    <span><strong>{id===chosen.id?"✓ ":""}{name(r)}</strong><small>{mmss(r.curve_points.slice(-1)[0]?.x??NaN)} roast</small></span>
                    <Preview recipe={r}/>
                </button>)}
                <div className="fk-row">
                    {canChoose?<><button className="primary" onClick={()=>select(chosen.recipe,false,chosen)}>Use recipe →</button>
                        <button onClick={()=>select(chosen.recipe,true,chosen)}>Edit</button>
                        <button onClick={()=>duplicate(chosen.recipe)}>Duplicate</button></>:
                        selected?<button className="primary" onClick={()=>saveRecipe()}>Save current recipe</button>:
                        <button className="primary" onClick={p.create}>New recipe →</button>}
                    {!canChoose&&selected&&<button onClick={p.create}>New recipe</button>}
                    <button onClick={p.importLink}>Import IKAWA link</button>
                </div>
            </article>
        </>,
        history:<>{data?.batches.length?data.batches.map(review):<article className="fk-box"><h3>No batches yet</h3><p>Start Live and log a batch in Roast.</p><div className="fk-row"><button className="primary" onClick={p.roast}>Go to Roast</button></div></article>}<Unlinked current={recordingId} linked={data?.batches.flatMap(b=>b.recordings??[])??[]}/></>
    }
}
