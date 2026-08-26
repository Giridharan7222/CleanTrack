import { Link as RouterLink } from "react-router-dom";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";

export function NotFoundPage() {
  return (
    <Stack spacing={1.5} sx={{ alignItems: "center", py: 12, textAlign: "center" }}>
      <Typography
        variant="caption"
        sx={{
          fontWeight: 600,
          letterSpacing: "0.06em",
          textTransform: "uppercase",
          color: "text.disabled",
        }}
      >
        Error 404
      </Typography>
      <Typography variant="h1" component="h1">
        Page not found
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 380 }}>
        The page you are looking for does not exist or has been moved.
      </Typography>
      <Button component={RouterLink} to="/equipment" variant="contained" sx={{ mt: 1 }}>
        Back to equipment
      </Button>
    </Stack>
  );
}
