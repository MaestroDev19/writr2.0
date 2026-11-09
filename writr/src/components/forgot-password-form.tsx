import * as React from "react"
import { Link } from "react-router-dom"
import { cn } from "cn"
import { Mail, CheckCircle2, AlertCircle } from "lucide-react"
import * as v from "valibot"
import {
    Field as FormischField,
    Form,
    useForm,
    type SubmitHandler,
} from "@formisch/react"
import type { ForgotPasswordUser } from "../../types"
import { Button } from "@/components/ui/button"
import {
    Field,
    FieldError,
    FieldGroup,
    FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { request } from "@/lib/http"

const ForgotPasswordSchema = v.object({
    email: v.pipe(
        v.string("Email is required"),
        v.trim(),
        v.nonEmpty("Enter your email"),
        v.email("Enter a valid email address")
    ),
})

export function ForgotPasswordForm({
    className,
    ...props
}: React.ComponentProps<"div">) {
    const [sentEmail, setSentEmail] = React.useState<string | null>(null)
    const [serverError, setServerError] = React.useState<string | null>(null)

    const forgotForm = useForm({
        schema: ForgotPasswordSchema,
        initialInput: {
            email: "",
        },
    })

    const handleSubmit: SubmitHandler<typeof ForgotPasswordSchema> = async (output: ForgotPasswordUser) => {
        setServerError(null)
        try {
            await request("/api/auth/forgot-password", {
                method: "POST",
                body: JSON.stringify(output),
                skipAuth: true,
            })
            setSentEmail(output.email)
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : "Failed to request password reset"
            setServerError(msg)
        }
    }

    if (sentEmail) {
        return (
            <div className={cn("flex flex-col gap-5 text-center", className)} {...props}>
                <div className="mx-auto flex size-10 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400">
                    <CheckCircle2 className="size-5" />
                </div>
                <div className="flex flex-col gap-1.5">
                    <h2 className="font-heading text-lg font-semibold tracking-tight text-foreground">
                        Check your inbox
                    </h2>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                        We sent a password reset link to <span className="font-medium text-foreground">{sentEmail}</span>.
                    </p>
                </div>
                <Button
                    type="button"
                    variant="outline"
                    className="h-9 w-full rounded-md text-xs font-medium"
                    onClick={() => setSentEmail(null)}
                >
                    Try another email
                </Button>
                <div className="text-xs text-muted-foreground">
                    <Link to="/login" className="font-medium text-foreground underline underline-offset-4 hover:opacity-80">
                        Back to log in
                    </Link>
                </div>
            </div>
        )
    }

    return (
        <div className={cn("flex flex-col gap-5", className)} {...props}>
            <div className="flex flex-col gap-1.5 text-left">
                <h1 className="font-heading text-xl font-semibold tracking-tight text-foreground">
                    Reset password
                </h1>
                <p className="text-xs text-muted-foreground leading-relaxed">
                    Enter your email to receive recovery instructions.
                </p>
            </div>

            {serverError && (
                <div className="flex items-center gap-2 rounded-md border border-destructive/20 bg-destructive/10 p-2.5 text-xs text-destructive">
                    <AlertCircle className="size-4 shrink-0" />
                    <span>{serverError}</span>
                </div>
            )}

            <Form of={forgotForm} onSubmit={handleSubmit} className="flex flex-col gap-4">
                <FieldGroup className="gap-3.5">
                    <FormischField of={forgotForm} path={["email"]}>
                        {(field) => (
                            <Field data-invalid={!!field.errors} className="gap-1.5">
                                <FieldLabel htmlFor="email" className="text-xs font-medium text-foreground">
                                    Account email
                                </FieldLabel>
                                <div className="relative">
                                    <Input
                                        {...field.props}
                                        id="email"
                                        type="email"
                                        placeholder="author@example.com"
                                        value={field.input ?? ""}
                                        autoComplete="email"
                                        aria-invalid={!!field.errors}
                                        className="h-9 rounded-md border-border/80 bg-background/50 pl-3 pr-8 text-sm placeholder:text-muted-foreground/60 focus-visible:ring-1 focus-visible:ring-primary"
                                    />
                                    <Mail className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground/60" />
                                </div>
                                {field.errors && <FieldError className="text-[11px]">{field.errors[0]}</FieldError>}
                            </Field>
                        )}
                    </FormischField>

                    <Button
                        type="submit"
                        className="mt-1 h-9 w-full rounded-md font-medium text-xs tracking-tight shadow-xs hover:opacity-95"
                        disabled={forgotForm.isSubmitting}
                    >
                        {forgotForm.isSubmitting ? "Sending link..." : "Send reset instructions"}
                    </Button>
                </FieldGroup>
            </Form>

            <div className="text-center text-xs text-muted-foreground">
                Remember your password?{" "}
                <Link to="/login" className="font-medium text-foreground underline underline-offset-4 hover:opacity-80">
                    Log in
                </Link>
            </div>
        </div>
    )
}
