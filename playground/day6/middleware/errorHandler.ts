import { ErrorRequestHandler, NextFunction, Request, Response } from 'express'
import { HttpError } from '../errors/HttpError'
import { ZodError } from 'zod'

export const notFoundHandler = (
    req: Request,
    _res: Response,
    next: NextFunction,
) => {
    next(new HttpError(404, `Route ${req.method} ${req.originalUrl} not found`))
}

export const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
    if (res.headersSent) {
        next(err)
        return
    }

    if (err instanceof HttpError) {
        res.status(err.statusCode).json({
            error: err.message,
            ...(err.details !== undefined ? { details: err.details } : {}),
        })
        return
    }

    if (err instanceof ZodError) {
        const details = err.issues.map((issue) => ({
            field: issue.path.join('.') || 'root',
            message: issue.message,
        }))

        res.status(400).json({ error: 'Validation failed', details })
        return
    }

    if (typeof err === 'object' && err !== null && 'type' in err) {
        if (err.type === 'entity.parse.failed') {
            res.status(400).json({ error: 'Invalid JSON' })
            return
        }

        if (err.type === 'entity.too.large') {
            res.status(413).json({ error: 'Payload too large' })
            return
        }
    }

    console.log(err)
    res.status(500).json({ error: 'Internal Server Error' })
}
