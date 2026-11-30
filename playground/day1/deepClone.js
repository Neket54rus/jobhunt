/*
13. ★ deepClone(value).
- Поддерживает примитивы, массивы, обычные объекты, Date, RegExp, Map, Set и циклические ссылки.
- Проверка цикла: const a = { x: 1 }; a.self = a; const c = deepClone(a); c.self === c && c !== a.
- Отдельно запиши в README, что теряет JSON.parse(JSON.stringify(x)) и чем от твоей функции отличается structuredClone.
*/

const weakMap = []

function deepClone(value) {
    const valueType = Object.prototype.toString
        .call(value)
        .slice(8, -1)
        .toLowerCase()

    if (valueType === 'object') {
        const newObj = {}

        for (const [k, v] of Object.entries(value)) {
            newObj[k] = deepClone(v)
        }

        return newObj
    }

    if (valueType === 'array') {
        return value.map((v) => deepClone(v))
    }

    if (valueType === 'date') {
        return new Date(value)
    }
    if (valueType === 'regexp') {
        return new RegExp(value)
    }
    if (valueType === 'map') {
        const newMap = new Map()

        for (const [k, v] of value) {
            newMap.set(k, deepClone(v))
        }

        return newMap
    }
    if (valueType === 'set') {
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
