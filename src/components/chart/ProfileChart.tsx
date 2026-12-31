import { Line } from "react-chartjs-2";
import { useRef, type MutableRefObject } from "react";
import { MAX_AIRFLOW_RAW } from "../../rules";

interface ProfileChartProps {
    chartRef: MutableRefObject<any>;
    chartData: any;
    chartOptions: any;
    air: boolean;
    selected: number;
    select: (index: number) => void;
    handlePointerDown: (point: {datasetIndex: number; index: number}) => void;
    handlePointerMove: (e: any) => void;
    handleAirPointerMove: (e: any) => void;
    handlePointerUp: () => void;
}

export function ProfileChart({
    chartRef, chartData, chartOptions, air, selected, select,
    handlePointerDown, handlePointerMove, handleAirPointerMove, handlePointerUp,
}: ProfileChartProps) {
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
    const options = {...chartOptions, events: [], layout:{padding:{right:12,top:10}},
        plugins:{...chartOptions.plugins, tooltip:{enabled:false}, tempWarnBand:air ? false : chartOptions.plugins.tempWarnBand},
        scales:{
            x:{...x, min:0, grid,title:{display:false},ticks:{...x.ticks,...ticks,maxRotation:0}},
            y:{...y,display:!air,grid,title:{display:false},ticks:{...ticks}},
            air:{...fan,display:air,position:"left",max:MAX_AIRFLOW_RAW/10,grid,
                ticks:{...ticks,stepSize:MAX_AIRFLOW_RAW/50,callback:(n:number)=>Math.round(n*1000/MAX_AIRFLOW_RAW)+"%"}},
        },
    };
    function release(e: React.PointerEvent) {
        if (pointer.current?.id !== e.pointerId) return;
        pointer.current = null;
        handlePointerUp();
    }
    return <div className="curve-plot">
        <Line ref={chartRef} data={data} options={options}
            aria-label={air ? "Airflow by time" : "Temperature by time"}
            onPointerDown={e => {
                if (pointer.current || e.button !== 0 || !chartRef.current) return;
                const rect = e.currentTarget.getBoundingClientRect();
                let index = -1, distance = 24;
                chartRef.current.getDatasetMeta(active).data.forEach((p:any, i:number) => {
                    const d = Math.hypot(p.x - (e.clientX-rect.left),p.y - (e.clientY-rect.top));
                    if (d < distance) { distance = d; index = i; }
                });
                if (index < 0) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                pointer.current = {id:e.pointerId,x:e.clientX,y:e.clientY,moving:false};
                select(index);
                handlePointerDown({datasetIndex:active,index});
            }}
            onPointerMove={e => {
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
