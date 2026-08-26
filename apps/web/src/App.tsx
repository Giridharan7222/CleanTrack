import { QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router-dom";
import CssBaseline from "@mui/material/CssBaseline";
import { StyledEngineProvider, ThemeProvider } from "@mui/material/styles";
import { theme } from "@/theme";
import { queryClient } from "@/lib/queryClient";
import { AuthProvider } from "@/hooks/useAuth";
import { ToastProvider } from "@/components/ui/Toast";
import { AppRoutes } from "@/router/AppRoutes";

/**
 * Provider order, which is load-bearing in a couple of places:
 *
 * - `StyledEngineProvider injectFirst` puts MUI's emotion styles ahead of the
 *   stylesheet in the document, so a Tailwind utility class beats a component's
 *   default rather than losing an ordering tie to it.
 * - `CssBaseline` is the app's only CSS reset — index.css deliberately imports
 *   Tailwind's theme and utilities but not its preflight, so the two do not
 *   fight over heading sizes and list styles.
 * - `BrowserRouter` wraps `AuthProvider` because the route guards and the login
 *   page both need router context and read the session from it, while
 *   `AuthProvider` sits inside `QueryClientProvider` because the session is
 *   itself a query.
 */
export function App() {
  return (
    <StyledEngineProvider injectFirst>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <QueryClientProvider client={queryClient}>
          <BrowserRouter>
            <AuthProvider>
              <ToastProvider>
                <AppRoutes />
              </ToastProvider>
            </AuthProvider>
          </BrowserRouter>
        </QueryClientProvider>
      </ThemeProvider>
    </StyledEngineProvider>
  );
}
