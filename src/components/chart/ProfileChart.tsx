import { Line } from "react-chartjs-2";
import { useRef, type MutableRefObject } from "react";
import { MAX_AIRFLOW_RAW } from "../../rules";

interface ProfileChartProps {
    chartRef: MutableRefObject<any>;
    chartData: any;
    chartOptions: any;
    air: boolean;
    insert: (rawTime:number, value:number) => void;
    roastEnd:number;
    coolingEnd:number;
    selected: number;
    select: (index: number) => void;
    handlePointerDown: (point: {datasetIndex: number; index: number}) => void;
    handlePointerMove: (e: any) => void;
    handleAirPointerMove: (e: any) => void;
    handlePointerUp: () => void;
}

export function ProfileChart({
    chartRef, chartData, chartOptions, air, insert, roastEnd, coolingEnd, selected, select,
    handlePointerDown, handlePointerMove, handleAirPointerMove, handlePointerUp,
}: ProfileChartProps) {
    const tap = useRef<{id:number; x:number; y:number; time:number; value:number} | null>(null);
    const pointer = useRef<{id:number; x:number; y:number; moving:boolean} | null>(null);
    const active = air ? 1 : 0;
    const data = { datasets: chartData.datasets.map((set: any, i: number) => {
        if (i > 1) return set;
        const chosen = i === active;
        const ink = air ? "#08786f" : "#df500f";
        return { ...set, fill: false, borderWidth: chosen ? 2.7 : 1.5,
            borderColor: chosen ? ink : "#888e89", borderDash: chosen ? [] : [5,4],
            pointRadius: chosen ? set.data.map((_:unknown,j:number) => j === selected ? 7 : 4) : 0,
            pointBackgroundColor: set.data.map((_:unknown,j:number) => j === selected ? ink : "#fff"),
            pointBorderColor: set.data.map((_:unknown,j:number) => j === selected ? "#272b26" : ink),
            pointBorderWidth: 2, order: chosen ? 0 : 1,
        };
    }) };
    const {x,y,air:fan} = chartOptions.scales;
    const grid = {color:"#34382914", drawTicks:false};
    const ticks = {font:{family:"DM Mono",size:11},color:"#575e56",padding:7,maxTicksLimit:6};
    const cooling = {
        id:"cooling",
        beforeDatasetsDraw(chart:any) {
            const {start,end}=chart.options.plugins.cooling;
            if (!(end>start)) return;
            const x1=chart.scales.x.getPixelForValue(start/10);
            const x2=chart.scales.x.getPixelForValue(end/10);
            const {ctx,chartArea:{top,bottom}}=chart;
            ctx.save();
            ctx.fillStyle="#237e9211";
            ctx.fillRect(x1,top,x2-x1,bottom-top);
            ctx.strokeStyle="#377e89";
            ctx.setLineDash([2,4]);
            ctx.beginPath();ctx.moveTo(x1,top);ctx.lineTo(x1,bottom);ctx.stroke();
            ctx.fillStyle="#255e68";ctx.font="11px DM Mono";ctx.textAlign="center";
            if(x2-x1>34) ctx.fillText(x2-x1>60?"COOLING":"COOL",(x1+x2)/2,bottom-10);
            ctx.restore();
        }
    };
    const duration = Math.max(60,...data.datasets.slice(0,2).flatMap((set:any)=>set.data.map((pt:any)=>pt.x)));
    const interval = duration <= 180 ? 30 : duration <= 480 ? 60 : 120;
    const options = {...chartOptions, events: [], layout:{padding:{right:12,top:10}},
        plugins:{...chartOptions.plugins,cooling:{start:roastEnd,end:coolingEnd}, tooltip:{enabled:false}, tempWarnBand:air ? false : chartOptions.plugins.tempWarnBand},
        scales:{
            x:{...x,min:0,max:Math.ceil(duration/interval)*interval,grid,title:{display:false},
                ticks:{...x.ticks,...ticks,stepSize:interval,maxTicksLimit:12,maxRotation:0,autoSkipPadding:8}},
            y:{...y,display:!air,grid,title:{display:false},ticks:{...ticks}},
            air:{...fan,display:air,position:"left",max:MAX_AIRFLOW_RAW/10,grid,
                ticks:{...ticks,stepSize:MAX_AIRFLOW_RAW/50,callback:(n:number)=>Math.round(n*1000/MAX_AIRFLOW_RAW)+"%"}},
        },
    };
    function release(e: React.PointerEvent) {
        const pending = tap.current;
        if (pending?.id === e.pointerId) {
            tap.current=null;
            if (e.type==="pointerup" && Math.hypot(e.clientX-pending.x,e.clientY-pending.y)<6)
                insert(pending.time,pending.value);
            return;
        }
        if (pointer.current?.id !== e.pointerId) return;
        pointer.current = null;
        handlePointerUp();
    }
    return <div className="curve-plot">
        <Line ref={chartRef} plugins={[cooling]} data={data} options={options}
            aria-label={air ? "Airflow by time" : "Temperature by time"}
            onPointerDown={e => {
                if (!e.isPrimary || pointer.current || tap.current || e.button !== 0 || !chartRef.current) return;
                const rect = e.currentTarget.getBoundingClientRect();
                let index = -1, distance = 24;
                chartRef.current.getDatasetMeta(active).data.forEach((p:any, i:number) => {
                    const d = Math.hypot(p.x - (e.clientX-rect.left),p.y - (e.clientY-rect.top));
                    if (d < distance) { distance = d; index = i; }
                });
                if (index < 0) {
                    const chart = chartRef.current;
                    const x = e.clientX-rect.left;
                    const y = e.clientY-rect.top;
                    const pos = chart.getDatasetMeta(active).dataset.interpolate({x},"x");
                    if (!pos || !Number.isFinite(pos.y) || Math.abs(pos.y-y)>14) return;
                    const time = chart.scales.x.getValueForPixel(x)*10;
                    if (time<=0 || time>=roastEnd) return;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    tap.current={id:e.pointerId,x:e.clientX,y:e.clientY,time,
                        value:chart.scales[air?"air":"y"].getValueForPixel(pos.y)};
                    return;
                }
                e.currentTarget.setPointerCapture(e.pointerId);
                pointer.current = {id:e.pointerId,x:e.clientX,y:e.clientY,moving:false};
                select(index);
                handlePointerDown({datasetIndex:active,index});
            }}
            onPointerMove={e => {
                const pending=tap.current;
                if (pending && Math.hypot(e.clientX-pending.x,e.clientY-pending.y)>=6) tap.current=null;
                const p = pointer.current;
                if (!p || p.id !== e.pointerId) return;
                if (!p.moving && Math.hypot(e.clientX-p.x,e.clientY-p.y)<4) return;
                p.moving = true;
                if (air) handleAirPointerMove(e);
                else handlePointerMove(e);
            }}
            onPointerCancel={release} onPointerUp={release} onLostPointerCapture={release}
        />
    </div>;
}
