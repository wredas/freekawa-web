import {useLayoutEffect,useMemo,useRef,useState} from "react";
import Dialog from "@mui/material/Dialog";
import type {MessageType} from "../../types/protobuf";
import type {NewProfileTemplate,NewProfileTemplateId} from "../../data/newProfileTemplates";
import type {Point} from "../../types/profile";
import {templateCurve,type TemplateCurve} from "../../utils/templateCurve";
import {nameError,type Entry} from "../../utils/library";
import {MAX_AIRFLOW_RAW} from "../../rules";
import {clock} from "../../utils/editor";
import {originalCurve,findOriginals,experimentalMethods} from "../../utils/originals";
import {originals} from "../../data/originals";
import {initialGuide,goals,processes,fermentations,varieties,suggest,type Preferences} from "../../utils/guided";
import "./newRecipe.css";

interface Props {
    open:boolean;
    explore?:boolean;
    onClose:()=>void;
    messageType:MessageType;
    templates:NewProfileTemplate[];
    entries:Entry[];
    onSelectTemplate:(id:NewProfileTemplateId,name:string,points:TemplateCurve)=>void;
}
const groups=[
    ["Filter","Espresso"],["Natural","Washed"],
    ["Light","Light-Medium","Medium","Medium-Dark","Dark"],["Low","Medium","High"]
];
const labels=["Brew method","Base process","Roast level","Development preset"];
const defaults=["Filter","Natural","Light","Medium"];
const shades=[
    ["#edb573","#ae6430","#6e3715"],["#dc9550","#925127","#56260f"],
    ["#bc7539","#76371a","#3d170a"],["#9b5b32","#542911","#2d140a"],["#694432","#371b10","#130d0a"]
];
function Bean({index}:{index:number}){
    const [light,mid,dark]=shades[index];
    return <svg viewBox="0 0 70 70" aria-hidden="true">
        <defs><radialGradient id={"fk-bean-"+index} cx="32%" cy="20%" r="81%">
            <stop stopColor={light}/><stop offset=".62" stopColor={mid}/><stop offset="1" stopColor={dark}/>
        </radialGradient></defs>
        <ellipse cx="35" cy="58" rx="22" ry="5" fill="#240e0722"/>
        <g transform="rotate(32 35 35)">
            <path d="M32 5C2 4 5 64 34 65C43 44 21 32 32 5ZM36 5C67 6 62 65 37 65C48 42 25 27 36 5" fill={"url(#fk-bean-"+index+")"} stroke={dark} strokeWidth="1.7"/>
            <path d="M34 6C22 34 45 43 35 64" fill="none" stroke="#43200e" strokeWidth="3"/>
            <path d="M36 8C27 26 39 40 38 44M17 33Q17 18 26 13M44 11Q51 14 53 24" fill="none" stroke="#fff4cc66" strokeLinecap="round" strokeWidth="1.8"/>
        </g>
    </svg>
}
const time=(x:number)=>clock(Math.round(x/10)*10);
function Preview({points,index}:{points:TemplateCurve;index:number}){
    const {curve_points:temp,annotations:fan,meta_points:cool}=points;
    const end=temp[temp.length-1].x,total=cool[0].x;
    const x=(t:number)=>26+294*t/total;
    const interval=total>5500?1200:600;
    function trace(series:Point[],max:number,color:string,dashed=false){
        const pts=series.map(p=>[x(p.x),100-91*p.y/max]);
        return <g stroke={color}>
            <polyline points={pts.map(p=>p.join(",")).join(" ")} fill="none" strokeWidth={dashed?1.6:2.6}
                strokeDasharray={dashed?"4 4":undefined} strokeLinejoin="round"/>
            {pts.map(([cx,cy],i)=><circle key={i} cx={cx} cy={cy} r={dashed?2:3} strokeWidth="1.6" fill="#222620"/>)}
        </g>
    }
    return <section className="screen">
        <div className="legend"><span>IKAWA / {index<0?"HOME":String(index+1).padStart(2,"0")}</span><span>Temp °C</span><span>Airflow %</span></div>
        <svg id="plot" viewBox="0 0 348 119" role="img" aria-label="Temperature and airflow targets over time">
            <rect x={x(end)} y={8} width={320-x(end)} height="92" fill="#92d7d9" opacity=".09"/>
            <g fontSize="9" fill="#b9c1b6" fontFamily="DM Mono, monospace">
                {[0,1,2,3].map(k=><g key={k} transform={`translate(0 ${100-91*k/3})`}>
                    <path d="M26 0H320" stroke="#ffffff22"/>
                    <text x="21" y="3" textAnchor="end">{k*100}</text><text x="325" y="3">{Math.round(k*100/3)}</text>
                </g>)}
                {Array.from({length:Math.floor(total/interval)+1},(_,k)=><g key={k} transform={`translate(${x(k*interval)} 0)`}>
                    <path d="M0 9V100" stroke="#ffffff14"/><text y="114" textAnchor="middle">{time(k*interval)}</text>
                </g>)}
            </g>
            <line x1={x(end)} x2={x(end)} y1="8" y2="100" stroke="#c5e0dc66" strokeDasharray="2 3"/>
            {trace([...fan,...cool],MAX_AIRFLOW_RAW,"#b5d3c8",true)}
            {trace(temp,3000,"#ff8248")}
        </svg>
        <div className="meters" aria-live="polite">
            <div><small>Roast</small><b>{time(end)}</b></div>
            <div><small>Peak</small><b>{(Math.max(...temp.map(p=>p.y))/10).toFixed(1)}°C</b></div>
            <div><small>Cooling</small><b>{time(total-end)}</b></div>
        </div>
    </section>
}

