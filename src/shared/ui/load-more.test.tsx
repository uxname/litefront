import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LoadMore } from "./load-more";

afterEach(cleanup);

describe("LoadMore", () => {
  it("asks for more", async () => {
    const onMore = vi.fn();
    render(<LoadMore pending={false} onMore={onMore} />);
    await userEvent.click(screen.getByRole("button"));
    expect(onMore).toHaveBeenCalledOnce();
  });

  it("ignores a press while loading", () => {
    const onMore = vi.fn();
    render(<LoadMore pending onMore={onMore} />);
    const button = screen.getByRole("button", { name: /list_load_more/ });
    expect(button).toHaveAttribute("aria-disabled", "true");
    button.click();
    expect(onMore).not.toHaveBeenCalled();
  });
});
