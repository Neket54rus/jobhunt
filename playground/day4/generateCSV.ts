import { once } from 'node:events'
import { createWriteStream } from 'node:fs'
import path from 'node:path'

const companies = ['Yandex', 'Avito', 'Ozon', 'T-Bank', 'VK']
const roles = ['Frontend', 'Backend', 'Fullstack', 'Node.js Developer']
const cities = ['Moscow', 'Saint-Petersburg', 'Novosibirsk', 'Remote']
const statuses = ['applied', 'interview', 'offer', 'rejected']

function generateTableRow(
    id: number,
    companyName: string,
    role: string,
    salary: number,
    city: string,
    status: string,
) {
    return `${id},${companyName},${role},${salary},${city},${status}\n`
}

function getRandomItem<I>(array: I[]) {
    return array[Math.floor(Math.random() * array.length)]
}

async function generateCSV(rowLength: number) {
    const title = 'id,company,role,salary,city,status\n'
    const pathFile = path.join(__dirname, 'vacancies.csv')

    const stream = createWriteStream(pathFile)
    const ok = stream.write(title)

    if (!ok) {
        await once(stream, 'drain')
    }

    for (let index = 0; index < rowLength; index++) {
        const company = getRandomItem(companies)
        const role = getRandomItem(roles)
        const salary = Math.floor(Math.random() * (350000 - 30000 + 1)) + 30000
        const city = getRandomItem(cities)
        const status = getRandomItem(statuses)

        const canContinue = stream.write(
            generateTableRow(
                index + 1,
                company!,
                role!,
                salary,
                city!,
                status!,
            ),
        )

        if (!canContinue) {
            await once(stream, 'drain')
        }
    }

    stream.end()
    await once(stream, 'finish')
}

generateCSV(100000).catch((error) => {
    console.error(error)
    process.exitCode = 1
})
