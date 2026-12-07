import { api } from '@/lib/axios/axiosInstance';
import type {
  BrickDelivery,
  BrickDeliveryStatus,
  CreateBrickDeliveryInput,
  RecordDeliveryPaymentInput,
  Vehicle,
  VehicleInput,
} from '../types/transport.types';

export const transportApi = {
  listVehicles: async (): Promise<Vehicle[]> => {
    const { data } = await api.get<Vehicle[]>('/transport');
    return data;
  },

  createVehicle: async (input: VehicleInput): Promise<Vehicle> => {
    const { data } = await api.post<Vehicle>('/transport', input);
    return data;
  },

  listBrickDeliveries: async (): Promise<BrickDelivery[]> => {
    const { data } = await api.get<BrickDelivery[]>('/transport/brick-deliveries');
    return data;
  },

  getBrickDeliveryById: async (deliveryId: string): Promise<BrickDelivery> => {
    const { data } = await api.get<BrickDelivery>(
      `/transport/brick-deliveries/${deliveryId}`
    );
    return data;
  },

  createBrickDelivery: async (
    input: CreateBrickDeliveryInput
  ): Promise<BrickDelivery> => {
    const { data } = await api.post<BrickDelivery>('/transport/brick-deliveries', input);
    return data;
  },

  recordDeliveryPayment: async (
    deliveryId: string,
    input: RecordDeliveryPaymentInput
  ): Promise<BrickDelivery> => {
    const { data } = await api.post<BrickDelivery>(
      `/transport/brick-deliveries/${deliveryId}/payments`,
      input
    );
    return data;
  },

  updateDeliveryStatus: async (
    deliveryId: string,
    status: BrickDeliveryStatus
  ): Promise<BrickDelivery> => {
    const { data } = await api.patch<BrickDelivery>(
      `/transport/brick-deliveries/${deliveryId}`,
      { status }
    );
    return data;
  },
};
