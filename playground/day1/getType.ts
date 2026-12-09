/*
2. getType(value) возвращает точный тип строкой: 'null', 'undefined', 'number', 'string', 'boolean', 'array', 'object', 'function', 'date', 'regexp', 'map', 'set'.
Проверка: getType(null) === 'null', getType([]) === 'array', getType(new Date()) === 'date'.
*/

function getType<T>(value: T): string {
    return Object.prototype.toString.call(value).slice(8, -1).toLowerCase()
}

console.log(getType(null)) // 'null'
console.log(getType(undefined)) // 'undefined'
console.log(getType(42)) // 'number'
console.log(getType('hello')) // 'string'
console.log(getType(true)) // 'boolean'
console.log(getType([1, 2, 3])) // 'array'
console.log(getType({ a: 1 })) // 'object'
console.log(getType(function () {})) // 'function'
console.log(getType(new Date())) // 'date'
console.log(getType(/abc/)) // 'regexp'
console.log(getType(new Map())) // 'map'
console.log(getType(new Set())) // 'set'
