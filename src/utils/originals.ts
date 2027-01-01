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
export function findOriginals(query:string,brew:string,tag:string){
    const words=fold(query).trim().split(/\s+/);
    return originals.filter(r=>{
        if(brew!=="All"&&!r.brew.includes(brew))return false;
        if(tag==="Experimental"){
            if(!/Anaerobic|Controlled fermentation|Experimental fermentation/.test(r.tags))return false;
        }else if(tag!=="All"&&tag!==r.process&&!r.tags.includes(tag))return false;
        const text=fold([r.coffee,r.brew,r.tags,r.process,r.sourceName].join(" "));
        return words.every(w=>text.includes(w));
    });
}
