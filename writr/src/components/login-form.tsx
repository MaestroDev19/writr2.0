import * as React from "react"
import { Link, useNavigate } from "react-router-dom"
import { cn } from "cn"
import { Eye, EyeOff, AlertCircle } from "lucide-react"
import * as v from "valibot"
import {
    Field as FormischField,
    Form,
    useForm,
    type SubmitHandler,
} from "@formisch/react"
import type { LoginUser } from "../../types"
import { Button } from "@/components/ui/button"
import {
    Field,
    FieldError,
    FieldGroup,
    FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { request } from "@/lib/http"
import { saveAuthSession, isSetupCompleted } from "@/lib/store"

const LoginSchema = v.object({
    email: v.pipe(
        v.string("Email is required"),
        v.trim(),
        v.nonEmpty("Enter your email"),
        v.email("Enter a valid email address")
    ),
    password: v.pipe(
        v.string("Password is required"),
        v.nonEmpty("Enter your password"),
        v.minLength(6, "Password must be at least 6 characters")
    ),
})

interface LoginResponse {
    user: { id: string; email: string; name?: string }
    session: { access_token?: string; refresh_token?: string; expires_at?: number }
}

export function LoginForm({
    className,
    ...props
}: React.ComponentProps<"div">) {
    const navigate = useNavigate()
    const [showPassword, setShowPassword] = React.useState(false)
    const [serverError, setServerError] = React.useState<string | null>(null)

    const loginForm = useForm({
        schema: LoginSchema,
        initialInput: {
            email: "",
            password: "",
        },
    })

    const handleSubmit: SubmitHandler<typeof LoginSchema> = async (output: LoginUser) => {
        setServerError(null)
        try {
            const data = await request<LoginResponse>("/api/auth/login", {
                method: "POST",
                body: JSON.stringify(output),
                skipAuth: true,
            })

            if (data.session) {
                await saveAuthSession(data.session)
            }

            const setupDone = await isSetupCompleted()
            if (setupDone) {
                navigate("/workspace", { replace: true })
            } else {
                navigate("/setup", { replace: true })
            }
        } catch (err: unknown) {
            const msg =
                typeof err === "string"
                    ? err
                    : err instanceof Error
                    ? err.message
                    : (err as any)?.message || "Failed to log in"
            setServerError(msg)
        }
    }

    return (
        <div className={cn("flex flex-col gap-5", className)} {...props}>
            <div className="flex flex-col gap-1.5 text-left">
                <h1 className="font-heading text-xl font-semibold tracking-tight text-foreground">
                    Log in
                </h1>
                <p className="text-xs text-muted-foreground leading-relaxed">
                    Think it. Write it. Continue to your local workspace.
                </p>
            </div>

            {serverError && (
                <div className="flex items-center gap-2 rounded-md border border-destructive/20 bg-destructive/10 p-2.5 text-xs text-destructive">
                    <AlertCircle className="size-4 shrink-0" />
                    <span>{serverError}</span>
                </div>
            )}

            <Form of={loginForm} onSubmit={handleSubmit} className="flex flex-col gap-4">
                <FieldGroup className="gap-4">
                    {/* Email */}
                    <FormischField of={loginForm} path={["email"]}>
                        {(field) => (
                            <Field data-invalid={!!field.errors} className="gap-1.5">
                                <FieldLabel htmlFor="email" className="text-xs font-medium text-foreground">
                                    Email
                                </FieldLabel>
                                <Input
                                    {...field.props}
                                    id="email"
                                    type="email"
                                    placeholder="author@example.com"
                                    value={field.input ?? ""}
                                    autoComplete="email"
                                    aria-invalid={!!field.errors}
                                    className="h-9 rounded-md border-border/80 bg-background/50 px-3 text-sm placeholder:text-muted-foreground/60 focus-visible:ring-1 focus-visible:ring-primary"
                                />
                                {field.errors && <FieldError className="text-[11px]">{field.errors[0]}</FieldError>}
                            </Field>
                        )}
                    </FormischField>

                    {/* Password */}
                    <FormischField of={loginForm} path={["password"]}>
                        {(field) => (
                            <Field data-invalid={!!field.errors} className="gap-1.5">
                                <div className="flex items-center justify-between">
                                    <FieldLabel htmlFor="password" className="text-xs font-medium text-foreground">
                                        Password
                                    </FieldLabel>
                                    <Link
                                        to="/forgot-password"
                                        className="text-[11px] text-muted-foreground underline-offset-4 hover:underline hover:text-foreground"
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
                                        aria-invalid={!!field.errors}
                                        className="h-9 rounded-md border-border/80 bg-background/50 px-3 pr-9 text-sm placeholder:text-muted-foreground/60 focus-visible:ring-1 focus-visible:ring-primary"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword((p) => !p)}
                                        aria-label={showPassword ? "Hide password" : "Show password"}
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors p-0.5 rounded-xs"
                                    >
                                        {showPassword ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                                    </button>
                                </div>
                                {field.errors && <FieldError className="text-[11px]">{field.errors[0]}</FieldError>}
                            </Field>
                        )}
                    </FormischField>

                    <Button
                        type="submit"
                        className="mt-1 h-9 w-full rounded-md font-medium text-xs tracking-tight shadow-xs hover:opacity-95"
                        disabled={loginForm.isSubmitting}
                    >
                        {loginForm.isSubmitting ? "Signing in..." : "Continue with email"}
                    </Button>
                </FieldGroup>
            </Form>

            <div className="pt-2 text-center text-xs text-muted-foreground">
                Don&apos;t have an account?{" "}
                <Link to="/signup" className="font-medium text-foreground underline underline-offset-4 hover:opacity-80">
                    Sign up
                </Link>
            </div>
        </div>
    )
}
