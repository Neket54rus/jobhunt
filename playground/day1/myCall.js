/*
10. myCall без call, apply и bind.
Проверка: function f(a, b) { return this.x + a + b } и f.myCall({ x: 1 }, 2, 3) === 6.
Подсказка: временно положи функцию в контекст под ключом-Symbol.
*/

Function.prototype.myCall = function (context, ...args) {
    context['fn'] = this
    return context.fn(...args)
}

function f(a, b) {
    return this.x + a + b
}

console.log(f.myCall({ x: 1 }, 2, 3))
