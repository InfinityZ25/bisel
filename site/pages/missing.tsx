import { ButtonLink, EmptyState } from "@bisel/react";
import { Compass } from "lucide-react";

export function Missing() {
  return <div className="py-16"><EmptyState icon={<Compass aria-hidden />} title="There’s no page here" action={<ButtonLink variant="primary" href="/components">See the components</ButtonLink>}>It may have moved. Search with ⌘K, or start from the list.</EmptyState></div>;
}
