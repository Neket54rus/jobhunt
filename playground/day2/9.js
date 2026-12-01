Promise.reject(new Error('boom'))
    .then(() => console.log('then 1'))
    .catch((e) => {
        console.log('catch', e.message)
        return 'recovered'
    })
    .finally(() => console.log('finally'))
    .then((v) => console.log('then 2', v))

Promise.resolve().then(() => console.log('other'))

// then 1, then 2, catch, finally, other
