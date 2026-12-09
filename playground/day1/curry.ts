/*
7. ★ curry(fn).
Проверка: для const sum3 = curry((a, b, c) => a + b + c) должны выполняться sum3(1)(2)(3) === 6, sum3(1, 2)(3) === 6 и sum3(1)(2, 3) === 6.
Подсказка: fn.length.
*/

type Curried<A extends unknown[], R> = A extends [infer Head, ...infer Tail]
    ? (arg: Head) => Curried<Tail, R>
    : R

function curry<A extends unknown[], R>(cb: (...args: A) => R): Curried<A, R> {
    return function curried(...args: unknown[]) {
        if (args.length >= cb.length) {
            return cb(...(args as A))
        }

        return function (...nextArgs: unknown[]) {
            return curried(...args, ...nextArgs)
        }
    } as Curried<A, R>
}

const sum3 = curry((a: number, b: number, c: number) => a + b + c)

console.log(sum3(1)(2)(3))
//TODO
console.log(sum3(1, 2, 3))
console.log(sum3(1, 2, 3, 4))
