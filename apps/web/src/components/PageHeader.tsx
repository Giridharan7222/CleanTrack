import type { ReactNode } from "react";
import { Link as RouterLink } from "react-router-dom";
import Box from "@mui/material/Box";
import Breadcrumbs from "@mui/material/Breadcrumbs";
import Link from "@mui/material/Link";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";

export function PageHeader({
  title,
  description,
  actions,
  meta,
}: {
  title: ReactNode;
  description?: string;
  actions?: ReactNode;
  /** Rendered under the title — codes, status chips, counts. */
  meta?: ReactNode;
}) {
  return (
    <Box
      component="header"
      sx={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "flex-start",
        justifyContent: "space-between",
        gap: 2,
        mb: 2.5,
      }}
    >
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="h1" component="h1">
          {title}
        </Typography>
        {meta && (
          <Stack
            direction="row"
            spacing={1.25}
            sx={{ alignItems: "center", flexWrap: "wrap", mt: 0.75 }}
          >
            {meta}
          </Stack>
        )}
        {description && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, maxWidth: 640 }}>
            {description}
          </Typography>
        )}
      </Box>
      {actions && (
        <Stack direction="row" spacing={1}>
          {actions}
        </Stack>
      )}
    </Box>
  );
}

export function PageBreadcrumbs({ items }: { items: Array<{ label: string; to?: string }> }) {
  return (
    <Breadcrumbs sx={{ mb: 1.5, fontSize: "0.8125rem" }}>
      {items.map((item, index) => {
        const isLast = index === items.length - 1;

        return item.to && !isLast ? (
          <Link key={item.label} component={RouterLink} to={item.to} color="text.secondary">
            {item.label}
          </Link>
        ) : (
          // The current page is not a link, and is marked as current for
          // assistive technology.
          <Typography key={item.label} variant="body2" aria-current="page" sx={{ fontWeight: 500 }}>
            {item.label}
          </Typography>
        );
      })}
    </Breadcrumbs>
  );
}
