import { clock, insertion, parseClock } from "../../utils/editor";
import { TrimKey } from "./TrimKey";
import LockOutlined from "@mui/icons-material/LockOutlined";
import ShowChart from "@mui/icons-material/ShowChart";
import TableRows from "@mui/icons-material/TableRows";
import { useState } from "react";
import Dialog from "@mui/material/Dialog";
import Undo from "@mui/icons-material/Undo";
import Redo from "@mui/icons-material/Redo";
import Fullscreen from "@mui/icons-material/Fullscreen";
import FullscreenExit from "@mui/icons-material/FullscreenExit";
import DeleteOutline from "@mui/icons-material/DeleteOutline";
import { MAX_TEMP_POINTS, MAX_TEMP_CELSIUS, MAX_AIRFLOW_RAW, MIN_COOLDOWN_SECONDS, MAX_COOLDOWN_SECONDS, META_AIRFLOW_MIN_RAW, META_AIRFLOW_MAX_RAW } from "../../rules";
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

interface ProfileEditorProps {
    profile: any;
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
    validationErrors: string[];
    reviewTransfer: () => void;
    beginHold: () => void;
    endHold: () => void;
}

export function ProfileEditor({
    profile,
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
    validationErrors, reviewTransfer, beginHold, endHold,
}: ProfileEditorProps) {
    const [air,setAir] = useState(false);
    const [table,setTable] = useState(false);
    const [expanded,expand] = useState(false);
    const [selected,select] = useState(1);
    const [entry,setEntry] = useState<{i:number; time:boolean; text:string} | null>(null);
    const [notice,setNotice] = useState("");
    const list = air ? displayAirflowPoints : points;
    const count = air ? (profile.annotations?.length ?? 0) : points.length;
    const index = Math.max(0, Math.min(selected,list.length-1));
    const roastEnd = points[points.length-1]?.x ?? 0;
    const coolingEnd = profile.meta_points?.[0]?.x;
    const peak = points.length ? Math.max(...points.map(p=>p.y)) : null;
    const unit = air ? "%" : tempUnitLabel;
    const fanSource = (i:number) => air ? displayAirflowPoints[i]?.source : undefined;
    const cooling = (i:number) => fanSource(i)==="meta";
    const fixed = (i:number) => !list[i] || (i===0 && !cooling(i));
    const locked = (i:number) => fixed(i) || (air && !cooling(i) && i===lastAnnotationIndex);
    const amount = (i:number) => air ? airflowRawToPercent(list[i].y) :
        Number(tempToDisplay(list[i].y/10).toFixed(1));
    const read = (i:number,time:boolean) => !list[i] ? "—" : time ? clock(list[i].x) : amount(i)+unit;
    function bounds(i:number,time:boolean) {
        if (!time) {
            if (!air) return [tempToDisplay(0),tempToDisplay(MAX_TEMP_CELSIUS)];
            return cooling(i) && profile._cooldownMinEnforced ?
                [airflowRawToPercent(META_AIRFLOW_MIN_RAW),airflowRawToPercent(META_AIRFLOW_MAX_RAW)] : [0,100];
        }
        const gap = snapEnabled ? 10 : 1;
        if (cooling(i)) return [roastEnd+(profile._cooldownMinEnforced ? MIN_COOLDOWN_SECONDS*10 : 1),
            Math.min(maxRoastSeconds*10,roastEnd+MAX_COOLDOWN_SECONDS*10)];
        const next = list[i+1];
        return [(list[i-1]?.x ?? 0)+gap,next ? next.x-gap :
            (maxRoastSeconds-(profile._cooldownMinEnforced ? MIN_COOLDOWN_SECONDS : 0))*10];
    }
    function commit(i:number,time:boolean,n:number) {
        if (time ? locked(i) : fixed(i)) return;
        const [lo,hi]=bounds(i,time);
        if (!Number.isFinite(n) || n<lo || n>hi || n===(time ? list[i].x : amount(i))) return;
        if (time) {
            if (air) setAirflowTimeSeconds(i,String(n/10),fanSource(i));
            else setPointTimeSeconds(i,String(n/10));
        } else if (air) updateAirflowPoint(i,"y",airflowPercentToRaw(n),fanSource(i));
        else setPointTempDegrees(i,String(n));
    }
    function edit(i:number,time:boolean) {
        select(i);
        setEntry({i,time,text:time ? clock(list[i].x) : String(amount(i))});
    }
    function step(time:boolean,delta:number) {
        if (!list[index]) return;
        const [lo,hi]=bounds(index,time);
        const now=time ? list[index].x : amount(index);
        commit(index,time,Math.max(lo,Math.min(hi,Number((now+delta*(time?10:1)).toFixed(1)))));
    }
    function stepper(time:boolean) {
        const label=time ? "Time" : air ? "Airflow" : "Target";
        const disabled=time ? locked(index) : fixed(index);
        const key=(d:number)=><TrimKey label={(d<0?"Decrease ":"Increase ")+label}
            disabled={disabled} step={()=>step(time,d)} start={beginHold} finish={endHold}>{d<0?"−":"+"}</TrimKey>;
        return <div className="trim">{key(-1)}
            <button className="reading" aria-label={"Edit "+label} disabled={disabled} onClick={()=>edit(index,time)}>
                <small>{label}</small><output>{read(index,time)}</output>
            </button>{key(1)}</div>;
    }
    function insert(rawTime:number,value:number) {
        if (!air && count>=MAX_TEMP_POINTS) {setNotice("Limit reached · 7 temperature points");return}
        const key=air ? "annotations" : "curve_points";
        const data = [...(profile[key] || [])];
        const target = insertion(data,rawTime,snapEnabled);
        if (!target || !Number.isFinite(value)) {setNotice("Choose a spot between two roast points.");return}
        const temp = snapEnabled ? Math.round(value) : value;
        const y = Math.round(air ? value*10 : (tempUnit==="C"?temp:(temp-32)*5/9)*10);
        if (y<0 || y>(air?MAX_AIRFLOW_RAW:MAX_TEMP_CELSIUS*10)) return;
        data.splice(target.index,0,{x:target.x,y});
        setProfile({...profile,[key]:data});
        select(target.index);setNotice("");
    }
    const add = ()=>{
        setNotice("");
        if (air) {addAirflowPoint();select(count===1?1:Math.max(0,count-1));}
        else {addPoint();select(count);}
    };
    function remove(i:number) {
        if (cooling(i) || fixed(i)) return;
        if (air) removeAirflowPoint(i); else removePoint(i);
        select(Math.max(0,i-1));
    }
    const parsed=entry ? entry.time ? parseClock(entry.text) :
        (/^\d+([.,]\d)?$/.test(entry.text) ? Number(entry.text.replace(",",".")) : NaN) : NaN;
    const [lo,hi]=entry ? bounds(entry.i,entry.time) : [0,0];
    const valid=parsed>=lo && parsed<=hi && (!air || entry?.time || Number.isInteger(parsed));
    const atLimit=!air && (count>=MAX_TEMP_POINTS || roastEnd >= maxRoastSeconds*10);
    const panel=<section className="fk-editor" data-air={air}>
        <div className="fk-toolbar">
            <strong title={profile.profile_name}>{profile.profile_name || "Untitled recipe"}</strong>
            <button aria-label="Undo" title="Undo" disabled={!canUndo} onClick={undo}><Undo /></button>
            <button aria-label="Redo" title="Redo" disabled={!canRedo} onClick={redo}><Redo /></button>
            <button aria-label={expanded ? "Close full screen" : "Full screen"} onClick={()=>expand(!expanded)}>
                {expanded ? <FullscreenExit/> : <Fullscreen/>}
            </button>
        </div>
        <div className="meters">
            <div><small>Roast</small>{points.length ? clock(Math.round(roastEnd/10)*10) : "—"}</div>
            <div><small>Peak</small>{peak===null ? "—" : Number(tempToDisplay(peak/10).toFixed(1))+tempUnitLabel}</div>
            <div><small>Cooling</small>{clock(Math.round((coolingEnd-roastEnd)/10)*10)}</div>
        </div>
        <div className="curve-modes">
            <button aria-pressed={!air} onClick={()=>{setAir(false);select(1);setNotice("")}}>Temp {tempUnitLabel}</button>
            <button aria-pressed={air} onClick={()=>{setAir(true);select(1);setNotice("")}}>Airflow %</button>
            <button className="view-key" onClick={()=>setTable(!table)}>{table ? <ShowChart/> : <TableRows/>}{table?"Curve":"Table"}</button>
        </div>
        {table ? <div className="data-grid">
            <div className="data-row"><small>Pt</small><small>Time</small><small>{air?"Airflow":"Target"}</small>
                <button aria-label="Add point" disabled={atLimit} onClick={add}>+</button></div>
            {list.map((pt,i)=><div className="data-row" key={i}>
                <span>{cooling(i)?"Cool":String(i+1).padStart(2,"0")}</span>
                <button disabled={locked(i)} onClick={()=>edit(i,true)}>{clock(pt.x)}</button>
                <button disabled={fixed(i)} onClick={()=>edit(i,false)}>{read(i,false)}</button>
                <button aria-label={"Remove point "+(i+1)} disabled={fixed(i)||cooling(i)} onClick={()=>remove(i)}>
                    {fixed(i)||cooling(i)?<LockOutlined/>:<DeleteOutline/>}</button>
            </div>)}
        </div> : <>
            <ProfileChart {...{chartRef,chartData,chartOptions,air,selected:index,select,insert,roastEnd,coolingEnd,
                handlePointerDown,handlePointerMove,handleAirPointerMove,handlePointerUp}} />
            <div className="adjust">
                <div className="trims">{stepper(true)}{stepper(false)}</div>
                <div className="point-row">
                    <button aria-label="Previous point" disabled={!index} onClick={()=>select(index-1)}>‹</button>
                    <span>{!list[index] ? "No points" : cooling(index) ? "Cooling" : (index+1)+" / "+count}</span>
                    <button aria-label="Next point" disabled={index>=list.length-1} onClick={()=>select(index+1)}>›</button>
                    <button aria-label="Add point" disabled={atLimit} onClick={add}>+ Add</button>
                    <button aria-label={fixed(index) || cooling(index) ? "Locked point" : "Remove point"} disabled={fixed(index)||cooling(index)}
                        onClick={()=>remove(index)}>{fixed(index)||cooling(index)?<LockOutlined/>:<DeleteOutline/>}</button>
                </div>
            </div>
            <p className="curve-note" role="status">{notice || (!list[index] ? "Add a point to start." : fixed(index) ? "Start point locked." :
                cooling(index) ? "Cooling end · Time from the start of the roast." :
                locked(index) ? "Time follows the roast end." :
                atLimit ? "Drag a point or tap a value to edit." : "Drag a point or tap the solid line to add.")}</p>
        </>}
        {validationErrors.length>0 && <Alert severity="error">{validationErrors.join(" · ")}</Alert>}
        {!expanded && <button className="transfer" disabled={validationErrors.length>0} onClick={reviewTransfer}>Review &amp; send</button>}
        {entry && <Dialog open onClose={()=>setEntry(null)} aria-label="Edit value">
            <form className="number-entry" onSubmit={e=>{e.preventDefault();if(valid){commit(entry.i,entry.time,parsed);setEntry(null)}}}>
                <label>{entry.time?"Time · mm:ss":air?"Airflow %":"Temperature "+unit}
                    <input autoFocus inputMode="decimal" value={entry.text} onFocus={e=>e.target.select()}
                        onChange={e=>setEntry({...entry,text:e.target.value})} />
                </label>
                <p>{entry.time ? clock(lo)+" – "+clock(hi)+" · 0435 = 04:35" : lo+" – "+hi+unit}</p>
                <div><button type="button" onClick={()=>setEntry(null)}>Cancel</button><button type="submit" disabled={!valid}>Apply</button></div>
            </form>
        </Dialog>}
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
                        label={`Snap drag · 00:01 / 1${tempUnitLabel}`}
                    />
                </Box>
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
                                        ? clock(m.time_raw)
                                        : "-"}
                                </div>
                            </Box>
                        ))}
                    </Box>
                </Box>
            )}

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
