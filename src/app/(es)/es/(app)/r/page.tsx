import { SharedLinkPage, sharedMetadata } from "@/app/(pt)/(app)/r/shared-link";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export const generateMetadata = ({ searchParams }: Props) => sharedMetadata("es", searchParams);

export default function SharedLink({ searchParams }: Props) {
  return <SharedLinkPage lang="es" searchParams={searchParams} />;
}
