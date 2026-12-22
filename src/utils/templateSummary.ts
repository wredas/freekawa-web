import type { MessageType } from "../types/protobuf";
import type { Point } from "../types/profile";
import { base64ToUint8Array } from "./base64.ts";

export function templateSummary(schema: MessageType, link: string) {
    if (!schema) return null;
    try {
        const recipe = schema.decode(base64ToUint8Array(link)).toJSON();
        const points: Point[] = recipe.curvePoints ?? recipe.curve_points;
        if (!points?.length) return null;

        // The temperature curve ends before cooldown. Both axes use tenths.
        const seconds = Math.round(points[points.length - 1].x / 10);
        const peak = Math.max(...points.map((point) => point.y)) / 10;
        if (!Number.isFinite(seconds) || !Number.isFinite(peak)) return null;
        const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
        return `Roast time ${time} · Peak target ${peak.toFixed(1)} °C`;
    } catch {
        return null;
    }
}
