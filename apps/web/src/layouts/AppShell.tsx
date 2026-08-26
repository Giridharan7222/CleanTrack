import { NavLink, Outlet } from "react-router-dom";
import AppBar from "@mui/material/AppBar";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Toolbar from "@mui/material/Toolbar";
import Typography from "@mui/material/Typography";
import CheckIcon from "@mui/icons-material/Check";
import InventoryIcon from "@mui/icons-material/Inventory2Outlined";
import { useAuth } from "@/hooks/useAuth";
import { USER_ROLE_LABELS } from "@/lib/labels";

/**
 * The application shell: a persistent sidebar and a header, with routed content
 * in between.
 *
 * Navigation lists only what exists. There is no Dashboard entry, because there
 * is no dashboard — an empty nav item leading to a placeholder would be exactly
 * the kind of decorative surface this product does not need.
 */

const SIDEBAR_WIDTH = 208;

const NAV_ITEMS = [
  { to: "/equipment", label: "Equipment", icon: <InventoryIcon fontSize="small" /> },
];

function Logo() {
  return (
    <Stack direction="row" spacing={1.25} sx={{ alignItems: "center" }}>
      <Box
        aria-hidden
        sx={{
          width: 28,
          height: 28,
          borderRadius: 1.5,
          bgcolor: "primary.main",
          color: "primary.contrastText",
          display: "grid",
          placeItems: "center",
        }}
      >
        <CheckIcon sx={{ fontSize: 18 }} />
      </Box>
      <Typography variant="h2" component="span">
        CleanTrack
      </Typography>
    </Stack>
  );
}

function SignedInUser() {
  const { user, logout } = useAuth();

  if (!user) return null;

  const initials = user.name
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("");

  return (
    <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
      <Box sx={{ textAlign: "right", display: { xs: "none", sm: "block" } }}>
        <Typography variant="body2" sx={{ fontWeight: 500, lineHeight: 1.3 }}>
          {user.name}
        </Typography>
        <Typography
          variant="caption"
          component="p"
          sx={{ color: "text.disabled", lineHeight: 1.3 }}
        >
          {USER_ROLE_LABELS[user.role]}
        </Typography>
      </Box>

      <Avatar
        aria-hidden
        sx={{
          width: 32,
          height: 32,
          fontSize: "0.75rem",
          fontWeight: 600,
          bgcolor: "primary.light",
          color: "primary.main",
        }}
      >
        {initials}
      </Avatar>

      <Button size="small" variant="outlined" onClick={() => void logout()}>
        Sign out
      </Button>
    </Stack>
  );
}

/** One nav list, rendered in the sidebar on desktop and as a bar below it otherwise. */
function Nav({ orientation }: { orientation: "vertical" | "horizontal" }) {
  return (
    <Stack
      component="ul"
      direction={orientation === "vertical" ? "column" : "row"}
      spacing={0.5}
      sx={{ listStyle: "none", m: 0, p: 0 }}
    >
      {NAV_ITEMS.map((item) => (
        <Box component="li" key={item.to}>
          <NavLink to={item.to} style={{ textDecoration: "none" }}>
            {({ isActive }) => (
              <Stack
                direction="row"
                sx={{
                  alignItems: "center",
                  // `gap`, not Stack's `spacing`: spacing adds margins to
                  // element children, and the label here is a bare text node,
                  // which would leave the icon flush against it.
                  gap: 1.25,
                  px: 1.25,
                  py: 1,
                  borderRadius: 1.5,
                  fontSize: "0.8125rem",
                  fontWeight: 500,
                  transition: "background-color 120ms, color 120ms",
                  color: isActive ? "primary.main" : "text.secondary",
                  bgcolor: isActive ? "primary.light" : "transparent",
                  "&:hover": {
                    bgcolor: isActive ? "primary.light" : "#f4f5f7",
                    color: isActive ? "primary.main" : "text.primary",
                  },
                }}
              >
                {item.icon}
                {item.label}
              </Stack>
            )}
          </NavLink>
        </Box>
      ))}
    </Stack>
  );
}

export function AppShell() {
  return (
    <Box sx={{ display: "flex", flexDirection: "column", minHeight: "100vh" }}>
      <AppBar
        position="sticky"
        color="inherit"
        sx={{ borderBottom: 1, borderColor: "divider", boxShadow: "none" }}
      >
        <Toolbar sx={{ minHeight: 56, justifyContent: "space-between", gap: 2 }}>
          <Logo />
          <SignedInUser />
        </Toolbar>
      </AppBar>

      {/* On tablet and below the sidebar becomes a bar above the content rather
          than a drawer — one nav item does not justify a drawer. Only one of the
          two is ever rendered, which keeps the duplicate aria-label correct. */}
      <Box
        component="nav"
        aria-label="Main"
        sx={{
          display: { xs: "block", md: "none" },
          borderBottom: 1,
          borderColor: "divider",
          bgcolor: "background.paper",
          px: 1.5,
          py: 1,
        }}
      >
        <Nav orientation="horizontal" />
      </Box>

      <Box sx={{ display: "flex", flex: 1 }}>
        <Box
          component="aside"
          sx={{
            display: { xs: "none", md: "block" },
            width: SIDEBAR_WIDTH,
            flexShrink: 0,
            borderRight: 1,
            borderColor: "divider",
            bgcolor: "background.paper",
            px: 1.5,
            py: 2,
          }}
        >
          <Box component="nav" aria-label="Main">
            <Nav orientation="vertical" />
          </Box>
        </Box>

        <Box component="main" sx={{ flex: 1, minWidth: 0, px: { xs: 2, sm: 3, lg: 4 }, py: 3 }}>
          <Outlet />
        </Box>
      </Box>
    </Box>
  );
}
