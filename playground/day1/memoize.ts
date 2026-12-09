/*
15. ★ memoize(fn, resolver?).

- Кэш хранится в Map. По умолчанию ключ — первый аргумент, resolver позволяет задать свой.
- Проверка: оберни функцию со счётчиком вызовов и убедись, что при повторе с теми же аргументами она не вызывается.
- Бонус 1: опция maxSize с вытеснением самого старого (LRU). Подсказка: Map помнит порядок вставки.
- Бонус 2: для асинхронной функции кэшируется промис, а если он отклонён, запись удаляется из кэша.
*/

function memoize<A extends unknown[], R>(
    fn: (...args: A) => R,
    resolver?: (...args: A) => string,
): (...args: A) => R {
    const mapResult = new Map<unknown, R>()

    return (...args) => {
        const key = resolver ? resolver(...args) : args[0]

        if (mapResult.has(key)) {
            return mapResult.get(key) as R
        }

        const resultFn = fn(...args)
        mapResult.set(key, resultFn)
        return resultFn
    }
}

function slowSquare(n: number) {
    return n * n
}

const fastSquare = memoize(slowSquare)
console.log(fastSquare(4)) // считает: 16
console.log(fastSquare(4)) // не считает, берёт из кэша: 16
console.log(fastSquare(5)) // считает: 25

const sum = memoize(
    (a: number, b: number) => a + b,
    (a, b) => `${a},${b}`,
)
console.log(sum(1, 2))
