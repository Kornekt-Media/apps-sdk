// A real HTTP/application error from Kornekt's own API — carries the
// status code and whatever message/code Kornekt's response body gave,
// rather than forcing every caller to reach into a raw fetch Response
// themselves to find out why a call failed.
export class KornektApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'KornektApiError';
    this.status = status;
    this.code = code;
  }
}

export class KornektConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'KornektConfigError';
  }
}
