import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder } from 'typeorm';
import { Vehicle } from './vehicle.entity';
import { CreateVehicleDto } from './dto/create-vehicle.dto';
import { UpdateVehicleDto } from './dto/update-vehicle.dto';
import { RequestUser } from '../common/types/request-user';
import { User, UserRole } from '../users/user.entity';

@Injectable()
export class VehiclesService {
  constructor(
    @InjectRepository(Vehicle)
    private readonly vehiclesRepository: Repository<Vehicle>,
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
  ) {}

  async create(user: RequestUser, dto: CreateVehicleDto): Promise<Vehicle> {
    const vehicleNumber = this.normalizeVehicleNumber(dto.vehicleNumber);
    await this.ensureVehicleNumberAvailable(vehicleNumber);
    const userId = await this.resolveTargetUserId(user, dto.userId);

    const vehicle = this.vehiclesRepository.create({
      ...dto,
      vehicleNumber,
      userId,
    });
    return this.vehiclesRepository.save(vehicle);
  }

  async findAllForUser(user: RequestUser): Promise<Vehicle[]> {
    if ([UserRole.ADMIN, UserRole.STAFF].includes(user.role)) {
      return this.vehiclesRepository.find({
        relations: { user: true },
        order: { createdAt: 'DESC' },
      });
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

  async findOneByRegistrationForUser(
    user: RequestUser,
    registrationNumber: string,
  ): Promise<Vehicle> {
    const normalizedRegistrationNumber =
      this.normalizeVehicleNumber(registrationNumber);

    const vehicle = await this.buildVehicleNumberQuery(
      normalizedRegistrationNumber,
    ).getOne();

    if (!vehicle) {
      throw new NotFoundException('Vehicle not found for the registration number');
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
    const vehicleNumber = dto.vehicleNumber
      ? this.normalizeVehicleNumber(dto.vehicleNumber)
      : vehicle.vehicleNumber;

    if (vehicleNumber !== vehicle.vehicleNumber) {
      await this.ensureVehicleNumberAvailable(vehicleNumber, vehicle.id);
    }

    const patch: Partial<Vehicle> = {
      ...dto,
      vehicleNumber,
    };

    Object.assign(vehicle, patch);
    return this.vehiclesRepository.save(vehicle);
  }

  private async resolveTargetUserId(
    user: RequestUser,
    requestedUserId?: number,
  ): Promise<number> {
    if ([UserRole.ADMIN, UserRole.STAFF].includes(user.role) && requestedUserId) {
      const assignedUser = await this.usersRepository.findOne({
        where: { id: requestedUserId },
      });

      if (!assignedUser) {
        throw new NotFoundException('Assigned user not found');
      }

      return assignedUser.id;
    }

    if (requestedUserId && requestedUserId !== user.id) {
      throw new ForbiddenException('You cannot assign a vehicle to another user');
    }

    return user.id;
  }

  private normalizeVehicleNumber(vehicleNumber: string): string {
    return vehicleNumber.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  }

  private buildVehicleNumberQuery(
    normalizedVehicleNumber: string,
  ): SelectQueryBuilder<Vehicle> {
    return this.vehiclesRepository
      .createQueryBuilder('vehicle')
      .where(
        "REPLACE(REPLACE(UPPER(vehicle.vehicleNumber), ' ', ''), '-', '') = :vehicleNumber",
        {
          vehicleNumber: normalizedVehicleNumber,
        },
      );
  }

  private async ensureVehicleNumberAvailable(
    normalizedVehicleNumber: string,
    excludeId?: number,
  ): Promise<void> {
    const query = this.buildVehicleNumberQuery(normalizedVehicleNumber);

    if (excludeId) {
      query.andWhere('vehicle.id != :excludeId', { excludeId });
    }

    const existingVehicle = await query.getOne();
    if (existingVehicle) {
      throw new ConflictException('Vehicle number already exists');
    }
  }
}
