console.log('A')
const p = new Promise((resolve) => {
    console.log('B')
    resolve()
    console.log('C')
})
p.then(() => console.log('D'))
console.log('E')

// A E B D C
