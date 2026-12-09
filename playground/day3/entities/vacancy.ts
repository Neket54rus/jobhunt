const CURRENCY_CODES = {
    RUB: 'RUB',
    USD: 'USD',
    EUR: 'EUR',
    GBP: 'GBP',
    CNY: 'CNY',
    KZT: 'KZT',
    BYN: 'BYN',
    UAH: 'UAH',
    GEL: 'GEL',
    AMD: 'AMD',
} as const

type CurrencyCode = (typeof CURRENCY_CODES)[keyof typeof CURRENCY_CODES]

const FREQUENCY_CODES = {
    DAILY: 'DAILY',
    WEEKLY: 'WEEKLY',
    TWICE_PER_MONTH: 'TWICE_PER_MONTH',
    MONTHLY: 'MONTHLY',
    PER_PROJECT: 'PER_PROJECT',
} as const

type FrequencyCode = (typeof FREQUENCY_CODES)[keyof typeof FREQUENCY_CODES]

interface Salary {
    from?: number
    to?: number
    currencyCode: CurrencyCode
    gross: boolean
    frequency: FrequencyCode
}

const EXPERIENCE = {
    NO_EXPERIENCE: 'NO_EXPERIENCE',
    BETWEEN_1_AND_3: 'BETWEEN_1_AND_3',
    BETWEEN_3_AND_6: 'BETWEEN_3_AND_6',
    MORE_THAN_6: 'MORE_THAN_6',
} as const

type Experience = (typeof EXPERIENCE)[keyof typeof EXPERIENCE]

const EMPLOYMENT_FORM = {
    FULL: 'FULL',
    PART: 'PART',
    PROJECT: 'PROJECT',
    FLY_IN_FLY_OUT: 'FLY_IN_FLY_OUT',
    SIDE_JOB: 'SIDE_JOB',
} as const

type EmploymentForm = (typeof EMPLOYMENT_FORM)[keyof typeof EMPLOYMENT_FORM]

const WORK_FORMATS = {
    ON_SITE: 'ON_SITE',
    REMOTE: 'REMOTE',
    HYBRID: 'HYBRID',
    FIELD_WORK: 'FIELD_WORK',
} as const

type WorkFormat = (typeof WORK_FORMATS)[keyof typeof WORK_FORMATS]

export interface Vacancy {
    id: number
    companyId: number
    name: string
    date: Date
    salary?: Salary
    experience: Experience
    employmentForm: EmploymentForm
    workFormats: WorkFormat[]
    description: string
}
