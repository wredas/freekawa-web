import AppBar from "@mui/material/AppBar";
import Toolbar from "@mui/material/Toolbar";

import IconButton from "@mui/material/IconButton";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import MenuIcon from "@mui/icons-material/Menu";

interface AppHeaderProps {
    connected: boolean;
    available: boolean;
    connecting: boolean;
    lost: boolean;
    onConnection: () => void;
    menuAnchorEl: HTMLElement | null;
    menuOpen: boolean;
    onOpenMenu: (el: HTMLElement) => void;
    onCloseMenu: () => void;
    onNewRecipe: () => void;
    onParseLink: () => void;
    parseEnabled: boolean;
}

export function AppHeader({
    connected,
    available, connecting, lost, onConnection,
    menuAnchorEl,
    menuOpen,
    onOpenMenu,
    onCloseMenu,
    onNewRecipe,
    onParseLink,
    parseEnabled,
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
                <IconButton aria-label="Menu" color="inherit" onClick={(e) => onOpenMenu(e.currentTarget)}>
                    <MenuIcon />
                </IconButton>
                <Menu anchorEl={menuAnchorEl} open={menuOpen} onClose={onCloseMenu}>
                    <MenuItem
                        onClick={() => {
                            onCloseMenu();
                            onNewRecipe();
                        }}
                    >
                        New Recipe
                    </MenuItem>
                    <MenuItem
                        onClick={() => {
                            onCloseMenu();
                            onParseLink();
                        }}
                        disabled={!parseEnabled}
                    >
                        Import IKAWA link
                    </MenuItem>
                </Menu>
            </Toolbar>
        </AppBar>
    );
}
