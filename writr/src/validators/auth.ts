import * as v from "valibot";

export const ForgotPasswordSchema = v.object({
  email: v.pipe(
    v.string("Email is required"),
    v.trim(),
    v.nonEmpty("Enter your email"),
    v.email("Enter a valid email address"),
  ),
});

export type ForgotPasswordInput = v.InferInput<typeof ForgotPasswordSchema>;
export type ForgotPasswordOutput = v.InferOutput<typeof ForgotPasswordSchema>;

export const LoginSchema = v.object({
  email: v.pipe(
    v.string("Email is required"),
    v.trim(),
    v.nonEmpty("Enter your email"),
    v.email("Enter a valid email address"),
  ),
  password: v.pipe(
    v.string("Password is required"),
    v.nonEmpty("Enter your password"),
    v.minLength(6, "Password must be at least 6 characters"),
  ),
});

export type LoginInput = v.InferInput<typeof LoginSchema>;
export type LoginOutput = v.InferOutput<typeof LoginSchema>;

export const SignupSchema = v.object({
  name: v.pipe(
    v.string("Name is required"),
    v.trim(),
    v.nonEmpty("Enter your author name"),
    v.minLength(2, "Name must be at least 2 characters"),
  ),
  email: v.pipe(
    v.string("Email is required"),
    v.trim(),
    v.nonEmpty("Enter your email"),
    v.email("Enter a valid email address"),
  ),
  password: v.pipe(
    v.string("Password is required"),
    v.nonEmpty("Choose a password"),
    v.minLength(8, "Password must have at least 8 characters"),
  ),
});

export type SignupInput = v.InferInput<typeof SignupSchema>;
export type SignupOutput = v.InferOutput<typeof SignupSchema>;
