// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/telemetry.ts
// Responsibility:   Implements telemetry.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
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
  ] = await Promise.all([
    import('@opentelemetry/sdk-node'),
    import('@opentelemetry/exporter-trace-otlp-http'),
    import('@opentelemetry/instrumentation-http'),
    import('@opentelemetry/instrumentation-express'),
    import('@opentelemetry/instrumentation-pg'),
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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
