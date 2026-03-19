import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import { VehiclesService } from './vehicles.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CreateVehicleDto } from './dto/create-vehicle.dto';
import { UpdateVehicleDto } from './dto/update-vehicle.dto';
import { RequestUser } from '../common/types/request-user';

@Controller('api/vehicles')
@UseGuards(JwtAuthGuard)
export class VehiclesController {
  constructor(private readonly vehiclesService: VehiclesService) {}

  @Post()
  async create(
    @Request() req: { user: RequestUser },
    @Body() dto: CreateVehicleDto,
  ) {
    return this.vehiclesService.create(req.user, dto);
  }

  @Get()
  async findAll(@Request() req: { user: RequestUser }) {
    return this.vehiclesService.findAllForUser(req.user);
  }

  @Get(':id')
  async findOne(
    @Request() req: { user: RequestUser },
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.vehiclesService.findOneForUser(req.user, id);
  }

  @Patch(':id')
  async update(
    @Request() req: { user: RequestUser },
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateVehicleDto,
  ) {
    return this.vehiclesService.updateForUser(req.user, id, dto);
  }
}
