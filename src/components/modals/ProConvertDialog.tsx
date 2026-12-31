import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";

interface ProConvertDialogProps {
    open: boolean;
    onClose: () => void;
    onConvert: () => void;
}

export function ProConvertDialog({
    open,
    onClose,
    onConvert,
}: ProConvertDialogProps) {
    return (
        <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
            <DialogTitle>Pro Profile Detected</DialogTitle>
            <DialogContent>
                <Typography variant="body1" sx={{ mb: 2 }}>
                    Keep the original points or simplify this recipe to a 50°C start,
                    up to 7 temperature points and 3 airflow points. Simplifying changes the curve.
                </Typography>
                <Typography variant="body2" color="text.secondary">
                    Review the result before sending it to the roaster.
                </Typography>
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose}>Keep original</Button>
                <Button variant="contained" onClick={onConvert}>
                    Simplify recipe
                </Button>
            </DialogActions>
        </Dialog>
    );
}
