export interface User {
    id: string
    email: string
    name: string
    avatarUrl?: string
    [key: string]: unknown
}

export interface CreateUser extends Omit<User, "id"> {
    password: string
}

export interface LoginUser extends Pick<User, "email"> {
    password: string
}

export interface ForgotPasswordUser extends Pick<User, "email"> { }

export interface UpdateUser extends Partial<Omit<User, "id">> {
    updatedAt?: string
}

export type LLMProvider = "ollama" | "claude" | "gemini" | "openai" | "deepseek" | "grok"

export interface SetupConfig {
    ollamaInstalled: boolean
    embedModelInstalled: boolean
    chatModelType: "local" | "byok"
    localModel?: string
    byokProvider?: LLMProvider
    byokApiKey?: string
}
