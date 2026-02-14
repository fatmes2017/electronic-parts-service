// src/config/validation.config.ts
import Joi from 'joi';

export const validationConfig = {
  // تنظیمات اعتبارسنجی پیش‌فرض
  defaults: {
    abortEarly: false,
    allowUnknown: false,
    stripUnknown: true,
  },

  // اسکیماهای اعتبارسنجی
  schemas: {
    // اعتبارسنجی شناسه
    id: Joi.string().uuid().required(),

    // اعتبارسنجی صفحه‌بندی
    pagination: Joi.object({
      page: Joi.number().integer().min(1).default(1),
      pageSize: Joi.number().integer().min(1).max(100).default(20),
    }),

    // اعتبارسنجی تاریخ
    dateRange: Joi.object({
      startDate: Joi.date().iso(),
      endDate: Joi.date().iso().min(Joi.ref('startDate')),
    }),
  },

  // پیام‌های خطای سفارشی
  messages: {
    'string.empty': '{{#label}} نمی‌تواند خالی باشد',
    'string.min': '{{#label}} باید حداقل {{#limit}} کاراکتر باشد',
    'string.max': '{{#label}} باید حداکثر {{#limit}} کاراکتر باشد',
    'string.email': 'ایمیل معتبر نیست',
    'string.pattern.base': '{{#label}} فرمت معتبری ندارد',
    'number.min': '{{#label}} باید حداقل {{#limit}} باشد',
    'number.max': '{{#label}} باید حداکثر {{#limit}} باشد',
    'number.positive': '{{#label}} باید عدد مثبت باشد',
    'any.required': '{{#label}} الزامی است',
    'any.only': '{{#label}} باید یکی از مقادیر {{#valids}} باشد',
  },
};

// اعتبارسنجی‌های خاص هر موجودیت
export const partValidation = {
  create: Joi.object({
    partNumber: Joi.string().required().max(50).pattern(/^[A-Z0-9-]+$/),
    manufacturer: Joi.string().required().max(100),
    description: Joi.string().required().min(10).max(1000),
    categoryId: Joi.string().uuid().required(),
    specifications: Joi.object().optional(),
    datasheet: Joi.string().uri().optional(),
    imageUrl: Joi.string().uri().optional(),
    minimumOrderQuantity: Joi.number().integer().min(1).default(1),
    price: Joi.number().positive().required(),
    currency: Joi.string().valid('IRR', 'USD', 'EUR').default('IRR'),
    stockQuantity: Joi.number().integer().min(0).default(0),
    location: Joi.string().max(50).optional(),
    supplierId: Joi.string().uuid().required(),
  }),

  update: Joi.object({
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
  }).min(1),
};

export const userValidation = {
  register: Joi.object({
    email: Joi.string().email().required(),
    username: Joi.string().alphanum().min(3).max(30).required(),
    password: Joi.string()
      .min(8)
      .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
      .required()
      .messages({
        'string.pattern.base': 'رمز عبور باید شامل حروف بزرگ، کوچک و اعداد باشد',
      }),
    role: Joi.string().valid('ADMIN', 'MANAGER', 'ENGINEER', 'VIEWER').default('VIEWER'),
  }),

  login: Joi.object({
    username: Joi.string().required(),
    password: Joi.string().required(),
  }),

  updateProfile: Joi.object({
    email: Joi.string().email(),
    username: Joi.string().alphanum().min(3).max(30),
    currentPassword: Joi.string().when('newPassword', {
      is: Joi.exist(),
      then: Joi.required(),
    }),
    newPassword: Joi.string()
      .min(8)
      .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/),
  }).min(1),
};

export const categoryValidation = {
  create: Joi.object({
    name: Joi.string().required().max(100),
    description: Joi.string().max(500),
    parentId: Joi.string().uuid().allow(null),
    imageUrl: Joi.string().uri().optional(),
  }),

  update: Joi.object({
    name: Joi.string().max(100),
    description: Joi.string().max(500),
    parentId: Joi.string().uuid().allow(null),
    imageUrl: Joi.string().uri().allow(null),
  }).min(1),
};

export const supplierValidation = {
  create: Joi.object({
    name: Joi.string().required().max(100),
    contactPerson: Joi.string().max(100),
    email: Joi.string().email().required(),
    phone: Joi.string().pattern(/^[0-9+\-\s]+$/).max(20),
    address: Joi.string().max(200),
    website: Joi.string().uri().optional(),
  }),

  update: Joi.object({
    name: Joi.string().max(100),
    contactPerson: Joi.string().max(100),
    email: Joi.string().email(),
    phone: Joi.string().pattern(/^[0-9+\-\s]+$/).max(20).allow(null),
    address: Joi.string().max(200).allow(null),
    website: Joi.string().uri().allow(null),
  }).min(1),
};