// Widget-chrome i18n. A flat es/en dictionary covering ONLY the widget's own
// copy (launcher label, panel title, composer, status banners) — NEVER message
// content, which is server data rendered verbatim. `es` is the default and the
// fallback (Chilean market), mirroring the app's custom t() convention: no
// external i18n lib, zero deps (MEMORY: es/en parity).

import type { WidgetLocale } from './types';

/** The set of chrome strings the UI needs. Keep in sync across locales. */
export interface WidgetStrings {
  launcherLabel: string;
  title: string;
  placeholder: string;
  send: string;
  close: string;
  welcome: string;
  offline: string;
  /** The realtime stream dropped and a backoff is running. */
  reconnecting: string;
  error: string;
  sending: string;
  poweredBy: string;
  /** Inline label on a message whose send failed. */
  notSent: string;
  /** Button that re-sends a failed message with its original client id. */
  retry: string;
  /** Suffix in the launcher's aria-label when replies are waiting. */
  unread: string;
  /** Screen-reader label for the typing indicator. Names nobody. */
  typing: string;
  /** Beside the dots when a reply is taking long (typingOnSend). Names nobody. */
  typingStill: string;
  /** Centered system line when a person takes over. Names nobody. */
  advisorJoined: string;
  /** Link on a vehicle card, when the listing has a URL. */
  viewVehicle: string;
  /** Link on a product / property / service / treatment card, and any other kind. */
  viewProduct: string;
  viewProperty: string;
  viewService: string;
  viewTreatment: string;
  viewItem: string;

  // --- Sidebar mode (embed#25). `{name}` / `{world}` are filled by the UI. ---
  sbAskAgent: string;
  sbChatWith: string;
  sbPreferWa: string;
  sbContinueWa: string;
  sbWaAria: string;
  sbAiDisclaimer: string;
  sbMinimize: string;
  sbDismissTeaser: string;
  sbAskPlaceholder: string;
  sbAiTag: string;
  sbDemoTag: string;
  sbDemoPill: string;
  sbDemoLabel: string;
  sbDemoLabelNamed: string;
  sbDemoFictional: string;
  sbDemoExit: string;
  sbDemoPlaceholder: string;
  sbDemoDisclaimer: string;
  sbDemoOn: string;
  sbDemoOff: string;
  /** The framing line shown before demo mode starts. `{world}` is the business. */
  sbDemoFrameAuto: string;
  sbDemoFrameClinic: string;
  sbDemoFrame: string;
  sbDemoPlaceholderClinic: string;
  /** Typed intent («quiero probar»): the widget asks before entering. */
  sbDemoAsk: string;
  sbDemoAskYes: string;
  sbDemoAskNo: string;
  /** Leaving because the visitor asked about the product itself. `{name}` is the assistant. */
  sbDemoLeaving: string;
  /** The exit line, always shown on leaving. */
  sbDemoExitLineAuto: string;
  sbDemoExitLineClinic: string;
  sbDemoExitLine: string;
  sbDemoResume: string;
  /** Leaving because the 12 messages or the 10 idle minutes ran out. */
  sbDemoLeftTurns: string;
  sbDemoLeftIdle: string;

  // --- Home / Help tabs (0.8.0) ---------------------------------------------
  // Only ever painted for a tenant who turned the tabs on. Every default here
  // is overridable per tenant except the tab labels themselves, which name the
  // widget's own navigation and stay in the chrome language.

  /** Home hero greeting. Overridden by `home.title`. */
  homeTitle: string;
  /** Line under the greeting. Overridden by `home.subtitle`. */
  homeSubtitle: string;
  /** Chat CTA card on Home. */
  homeChatTitle: string;
  homeChatSub: string;
  /** Sub-line of the booking card. Its TITLE is the tenant's bookingLabel. */
  homeBookSub: string;
  /** Label over the one-line preview of the last message. */
  recentConversation: string;
  /** Tab bar. */
  tabHome: string;
  tabMessages: string;
  tabHelp: string;
  /** Sticky escape hatch at the bottom of the Help tab. */
  helpCta: string;

  // --- Home quick actions (0.9.0) -------------------------------------------
  // Three cards on Home and the forms behind them. `ha` = home action, matching
  // the `.vtr-ha` overlay these strings are painted into.
  //
  // Tone is the booking flow's: es-CL, "tú", never "usted", and every line says
  // something the visitor can act on.

  /** The three cards. Title + sub, in the order they are painted. */
  homeBuyTitle: string;
  homeBuySub: string;
  homeSellTitle: string;
  homeSellSub: string;
  homeSearchTitle: string;
  homeSearchSub: string;

  /** The Home prompt cards (0.21.0): title + sub, and the visitor message a
   *  tap sends through the composer's own send path. */
  homePropertiesTitle: string;
  homePropertiesSub: string;
  homePropertiesMessage: string;
  homeVisitTitle: string;
  homeVisitSub: string;
  homeVisitMessage: string;
  homeListPropertyTitle: string;
  homeListPropertySub: string;
  homeListPropertyMessage: string;
  /** The store's two (0.22.0). */
  homeProductsTitle: string;
  homeProductsSub: string;
  homeProductsMessage: string;
  homeProductsLinkSub: string;
  homeOrderStatusTitle: string;
  homeOrderStatusSub: string;
  homeOrderStatusMessage: string;
  /** The inmobiliaria's three (0.24.0): proyectos, sala de ventas, post-venta. */
  homeProjectsTitle: string;
  homeProjectsSub: string;
  homeProjectsMessage: string;
  homeShowroomTitle: string;
  homeShowroomSub: string;
  homeShowroomMessage: string;
  homeAfterSalesTitle: string;
  homeAfterSalesSub: string;
  homeAfterSalesMessage: string;
  /** The composer's photo button, its staged tray, and the document card (0.24.0). */
  attachPhoto: string;
  removePhoto: string;
  photoTooLarge: string;
  fileDownload: string;
  fileOpen: string;
  /** Where a photo that no longer exists was. */
  photoGone: string;

  /** Overlay titles. Buy and sell reuse their card titles; search cannot — its
   *  card title is a question, which does not read as a header. */
  haSearchTitle: string;
  /** The four sell steps. Step 4 reuses `stepFormTitle` ("Tus datos"). */
  haSellCarTitle: string;
  haSellDetailsTitle: string;
  haSellPhotosTitle: string;
  haSellOkTitle: string;
  haSellOkNote: string;

  /** Shared consent pair. Same register as the booking one, different ask. */
  haConsentLabel: string;
  haPrivacyNote: string;

  /** Buy + search fields. */
  haBuyWanted: string;
  haBuyWantedPlaceholder: string;
  haSearchWanted: string;
  haSearchWantedPlaceholder: string;
  haBudget: string;
  haBudgetPlaceholder: string;
  haYear: string;
  haYearPlaceholder: string;
  haNotes: string;
  haNotesPlaceholder: string;

