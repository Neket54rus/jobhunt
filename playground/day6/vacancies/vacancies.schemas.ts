import z from 'zod'

export const vacancyIdParamsSchema = z.object({
    id: z.coerce.number().int().positive(),
})

export type VacancyIdParams = z.infer<typeof vacancyIdParamsSchema>

export const vacancyBodySchema = z.object({
    name: z.string().trim().min(1, 'Name is required').max(120),
    salary: z.number().positive('Salary must be positive'),
})

export type VacancyBody = z.infer<typeof vacancyBodySchema>

export const updateVacancySchema = vacancyBodySchema
    .partial()
    .refine((data) => Object.keys(data).length > 0, {
        error: 'At least one field must be provided',
    })

export type UpdateVacancy = z.infer<typeof updateVacancySchema>
