/*
8. Угадай вывод и чему равен this в каждой строке. Запусти код дважды: как .js (CommonJS) и как .mjs (ESM). Объясни разницу, если она есть.
*/

const user = {
    name: 'Никита',
    regular() {
        return this?.name
    },
    arrow: () => this?.name,
    nested() {
        function inner() {
            return this?.name
        }
        const innerArrow = () => this?.name
        return [inner(), innerArrow()]
    },
}

console.log(user.regular())
const detached = user.regular
console.log(detached())
console.log(user.arrow())
console.log(user.nested())

class Button {
    label = 'OK'
    handleClick() {
        console.log(this?.label)
    }
    handleArrow = () => console.log(this.label)
}
const { handleClick, handleArrow } = new Button()
handleClick()
handleArrow()
