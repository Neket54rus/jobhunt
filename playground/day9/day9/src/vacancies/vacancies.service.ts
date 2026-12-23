import { Injectable, NotFoundException } from '@nestjs/common'
import { CreateVacancyDto } from './dto/create-vacancy.dto.js'
import { EditVacancyDto } from './dto/edit-vacancy.dto.js'

export interface Vacancy {
    id: number
    name: string
    salary: number
}

@Injectable()
export class VacanciesService {
    private readonly vacancies = new Map<number, Vacancy>([
        [1, { id: 1, name: 'Frontend developer', salary: 200000 }],
        [2, { id: 2, name: 'Fullstack developer', salary: 210000 }],
    ])
    private nextId = 3

    getVacancies(): Vacancy[] {
        return Array.from(this.vacancies.values())
    }

    getVacancyById(id: number): Vacancy {
        const vacancy = this.vacancies.get(id)

        if (!vacancy) {
            throw new NotFoundException(`Vacancy #${id} not found`)
        }

        return vacancy
    }

    createVacancy(data: CreateVacancyDto): Vacancy {
        const { name, salary } = data
        const id = this.nextId++
        const newVacancy = {
            name,
            salary,
            id,
        }

        this.vacancies.set(id, newVacancy)

        return newVacancy
    }

    editVacancy(id: number, data: EditVacancyDto): Vacancy {
        const vacancy = this.getVacancyById(id)

        const modifiedVacancy = {
            ...vacancy,
            name: data.name ?? vacancy.name,
            salary: data.salary ?? vacancy.salary,
        }

        this.vacancies.set(id, modifiedVacancy)

        return modifiedVacancy
    }

    deleteVacancy(id: number): void {
        const isDeleted = this.vacancies.delete(id)

        if (!isDeleted) {
            throw new NotFoundException(`Vacancy #${id} not found`)
        }
    }
}
