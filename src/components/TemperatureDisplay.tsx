import { useEffect, useState } from "react";
import { delta, readingStatus, type LiveSample } from "../ble/temperature";
import "@fontsource/dm-mono/latin-400.css";
import "./temperature.css";

type Props = {
    sample: Pick<LiveSample, "capturedAt" | "beanTempC" | "setpointC">;
    connected: boolean;
    running: boolean;
    recipeC: number | null;
};

function format(value: number | null, signed = false) {
    if (value === null) return "—";
    return (signed && value > 0 ? "+" : "") + value.toFixed(1);
}

export function TemperatureDisplay({ sample, connected, running, recipeC }: Props) {
    const [, refresh] = useState(0);
    useEffect(() => {
        if (!connected || !running) return;
        const timer = window.setInterval(() => refresh(tick => tick + 1), 500);
        return () => window.clearInterval(timer);
    }, [connected, running]);

    const actual = connected ? sample.beanTempC : null;
    const target = connected ? sample.setpointC : null;
    const status = readingStatus(connected, running, Date.now() - sample.capturedAt, actual);
    return (
        <section className="fk-temp" aria-label="Temperature in degrees Celsius">
            <header>
                <span>Bean temperature</span>
                <span role="status" className={status === "Live" ? "fk-live" : ""}>{status}</span>
            </header>
            <div className="fk-value">{format(actual)}<small> °C</small></div>
            <dl>
                <div><dt>Setpoint</dt><dd>{format(target)}</dd></div>
                <div><dt>Δ Setpoint</dt><dd>{format(delta(actual, target), true)}</dd></div>
                <div><dt>Δ Recipe</dt><dd>{format(delta(actual, recipeC), true)}</dd></div>
            </dl>
        </section>
    );
}
