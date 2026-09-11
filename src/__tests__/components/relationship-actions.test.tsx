/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RelationshipActions } from "@/features/connections/relationship-actions";
import type { Relationship } from "@/lib/types/connections";

const mockFollowUser = vi.fn();
const mockUnfollowUser = vi.fn();
const mockSendConnectionRequest = vi.fn();
const mockRespondToRequest = vi.fn();
const mockCancelConnectionRequest = vi.fn();
const mockDisconnect = vi.fn();

vi.mock("@/features/connections/actions", () => ({
  followUser: (...args: unknown[]) => mockFollowUser(...args),
  unfollowUser: (...args: unknown[]) => mockUnfollowUser(...args),
  sendConnectionRequest: (...args: unknown[]) => mockSendConnectionRequest(...args),
  respondToRequest: (...args: unknown[]) => mockRespondToRequest(...args),
  cancelConnectionRequest: (...args: unknown[]) => mockCancelConnectionRequest(...args),
  disconnect: (...args: unknown[]) => mockDisconnect(...args),
}));

const noRelationship: Relationship = { isFollowing: false, connection: null };
const following: Relationship = { isFollowing: true, connection: null };
const connected: Relationship = {
  isFollowing: true,
  connection: { id: "req-1", status: "accepted", direction: "outgoing" },
};
const pendingOutgoing: Relationship = {
  isFollowing: false,
  connection: { id: "req-2", status: "pending", direction: "outgoing" },
};
const pendingIncoming: Relationship = {
  isFollowing: false,
  connection: { id: "req-3", status: "pending", direction: "incoming" },
};

beforeEach(() => {
  vi.clearAllMocks();
  mockFollowUser.mockResolvedValue({ error: null });
  mockUnfollowUser.mockResolvedValue({ error: null });
  mockSendConnectionRequest.mockResolvedValue({ error: null });
  mockRespondToRequest.mockResolvedValue({ error: null });
  mockCancelConnectionRequest.mockResolvedValue({ error: null });
  mockDisconnect.mockResolvedValue({ error: null });
});

