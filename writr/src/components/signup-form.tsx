import * as React from "react"
import { Link, useNavigate } from "react-router-dom"
import { cn } from "cn"
import { Eye, EyeOff, ShieldCheck, AlertCircle } from "lucide-react"
import * as v from "valibot"
import {
    Field as FormischField,
    Form,
    useForm,
    type SubmitHandler,
} from "@formisch/react"
import type { CreateUser } from "../../types"
import { Button } from "@/components/ui/button"
import {
    Field,
    FieldError,
    FieldGroup,
    FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { request } from "@/lib/http"
import { saveAuthSession } from "@/lib/store"

const SignupSchema = v.object({
    name: v.pipe(
        v.string("Name is required"),
        v.trim(),
        v.nonEmpty("Enter your author name"),
        v.minLength(2, "Name must be at least 2 characters")
    ),
    email: v.pipe(
        v.string("Email is required"),
        v.trim(),
        v.nonEmpty("Enter your email"),
        v.email("Enter a valid email address")
    ),
    password: v.pipe(
        v.string("Password is required"),
        v.nonEmpty("Choose a password"),
        v.minLength(8, "Password must have at least 8 characters")
    ),
})

interface SignupResponse {
    user: { id: string; email: string; name?: string } | null
    session: { access_token?: string; refresh_token?: string; expires_at?: number } | null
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

    const handleSubmit: SubmitHandler<typeof SignupSchema> = async (output: CreateUser) => {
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

            // Immediately navigate to setup with replace: true so user cannot navigate back to signup
            navigate("/setup", { replace: true })
        } catch (err: unknown) {
            const msg =
                typeof err === "string"
                    ? err
                    : err instanceof Error
                    ? err.message
                    : (err as any)?.message || "Failed to create account"
            setServerError(msg)
        }
    }

    return (
        <div className={cn("flex flex-col gap-5", className)} {...props}>
            <div className="flex flex-col gap-1.5 text-left">
                <h1 className="font-heading text-xl font-semibold tracking-tight text-foreground">
                    Create account
                </h1>
                <p className="text-xs text-muted-foreground leading-relaxed">
                    Set up your local author environment.
                </p>
            </div>

            {serverError && (
                <div className="flex items-center gap-2 rounded-md border border-destructive/20 bg-destructive/10 p-2.5 text-xs text-destructive">
                    <AlertCircle className="size-4 shrink-0" />
                    <span>{serverError}</span>
                </div>
            )}

            <Form of={signupForm} onSubmit={handleSubmit} className="flex flex-col gap-4">
                <FieldGroup className="gap-3.5">
                    {/* Name */}
                    <FormischField of={signupForm} path={["name"]}>
                        {(field) => (
                            <Field data-invalid={!!field.errors} className="gap-1.5">
                                <FieldLabel htmlFor="name" className="text-xs font-medium text-foreground">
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
                                    className="h-9 rounded-md border-border/80 bg-background/50 px-3 text-sm placeholder:text-muted-foreground/60 focus-visible:ring-1 focus-visible:ring-primary"
                                />
                                {field.errors && <FieldError className="text-[11px]">{field.errors[0]}</FieldError>}
                            </Field>
                        )}
                    </FormischField>

                    {/* Email */}
                    <FormischField of={signupForm} path={["email"]}>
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
                    <FormischField of={signupForm} path={["password"]}>
                        {(field) => (
                            <Field data-invalid={!!field.errors} className="gap-1.5">
                                <FieldLabel htmlFor="password" className="text-xs font-medium text-foreground">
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
                        disabled={signupForm.isSubmitting}
                    >
                        {signupForm.isSubmitting ? "Creating workspace..." : "Create account"}
                    </Button>
                </FieldGroup>
            </Form>

            <div className="flex items-center gap-2 rounded-md border border-border/50 bg-muted/30 p-2.5 text-[11px] text-muted-foreground">
                <ShieldCheck className="size-4 shrink-0 text-primary" />
                <span>Zero cloud lock-in. Your sqlite database lives on your disk.</span>
            </div>

            <div className="text-center text-xs text-muted-foreground">
                Already have an account?{" "}
                <Link to="/login" className="font-medium text-foreground underline underline-offset-4 hover:opacity-80">
                    Log in
                </Link>
            </div>
        </div>
    )
}
