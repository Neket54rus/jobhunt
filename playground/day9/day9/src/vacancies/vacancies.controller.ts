import {
    Body,
    Controller,
    Delete,
    Get,
    HttpCode,
    HttpStatus,
    Param,
    ParseIntPipe,
    Patch,
    Post,
} from '@nestjs/common'
import { VacanciesService } from './vacancies.service.js'
import { CreateVacancyDto } from './dto/create-vacancy.dto.js'
import { NonEmptyBodyPipe } from '../common/pipes/non-empty-body-pipe.pipe.js'
import { EditVacancyDto } from './dto/edit-vacancy.dto.js'

@Controller('vacancies')
export class VacanciesController {
    constructor(private readonly vacanciesService: VacanciesService) {}

    @Get()
    getVacancies() {
        return this.vacanciesService.getVacancies()
    }

    @Get(':id')
    getVacancyById(@Param('id', ParseIntPipe) id: number) {
        return this.vacanciesService.getVacancyById(id)
    }

    @Post()
    createVacancy(@Body() data: CreateVacancyDto) {
        return this.vacanciesService.createVacancy(data)
    }

    @Patch(':id')
    editVacancy(
        @Param('id', ParseIntPipe) id: number,
        @Body(NonEmptyBodyPipe) body: EditVacancyDto,
    ) {
        return this.vacanciesService.editVacancy(id, body)
    }

    @Delete(':id')
    @HttpCode(HttpStatus.NO_CONTENT)
    deleteVacancy(@Param('id', ParseIntPipe) id: number) {
        return this.vacanciesService.deleteVacancy(id)
    }
}
