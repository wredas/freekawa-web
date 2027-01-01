import type {MessageType} from "../types/protobuf";
import {base64ToUint8Array} from "./base64.ts";
import {alignLastAirflowPoint,calculateMetaPoints,clampMetaPoints,normalizePoints} from "./points.ts";
import {MAX_ROAST_SECONDS,MIN_COOLDOWN_SECONDS,MAX_COOLDOWN_SECONDS,META_AIRFLOW_MIN_RAW,META_AIRFLOW_MAX_RAW} from "../rules.ts";

// Use the very same points for the preview and the draft, in device units.
export function templateCurve(schema:MessageType,link:string){
    if(!schema)return null;
    try{
        const obj=schema.toObject(schema.decode(base64ToUint8Array(link)),{defaults:true});
        const curve_points=normalizePoints(obj.curvePoints??obj.curve_points);
        const end=curve_points[curve_points.length-1]?.x;
        const annotations=alignLastAirflowPoint(normalizePoints(obj.annotations),curve_points);
        if(!end||!annotations?.length)return null;
        const meta=normalizePoints(obj.metaPoints??obj.meta_points);
        const meta_points=clampMetaPoints(meta.length?meta:calculateMetaPoints(curve_points),
            MAX_ROAST_SECONDS*10,end,MIN_COOLDOWN_SECONDS*10,true,
            META_AIRFLOW_MIN_RAW,META_AIRFLOW_MAX_RAW,MAX_COOLDOWN_SECONDS*10);
        if(!(meta_points[0]?.x>end))return null;
        return {curve_points,annotations,meta_points};
    }catch{return null}
}
export type TemplateCurve=NonNullable<ReturnType<typeof templateCurve>>;
