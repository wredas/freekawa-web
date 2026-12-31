import { normalizeTelemetrySample, type RawStatusPayload } from "@freekawa/ikawa-home-protocol";

// The protocol library substitutes zero for missing numbers. Check the original
// int32 fields while we can still distinguish absence from an explicit zero.
function temperature(raw: unknown): number | null {
    const value = typeof raw === "string" && /^-?\d+$/.test(raw) ? Number(raw) : raw;
    return typeof value === "number" && Number.isInteger(value)
        && value >= -2147483648 && value <= 2147483647 ? value / 10 : null;
}

export function readSample(status?: RawStatusPayload) {
    const sample = normalizeTelemetrySample(status);
    if (!status || !sample) return null;
    return {
        ...sample,
        validClock: status.time != null && /^\d+$/.test(String(status.time)) && Number.isSafeInteger(Number(status.time)),
        beanTempC: temperature(status.tempBelow),
        setpointC: temperature(status.setpoint),
    };
}

export type LiveSample = NonNullable<ReturnType<typeof readSample>>;

export function delta(actual: number | null, target: number | null) {
    return actual === null || target === null ? null : actual - target;
}

export function readingStatus(connected: boolean, running: boolean, ageMs: number, value: number | null) {
    if (!connected) return "Disconnected";
    if (!running) return "Paused";
    // Four nominal polling intervals. This is a UI threshold, not a device limit.
    if (ageMs >= 2000) return Math.floor(ageMs / 1000) + "s ago";
    return value === null ? "No reading" : "Live";
}
