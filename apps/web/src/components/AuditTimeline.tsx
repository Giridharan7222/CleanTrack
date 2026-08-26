import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import { AUDIT_COLORS } from "@/theme";
import { formatDateTime } from "@/lib/format";
import {
  actionLabel,
  fieldLabel,
  isDateField,
  isEnumField,
  orderChangeEntries,
  statusLabel,
} from "@/lib/labels";
import type { AuditEntry, FieldChange } from "@/types/api";

/**
 * The audit trail, rendered as a timeline.
 *
 * The design goal is that WHO, WHEN and WHAT CHANGED are readable at a glance,
 * without the reader decoding anything. So: the stored JSONB never appears on
 * screen, field keys become sentence-case labels, enum values become words, and
 * timestamps are formatted unambiguously.
 *
 * Old and new values are distinguished by weight and colour rather than colour
 * alone, and the arrow between them carries real text for a screen reader
 * ("changed to"), so the transition survives being read aloud.
 */

/** Present a stored value the way a person should read it. */
function displayValue(field: string, value: string | null): string {
  if (value === null) return "—";
  if (isEnumField(field)) return statusLabel(value);
  if (isDateField(field)) return formatDateTime(value);
  return value;
}

function ValueChip({ value, variant }: { value: string | null; variant: "old" | "new" }) {
  if (value === null) {
    return (
      <Typography variant="body2" sx={{ color: "text.disabled", fontStyle: "italic" }}>
        Empty
      </Typography>
    );
  }

  const isOld = variant === "old";

  return (
    <Box
      component="span"
      sx={{
        px: 0.75,
        py: 0.25,
        borderRadius: 1,
        fontSize: "0.8125rem",
        color: isOld ? AUDIT_COLORS.oldFg : AUDIT_COLORS.newFg,
        bgcolor: isOld ? AUDIT_COLORS.oldBg : AUDIT_COLORS.newBg,
        fontWeight: isOld ? 400 : 500,
        textDecoration: isOld ? "line-through" : "none",
        textDecorationColor: isOld ? "rgba(107,114,128,0.4)" : undefined,
      }}
    >
      {value}
    </Box>
  );
}

function ChangeRow({ field, change }: { field: string; change: FieldChange }) {
  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: { xs: "1fr", sm: "7.5rem 1fr" },
        columnGap: 1.5,
        rowGap: 0.5,
        py: 0.75,
        alignItems: "baseline",
      }}
    >
      <Typography
        component="dt"
        variant="caption"
        sx={{
          fontWeight: 600,
          letterSpacing: "0.06em",
          textTransform: "uppercase",
          color: "text.disabled",
        }}
      >
        {fieldLabel(field)}
      </Typography>

      <Stack
        component="dd"
        direction="row"
        spacing={1}
        sx={{ alignItems: "baseline", flexWrap: "wrap", m: 0 }}
      >
        <ValueChip
          value={change.old === null ? null : displayValue(field, change.old)}
          variant="old"
        />
        <ArrowForwardIcon sx={{ fontSize: 14, color: "text.disabled" }} aria-hidden />
        <Box
          component="span"
          sx={{
            position: "absolute",
            width: 1,
            height: 1,
            overflow: "hidden",
            clip: "rect(0 0 0 0)",
          }}
        >
          changed to
        </Box>
        <ValueChip
          value={change.new === null ? null : displayValue(field, change.new)}
          variant="new"
        />
      </Stack>
    </Box>
  );
}

function TimelineEntry({ entry, isLast }: { entry: AuditEntry; isLast: boolean }) {
  // Not Object.entries: JSONB returns keys in its own storage order, not the
  // order they were written in. See orderChangeEntries.
  const fields = orderChangeEntries(entry.changes);
  const isCreation = entry.action === "CREATED";

  return (
    <Box
      component="li"
      sx={{ display: "flex", gap: 1.75, pb: isLast ? 0 : 2.5, position: "relative" }}
    >
      {/* The connecting rail, stopping at the final entry. */}
      {!isLast && (
        <Box
          aria-hidden
          sx={{
            position: "absolute",
            top: 22,
            bottom: 0,
            left: 6.5,
            width: "1px",
            bgcolor: "divider",
          }}
        />
      )}

      <Box
        aria-hidden
        sx={{
          mt: 0.75,
          flexShrink: 0,
          width: 14,
          height: 14,
          borderRadius: "50%",
          border: 2,
          borderColor: isCreation ? "primary.main" : "#cdd2d9",
          bgcolor: "background.paper",
          position: "relative",
          zIndex: 1,
        }}
      />

      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap" }}>
          <Chip
            size="small"
            label={actionLabel(entry.action)}
            sx={
              isCreation
                ? { color: "primary.main", bgcolor: "primary.light", borderColor: "divider" }
                : { color: "text.secondary", bgcolor: "#f4f5f7", borderColor: "divider" }
            }
          />
          <Typography variant="body2" sx={{ fontWeight: 500 }}>
            {entry.changedBy}
          </Typography>
          <Typography
            component="time"
            dateTime={entry.changedAt}
            variant="caption"
            color="text.disabled"
            title={new Date(entry.changedAt).toString()}
          >
            {formatDateTime(entry.changedAt)}
          </Typography>
        </Stack>

        <Box
          component="dl"
          sx={{
            mt: 1,
            m: 0,
            px: 1.5,
            py: 0.5,
            border: 1,
            borderColor: "divider",
            borderRadius: 1,
            bgcolor: "#fafbfc",
            "& > *:not(:last-child)": { borderBottom: 1, borderColor: "divider" },
          }}
        >
          {fields.map(([field, change]) => (
            <ChangeRow key={field} field={field} change={change} />
          ))}
        </Box>
      </Box>
    </Box>
  );
}

export function AuditTimeline({ entries }: { entries: AuditEntry[] }) {
  return (
    <Box component="ol" sx={{ listStyle: "none", m: 0, p: 0 }}>
      {entries.map((entry, index) => (
        <TimelineEntry key={entry.id} entry={entry} isLast={index === entries.length - 1} />
      ))}
    </Box>
  );
}
