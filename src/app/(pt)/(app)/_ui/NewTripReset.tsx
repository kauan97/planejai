"use client";

import { useEffect } from "react";

/** The home page starts a new trip: the form's "Continuar" goes back after the last card (Planner.tsx). */
export function NewTripReset() {
  useEffect(() => {
    try {
      sessionStorage.removeItem("planejai:form-seen");
    } catch {}
  }, []);
  return null;
}
