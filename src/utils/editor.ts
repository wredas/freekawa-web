// The profile stores time in tenths of a second. Keep that precision across edits.
export function clock(raw:number) {
    if (!Number.isFinite(raw) || raw < 0) return "—";
    const ticks = Math.round(raw);
    const pad = (n:number) => String(n).padStart(2,"0");
    return pad(Math.floor(ticks/600)) + ":" + pad(Math.floor(ticks/10)%60) +
        (ticks%10 ? "." + ticks%10 : "");
}

export function parseClock(text:string) {
    const m = /^(\d{1,2}):?([0-5]\d)(?:[.,](\d))?$/.exec(text.trim());
    return m ? Number(m[1])*600 + Number(m[2])*10 + Number(m[3] || 0) : NaN;
}

export function insertion(points:{x:number}[], raw:number, snap:boolean) {
    if (!Number.isFinite(raw)) return null;
    const step = snap ? 10 : 1;
    const x = Math.round(raw/step)*step;
    const index = points.findIndex(p => p.x >= x);
    if (index < 1 || x-points[index-1].x < step || points[index].x-x < step) return null;
    return {index,x};
}
