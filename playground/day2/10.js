console.log('1')
setTimeout(() => console.log('2'), 0)
process.nextTick(() => console.log('3'))

async function main() {
    console.log('4')
    await null
    console.log('5')
    await new Promise((resolve) => setTimeout(resolve, 0))
    console.log('6')
}

main().then(() => console.log('7'))
queueMicrotask(() => console.log('8'))
console.log('9')

// 1, 9, 3, 4, 2, 5, 8, 6, 7
