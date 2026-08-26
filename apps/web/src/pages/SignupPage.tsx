import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AuthLayout } from "@/layouts/AuthLayout";
import { Button } from "@/components/ui/Button";
import { Field, Select, TextInput } from "@/components/ui/Field";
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
          <Link to="/login" className="font-medium text-primary hover:underline">
            Sign in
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

        <Field label="Full name" required error={errors.name?.message}>
          {(ids) => (
            <TextInput
              ids={ids}
              autoComplete="name"
              placeholder="Priya Nair"
              autoFocus
              {...register("name")}
            />
          )}
        </Field>

        <Field label="Email" required error={errors.email?.message}>
          {(ids) => (
            <TextInput
              ids={ids}
              type="email"
              autoComplete="email"
              placeholder="you@cleantrack.test"
              {...register("email")}
            />
          )}
        </Field>

        <Field
          label="Password"
          required
          hint="At least 12 characters. Length matters more than symbols."
          error={errors.password?.message}
        >
          {(ids) => (
            <TextInput
              ids={ids}
              type="password"
              autoComplete="new-password"
              {...register("password")}
            />
          )}
        </Field>

        <Field
          label="Role"
          hint="Shown alongside your name. It does not restrict access yet."
          error={errors.role?.message}
        >
          {(ids) => (
            <Select ids={ids} {...register("role")}>
              <option value="OPERATOR">Cleaning Operator</option>
              <option value="QA">QA Verifier</option>
              <option value="SUPERVISOR">Production Supervisor</option>
            </Select>
          )}
        </Field>

        <Button type="submit" variant="primary" loading={isSubmitting} className="mt-1 w-full">
          Create account
        </Button>
      </form>
    </AuthLayout>
  );
}
