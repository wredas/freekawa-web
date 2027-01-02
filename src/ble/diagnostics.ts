import { SessionLog, type EditorSnapshot } from "./sessions.ts";
import type { DeviceRoastProfile, DeviceRoastProfileLike, IkawaClient, RawStatusPayload } from "@freekawa/ikawa-home-protocol";
import { readSample, delta } from "./temperature.ts";

type Reply = Record<string, unknown>;
type Operation = "picker" | "connect" | "disconnect" | "initialProfile" | "getProfile"
    | "setProfile" | "readback" | "getSupportInfo" | "getBootloaderVersion"
    | "getMachineType" | "getMachineId" | "getErrorStatus" | "getStatus" | "poll";
type Event = {
    sessionId?: string;
    transferId?: string;
    operation: Operation | "manual-batch" | "disconnected" | "start" | "stop" | "comparison";
    at: string;
    connection: number;
    durationMs?: number;
    receivedAt?: string;
    outcome?: "pending" | "response" | "timeout" | "error";
    errorType?: string;
    details?: Reply;
};

export function profileValues(p?: DeviceRoastProfileLike) {
    if (!p) return null;
    return {
        schema: p.schema, tempSensor: p.tempSensor,
        tempPoints: p.tempPoints?.map(({time, temp}) => ({time, temp})),
        fanPoints: p.fanPoints?.map(({time, power}) => ({time, power})),
        cooldownFan: p.cooldownFan && {time: p.cooldownFan.time, power: p.cooldownFan.power},
    };
}

function profileFrom(reply: Reply) {
    return (reply.respProfileGet as {profile?: DeviceRoastProfileLike} | undefined)?.profile;
}

// Select protocol fields explicitly. Never serialize devices, identities,
// tokens, arbitrary exception messages or raw frame previews.
function details(operation: Operation, reply: Reply, recipeC: number | null): Reply {
    const {seq, resp} = reply;
    if (operation === "connect") return {mtu: reply.mtu};
    if (operation === "picker" || operation === "disconnect") return {};
    const info = reply.respMachPropGetSupportInfo as Reply | undefined;
    const boot = reply.respBootloaderGetVersion as Reply | undefined;
    const machine = reply.respMachPropType as Reply | undefined;
    const fault = reply.respMachStatusGetError as Reply | undefined;
    const result: Reply = {seq, resp, fields: Object.keys(reply)};
    if (info) result.profileSchema = info.profileSchema;
    if (boot) result.bootloader = {version: boot.version, revision: boot.revision};
    if (machine) result.machine = {type: machine.type_, variant: machine.variant};
    if (fault) result.machineError = fault.error;
    if (["getProfile", "initialProfile", "readback"].includes(operation)) {
        result.profile = profileValues(profileFrom(reply));
    }
    if (operation === "poll" || operation === "getStatus") {
        const raw = reply.respMachStatusGetAll as RawStatusPayload | undefined;
        // Status fields in the wire schema are all int32.
        result.raw = raw ? Object.fromEntries(Object.entries(raw).filter(([, v]) =>
            typeof v === "number" || (typeof v === "string" && /^-?\d+$/.test(v)))) : null;
        const sample = readSample(raw);
        result.temperature = !sample ? "noPayload" : raw?.tempBelow === undefined
            ? "missing" : sample.beanTempC === null ? "invalid" : "valid";
        if (sample) {
            result.tempBelowC = sample.beanTempC;
            result.setpointC = sample.setpointC;
            result.linearRecipeC = recipeC;
            result.setpointMinusLinearRecipeC = delta(sample.setpointC, recipeC);
        }
    }
    return result;
}

export class Diagnostics {
    private sessions = new SessionLog();
    get sessionId() { return this.sessions.currentId; }

    private events: Event[] = [];
    private dropped = 0;
    private connection = 0;
    private readonly limit: number;

    private listeners = new Set<() => void>();

    subscribe = (listener: () => void) => {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    };

    // Stable between events, including when an in-flight request completes.
    private usage: ReturnType<Diagnostics["getUsage"]>;
    getSnapshot = () => this.usage;

