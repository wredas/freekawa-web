import {useEffect,useRef} from "react";


const key = "rw.intro.v1";
export function StudioIntro(){
    const dialog=useRef<HTMLDialogElement>(null);
    useEffect(()=>{
        try { if(localStorage.getItem(key)==="seen")return } catch {}
        dialog.current?.showModal();
    },[]);
    return <div className="rw-intro">
        <button type="button" onClick={()=>dialog.current?.showModal()}>Beta · Quick guide</button>
        <dialog ref={dialog} className="fk-bt-help" aria-labelledby="rw-welcome"
            onClose={()=>{try{localStorage.setItem(key,"seen")}catch{}}}>
            <section>
                <small>ROASTWORKS / EARLY BETA</small>
                <h2 id="rw-welcome">Your first roast</h2>
                <p>Start in <strong>Library</strong>. Explore a recipe and adjust it in Editor, even without a roaster. Guided suggestions are experimental.</p>
                <p>For Bluetooth, try Chrome on Android or Bluefy on iPhone.</p>
                <p><strong>Send only when idle.</strong> Check the recipe on the roaster before starting. Stay with it through cooling. Hardware support is still being tested.</p>
                <p>Recipes and history stay in this browser. Export important batches before clearing site data.</p>
                <p>Independent project based on <a href="https://github.com/tylergunderson/freekawa-web" target="_blank" rel="noreferrer">FreeKawa</a> by Tyler Gunderson.</p>
                <form method="dialog" className="fk-row"><button autoFocus className="primary">Open studio</button></form>
            </section>
        </dialog>
    </div>;
}
