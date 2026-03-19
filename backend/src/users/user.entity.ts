import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
} from 'typeorm';

export enum UserRole {
    CUSTOMER = 'CUSTOMER',
    STAFF = 'STAFF',
    ADMIN = 'ADMIN',
}

export enum UserStatus {
    ACTIVE = 'ACTIVE',
    INACTIVE = 'INACTIVE',
}

@Entity('users')
export class User {
    @PrimaryGeneratedColumn()
    id: number;

    @Column()
    name: string;

    @Column({ unique: true })
    email: string;

    @Column()
    phone: string;

    @Column({ select: false })
    password: string;

    @Column({ type: 'text', nullable: true })
    address: string;

    @Column({ type: 'varchar', default: UserRole.CUSTOMER })
    role: UserRole;

    @Column({ type: 'varchar', default: UserStatus.ACTIVE })
    status: UserStatus;

    @Column({ type: 'int', name: 'failed_login_attempts', default: 0 })
    failedLoginAttempts: number;

    @Column({ type: 'datetime', name: 'lockout_until', nullable: true })
    lockoutUntil?: Date | null;

    @Column({ type: 'datetime', name: 'last_login_at', nullable: true })
    lastLoginAt?: Date | null;

    @Column({ type: 'datetime', name: 'password_changed_at', nullable: true })
    passwordChangedAt?: Date | null;

    @CreateDateColumn()
    createdAt: Date;

    @UpdateDateColumn()
    updatedAt: Date;
}
