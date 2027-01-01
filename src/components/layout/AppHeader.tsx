import {useRef, useState} from "react";
import AppBar from "@mui/material/AppBar";
import Toolbar from "@mui/material/Toolbar";

interface AppHeaderProps {
    connected: boolean;
    available: boolean;
    connecting: boolean;
    lost: boolean;
    onConnection: () => void;
}

export function AppHeader({
    connected,
    available, connecting, lost, onConnection,
}: AppHeaderProps) {
    const status = connected ? "Connected" : !available ? "BT unavailable"
        : connecting ? "Connecting" : lost ? "Link lost" : "Disconnected";
    const help=useRef<HTMLDialogElement>(null);
    const [copy,setCopy]=useState<"idle"|"done"|"manual">("idle");
    const unavailable=!available && !connected;
    const url=new URL(import.meta.env.BASE_URL,window.location.origin).href;
    async function copyAddress(){
        try{
            await navigator.clipboard.writeText(url);
            setCopy("done");
        }catch{setCopy("manual")}
    }
    return (
        <>
        <AppBar position="static" color="transparent" elevation={0} className="studio-header">
            <Toolbar>
                <a className="studio-brand" href={import.meta.env.BASE_URL}>
                    FreeKawa Studio
                    <small>WREDAS</small>
                </a>
                <button className="studio-status" data-status={status}
                    aria-label={unavailable?"Bluetooth unavailable. How to connect":`Bluetooth: ${status}. Show connection panel`}
                    aria-haspopup={unavailable?"dialog":undefined}
                    onClick={unavailable?()=>{setCopy("idle");help.current?.showModal()}:onConnection}>
                    <span role="status" aria-live="polite">{status}</span>
                </button>
            </Toolbar>
        </AppBar>
        {unavailable&&<dialog ref={help} className="fk-bt-help" aria-labelledby="bt-heading"
            onClick={event=>{if(event.target===event.currentTarget)help.current?.close()}}>
            <section>
                <small>IKAWA HOME · BLUETOOTH</small>
                <h2 id="bt-heading">Bluetooth unavailable</h2>
                <p>This browser can’t connect to your roaster via Bluetooth.</p>
                <strong>On iPhone</strong>
                <ol>
                    <li>Download <a href="https://apps.apple.com/app/bluefy-web-ble-browser/id1492822055"
                        target="_blank" rel="noopener noreferrer">Bluefy from the App Store</a>.</li>
                    <li>Tap <strong>Copy link</strong> below.</li>
                    <li>Paste the link into Bluefy’s address bar and open FreeKawa Studio.</li>
                </ol>
                <p>On a computer, try Chrome or Edge.</p>
                <p>You can still create and edit recipes here. Saved recipes stay in this browser.</p>
                {copy==="manual"&&<input aria-label="Studio link" readOnly value={url} onFocus={e=>e.target.select()}/>}
                <div role="status">{copy==="done"?"Link copied. Paste it in Bluefy.":copy==="manual"?"Select and copy the link above.":""}</div>
                <div className="fk-row">
                    <button className="primary" onClick={copyAddress}>Copy link</button>
                    <button onClick={()=>help.current?.close()}>Close</button>
                </div>
            </section>
        </dialog>}
        </>
    );
}
