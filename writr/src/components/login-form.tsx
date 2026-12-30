import { Form, Field as FormischField, type SubmitHandler, useForm } from "@formisch/react";
import { AlertCircle, Eye, EyeOff } from "lucide-react";
import type * as React from "react";
import { useCallback, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { request } from "@/lib/http";
import { isSetupCompleted, saveAuthSession, saveUserProfile } from "@/lib/store";
import { cn } from "@/lib/utils";
import type { LoginResponse, LoginUser } from "@/types";
import { LoginSchema } from "@/validators";

function extractLoginErrorMessage(err: unknown): string {
  if (typeof err === "string") return err;
  if (err instanceof Error) return err.message;
  if (typeof err === "object" && err !== null && "message" in err) {
    return String((err as { message: unknown }).message);
  }
  return "Failed to log in";
}

export function LoginForm({ className, ...props }: React.ComponentProps<"div">) {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const loginForm = useForm({
    schema: LoginSchema,
    initialInput: {
      email: "",
      password: "",
    },
  });

  const handleTogglePassword = useCallback(() => {
    setShowPassword((prev) => !prev);
  }, []);

  const handleSubmit: SubmitHandler<typeof LoginSchema> = useCallback(
    async (output: LoginUser) => {
      setServerError(null);
      try {
        const data = await request<LoginResponse>("/api/auth/login", {
          method: "POST",
          body: JSON.stringify(output),
          skipAuth: true,
        });

        if (data.session) {
          await saveAuthSession(data.session);
        }
        if (data.user) {
          await saveUserProfile(data.user);
        }

        const setupDone = await isSetupCompleted();
        void navigate(setupDone ? "/home" : "/setup", { replace: true });
      } catch (err: unknown) {
        setServerError(extractLoginErrorMessage(err));
      }
    },
    [navigate],
  );

  const passwordToggleLabel = showPassword ? "Hide password" : "Show password";

  return (
    <div className={cn("flex flex-col gap-5", className)} {...props}>
      <div className="flex flex-col gap-1.5 text-left">
        <h1 className="font-heading text-xl font-semibold tracking-tight text-foreground">
          Log in
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Think it. Write it. Continue to your local workspace.
        </p>
      </div>

      {serverError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-md border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive"
        >
          <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
          <span>{serverError}</span>
        </div>
      )}

      <Form of={loginForm} onSubmit={handleSubmit} className="flex flex-col gap-4">
        <FieldGroup className="gap-4">
          <FormischField of={loginForm} path={["email"]}>
            {(field) => (
              <Field data-invalid={Boolean(field.errors)} className="gap-1.5">
                <FieldLabel htmlFor="email" className="text-sm font-medium text-foreground">
                  Email
                </FieldLabel>
                <Input
                  {...field.props}
                  id="email"
                  type="email"
                  placeholder="author@example.com"
                  value={field.input ?? ""}
                  autoComplete="email"
                  aria-invalid={Boolean(field.errors)}
                  className="h-11 rounded-md border-border bg-background/50 px-3 text-sm placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                />
                {field.errors && <FieldError className="text-xs">{field.errors[0]}</FieldError>}
              </Field>
            )}
          </FormischField>

          <FormischField of={loginForm} path={["password"]}>
            {(field) => (
              <Field data-invalid={Boolean(field.errors)} className="gap-1.5">
                <div className="flex items-center justify-between">
                  <FieldLabel htmlFor="password" className="text-sm font-medium text-foreground">
                    Password
                  </FieldLabel>
                  <Link
                    to="/forgot-password"
                    className="inline-flex min-h-10 items-center px-1 text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    Forgot?
                  </Link>
                </div>
                <div className="relative">
                  <Input
                    {...field.props}
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="••••••••"
                    value={field.input ?? ""}
                    autoComplete="current-password"
                    aria-invalid={Boolean(field.errors)}
                    className="h-11 rounded-md border-border bg-background/50 px-3 pe-11 text-sm placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                  />
                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <button
                          type="button"
                          onClick={handleTogglePassword}
                          aria-label={passwordToggleLabel}
                          className="absolute top-1/2 end-0 flex size-11 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                        />
                      }
                    >
                      {showPassword ? (
                        <EyeOff className="size-4" aria-hidden="true" />
                      ) : (
                        <Eye className="size-4" aria-hidden="true" />
                      )}
                    </TooltipTrigger>
                    <TooltipContent side="top">{passwordToggleLabel}</TooltipContent>
                  </Tooltip>
                </div>
                {field.errors && <FieldError className="text-xs">{field.errors[0]}</FieldError>}
              </Field>
            )}
          </FormischField>

          <Button
            type="submit"
            className="mt-1 min-h-11 w-full rounded-md text-sm font-medium tracking-tight shadow-xs hover:opacity-95"
            disabled={loginForm.isSubmitting}
          >
            {loginForm.isSubmitting ? "Signing in..." : "Continue with email"}
          </Button>
        </FieldGroup>
      </Form>

      <div className="pt-1 text-center text-sm text-muted-foreground">
        Don&apos;t have an account?{" "}
        <Link
          to="/signup"
          className="inline-flex min-h-11 items-center px-1.5 font-medium text-foreground underline underline-offset-4 hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Sign up
        </Link>
      </div>
    </div>
  );
}
