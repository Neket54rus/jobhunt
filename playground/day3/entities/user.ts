const USER_ROLES = {
    USER: 'USER',
    ADMIN: 'ADMIN',
} as const

type UserRole = (typeof USER_ROLES)[keyof typeof USER_ROLES]

export interface User {
    id: number
    name: string
    surname?: string
    image?: string
    email: string
    passwordHash: string
    role: UserRole
}
