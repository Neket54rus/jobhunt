import { createApi } from './createApi'
import { vacancies, Vacancy } from './db'
import { sendJSON } from './sendJSON'

const app = createApi()

app.get('vacancies', (_, res) => {
    const data = Array.from(vacancies.values())
    sendJSON(res, 200, data)
})

app.get('vacancies/:id', (_, res, { params }) => {
    const id = Number(params.id)
    if (Number.isInteger(id) && id > 0) {
        const data = vacancies.get(id)

        if (!data) {
            sendJSON(res, 404, { error: 'Not found' })
            return
        }

        sendJSON(res, 200, data)
        return
    }

    sendJSON(res, 400, { error: 'Invalid ID' })
})

app.post('vacancies', (_, res, { body }) => {
    const [lastKey = 0] = [...vacancies].at(-1) ?? []

    if (typeof body !== 'object' || body === null || Array.isArray(body)) {
        sendJSON(res, 400, { error: 'Invalid body' })
        return
    }

    if (
        !('name' in body) ||
        typeof body.name !== 'string' ||
        body.name.trim().length === 0
    ) {
        sendJSON(res, 400, { error: 'Invalid field name' })
        return
    }

    if (
        !('salary' in body) ||
        typeof body.salary !== 'number' ||
        body.salary <= 0
    ) {
        sendJSON(res, 400, { error: 'Invalid field salary' })
        return
    }

    const newVacancy = {
        name: body.name.trim(),
        salary: body.salary,
        id: lastKey + 1,
    }

    vacancies.set((lastKey ?? 0) + 1, newVacancy)

    const data = Array.from(vacancies.values())
    sendJSON(res, 200, data)
})

app.patch('vacancies/:id', (_, res, { params, body }) => {
    const id = Number(params.id)

    if (Number.isInteger(id) && id > 0) {
        const vacancy = vacancies.get(id)

        if (!vacancy) {
            sendJSON(res, 404, { error: 'Not found' })
            return
        }

        if (typeof body !== 'object' || body === null || Array.isArray(body)) {
            sendJSON(res, 400, { error: 'Invalid body' })
            return
        }

        const patch: Partial<Pick<Vacancy, 'name' | 'salary'>> = {}

        if ('name' in body && body.name !== undefined) {
            if (typeof body.name === 'string' && body.name.trim().length > 0) {
                patch.name = body.name.trim()
            } else {
                sendJSON(res, 400, { error: 'Invalid field name' })
                return
            }
        }

        if ('salary' in body && body.salary !== undefined) {
            if (typeof body.salary === 'number' && body.salary > 0) {
                patch.salary = body.salary
            } else {
                sendJSON(res, 400, { error: 'Invalid field salary' })
                return
            }
        }

        if (Object.keys(patch).length === 0) {
            sendJSON(res, 400, { error: 'Invalid fields' })
            return
        }

        vacancies.set(id, {
            ...vacancy,
            ...patch,
            id,
        })

        sendJSON(res, 200, vacancies.get(id))
        return
    }

    sendJSON(res, 400, { error: 'Invalid ID' })
})

app.delete('vacancies/:id', (_, res, { params }) => {
    const id = Number(params.id)

    if (Number.isInteger(id) && id > 0) {
        if (!vacancies.get(id)) {
            sendJSON(res, 404, { error: 'Not found' })
            return
        }

        vacancies.delete(id)
        sendJSON(res, 204, {})
        return
    }

    sendJSON(res, 400, { error: 'Invalid ID' })
})

app.listen(3000, () => {
    console.log('Server running on http://localhost:3000')
})
