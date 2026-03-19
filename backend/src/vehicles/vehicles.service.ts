import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Vehicle } from './vehicle.entity';
import { CreateVehicleDto } from './dto/create-vehicle.dto';
import { UpdateVehicleDto } from './dto/update-vehicle.dto';
import { RequestUser } from '../common/types/request-user';
import { UserRole } from '../users/user.entity';

@Injectable()
export class VehiclesService {
  constructor(
    @InjectRepository(Vehicle)
    private readonly vehiclesRepository: Repository<Vehicle>,
  ) {}

  async create(user: RequestUser, dto: CreateVehicleDto): Promise<Vehicle> {
    const vehicle = this.vehiclesRepository.create({
      ...dto,
      vehicleNumber: dto.vehicleNumber.toUpperCase(),
      userId: user.id,
    });
    return this.vehiclesRepository.save(vehicle);
  }

  async findAllForUser(user: RequestUser): Promise<Vehicle[]> {
    if ([UserRole.ADMIN, UserRole.STAFF].includes(user.role)) {
      return this.vehiclesRepository.find({ order: { createdAt: 'DESC' } });
    }

    return this.vehiclesRepository.find({
      where: { userId: user.id },
      order: { createdAt: 'DESC' },
    });
  }

  async findOneForUser(user: RequestUser, id: number): Promise<Vehicle> {
    const vehicle = await this.vehiclesRepository.findOne({ where: { id } });
    if (!vehicle) {
      throw new NotFoundException('Vehicle not found');
    }

    if (
      vehicle.userId !== user.id &&
      ![UserRole.ADMIN, UserRole.STAFF].includes(user.role)
    ) {
      throw new ForbiddenException('You cannot access this vehicle');
    }

    return vehicle;
  }

  async updateForUser(
    user: RequestUser,
    id: number,
    dto: UpdateVehicleDto,
  ): Promise<Vehicle> {
    const vehicle = await this.findOneForUser(user, id);

    const patch: Partial<Vehicle> = {
      ...dto,
      vehicleNumber: dto.vehicleNumber?.toUpperCase() ?? vehicle.vehicleNumber,
    };

    Object.assign(vehicle, patch);
    return this.vehiclesRepository.save(vehicle);
  }
}
