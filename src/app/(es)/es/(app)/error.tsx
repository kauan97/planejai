"use client";

import { ErrorScreen } from "@/app/_root/ErrorScreen";

export default function PageError({ error }: { error: Error }) {
  return <ErrorScreen error={error} lang="es" />;
}
