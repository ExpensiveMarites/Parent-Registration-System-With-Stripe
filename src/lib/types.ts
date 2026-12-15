export interface School {
  id: string
  name: string
  address?: string | null
}

export interface ClassDetails {
  id: string
  name: string
  description?: string | null
  price_cents: number
  currency: string
  school_id?: string
  start_date?: string | null
  end_date?: string | null
  day_of_week?: number | null
  start_time?: string | null
  end_time?: string | null
  status?: string | null
  schools?: School | null
}

export interface SessionDetails {
  id: string
  class_id: string
  session_date: string
  start_time: string
  end_time: string
  status: string
  original_session_date?: string | null
  original_start_time?: string | null
  original_end_time?: string | null
}

export interface CancellationRequest {
  id: string
  registration_id?: string
  reason?: string | null
  status: 'pending' | 'approved' | 'rejected'
  requested_at: string
  reviewed_at?: string | null
}

export interface Registration {
  id: string
  child_id: string
  class_id: string
  session_id: string
  order_id: string
  status: string
  refund_cents?: number | null
  refunded_at?: string | null
  classes?: ClassDetails | null
  sessions?: SessionDetails | null
  cancellation_requests?: CancellationRequest[]
}

export interface Child {
  id: string
  first_name: string
  last_name: string
  date_of_birth?: string
  registrations: Registration[]
}
