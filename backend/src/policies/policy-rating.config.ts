import { PolicyAddOn, PolicyRegistrationZone } from './policy.entity';

export type VehicleSegment = 'PRIVATE_CAR' | 'TWO_WHEELER' | 'COMMERCIAL';

export interface RangeFactor {
  min: number;
  max: number;
  factor: number;
}

export interface DepreciationBand {
  maxAge: number;
  depreciationRate: number;
}

export interface SegmentRating {
  fallbackShowroomPrice: number;
  odRate: number;
  thirdPartyPremiumAnnual: number;
  personalAccidentCoverAnnual: number;
  typeFactorByVehicleType: Record<string, number>;
  addOnRate: Record<PolicyAddOn, number>;
  deductibleDiscountPer1000: number;
  deductibleDiscountCap: number;
}

export interface PolicyRatingTable {
  market: string;
  currency: string;
  gstRate: number;
  idvValidation: {
    minRatio: number;
    maxRatio: number;
  };
  ncbAllowedSlabs: number[];
  zoneFactorByRegistrationZone: Record<PolicyRegistrationZone, number>;
  driverAgeFactors: RangeFactor[];
  vehicleAgeLoadings: Array<{ maxAge: number; factor: number }>;
  idvDepreciationBands: DepreciationBand[];
  tenureDiscountByYears: Record<number, number>;
  segmentByVehicleType: Record<string, VehicleSegment>;
  segmentRatings: Record<VehicleSegment, SegmentRating>;
}

export const INDIA_POLICY_RATING_TABLE: PolicyRatingTable = {
  market: 'INDIA',
  currency: 'INR',
  gstRate: 0.18,
  idvValidation: {
    minRatio: 0.8,
    maxRatio: 1.25,
  },
  ncbAllowedSlabs: [0, 20, 25, 35, 45, 50],
  zoneFactorByRegistrationZone: {
    [PolicyRegistrationZone.A]: 1.12,
    [PolicyRegistrationZone.B]: 1,
    [PolicyRegistrationZone.C]: 0.93,
  },
  driverAgeFactors: [
    { min: 18, max: 24, factor: 1.18 },
    { min: 25, max: 60, factor: 1 },
    { min: 61, max: 80, factor: 1.12 },
  ],
  vehicleAgeLoadings: [
    { maxAge: 2, factor: 1 },
    { maxAge: 5, factor: 1.11 },
    { maxAge: 10, factor: 1.27 },
    { maxAge: 100, factor: 1.43 },
  ],
  idvDepreciationBands: [
    { maxAge: 1, depreciationRate: 0.15 },
    { maxAge: 2, depreciationRate: 0.2 },
    { maxAge: 3, depreciationRate: 0.3 },
    { maxAge: 4, depreciationRate: 0.4 },
    { maxAge: 5, depreciationRate: 0.5 },
    { maxAge: 100, depreciationRate: 0.6 },
  ],
  tenureDiscountByYears: {
    1: 0,
    2: 0.02,
    3: 0.04,
  },
  segmentByVehicleType: {
    CAR: 'PRIVATE_CAR',
    SEDAN: 'PRIVATE_CAR',
    HATCHBACK: 'PRIVATE_CAR',
    SUV: 'PRIVATE_CAR',
    BIKE: 'TWO_WHEELER',
    MOTORCYCLE: 'TWO_WHEELER',
    SCOOTER: 'TWO_WHEELER',
    TRUCK: 'COMMERCIAL',
    BUS: 'COMMERCIAL',
    VAN: 'COMMERCIAL',
    PICKUP: 'COMMERCIAL',
  },
  segmentRatings: {
    PRIVATE_CAR: {
      fallbackShowroomPrice: 900000,
      odRate: 0.031,
      thirdPartyPremiumAnnual: 3200,
      personalAccidentCoverAnnual: 750,
      typeFactorByVehicleType: {
        CAR: 1,
        SEDAN: 1.03,
        HATCHBACK: 0.95,
        SUV: 1.15,
      },
      addOnRate: {
        [PolicyAddOn.ZERO_DEP]: 0.009,
        [PolicyAddOn.ENGINE_PROTECT]: 0.0035,
        [PolicyAddOn.ROAD_ASSIST]: 0.0015,
        [PolicyAddOn.CONSUMABLES]: 0.002,
        [PolicyAddOn.KEY_REPLACEMENT]: 0.001,
        [PolicyAddOn.RETURN_TO_INVOICE]: 0.006,
      },
      deductibleDiscountPer1000: 0.01,
      deductibleDiscountCap: 0.15,
    },
    TWO_WHEELER: {
      fallbackShowroomPrice: 150000,
      odRate: 0.018,
      thirdPartyPremiumAnnual: 1400,
      personalAccidentCoverAnnual: 350,
      typeFactorByVehicleType: {
        BIKE: 1,
        MOTORCYCLE: 1,
        SCOOTER: 0.96,
      },
      addOnRate: {
        [PolicyAddOn.ZERO_DEP]: 0.007,
        [PolicyAddOn.ENGINE_PROTECT]: 0.0025,
        [PolicyAddOn.ROAD_ASSIST]: 0.0012,
        [PolicyAddOn.CONSUMABLES]: 0.001,
        [PolicyAddOn.KEY_REPLACEMENT]: 0.0008,
        [PolicyAddOn.RETURN_TO_INVOICE]: 0.004,
      },
      deductibleDiscountPer1000: 0.008,
      deductibleDiscountCap: 0.1,
    },
    COMMERCIAL: {
      fallbackShowroomPrice: 2500000,
      odRate: 0.042,
      thirdPartyPremiumAnnual: 14000,
      personalAccidentCoverAnnual: 1200,
      typeFactorByVehicleType: {
        TRUCK: 1,
        BUS: 1.05,
        VAN: 0.92,
        PICKUP: 0.9,
      },
      addOnRate: {
        [PolicyAddOn.ZERO_DEP]: 0.012,
        [PolicyAddOn.ENGINE_PROTECT]: 0.005,
        [PolicyAddOn.ROAD_ASSIST]: 0.002,
        [PolicyAddOn.CONSUMABLES]: 0.0022,
        [PolicyAddOn.KEY_REPLACEMENT]: 0.0012,
        [PolicyAddOn.RETURN_TO_INVOICE]: 0.008,
      },
      deductibleDiscountPer1000: 0.012,
      deductibleDiscountCap: 0.2,
    },
  },
};

export function resolveVehicleSegment(
  normalizedVehicleType: string,
): VehicleSegment {
  return (
    INDIA_POLICY_RATING_TABLE.segmentByVehicleType[normalizedVehicleType] ??
    'PRIVATE_CAR'
  );
}
