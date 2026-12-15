import { RequestHandler } from 'express'
import { ZodType } from 'zod'

interface ValidateSchemas {
    params?: ZodType
    body?: ZodType
}

export function validate(schemas: ValidateSchemas): RequestHandler {
    return function (req, res, next) {
        if (schemas.params) {
            res.locals.params = schemas.params.parse(req.params)
        }

        if (schemas.body) {
            req.body = schemas.body.parse(req.body)
        }

        next()
    }
}
