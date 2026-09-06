import { createFileRoute, Link } from "@tanstack/react-router";

import { useAuth } from "@/hooks/useAuth";
import { signOut } from "@/lib/auth";

export const Route = createFileRoute("/")({
  component: HomePage,
});

function HomePage() {
  const {
    user,
    loading,
    isAuthenticated,
  } = useAuth();

  if (loading) {
    return <p>Loading...</p>;
  }
  console.log("Auth user:", user);
  console.log("Auth loading:", loading);
  console.log("Authenticated:", isAuthenticated);

  return (
    <main
      style={{
        maxWidth: "600px",
        margin: "60px auto",
        padding: "24px",
      }}
    >
      <h1>Parent Registration System</h1>

      {isAuthenticated ? (
        <>
          <p>
            Signed in as:
          </p>

          <p>
            <strong>
              {user?.email}
            </strong>
          </p>

          <p>
            Authentication status:
            {" "}
            <strong>Authenticated</strong>
          </p>

          <button
            onClick={async () => {
              await signOut();
              window.location.href = "/";
            }}
            style={{
              padding: "10px 16px",
              marginTop: "16px",
            }}
          >
            Log out
          </button>
        </>
      ) : (
        <>
          <p>
            You are not currently signed in.
          </p>

          <div
            style={{
              display: "flex",
              gap: "12px",
            }}
          >
            <Link to="/login">
              Log in
            </Link>

            <Link to="/signup">
              Create account
            </Link>
          </div>
        </>
      )}
    </main>
    
  );
}