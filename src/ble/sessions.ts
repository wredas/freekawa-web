import type { IkawaProfile, Point } from "../types/profile";
import type { profileValues } from "./diagnostics";

const copyPoints = (points: Point[]) => points.map(({ x, y }) => ({ x, y }));

// Explicit allowlist. An imported recipe may also contain credentials or links.
export function editorSnapshot(p: IkawaProfile, unit?: "C" | "F", snap?: boolean) {
    return {
        name: p.profile_name, version: p.version,
        origin: p.metadata?.origin, farm: p.metadata?.farm,
        curvePoints: copyPoints(p.curve_points),
        airflowPoints: copyPoints(p.annotations),
        cooldownPoints: copyPoints(p.meta_points),
        markers: p.roast_markers?.map(({ stage, label, time_raw }) => ({ stage, label, time_raw })),
        cooldownMinimumEnforced: p._cooldownMinEnforced,
        displayUnit: unit, snap,
    };
}

export type EditorSnapshot = ReturnType<typeof editorSnapshot>;
type Settings = ReturnType<typeof profileValues>;
type Recipe = {
    association: "unknown" | "read-only" | "settings-match" | "settings-differ";
    editor?: EditorSnapshot;
    sent?: Settings;
    transferId?: string;
    readback?: Settings;
    readAt?: string;
    readName?: string;
    differences?: string[];
};
type LogEvent = {
    at: string;
    connection: number;
    operation: string;
    sessionId?: string;
    transferId?: string;
    outcome?: string;
    details?: Record<string, unknown>;
};
type Session = {
    id: string;
    connection: number;
    startedAt: string;
    reason: string;
    endedBy?: string;
    recipe: Recipe;
    firstPoll: LogEvent;
};

// Only active and retained poll events keep their session context alive.
// Changing the editor, reading another profile or evicting a transfer event
// cannot rewrite the evidence attached to a previous batch.
export class SessionLog {
    private sessions = new WeakMap<LogEvent, Session>();
    private active?: Session;
    private recipe: Recipe = { association: "unknown" };
    private boundary = "first-poll";
    private previousTime?: number;
    private serial = 0;
    private transfers = 0;

    get currentId() { return this.active?.id; }
    get transferId() { return this.recipe.transferId; }

    split(reason: string) {
        if (this.active) this.active.endedBy = reason;
        this.active = undefined;
        this.previousTime = undefined;
        this.boundary = reason;
    }

    reset(reason: string) {
        this.split(reason);
        this.recipe = { association: "unknown" };
    }

    sending(sent: Settings, editor?: EditorSnapshot) {
        this.split("profile-send");
        this.recipe = { association: "unknown", transferId: "T" + ++this.transfers, editor, sent };
    }

    read(readback: Settings, readName?: string, differences?: string[]) {
        if (!readback) return;
        const same = JSON.stringify(this.recipe.readback) === JSON.stringify(readback)
            && this.recipe.readName === readName;
        if (this.active && !same) this.split("profile-changed");
        const linked = differences !== undefined || same;
        this.recipe = {
            ...(linked ? this.recipe : {}),
            association: differences === undefined
                ? (same ? this.recipe.association : "read-only")
                : differences.length ? "settings-differ" : "settings-match",
            readback, readName, readAt: new Date().toISOString(),
            differences: differences ?? (same ? this.recipe.differences : undefined),
        };
    }

    attach(event: LogEvent) {
        if (!this.active) {
            this.active = {
                id: "R" + ++this.serial, connection: event.connection,
                startedAt: event.at, firstPoll: event, reason: this.boundary, recipe: this.recipe,
            };
        }
        event.sessionId = this.active.id;
        this.sessions.set(event, this.active);
    }

    received(event: LogEvent, time: unknown) {
        if (!this.active || this.sessions.get(event) !== this.active) return;
        if (typeof time !== "number" || !Number.isInteger(time) || time < 0) return;
        // Device time is in tenths. A jump back to the first 5 s is a
        // candidate boundary only. Firmware state codes remain unverified.
        if (this.previousTime !== undefined && time <= 50 && this.previousTime - time >= 100) {
            this.split("possible-clock-reset");
            this.attach(event);
        }
        this.previousTime = time;
    }

    summarize(events: LogEvent[]) {
        const rows = new Map<string, Omit<Session, "firstPoll"> & {
            truncated: boolean; retainedPolls: number; lastPollAt: string; failedPolls: number;
        }>();
        for (const event of events) {
            const session = this.sessions.get(event);
            if (!session) continue;
            const { firstPoll, ...info } = session;
            const row = rows.get(info.id) ?? {
                ...info, truncated: event !== firstPoll, retainedPolls: 0,
                lastPollAt: event.at, failedPolls: 0,
            };
            row.retainedPolls++;
            row.lastPollAt = event.at;
            if (event.outcome === "error" || event.outcome === "timeout") row.failedPolls++;
            rows.set(info.id, row);
        }
        return [...rows.values()];
    }
}
