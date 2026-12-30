import * as React from "react"
import { Link, useNavigate } from "react-router-dom"
import { cn } from "cn"
import { Eye, EyeOff, ShieldCheck, AlertCircle } from "lucide-react"
import {
    Field as FormischField,
    Form,
    useForm,
    type SubmitHandler,
} from "@formisch/react"
import type { CreateUser, SignupResponse } from "@/types"
import { SignupSchema } from "@/validators"
import { Button } from "@/components/ui/button"
import {
    Field,
    FieldError,
    FieldGroup,
    FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { request } from "@/lib/http"
import { saveAuthSession, saveUserProfile } from "@/lib/store"

function formatSignupError(err: unknown): string {
    if (typeof err === "string") return err
    if (err instanceof Error) return err.message
    if (typeof err === "object" && err !== null && "message" in err) {
        return String((err as { message: unknown }).message)
    }
    return "Failed to create account"
}

export function SignupForm({
    className,
    ...props
}: React.ComponentProps<"div">) {
    const navigate = useNavigate()
    const [showPassword, setShowPassword] = React.useState(false)
    const [serverError, setServerError] = React.useState<string | null>(null)

    const signupForm = useForm({
        schema: SignupSchema,
        initialInput: {
            name: "",
            email: "",
            password: "",
        },
    })

    const handleTogglePassword = React.useCallback(() => {
        setShowPassword((prev) => !prev)
    }, [])

    const handleSubmit = React.useCallback<SubmitHandler<typeof SignupSchema>>(
        async (output: CreateUser) => {
            setServerError(null)
            try {
                const data = await request<SignupResponse>("/api/auth/signup", {
                    method: "POST",
                    body: JSON.stringify(output),
                    skipAuth: true,
                })

                if (data.session) {
                    await saveAuthSession(data.session)
                }
                if (data.user) {
                    await saveUserProfile(data.user)
                }

                void navigate("/setup", { replace: true })
            } catch (err: unknown) {
                setServerError(formatSignupError(err))
            }
        },
        [navigate],
    )

    return (
        <div className={cn("flex flex-col gap-5", className)} {...props}>
            <div className="flex flex-col gap-1.5 text-left">
                <h1 className="font-heading text-xl font-semibold tracking-tight text-foreground">
                    Create account
                </h1>
                <p className="text-sm text-muted-foreground leading-relaxed">
                    Set up your local author environment.
                </p>
            </div>

            {serverError && (
                <div role="alert" className="flex items-center gap-2 rounded-md border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive">
                    <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
                    <span>{serverError}</span>
                </div>
            )}

            <Form of={signupForm} onSubmit={handleSubmit} className="flex flex-col gap-4">
                <FieldGroup className="gap-3.5">
                    {/* Name */}
                    <FormischField of={signupForm} path={["name"]}>
                        {(field) => (
                            <Field data-invalid={!!field.errors} className="gap-1.5">
                                <FieldLabel htmlFor="name" className="text-sm font-medium text-foreground">
                                    Author name
                                </FieldLabel>
                                <Input
                                    {...field.props}
                                    id="name"
                                    type="text"
                                    placeholder="Ada Lovelace"
                                    value={field.input ?? ""}
                                    autoComplete="name"
                                    aria-invalid={!!field.errors}
                                    className="h-11 rounded-md border-border bg-background/50 px-3 text-sm placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                                />
                                {field.errors && <FieldError className="text-xs">{field.errors[0]}</FieldError>}
                            </Field>
                        )}
                    </FormischField>

                    {/* Email */}
                    <FormischField of={signupForm} path={["email"]}>
                        {(field) => (
                            <Field data-invalid={!!field.errors} className="gap-1.5">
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
                                    aria-invalid={!!field.errors}
                                    className="h-11 rounded-md border-border bg-background/50 px-3 text-sm placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                                />
                                {field.errors && <FieldError className="text-xs">{field.errors[0]}</FieldError>}
                            </Field>
                        )}
                    </FormischField>

                    {/* Password */}
                    <FormischField of={signupForm} path={["password"]}>
                        {(field) => (
                            <Field data-invalid={!!field.errors} className="gap-1.5">
                                <FieldLabel htmlFor="password" className="text-sm font-medium text-foreground">
                                    Password
                                </FieldLabel>
                                <div className="relative">
                                    <Input
                                        {...field.props}
                                        id="password"
                                        type={showPassword ? "text" : "password"}
                                        placeholder="At least 8 characters"
                                        value={field.input ?? ""}
                                        autoComplete="new-password"
                                        aria-invalid={!!field.errors}
                                        className="h-11 rounded-md border-border bg-background/50 px-3 pe-11 text-sm placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                                    />
                                    <button
                                        type="button"
                                        onClick={handleTogglePassword}
                                        aria-label={showPassword ? "Hide password" : "Show password"}
                                        className="absolute end-0 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                                    >
                                        {showPassword ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
                                    </button>
                                </div>
                                {field.errors && <FieldError className="text-xs">{field.errors[0]}</FieldError>}
                            </Field>
                        )}
                    </FormischField>

                    <Button
                        type="submit"
                        className="mt-1 min-h-11 w-full rounded-md font-medium text-sm tracking-tight shadow-xs hover:opacity-95"
                        disabled={signupForm.isSubmitting}
                    >
                        {signupForm.isSubmitting ? "Creating workspace..." : "Create account"}
                    </Button>
                </FieldGroup>
            </Form>

            <div className="flex items-center gap-2 rounded-md border border-border/50 bg-muted/30 p-3 text-xs text-muted-foreground">
                <ShieldCheck className="size-4 shrink-0 text-primary" aria-hidden="true" />
                <span>Zero cloud lock-in. Your books and notes stay private on your disk.</span>
            </div>

            <div className="text-center text-sm text-muted-foreground">
                Already have an account?{" "}
                <Link
                    to="/login"
                    className="inline-flex min-h-11 items-center px-1.5 font-medium text-foreground underline underline-offset-4 hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                    Log in
                </Link>
            </div>
        </div>
    )
}