function Maker({templates,messageType,onClose,onSelectTemplate,entries,active}:Props & {active:boolean}){
    const [values,setValues]=useState(defaults);
    const [name,rename]=useState<string|null>(null);
    const [method,process,degree,dev]=values;
    const index=templates.findIndex(t=>t.category===method&&t.process===process&&t.roastDegree===degree&&t.developmentTime===dev);
    const template=templates[index];
    const points=useMemo(()=>template&&templateCurve(messageType,template.roastProfileLink),[messageType,template]);
    const suggested=useMemo(()=>{
        const base=process+" "+method+" · "+degree+" · "+dev+" dev";
        let result=base;
        for(let n=2;nameError(entries,result);n++)result=base+" "+n;
        return result;
    },[entries,process,method,degree,dev]);
    const current=name??suggested;
    const problem=nameError(entries,current);
    if(!active)return null;
    function control(i:number){
        return <div>
            <div className="row"><span className="label">{labels[i]}</span>{i===2&&<span id="choice">{degree}</span>}</div>
            <div className="group" id={i===2?"levels":undefined} role="group" aria-label={labels[i]}>
                {groups[i].map((option,j)=><button type="button" key={option} aria-label={option} aria-pressed={option===values[i]}
                    onClick={()=>setValues(values.map((v,k)=>k===i?option:v))}>
                    {i===2?<><Bean index={j}/>{["Light","Lt–Med","Medium","Med–Dk","Dark"][j]}</>:option}
                </button>)}
            </div>
        </div>
    }
    return <form className="fk-maker" onSubmit={event=>{
        event.preventDefault();
        if(template&&points&&!problem)onSelectTemplate(template.id,current.trim().replace(/\s+/g," "),points);
    }}>
        <header><div><small>ROASTWORKS</small><h1 id="new-recipe-title">New recipe</h1></div>
            <button type="button" aria-label="Close" className="key close" onClick={onClose}>×</button></header>
        <div id="maker">
            <div><label>Recipe name<input value={current} onFocus={e=>e.target.select()} onChange={e=>rename(e.target.value)}
                aria-invalid={!!problem} autoComplete="off"/></label>
                {problem&&<div role="alert">{problem}</div>}</div>
            <div className="pair">{control(0)}{control(1)}</div>
            {control(2)}
            <div>{control(3)}<p id="hint">Selects a starting curve. Actual development time is measured from first crack.</p></div>
            {points?<Preview points={points} index={index}/>:<p role="status">{messageType?"Preview unavailable. Choose another template.":"Loading templates…"}</p>}
        </div>
        <footer><button type="button" className="key" onClick={()=>{rename(null);setValues(defaults)}}>Reset</button>
            <button className="key main" type="submit" disabled={!points||!!problem}>Open in editor →</button></footer>
    </form>
}

