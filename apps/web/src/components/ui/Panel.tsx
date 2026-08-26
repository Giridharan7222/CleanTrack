import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Drawer from "@mui/material/Drawer";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import CloseIcon from "@mui/icons-material/Close";

/**
 * Modal dialog and side drawer.
 *
 * Both wrap MUI components, which bring the behaviour a dialog actually owes
 * you — Escape to close, focus moved in on open and restored on close, focus
 * trapped while open, the background inert, correct ARIA roles. That is the
 * main thing adopting a component library buys here: this used to be sixty
 * lines of hand-written focus management that had to be right.
 */

interface PanelProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
}

function Header({
  title,
  description,
  onClose,
}: {
  title: string;
  description?: string;
  onClose: () => void;
}) {
  return (
    <DialogTitle
      component="div"
      sx={{ borderBottom: 1, borderColor: "divider", pr: 6, position: "relative" }}
    >
      <Typography variant="h2">{title}</Typography>
      {description && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25, fontWeight: 400 }}>
          {description}
        </Typography>
      )}
      <IconButton
        onClick={onClose}
        aria-label="Close"
        size="small"
        sx={{ position: "absolute", top: 12, right: 12, color: "text.disabled" }}
      >
        <CloseIcon fontSize="small" />
      </IconButton>
    </DialogTitle>
  );
}

function Footer({ children }: { children: ReactNode }) {
  return (
    <DialogActions
      sx={{ borderTop: 1, borderColor: "divider", bgcolor: "#f6f7f9", px: 2.5, py: 1.5 }}
    >
      <Stack direction="row" spacing={1}>
        {children}
      </Stack>
    </DialogActions>
  );
}

/** A centred dialog, for forms. */
export function Modal({ open, onClose, title, description, children, footer }: PanelProps) {
  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth aria-label={title}>
      <Header title={title} description={description} onClose={onClose} />
      {/*
        The `&.MuiDialogContent-root` selector is not redundant. MUI ships
        `.MuiDialogTitle-root + .MuiDialogContent-root { padding-top: 0 }` to
        close the gap under a title, and that two-class selector outranks a
        plain `sx` rule — which left no room above the first field, clipping
        its floating label. Matching the specificity is what restores it.
      */}
      <DialogContent sx={{ "&.MuiDialogContent-root": { px: 2.5, pt: 3, pb: 2.5 } }}>
        {children}
      </DialogContent>
      {footer && <Footer>{footer}</Footer>}
    </Dialog>
  );
}

/**
 * A right-hand drawer, for the audit trail — it keeps the record list visible
 * behind it, since reviewing history is usually done while scanning a log
 * rather than as a destination of its own.
 */
export function SidePanel({ open, onClose, title, description, children, footer }: PanelProps) {
  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      slotProps={{ paper: { sx: { width: "100%", maxWidth: 560 } } }}
      aria-label={title}
    >
      <Box sx={{ display: "flex", flexDirection: "column", height: "100%" }}>
        <Header title={title} description={description} onClose={onClose} />
        <Box sx={{ flex: 1, overflowY: "auto", px: 2.5, pt: 3, pb: 2.5 }}>{children}</Box>
        {footer && <Footer>{footer}</Footer>}
      </Box>
    </Drawer>
  );
}
