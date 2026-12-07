export interface Vehicle {
  id: string;
  organization_id: string;
  registration_number: string;
  driver_name?: string | null;
  capacity_details?: string | null;
  created_at: string;
}

export interface VehicleInput {
  registration_number: string;
  driver_name?: string | null;
  capacity_details?: string | null;
}

export type TransportMode = 'OWN_TRACTOR' | 'CUSTOMER_VEHICLE';
export type BrickRateUnit = 'PER_1000' | 'PER_BRICK';
export type BrickDeliveryStatus = 'DISPATCHED' | 'DELIVERED' | 'CANCELLED';
export type DeliveryPaymentMode = 'CASH' | 'UPI' | 'BANK' | 'CHEQUE';

export interface BrickDelivery {
  id: string;
  organization_id: string;
  delivery_number: string;
  delivery_date: string;
  batch_id: string;
  batch_number: string;
  brick_type_name: string | null;
  transport_mode: TransportMode;
  vehicle_id: string | null;
  vehicle_registration: string | null;
  customer_vehicle_number: string | null;
  driver_name: string | null;
  driver_rate: number;
  customer_name: string;
  customer_phone: string | null;
  delivery_address: string;
  total_bricks: number;
  rate_unit: BrickRateUnit;
  decided_rate: number;
  decided_amount: number;
  advance_amount: number;
  received_amount: number;
  balance_amount: number;
  payment_mode: DeliveryPaymentMode | null;
  payment_reference: string | null;
  advance_payment_id: string | null;
  status: BrickDeliveryStatus;
  notes: string | null;
  created_by_name?: string | null;
  created_at: string;
}

export interface CreateBrickDeliveryInput {
  delivery_date: string;
  batch_id: string;
  transport_mode: TransportMode;
  vehicle_id?: string | null;
  customer_vehicle_number?: string | null;
  driver_name?: string | null;
  driver_rate?: number;
  customer_name: string;
  customer_phone?: string | null;
  delivery_address: string;
  total_bricks: number;
  rate_unit: BrickRateUnit;
  decided_rate: number;
  advance_amount: number;
  payment_mode?: DeliveryPaymentMode | null;
  payment_reference?: string | null;
  status?: 'DISPATCHED' | 'DELIVERED';
  notes?: string | null;
}

export interface RecordDeliveryPaymentInput {
  amount: number;
  payment_mode: DeliveryPaymentMode;
  payment_date: string;
  reference_number?: string | null;
  notes?: string | null;
}
