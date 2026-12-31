import {useEffect, useRef} from "react";

interface Props {
    label:string;
    disabled:boolean;
    step:()=>void;
    start:()=>void;
    finish:()=>void;
    children:string;
}

export function TrimKey({label,disabled,step,start,finish,children}:Props) {
    const timer = useRef<number>();
    const latest = useRef({step,finish,disabled});
    latest.current = {step,finish,disabled};
    function stop() {
        if (timer.current === undefined) return;
        clearTimeout(timer.current);
        timer.current = undefined;
        latest.current.finish();
    }
    useEffect(()=>{
        window.addEventListener("blur",stop);
        return ()=>{window.removeEventListener("blur",stop);stop()};
    },[]);
    return <button aria-label={label} disabled={disabled}
        onContextMenu={e=>e.preventDefault()}
        onPointerDown={e=>{
            if (!e.isPrimary || e.button !== 0 || timer.current !== undefined) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            start();
            step();
            let interval=190;
            function repeat() {
                if (latest.current.disabled) return stop();
                latest.current.step();
                interval=Math.max(65,interval-18);
                timer.current=window.setTimeout(repeat,interval);
            }
            timer.current=window.setTimeout(repeat,420);
        }}
        onLostPointerCapture={stop} onPointerUp={stop} onPointerCancel={stop}
        onClick={e=>{if(e.detail===0) step()}}
    >{children}</button>;
}
