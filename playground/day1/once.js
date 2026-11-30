function once(fn) {
    const result = fn()

    return () => {
        return result
    }
}

const init = once(() => Math.random())
console.log(init() === init())
