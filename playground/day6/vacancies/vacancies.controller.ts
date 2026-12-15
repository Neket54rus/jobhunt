import { Request, Response } from 'express'
import { vacancies } from '../db'
import { VacancyBody, VacancyIdParams } from './vacancies.schemas'
import { HttpError } from '../errors/HttpError'

export function getVacancies(_req: Request, res: Response) {
    const data = Array.from(vacancies.values())

    res.status(200).json(data)
}

export function getVacancyById(
    _req: Request,
    res: Response<unknown, { params: VacancyIdParams }>,
) {
    const vacancy = vacancies.get(res.locals.params.id)

    if (!vacancy) {
        throw new HttpError(404, 'Vacancy not found')
    }

    res.status(200).json(vacancy)
}

export function createVacancy(req: Request, res: Response) {
    const { name, salary } = req.body as VacancyBody
    const [lastKey = 0] = [...vacancies].at(-1) ?? []
    const id = lastKey + 1
    const newVacancy = {
        name,
        salary,
        id,
    }

    vacancies.set(id, newVacancy)

    const data = vacancies.get(id)
    res.status(201).json(data)
}

export function editVacancy(
    req: Request,
    res: Response<unknown, { params: VacancyIdParams }>,
) {
    const id = res.locals.params.id
    const vacancy = vacancies.get(id)

    if (!vacancy) {
        throw new HttpError(404, 'Vacancy not found')
    }

    vacancies.set(id, {
        ...vacancy,
        ...req.body,
        id,
    })

    res.status(200).json(vacancies.get(id))
}

export function deleteVacancy(
    _req: Request,
    res: Response<unknown, { params: VacancyIdParams }>,
) {
    const id = res.locals.params.id

    const isOk = vacancies.delete(id)

    if (!isOk) {
        throw new HttpError(404, 'Vacancy not found')
    }

    res.sendStatus(204)
}
