"use client";

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function Greeting({ name }: { name: string }) {
  const firstName = name.split(" ")[0];
  return (
    <div style={{ marginBottom: "1.5rem" }}>
      <h1 style={{
        fontSize: "clamp(1.3rem, 3vw, 1.6rem)",
        fontWeight: 700,
        color: "var(--text-primary)",
        letterSpacing: "-0.025em",
        lineHeight: 1.25,
        margin: 0,
      }}>
        {getGreeting()}, {firstName}! 👋
      </h1>
    </div>
  );
}
