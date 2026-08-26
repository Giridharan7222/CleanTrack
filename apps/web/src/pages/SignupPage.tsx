import { useState } from "react";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Link from "@mui/material/Link";
import Stack from "@mui/material/Stack";
import { AuthLayout } from "@/layouts/AuthLayout";
import { SelectInput, TextInput } from "@/components/ui/FormField";
import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/services/apiClient";

/**
 * Mirrors the API's validation/auth.schema.ts, including the 12-character
 * minimum and the 72-byte ceiling that bcrypt imposes.
 */
const schema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120, "Name is too long"),
  email: z.string().trim().min(1, "Email is required").email("Enter a valid email address"),
  password: z
    .string()
    .min(12, "Password must be at least 12 characters")
    .max(72, "Password must be 72 characters or fewer"),
  role: z.enum(["OPERATOR", "QA", "SUPERVISOR"]),
});

type FormValues = z.infer<typeof schema>;

const ROLE_OPTIONS = [
  { value: "OPERATOR", label: "Cleaning Operator" },
  { value: "QA", label: "QA Verifier" },
  { value: "SUPERVISOR", label: "Production Supervisor" },
];

export function SignupPage() {
  const navigate = useNavigate();
  const { signup } = useAuth();
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", email: "", password: "", role: "OPERATOR" },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await signup(values);
      navigate("/equipment", { replace: true });
    } catch (error) {
      if (error instanceof ApiError) {
        // A taken email is a field problem and belongs under the field.
        if (error.code === "CONFLICT") {
          setError("email", { message: "An account with this email already exists" });
          return;
        }
        if (error.fields) {
          for (const [field, message] of Object.entries(error.fields)) {
            if (field in schema.shape) {
              setError(field as keyof FormValues, { message });
            }
          }
          return;
        }
        setFormError(error.message);
        return;
      }
      setFormError("Unable to create your account. Please try again.");
    }
  });

  return (
    <AuthLayout
      title="Create an account"
      description="Your name is what the audit trail will record against your changes."
      footer={
        <>
          Already have an account?{" "}
          <Link component={RouterLink} to="/login" sx={{ fontWeight: 500 }}>
            Sign in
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
          label="Full name"
          required
          autoComplete="name"
          placeholder="Priya Nair"
          autoFocus
          error={errors.name?.message}
          {...register("name")}
        />

        <TextInput
          label="Email"
          required
          type="email"
          autoComplete="email"
          placeholder="you@cleantrack.test"
          error={errors.email?.message}
          {...register("email")}
        />

        <TextInput
          label="Password"
          required
          type="password"
          autoComplete="new-password"
          hint="At least 12 characters. Length matters more than symbols."
          error={errors.password?.message}
          {...register("password")}
        />

        <SelectInput
          label="Role"
          options={ROLE_OPTIONS}
          hint="Shown alongside your name. It does not restrict access yet."
          error={errors.role?.message}
          {...register("role")}
        />

        <Button type="submit" variant="contained" loading={isSubmitting} fullWidth>
          Create account
        </Button>
      </Stack>
    </AuthLayout>
  );
}
