/*
5. Классика с циклом. Угадай вывод, потом исправь код тремя разными способами: let, IIFE и третий аргумент setTimeout.
*/

for (var i = 0; i < 3; i++) {
    setTimeout(() => console.log(i), 0)
}

for (let i = 0; i < 3; i++) {
    setTimeout(() => console.log(i), 0)
}

;(function (i) {
    console.log(i)
})(4)

setTimeout((a: number, b: number) => console.log(a, b), 0, 'привет', 'мир') // привет мир
