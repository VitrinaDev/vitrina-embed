// Every customer-facing string of the lead form, in one place (Chilean
// neutral Spanish, «tú»). The fixed-field texts and the phone/consent errors
// match the template's clinic form (vitrina-template `ClinicLeadForm.tsx`,
// `lib/clinic/lead-form.ts`) word for word, so a visitor sees one voice.

export const COPY = {
  nameLabel: 'Nombre completo',
  namePlaceholder: 'Tu nombre',
  phoneLabel: 'Número de WhatsApp',
  phonePrefix: '+56',
  phonePlaceholder: '9 1234 5678',
  phoneHint: 'Si tu número no es de Chile, escríbelo con + y el código de tu país.',
  emailLabel: 'Correo',
  emailPlaceholder: 'tu@correo.cl',
  optional: ' (opcional)',
  multipleHint: 'Puedes elegir más de una.',
  dropdownPlaceholder: 'Elige una opción',
  yes: 'Sí',
  no: 'No',
  honeypotLabel: 'Sitio web',
  submit: 'Enviar',
  sending: 'Enviando…',
  retry: 'Intentar de nuevo',

  // Step-by-step mode (embed#55).
  back: 'Atrás',
  next: 'Siguiente',
  stepQuestion: (i: number, n: number) => `Pregunta ${i} de ${n}`,
  stepContact: 'Último paso: tus datos',

  errName: 'Escribe tu nombre.',
  errPhoneEmpty: 'Escribe tu número de WhatsApp.',
  errPhoneChile: 'Revisa tu número: son 9 dígitos y parte con 9.',
  errPhoneIntl: 'Revisa el número: escríbelo con + y el código de tu país.',
  errEmailRequired: 'Escribe tu correo.',
  errEmailInvalid: 'Revisa tu correo.',
  errText: 'Completa esta respuesta.',
  errNumberEmpty: 'Escribe un número.',
  errNumberInvalid: 'Escribe solo un número.',
  errNumberMin: (min: string) => `Escribe un número igual o mayor que ${min}.`,
  errNumberMax: (max: string) => `Escribe un número igual o menor que ${max}.`,
  errDateEmpty: 'Elige una fecha.',
  errDateInvalid: 'Revisa la fecha.',
  errChoice: 'Elige una opción.',
  errMultiple: 'Elige al menos una opción.',
  errConsent: 'Para enviar necesitamos tu autorización.',
  errServerField: 'Revisa esta respuesta.',

  statusOneBad: 'Revisa el campo marcado.',
  statusManyBad: (n: number) => `Revisa los ${n} campos marcados.`,
  statusServerBad: 'Revisa los campos marcados.',
  statusSending: 'Enviando tus datos.',
  statusSent: 'Listo, recibimos tus datos.',

  failTitle: 'No pudimos enviar tus datos.',
  failText: ' Tus respuestas siguen aquí: vuelve a intentarlo en un momento.',
  unavailable: 'Este formulario no está disponible en este momento.',
  successDefault: 'Listo, recibimos tus datos. Te contactaremos lo antes posible.',
} as const;
