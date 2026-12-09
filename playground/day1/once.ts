/*
6. once(fn). Функция вызывается только один раз, а все следующие вызовы возвращают первый результат. Сохраняет this и аргументы.
Проверка: const init = once(() => Math.random()); init() === init().
*/

function once<T, A extends unknown[], R>(
    fn?: (this: T, ...args: A) => R,
): (this: T, ...args: A) => R | null {
    let called = false
    let result: R | null = null

    return function (this, ...args) {
        if (called) return result

        called = true
        result = fn!.call(this, ...args)
        fn = undefined
        return result
    }
}

// 1. Повторный вызов возвращает тот же результат
const init = once(() => Math.random())
console.log(init() === init()) // true

// 2. fn не вызывается при создании
let calls1 = 0
const lazy = once(() => calls1++)
console.log(calls1 === 0) // true

// 3. fn вызывается ровно один раз
let calls2 = 0
const counter = once(() => calls2++)
counter()
counter()
counter()
console.log(calls2 === 1) // true

// 4. Аргументы передаются при первом вызове
const double = once((x: number) => x * 2)
console.log(double(5) === 10) // true

// 5. Аргументы следующих вызовов игнорируются
const double2 = once((x: number) => x * 2)
double2(5)
console.log(double2(100) === 10) // true

// 6. Несколько аргументов
const sum = once((a: number, b: number, c: number) => a + b + c)
console.log(sum(1, 2, 3) === 6) // true

// 7. this сохраняется
const obj = {
    name: 'Nikita',
    greet: once(function (this: { name: string }) {
        return this.name
    }),
}
console.log(obj.greet() === 'Nikita') // true

// 8. undefined как результат — fn всё равно не вызывается повторно
let calls3 = 0
const noop = once(() => {
    calls3++
})
noop()
noop()
console.log(calls3 === 1) // true

// 9. Разные обёртки независимы
const a = once(() => 'a')
const b = once(() => 'b')
console.log(a() === 'a' && b() === 'b') // true
