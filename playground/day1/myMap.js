/*
14. myMap, myFilter и myReduce в Array.prototype.

Колбэк получает (el, i, arr), у map и filter есть thisArg.
[1, 2, 3].myReduce((a, b) => a + b) === 6 (без начального значения).
[].myReduce((a, b) => a + b) бросает TypeError.
[].myReduce((a, b) => a + b, 0) === 0.
Бонус: [1, , 3].myMap(x => x * 2) сохраняет «дырку», как оригинал.
*/

Array.prototype.myMap = function (cb) {
    const newArray = []

    for (let i = 0; i < this.length; i++) {
        const cbResult = cb(this[i], i, this)
        newArray.push(cbResult)
    }

    return newArray
}

Array.prototype.myFilter = function (cb) {
    const newArray = []

    for (let i = 0; i < this.length; i++) {
        const value = this[i]
        if (cb(value, i, this)) {
            newArray.push(value)
        }
    }

    return newArray
}

Array.prototype.myReduce = function (cb, initialValue) {
    let acc
    let startIndex

    if (arguments.length >= 2) {
        acc = initialValue
        startIndex = 0
    } else {
        acc = 0
        startIndex = 0
    }

    for (let i = startIndex; i < this.length; i++) {
        acc = cb(acc, this[i], i, this)
    }

    return acc
}
