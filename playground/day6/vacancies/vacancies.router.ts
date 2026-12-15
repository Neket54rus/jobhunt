import { Router } from 'express'
import {
    updateVacancySchema,
    vacancyBodySchema,
    vacancyIdParamsSchema,
} from './vacancies.schemas'
import { validate } from '../middleware/validate'
import {
    createVacancy,
    deleteVacancy,
    editVacancy,
    getVacancies,
    getVacancyById,
} from './vacancies.controller'

export const vacanciesRouter = Router()

vacanciesRouter.get('/', getVacancies)
vacanciesRouter.get(
    '/:id',
    validate({ params: vacancyIdParamsSchema }),
    getVacancyById,
)
vacanciesRouter.post('/', validate({ body: vacancyBodySchema }), createVacancy)
vacanciesRouter.patch(
    '/:id',
    validate({ params: vacancyIdParamsSchema, body: updateVacancySchema }),
    editVacancy,
)
vacanciesRouter.delete(
    '/:id',
    validate({ params: vacancyIdParamsSchema }),
    deleteVacancy,
)
