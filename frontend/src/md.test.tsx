import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Md } from "./components/bits";

describe("Md", () => {
  it("renders bold, lists and citations safely", () => {
    render(<Md text={"**Plants** make energy [1]\n- one\n- <b>two</b>"} />);
    expect(screen.getByText("Plants").tagName).toBe("B");
    expect(screen.getByText("[1]").className).toBe("cite");
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByText("<b>two</b>")).toBeTruthy(); // HTML in the text is shown as text, not run
  });
});
