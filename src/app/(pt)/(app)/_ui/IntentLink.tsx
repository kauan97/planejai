"use client";

import Link from "next/link";
import { useState, type ComponentProps } from "react";

/**
 * Link that only prefetches on intent (pointer over, touch or keyboard focus). For the header, which is on every
 * page: prefetching on sight downloaded the home and the guides hub (~145 kB) on each visit, on a phone's 4G.
 */
export function IntentLink(props: Omit<ComponentProps<typeof Link>, "prefetch">) {
  const [intent, setIntent] = useState(false);
  const arm = () => setIntent(true);
  return <Link {...props} prefetch={intent ? null : false} onPointerEnter={arm} onTouchStart={arm} onFocus={arm} />;
}
