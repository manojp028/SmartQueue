import { body, param } from 'express-validator';
import { validate } from '../middleware/validation.js';

export const validateBookToken = [
  param('id')
    .isMongoId()
    .withMessage('Queue ID must be a valid MongoDB ObjectId'),
  body('customerName')
    .trim()
    .notEmpty()
    .withMessage('Customer name is required')
    .isLength({ max: 50 })
    .withMessage('Customer name cannot exceed 50 characters'),
  body('customerPhone')
    .trim()
    .notEmpty()
    .withMessage('Customer phone number is required')
    .matches(/^[+]?[0-9]{10,15}$/)
    .withMessage('Customer phone number must be a valid numeric phone string (10 to 15 digits)'),
  validate
];

export const validateTokenStatusUpdate = [
  param('id')
    .isMongoId()
    .withMessage('Token ID must be a valid MongoDB ObjectId'),
  body('status')
    .notEmpty()
    .withMessage('Status is required')
    .isIn(['WAITING', 'CALLED', 'SERVING', 'COMPLETED', 'MISSED', 'CANCELLED'])
    .withMessage('Invalid token status. Allowed: WAITING, CALLED, SERVING, COMPLETED, MISSED, CANCELLED'),
  validate
];

export const validateTokenId = [
  param('id')
    .isMongoId()
    .withMessage('Token ID must be a valid MongoDB ObjectId'),
  validate
];
