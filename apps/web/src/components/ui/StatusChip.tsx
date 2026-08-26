import Chip from "@mui/material/Chip";
import Box from "@mui/material/Box";
import { STATUS_COLORS } from "@/theme";
import { statusLabel } from "@/lib/labels";
import type { CleaningStatus, EquipmentStatus } from "@/types/api";

type Tone = keyof typeof STATUS_COLORS;

const STATUS_TONES: Record<string, Tone> = {
  VERIFIED: "verified",
  ACTIVE: "verified",
  PENDING: "pending",
  RETIRED: "retired",
};

/**
 * A status chip with a small dot.
 *
 * The dot is accessibility as much as decoration: the label text already names
 * the status, so colour is never the only signal — but the dot gives a second,
 * faster visual anchor when scanning a dense table.
 */
export function StatusChip({ status }: { status: CleaningStatus | EquipmentStatus }) {
  const tone = STATUS_TONES[status] ?? "retired";
  const colors = STATUS_COLORS[tone];

  return (
    <Chip
      size="small"
      label={statusLabel(status)}
      icon={
        <Box
          component="span"
          aria-hidden
          sx={{
            width: 6,
            height: 6,
            borderRadius: "50%",
            bgcolor: "currentColor",
            opacity: 0.7,
            ml: 1,
          }}
        />
      }
      sx={{
        color: colors.fg,
        bgcolor: colors.bg,
        borderColor: colors.border,
        "& .MuiChip-icon": { color: "inherit", mr: -0.25 },
      }}
    />
  );
}
