/*
9. ★ Function.prototype.myBind(context, ...args) без использования bind, а call и apply использовать можно. Должно поддерживаться частичное применение: fn.myBind(obj, 1)(2).
Бонус: при вызове через new привязанный this игнорируется, как у настоящего bind.
*/

Function.prototype.myBind = function (context, ...args) {
    return (...nextArgs) => {
        return this.call(context, ...args, ...nextArgs)
    }
}

const user = { name: 'Nikita' }

function greet(greeting, mark) {
    return `${greeting}, ${this.name}${mark}`
}

console.log(greet.myBind(user)('Привет', '!')) // 'Привет, Nikita!'
console.log(greet.myBind(user, 'Привет')('!')) // 'Привет, Nikita!'
console.log(greet.myBind(user, 'Привет', '!')()) // 'Привет, Nikita!'
