/**
 * OpenTelemetry tracing, loaded before the application (`node --import ./dist/telemetry.js dist/main.js`):
 * Nest and Express are CommonJS and `require` `http` after this runs, so the instrumentations patch
 * them without an ESM loader hook. It is off unless
 * `OTEL_EXPORTER_OTLP_ENDPOINT` is set; the exporter, service name and sampling follow the standard
 * `OTEL_*` variables. Spans carry routes, methods and status codes — never bodies, mail content or SQL parameters.
 */
export interface TelemetrySdk {
  start(): void;
  shutdown(): Promise<void>;
}

export type SdkLoader = () => Promise<TelemetrySdk>;

export const loadSdk: SdkLoader = async () => {
  const [
    { NodeSDK },
    { OTLPTraceExporter },
    { HttpInstrumentation },
    { ExpressInstrumentation },
    { PgInstrumentation },
    { IORedisInstrumentation },
  ] = await Promise.all([
    import('@opentelemetry/sdk-node'),
    import('@opentelemetry/exporter-trace-otlp-http'),
    import('@opentelemetry/instrumentation-http'),
    import('@opentelemetry/instrumentation-express'),
    import('@opentelemetry/instrumentation-pg'),
    import('@opentelemetry/instrumentation-ioredis'),
  ]);
  return new NodeSDK({
    traceExporter: new OTLPTraceExporter(),
    instrumentations: [
      // Health probes would drown the traces.
      new HttpInstrumentation({
        ignoreIncomingRequestHook: (request) => request.url?.startsWith('/health') ?? false,
      }),
      new ExpressInstrumentation(),
      new PgInstrumentation(),
      new IORedisInstrumentation(),
    ],
  });
};

export async function startTelemetry(
  environment: Record<string, string | undefined> = process.env,
  load: SdkLoader = loadSdk,
): Promise<TelemetrySdk | null> {
  if (!environment['OTEL_EXPORTER_OTLP_ENDPOINT']) return null;
  const sdk = await load();
  sdk.start();
  process.once('SIGTERM', () => {
    void sdk.shutdown();
  });
  return sdk;
}

await startTelemetry();
