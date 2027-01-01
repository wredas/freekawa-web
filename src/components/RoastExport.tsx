import {useState} from "react";
import {readRun} from "../ble/recordings";
import type {Batch} from "../utils/roastLog";
import {exportRoast,readingsCsv,savedRecipe} from "../utils/roastExport";

function download(file:string,contents:string,type:string){
    const url=URL.createObjectURL(new Blob([contents],{type}));
    const link=document.createElement("a");
    link.href=url;
    link.download=file;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
}

export function RoastExport({batch,dirty}:{batch:Batch;dirty:boolean}){
    const [busy,setBusy]=useState(false);
    const [notice,setNotice]=useState<string[]>([]);
    async function save(kind:"roast"|"recipe"|"csv"){
        const stem="ROASTWORKS-"+new Date(batch.when).toISOString().replace(/[:.]/g,"-");
        setBusy(true);
        setNotice([]);
        try{
            if(kind==="recipe"){
                const recipe=savedRecipe(batch);
                if(recipe)download(stem+"-recipe.json",JSON.stringify({format:"FreeKawa.recipe.v1",recipe},null,2),"application/json");
                return;
            }
            const data=await exportRoast(batch,readRun);
            const count=data.recordings.reduce((n,r)=>n+r.readings.length,0);
            if(kind==="csv"&&!count){
                setNotice(["No available readings for a CSV file.",...data.warnings]);
                return;
            }
            if(kind==="csv")download(stem+"-readings.csv",readingsCsv(data),"text/csv;charset=utf-8");
            else download(stem+"-roast.json",JSON.stringify(data),"application/json");
            setNotice([count+" readings included.",...data.warnings]);
        }catch{
            setNotice(["Could not prepare this file. Try again or export the recipe separately."]);
        }finally{setBusy(false)}
    }
    return <details>
        <summary>Export roast</summary>
        {dirty?<p role="status">Save your changes under Weights &amp; cupping notes before exporting.</p>:<>
            <p>Full roast includes saved details, notes, recipe and all linked Live sessions. Sessions may extend beyond this batch.</p>
            <div className="fk-row">
                <button type="button" className="primary" disabled={busy} onClick={()=>save("roast")}>Full roast · JSON</button>
                {!!batch.recordings?.length&&<button type="button" disabled={busy} onClick={()=>save("csv")}>Readings · CSV</button>}
                {batch.recipe&&<button type="button" disabled={busy} onClick={()=>save("recipe")}>Recipe · JSON</button>}
            </div>
            <div role="status">{busy?"Preparing file…":notice.map((line,i)=><p key={i}>{line}</p>)}</div>
        </>}
    </details>;
}
