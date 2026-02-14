// src/utils/tracer.ts
import { NodeTracerProvider } from '@opentelemetry/node';
import { SimpleSpanProcessor } from '@opentelemetry/tracing';
import { JaegerExporter } from '@opentelemetry/exporter-jaeger';
import { registerInstrumentations } from '@opentelemetry/instrumentation';
import { HttpInstrumentation } from '@opentelemetry/instrumentation-http';
import { ExpressInstrumentation } from '@opentelemetry/instrumentation-express';
import { GraphQLInstrumentation } from '@opentelemetry/instrumentation-graphql';
import { logger } from './logger';

export const initializeTracing = () => {
  const provider = new NodeTracerProvider();

  provider.addSpanProcessor(
    new SimpleSpanProcessor(
      new JaegerExporter({
        serviceName: 'electronic-parts-service',
        host: process.env.JAEGER_HOST || 'localhost',
        port: parseInt(process.env.JAEGER_PORT || '6832'),
      })
    )
  );

  registerInstrumentations({
    instrumentations: [
      new HttpInstrumentation(),
      new ExpressInstrumentation(),
      new GraphQLInstrumentation(),
    ],
  });

  provider.register();
  logger.info('✅ Tracing initialized');
};