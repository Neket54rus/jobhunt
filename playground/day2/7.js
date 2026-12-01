const fs = require('fs')

setTimeout(() => console.log('timeout (main)'), 0)
setImmediate(() => console.log('immediate (main)'))

fs.readFile(__filename, () => {
    setTimeout(() => console.log('timeout (io)'), 0)
    setImmediate(() => console.log('immediate (io)'))
})

//
