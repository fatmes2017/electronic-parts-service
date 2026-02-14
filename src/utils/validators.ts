// src/utils/validators.ts
import Joi from 'joi';
import { ValidationError } from './errors';

export const validatePart = {
  create: (data: any) => {
    const schema = Joi.object({
      partNumber: Joi.string().required().max(50).pattern(/^[A-Z0-9-]+$/),
      manufacturer: Joi.string().required().max(100),
      description: Joi.string().required().min(10).max(1000),
      categoryId: Joi.string().required().uuid(),
      specifications: Joi.object().optional(),
      datasheet: Joi.string().uri().optional(),
      imageUrl: Joi.string().uri().optional(),
      minimumOrderQuantity: Joi.number().integer().min(1).default(1),
      price: Joi.number().positive().required(),
      currency: Joi.string().valid('IRR', 'USD', 'EUR').default('IRR'),
      stockQuantity: Joi.number().integer().min(0).default(0),
      location: Joi.string().max(50).optional(),
      supplierId: Joi.string().required().uuid(),
    });

    const { error, value } = schema.validate(data, { abortEarly: false });
    
    if (error) {
      throw new ValidationError(
        'خطا در اعتبارسنجی داده‌ها',
        error.details.map(d => ({
          field: d.path.join('.'),
          message: d.message
        }))
      );
    }

    return value;
  },

  update: (data: any) => {
    const schema = Joi.object({
      partNumber: Joi.string().max(50).pattern(/^[A-Z0-9-]+$/),
      manufacturer: Joi.string().max(100),
      description: Joi.string().min(10).max(1000),
      categoryId: Joi.string().uuid(),
      specifications: Joi.object(),
      datasheet: Joi.string().uri().allow(null),
      imageUrl: Joi.string().uri().allow(null),
      minimumOrderQuantity: Joi.number().integer().min(1),
      price: Joi.number().positive(),
      currency: Joi.string().valid('IRR', 'USD', 'EUR'),
      stockQuantity: Joi.number().integer().min(0),
      location: Joi.string().max(50).allow(null),
      supplierId: Joi.string().uuid(),
    }).min(1);

    const { error, value } = schema.validate(data, { abortEarly: false });
    
    if (error) {
      throw new ValidationError(
        'خطا در اعتبارسنجی داده‌ها',
        error.details.map(d => ({
          field: d.path.join('.'),
          message: d.message
        }))
      );
    }

    return value;
  },
};

export const validateUser = {
  register: (data: any) => {
    const schema = Joi.object({
      email: Joi.string().email().required(),
      username: Joi.string().alphanum().min(3).max(30).required(),
      password: Joi.string()
        .min(8)
        .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
        .required()
        .messages({
          'string.pattern.base': 'رمز عبور باید شامل حروف بزرگ، کوچک و اعداد باشد'
        }),
      role: Joi.string().valid('ADMIN', 'MANAGER', 'ENGINEER', 'VIEWER'),
    });

    return validateSchema(schema, data);
  },

  login: (data: any) => {
    const schema = Joi.object({
      username: Joi.string().required(),
      password: Joi.string().required(),
    });

    return validateSchema(schema, data);
  },
};

const validateSchema = (schema: Joi.Schema, data: any) => {
  const { error, value } = schema.validate(data, { abortEarly: false });
  
  if (error) {
    throw new ValidationError(
      'خطا در اعتبارسنجی داده‌ها',
      error.details.map(d => ({
        field: d.path.join('.'),
        message: d.message
      }))
    );
  }

  return value;
};