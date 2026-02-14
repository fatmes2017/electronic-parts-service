// src/swagger.ts
import swaggerJsdoc from 'swagger-jsdoc';
import swaggerUi from 'swagger-ui-express';

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Electronic Parts Service API',
      version: '1.0.0',
      description: 'مدیریت قطعات الکترونیکی',
    },
    servers: [
      {
        url: 'http://localhost:4000',
        description: 'Development server',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
    },
  },
  apis: ['./src/controllers/*.ts', './src/graphql/typeDefs/*.ts'],
};

export const specs = swaggerJsdoc(options);

// در server.ts
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(specs));