import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import { signIn } from "@/lib/auth";

export const Route = createFileRoute("/login")({
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    setError("");

    if (!email.trim()) {
      setError("Please enter your email.");
      return;
    }

    if (!password) {
      setError("Please enter your password.");
      return;
    }

    try {
      setLoading(true);

      await signIn(
        email.trim(),
        password,
      );

      await navigate({
        to: "/",
      });
    } catch (err) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Unable to sign in.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <main
      style={{
        maxWidth: "480px",
        margin: "60px auto",
        padding: "24px",
      }}
    >
      <h1>Parent Login</h1>

      <p>
        Sign in to manage your children and registrations.
      </p>

      <form
        onSubmit={handleSubmit}
        style={{
          display: "grid",
          gap: "16px",
          marginTop: "24px",
        }}
      >
        <label>
          Email

          <input
            type="email"
            value={email}
            onChange={(event) =>
              setEmail(event.target.value)
            }
            placeholder="jane@example.com"
            autoComplete="email"
            style={{
              display: "block",
              width: "100%",
              marginTop: "6px",
              padding: "10px",
            }}
          />
        </label>

        <label>
          Password

          <input
            type="password"
            value={password}
            onChange={(event) =>
              setPassword(event.target.value)
            }
            placeholder="Your password"
            autoComplete="current-password"
            style={{
              display: "block",
              width: "100%",
              marginTop: "6px",
              padding: "10px",
            }}
          />
        </label>

        {error && (
          <p
            style={{
              color: "red",
              margin: 0,
            }}
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          style={{
            padding: "12px",
            cursor: loading
              ? "not-allowed"
              : "pointer",
          }}
        >
          {loading
            ? "Signing in..."
            : "Sign in"}
        </button>
      </form>

      <p style={{ marginTop: "24px" }}>
        Don't have an account?{" "}
        <Link to="/signup">
          Create one
        </Link>
      </p>
    </main>
  );
}