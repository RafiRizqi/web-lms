export class HttpError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}

export class UploadValidationError extends HttpError {
  constructor(message: string) {
    super(400, message);
    this.name = 'UploadValidationError';
  }
}
