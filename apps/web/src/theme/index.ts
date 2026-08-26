import { createTheme, type ThemeOptions } from "@mui/material/styles";

/**
 * The CleanTrack theme.
 *
 * Material UI out of the box is designed for consumer applications: 48px rows,
 * generous padding, saturated primaries, uppercase buttons with ripples. None
 * of that suits an operational tool someone reads all day, so this file spends
 * most of its length pulling the defaults back — tighter density, a restrained
 * palette, flat surfaces with hairline borders instead of elevation.
 *
 * The palette is the same one the app used before, expressed as MUI tokens so
 * there is one source of truth rather than a theme and a parallel stylesheet.
 */

/** Status colours. Deliberately muted — in a compliance tool most records are
 *  in the normal state, so "verified" should read as calm rather than loud. */
export const STATUS_COLORS = {
  verified: { fg: "#2f6b4f", bg: "#effaf3", border: "#bfe3cd" },
  pending: { fg: "#8a5a12", bg: "#fdf6e7", border: "#ecd7a5" },
  retired: { fg: "#5b6472", bg: "#f4f5f7", border: "#dcdfe4" },
} as const;

/** Old and new values in the audit trail. */
export const AUDIT_COLORS = {
  oldFg: "#6b7280",
  oldBg: "#f4f5f7",
  newFg: "#31408a",
  newBg: "#eef1fb",
} as const;

const INK = "#232936";
const INK_MUTED = "#5b6472";
const INK_FAINT = "#8b93a1";
const BORDER = "#e3e6ea";
const BORDER_STRONG = "#cdd2d9";
const CANVAS = "#f8f9fb";

const themeOptions: ThemeOptions = {
  palette: {
    mode: "light",
    primary: { main: "#3d4faf", dark: "#334195", light: "#eef1fb", contrastText: "#ffffff" },
    error: { main: "#b3261e", light: "#fdeceb" },
    success: { main: STATUS_COLORS.verified.fg },
    warning: { main: STATUS_COLORS.pending.fg },
    text: { primary: INK, secondary: INK_MUTED, disabled: INK_FAINT },
    background: { default: CANVAS, paper: "#ffffff" },
    divider: BORDER,
  },

  shape: { borderRadius: 6 },

  typography: {
    fontFamily: [
      "ui-sans-serif",
      "system-ui",
      "-apple-system",
      '"Segoe UI"',
      "Roboto",
      '"Helvetica Neue"',
      "Arial",
      "sans-serif",
    ].join(","),
    // 14px base rather than MUI's 16px: this is a dense operational UI, and the
    // extra 2px costs a column on a laptop.
    fontSize: 14,
    htmlFontSize: 16,
    h1: { fontSize: "1.25rem", fontWeight: 600, letterSpacing: "-0.01em" },
    h2: { fontSize: "0.9375rem", fontWeight: 600 },
    h3: { fontSize: "0.8125rem", fontWeight: 600 },
    body1: { fontSize: "0.875rem" },
    body2: { fontSize: "0.8125rem" },
    button: { fontSize: "0.875rem", fontWeight: 500, textTransform: "none" },
    caption: { fontSize: "0.75rem" },
  },

  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: { backgroundColor: CANVAS, color: INK },
        // Tabular figures stop counts, dates and page numbers from shifting
        // width as they change, which otherwise makes dense tables twitch on
        // every refetch.
        table: { fontVariantNumeric: "tabular-nums" },
        // One consistent focus treatment. Keyboard users should never have to
        // hunt for where they are.
        ":focus-visible": { outline: "2px solid #6472c8", outlineOffset: 2 },
      },
    },

    MuiButton: {
      defaultProps: { disableElevation: true, disableRipple: true },
      styleOverrides: {
        root: { minHeight: 36, paddingInline: 14 },
        sizeSmall: { minHeight: 28, paddingInline: 10, fontSize: "0.8125rem" },
        outlined: { borderColor: BORDER_STRONG, color: INK, "&:hover": { borderColor: INK_FAINT } },
      },
    },

    MuiPaper: {
      // Flat surfaces with a hairline border. Stacked shadows read as clutter
      // in a table-dense layout.
      defaultProps: { elevation: 0 },
      styleOverrides: {
        root: { backgroundImage: "none" },
        outlined: { borderColor: BORDER },
      },
    },

    MuiTableCell: {
      styleOverrides: {
        root: { borderColor: BORDER, paddingBlock: 10, paddingInline: 16 },
        head: {
          fontSize: "0.6875rem",
          fontWeight: 600,
          letterSpacing: "0.06em",
          textTransform: "uppercase",
          color: INK_MUTED,
          backgroundColor: "#f6f7f9",
          whiteSpace: "nowrap",
        },
      },
    },

    MuiTableRow: {
      styleOverrides: {
        root: { "&:last-child td": { borderBottom: 0 } },
      },
    },

    MuiChip: {
      styleOverrides: {
        root: {
          height: 22,
          fontSize: "0.6875rem",
          fontWeight: 600,
          letterSpacing: "0.04em",
          textTransform: "uppercase",
          border: "1px solid transparent",
        },
        label: { paddingInline: 8 },
      },
    },

    MuiOutlinedInput: {
      styleOverrides: {
        root: { fontSize: "0.875rem", backgroundColor: "#ffffff" },
        input: { paddingBlock: 8.5 },
        notchedOutline: { borderColor: BORDER_STRONG },
      },
    },

    MuiInputLabel: {
      // Labels sit above their control rather than floating inside it: in a
      // form that is filled in quickly and repeatedly, a static label is faster
      // to scan and never overlaps the value.
      defaultProps: { shrink: true },
    },

    MuiTextField: { defaultProps: { size: "small", fullWidth: true } },
    MuiSelect: { defaultProps: { size: "small" } },

    MuiDialog: {
      styleOverrides: {
        paper: { border: `1px solid ${BORDER}`, borderRadius: 12 },
      },
    },

    MuiDialogTitle: {
      styleOverrides: {
        root: { fontSize: "0.9375rem", fontWeight: 600, padding: "16px 20px" },
      },
    },

    MuiLink: { defaultProps: { underline: "hover" } },

    MuiTooltip: {
      styleOverrides: { tooltip: { fontSize: "0.75rem" } },
    },
  },
};

export const theme = createTheme(themeOptions);
