import {useMemo,useState} from "react";
import Dialog from "@mui/material/Dialog";
import type {MessageType} from "../../types/protobuf";
import type {NewProfileTemplate,NewProfileTemplateId} from "../../data/newProfileTemplates";
import type {Point} from "../../types/profile";
import {templateCurve,type TemplateCurve} from "../../utils/templateCurve";
import {nameError,type Entry} from "../../utils/library";
import {MAX_AIRFLOW_RAW} from "../../rules";
import {clock} from "../../utils/editor";
import "./newRecipe.css";

interface Props {
    open:boolean;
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
        <div className="legend"><span>IKAWA / {String(index+1).padStart(2,"0")}</span><span>Temp °C</span><span>Airflow %</span></div>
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

function Maker({templates,messageType,onClose,onSelectTemplate,entries}:Props){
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
        <header><div><small>FreeKawa Studio</small><h1 id="new-recipe-title">New recipe</h1></div>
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

export function NewProfileDialog(props:Props){
    return <Dialog open={props.open} onClose={props.onClose} aria-labelledby="new-recipe-title"
        maxWidth={false} PaperProps={{className:"fk-maker-paper"}}>
        {props.open&&<Maker {...props}/>}
    </Dialog>
}
