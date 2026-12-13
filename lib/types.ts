export type Service = { id:string; name:string; duration_minutes:number; price_try:number; active:boolean };
export type Settings = { opening_time:string; closing_time:string; closed_weekdays:number[]; business_name:string };
export type Appointment = { id:string; service_id:string; customer_name:string; customer_email:string; starts_at:string; ends_at:string; status:'confirmed'|'cancelled'; cancel_hash:string; created_at:string };
export type WaitEntry = { id:string; service_id:string; customer_name:string; customer_email:string; preferred_date:string; time_from:string; time_to:string; status:'waiting'|'matched'; created_at:string };
export type Offer = { id:string; waitlist_id:string; appointment_id:string; service_id:string; starts_at:string; ends_at:string; token:string; expires_at:string; status:'pending'|'accepted'|'expired'; created_at:string };
export type State = { services:Service[]; settings:Settings; appointments:Appointment[]; waitlist:WaitEntry[]; offers:Offer[] };
export type ApiInput = Record<string, unknown>;
