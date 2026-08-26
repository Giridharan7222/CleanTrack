import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Alert from "@mui/material/Alert";
import Snackbar from "@mui/material/Snackbar";
import Stack from "@mui/material/Stack";

/**
 * Toast notifications, on MUI's Snackbar.
 *
 * Exists because the alternative — `alert()` — blocks the page and looks like a
 * browser error, which is the wrong signal for "record saved".
 *
 * Snackbar shows one message at a time by design; a small queue here lets two
 * quick actions both be acknowledged rather than the second silently replacing
 * the first.
 */

type ToastTone = "success" | "error";

interface Toast {
  id: number;
  tone: ToastTone;
  message: string;
}

interface ToastContextValue {
  success: (message: string) => void;
  error: (message: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const AUTO_DISMISS_MS = 4500;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const push = useCallback(
    (tone: ToastTone, message: string) => {
      const id = (nextId.current += 1);
      setToasts((current) => [...current, { id, tone, message }]);
      window.setTimeout(() => dismiss(id), AUTO_DISMISS_MS);
    },
    [dismiss],
  );

  const value = useMemo<ToastContextValue>(
    () => ({
      success: (message: string) => push("success", message),
      error: (message: string) => push("error", message),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}

      <Snackbar open={toasts.length > 0} anchorOrigin={{ vertical: "bottom", horizontal: "right" }}>
        <Stack spacing={1} sx={{ maxWidth: 420 }}>
          {toasts.map((toast) => (
            <Alert
              key={toast.id}
              severity={toast.tone}
              variant="outlined"
              onClose={() => dismiss(toast.id)}
              // Errors interrupt; successes wait for a pause. A failed save is
              // worth interrupting for, a successful one is not.
              role={toast.tone === "error" ? "alert" : "status"}
              sx={{ bgcolor: "background.paper", alignItems: "center" }}
            >
              {toast.message}
            </Alert>
          ))}
        </Stack>
      </Snackbar>
    </ToastContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return context;
}