  /** Sell fields. */
  haPlate: string;
  haPlatePlaceholder: string;
  haMake: string;
  haMakePlaceholder: string;
  haModel: string;
  haModelPlaceholder: string;
  haCarYear: string;
  haKm: string;
  haKmPlaceholder: string;
  haVersion: string;
  haVersionPlaceholder: string;
  haPrice: string;
  haPricePlaceholder: string;
  haDeadline: string;
  haDeadline7d: string;
  haDeadline15d: string;
  haDeadline30d: string;
  haDeadlineQuote: string;
  haRegion: string;
  /** First option of both selects — a placeholder, never a silent default. */
  haSelectPlaceholder: string;
  /** Photos step: the ask, the picker's own words, and the promise that
   *  skipping costs nothing. */
  haPhotosLabel: string;
  haPhotosPick: string;
  haPhotosNote: string;
  /** Accessible name on the × next to a chosen file. */
  haPhotoRemove: string;

  /** The composed chat message for buy / search. Assembled line by line so the
   *  dealer's inbox reads the same sentence in either language. */
  haMsgBuy: string;
  haMsgBuyWanted: string;
  haMsgBudget: string;
  haMsgBudgetTbd: string;
  haMsgSearch: string;
  haMsgSearchCar: string;
  haMsgNotes: string;

  /** Refusals. One line each, and every one of them is retryable. */
  haErrPlate: string;
  haErrYear: string;
  haErrKm: string;
  haErrPrice: string;
  haErrContact: string;
  haErrPhotoTooLarge: string;
  haErrPhotoTooMany: string;
  haErrPhotos: string;
  haErrSend: string;
  haErrConsignment: string;

  // --- Booking (S15-21) -----------------------------------------------------
  // Tone: es-CL, "tú", never "usted". Copy states facts the visitor can act on;
  // no screen is ever empty and mute.

  /**
   * Chip over the composer that opens the booking overlay — the DEFAULT copy.
   * A tenant who sets `bookingLabel` replaces it verbatim, in which case this
   * string is never painted (see ui.ts). Every OTHER string in this block has to
   * still read correctly next to "Agendar demo" or "Reservar hora", which is why
   * the flow says "reserva"/"hora" and not "visita" anywhere below.
   */
  bookVisit: string;
  /** Second chip, present only when this browser holds a booking. */
  myVisits: string;
  /** Back arrow's accessible name inside the overlay. */
  back: string;
  /** Step counter — rendered as "<stepLabel> 2 <stepOf> 4". */
  stepLabel: string;
  stepOf: string;
  stepDateTitle: string;
  stepTimeTitle: string;
  stepFormTitle: string;
  stepSummaryTitle: string;
  stepDoneTitle: string;
  cancelTitle: string;
  cancelledTitle: string;
  /** Month navigation, accessible names only. */
  prevMonth: string;
  nextMonth: string;
  /** Counter under the grid: "4 <daysWithSlots>" / "1 <dayWithSlots>". */
  daysWithSlots: string;
  dayWithSlots: string;
  /** Empty month, rendered as "<monthEmpty> agosto". */
  monthEmpty: string;
  /** Shown only when the NEXT month is already known to have hours. */
  nextMonthHint: string;
  /** Horizon line, rendered as "<horizonNote> 15 de agosto." */
  horizonNote: string;
  loading: string;
  loadFailed: string;
  /** Low-tone escape hatch on an empty month → drops into the chat. */
  writeUsCta: string;
  writeUsDraft: string;
  /** A car whose visit the team arranges: no calendar, a contact path instead. */
  coordinateMessage: string;
  coordinateCta: string;
  coordinateDraft: string;
  coordinateDraftVehicle: string;
  /** The coordination line when the page gives the visitor nothing to click. */
  coordinateNoPath: string;
  /** The coordination line when the page's only path is WhatsApp / a phone. */
  coordinateMessageWhatsapp: string;
  coordinateMessagePhone: string;
  coordinateWhatsappCta: string;
  /** "{phone}" is the dealership's number. */
  coordinatePhoneCta: string;
  /** Low-tone escape hatch on "Mis reservas" → drops into the chat. */
  otherDeviceQ: string;
  otherDeviceDraft: string;
  noTimesForDay: string;
  /** Accessible name on a slot that is already taken (rendered dimmed). */
  slotTaken: string;
  fieldName: string;
  fieldNamePlaceholder: string;
  fieldPhone: string;
  fieldPhonePlaceholder: string;
  fieldEmail: string;
  fieldEmailPlaceholder: string;
  consentLabel: string;
  privacyNote: string;
  continueCta: string;
  summaryYourDetails: string;
  summaryVehicle: string;
  /** The trust line: this is the team's real calendar, not a lead form. */
  trustLine: string;
  confirmCta: string;
  confirming: string;
  /** Label above the A-<n> reference on the confirmation. */
  bookingCodeLabel: string;
  saveCodeNote: string;
  doneCta: string;
  upcoming: string;
  history: string;
  noVisits: string;
  cancelVisitCta: string;
  statusScheduled: string;
  statusCancelled: string;
  statusCompleted: string;
  cancelWarning: string;
  keepVisitCta: string;
  confirmCancelCta: string;
  cancelling: string;
  cancelledNote: string;
  bookAgainCta: string;
  /** Refusal copy, one line per machine-readable reason. */
  errSlotTaken: string;
  /** The API refused the hour (`blocked`): the day closed, or its hours changed, after the page read them. */
  errHourClosed: string;
  errVehicleTaken: string;
  errNotConfigured: string;
  errBookingGeneric: string;
  errVerification: string;

  // --- Clinic booking flow (vitrina-app#3707) -------------------------------
  // Only painted for a clinic with a live online-booking landing. The flow
  // speaks of "hora" and "servicio", never "visita" or "vehículo".
  /** Default chip copy for a clinic; a tenant label still wins. */
  clinicBookChip: string;
  stepServiceTitle: string;
  stepProfessionalTitle: string;
  /** The "whoever is free" option on the professional step. */
  anyProfessional: string;
  anyProfessionalHint: string;
  minutes: string;
  /** Rendered as "<depositLabel> $29.000". */
  depositLabel: string;
  noServices: string;
  clinicHorizonNote: string;
  fieldDocument: string;
  fieldDocumentPlaceholder: string;
  clinicConsentLabel: string;
  clinicPrivacyNote: string;
  summaryService: string;
  summaryProfessional: string;
  summaryPrice: string;
  summaryLocation: string;
  clinicTrustLine: string;
  clinicSaveCodeNote: string;
  /** Opens the tokenised page to confirm, move or cancel. */
  manageCta: string;
  depositDueTitle: string;
  /** Rendered as "<depositDueBy> lunes 12 de octubre, 10:00". */
  depositDueBy: string;
  depositNoAccounts: string;
  errServiceUnavailable: string;
  // --- Clinic widget: pay, resume, manage (embed#18) ---
  whatsappConsentLabel: string;
  whatsappConsentHint: string;
  draftResumed: string;
  draftSlotTaken: string;
  draftAlreadyBooked: string;
  draftLinkGone: string;
  payOnlineCta: string;
  payOnlineHint: string;
  orTransfer: string;
  statusPendingPayment: string;
  statusConfirmed: string;
  clinicHeldTitle: string;
  clinicCancelledTitle: string;
  clinicCodeNote: string;
  rescheduleCta: string;
  cancelBookingCta: string;
  rescheduleTitle: string;
  moveTitle: string;
  moveFrom: string;
  moveTo: string;
  moveNote: string;
  moveConfirmCta: string;
  moving: string;
  movedNote: string;
  noOtherTimes: string;
  errMoveFailed: string;
  errCancelFailed: string;
  paymentReceived: string;
}

