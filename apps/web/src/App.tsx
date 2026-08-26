import { QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router-dom";
import { queryClient } from "@/lib/queryClient";
import { CurrentUserProvider } from "@/hooks/useCurrentUser";
import { ToastProvider } from "@/components/ui/Toast";
import { AppRoutes } from "@/router/AppRoutes";

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      {/* CurrentUserProvider is inside QueryClientProvider because it fetches the
          user roster and invalidates queries when the acting user changes. */}
      <CurrentUserProvider>
        <ToastProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </ToastProvider>
      </CurrentUserProvider>
    </QueryClientProvider>
  );
}
