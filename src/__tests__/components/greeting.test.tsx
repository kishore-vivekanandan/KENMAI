/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { Greeting } from "@/components/greeting";

// Greeting uses new Date().getHours() internally, so we control time via
// a fake that overrides the system clock.
function setHour(hour: number) {
  const now = new Date();
  now.setHours(hour, 0, 0, 0);
  vi.setSystemTime(now);
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("Greeting", () => {
  describe("time-based salutation", () => {
    it("says Good morning before noon (6am)", () => {
      setHour(6);
      render(<Greeting name="Alice Smith" />);
      expect(screen.getByRole("heading")).toHaveTextContent("Good morning");
    });

    it("says Good morning at 11am", () => {
      setHour(11);
      render(<Greeting name="Alice Smith" />);
      expect(screen.getByRole("heading")).toHaveTextContent("Good morning");
    });

    it("says Good afternoon at noon (12)", () => {
      setHour(12);
      render(<Greeting name="Alice Smith" />);
      expect(screen.getByRole("heading")).toHaveTextContent("Good afternoon");
    });

    it("says Good afternoon at 4pm (16)", () => {
      setHour(16);
      render(<Greeting name="Alice Smith" />);
      expect(screen.getByRole("heading")).toHaveTextContent("Good afternoon");
    });

    it("says Good evening at 5pm (17)", () => {
      setHour(17);
      render(<Greeting name="Alice Smith" />);
      expect(screen.getByRole("heading")).toHaveTextContent("Good evening");
    });

    it("says Good morning at midnight (0) — hour 0 is before noon", () => {
      setHour(0);
      render(<Greeting name="Alice Smith" />);
      expect(screen.getByRole("heading")).toHaveTextContent("Good morning");
    });
  });

  describe("name handling", () => {
    it("shows only the first name", () => {
      setHour(9);
      render(<Greeting name="Alice Smith" />);
      const heading = screen.getByRole("heading");
      expect(heading).toHaveTextContent("Alice");
      expect(heading).not.toHaveTextContent("Smith");
    });

    it("shows the full name when it has no spaces", () => {
      setHour(9);
      render(<Greeting name="Kishore" />);
      expect(screen.getByRole("heading")).toHaveTextContent("Kishore");
    });

    it("handles multi-part names by taking only first part", () => {
      setHour(9);
      render(<Greeting name="Jean-Pierre Dupont" />);
      expect(screen.getByRole("heading")).toHaveTextContent("Jean-Pierre");
      expect(screen.getByRole("heading")).not.toHaveTextContent("Dupont");
    });
  });
});