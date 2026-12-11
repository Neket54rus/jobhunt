import { HttpError } from './HttpError'

export function matchPath(
    pattern: string,
    pathname: string,
): Record<string, string> | null {
    const patternSegments = pattern.split('/').filter(Boolean)
    const pathnameSegments = pathname.split('/').filter(Boolean)

    if (patternSegments.length !== pathnameSegments.length) {
        return null
    }

    const params: Record<string, string> = {}

    for (let i = 0; i < patternSegments.length; i++) {
        if (patternSegments[i]!.startsWith(':')) {
            const name = patternSegments[i]!.slice(1)

            try {
                params[name] = decodeURIComponent(pathnameSegments[i]!)
            } catch (error) {
                throw new HttpError(400, 'URL error')
            }
        } else if (patternSegments[i] !== pathnameSegments[i]) {
            return null
        }
    }

    return params
}
