import type { IkawaProfile } from "../types/profile";

// Use device ticks (tenths of a second) throughout, including first crack.
export interface Batch {
    when: number;
    recipe: IkawaProfile | null;
    elapsed: number;
    fc: number | null;
    end?: "Profile end" | "Marked cooling" | "Clock reset" | "Disconnected";
    green: string;
    roasted: string;
    notes: string;
    score: string;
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
