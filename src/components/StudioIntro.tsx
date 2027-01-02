import {useEffect,useRef} from "react";
import type {Capacity} from "../utils/home";

const key = "rw.intro.v1";
export function StudioIntro({connected,capacity,choose,temporary,locked}:{
    connected:boolean; capacity:Capacity; choose:(value:Capacity)=>void; temporary:boolean; locked:boolean;
}){
    const dialog=useRef<HTMLDialogElement>(null);
    useEffect(()=>{
        try { if(localStorage.getItem(key)==="seen")return } catch {}
        dialog.current?.showModal();
    },[]);
    return <div className="rw-intro">
        <button type="button" onClick={()=>dialog.current?.showModal()}>Beta · Quick guide</button>
        <label>Roaster <select disabled={locked} value={capacity??""} onChange={e=>{
            const v=e.target.value;
            choose(v==="50"?50:v==="100"?100:null);
        }}>
            <option value="">Model unknown</option>
            <option value="50">Home 1.0 · 50 g</option>
            <option value="100">Home 2.0 · 100 g</option>
        </select></label>
        <small>{locked?"Model saved with this batch.":!connected?"Select your model after connecting. Offline choices are temporary.":temporary?"This session only.":"Manual selection · saved per roaster in this browser."}</small>
        <dialog ref={dialog} className="fk-bt-help" aria-labelledby="rw-welcome"
            onClose={()=>{try{localStorage.setItem(key,"seen")}catch{}}}>
            <section>
                <small>ROASTWORKS / EARLY BETA</small>
                <h2 id="rw-welcome">Your first roast</h2>
                <p>Start in <strong>Library</strong>. Explore a recipe and adjust it in Editor, even without a roaster. Guided suggestions are experimental.</p>
                <p>For Bluetooth, try desktop Chrome or Edge, or Bluefy on iPhone. After connecting, check the label and select your Home model. This sets weight defaults and limits. Curves stay unchanged.</p>
                <p><strong>Send only when idle.</strong> Check the recipe on the roaster before starting. Stay with it through cooling. Hardware support is still being tested.</p>
                <p>Recipes and history stay in this browser. Export important batches before clearing site data.</p>
                <p>Independent project based on <a href="https://github.com/tylergunderson/freekawa-web" target="_blank" rel="noreferrer">FreeKawa</a> by Tyler Gunderson.</p>
                <form method="dialog" className="fk-row"><button autoFocus className="primary">Open studio</button></form>
            </section>
        </dialog>
    </div>;
}