    private getUsage() {
        return {
            count: this.events.length,
            capacity: this.limit,
            dropped: this.dropped,
            oldest: this.events[0]?.at,
            latest: this.events[this.events.length - 1]?.at,
        };
    }

    constructor(limit = 12000) {
        this.limit = limit;
        this.usage = this.getUsage();
    }

    mark(operation: Event["operation"], data?: Reply) {
        if (operation === "picker") this.connection++;
        if (operation === "picker" || operation === "disconnected" || operation === "disconnect") {
            this.sessions.reset(operation);
            this.curve = undefined;
        }
        if (operation === "start" || operation === "stop" || operation === "manual-batch") {
            this.sessions.split(operation);
        }
        const event: Event = {operation, connection: this.connection, at: new Date().toISOString(), details: data};
        if (operation === "poll") this.sessions.attach(event);
        if (operation === "setProfile" || operation === "readback" || operation === "comparison") {
            event.transferId = this.sessions.transferId;
        }
        if (this.events.length >= this.limit) {
            this.events.shift();
            this.dropped++;
        }
        this.events.push(event);
        this.publishUsage();
        return event;
    }

    private publishUsage() {
        this.usage = this.getUsage();
        this.listeners.forEach(listener => listener());
    }

    async track<T>(operation: Operation, call: () => Promise<T>, sent?: DeviceRoastProfile, editor?: EditorSnapshot) {
        const settings = profileValues(sent);
        if (sent) this.sessions.sending(settings, editor);
        const event = this.mark(operation, sent ? {sent: settings, editor} : {});
        event.outcome = "pending";
        const start = performance.now();
        let reply: T;
        try {
            reply = await call();
        } catch (error) {
            const name = error instanceof Error ? error.name : "Error";
            event.outcome = name === "IkawaCommandTimeoutError" ? "timeout" : "error";
            event.errorType = name;
            throw error;
        } finally {
            event.durationMs = Math.round(performance.now() - start);
        }
        event.outcome = "response";
        event.receivedAt = new Date().toISOString();
        try {
            const response = (reply ?? {}) as Reply;
            const raw = response.respMachStatusGetAll as RawStatusPayload | undefined;
            if (operation === "poll") {
                const before = event.sessionId;
                this.sessions.received(event, raw?.time);
                if (event.sessionId !== before) this.publishUsage();
            }
            const recipeC = raw && Number.isFinite(raw.time) ? this.recipeAt(Number(raw.time)) : null;
            Object.assign(event.details!, details(operation, response, recipeC));
        } catch {
            // Diagnostics must never turn a received reply into a failed command.
            event.details!.unparsed = true;
        }
        return reply;
    }

    private curve?: {time: number; temp: number}[];

    setCurve(profile?: DeviceRoastProfileLike, differences?: string[]) {
        if (profile) this.sessions.read(profileValues(profile), profile.name, differences);
        else this.sessions.reset("no-profile");
        this.curve = profile?.tempPoints?.map(({time, temp}) => ({time, temp}));
    }

    private recipeAt(time: number) {
        const points = this.curve;
        if (!points || points.length < 2 || time < points[0].time) return null;
        for (let i = 1; i < points.length; i++) {
            const a = points[i - 1], b = points[i];
            if (time > b.time) continue;
            if (b.time <= a.time) return null;
            return (a.temp + (b.temp - a.temp) * (time - a.time) / (b.time - a.time)) / 10;
        }
        return null;
    }

