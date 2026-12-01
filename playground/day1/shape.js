/*
12. Классы ↔ прототипы.

Напиши класс Shape с методом describe() и наследников Circle(r) и Rect(w, h).
У наследников должны быть геттер area, статический метод Shape.compare(a, b) и приватное поле #id.
*/

class Shape {
    static nextId = 1
    #id = 0

    constructor(name) {
        this.name = name
        this.#id = this.nextId
        this.nextId++
    }

    describe() {
        return `${this.name} #${this.#id}, площадь ${this.area}`
    }

    static compare(a, b) {
        return a.area - b.area
    }
}

class Circle extends Shape {
    constructor(r) {
        super('Круг')
        this.r = r
    }

    get area() {
        return 3.14 * this.r * this.r
    }
}

class Rect extends Shape {
    constructor(w, h) {
        super('Прямоугольник')
        this.w = w
        this.h = h
    }

    get area() {
        return this.w * this.h
    }
}
