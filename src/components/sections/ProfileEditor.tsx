import { useState } from "react";
import Dialog from "@mui/material/Dialog";
import Undo from "@mui/icons-material/Undo";
import Redo from "@mui/icons-material/Redo";
import Fullscreen from "@mui/icons-material/Fullscreen";
import FullscreenExit from "@mui/icons-material/FullscreenExit";
import DeleteOutline from "@mui/icons-material/DeleteOutline";
import { MAX_TEMP_POINTS, MAX_AIRFLOW_POINTS } from "../../rules";
import "./editor.css";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import TextField from "@mui/material/TextField";
import FormControlLabel from "@mui/material/FormControlLabel";
import Switch from "@mui/material/Switch";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Accordion from "@mui/material/Accordion";
import AccordionSummary from "@mui/material/AccordionSummary";
import AccordionDetails from "@mui/material/AccordionDetails";
import Alert from "@mui/material/Alert";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import { ProfileChart } from "../chart/ProfileChart";
import { TemperaturePointsTable } from "../tables/TemperaturePointsTable";
import { AirflowPointsTable } from "../tables/AirflowPointsTable";

interface ProfileEditorProps {
    profile: any;
    lastParsedWasPro: boolean;
    isDownsampledForHome: boolean;
    setProfile: (updater: any) => void;
    chartRef: React.MutableRefObject<any>;
    chartData: any;
    chartOptions: any;
    undo: () => void;
    redo: () => void;
    canUndo: boolean;
    canRedo: boolean;
    handlePointerDown: (e: any) => void;
    handlePointerMove: (e: any) => void;
    handleAirPointerMove: (e: any) => void;
    handlePointerUp: () => void;
    tempUnit: "C" | "F";
    setTempUnit: (v: "C" | "F") => void;
    snapEnabled: boolean;
    setSnapEnabled: (v: boolean) => void;
    tempUnitLabel: string;
    points: Array<{ index: number; x: number; y: number }>;
    displayAirflowPoints: Array<{
        index: number;
        x: number;
        y: number;
        source: "annotation" | "meta";
    }>;
    maxRoastSeconds: number;
    maxTempDisplay: number;
    addPoint: () => void;
    addAirflowPoint: () => void;
    setPointTimeSeconds: (idx: number, value: string) => void;
    setPointTempDegrees: (idx: number, value: string) => void;
    removePoint: (idx: number) => void;
    tempToDisplay: (celsius: number) => number;
    lastAnnotationIndex: number;
    setAirflowTimeSeconds: (
        idx: number,
        value: string,
        source?: "annotation" | "meta",
    ) => void;
    airflowRawToPercent: (raw: number) => number;
    airflowPercentToRaw: (pct: number) => number;
    updateAirflowPoint: (
        idx: number,
        field: "x" | "y",
        val: number,
        source?: "annotation" | "meta",
    ) => void;
    removeAirflowPoint: (idx: number) => void;
    isValid: boolean;
    validationErrors: string[];
    canDirectBleSend: boolean;
    canOpenInHome: boolean;
    homeExportReason: string;
}

