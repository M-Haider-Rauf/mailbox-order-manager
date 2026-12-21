import { Suspense } from "react";
import { getSession } from "@/dal/auth.dal";
import { NavLinks } from "./nav-links";

async function Navigation() {
  const session = await getSession();
  if (!session) return null;
  const { name, email, role } = session.user;
  return <NavLinks name={name} email={email} role={role} />;
}

export function Navbar() {
  return (
    <Suspense fallback={null}>
      <Navigation />
    </Suspense>
  );
}
