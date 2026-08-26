import { useState } from "react";
import { Link as RouterLink, useLocation, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Link from "@mui/material/Link";
import Stack from "@mui/material/Stack";
import { AuthLayout } from "@/layouts/AuthLayout";
import { TextInput } from "@/components/ui/FormField";
import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/services/apiClient";

const schema = z.object({
  email: z.string().trim().min(1, "Email is required").email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

type FormValues = z.infer<typeof schema>;

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  /**
   * A failed sign-in is one message about the attempt as a whole, not a field
   * error: the server deliberately does not say whether the email exists, so
   * pinning the message to a field would imply knowledge it withheld.
   */
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await login(values);
      // Return the user to whatever they were trying to reach before the guard
      // intercepted them, rather than always dropping them on the home page.
      const from = (location.state as { from?: string } | null)?.from ?? "/equipment";
      navigate(from, { replace: true });
    } catch (error) {
      setFormError(
        error instanceof ApiError ? error.message : "Unable to sign in. Please try again.",
      );
    }
  });

  return (
    <AuthLayout
      title="Sign in"
      description="Every change you make is recorded against your account."
      footer={
        <>
          Don&apos;t have an account?{" "}
          <Link component={RouterLink} to="/signup" sx={{ fontWeight: 500 }}>
            Create one
          </Link>
        </>
      }
    >
      <Stack component="form" spacing={2.5} onSubmit={onSubmit} noValidate>
        {formError && (
          <Alert severity="error" variant="outlined">
            {formError}
          </Alert>
        )}

        <TextInput
          label="Email"
          required
          type="email"
          autoComplete="email"
          placeholder="you@cleantrack.test"
          autoFocus
          error={errors.email?.message}
          {...register("email")}
        />

        <TextInput
          label="Password"
          required
          type="password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register("password")}
        />

        <Button type="submit" variant="contained" loading={isSubmitting} fullWidth>
          Sign in
        </Button>
      </Stack>
    </AuthLayout>
  );
}
