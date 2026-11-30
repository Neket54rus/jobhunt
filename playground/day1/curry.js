/*
7. ★ curry(fn).
Проверка: для const sum3 = curry((a, b, c) => a + b + c) должны выполняться sum3(1)(2)(3) === 6, sum3(1, 2)(3) === 6 и sum3(1)(2, 3) === 6.
Подсказка: fn.length.
*/

function curry(cb) {
    return function curried(...args) {
        if (args.length >= cb.length) {
            return cb(...args)
        }

        return function (...nextArgs) {
            return curried(...args, ...nextArgs)
        }
    }
}

const sum3 = curry((a, b, c) => a + b + c)
console.log(sum3(1, 2, 3))
console.log(sum3(1)(2)(3))
console.log(sum3(1, 2, 3, 4))
