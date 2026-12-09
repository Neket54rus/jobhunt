async function foo() {
    console.log('foo start')
    await bar()
    console.log('foo end')
}
async function bar() {
    console.log('bar')
}

console.log('script start')
setTimeout(() => console.log('setTimeout'), 0)
foo()
new Promise((resolve) => {
    console.log('promise1')
    resolve(null)
}).then(() => console.log('promise2'))
console.log('script end')

// 'script start' foo start bar foo end promise1 script end promise2 setTimeout
