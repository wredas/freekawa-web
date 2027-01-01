import {originals,type Original} from "../data/originals.ts";
import {MIN_COOLDOWN_SECONDS} from "../rules.ts";

export function originalCurve(recipe:Original){
    const points=(pairs:[number,number][])=>pairs.map(([x,y])=>({x,y}));
    const curve_points=points(recipe.temp);
    const annotations=points(recipe.fan);
    const meta_points=points(recipe.cooling);
    const end=curve_points[curve_points.length-1].x;
    const originalCooling=meta_points[0].x-end;
    meta_points[0].x=Math.max(meta_points[0].x,end+MIN_COOLDOWN_SECONDS*10);
    const reviewOnly=[curve_points,annotations].some(series=>
        series.some((p,i)=>i>0&&p.x<=series[i-1].x));
    return {points:{curve_points,annotations,meta_points},reviewOnly,originalCooling,
        adjusted:meta_points[0].x!==end+originalCooling};
}

const fold=(s:string)=>s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
// A coffee can belong to several methods without appearing twice in results.
export const experimentalMethods=[
    {label:"Anaerobic",tags:["Anaerobic"]},
    {label:"Yeast",tags:["Wine yeast","Yeast"]},
    {label:"Infused",tags:["Strawberry infusion","Infused"]},
    {label:"Supernatural",tags:["Supernatural"]},
    {label:"Other experimental",tags:["Experimental fermentation","Controlled fermentation"]},
];

function methodsFor(tags:string[]){
    const methods=experimentalMethods.filter(m=>m.tags.some(t=>tags.includes(t)));
    // A generic fermentation tag is only a fallback when no named method is known.
    return methods.length>1?methods.filter(m=>m.label!=="Other experimental"):methods;
}

export function findOriginals(query:string,brew:string,group:string,variety="All",method="All"){
    const words=fold(query).trim().split(/\s+/);
    return originals.filter(r=>{
        if(brew!=="All"&&!r.brew.includes(brew))return false;
        const tags=r.tags.split(" · ");
        if(variety!=="All"&&!tags.includes(variety))return false;
        const methods=methodsFor(tags);
        if(group==="Experimental"){
            if(!methods.length || (method!=="All"&&!methods.some(m=>m.label===method)))return false;
        }else if(group!=="All"&&group!==r.process&&!tags.includes(group))return false;
        const text=fold([r.coffee,r.brew,r.tags,r.process,r.sourceName,
            methods.length?"Experimental":"",...methods.map(m=>m.label)].join(" "));
        return words.every(w=>text.includes(w));
    });
}
