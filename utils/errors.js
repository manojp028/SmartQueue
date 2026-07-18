export class CustomError extends Error {
  constructor(message, statusCode) {
    super(message);
    this.statusCode = statusCode;
    this.name = this.constructor.name;
    Error.captureStackTrace(this, this.constructor);
  }
}

export class ResourceNotFoundError extends CustomError {
  constructor(resource = 'Resource') {
    super(`${resource} not found`, 404);
  }
}

export class QueueClosedError extends CustomError {
  constructor(message = 'Queue is currently closed') {
    super(message, 400);
  }
}

export class QueuePausedError extends CustomError {
  constructor(message = 'Queue is currently paused') {
    super(message, 400);
  }
}

export class QueueFullError extends CustomError {
  constructor(message = 'Queue has reached maximum capacity') {
    super(message, 409);
  }
}

export class InvalidTransitionError extends CustomError {
  constructor(from, to) {
    super(`Invalid token status transition from '${from}' to '${to}'`, 400);
  }
}

export class DuplicateTokenError extends CustomError {
  constructor(message = 'Active token already booked for this user') {
    super(message, 409);
  }
}
