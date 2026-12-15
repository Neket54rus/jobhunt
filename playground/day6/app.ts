import express from 'express'
import { vacanciesRouter } from './vacancies/vacancies.router'
import { errorHandler, notFoundHandler } from './middleware/errorHandler'
import { requestLogger } from './middleware/requestLogger'

export const app = express()

app.use(requestLogger)

app.use(express.json({ limit: '100kb' }))

app.use('/vacancies', vacanciesRouter)

app.use(notFoundHandler)

app.use(errorHandler)
