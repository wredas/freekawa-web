import { useState, useSyncExternalStore } from "react";
import LinearProgress from "@mui/material/LinearProgress";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { Diagnostics } from "../ble/diagnostics";

const localTime = new Intl.DateTimeFormat("en-GB", {
    day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit",
});

function LogUsage({ log, running }: { log: Diagnostics; running: boolean }) {
    const { count, capacity, dropped, oldest, latest } = useSyncExternalStore(log.subscribe, log.getSnapshot);
    const percent = 100 * count / capacity;
    return (
        <Stack spacing={0.75}>
            <Typography variant="body2">
                {count.toLocaleString("en-US")} of {capacity.toLocaleString("en-US")} events saved in this tab
            </Typography>
            <LinearProgress variant="determinate" value={percent} aria-label="Log space used"
                color={percent >= 90 ? "warning" : "primary"} />
            {oldest && latest && (
                <Typography variant="caption" color="text.secondary">
                    First event · {localTime.format(new Date(oldest))}<br />
                    Latest event · {localTime.format(new Date(latest))}
                </Typography>
            )}
            {running && (
                <>
                    <Typography variant="body2">
                        Live session · {log.sessionId ?? "Waiting for next reading"}
                    </Typography>
                    <Button variant="outlined" onClick={() => log.mark("manual-batch")}
                        disabled={!log.sessionId}>
                        Mark new batch
                    </Button>
                    <Typography variant="caption">
                        Starts a new log section with the next Live request. No command is sent.
                    </Typography>
                </>
            )}
            {percent >= 90 && (
                <Typography variant="body2" color="warning.dark">
                    {dropped > 0
                        ? `Log full. Older events replaced: ${dropped.toLocaleString("en-US")}.`
                        : count === capacity ? "Log full." : "Log nearly full."}
                    {" "}Export now to keep the earliest remaining events.
                </Typography>
            )}
        </Stack>
    );
}

export function DiagnosticsPanel({ log, running }: { log: Diagnostics; running: boolean }) {
    const [summary, setSummary] = useState("");
    function download() {
        const report = log.report();
        const blob = new Blob([JSON.stringify(report)], {type: "application/json"});
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = "ROASTWORKS-diagnostics-" + report.exportedAt.replace(/[:.]/g, "-") + ".json";
        document.body.append(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(link.href), 60000);
        const s = report.summary;
        setSummary(`Snapshot · ${report.sessions.length} Live sessions · ${s.replies}/${s.polls} live replies · ${s.timeouts} timeouts · ${s.missingTemperature} missing temperatures · ${report.droppedEvents} older events discarded`);
    }
    return (
        <Stack spacing={1} sx={{py: 1}}>
            <Typography variant="subtitle2">Diagnostics</Typography>
            <LogUsage log={log} running={running} />
            <Typography variant="body2">
                An empty log holds about 100 minutes of Live at two requests per second.
                Each request and its reply count as one event. Connections and profile transfers
                also use space. Browsing menus and editing recipes don’t.
            </Typography>
            <Typography variant="body2">
                Live starts a new session. A clock reset can also split a session.
                The last profile read from the roaster is a reference, not proof of the active recipe.
            </Typography>
            <Typography variant="body2">
                The file includes recipe names, origin, markers, settings and readings.
                New events replace the oldest when full. Export after cooling, before reloading or
                closing this tab. Export keeps the log. Nothing is uploaded.
            </Typography>
            <Button variant="outlined" onClick={download}>Export diagnostics</Button>
            {summary && <Typography role="status" variant="caption">{summary}</Typography>}
        </Stack>
    );
}
