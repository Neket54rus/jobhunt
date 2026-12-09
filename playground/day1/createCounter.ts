// переменная коунт хранится в каждом экземляре вызова функции createCounter. так работает змыкаие, переменная count создается только в своей области видимости, а у каждого вызова функции она своя.

interface Counter {
    inc: () => void
    dec: () => void
    reset: () => void
    value: () => number
}

function createCounter(initialValue = 0): Counter {
    let count = initialValue

    function inc() {
        count++
    }

    function dec() {
        count--
    }

    function reset() {
        count = initialValue
    }

    function value() {
        return count
    }

    return {
        inc,
        dec,
        reset,
        value,
    }
}

const count1 = createCounter()
const count2 = createCounter(3)

count1.inc()
count1.inc()

count2.inc()

console.log(count1.value())
console.log(count2.value())
