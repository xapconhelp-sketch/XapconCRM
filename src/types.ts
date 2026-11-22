export enum ViewType {
  DASHBOARD = "dashboard",
  INSURANCE_CLAIM = "insurance_claim",
  CLAIMS = "claims",
  RETAIL_CUSTOMER_PROFILE = "retail_customer_profile",
  PRODUCTION = "production",
  ANALYTICS = "analytics",
  ANALYTICS_SPECIALIZED_INSURANCE = "analytics_specialized_insurance",
  INSURANCE_DIRECTORY = "insurance_directory",
  CONTRACTOR_CASE_REPORTS = "contractor_case_reports",
  MEMBERSHIP_ACCESS = "membership_access",
  VALORES_INSURANCE = "valores_insurance",
  DOCUMENTS = "documents",
  TEAM = "team",
  SETTINGS = "settings"
}

export interface InsuranceContact {
  email?: string;
  phone?: string;
  department?: string;
  source?: "official" | "detected_from_claim" | "manual";
  notes?: string;
}

export interface InsuranceCompanyStats {
  id: string;
  name: string;
  aliases: string[];
  website?: string;
  portalUrl?: string;
  emails: string[];
  phones: string[];
  totalClaims: number;
  activeClaims: number;
  approvedClaims: number;
  finalizedClaims: number;
  deniedClaims: number;
  inDisputeClaims: number;
  adjusters: string[];
  claims: Lead[];
  customNotes?: string;
}

export interface KPI {
  title: string;
  value: string;
  trend?: string;
  trendDirection?: "up" | "down" | "neutral";
  subtitle: string;
  icon: string;
  theme?: "primary" | "secondary" | "error" | "warning" | "info";
  progress?: number;
}

export interface Lead {
  id: string;
  name: string;
  status: string;
  address?: string;
  phone: string;
  phone2?: string;
  email: string;
  email2?: string;
  propertyType: string;
  sqft: number;
  insuranceProvider: string;
  claimNumber: string;
  policyNumber?: string;
  damageType?: string;
  lossDate?: string;
  insurancePhone1?: string;
  insurancePhone2?: string;
  insuranceEmail1?: string;
  insuranceEmail2?: string;
  notes?: string;
  insuranceNotes?: string;
  adjusterName: string;
  assignedRep: string;
  assignedRepAvatar: string;
  createdAt: string;
  created_at?: string;
  timeline: TimelineEvent[];
  documents: DocumentItem[];
  tasks: TaskItem[];
  company?: string;
  organizationId?: string;
  is_insurance_claim?: boolean;
  estimate?: Estimate;
  adminActivity?: AdminClaimActivity;
  adminClaimRecords?: AdminClaimRecord[];
  adminHomeownerContacts?: AdminHomeownerContact[];
}

export interface AdminClaimActivity {
  lastInsuranceResponseAt: string;
  lastDocumentsSentAt: string;
  sentDocumentTypes: string[];
}

export interface AdminClaimRecord {
  id: string;
  type: "documents_sent" | "insurance_response" | "insurance_call";
  date: string;
  note: string;
  documentTypes: string[];
  createdAt: string;
}

export interface AdminHomeownerContact {
  id: string;
  contactedAt: string;
  channels: ("call" | "email" | "sms")[];
  note: string;
  createdAt: string;
}

export interface TimelineEvent {
  id: string;
  type: "status_change" | "photo_upload" | "call_log" | "note" | "system";
  author: string;
  authorAvatar?: string;
  title: string;
  content: string;
  timestamp: string;
  date?: string;
  duration?: string;
  photos?: string[];
  mentionedUserIds?: string[];
  fromStatus?: string;
  toStatus?: string;
}

export interface DocumentItem {
  id: string;
  name: string;
  size: string;
  category: "Reporte" | "Contrato" | "Foto" | "Seguro";
  url?: string;
  filePath?: string;
  storageBucket?: 'documents' | 'case-files';
}

export interface TaskItem {
  id: string;
  title: string;
  dueDate: string;
  status: "pending" | "completed";
  priority?: "high" | "medium" | "low";
  kind?: "task" | "inspection" | "adjuster_meeting" | "installation" | "visit_homeowner" | "reinspection";
  category?: "general" | "pending_document" | "visit_homeowner" | "call_homeowner" | "call_adjuster"
    | "prepare_supplement" | "prepare_estimate" | "itel_followup" | "panel_contract_followup"
    | "pending_coc" | "request_depreciation" | "send_upload_photos" | "other";
  scheduledTime?: string;
  assignedTo?: string;
  assignedToId?: string;
  createdAt?: string;
  createdById?: string;
  createdBy?: string;
}



export type EstimateTrade = "framing" | "roofing" | "siding" | "soffit" | "fascia" | "gutters"
  | "kitchen" | "bathroom" | "fencing" | "deck";

export interface EstimateItem {
  id: string;
  description: string;
  category: "material" | "labor" | "fee";
  qty: number;
  unit: string;
  unitPrice: number;
  total: number;
  warning?: string;
  trade?: EstimateTrade;
}

export type EstimateStatus = "Draft" | "Sent" | "Approved" | "Cancelled" | "NotAccepted";

export interface Estimate {
  id: string;
  leadId: string;
  clientName: string;
  address: string;
  clientPhone?: string;
  clientEmail?: string;
  status: EstimateStatus;
  trades?: EstimateTrade[];
  retailRevision?: string;
  retailDraft?: import("./lib/retailEstimateDraft").RetailEstimateDraft;
  projectCharges?: number;
  items: EstimateItem[];
  subtotalMaterials: number;
  subtotalLabor: number;
  subtotalFees: number;
  baseFee?: number;
  subtotalGross: number;
  taxRate: number; // e.g., 0.0825
  taxAmount: number;
  total: number;
  profitMargin?: number; // Private: only hydrated for superadmin.
  termsAndCommitment?: string;
  warrantyType?: string;
  warrantyTypes?: string[];
}

export interface TeamMember {
  id: string;
  name: string;
  role: string;
  roleCategory: "sales" | "pm" | "install" | "admin" | "staff" | "contractor";
  avatar: string;
  status: "Available" | "On Site (Busy)" | "Offline";
  activeLeads?: number;
  closeRate?: number;
  activeProjects?: number;
  sitesInspected?: number;
  crewMembersCount?: number;
  onTimeRate?: number;
  company?: string;
  companyInviteCode?: string;
  organizationId?: string;
  organizationIds?: string[];
  email?: string;
  phone?: string;
  companyEmail?: string;
  companyWebsite?: string;
  registrationNumber?: string;
  licenseNumber?: string;
}

export interface MaterialItem {
  id: string;
  description: string;
  category: 'material' | 'labor' | 'fee';
  unit: string;
  unitPrice: number;
  originalDescription?: string;
}


