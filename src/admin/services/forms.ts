import type { CollectionAdapter } from '../data/resource'
import type { Operation } from '../data/operation'
export type FieldType = 'SHORT_TEXT' | 'LONG_TEXT' | 'EMAIL' | 'PHONE' | 'NUMBER' | 'SELECT' | 'RADIO' | 'CHECKBOX' | 'DATE' | 'CONSENT'
export type FormPurpose = 'contact_inquiry' | 'event_registration' | 'session_attendance' | 'membership_interest' | 'volunteer_application' | 'project_submission' | 'research_contribution' | 'event_feedback' | 'newsletter_subscription' | 'general_institutional'
export type FormStatus = 'draft' | 'published' | 'closed' | 'archived'
export type FormAction = 'close' | 'reopen' | 'archive' | 'restore'
export interface FormCondition { fieldId: string; operator: 'equals' | 'includes'; value: string }
export interface FormFieldDefinition { id: string; type: FieldType; label: string; helpText?: string; required: boolean; visible: boolean; order: number; sectionId?: string; options?: readonly string[]; validation?: { minLength?: number; maxLength?: number; min?: number; max?: number }; condition?: FormCondition }
export interface FormSection { id: string; label: string; order: number }
/** Stored shape checked by public.validate_form_schema_json(). */
export interface FormSchema { version: number; sections: readonly FormSection[]; fields: readonly FormFieldDefinition[] }
export interface FormSettings { title: string; slug: string; purpose: FormPurpose; description: string; visibility: 'public' | 'unlisted'; duplicatePolicy: 'one_per_email' | 'allow_multiple'; /** Text, so an empty limit stays distinct from zero. */ maxSubmissions: string; opensAt: string; closesAt: string; retentionDays: string }
export interface StaffForm extends FormSettings { id: string; status: FormStatus; schema: FormSchema; revision: number; publishedVersion: number | null; versionPublishedAt: string | null; publishedSchema: FormSchema | null; privacyNotice: string | null; updatedAt: string; editable: boolean }
export interface FormDraft { id: string; /** Null creates the form. */ revision: number | null; settings: FormSettings; schema: FormSchema }
export interface FormService {
  readonly forms: CollectionAdapter<StaffForm>
  readonly saveDraft: Operation<FormDraft>
  readonly publish: Operation<{ id: string; revision: number; privacyNotice: string }>
  readonly setStatus: Operation<{ id: string; revision: number; action: FormAction }>
}
