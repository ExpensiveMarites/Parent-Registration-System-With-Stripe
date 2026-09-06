import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import { signUp } from "@/lib/auth";

export const Route = createFileRoute("/signup")({
  component: SignupPage,
});

function SignupPage() {
  const navigate = useNavigate();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState("");

  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!fullName.trim()) {
      setError("Please enter your full name.");
      return;
    }

    if (!email.trim()) {
      setError("Please enter your email.");
      return;
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    try {
      setLoading(true);

      const data = await signUp(
        email.trim(),
        password,
        fullName.trim(),
      );

      if (!data.user) {
        throw new Error("Account creation failed.");
      }

      setSuccess("Account created successfully.");

      await navigate({
        to: "/",
      });
    } catch (err) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Something went wrong.");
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
      <h1>Create Parent Account</h1>

      <p>
        Create an account to register your child for
        after school classes.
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
          Full name
          <input
            type="text"
            value={fullName}
            onChange={(event) =>
              setFullName(event.target.value)
            }
            placeholder="Jane Parent"
            autoComplete="name"
            style={{
              display: "block",
              width: "100%",
              marginTop: "6px",
              padding: "10px",
            }}
          />
        </label>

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
            placeholder="At least 8 characters"
            autoComplete="new-password"
            style={{
              display: "block",
              width: "100%",
              marginTop: "6px",
              padding: "10px",
            }}
          />
        </label>

        <label>
          Confirm password
          <input
            type="password"
            value={confirmPassword}
            onChange={(event) =>
              setConfirmPassword(event.target.value)
            }
            placeholder="Repeat your password"
            autoComplete="new-password"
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

        {success && (
          <p
            style={{
              margin: 0,
            }}
          >
            {success}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          style={{
            padding: "12px",
            cursor: loading ? "not-allowed" : "pointer",
          }}
        >
          {loading ? "Creating account..." : "Create account"}
        </button>
      </form>

      <p style={{ marginTop: "24px" }}>
        Already have an account?{" "}
        <a href="/login">
          Log in
        </a>
        {/* <Link to="/login">
          Log in
        </Link> */}
      </p>
    </main>
  );
}