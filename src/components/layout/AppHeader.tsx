import AppBar from "@mui/material/AppBar";
import Toolbar from "@mui/material/Toolbar";

interface AppHeaderProps {
    connected: boolean;
    available: boolean;
    connecting: boolean;
    lost: boolean;
    onConnection: () => void;
}

export function AppHeader({
    connected,
    available, connecting, lost, onConnection,
}: AppHeaderProps) {
    const status = connected ? "Connected" : !available ? "BT unavailable"
        : connecting ? "Connecting" : lost ? "Link lost" : "Disconnected";
    return (
        <AppBar position="static" color="transparent" elevation={0} className="studio-header">
            <Toolbar>
                <a className="studio-brand" href={import.meta.env.BASE_URL}>
                    FreeKawa Studio
                    <small>WREDAS</small>
                </a>
                <button className="studio-status" data-status={status}
                    aria-label={`Bluetooth: ${status}. Show connection panel`}
                    onClick={onConnection}>
                    <span role="status" aria-live="polite">{status}</span>
                </button>
            </Toolbar>
        </AppBar>
    );
}
