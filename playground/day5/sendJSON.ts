import { ServerResponse } from 'node:http'

export function sendJSON<D extends unknown>(
    res: ServerResponse,
    statusCode: number,
    data: D,
) {
    res.writeHead(statusCode, {
        'Content-Type': 'application/json; charset=utf-8',
    })
    res.write(JSON.stringify(data))
    res.end()
}
