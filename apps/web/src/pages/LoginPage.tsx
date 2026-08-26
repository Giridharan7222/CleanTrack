import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AuthLayout } from "@/layouts/AuthLayout";
import { Button } from "@/components/ui/Button";
import { Field, TextInput } from "@/components/ui/Field";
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
          <Link to="/signup" className="font-medium text-primary hover:underline">
            Create one
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        {formError && (
          <p
            role="alert"
            className="rounded-[--radius-control] border border-danger-border bg-danger-soft px-3 py-2 text-[13px] text-danger"
          >
            {formError}
          </p>
        )}

        <Field label="Email" required error={errors.email?.message}>
          {(ids) => (
            <TextInput
              ids={ids}
              type="email"
              autoComplete="email"
              placeholder="you@cleantrack.test"
              autoFocus
              {...register("email")}
            />
          )}
        </Field>

        <Field label="Password" required error={errors.password?.message}>
          {(ids) => (
            <TextInput
              ids={ids}
              type="password"
              autoComplete="current-password"
              {...register("password")}
            />
          )}
        </Field>

        <Button type="submit" variant="primary" loading={isSubmitting} className="mt-1 w-full">
          Sign in
        </Button>
      </form>
    </AuthLayout>
  );
}
