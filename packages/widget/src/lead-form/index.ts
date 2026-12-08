// The standalone lead form (embed#53). Wire shapes: `./wire.ts` (one file, the
// contract with vitrina-app's public form doors).

export { mountLeadForm } from './form';
export type { LeadFormDone, LeadFormHandle, MountLeadFormOptions } from './form';
export { parsePublicLeadForm } from './wire';
export type {
  LeadFormAnswers,
  LeadFormBrand,
  LeadFormContent,
  LeadFormLook,
  LeadFormQuestion,
  LeadFormQuestionType,
  LeadFormSubmission,
  LeadFormSubmitAnswer,
  LeadFormSubmitResult,
  LeadFormTouch,
  PublicLeadForm,
} from './wire';