export type StringKey = keyof WidgetStrings;

/**
 * Exported for the parity test, which asserts es and en carry the SAME key set
 * with no empty value. A booking screen half-translated into the visitor's
 * language is worse than one honestly in Spanish.
 */
export const STRINGS: Record<WidgetLocale, WidgetStrings> = {
  es: {
    launcherLabel: 'Abrir chat',
    title: 'Conversemos',
    placeholder: 'Escribe tu mensaje…',
    send: 'Enviar',
    close: 'Cerrar',
    welcome: 'Hola, ¿en qué te puedo ayudar?',
    offline: 'Sin conexión, reintentando…',
    reconnecting: 'Reconectando…',
    error: 'No se pudo enviar. Reintenta.',
    sending: 'Enviando…',
    poweredBy: 'Con tecnología de Vitrina',
    notSent: 'No se envió',
    retry: 'Reintentar',
    unread: 'mensajes sin leer',
    typing: 'Escribiendo una respuesta…',
    typingStill: 'Sigue escribiendo…',
    advisorJoined: 'Un asesor se unió a la conversación',
    viewVehicle: 'Ver el vehículo',
    viewProduct: 'Ver el producto',
    viewProperty: 'Ver la propiedad',
    viewService: 'Ver el servicio',
    viewTreatment: 'Ver el tratamiento',
    viewItem: 'Ver el detalle',
    sbAskAgent: 'Pregúntale a {name}',
    sbChatWith: 'Chatear con {name}',
    sbPreferWa: '¿Prefieres WhatsApp?',
    sbContinueWa: 'Sigue con {name} ahí',
    sbWaAria: 'Seguir en WhatsApp',
    sbAiDisclaimer: '{name} es una IA y puede equivocarse',
    sbMinimize: 'Minimizar',
    sbDismissTeaser: 'Cerrar mensaje',
    sbAskPlaceholder: 'Escribe tu pregunta…',
    sbAiTag: 'IA',
    sbDemoTag: 'Demo',
    sbDemoPill: 'Modo demo',
    sbDemoLabel: 'Asistente de un negocio ficticio',
    sbDemoLabelNamed: 'Asistente de {world}',
    sbDemoFictional: 'Negocio ficticio, datos de ejemplo',
    sbDemoExit: 'Salir del modo demo',
    sbDemoPlaceholder: 'Escribe como cliente…',
    sbDemoDisclaimer: 'Demo con datos ficticios: nada se agenda de verdad',
    sbDemoOn: 'Modo demo activado',
    sbDemoOff: 'Modo demo desactivado',
    sbDemoFrameAuto:
      'Voy a responder como el asistente de {world}, una automotora ficticia con autos de ejemplo. Escríbeme como si fueras un cliente. Para volver, toca «Salir del modo demo».',
    sbDemoFrameClinic:
      'Voy a responder como el asistente de {world}, una clínica ficticia. Escríbeme como si fueras un paciente. No escribas datos reales de salud. Para volver, toca «Salir del modo demo».',
    sbDemoFrame:
      'Voy a responder como el asistente de {world}, un negocio ficticio con datos de ejemplo. Escríbeme como si fueras un cliente. Para volver, toca «Salir del modo demo».',
    sbDemoPlaceholderClinic: 'Escribe como paciente…',
    sbDemoAsk: '¿Entro en modo demo? Respondo como el asistente de {world}, un negocio ficticio.',
    sbDemoAskYes: 'Sí, entrar al modo demo',
    sbDemoAskNo: 'No, seguir con {name}',
    sbDemoLeaving: 'Salgo del modo demo para responderte como {name}.',
    sbDemoExitLineAuto:
      'Volví a ser {name}. Eso que viste es lo que haría el asistente de tu negocio, con tus autos reales. ¿Te muestro cómo quedaría en una demo de 30 minutos?',
    sbDemoExitLineClinic:
      'Volví a ser {name}. Eso que viste es lo que haría el asistente de tu negocio, con tu agenda real. ¿Te muestro cómo quedaría en una demo de 30 minutos?',
    sbDemoExitLine:
      'Volví a ser {name}. Eso que viste es lo que haría el asistente de tu negocio, con tus datos reales. ¿Te muestro cómo quedaría en una demo de 30 minutos?',
    sbDemoResume: 'Seguir probando',
    sbDemoLeftTurns: 'Se acabaron los 12 mensajes del modo demo.',
    sbDemoLeftIdle: 'Salí del modo demo por inactividad.',

    homeTitle: '¡Hola! 👋',
    homeSubtitle: '¿Cómo te podemos ayudar?',
    homeChatTitle: 'Envíanos un mensaje',
    homeChatSub: 'Normalmente respondemos en unos minutos',
    homeBookSub: 'Elige día y hora en segundos',
    recentConversation: 'Conversación reciente',
    tabHome: 'Inicio',
    tabMessages: 'Mensajes',
    tabHelp: 'Ayuda',
    helpCta: '¿No encontraste lo que buscabas? Escríbenos',

    homeBuyTitle: 'Comprar un auto',
    homeBuySub: 'Cuéntanos qué estás buscando',
    homeSellTitle: 'Vender tu auto',
    homeSellSub: 'Te ayudamos a venderlo',
    homeSearchTitle: '¿No encuentras el auto que buscas?',
    homeSearchSub: '¡Lo buscamos por ti!',

    homePropertiesTitle: 'Ver propiedades',
    homePropertiesSub: 'Te muestro las que calzan con lo que buscas',
    homePropertiesMessage: 'Quiero ver propiedades',
    homeVisitTitle: 'Agendar una visita',
    homeVisitSub: 'Elige la propiedad y te ofrezco horarios',
    homeVisitMessage: 'Quiero agendar una visita',
    homeListPropertyTitle: 'Publicar mi propiedad',
    homeListPropertySub: 'Cuéntame de tu propiedad y te contactamos',
    homeListPropertyMessage: 'Quiero publicar mi propiedad',
    homeProductsTitle: 'Ver productos',
    homeProductsSub: 'Te muestro lo que tenemos, con precio y stock',
    homeProductsMessage: 'Quiero ver productos',
    homeProductsLinkSub: 'Mira el catálogo completo',
    homeOrderStatusTitle: 'Estado de mi pedido',
    homeOrderStatusSub: 'Te digo en qué va tu compra',
    homeOrderStatusMessage: '¿Cuál es el estado de mi pedido?',
    homeProjectsTitle: 'Ver proyectos',
    homeProjectsSub: 'Te muestro los proyectos y sus tipologías',
    homeProjectsMessage: 'Quiero ver los proyectos',
    homeShowroomTitle: 'Agendar visita a sala',
    homeShowroomSub: 'Elige el proyecto y te ofrezco horarios',
    homeShowroomMessage: 'Quiero agendar una visita a la sala de ventas',
    homeAfterSalesTitle: 'Post-venta',
    homeAfterSalesSub: 'Cuéntame qué pasó con tu unidad',
    homeAfterSalesMessage: 'Tengo una consulta de post-venta',
    attachPhoto: 'Adjuntar foto',
    removePhoto: 'Quitar foto',
    photoTooLarge: 'La foto es muy pesada. Prueba con otra.',
    fileDownload: 'Descargar',
    fileOpen: 'Abrir',
    photoGone: 'Esta foto ya no está disponible',

    haSearchTitle: 'Lo buscamos por ti',
    haSellCarTitle: 'Tu auto',
    haSellDetailsTitle: 'Detalles',
    haSellPhotosTitle: 'Fotos',
    haSellOkTitle: 'Datos recibidos',
    haSellOkNote: 'Recibimos los datos de tu auto — te contactaremos pronto.',

    haConsentLabel: 'Autorizo que me contacten por esta solicitud',
    haPrivacyNote: 'Usamos tus datos solo para responderte.',

    haBuyWanted: '¿Qué auto buscas?',
    haBuyWantedPlaceholder: 'Marca, modelo, año…',
    haSearchWanted: '¿Qué auto quieres que busquemos?',
    haSearchWantedPlaceholder: 'Marca y modelo',
    haBudget: 'Presupuesto (opcional)',
    haBudgetPlaceholder: 'Hasta $10.000.000',
    haYear: 'Año (opcional)',
    haYearPlaceholder: '2019',
    haNotes: 'Comentarios (opcional)',
    haNotesPlaceholder: '¿Algo más que debamos saber?',

    haPlate: 'Patente',
    haPlatePlaceholder: 'ABCD12',
    haMake: 'Marca',
    haMakePlaceholder: 'Toyota',
    haModel: 'Modelo',
    haModelPlaceholder: 'Yaris',
    haCarYear: 'Año',
    haKm: 'Kilómetros',
    haKmPlaceholder: '42.000',
    haVersion: 'Versión (opcional)',
    haVersionPlaceholder: 'XLI 1.5',
    haPrice: 'Precio esperado (opcional)',
    haPricePlaceholder: '$8.500.000',
    haDeadline: '¿Cuándo quieres venderlo?',
    haDeadline7d: 'Esta semana',
    haDeadline15d: 'En 15 días',
    haDeadline30d: 'Este mes',
    haDeadlineQuote: 'Solo cotizando',
    haRegion: 'Región',
    haSelectPlaceholder: 'Selecciona',
    haPhotosLabel: 'Agrega hasta 8 fotos (opcional)',
    haPhotosPick: 'Elegir fotos',
    haPhotosNote: 'También puedes enviarlas después por chat.',
    haPhotoRemove: 'Quitar foto',

    haMsgBuy: '🚗 Quiero comprar un auto',
    haMsgBuyWanted: 'Busco:',
    haMsgBudget: 'Presupuesto:',
    haMsgBudgetTbd: 'por definir',
    haMsgSearch: '🔎 Lo buscamos por ti',
    haMsgSearchCar: 'Auto:',
    haMsgNotes: 'Notas:',

    haErrPlate: 'Revisa la patente.',
    haErrYear: 'Revisa el año.',
    haErrKm: 'Revisa el kilometraje.',
    haErrPrice: 'Revisa el precio.',
    haErrContact: 'Déjanos un teléfono o un correo.',
    haErrPhotoTooLarge: 'Cada foto debe pesar menos de 10 MB.',
    haErrPhotoTooMany: 'Puedes enviar hasta 8 fotos.',
    haErrPhotos: 'No pudimos subir esas fotos. Prueba con imágenes JPG o PNG.',
    haErrSend: 'No pudimos enviar. Reintenta.',
    haErrConsignment: 'No pudimos enviar los datos. Reintenta.',

    bookVisit: 'Agendar visita',
    myVisits: 'Mis reservas',
    back: 'Volver',
    stepLabel: 'Paso',
    stepOf: 'de',
    stepDateTitle: 'Elige el día',
    stepTimeTitle: 'Elige la hora',
    stepFormTitle: 'Tus datos',
    stepSummaryTitle: 'Revisa y confirma',
    stepDoneTitle: 'Reserva confirmada',
    cancelTitle: 'Cancelar reserva',
    cancelledTitle: 'Reserva cancelada',
    prevMonth: 'Mes anterior',
    nextMonth: 'Mes siguiente',
    daysWithSlots: 'días con horas',
    dayWithSlots: 'día con horas',
    monthEmpty: 'No hay horas en',
    nextMonthHint: 'El próximo mes tiene horas disponibles.',
    horizonNote: 'El concesionario abre su agenda hasta el',
    loading: 'Cargando la agenda…',
    loadFailed: 'No pudimos cargar la agenda.',
    writeUsCta: 'Escríbenos y te avisamos apenas se abran horas',
    writeUsDraft: 'Hola, quiero reservar una hora. ¿Me avisan cuando haya disponibilidad?',
    coordinateMessage:
      'Coordinamos la visita contigo: déjanos tu nombre y teléfono y te confirmamos día y hora.',
    coordinateCta: 'Dejar mis datos en el chat',
    coordinateDraft: 'Hola, quiero coordinar una visita. Mi nombre y teléfono son: ',
    coordinateDraftVehicle:
      'Hola, quiero coordinar una visita para ver el {vehicle}. Mi nombre y teléfono son: ',
    coordinateNoPath: 'La visita a este auto se coordina directamente con la automotora.',
    coordinateMessageWhatsapp: 'Coordinamos la visita contigo: escríbenos por WhatsApp y te confirmamos día y hora.',
    coordinateMessagePhone: 'Coordinamos la visita contigo: llámanos y te confirmamos día y hora.',
    coordinateWhatsappCta: 'Escribir por WhatsApp',
    coordinatePhoneCta: 'Llamar al {phone}',
    otherDeviceQ: '¿Reservaste en otro dispositivo? Escríbenos por acá y lo vemos contigo',
    otherDeviceDraft: 'Hola, reservé una hora desde otro dispositivo y quiero verla.',
    noTimesForDay: 'No quedan horas ese día.',
    slotTaken: 'Hora tomada',
    fieldName: 'Nombre',
    fieldNamePlaceholder: 'Tu nombre y apellido',
    fieldPhone: 'Teléfono',
    fieldPhonePlaceholder: '+56 9 1234 5678',
    fieldEmail: 'Email (opcional)',
    fieldEmailPlaceholder: 'tu@correo.cl',
    consentLabel: 'Autorizo que me contacten para coordinar esta reserva',
    privacyNote: 'Usamos tus datos solo para coordinar la reserva.',
    continueCta: 'Continuar',
    summaryYourDetails: 'Tus datos',
    summaryVehicle: 'Vehículo',
    trustLine: 'Es la agenda real del equipo.',
    confirmCta: 'Confirmar reserva',
    confirming: 'Confirmando…',
    bookingCodeLabel: 'código de reserva',
    saveCodeNote: 'Guarda el código: te lo pedimos al llegar.',
    doneCta: 'Listo',
    upcoming: 'Próximas',
    history: 'Historial',
    noVisits: 'Todavía no tienes reservas agendadas.',
    cancelVisitCta: 'Cancelar reserva',
    statusScheduled: 'Agendada',
    statusCancelled: 'Cancelada',
    statusCompleted: 'Completada',
    cancelWarning: 'Es permanente. La hora se libera para otra persona.',
    keepVisitCta: 'Mantener la reserva',
    confirmCancelCta: 'Sí, cancelar',
    cancelling: 'Cancelando…',
    cancelledNote: 'Liberamos la hora.',
    bookAgainCta: 'Volver a agendar',
    errSlotTaken: 'Esa hora se acaba de tomar.',
    errHourClosed: 'Esa hora ya no está disponible. Elige otra.',
    errVehicleTaken: 'Ese auto ya está reservado a esa hora.',
    errNotConfigured: 'La agenda no está disponible ahora.',
    errBookingGeneric: 'No pudimos agendar. Reintenta.',
    errVerification:
      'No pudimos verificar tu solicitud. Completa la verificación y vuelve a intentar.',
    clinicBookChip: 'Reservar hora',
    stepServiceTitle: 'Elige un servicio',
    stepProfessionalTitle: 'Elige profesional',
    anyProfessional: 'Cualquier profesional',
    anyProfessionalHint: 'Te mostramos todas las horas disponibles.',
    minutes: 'min',
    depositLabel: 'Abono para reservar',
    noServices: 'Por ahora no hay servicios para reservar en línea.',
    clinicHorizonNote: 'La agenda está abierta hasta el',
    fieldDocument: 'RUT',
    fieldDocumentPlaceholder: '12.345.678-9',
    clinicConsentLabel: 'Acepto que usen mis datos para gestionar esta reserva',
    clinicPrivacyNote: 'Tus datos se usan solo para tu reserva.',
    summaryService: 'Servicio',
    summaryProfessional: 'Profesional',
    summaryPrice: 'Valor',
    summaryLocation: 'Lugar',
    clinicTrustLine: 'Es la agenda real de la clínica.',
    clinicSaveCodeNote: 'Desde el enlace puedes confirmar, cambiar o cancelar tu hora.',
    manageCta: 'Ver o cambiar mi hora',
    depositDueTitle: 'Para asegurar tu hora',
    depositDueBy: 'Paga el abono antes del',
    depositNoAccounts:
      'La clínica te va a indicar dónde transferir. No transfieras a ninguna cuenta que no te haya dado la clínica misma.',
    errServiceUnavailable: 'Ese servicio ya no se puede reservar en línea.',
    whatsappConsentLabel: 'Quiero recibir mensajes por WhatsApp sobre esta reserva',
    whatsappConsentHint: 'Si no alcanzas a terminarla, te enviamos un solo mensaje con el enlace para retomarla.',
    draftResumed: 'Retomamos tu reserva donde la dejaste.',
    draftSlotTaken: 'La hora que habías elegido ya no está disponible. Elige otra: tus datos quedan guardados.',
    draftAlreadyBooked: 'Esa reserva ya está hecha. Si quieres otra hora, puedes reservarla aquí.',
    draftLinkGone: 'Ese enlace para retomar tu reserva ya no está disponible, pero puedes reservar aquí.',
    payOnlineCta: 'Pagar con Mercado Pago',
    payOnlineHint: 'Tu hora queda confirmada apenas se apruebe el pago. Esta pantalla se actualiza sola.',
    orTransfer: 'O transfiere:',
    statusPendingPayment: 'Pendiente de pago',
    statusConfirmed: 'Confirmada',
    clinicHeldTitle: 'Hora reservada',
    clinicCancelledTitle: 'Hora cancelada',
    clinicCodeNote: 'Guarda el código por si necesitas hablar con la clínica.',
    rescheduleCta: 'Cambiar hora',
    cancelBookingCta: 'Cancelar hora',
    rescheduleTitle: 'Elige la hora nueva',
    moveTitle: 'Mover tu hora',
    moveFrom: 'Antes',
    moveTo: 'Ahora',
    moveNote: 'La hora anterior se libera para otra persona.',
    moveConfirmCta: 'Sí, mover mi hora',
    moving: 'Moviendo…',
    movedNote: 'Listo, movimos tu hora.',
    noOtherTimes: 'No hay otras horas disponibles para mover esta reserva.',
    errMoveFailed: 'No pudimos mover tu hora. Elige otra o escríbele a la clínica.',
    errCancelFailed: 'No pudimos cancelar tu hora. Escríbele a la clínica.',
    paymentReceived: 'Recibimos tu pago. Tu hora está confirmada.',
  },
  en: {
    launcherLabel: 'Open chat',
    title: "Let's chat",
    placeholder: 'Type your message…',
    send: 'Send',
    close: 'Close',
    welcome: 'Hi, how can I help?',
    offline: 'Offline, reconnecting…',
    reconnecting: 'Reconnecting…',
    error: 'Could not send. Retry.',
    sending: 'Sending…',
    poweredBy: 'Powered by Vitrina',
    notSent: 'Not sent',
    retry: 'Retry',
    unread: 'unread messages',
    typing: 'Typing a reply…',
    typingStill: 'Still typing…',
    advisorJoined: 'An advisor joined the conversation',
    viewVehicle: 'View the vehicle',
    viewProduct: 'View the product',
    viewProperty: 'View the property',
    viewService: 'View the service',
    viewTreatment: 'View the treatment',
    viewItem: 'View details',
    sbAskAgent: 'Ask {name}',
    sbChatWith: 'Chat with {name}',
    sbPreferWa: 'Prefer WhatsApp?',
    sbContinueWa: 'Continue with {name} there',
    sbWaAria: 'Continue on WhatsApp',
    sbAiDisclaimer: '{name} is an AI and can make mistakes',
    sbMinimize: 'Minimize',
    sbDismissTeaser: 'Dismiss message',
    sbAskPlaceholder: 'Type your question…',
    sbAiTag: 'AI',
    sbDemoTag: 'Demo',
    sbDemoPill: 'Demo mode',
    sbDemoLabel: 'Assistant of a fictional business',
    sbDemoLabelNamed: 'Assistant of {world}',
    sbDemoFictional: 'Fictional business, sample data',
    sbDemoExit: 'Leave demo mode',
    sbDemoPlaceholder: 'Write as a customer…',
    sbDemoDisclaimer: 'Demo with fictional data: nothing is really booked',
    sbDemoOn: 'Demo mode on',
    sbDemoOff: 'Demo mode off',
    sbDemoFrameAuto:
      "I'll answer as the assistant of {world}, a fictional car dealership with example cars. Write to me as if you were a customer. To go back, tap «Leave demo mode».",
    sbDemoFrameClinic:
      "I'll answer as the assistant of {world}, a fictional clinic. Write to me as if you were a patient. Do not write real health data. To go back, tap «Leave demo mode».",
    sbDemoFrame:
      "I'll answer as the assistant of {world}, a fictional business with sample data. Write to me as if you were a customer. To go back, tap «Leave demo mode».",
    sbDemoPlaceholderClinic: 'Write as a patient…',
    sbDemoAsk: 'Shall I start demo mode? I answer as the assistant of {world}, a fictional business.',
    sbDemoAskYes: 'Yes, start demo mode',
    sbDemoAskNo: 'No, stay with {name}',
    sbDemoLeaving: "I'm leaving demo mode to answer you as {name}.",
    sbDemoExitLineAuto:
      "I'm {name} again. What you saw is what your business's assistant would do, with your real cars. Shall I show you how it would look in a 30-minute demo?",
    sbDemoExitLineClinic:
      "I'm {name} again. What you saw is what your business's assistant would do, with your real schedule. Shall I show you how it would look in a 30-minute demo?",
    sbDemoExitLine:
      "I'm {name} again. What you saw is what your business's assistant would do, with your real data. Shall I show you how it would look in a 30-minute demo?",
    sbDemoResume: 'Keep trying',
    sbDemoLeftTurns: 'The 12 demo-mode messages are used up.',
    sbDemoLeftIdle: 'I left demo mode because of inactivity.',

    homeTitle: 'Hi there 👋',
    homeSubtitle: 'How can we help?',
    homeChatTitle: 'Send us a message',
    homeChatSub: 'We typically reply in a few minutes',
    homeBookSub: 'Pick a day and time in seconds',
    recentConversation: 'Recent conversation',
    tabHome: 'Home',
    tabMessages: 'Messages',
    tabHelp: 'Help',
    helpCta: "Didn't find what you were looking for? Write to us",

    homeBuyTitle: 'Buy a car',
    homeBuySub: "Tell us what you're looking for",
    homeSellTitle: 'Sell your car',
    homeSellSub: "We'll help you sell it",
    homeSearchTitle: "Can't find the car you want?",
    homeSearchSub: "We'll find it for you!",

    homePropertiesTitle: 'See properties',
    homePropertiesSub: "I'll show you the ones that fit what you're looking for",
    homePropertiesMessage: "I'd like to see properties",
    homeVisitTitle: 'Book a visit',
    homeVisitSub: "Pick the property and I'll offer you times",
    homeVisitMessage: "I'd like to book a visit",
    homeListPropertyTitle: 'List my property',
    homeListPropertySub: "Tell me about your property and we'll get in touch",
    homeListPropertyMessage: "I'd like to list my property",
    homeProductsTitle: 'See products',
    homeProductsSub: "I'll show you what we have, with price and stock",
    homeProductsMessage: "I'd like to see products",
    homeProductsLinkSub: 'Browse the full catalog',
    homeOrderStatusTitle: 'My order status',
    homeOrderStatusSub: "I'll tell you where your purchase is",
    homeOrderStatusMessage: "What's the status of my order?",
    homeProjectsTitle: 'See developments',
    homeProjectsSub: 'I show you the developments and their unit types',
    homeProjectsMessage: "I'd like to see the developments",
    homeShowroomTitle: 'Book a showroom visit',
    homeShowroomSub: "Pick the development and I'll offer you times",
    homeShowroomMessage: "I'd like to book a visit to the sales showroom",
    homeAfterSalesTitle: 'After-sales',
    homeAfterSalesSub: 'Tell me what happened with your unit',
    homeAfterSalesMessage: 'I have an after-sales question',
    attachPhoto: 'Attach a photo',
    removePhoto: 'Remove photo',
    photoTooLarge: 'That photo is too large. Try another one.',
    fileDownload: 'Download',
    fileOpen: 'Open',
    photoGone: 'This photo is no longer available',

    haSearchTitle: "We'll find it for you",
    haSellCarTitle: 'Your car',
    haSellDetailsTitle: 'Details',
    haSellPhotosTitle: 'Photos',
    haSellOkTitle: 'Details received',
    haSellOkNote: "We got your car's details — we will contact you soon.",

    haConsentLabel: 'I agree to be contacted about this request',
    haPrivacyNote: 'We use your details only to reply to you.',

    haBuyWanted: 'What car are you looking for?',
    haBuyWantedPlaceholder: 'Make, model, year…',
    haSearchWanted: 'What car should we find for you?',
    haSearchWantedPlaceholder: 'Make and model',
    haBudget: 'Budget (optional)',
    haBudgetPlaceholder: 'Up to $10,000,000',
    haYear: 'Year (optional)',
    haYearPlaceholder: '2019',
    haNotes: 'Comments (optional)',
    haNotesPlaceholder: 'Anything else we should know?',

    haPlate: 'Licence plate',
    haPlatePlaceholder: 'ABCD12',
    haMake: 'Make',
    haMakePlaceholder: 'Toyota',
    haModel: 'Model',
    haModelPlaceholder: 'Yaris',
    haCarYear: 'Year',
    haKm: 'Kilometres',
    haKmPlaceholder: '42,000',
    haVersion: 'Trim (optional)',
    haVersionPlaceholder: 'XLI 1.5',
    haPrice: 'Asking price (optional)',
    haPricePlaceholder: '$8,500,000',
    haDeadline: 'When do you want to sell it?',
    haDeadline7d: 'This week',
    haDeadline15d: 'In 15 days',
    haDeadline30d: 'This month',
    haDeadlineQuote: 'Just getting a quote',
    haRegion: 'Region',
    haSelectPlaceholder: 'Select',
    haPhotosLabel: 'Add up to 8 photos (optional)',
    haPhotosPick: 'Choose photos',
    haPhotosNote: 'You can also send them later by chat.',
    haPhotoRemove: 'Remove photo',

    haMsgBuy: '🚗 I want to buy a car',
    haMsgBuyWanted: 'Looking for:',
    haMsgBudget: 'Budget:',
    haMsgBudgetTbd: 'to be defined',
    haMsgSearch: '🔎 Find it for me',
    haMsgSearchCar: 'Car:',
    haMsgNotes: 'Notes:',

    haErrPlate: 'Check the licence plate.',
    haErrYear: 'Check the year.',
    haErrKm: 'Check the mileage.',
    haErrPrice: 'Check the price.',
    haErrContact: 'Leave us a phone number or an email.',
    haErrPhotoTooLarge: 'Each photo must be under 10 MB.',
    haErrPhotoTooMany: 'You can send up to 8 photos.',
    haErrPhotos: 'We could not upload those photos. Try JPG or PNG images.',
    haErrSend: 'We could not send it. Retry.',
    haErrConsignment: 'We could not send the details. Retry.',

    bookVisit: 'Book a visit',
    myVisits: 'My bookings',
    back: 'Back',
    stepLabel: 'Step',
    stepOf: 'of',
    stepDateTitle: 'Pick a day',
    stepTimeTitle: 'Pick a time',
    stepFormTitle: 'Your details',
    stepSummaryTitle: 'Review and confirm',
    stepDoneTitle: 'Booking confirmed',
    cancelTitle: 'Cancel booking',
    cancelledTitle: 'Booking cancelled',
    prevMonth: 'Previous month',
    nextMonth: 'Next month',
    daysWithSlots: 'days with times',
    dayWithSlots: 'day with times',
    monthEmpty: 'No times in',
    nextMonthHint: 'Next month has times available.',
    horizonNote: 'This dealership opens its calendar through',
    loading: 'Loading the calendar…',
    loadFailed: 'We could not load the calendar.',
    writeUsCta: 'Message us and we will tell you as soon as times open up',
    writeUsDraft: 'Hi, I want to book a time. Can you let me know when times open up?',
    coordinateMessage:
      'We will arrange the visit with you: leave us your name and phone number and we will confirm the day and time.',
    coordinateCta: 'Leave my details in the chat',
    coordinateDraft: 'Hi, I want to arrange a visit. My name and phone number are: ',
    coordinateDraftVehicle:
      'Hi, I want to arrange a visit to see the {vehicle}. My name and phone number are: ',
    coordinateNoPath: 'The visit to this car is arranged directly with the dealership.',
    coordinateMessageWhatsapp: 'We will arrange the visit with you: message us on WhatsApp and we will confirm the day and time.',
    coordinateMessagePhone: 'We will arrange the visit with you: call us and we will confirm the day and time.',
    coordinateWhatsappCta: 'Message us on WhatsApp',
    coordinatePhoneCta: 'Call {phone}',
    otherDeviceQ: 'Booked on another device? Message us here and we will sort it out with you',
    otherDeviceDraft: 'Hi, I booked a time from another device and I want to see it.',
    noTimesForDay: 'No times left that day.',
    slotTaken: 'Taken',
    fieldName: 'Name',
    fieldNamePlaceholder: 'Your full name',
    fieldPhone: 'Phone',
    fieldPhonePlaceholder: '+56 9 1234 5678',
    fieldEmail: 'Email (optional)',
    fieldEmailPlaceholder: 'you@email.com',
    consentLabel: 'I agree to be contacted to arrange this booking',
    privacyNote: 'We use your details only to arrange the booking.',
    continueCta: 'Continue',
    summaryYourDetails: 'Your details',
    summaryVehicle: 'Vehicle',
    trustLine: "This is the team's real calendar.",
    confirmCta: 'Confirm booking',
    confirming: 'Confirming…',
    bookingCodeLabel: 'booking code',
    saveCodeNote: 'Save the code: we will ask for it when you arrive.',
    doneCta: 'Done',
    upcoming: 'Upcoming',
    history: 'History',
    noVisits: 'You have no bookings yet.',
    cancelVisitCta: 'Cancel booking',
    statusScheduled: 'Scheduled',
    statusCancelled: 'Cancelled',
    statusCompleted: 'Completed',
    cancelWarning: 'This is permanent. The time is released for someone else.',
    keepVisitCta: 'Keep the booking',
    confirmCancelCta: 'Yes, cancel',
    cancelling: 'Cancelling…',
    cancelledNote: 'We released the time.',
    bookAgainCta: 'Book again',
    errSlotTaken: 'That time was just taken.',
    errHourClosed: 'That time is no longer available. Pick another.',
    errVehicleTaken: 'That car is already booked at that time.',
    errNotConfigured: 'The calendar is not available right now.',
    errBookingGeneric: 'We could not book. Retry.',
    errVerification:
      'We could not verify your request. Complete the check and try again.',
    clinicBookChip: 'Book an appointment',
    stepServiceTitle: 'Choose a service',
    stepProfessionalTitle: 'Choose a professional',
    anyProfessional: 'Any professional',
    anyProfessionalHint: 'We show you every available time.',
    minutes: 'min',
    depositLabel: 'Deposit to book',
    noServices: 'There are no services to book online right now.',
    clinicHorizonNote: 'The calendar is open until',
    fieldDocument: 'ID number',
    fieldDocumentPlaceholder: '12.345.678-9',
    clinicConsentLabel: 'I agree to my details being used to manage this booking',
    clinicPrivacyNote: 'Your details are used only for your booking.',
    summaryService: 'Service',
    summaryProfessional: 'Professional',
    summaryPrice: 'Price',
    summaryLocation: 'Location',
    clinicTrustLine: "This is the clinic's real calendar.",
    clinicSaveCodeNote: 'From the link you can confirm, change or cancel your appointment.',
    manageCta: 'View or change my appointment',
    depositDueTitle: 'To secure your appointment',
    depositDueBy: 'Pay the deposit before',
    depositNoAccounts:
      'The clinic will tell you where to transfer. Do not transfer to any account the clinic itself has not given you.',
    errServiceUnavailable: 'That service can no longer be booked online.',
    whatsappConsentLabel: 'I want to receive WhatsApp messages about this booking',
    whatsappConsentHint: "If you don't get to finish it, we'll send you a single message with the link to pick it up again.",
    draftResumed: 'We picked your booking up where you left it.',
    draftSlotTaken: 'The time you had chosen is no longer available. Choose another one: your details are saved.',
    draftAlreadyBooked: 'That booking is already done. If you want another time, you can book it here.',
    draftLinkGone: 'That link to resume your booking is no longer available, but you can book here.',
    payOnlineCta: 'Pay with Mercado Pago',
    payOnlineHint: 'Your appointment is confirmed as soon as the payment is approved. This screen updates by itself.',
    orTransfer: 'Or transfer:',
    statusPendingPayment: 'Payment pending',
    statusConfirmed: 'Confirmed',
    clinicHeldTitle: 'Appointment held',
    clinicCancelledTitle: 'Appointment cancelled',
    clinicCodeNote: 'Keep the code in case you need to talk to the clinic.',
    rescheduleCta: 'Change time',
    cancelBookingCta: 'Cancel appointment',
    rescheduleTitle: 'Choose the new time',
    moveTitle: 'Move your appointment',
    moveFrom: 'Before',
    moveTo: 'Now',
    moveNote: 'The previous time is released for someone else.',
    moveConfirmCta: 'Yes, move my appointment',
    moving: 'Moving…',
    movedNote: 'Done, we moved your appointment.',
    noOtherTimes: 'There are no other times available to move this booking to.',
    errMoveFailed: 'We could not move your appointment. Pick another time or write to the clinic.',
    errCancelFailed: 'We could not cancel your appointment. Write to the clinic.',
    paymentReceived: 'We received your payment. Your appointment is confirmed.',
  },
};

