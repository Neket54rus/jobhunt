/*
10. myCall без call, apply и bind.
Проверка: function f(a, b) { return this.x + a + b } и f.myCall({ x: 1 }, 2, 3) === 6.
Подсказка: временно положи функцию в контекст под ключом-Symbol.
*/

declare global {
    interface Function {
        myCall: (context: object, ...args: unknown[]) => unknown
    }
}

Function.prototype.myCall = function (context, ...args) {
    const fn = Symbol('fn')
    type Tagged = { [fn]?: Function }
    const ctx = context as Tagged

    ctx[fn] = this
    return ctx[fn](...args)
}

function f(this: { x: number }, a: number, b: number) {
    return this.x + a + b
}

console.log(f.myCall({ x: 1 }, 2, 3))
