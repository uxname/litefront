import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { UserAvatar } from "./UserAvatar";

afterEach(cleanup);

describe("UserAvatar", () => {
  it.each([
    ["Ada Lovelace King", "AL"],
    ["jane@example.com", "J"],
    ["  иван петров ", "ИП"],
  ])("shows the initials of %s", (name, text) => {
    render(<UserAvatar src={null} name={name} />);
    expect(screen.getByText(text)).toHaveAttribute("aria-hidden", "true");
  });

  it("shows an icon when there is no name", () => {
    const { container } = render(<UserAvatar src={null} name={undefined} />);
    expect(container.querySelector("svg")).toBeInTheDocument();
  });
});