function Explore({entries,onSelectTemplate,onClose,messageType}:Props){
    const [query,search]=useState("");
    const [brew,setBrew]=useState("All");
    const [group,setGroup]=useState("All");
    const [method,setMethod]=useState("All");
    const [variety,setVariety]=useState("All");
    const [choice,choose]=useState("");
    const [name,rename]=useState<string|null>(null);
    const form=useRef<HTMLFormElement>(null);
    const listTop=useRef(0);
    useLayoutEffect(()=>{
        const paper=form.current?.closest(".fk-maker-paper");
        if(paper)paper.scrollTop=choice?0:listTop.current;
    },[choice]);
    const results=useMemo(()=>findOriginals(query,brew,group,variety,method),[query,brew,group,variety,method]);
    const selected=results.find(r=>r.id===choice);
    const curve=selected&&originalCurve(selected);
    const base=selected?selected.coffee.split(",")[0]+" · "+selected.brew:"";
    let suggested=base;
    if(base)for(let n=2;nameError(entries,suggested);n++)suggested=base+" "+n;
    const current=name??suggested;
    const problem=nameError(entries,current);
    const ready=curve&&!curve.reviewOnly&&!problem&&messageType;
    const reset=()=>{search("");setGroup("All");setMethod("All");setVariety("All");setBrew("All")};
    return <form ref={form} className="fk-maker fk-originals" onSubmit={event=>{
        event.preventDefault();
        if(selected&&curve&&ready)onSelectTemplate(selected.id,current.trim().replace(/\s+/g," "),curve.points);
    }}>
        <header><div><small>Library / IKAWA Home</small><h1 id="new-recipe-title">{selected?"Recipe preview":"Explore originals"}</h1></div>
            <button type="button" aria-label="Close" className="key close" onClick={onClose}>×</button></header>
        <div id="maker">
        {selected&&curve?<>
            <div><button type="button" className="key back" onClick={()=>choose("")}>← Results</button></div>
            <div><h2>{selected.coffee}</h2>
                <p>{[selected.brew,selected.process||"Process unspecified",selected.tags].filter(Boolean).join(" · ")}</p>
                <p>Source · {selected.sourceName}</p></div>
            <Preview points={curve.points} index={-1}/>
            {curve.adjusted&&<p className="notice">Original cooling {(curve.originalCooling/10).toFixed(1)} s. Preview and editor use the ROASTWORKS minimum of {time(curve.points.meta_points[0].x-curve.points.curve_points.slice(-1)[0].x)}.</p>}
            {curve.reviewOnly?<p role="alert">Preview only. The original specifies two temperatures at 00:00.</p>:<>
                <div><label>Recipe name<input value={current} onChange={e=>rename(e.target.value)}
                    aria-invalid={!!problem} autoComplete="off"/></label>
                    {problem&&<div role="alert">{problem}</div>}</div>
                <p>Opens a new draft. The original stays in this collection.</p>
                {!messageType&&<p role="status">Loading editor…</p>}
            </>}
        </>:<>
            <label>Find a coffee<input type="search" placeholder="Origin, farm, variety…" value={query} onChange={e=>search(e.target.value)}/></label>
            <div className="group" role="group" aria-label="Brew method">
                {["All","Filter","Espresso"].map(b=><button type="button" key={b} aria-pressed={brew===b} onClick={()=>setBrew(b)}>{b}</button>)}
            </div>
            <div className="pair archive-filters">
                <label>Process<select value={group} onChange={e=>{setGroup(e.target.value);setMethod("All")}}>
                    <option value="All">All processes</option>
                    {["Experimental","Natural","Washed","Honey","Semi-washed","Decaf"].map(t=><option key={t}>{t}</option>)}
                </select></label>
                <label>Variety<select value={variety} onChange={e=>setVariety(e.target.value)}>
                    <option value="All">All varieties</option>
                    {["Gesha","Heirloom","Pacamara","Pache"].map(t=><option key={t}>{t}</option>)}
                </select></label>
            </div>
            {group==="Experimental"&&<label>Experimental method
                <select value={method} onChange={e=>setMethod(e.target.value)}>
                    <option value="All">All experimental</option>
                    {experimentalMethods.map(({label})=><option key={label}>{label}</option>)}
                </select>
            </label>}
            <div className="row"><small aria-live="polite">{results.length} / {originals.length} profiles</small>
                <button className="key back" type="button" onClick={reset}>Reset</button></div>
            {!results.length&&<p>No matching profiles. Try another filter or clear your search.</p>}
            <div className="original-list">{results.map(r=>{
                const end=r.temp[r.temp.length-1][0];
                const peak=Math.max(...r.temp.map(p=>p[1]));
                return <button type="button" key={r.id} onClick={()=>{
                    listTop.current=form.current?.closest(".fk-maker-paper")?.scrollTop??0;
                    rename(null);
                    choose(r.id);
                }}>
                    <span><strong>{r.coffee}</strong>
                        <span>{[r.brew,r.process,r.tags].filter(Boolean).join(" · ")}</span>
                        <small>{time(end)} · {(peak/10).toFixed(1)}°C{originalCurve(r).reviewOnly?" · Preview only":""}</small>
                    </span>
                    <svg aria-hidden="true" viewBox="0 0 90 44">
                        <polyline fill="none" stroke="#ff8248" strokeWidth="2.4" points={r.temp.map(([x,y])=>[4+82*x/end,42-y/75].join(",")).join(" ")}/>
                    </svg>
                </button>
            })}</div>
            <p>IKAWA Home Recipe Library · Built into ROASTWORKS. Shared curves are listed once.</p>
        </>}
        </div>
        {selected&&curve&&!curve.reviewOnly&&<footer><button type="button" className="key" onClick={onClose}>Cancel</button>
            <button className="key main" type="submit" disabled={!ready}>Open in editor →</button></footer>}
    </form>
}

