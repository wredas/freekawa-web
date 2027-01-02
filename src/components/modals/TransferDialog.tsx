import Accordion from "@mui/material/Accordion";
import AccordionDetails from "@mui/material/AccordionDetails";
import AccordionSummary from "@mui/material/AccordionSummary";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";

interface TransferDialogProps {
    open: boolean;
    recipeName: string;
    summary: string;
    onClose: () => void;
    bleEnabled: boolean;
    bleSupported: boolean;
    bleConnected: boolean;
    bleBusy: boolean;
    bleDeviceName: string;
    bleError: string | null;
    transferNote: string;
    bleLastResponse: string;
    onBleConnect: () => void;
    onBleSendProfile: () => void;
    sendProfileDisabled: boolean;
}

function SectionCard({
    title,
    subtitle,
    children,
}: {
    title: string;
    subtitle: string;
    children: React.ReactNode;
}) {
    return (
        <Box
            sx={{
                border: "1px solid",
                borderColor: "divider",
                borderRadius: 2,
                p: 2,
                minWidth: 0,
                height: "100%",
            }}
        >
            <Typography variant="h6" sx={{ mb: 0.5 }}>
                {title}
            </Typography>
            <Typography
                variant="body2"
                color="text.secondary"
                sx={{ mb: 2 }}
            >
                {subtitle}
            </Typography>
            {children}
        </Box>
    );
}

export function TransferDialog({
    open, recipeName, summary,
    onClose,
    bleEnabled,
    bleSupported,
    bleConnected,
    bleBusy,
    bleDeviceName,
    bleError,
    transferNote,
    bleLastResponse,
    onBleConnect,
    onBleSendProfile,
    sendProfileDisabled,
}: TransferDialogProps) {
    const canShowBle = bleEnabled && bleSupported;
    const actionButtonSx = { minHeight: 56 };

    return (
        <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
            <DialogTitle>Transfer recipe</DialogTitle>
            <DialogContent>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                    Connecting does not send anything. Confirm below to replace the recipe on your roaster.
                </Typography>

                <Box
                    sx={{
                        display: "grid",
                        gridTemplateColumns: "minmax(0,1fr)",
                        gap: 2,
                        alignItems: "start",
                    }}
                >
                    <SectionCard
                        title={recipeName}
                        subtitle={summary}
                    >
                        <Stack spacing={1.5}>
                            {!bleEnabled && (
                                <Alert severity="info">
                                    Direct Bluetooth send is disabled.
                                </Alert>
                            )}

                            {bleEnabled && !bleSupported && (
                                <Alert severity="warning">
                                    Web Bluetooth is not available in this browser.
                                </Alert>
                            )}

                            {canShowBle && (
                                <>
                                    <Typography variant="body2">
                                        {bleConnected
                                            ? `Connected${bleDeviceName ? ` to ${bleDeviceName}` : ""}.`
                                            : "No roaster connected yet."}
                                    </Typography>

                                    {bleError && (
                                        <Alert severity="error">{bleError}</Alert>
                                    )}

                                    <Box
                                        sx={{
                                            display: "grid",
                                            gridTemplateColumns: {
                                                xs: "1fr",
                                                sm: "1fr 1fr",
                                            },
                                            gap: 1.5,
                                        }}
                                    >
                                        <Button
                                            variant="outlined"
                                            className={!bleConnected?"fk-confirm":undefined}
                                            onClick={onBleConnect}
                                            disabled={bleConnected || bleBusy}
                                            sx={actionButtonSx}
                                        >
                                            {bleConnected
                                                ? "Roaster Connected"
                                                : "Connect Roaster"}
                                        </Button>
                                        <Button
                                            variant="contained"
                                            className="fk-confirm"
                                            onClick={onBleSendProfile}
                                            disabled={sendProfileDisabled || bleBusy}
                                            sx={actionButtonSx}
                                        >
                                            Send To Roaster
                                        </Button>
                                    </Box>

                                    <Typography variant="body2">
                                        Send only while idle. Stop Live first and wait for cooling to finish.
                                    </Typography>
                                    {transferNote && (
                                        <Alert severity="info">{transferNote}</Alert>
                                    )}
                                    {bleLastResponse && bleConnected && (
                                        <Accordion disableGutters elevation={0}>
                                            <AccordionSummary
                                                expandIcon={<ExpandMoreIcon />}
                                            >
                                                <Typography variant="body2">
                                                    Roaster response (debug)
                                                </Typography>
                                            </AccordionSummary>
                                            <AccordionDetails sx={{ pt: 0 }}>
                                                <Box
                                                    sx={{
                                                        borderRadius: 1.5,
                                                        p: 1.5,
                                                        backgroundColor:
                                                            "rgba(18, 24, 28, 0.92)",
                                                        color: "rgb(208, 239, 227)",
                                                        fontFamily:
                                                            '"SFMono-Regular", "Menlo", "Consolas", monospace',
                                                        fontSize: 12,
                                                        whiteSpace: "pre-wrap",
                                                        wordBreak: "break-word",
                                                        maxHeight: 220,
                                                        overflowY: "auto",
                                                    }}
                                                >
                                                    {bleLastResponse}
                                                </Box>
                                            </AccordionDetails>
                                        </Accordion>
                                    )}
                                </>
                            )}
                        </Stack>
                    </SectionCard>

                </Box>
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
                <Button onClick={onClose}>Close</Button>
            </DialogActions>
        </Dialog>
    );
}
