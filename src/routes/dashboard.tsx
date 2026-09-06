import {
  createFileRoute,
  Navigate,
} from "@tanstack/react-router";

import { useEffect, useState } from "react";

import { useAuth } from "@/hooks/useAuth";
import { getMyProfile, getMyChildren  } from "@/lib/profile";

export const Route = createFileRoute("/dashboard")({
  component: DashboardPage,
});

function DashboardPage() {
  const {
    user,
    loading: authLoading,
    isAuthenticated,
  } = useAuth();

  const [profile, setProfile] = useState<any>(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileError, setProfileError] = useState("");

  const [children, setChildren] = useState<any[]>([]);
  const [childrenLoading, setChildrenLoading] = useState(true);
  const [childrenError, setChildrenError] = useState("");

  useEffect(() => {
    if (!isAuthenticated) {
      setProfileLoading(false);
      return;
    }

    async function loadProfile() {
      try {
        setProfileLoading(true);
        setProfileError("");

        const data = await getMyProfile();

        setProfile(data);
      } catch (error) {
        console.error("Profile loading error:", error);

        if (error instanceof Error) {
          setProfileError(error.message);
        } else {
          setProfileError("Unable to load profile.");
        }
      } finally {
        setProfileLoading(false);
      }
    }

    async function loadParentData() {
      try {
        setProfileLoading(true);
        setChildrenLoading(true);

        setProfileError("");
        setChildrenError("");

        const [profileData, childrenData] = await Promise.all([
          getMyProfile(),
          getMyChildren(),
        ]);

        setProfile(profileData);
        setChildren(childrenData);
      } catch (error) {
        console.error("Parent data loading error:", error);

        if (error instanceof Error) {
          setProfileError(error.message);
        } else {
          setProfileError("Unable to load parent data.");
        }
      } finally {
        setProfileLoading(false);
        setChildrenLoading(false);
      }
    }

    loadParentData();

    loadProfile();
  }, [isAuthenticated]);

  if (authLoading) {
    return (
      <main
        style={{
          maxWidth: "800px",
          margin: "60px auto",
          padding: "24px",
        }}
      >
        <p>Checking authentication...</p>
      </main>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" />;
  }

  if (profileLoading) {
    return (
      <main
        style={{
          maxWidth: "800px",
          margin: "60px auto",
          padding: "24px",
        }}
      >
        <p>Loading your profile...</p>
      </main>
    );
  }

  return (
    <main
      style={{
        maxWidth: "800px",
        margin: "60px auto",
        padding: "24px",
      }}
    >
      <h1>Parent Dashboard</h1>

      <p>
        Signed in as:{" "}
        <strong>{user?.email}</strong>
      </p>

      {profileError ? (
        <p style={{ color: "red" }}>
          Profile error: {profileError}
        </p>
      ) : profile ? (
        <>
          <h2>Parent Profile</h2>

          <p>
            <strong>First name:</strong>{" "}
            {profile.first_name}
          </p>

          <p>
            <strong>Last name:</strong>{" "}
            {profile.last_name}
          </p>

          <p>
            <strong>Email:</strong>{" "}
            {profile.email}
          </p>

          <p>
            <strong>Role:</strong>{" "}
            {profile.role}
          </p>

          <h2>My Children</h2>

          {childrenLoading ? (
            <p>Loading children...</p>
          ) : children.length === 0 ? (
            <p>No children registered.</p>
          ) : (
            <ul>
              {children.map((child) => (
                <li key={child.id}>
                  {child.first_name} {child.last_name}
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <p>No profile found.</p>
      )}
    </main>
  );
}