/** Translator: table lookup with an es fallback, then the key itself. */
export type Translate = (key: StringKey) => string;

/**
 * Build a translator for `locale`. Unknown locales fall back to `es`; a missing
 * key falls back to the `es` value, then the raw key — never returns undefined.
 */
export function makeT(locale: WidgetLocale): Translate {
  const table = STRINGS[locale] ?? STRINGS.es;
  return (key: StringKey): string => table[key] ?? STRINGS.es[key] ?? key;
}

// --- Inline booking (0.32.0) -------------------------------------------------
//
// The copy of the inline booking embed (`booking.global.js`, `mountBooking`):
// the scheduler drawn inside a car's page. It lives in its OWN table, apart from
// WidgetStrings, for two reasons. The chat never reads these, so a bundler
// drops them from the chat scripts (they cost a dealer's chat nothing); and the
// chat's booking copy is deliberately neutral ("reserva"), because its chip may
// say anything, while a block on a car's page is always about a visit.
//
// The inline view still reads the shared keys where the words are the same
// (field labels, the consent line, the refusal messages), through `makeT`.
// `{vehicle}`, `{day}`, `{time}`, `{n}` are filled by the view.
export interface InlineBookingStrings {
  /** The block's accessible name. */
  regionLabel: string;
  introVehicle: string;
  intro: string;
  /** The first tile's weekday line. */
  today: string;
  /** Appended to a closed day's accessible name. */
  dayClosed: string;
  /** The hour group's accessible name: "Horas del {day}". */
  hoursFor: string;
  /** Read out when the hour list changes. */
  hoursAnnounceOne: string;
  hoursAnnounceMany: string;
  noHoursDay: string;
  emptyTitle: string;
  emptyBody: string;
  notConfiguredTitle: string;
  notConfiguredBody: string;
  loadFailedTitle: string;
  loadFailedBody: string;
  /** The chat hand-off under a dead end; hidden without a chat on the page. */
  writeUsCta: string;
  writeUsDraft: string;
  writeUsDraftVehicle: string;
  otherDeviceQ: string;
  otherDeviceDraft: string;
  /** "{day} a las {time}". */
  whenAt: string;
  /** Lead of the form: "Tu visita: {when}". */
  yourVisit: string;
  errName: string;
  errPhone: string;
  errEmail: string;
  errConsent: string;
  summaryWhen: string;
  confirmCta: string;
  /** Read out while the booking is being sent. */
  confirmingAnnounce: string;
  doneTitle: string;
  doneBody: string;
  codeLabel: string;
  cancelVisitCta: string;
  bookAnotherCta: string;
  myVisits: string;
  backToAgenda: string;
  noVisits: string;
  cancelTitle: string;
  keepVisitCta: string;
  cancelledTitle: string;
}
export type InlineBookingKey = keyof InlineBookingStrings;

