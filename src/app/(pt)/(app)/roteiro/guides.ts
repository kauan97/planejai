"use client";

import { createContext } from "react";
import type { GuideLinks } from "@/content/pages";

/** Guide links per destination, built on the server (guideLinks) and read by the summary and the "⋯" menus. */
export const GuidesContext = createContext<GuideLinks>({});
