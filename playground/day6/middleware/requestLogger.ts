import { NextFunction, Request, Response } from 'express'

export function requestLogger(req: Request, res: Response, next: NextFunction) {
    const start = performance.now()

    res.on('finish', () => {
        const durationMs = (performance.now() - start).toFixed(1)
        console.log(
            `[${new Date().toISOString()}] ${req.method} ${req.originalUrl} ${res.statusCode} ${durationMs}ms`,
        )
    })

    next()
}