export const INLINE_BOOKING_STRINGS: Record<WidgetLocale, InlineBookingStrings> = {
  es: {
    regionLabel: 'Agendar visita',
    introVehicle: 'Elige el día y la hora que te acomoden para ver el {vehicle} en persona.',
    intro: 'Elige el día y la hora que te acomoden para visitarnos.',
    today: 'Hoy',
    dayClosed: 'sin horas disponibles',
    hoursFor: 'Horas del {day}',
    hoursAnnounceOne: '1 hora disponible el {day}.',
    hoursAnnounceMany: '{n} horas disponibles el {day}.',
    noHoursDay: 'No quedan horas este día. Elige otro.',
    emptyTitle: 'No quedan horas disponibles',
    emptyBody: 'Por ahora no tenemos horas libres en los próximos días.',
    notConfiguredTitle: 'La agenda todavía no está disponible',
    notConfiguredBody: 'Estamos preparando nuestros horarios de visita.',
    loadFailedTitle: 'No pudimos cargar la agenda',
    loadFailedBody: 'Revisa tu conexión y vuelve a intentarlo.',
    writeUsCta: 'Escríbenos y coordinamos tu visita',
    writeUsDraft: 'Hola, quiero agendar una visita. ¿Me avisan cuando tengan horas disponibles?',
    writeUsDraftVehicle:
      'Hola, quiero agendar una visita para ver el {vehicle}. ¿Me avisan cuando tengan horas disponibles?',
    otherDeviceQ: '¿Agendaste desde otro dispositivo? Escríbenos y lo vemos contigo',
    otherDeviceDraft: 'Hola, agendé una visita desde otro dispositivo y quiero revisarla.',
    whenAt: '{day} a las {time}',
    yourVisit: 'Tu visita: {when}',
    errName: 'Escribe tu nombre.',
    errPhone: 'Escribe tu teléfono de contacto.',
    errEmail: 'Revisa el email, parece incompleto.',
    errConsent: 'Marca la casilla para que podamos coordinar tu visita.',
    summaryWhen: 'Día y hora',
    confirmCta: 'Confirmar visita',
    confirmingAnnounce: 'Confirmando tu visita.',
    doneTitle: 'Visita confirmada',
    doneBody: 'Te esperamos. Si necesitamos coordinar algo antes, te contactamos.',
    codeLabel: 'Código',
    cancelVisitCta: 'Cancelar visita',
    bookAnotherCta: 'Agendar otra',
    myVisits: 'Mis visitas',
    backToAgenda: 'Volver a la agenda',
    noVisits: 'Todavía no tienes visitas agendadas.',
    cancelTitle: '¿Cancelar esta visita?',
    keepVisitCta: 'Mantener la visita',
    cancelledTitle: 'Visita cancelada',
  },
  en: {
    regionLabel: 'Book a visit',
    introVehicle: 'Pick the day and time that suit you to see the {vehicle} in person.',
    intro: 'Pick the day and time that suit you to visit us.',
    today: 'Today',
    dayClosed: 'no times available',
    hoursFor: 'Times on {day}',
    hoursAnnounceOne: '1 time available on {day}.',
    hoursAnnounceMany: '{n} times available on {day}.',
    noHoursDay: 'No times left this day. Pick another.',
    emptyTitle: 'No times available',
    emptyBody: 'We have no free times in the coming days for now.',
    notConfiguredTitle: 'The calendar is not available yet',
    notConfiguredBody: 'We are setting up our visiting hours.',
    loadFailedTitle: 'We could not load the calendar',
    loadFailedBody: 'Check your connection and try again.',
    writeUsCta: 'Message us and we will arrange your visit',
    writeUsDraft: 'Hi, I want to book a visit. Can you let me know when you have times available?',
    writeUsDraftVehicle:
      'Hi, I want to book a visit to see the {vehicle}. Can you let me know when you have times available?',
    otherDeviceQ: 'Booked from another device? Message us and we will sort it out with you',
    otherDeviceDraft: 'Hi, I booked a visit from another device and I want to check it.',
    whenAt: '{day} at {time}',
    yourVisit: 'Your visit: {when}',
    errName: 'Enter your name.',
    errPhone: 'Enter your contact phone number.',
    errEmail: 'Check the email, it looks incomplete.',
    errConsent: 'Tick the box so we can arrange your visit.',
    summaryWhen: 'Day and time',
    confirmCta: 'Confirm visit',
    confirmingAnnounce: 'Confirming your visit.',
    doneTitle: 'Visit confirmed',
    doneBody: 'We look forward to seeing you. If we need to arrange anything first, we will contact you.',
    codeLabel: 'Code',
    cancelVisitCta: 'Cancel visit',
    bookAnotherCta: 'Book another',
    myVisits: 'My visits',
    backToAgenda: 'Back to the calendar',
    noVisits: 'You have no visits booked yet.',
    cancelTitle: 'Cancel this visit?',
    keepVisitCta: 'Keep the visit',
    cancelledTitle: 'Visit cancelled',
  },
};

export type InlineTranslate = (key: InlineBookingKey, vars?: Record<string, string | number>) => string;

/** Translator for the inline booking copy, with `{name}` placeholders filled. */
export function makeInlineT(locale: WidgetLocale): InlineTranslate {
  const table = INLINE_BOOKING_STRINGS[locale] ?? INLINE_BOOKING_STRINGS.es;
  return (key, vars) => {
    const text = table[key] ?? INLINE_BOOKING_STRINGS.es[key] ?? key;
    if (!vars) return text;
    return text.replace(/\{(\w+)\}/g, (whole, name: string) =>
      Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : whole,
    );
  };
}