    report() {
        // A requested disconnect can also fire the transport callback.
        const disconnected = new Set<number>();
        let previous: number | undefined;
        let lastSession: string | undefined;
        let longestSampleGapMs: number | null = null;
        for (const event of this.events) {
            if (event.operation === "disconnected" ||
                (event.operation === "disconnect" && event.outcome === "response")) {
                disconnected.add(event.connection);
            }
            if (["picker", "disconnected", "start", "stop"].includes(event.operation)) previous = undefined;
            if (event.operation === "poll" && event.sessionId !== lastSession) {
                previous = undefined;
                lastSession = event.sessionId;
            }
            if (event.operation !== "poll" || !event.receivedAt || !event.details?.raw) continue;
            const current = Date.parse(event.receivedAt);
            if (previous !== undefined) longestSampleGapMs = Math.max(longestSampleGapMs ?? 0, current - previous);
            previous = current;
        }
        const polls = this.events.filter(e => e.operation === "poll");
        const replies = polls.filter(e => e.outcome === "response");
        const times = replies.map(e => e.durationMs!);
        const count = (state: string) => replies.filter(e => e.details?.temperature === state).length;
        return {
            webBluetoothAvailable: typeof navigator !== "undefined" && "bluetooth" in navigator,
            format: "freekawa-diagnostics-v2",
            sessions: this.sessions.summarize(this.events),
            sessionNote: "Live segments inferred from controls, profile changes and clock resets. Readbacks describe observed settings, not proof of the active roast.",
            exportedAt: new Date().toISOString(),
            droppedEvents: this.dropped,
            units: "Device time and temperature in tenths of seconds and tenths of °C. Fan power in device units.",
            summary: {
                polls: polls.length, replies: replies.length,
                timeouts: polls.filter(e => e.outcome === "timeout").length,
                errors: polls.filter(e => e.outcome === "error").length,
                pending: polls.filter(e => e.outcome === "pending").length,
                missingTemperature: count("missing"), invalidTemperature: count("invalid"),
                noPayload: count("noPayload"), validTemperature: count("valid"),
                meanResponseMs: times.length ? Math.round(times.reduce((a,b) => a+b, 0) / times.length) : null,
                maxResponseMs: times.length ? Math.max(...times) : null,
                longestSampleGapMs, disconnects: disconnected.size,
                connectionAttempts: this.events.filter(e => e.operation === "connect").length,
                connections: this.events.filter(e => e.operation === "connect" && e.outcome === "response").length,
            },
            events: this.events,
        };
    }
}

// Only called by the explicit Send action. A matching curve is evidence of
// current device contents, not proof that this write caused those contents.
export async function sendAndRead(client: Pick<IkawaClient, "setProfile" | "getProfile" | "isConnected">,
    sent: DeviceRoastProfile, log: Diagnostics, editor?: EditorSnapshot) {
    log.setCurve();
    const response = await log.track("setProfile", () => client.setProfile(sent), sent, editor);
    if (response.resp !== "OK" && response.resp !== 1)
        throw new Error("Unconfirmed write reply. Check Profile before use.");
    if (!client.isConnected()) throw new Error("Disconnected before profile readback.");
    const readback = await log.track("readback", () => client.getProfile());
    const profile = profileFrom(readback);
    if (!client.isConnected() || !profile) throw new Error("Profile readback unavailable.");
    const expected = profileValues(sent)!;
    const actual = profileValues(profile)!;
    const differences = (Object.keys(expected) as (keyof typeof expected)[]).filter(key =>
        JSON.stringify(expected[key]) !== JSON.stringify(actual[key]));
    log.mark("comparison", {differences, matches: differences.length === 0});
    log.setCurve(profile, differences);
    return {response, profile, differences};
}

// No verified state-code mapping yet. Require physical confirmation in the UI
// and reject activity or incomplete evidence immediately before the only write.
export async function guardedTransfer(
    client: Pick<IkawaClient,"getStatus"|"setProfile"|"getProfile"|"isConnected">,
    sent: DeviceRoastProfile, log: Diagnostics, editor: EditorSnapshot,
    blocked: () => boolean,
) {
    if (blocked() || !client.isConnected()) throw Error("Transfer blocked. Check the connection and stop Live.");
    const reply = await log.track("getStatus", () => client.getStatus({timeoutMs:1500}));
    const s = reply.respMachStatusGetAll as Record<string,unknown> | undefined;
    if (blocked() || !client.isConnected() || !s || !Number.isInteger(s.state) ||
        s.time !== 0 || s.heater !== 0 || s.fan !== 0 ||
        (s.fanRpmMeasured != null && s.fanRpmMeasured !== 0)) {
        throw Error("Nothing sent. Activity detected or idle readings unavailable. Check the roaster.");
    }
    return sendAndRead(client,sent,log,editor);
}
