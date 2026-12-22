import { useEffect, useState } from "react";
import { readingStatus, type LiveSample } from "../ble/temperature";
import "@fontsource/dm-mono/latin-400.css";
import "./temperature.css";

type Props = {
    sample: Pick<LiveSample, "capturedAt" | "beanTempC" | "setpointC">;
    connected: boolean;
    running: boolean;
};

function format(value: number | null) {
    if (value === null) return "—";
    return value.toFixed(1);
}

export function TemperatureDisplay({ sample, connected, running }: Props) {
    const [, refresh] = useState(0);
    useEffect(() => {
        if (!connected || !running) return;
        const timer = window.setInterval(() => refresh(tick => tick + 1), 500);
        return () => window.clearInterval(timer);
    }, [connected, running]);

    const below = connected ? sample.beanTempC : null;
    const setpoint = connected ? sample.setpointC : null;
    const status = readingStatus(connected, running, Date.now() - sample.capturedAt, below);
    return (
        <section className="fk-temp" aria-label="Temperature in degrees Celsius">
            <header>
                <span>Temp below</span>
                <span role="status" className={status === "Live" ? "fk-live" : ""}>{status}</span>
            </header>
            <div className="fk-value">{format(below)}<small> °C</small></div>
            <dl>
                <div><dt>Machine setpoint</dt><dd>{format(setpoint)}</dd></div>
            </dl>
        </section>
    );
}
