/*
11. myNew(Ctor, ...args).

myNew воспроизводит все шаги оператора new, включая случай, когда конструктор сам возвращает объект.

В комментарии ответь, чем prototype отличается от __proto__.
*/

function myNew(Ctor, ...args) {
    const newObj = Object.create(Ctor.prototype)
    const callResult = Ctor.call(newObj, ...args)

    const type =
        (typeof callResult === 'object' && callResult !== null) ||
        typeof callResult === 'function'

    return type ? callResult : newObj
}
