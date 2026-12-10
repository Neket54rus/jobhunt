import { IncomingMessage } from 'node:http'

export async function readJsonBody(req: IncomingMessage) {
    const chunks = []

    for await (const chunk of req) {
        chunks.push(chunk)
    }

    const raw = Buffer.concat(chunks).toString('utf-8')

    if (!raw) {
        return undefined
    }

    return JSON.parse(raw)
}
