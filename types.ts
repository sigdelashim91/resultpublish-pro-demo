export type Look = 'hills' | 'ink' | 'blue';

export interface Social { whatsapp?: string; facebook?: string; instagram?: string; youtube?: string; tiktok?: string; }

export interface DirectorySchool {
  directoryId: string;
  name: string;
  town: string;
  address: string;
  district: string;
  source: string;
  logoUrl?: string;
}

export type ResultType = 'PERCENT' | 'GPA' | 'CGPA';

export interface School {
  directoryId?: string;
  directoryOnly?: boolean;
  id: string;
  name: string;
  district: string;
  address: string;
  phone: string;
  email: string;
  tagline?: string;
  logoUrl?: string; // "/images/..." once saved, a data URL before that
  bgImageUrl?: string;
  themeColor: string;
  principalSignatureUrl?: string;
  stampUrl?: string;
  marksheetTemplate: 'CLASSIC' | 'MODERN' | 'FORMAL' | 'CUSTOM';
  customTemplateUrl?: string;
  resultType?: ResultType; // percentage when not chosen
  classes: string[];
  sections: Record<string, string[]>;
  optionalSubjects: Record<string, string[]>;
  examTypes: string[];
  examMarks?: Record<string, { full: number; pass: number }>; // full and pass marks of each exam
  // Only in the admin panel
  students?: number;
  lastUpload?: number;
  created?: number;
}

export interface StudentResult {
  id: string;
  schoolId: string;
  examType: string;
  name: string;
  roll: string;
  class: string;
  section?: string;
  dob: string;
  marks: Record<string, number | string>;
  fullMarks: number;
  passMarks: number;
  totalMarks: number;
  percentage: number;
  rank: number;
  classTotal: number;
  sectionRank?: number; // only when the student has a section
  sectionTotal?: number;
  status: 'PASS' | 'FAIL';
  uploadedAt: number;
}

export interface ExamSummary { schoolId: string; exam: string; students: number; passed: number; at: number; full?: number; pass?: number; }
export interface AuditLog { id: number; action: string; details: string; timestamp: number; type: 'success' | 'warning'; }
export interface Suggestion { id: number; message: string; timestamp: number; }
export interface AdminData { schools: School[]; exams: ExamSummary[]; logs: AuditLog[]; suggestions: Suggestion[]; }
