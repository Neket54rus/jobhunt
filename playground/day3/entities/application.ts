const JOB_APPLICATION_STATUS = {
    REFUSAL: 'REFUSAL',
    INVITATION: 'INVITATION',
    WAITING: 'WAITING',
} as const

export type JobApplicationStatus =
    (typeof JOB_APPLICATION_STATUS)[keyof typeof JOB_APPLICATION_STATUS]

export interface Application {
    id: number
    userId: number
    vacancyId: number
    status: JobApplicationStatus
    createdAt: Date
    updatedAt: Date
}
