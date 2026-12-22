import { useState } from "react";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { Diagnostics } from "../ble/diagnostics";

export function DiagnosticsPanel({ log }: { log: Diagnostics }) {
    const [summary, setSummary] = useState("");
    function download() {
        const report = log.report();
        const blob = new Blob([JSON.stringify(report)], {type: "application/json"});
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = "freekawa-diagnostics-" + report.exportedAt.replace(/[:.]/g, "-") + ".json";
        document.body.append(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(link.href), 60000);
        const s = report.summary;
        setSummary(`Snapshot · ${s.replies}/${s.polls} live replies · ${s.timeouts} timeouts · ${s.missingTemperature} missing temperatures · ${report.droppedEvents} older events discarded`);
    }
    return (
        <Stack spacing={1} sx={{py: 1}}>
            <Typography variant="subtitle2">Diagnostics</Typography>
            <Typography variant="body2">
                The last 12,000 events stay in this tab until reload. Includes connection events,
                readings and recipe curves. Export before closing. Nothing is uploaded.
            </Typography>
            <Button variant="outlined" onClick={download}>Export diagnostics</Button>
            {summary && <Typography role="status" variant="caption">{summary}</Typography>}
        </Stack>
    );
}
