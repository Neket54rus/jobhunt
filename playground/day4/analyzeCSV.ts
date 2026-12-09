import { createReadStream } from 'node:fs'
import { createInterface } from 'node:readline'

const csvFilePath = process.argv[2]

if (!csvFilePath) {
    console.error('путь до csv не передан!')
    process.exit(1)
}

function formatMap(map: Map<string, { totalSalary: number; count: number }>) {
    return [...map.entries()]
        .map(
            ([key, { totalSalary, count }]) =>
                `  ${(key + ':').padEnd(18)} ${Math.round(totalSalary / count).toLocaleString('ru-RU')}`,
        )
        .join('\n')
}

function toMB(bytes: number) {
    return (bytes / 1024 / 1024).toFixed(2)
}

async function analyzeCSV() {
    const start = performance.now()

    const stream = createReadStream(csvFilePath!, { encoding: 'utf8' })
    const rl = createInterface({ input: stream, crlfDelay: Infinity })

    let isHeader = true

    let totalRows = 0

    let minSalary = 0
    let maxSalary = 0
    let totalSalary = 0

    const citiesInfo = new Map<string, { totalSalary: number; count: number }>()
    const statusInfo = new Map<string, { totalSalary: number; count: number }>()

    for await (const line of rl) {
        if (isHeader) {
            isHeader = false
            continue
        }

        const data = line.split(',')
        const salary = Number(data[3])
        const city = data[4]!
        const status = data[5]!

        totalRows++
        totalSalary += salary

        if (minSalary === 0 || salary < minSalary) {
            minSalary = salary
        }

        if (salary > maxSalary) {
            maxSalary = salary
        }

        const cityEntry = citiesInfo.get(city)
        if (cityEntry) {
            cityEntry.totalSalary += salary
            cityEntry.count++
        } else {
            citiesInfo.set(city, { totalSalary: salary, count: 1 })
        }

        const statusEntry = statusInfo.get(status)
        if (statusEntry) {
            statusEntry.totalSalary += salary
            statusEntry.count++
        } else {
            statusInfo.set(status, { totalSalary: salary, count: 1 })
        }
    }

    const end = performance.now()
    const { heapUsed, rss } = process.memoryUsage()

    console.log(`
=== CSV Analytics ===
Обработано строк: ${totalRows}

Зарплаты:
  Мин:     ${minSalary.toLocaleString('ru-RU')} ₽
  Макс:    ${maxSalary.toLocaleString('ru-RU')} ₽
  Средняя: ${(totalSalary / totalRows).toLocaleString('ru-RU')} ₽

По городам:
  ${formatMap(citiesInfo)}

По статусам:
  ${formatMap(statusInfo)}

Производительность:
  Время:    ${end - start} ms
  HeapUsed: ${toMB(heapUsed)} MB
  RSS:      ${toMB(rss)} MB
    `)
}

analyzeCSV().catch((error) => {
    console.error(error)
    process.exitCode = 1
})
