import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import CheckIcon from "@mui/icons-material/Check";

/**
 * The shell for signing in and signing up.
 *
 * Deliberately plain — a single centred card on the same neutral canvas as the
 * rest of the app. An operator reaching this screen at the start of a shift
 * wants to get past it, not admire it.
 */
export function AuthLayout({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <Box
      sx={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        px: 2,
        py: 5,
      }}
    >
      <Box sx={{ width: "100%", maxWidth: 380 }}>
        <Stack spacing={1.25} sx={{ alignItems: "center", mb: 3, textAlign: "center" }}>
          <Box
            aria-hidden
            sx={{
              width: 36,
              height: 36,
              borderRadius: 2,
              bgcolor: "primary.main",
              color: "primary.contrastText",
              display: "grid",
              placeItems: "center",
            }}
          >
            <CheckIcon sx={{ fontSize: 22 }} />
          </Box>
          <Box>
            <Typography variant="h1" component="h1" sx={{ fontSize: "1.125rem" }}>
              CleanTrack
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Equipment Cleaning &amp; Audit Management
            </Typography>
          </Box>
        </Stack>

        <Paper variant="outlined" sx={{ p: 3, borderRadius: 3 }}>
          <Box sx={{ mb: 2.5 }}>
            <Typography variant="h2" component="h2">
              {title}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
              {description}
            </Typography>
          </Box>
          {children}
        </Paper>

        <Typography variant="body2" color="text.secondary" sx={{ mt: 2, textAlign: "center" }}>
          {footer}
        </Typography>
      </Box>
    </Box>
  );
}
