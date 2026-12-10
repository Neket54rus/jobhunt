import http, { IncomingMessage, ServerResponse } from 'node:http'
import { sendJSON } from './sendJSON'
import { matchPath } from './matchPath'
import { readJsonBody } from './readJsonBody'

interface Route {
    method: string
    path: string
    cb: (
        req: IncomingMessage,
        res: ServerResponse,
        ctx: {
            params: Record<string, string>
            body: unknown
        },
    ) => void
}

type ExtractParamNames<P extends string> =
    P extends `${string}:${infer Param}/${infer Rest}`
        ? Param | ExtractParamNames<`/${Rest}`>
        : P extends `${string}:${infer Param}`
          ? Param
          : never

type ExtractParams<P extends string> = Record<ExtractParamNames<P>, string>

export function createApi() {
    const routes: Route[] = []

    function listen(port: number | string, cb?: () => void) {
        const server = http.createServer(async (req, res) => {
            const url = new URL(
                req.url ?? '/',
                `http://${req.headers.host ?? 'localhost'}`,
            )

            for (const route of routes) {
                if (req.method === route.method) {
                    const params = matchPath(route.path, url.pathname)

                    if (params) {
                        if (
                            route.method === 'GET' ||
                            route.method === 'DELETE'
                        ) {
                            route.cb(req, res, { params, body: {} })
                            return
                        }

                        const body = await readJsonBody(req)
                        route.cb(req, res, { params: params, body: body })
                        return
                    }
                }
            }

            sendJSON(res, 404, { error: 'Not found' })
        })

        server.listen(port, cb)
    }

    function register(method: string) {
        return function <P extends string>(
            path: P,
            cb: (
                req: IncomingMessage,
                res: ServerResponse,
                ctx: {
                    params: ExtractParams<P>
                    body: unknown
                },
            ) => void,
        ) {
            routes.push({ method: method, path, cb: cb as Route['cb'] })
        }
    }

    return {
        listen,
        get: register('GET'),
        post: register('POST'),
        patch: register('PATCH'),
    }
}
