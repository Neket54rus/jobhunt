import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common'

@Injectable()
export class NonEmptyBodyPipe implements PipeTransform {
    transform(value: Record<string, unknown>) {
        if (
            !value ||
            Object.values(value).every((v) => v === undefined || v === null)
        ) {
            throw new BadRequestException('At least one field must be provided')
        }
        return value
    }
}