describe("RelationshipActions", () => {
  describe("Follow / Unfollow", () => {
    it("shows Follow button when not following", () => {
      render(
        <RelationshipActions targetId="u-2" targetName="Bob" initial={noRelationship} />
      );
      expect(screen.getByRole("button", { name: /^follow$/i })).toBeInTheDocument();
    });

    it("shows Following button when already following", () => {
      render(
        <RelationshipActions targetId="u-2" targetName="Bob" initial={following} />
      );
      expect(screen.getByRole("button", { name: /following/i })).toBeInTheDocument();
    });

    it("calls followUser when Follow clicked", async () => {
      const user = userEvent.setup();
      render(
        <RelationshipActions targetId="u-2" targetName="Bob" initial={noRelationship} />
      );
      await user.click(screen.getByRole("button", { name: /^follow$/i }));
      expect(mockFollowUser).toHaveBeenCalledWith("u-2");
    });

    it("calls unfollowUser when Following clicked", async () => {
      const user = userEvent.setup();
      render(
        <RelationshipActions targetId="u-2" targetName="Bob" initial={following} />
      );
      await user.click(screen.getByRole("button", { name: /following/i }));
      expect(mockUnfollowUser).toHaveBeenCalledWith("u-2");
    });

    it("disables Follow when at following limit", () => {
      render(
        <RelationshipActions
          targetId="u-2"
          targetName="Bob"
          initial={noRelationship}
          atFollowingLimit
        />
      );
      expect(screen.getByRole("button", { name: /^follow$/i })).toBeDisabled();
    });
  });

  describe("Connect", () => {
    it("shows Connect button when no connection", () => {
      render(
        <RelationshipActions targetId="u-2" targetName="Bob" initial={noRelationship} />
      );
      expect(screen.getByRole("button", { name: /^connect$/i })).toBeInTheDocument();
    });

    it("disables Connect when at connection limit", () => {
      render(
        <RelationshipActions
          targetId="u-2"
          targetName="Bob"
          initial={noRelationship}
          atConnectionLimit
        />
      );
      expect(screen.getByRole("button", { name: /^connect$/i })).toBeDisabled();
    });

    it("opens note composer when Connect clicked", async () => {
      const user = userEvent.setup();
      render(
        <RelationshipActions targetId="u-2" targetName="Bob" initial={noRelationship} />
      );
      await user.click(screen.getByRole("button", { name: /^connect$/i }));
      expect(screen.getByRole("button", { name: /send request/i })).toBeInTheDocument();
    });

    it("calls sendConnectionRequest when Send request clicked", async () => {
      const user = userEvent.setup();
      render(
        <RelationshipActions targetId="u-2" targetName="Bob" initial={noRelationship} />
      );
      await user.click(screen.getByRole("button", { name: /^connect$/i }));
      await user.click(screen.getByRole("button", { name: /send request/i }));
      expect(mockSendConnectionRequest).toHaveBeenCalledWith("u-2", "");
    });
  });

  describe("Connected state", () => {
    it("shows Connected label and Disconnect button", () => {
      render(
        <RelationshipActions targetId="u-2" targetName="Bob" initial={connected} />
      );
      expect(screen.getByText(/connected/i)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /disconnect/i })).toBeInTheDocument();
    });

    it("calls disconnect when Disconnect clicked", async () => {
      const user = userEvent.setup();
      render(
        <RelationshipActions targetId="u-2" targetName="Bob" initial={connected} />
      );
      await user.click(screen.getByRole("button", { name: /disconnect/i }));
      expect(mockDisconnect).toHaveBeenCalledWith("u-2");
    });
  });

  describe("Pending outgoing request", () => {
    it("shows Request sent and Cancel button", () => {
      render(
        <RelationshipActions targetId="u-2" targetName="Bob" initial={pendingOutgoing} />
      );
      expect(screen.getByText(/request sent/i)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /cancel/i })).toBeInTheDocument();
    });

    it("calls cancelConnectionRequest when Cancel clicked", async () => {
      const user = userEvent.setup();
      render(
        <RelationshipActions targetId="u-2" targetName="Bob" initial={pendingOutgoing} />
      );
      await user.click(screen.getByRole("button", { name: /cancel/i }));
      expect(mockCancelConnectionRequest).toHaveBeenCalledWith("req-2", "u-2");
    });
  });

  describe("Pending incoming request", () => {
    it("shows Accept and Decline buttons", () => {
      render(
        <RelationshipActions targetId="u-2" targetName="Bob" initial={pendingIncoming} />
      );
      expect(screen.getByRole("button", { name: /accept/i })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /decline/i })).toBeInTheDocument();
    });

    it("calls respondToRequest with accepted when Accept clicked", async () => {
      const user = userEvent.setup();
      render(
        <RelationshipActions targetId="u-2" targetName="Bob" initial={pendingIncoming} />
      );
      await user.click(screen.getByRole("button", { name: /accept/i }));
      expect(mockRespondToRequest).toHaveBeenCalledWith("req-3", "accepted");
    });

    it("calls respondToRequest with declined when Decline clicked", async () => {
      const user = userEvent.setup();
      render(
        <RelationshipActions targetId="u-2" targetName="Bob" initial={pendingIncoming} />
      );
      await user.click(screen.getByRole("button", { name: /decline/i }));
      expect(mockRespondToRequest).toHaveBeenCalledWith("req-3", "declined");
    });
  });

  describe("Error handling", () => {
    it("shows error alert when an action returns an error", async () => {
      mockFollowUser.mockResolvedValueOnce({ error: "Follow failed" });
      const user = userEvent.setup();
      render(
        <RelationshipActions targetId="u-2" targetName="Bob" initial={noRelationship} />
      );
      await user.click(screen.getByRole("button", { name: /^follow$/i }));
      expect(await screen.findByRole("alert")).toHaveTextContent("Follow failed");
    });
  });
});