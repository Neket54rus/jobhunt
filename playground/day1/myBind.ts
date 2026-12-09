/*
9. ★ Function.prototype.myBind(context, ...args) без использования bind, а call и apply использовать можно. Должно поддерживаться частичное применение: fn.myBind(obj, 1)(2).
Бонус: при вызове через new привязанный this игнорируется, как у настоящего bind.
*/

declare global {
    interface Function {
        myBind: (
            context: object,
            ...args: unknown[]
        ) => (...args: unknown[]) => unknown
    }
}

Function.prototype.myBind = function (context, ...args) {
    return (...nextArgs) => {
        return this.call(context, ...args, ...nextArgs)
    }
}

interface User {
    name: string
}
const user: User = { name: 'Nikita' }

function greet(this: User, greeting: string, mark: string) {
    return `${greeting}, ${this.name}${mark}`
}

console.log(greet.myBind(user)('Привет', '!')) // 'Привет, Nikita!'
console.log(greet.myBind(user, 'Привет')('!')) // 'Привет, Nikita!'
console.log(greet.myBind(user, 'Привет', '!')()) // 'Привет, Nikita!'