export function ProfileEditor({
    profile,
    lastParsedWasPro,
    isDownsampledForHome,
    setProfile,
    chartRef,
    chartData,
    chartOptions,
    undo, redo, canUndo, canRedo,
    handlePointerDown,
    handlePointerMove,
    handleAirPointerMove,
    handlePointerUp,
    tempUnit,
    setTempUnit,
    snapEnabled,
    setSnapEnabled,
    tempUnitLabel,
    points,
    displayAirflowPoints,
    maxRoastSeconds,
    maxTempDisplay,
    addPoint,
    addAirflowPoint,
    setPointTimeSeconds,
    setPointTempDegrees,
    removePoint,
    tempToDisplay,
    lastAnnotationIndex,
    setAirflowTimeSeconds,
    airflowRawToPercent,
    airflowPercentToRaw,
    updateAirflowPoint,
    removeAirflowPoint,
    isValid,
    validationErrors,
    canDirectBleSend,
    canOpenInHome,
    homeExportReason,
}: ProfileEditorProps) {
    const [air, setAir] = useState(false);
    const [selected, select] = useState(1);
    const [expanded, expand] = useState(false);
    const list = air ? displayAirflowPoints : points;
    const count = air ? (profile.annotations?.length ?? 0) : points.length;
    const index = Math.max(0, Math.min(selected, list.length - 1));
    const point = list[index];
    const source = air ? displayAirflowPoints[index]?.source : undefined;
    const cooling = source === "meta";
    const fixed = !point || (index === 0 && !cooling);
    const lockedTime = fixed || (source === "annotation" && index === lastAnnotationIndex);
    const value = !point ? 0 : air ? airflowRawToPercent(point.y) : tempToDisplay(point.y / 10);
    const seconds = Number(point?.x || 0) / 10;
    const time = String(Math.floor(seconds / 60)).padStart(2, "0") + ":" +
        (seconds % 60).toFixed(seconds % 1 ? 1 : 0).padStart(seconds % 1 ? 4 : 2, "0");
    function changeTime(delta:number) {
        const next = Math.round(seconds) + delta;
        if (next < 0 || next > maxRoastSeconds) return;
        if (air) setAirflowTimeSeconds(index, String(next), source);
        else setPointTimeSeconds(index, String(next));
    }
    function changeValue(delta:number) {
        if (air) updateAirflowPoint(index, "y", airflowPercentToRaw(value + delta), source);
        else setPointTempDegrees(index, String(value + delta));
    }
    function stepper(label:string, reading:string, locked:boolean, change:(n:number)=>void) {
        return <div className="trim">
            <button disabled={locked} aria-label={"Decrease " + label} onClick={()=>change(-1)}>−</button>
            <div><small>{label}</small><output>{reading}</output></div>
            <button disabled={locked} aria-label={"Increase " + label} onClick={()=>change(1)}>+</button>
        </div>;
    }
    const panel = <section className="fk-editor" data-air={air}>
        <div className="fk-toolbar">
            <strong>{profile.profile_name || "Untitled recipe"}</strong>
            <button aria-label="Undo" title="Undo" disabled={!canUndo} onClick={undo}><Undo /></button>
            <button aria-label="Redo" title="Redo" disabled={!canRedo} onClick={redo}><Redo /></button>
            <button aria-label={expanded ? "Close full screen" : "Full screen"} onClick={()=>expand(!expanded)}>
                {expanded ? <FullscreenExit/> : <Fullscreen/>}
            </button>
        </div>
        <div className="curve-modes">
            <button aria-pressed={!air} onClick={()=>{setAir(false);select(1)}}>Temperature {tempUnitLabel}</button>
            <button aria-pressed={air} onClick={()=>{setAir(true);select(1)}}>Airflow %</button>
        </div>
        <ProfileChart {...{chartRef,chartData,chartOptions,air,selected:index,select,
            handlePointerDown,handlePointerMove,handleAirPointerMove,handlePointerUp}} />
        <div className="point-row">
            <button aria-label="Previous point" disabled={!index} onClick={()=>select(index-1)}>‹</button>
            <span>{!point ? "No points" : cooling ? "Cooling" : "Point " + (index + 1) + " / " + count}</span>
            <button aria-label="Next point" disabled={index >= list.length-1} onClick={()=>select(index+1)}>›</button>
            <button aria-label="Add point" disabled={!air && points.length >= MAX_TEMP_POINTS}
                onClick={()=>{
                    if (air) { addAirflowPoint(); select(count === 1 ? 1 : Math.max(0, count - 1)); }
                    else { addPoint(); select(points.length); }
                }}>+ Add</button>
            <button aria-label="Remove point" disabled={fixed || cooling} onClick={()=>{
                if (air) removeAirflowPoint(index); else removePoint(index);
                select(Math.max(0,index-1));
            }}><DeleteOutline/></button>
        </div>
        <div className="trims">
            {stepper("Time", point ? time : "—", lockedTime, changeTime)}
            {stepper(air ? "Airflow" : "Target", point ? Number(value.toFixed(1)) + (air ? "%" : tempUnitLabel) : "—", fixed, changeValue)}
        </div>
        <p className="curve-note">{!point ? "Add a point to start." : fixed ? "The start point is fixed." :
            cooling ? "Cooling end · Adjust time and fan with the keys." :
            lockedTime ? "Time follows the roast end. Adjust airflow with the keys." :
            "Drag a point or use the keys to adjust it."}
            <span>Dashed line · {air ? "Temperature" : "Airflow"}</span>
        </p>
        {air && count > MAX_AIRFLOW_POINTS && <Alert severity="info">Home link export supports up to {MAX_AIRFLOW_POINTS} airflow points, excluding cooling.</Alert>}
        {!isValid && <Alert severity="error">{validationErrors.join(" · ")}</Alert>}
    </section>;
    return (
        <>
            {expanded ? <Dialog fullScreen open onClose={()=>expand(false)} aria-label="Full screen profile">
                {panel}
            </Dialog> : panel}
            <details className="fk-details"><summary>Recipe details &amp; settings</summary>
            <TextField
                label="Coffee name"
                value={profile.profile_name || ""}
                onChange={(e) =>
                    setProfile((prev: any) => ({
                        ...prev,
                        profile_name: e.target.value,
                    }))
                }
                variant="outlined"
                size="small"
                fullWidth
                sx={{ mt: 2, mb: 1 }}
            />
            <TextField
                label="Origin (Optional)"
                value={profile.metadata?.origin || profile.metadata?.farm || ""}
                onChange={(e) =>
                    setProfile((prev: any) => ({
                        ...prev,
                        metadata: {
                            ...(prev.metadata || {}),
                            origin: e.target.value,
                        },
                    }))
                }
                variant="outlined"
                size="small"
                fullWidth
                sx={{ mb: 1 }}
            />

                <Box
                    sx={{
                        display: "flex",
                        alignItems: "center",
                        gap: 2,
                        mt: 1,
                        justifyContent: "space-between",
                        flexWrap: "wrap",
                    }}
                >
                    <ToggleButtonGroup
                        size="small"
                        value={tempUnit}
                        exclusive
                        onChange={(_, v) => v && setTempUnit(v)}
                    >
                        <ToggleButton value="C">°C</ToggleButton>
                        <ToggleButton value="F">°F</ToggleButton>
                    </ToggleButtonGroup>
                    <FormControlLabel
                        control={
                            <Switch
                                checked={snapEnabled}
                                onChange={(e) => setSnapEnabled(e.target.checked)}
                                size="small"
                            />
                        }
                        label={`Snap 1s / 1${tempUnitLabel}`}
                    />
                </Box>
            </details>
            <details className="fk-details"><summary>All points &amp; precise values</summary>
            <TemperaturePointsTable
                points={points}
                tempUnitLabel={tempUnitLabel}
                maxRoastSeconds={maxRoastSeconds}
                maxTempDisplay={maxTempDisplay}
                addPoint={addPoint}
                setPointTimeSeconds={setPointTimeSeconds}
                setPointTempDegrees={setPointTempDegrees}
                removePoint={removePoint}
                tempToDisplay={tempToDisplay}
            />

            <AirflowPointsTable
                displayAirflowPoints={displayAirflowPoints}
                maxRoastSeconds={maxRoastSeconds}
                lastAnnotationIndex={lastAnnotationIndex}
                addAirflowPoint={addAirflowPoint}
                setAirflowTimeSeconds={setAirflowTimeSeconds}
                airflowRawToPercent={airflowRawToPercent}
                airflowPercentToRaw={airflowPercentToRaw}
                updateAirflowPoint={updateAirflowPoint}
                removeAirflowPoint={removeAirflowPoint}
            />

            </details>
            {profile.roast_markers && profile.roast_markers.length > 0 && (
                <Box sx={{ mb: 2, p: 2, background: "#fafafa", borderRadius: 1 }}>
                    <Typography variant="h6" sx={{ mb: 1 }}>
                        Roast Stages
                    </Typography>
                    <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
                        {profile.roast_markers.map((m: any, i: number) => (
                            <Box
                                key={i}
                                sx={{ display: "flex", justifyContent: "space-between" }}
                            >
                                <div>
                                    <strong>{m.label || m.stage}</strong>
                                </div>
                                <div style={{ color: "text.secondary" }}>
                                    {typeof m.time_raw === "number"
                                        ? `${Math.floor(m.time_raw / 10 / 60)}:${String(
                                              Math.round((m.time_raw / 10) % 60),
                                          ).padStart(2, "0")} min`
                                        : "-"}
                                </div>
                            </Box>
                        ))}
                    </Box>
                </Box>
            )}

            <div className="controls" style={{ alignItems: "flex-start" }}>
                <div style={{ flex: 1 }}>
                    <Box sx={{ mb: 2 }} />
                    {lastParsedWasPro && profile && !isDownsampledForHome && (
                        <Alert severity="info" sx={{ mb: 1 }}>
                            Pro profile detected. Direct roaster send is
                            available, but IKAWA Home export still requires Pro
                            to Home conversion.
                        </Alert>
                    )}
                    {isDownsampledForHome && profile && (
                        <Typography
                            variant="body2"
                            color="success.main"
                            sx={{ mb: 1 }}
                        >
                            Downsampled to Home-compatible profile.
                        </Typography>
                    )}
                    {profile && (
                        <Box sx={{ display: "grid", gap: 1, mb: 1 }}>
                            <Alert
                                severity={canDirectBleSend ? "success" : "warning"}
                            >
                                {canDirectBleSend
                                    ? "Direct roaster send is available for this profile."
                                    : "Direct roaster send is blocked until the validation issues below are fixed."}
                            </Alert>
                            <Alert
                                severity={canOpenInHome ? "success" : "info"}
                            >
                                {canOpenInHome
                                    ? "IKAWA Home share-link export is available."
                                    : homeExportReason ||
                                      "IKAWA Home share-link export is not currently available."}
                            </Alert>
                        </Box>
                    )}
                </div>
            </div>

            <Accordion
                sx={{ mt: 1 }}
                defaultExpanded={false}
                TransitionProps={{ unmountOnExit: true }}
            >
                <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                    <Typography variant="body2">Parsed profile (debug)</Typography>
                </AccordionSummary>
                <AccordionDetails>
                    <Box
                        component="pre"
                        sx={{
                            m: 0,
                            maxHeight: 200,
                            overflow: "auto",
                            p: 1,
                            borderRadius: 1,
                            backgroundColor: "rgba(18, 24, 28, 0.06)",
                            color: "text.primary",
                            fontFamily:
                                '"SFMono-Regular", "Menlo", "Consolas", monospace',
                            fontSize: 12,
                            whiteSpace: "pre-wrap",
                            wordBreak: "break-word",
                        }}
                    >
                        {JSON.stringify(profile, null, 2)}
                    </Box>
                </AccordionDetails>
            </Accordion>
        </>
    );
}
