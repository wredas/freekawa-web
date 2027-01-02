import type { IkawaProfile } from "../types/profile";

// Use device ticks (tenths of a second) throughout, including first crack.
export interface Batch {
    capacityGrams?: import("./home").Capacity;
    recordings?: string[];
    when: number;
    recipe: IkawaProfile | null;
    elapsed: number;
    fc: number | null;
    end?: "Profile end" | "Marked cooling" | "Clock reset" | "Disconnected";
    green: string;
    roasted: string;
    weightLoss?: {grams:number; percent:number} | null;
    notes: string;
    score: string;
}

// Keep entered weights authoritative, including for batches saved before loss was stored.
export function weights({green,roasted}: Pick<Batch,"green"|"roasted">){
    const grams=(input:string)=>{
        const n=Number(input);
        return Number.isFinite(n)&&n>0?n:null;
    };
    const greenGrams=grams(green);
    const roastedGrams=grams(roasted);
    const loss=greenGrams!==null && roastedGrams!==null && roastedGrams<greenGrams
        ? {grams:Number((greenGrams-roastedGrams).toFixed(2)),
           percent:Number(((greenGrams-roastedGrams)*100/greenGrams).toFixed(2))}
        : null;
    return {greenGrams,roastedGrams,loss};
}

export function withWeightLoss(b:Batch):Batch{
    return {...b,weightLoss:weights(b).loss};
}

export function advance(b: Batch, ticks: number): Batch {
    if (b.end || !Number.isInteger(ticks) || ticks < 0) return b;
    if (ticks < b.elapsed) return {...b, end: "Clock reset"};
    const limit = b.recipe?.curve_points.slice(-1)[0]?.x;
    if (limit && ticks >= limit) return {...b, elapsed:limit, end:"Profile end"};
    return {...b, elapsed:ticks};
}

export function development({elapsed, fc}: Pick<Batch,"elapsed"|"fc">) {
    if (fc == null || fc < 0 || fc > elapsed || elapsed <= 0) return null;
    return {duration:elapsed-fc, ratio:((elapsed-fc)*100/elapsed).toFixed(1)+"%"};
}

export function sameSettings(a: IkawaProfile, b: IkawaProfile) {
    return (["curve_points","annotations","meta_points"] as const).every(k =>
        a[k].length === b[k].length && a[k].every(({x,y},i) =>
            x === b[k][i].x && y === b[k][i].y));
}

// A positive live clock takes precedence over preparation controls.
// A matching profile is a recipe check, not an indication of machine state.
export function nextStep(s:{
    selected:boolean; connected:boolean; supported:boolean; busy:boolean;
    valid:boolean; matches:boolean; running:boolean; ticks:number; end?:number;
    batch:Pick<Batch,"fc"|"end">|null;
}){
    if(s.batch?.end)return "save";
    if(s.batch || (s.running && s.ticks>0)){
        if(!s.running)return "resume";
        if(s.end && s.ticks>=s.end)return "cooling";
        return s.ticks>0 && s.batch?.fc==null ? "crack":"watch";
    }
    if(!s.selected)return "choose";
    if(!s.valid)return "edit";
    if(!s.supported)return "unsupported";
    if(s.busy)return "wait";
    if(!s.connected)return "connect";
    return s.matches?"ready":"send";
}
