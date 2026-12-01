process.nextTick(() => {
    console.log('tick 1')
    Promise.resolve().then(() => console.log('promise in tick'))
    process.nextTick(() => console.log('tick in tick'))
})

Promise.resolve().then(() => {
    console.log('promise 1')
    process.nextTick(() => console.log('tick in promise'))
})

console.log('sync')

// sync tick 1 tick in tick promise in tick  pomise 1 tick in promise
