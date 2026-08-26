import { QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router-dom";
import { queryClient } from "@/lib/queryClient";
import { AuthProvider } from "@/hooks/useAuth";
import { ToastProvider } from "@/components/ui/Toast";
import { AppRoutes } from "@/router/AppRoutes";

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      {/* BrowserRouter wraps AuthProvider because the guards and the login page
          both need router context, and AuthProvider is what they read from.
          AuthProvider sits inside QueryClientProvider because the session is
          itself a query. */}
      <BrowserRouter>
        <AuthProvider>
          <ToastProvider>
            <AppRoutes />
          </ToastProvider>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
