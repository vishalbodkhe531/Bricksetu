'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { transportApi } from '../api/transport.api';
import type {
  BrickDelivery,
  BrickDeliveryStatus,
  CreateBrickDeliveryInput,
  RecordDeliveryPaymentInput,
  VehicleInput,
} from '../types/transport.types';

const normalizeOrgKey = (orgId?: string) => orgId || 'current';

const transportKeys = {
  all: ['transport'] as const,
  vehicles: (orgId?: string) =>
    ['transport', 'vehicles', normalizeOrgKey(orgId)] as const,
  brickDeliveries: (orgId?: string) =>
    ['transport', 'brick-deliveries', normalizeOrgKey(orgId)] as const,
  brickDeliveryDetail: (deliveryId: string) =>
    ['transport', 'brick-delivery', deliveryId] as const,
};

export function useVehicles(orgId?: string) {
  return useQuery({
    queryKey: transportKeys.vehicles(orgId),
    queryFn: () => transportApi.listVehicles(),
    staleTime: 5 * 60 * 1000,
  });
}

export function useCreateVehicle(orgId?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: VehicleInput) => transportApi.createVehicle(input),
    onSuccess: (created) => {
      qc.setQueryData<typeof created[]>(
        transportKeys.vehicles(orgId),
        (prev) => (prev ? [created, ...prev] : [created])
      );
      qc.invalidateQueries({
        queryKey: transportKeys.vehicles(orgId),
        refetchType: 'all',
      });
    },
  });
}

export function useBrickDeliveries(orgId?: string) {
  return useQuery({
    queryKey: transportKeys.brickDeliveries(orgId),
    queryFn: () => transportApi.listBrickDeliveries(),
    staleTime: 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });
}

export function useBrickDeliveryDetail(deliveryId: string) {
  return useQuery({
    queryKey: transportKeys.brickDeliveryDetail(deliveryId),
    queryFn: () => transportApi.getBrickDeliveryById(deliveryId),
    staleTime: 30 * 1000,
    enabled: !!deliveryId,
  });
}

export function useCreateBrickDelivery(orgId?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateBrickDeliveryInput) =>
      transportApi.createBrickDelivery(input),
    onSuccess: (created) => {
      qc.setQueryData<BrickDelivery[]>(
        transportKeys.brickDeliveries(orgId),
        (prev) =>
          prev
            ? [created, ...prev.filter((item) => item.id !== created.id)]
            : [created]
      );
      qc.invalidateQueries({
        queryKey: transportKeys.all,
        refetchType: 'all',
      });
      qc.invalidateQueries({ queryKey: ['payments'], refetchType: 'all' });
    },
  });
}

export function useRecordDeliveryPayment(orgId?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      deliveryId,
      input,
    }: {
      deliveryId: string;
      input: RecordDeliveryPaymentInput;
    }) => transportApi.recordDeliveryPayment(deliveryId, input),
    onSuccess: (updated) => {
      qc.setQueryData<BrickDelivery[]>(
        transportKeys.brickDeliveries(orgId),
        (prev) =>
          prev
            ? prev.map((item) => (item.id === updated.id ? updated : item))
            : [updated]
      );
      qc.setQueryData(transportKeys.brickDeliveryDetail(updated.id), updated);
      qc.invalidateQueries({
        queryKey: transportKeys.all,
        refetchType: 'all',
      });
      qc.invalidateQueries({ queryKey: ['payments'], refetchType: 'all' });
    },
  });
}

export function useUpdateDeliveryStatus(orgId?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      deliveryId,
      status,
    }: {
      deliveryId: string;
      status: BrickDeliveryStatus;
    }) => transportApi.updateDeliveryStatus(deliveryId, status),
    onSuccess: (updated) => {
      qc.setQueryData<BrickDelivery[]>(
        transportKeys.brickDeliveries(orgId),
        (prev) =>
          prev
            ? prev.map((item) => (item.id === updated.id ? updated : item))
            : [updated]
      );
      qc.setQueryData(transportKeys.brickDeliveryDetail(updated.id), updated);
      qc.invalidateQueries({
        queryKey: transportKeys.all,
        refetchType: 'all',
      });
    },
  });
}
