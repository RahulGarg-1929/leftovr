import Link from "next/link";
import { SignedIn, SignedOut, SignUpButton } from "@clerk/nextjs";

// "Start cooking" buttons: visitors get the sign-up form straight away (not
// the sign-in page a protected link would bounce them to), and signed-in
// users go to their dashboard. Pass the button as the child.
export default function StartLink({ children, className }) {
  return (
    <>
      <SignedOut>
        <span className={className}>
          <SignUpButton mode="modal">{children}</SignUpButton>
        </span>
      </SignedOut>
      <SignedIn>
        <Link href="/dashboard" className={className}>
          {children}
        </Link>
      </SignedIn>
    </>
  );
}
