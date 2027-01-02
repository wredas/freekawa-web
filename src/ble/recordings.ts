import type { RawStatusPayload } from "@freekawa/ikawa-home-protocol";
import type { LiveSample } from "./temperature";
import type { EditorSnapshot } from "./sessions";

export type Reading = {
    id:string; index:number; at:number; ticks:number|null; gap:boolean;
    actual:number|null; setpoint:number|null; raw:RawStatusPayload;
};
export type Recording = {
    id:string; start:number; last:number; count:number; gaps:number;
    recipe:EditorSnapshot|null; end?:string;
};

let database:Promise<IDBDatabase>|undefined;
function open(){
    return database ??= new Promise<IDBDatabase>((resolve,reject)=>{
        const request=indexedDB.open("fk01.roastRecordings",1);
        request.onupgradeneeded=()=>{
            request.result.createObjectStore("runs",{keyPath:"id"});
            request.result.createObjectStore("samples",{keyPath:["id","index"]});
        };
        request.onerror=()=>reject(request.error);
        request.onsuccess=()=>resolve(request.result);
    });
}

async function write(run:Recording, sample?:Reading){
    const db=await open();
    return new Promise<void>((resolve,reject)=>{
        const tx=db.transaction(["runs","samples"],"readwrite");
        tx.oncomplete=()=>resolve();
        tx.onabort=()=>reject(tx.error);
        if(sample)tx.objectStore("samples").add(sample);
        tx.objectStore("runs").put(run);
    });
}

export async function listRuns(){
    const db=await open();
    return new Promise<Recording[]>((resolve,reject)=>{
        const req=db.transaction("runs").objectStore("runs").getAll();
        req.onerror=()=>reject(req.error);
        req.onsuccess=()=>resolve(req.result.sort((a,b)=>b.start-a.start));
    });
}
export async function readRun(id:string){
    const db=await open();
    const tx=db.transaction(["runs","samples"]);
    const header=tx.objectStore("runs").get(id);
    const rows=tx.objectStore("samples").getAll(IDBKeyRange.bound([id,0],[id,Infinity]));
    return new Promise<{run:Recording;rows:Reading[]}>((resolve,reject)=>{
        tx.onabort=()=>reject(tx.error);
        tx.oncomplete=()=>header.result && rows.result.length
            ?resolve({run:header.result,rows:rows.result}):reject(Error("Recording missing"));
    });
}

// Never wait for disk on the Bluetooth command queue. After a storage error,
// stop writing until reload so a later header cannot claim missing samples.
export class Recorder {
    private active?:Recording;
    private session?:string;
    private missed=false;
    private failed=false;
    private pending=0;
    get saving(){return this.pending>0}
    private persist(run:Recording,row?:Reading){
        this.pending++;
        void this.save(run,row).catch(this.error).finally(()=>{this.pending--});
    }
    private warn:()=>void;
    private save:typeof write;
    constructor(warn:()=>void,save=write){this.warn=warn;this.save=save}
    get id(){return this.active?.id}
    private error=()=>{this.failed=true;this.warn()};
    miss(){this.missed=true}
    close(reason:string){
        if(this.active&&!this.failed) this.persist({...this.active,end:reason});
        this.active=undefined;
        this.missed=false;
    }
    append(session:string,s:LiveSample,status:RawStatusPayload,snapshot:()=>EditorSnapshot|null){
        if(this.failed)return;
        try{
            if(this.session!==session){
                this.close("Session changed");
                this.session=session;
            }
            const at=s.capturedAt;
            const prev=this.active??{id:crypto.randomUUID(),start:at,last:at,count:0,gaps:0,recipe:snapshot()};
            const gap=this.missed || at-prev.last>=2000;
            this.missed=false;
            const {time,fan,state,heater,setpoint,boardTemp,tempBelow,tempBelowFiltered,
                fanRpmMeasured,fanRpmSetpoint,fanPower,relayState,pidSensor,rorBelow}=status;
            const raw={time,fan,state,heater,setpoint,boardTemp,tempBelow,tempBelowFiltered,
                fanRpmMeasured,fanRpmSetpoint,fanPower,relayState,pidSensor,rorBelow};
            this.active={...prev,count:prev.count+1,last:at,gaps:prev.gaps+Number(gap)};
            this.persist(this.active,{id:prev.id,index:prev.count,at,gap,raw,
                ticks:s.validClock?Math.round(s.roastTimeSeconds*10):null,
                actual:s.beanTempC,setpoint:s.setpointC});
        }catch{this.error()}
    }
}
