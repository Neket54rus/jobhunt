/*
13. ★ deepClone(value).
- Поддерживает примитивы, массивы, обычные объекты, Date, RegExp, Map, Set и циклические ссылки.
- Проверка цикла: const a = { x: 1 }; a.self = a; const c = deepClone(a); c.self === c && c !== a.
- Отдельно запиши в README, что теряет JSON.parse(JSON.stringify(x)) и чем от твоей функции отличается structuredClone.
*/

function deepClone<T>(value: T): T

function deepClone(value: unknown): unknown {
    const valueType = Object.prototype.toString
        .call(value)
        .slice(8, -1)
        .toLowerCase()

    if (valueType === 'object' && typeof value === 'object' && value !== null) {
        const newObj: Record<string, unknown> = {}

        for (const [k, v] of Object.entries(value)) {
            newObj[k] = deepClone(v)
        }

        return newObj
    }

    if (valueType === 'array' && Array.isArray(value)) {
        return value.map((v: unknown) => deepClone(v))
    }

    if (valueType === 'date' && value instanceof Date) {
        return new Date(value)
    }
    if (
        valueType === 'regexp' &&
        (typeof value === 'string' || value instanceof RegExp)
    ) {
        return new RegExp(value)
    }
    if (valueType === 'map' && value instanceof Map) {
        const newMap = new Map<unknown, unknown>()

        for (const [k, v] of value) {
            newMap.set(k, deepClone(v))
        }

        return newMap
    }
    if (valueType === 'set' && value instanceof Set) {
        const newSet = new Set()

        for (const v of value) {
            newSet.add(deepClone(v))
        }

        return newSet
    }

    return value
}

const originalObj = {
    num: 1,
    str: 'hi',
    nothing: null,
    arr: [1, [2, 3]],
    nested: { deep: { value: 42 } },
    date: new Date('2026-12-01'),
    regex: /abc/gi,
    map: new Map([['key', { inside: true }]]),
    set: new Set([1, 2, 3]),
}
const cloneObj = deepClone(originalObj)
console.log(cloneObj)
