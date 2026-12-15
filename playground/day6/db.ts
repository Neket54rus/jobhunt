export interface Vacancy {
    id: number
    name: string
    salary: number
}

export const vacancies = new Map<number, Vacancy>([
    [
        1,
        {
            id: 1,
            name: 'Frontend developer',
            salary: 200000,
        },
    ],
    [
        2,
        {
            id: 2,
            name: 'Fullstack developer',
            salary: 210000,
        },
    ],
])
