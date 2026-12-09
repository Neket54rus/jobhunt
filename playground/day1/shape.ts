/*
12. Классы ↔ прототипы.

Напиши класс Shape с методом describe() и наследников Circle(r) и Rect(w, h).
У наследников должны быть геттер area, статический метод Shape.compare(a, b) и приватное поле #id.
*/

abstract class Shape {
    name: string
    nextId = 0

    static nextId = 1
    #id = 0

    constructor(name: string) {
        this.name = name
        this.#id = this.nextId
        this.nextId++
    }

    describe() {
        return `${this.name} #${this.#id}, площадь ${this.area}`
    }

    abstract get area(): number

    static compare(a: Shape, b: Shape) {
        return a.area - b.area
    }
}

class Circle extends Shape {
    r = 0

    constructor(r: number) {
        super('Круг')
        this.r = r
    }

    get area() {
        return 3.14 * this.r * this.r
    }
}

class Rect extends Shape {
    w = 0
    h = 0

    constructor(w: number, h: number) {
        super('Прямоугольник')
        this.w = w
        this.h = h
    }

    get area() {
        return this.w * this.h
    }
}
