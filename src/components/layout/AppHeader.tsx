import AppBar from "@mui/material/AppBar";
import Toolbar from "@mui/material/Toolbar";
import Typography from "@mui/material/Typography";
import IconButton from "@mui/material/IconButton";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import MenuIcon from "@mui/icons-material/Menu";

interface AppHeaderProps {
    menuAnchorEl: HTMLElement | null;
    menuOpen: boolean;
    onOpenMenu: (el: HTMLElement) => void;
    onCloseMenu: () => void;
    onNewRecipe: () => void;
    onParseLink: () => void;
    parseEnabled: boolean;
}

export function AppHeader({
    menuAnchorEl,
    menuOpen,
    onOpenMenu,
    onCloseMenu,
    onNewRecipe,
    onParseLink,
    parseEnabled,
}: AppHeaderProps) {
    return (
        <AppBar position="static">
            <Toolbar>
                <Typography
                    variant="h6"
                    component="a"
                    href="/"
                    sx={{
                        flexGrow: 1,
                        display: "flex",
                        flexDirection: { xs: "column", sm: "row" },
                        alignItems: { xs: "flex-start", sm: "center" },
                        gap: { xs: 0.25, sm: 1.75 },
                        lineHeight: 1.25,
                        color: "inherit",
                        textDecoration: "none",
                    }}
                >
                    <span>freeKAWA | Home</span>
                    <Typography
                        component="span"
                        sx={{
                            fontFamily: '"DM Mono", monospace',
                            fontSize: "0.75rem",
                            lineHeight: 1.25,
                            letterSpacing: "0.24em",
                            borderLeft: { sm: "1px solid rgba(255,255,255,0.5)" },
                            pl: { sm: 1.75 },
                        }}
                    >
                        WREDAS
                    </Typography>
                </Typography>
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
                        Parse Ikawa Link
                    </MenuItem>
                </Menu>
            </Toolbar>
        </AppBar>
    );
}
