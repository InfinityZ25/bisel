import { Button, EmptyState } from "@bisel/react";
import { Hammer, SearchX } from "lucide-react";

/** The first time: what will be here, and how to get it. */
export function First() {
  return <EmptyState icon={<Hammer aria-hidden />} title="No jobs yet" action={<Button variant="primary" size="sm">New quote</Button>}>Accept a quote and it lands here, with its drawings and its hours.</EmptyState>;
}

/** Nothing found: how to widen the search. */
export function NotFound() {
  return <EmptyState size="sm" icon={<SearchX aria-hidden />} title="No job matches “cherry”" action={<Button size="sm">Clear the search</Button>}>Try the client’s name, or a job number.</EmptyState>;
}
