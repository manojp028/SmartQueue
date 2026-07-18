import { body, param } from 'express-validator';
import { validate } from '../middleware/validation.js';

const timeRegex = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/;

export const validateCreateQueue = [
  body('businessId')
    .isMongoId()
    .withMessage('Business ID must be a valid MongoDB ObjectId'),
  body('queueName')
    .trim()
    .notEmpty()
    .withMessage('Queue name is required')
    .isLength({ max: 100 })
    .withMessage('Queue name cannot exceed 100 characters'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Description cannot exceed 500 characters'),
  body('serviceType')
    .trim()
    .notEmpty()
    .withMessage('Service type is required'),
  body('maximumCapacity')
    .isInt({ min: 1 })
    .withMessage('Maximum capacity must be an integer greater than 0'),
  body('averageServiceTime')
    .isInt({ min: 1 })
    .withMessage('Average service time must be an integer greater than 0 (in minutes)'),
  body('openingTime')
    .matches(timeRegex)
    .withMessage('Opening time must be in HH:MM 24-hour format'),
  body('closingTime')
    .matches(timeRegex)
    .withMessage('Closing time must be in HH:MM 24-hour format'),
  body('queueStatus')
    .optional()
    .isIn(['OPEN', 'PAUSED', 'CLOSED'])
    .withMessage('Status must be OPEN, PAUSED, or CLOSED'),
  validate
];

export const validateUpdateQueue = [
  param('id')
    .isMongoId()
    .withMessage('Queue ID must be a valid MongoDB ObjectId'),
  body('queueName')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Queue name cannot be empty')
    .isLength({ max: 100 })
    .withMessage('Queue name cannot exceed 100 characters'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Description cannot exceed 500 characters'),
  body('serviceType')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Service type cannot be empty'),
  body('maximumCapacity')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Maximum capacity must be an integer greater than 0'),
  body('averageServiceTime')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Average service time must be an integer greater than 0'),
  body('openingTime')
    .optional()
    .matches(timeRegex)
    .withMessage('Opening time must be in HH:MM 24-hour format'),
  body('closingTime')
    .optional()
    .matches(timeRegex)
    .withMessage('Closing time must be in HH:MM 24-hour format'),
  body('queueStatus')
    .optional()
    .isIn(['OPEN', 'PAUSED', 'CLOSED'])
    .withMessage('Status must be OPEN, PAUSED, or CLOSED'),
  validate
];

export const validateQueueId = [
  param('id')
    .isMongoId()
    .withMessage('Queue ID must be a valid MongoDB ObjectId'),
  validate
];
