import { IncomingMessage } from 'node:http'
import { HttpError } from './HttpError'

export async function readJsonBody(req: IncomingMessage) {
    const chunks = []
    const maxBytes = 1024 * 1024
    let totalBytes = 0

    for await (const chunk of req) {
        totalBytes += chunk.length

        if (maxBytes < totalBytes) {
            req.destroy()
            throw new HttpError(413, 'Payload Too Large')
        }

        chunks.push(chunk)
    }

    try {
        const raw = Buffer.concat(chunks).toString('utf-8')

        if (!raw) {
            return undefined
        }

        return JSON.parse(raw)
    } catch (error) {
        throw new HttpError(400, 'Invalid JSON')
    }
}
