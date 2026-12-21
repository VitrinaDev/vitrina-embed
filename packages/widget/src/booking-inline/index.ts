// The inline booking embed (0.32.0): the visit scheduler drawn inside a page.
// One state machine with the chat's booking overlay (`../booking-controller`);
// this folder is its second painter and the glue around it.

export { mountBooking } from './mount';
export type { BookingDone, BookingHandle, BookingMountState, MountBookingOptions } from './mount';
export type { BookingTheme, BookingThemeMode } from './theme';
