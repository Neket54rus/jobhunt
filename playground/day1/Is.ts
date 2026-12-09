/*
3. is(a, b) работает как Object.is, но без него самого.
Проверка: is(NaN, NaN) === true, is(0, -0) === false, is(1, 1) === true, is({}, {}) === false.
*/

function is(a: unknown, b: unknown): boolean {
    if (a !== a && b !== b) {
        return true
    }

    if (a === 0 && b === 0) {
        return 1 / a === 1 / b
    }

    return a === b
}

// NaN
console.log(is(NaN, NaN)) // true
console.log(is(NaN, 0 / 0)) // true
console.log(is(NaN, Number('abc'))) // true
console.log(is(NaN, 'NaN')) // false
console.log(is(NaN, undefined)) // false

// ноль и минус ноль
console.log(is(0, -0)) // false
console.log(is(-0, -0)) // true
console.log(is(0, 0)) // true
console.log(is(+0, 0)) // true
console.log(is(-0, 0 * -1)) // true
console.log(is(0, '0')) // false
console.log(is(-0, false)) // false

// обычные числа
console.log(is(1, 1)) // true
console.log(is(1, 2)) // false
console.log(is(1, '1')) // false
console.log(is(Infinity, Infinity)) // true
console.log(is(Infinity, -Infinity)) // false
console.log(is(0.1 + 0.2, 0.3)) // false

// строки, boolean, null, undefined
console.log(is('abc', 'abc')) // true
console.log(is('', '')) // true
console.log(is('', 0)) // false
console.log(is(true, true)) // true
console.log(is(true, 1)) // false
console.log(is(null, null)) // true
console.log(is(undefined, undefined)) // true
console.log(is(null, undefined)) // false

// объекты — по ссылке
console.log(is({}, {})) // false
console.log(is([], [])) // false
const obj = {}
console.log(is(obj, obj)) // true
const arr: unknown[] = []
console.log(is(arr, arr)) // true