function Guided({templates,messageType,onClose,onSelectTemplate,entries,active}:Props & {active:boolean}){
    const [prefs,setPrefs]=useState(initialGuide);
    const [choice,choose]=useState(0);
    const [showing,show]=useState(false);
    const [name,rename]=useState<string|null>(null);
    const form=useRef<HTMLFormElement>(null);
    useLayoutEffect(()=>{
        const paper=form.current?.closest(".fk-maker-paper");
        if(paper)paper.scrollTop=0;
    },[showing,active]);
    const options=useMemo(()=>active?suggest(prefs,templates):[],[active,prefs,templates]);
    const selected=options[choice];
    const countLabel=options.length===1?"1 suggestion":options.length+" suggestions";
    const hasReference=options.some(o=>"coffee" in o.recipe);
    const recipe=selected?.recipe;
    const original=recipe&&"coffee" in recipe?recipe:null;
    const curve=original&&originalCurve(original);
    const template=recipe&&"roastProfileLink" in recipe?recipe:null;
    const standard=useMemo(()=>template&&templateCurve(messageType,template.roastProfileLink),[template,messageType]);
    const points=curve?.points??standard;
    const base=original?original.coffee.split(",")[0]+" · "+prefs.brew:template?.name||"";
    let suggested=base;
    if(base)for(let n=2;nameError(entries,suggested);n++)suggested=base+" "+n;
    const current=name??suggested;
    const problem=nameError(entries,current);
    const ready=!!messageType&&!!points&&!problem&&!curve?.reviewOnly;
    if(!active)return null;
    function field(key:keyof Preferences,title:string,values:readonly string[]){
        return <label>{title}<select value={prefs[key]} onChange={event=>{
            setPrefs({...prefs,[key]:event.target.value});choose(0);rename(null);
        }}>{values.map(v=><option key={v}>{v}</option>)}</select></label>
    }
    return <form ref={form} className="fk-maker fk-originals fk-guide" onSubmit={event=>{
        event.preventDefault();
        if(!showing){show(true);return}
        if(ready&&recipe&&points)onSelectTemplate(recipe.id,current.trim().replace(/\s+/g," "),points);
    }}>
        <header><div><small>Guided / {showing?"02":"01"} of 02</small>
            <h1 id="new-recipe-title">{showing?countLabel:"Your coffee"}</h1></div>
            <button type="button" className="key close" aria-label="Close" onClick={onClose}>×</button></header>
        <div id="maker">
            {!showing?<>
                <div><span className="label">Brew method</span>
                    <div className="group" role="group" aria-label="Brew method">
                        {(["Filter","Espresso"] as const).map(brew=><button type="button" key={brew}
                            aria-pressed={brew===prefs.brew} onClick={()=>{setPrefs({...prefs,brew});choose(0);rename(null)}}>{brew}</button>)}
                    </div>
                </div>
                {field("process","Base process",processes)}
                {field("fermentation","Fermentation",fermentations)}
                {field("variety","Variety",varieties)}
                <div>{field("goal","Taste goal",Object.keys(goals))}
                    <p>{goals[prefs.goal]} is a starting point for this goal. Taste depends on the coffee and roast.</p></div>
                <p>ROASTWORKS suggests profiles from the IKAWA Home library. Leave unknown details unspecified.</p>
            </>:<>
                <div className="guide-intro">
                    <small>{prefs.brew} · {prefs.process} · {prefs.goal}</small>
                    <p><b>Untested for your coffee.</b> ROASTWORKS suggests starting points from the IKAWA Home library. Taste needs a trial roast.</p>
                    {!hasReference&&<p>{prefs.fermentation!=="Unspecified"||prefs.variety!=="Unspecified"
                        ?"No specific coffee match. Showing standard templates only."
                        :"Add a variety or fermentation to look for a similar coffee."}</p>}
                </div>
                <div className="guide-options" role="group" aria-label="Profile suggestions">
                    {options.length>1&&<small>Tap a suggestion to preview its curve</small>}
                    {options.map((o,i)=><button type="button" className="key" key={o.recipe.id}
                        aria-pressed={i===choice} onClick={()=>{if(choice!==i){choose(i);rename(null)}}}>
                        <small className="row"><span>{i+1} · {o.source}</span>{i===choice&&<span>✓ Selected</span>}</small>
                        <strong>{o.title}</strong>
                        <span className="guide-reason">{o.reason}</span>
                        {o.caveat&&<span className="guide-limit">{o.caveat}</span>}
                    </button>)}
                </div>
                <div aria-live="polite">
                    <small>Preview {choice+1} of {options.length} · {selected?.title}</small>
                    {original&&<p>{[original.sourceName,original.process,original.tags].filter(Boolean).join(" · ")}</p>}
                    {template&&<p>{template.category} · {template.developmentTime} development preset</p>}
                </div>
                {points?<Preview points={points} index={template?templates.indexOf(template):-1}/>:<p role="status">{messageType?"Preview unavailable.":"Loading editor…"}</p>}
                {curve?.adjusted&&<p className="notice">Original cooling {(curve.originalCooling/10).toFixed(1)} s. ROASTWORKS uses its minimum of {time(curve.points.meta_points[0].x-curve.points.curve_points.slice(-1)[0].x)}.</p>}
                <div><label>Recipe name<input value={current} autoComplete="off" aria-invalid={!!problem}
                    onChange={e=>rename(e.target.value)} onFocus={e=>e.target.select()}/></label>
                    {problem&&<div role="alert">{problem}</div>}</div>
            </>}
        </div>
        <footer>
            <button type="button" className="key" onClick={()=>{
                if(showing)show(false);
                else {setPrefs(initialGuide);choose(0);rename(null)}
            }}>{showing?"Back":"Reset"}</button>
            <button type="submit" className="key main" disabled={showing?!ready:!options.length}>
                {showing?"Open in editor →":"View "+countLabel+" →"}</button>
        </footer>
    </form>
}

function NewRecipe(props:Props){
    const [guided,setGuided]=useState(false);
    return <>
        <div className="fk-maker fk-mode">
            <div className="group" role="group" aria-label="Recipe mode">
                <button type="button" aria-pressed={!guided} onClick={()=>setGuided(false)}>Manual</button>
                <button type="button" aria-pressed={guided} onClick={()=>setGuided(true)}>Guided</button>
            </div>
        </div>
        <Guided {...props} active={guided}/>
        <Maker {...props} active={!guided}/>
    </>
}

export function NewProfileDialog(props:Props){
    return <Dialog open={props.open} onClose={props.onClose} aria-labelledby="new-recipe-title"
        maxWidth={false} PaperProps={{className:"fk-maker-paper"}}>
        {props.open&&(props.explore?<Explore {...props}/> :<NewRecipe {...props}/>)}
    </Dialog>
}
