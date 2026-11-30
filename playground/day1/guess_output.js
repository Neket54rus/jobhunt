console.log([] + []) //''
console.log([] + {}) //'[object Object]'
console.log(1 + '2' - 1) //11
console.log('5' * '2') //10
console.log(true + true) //2
console.log([] == ![]) //false
console.log(null == 0, null >= 0, undefined == null) //false true true
console.log(NaN == NaN, Object.is(NaN, NaN)) //false true
console.log(typeof null, typeof function () {}, typeof NaN) //object function, number
console.log(+'', +' 42 ', +'4px', Number(null), Number(undefined)) //0 42 NaN 0 NaN
console.log(0.1 + 0.2 === 0.3) //false
