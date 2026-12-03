import { SharedLinkPage, sharedMetadata } from "./shared-link";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export const generateMetadata = ({ searchParams }: Props) => sharedMetadata("pt", searchParams);

export default function SharedLink({ searchParams }: Props) {
  return <SharedLinkPage lang="pt" searchParams={searchParams} />;
}
