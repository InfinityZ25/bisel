import { BiselProvider, type LinkComponent } from "@bisel/react";
import type { ReactNode } from "react";
import { Link } from "react-router";

// Outside the component, so it's the same one every time.
const RouterLink: LinkComponent = ({ href, ...props }) => <Link to={href} {...props} />;

export function Providers({ children }: { children: ReactNode }) {
  return <BiselProvider link={RouterLink}>{children}</BiselProvider>;
}
