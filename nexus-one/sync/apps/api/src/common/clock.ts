/** Injectable time source so expiry logic is testable without sleeping. */
export class Clock {
  now(): Date {
    return new Date();
  }
}
