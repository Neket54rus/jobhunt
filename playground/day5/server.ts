import { createApi } from './createApi'
import { vacancies, Vacancy } from './db'
import { sendJSON } from './sendJSON'

const app = createApi()

app.get('vacancies', (_, res) => {
    const data = Array.from(vacancies.values())
    sendJSON(res, 200, data)
})

app.get('vacancies/:id', (_, res, { params }) => {
    const data = vacancies.get(Number(params.id))
    sendJSON(res, 200, data)
})

app.post('vacancies', (_, res, { body }) => {
    const newVacancy = body

    const [lastKey] = [...vacancies].at(-1) ?? []
    vacancies.set((lastKey ?? 0) + 1, newVacancy as Vacancy)

    const data = Array.from(vacancies.values())
    sendJSON(res, 200, data)
})

app.patch('vacancies/:id', (_, res, { params, body }) => {
    vacancies.set(Number(params.id), {
        ...vacancies.get(Number(params.id)),
        ...(body as Vacancy),
    })

    sendJSON(res, 200, vacancies.get(Number(params.id)))
})

app.listen(3000, () => {
    console.log('Server running on http://localhost:3000')
})
