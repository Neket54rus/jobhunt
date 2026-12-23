import { Transform } from 'class-transformer'
import {
    IsNotEmpty,
    IsNumber,
    IsPositive,
    IsString,
    MaxLength,
} from 'class-validator'

export class CreateVacancyDto {
    @Transform(({ value }) =>
        typeof value === 'string' ? value.trim() : value,
    )
    @IsString()
    @IsNotEmpty({ message: 'Name is required' })
    @MaxLength(120)
    name: string

    @IsNumber()
    @IsPositive({ message: 'Salary must be positive' })
    salary: number
}
