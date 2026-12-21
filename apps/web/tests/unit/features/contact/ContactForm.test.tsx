import userEvent from "@testing-library/user-event";
import { render, screen } from "@tests/utils/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("react-google-recaptcha-v3", () => ({
  useGoogleReCaptcha: () => ({ executeRecaptcha: async () => "contact-token" }),
}));

import { ContactForm } from "@/features/contact/ContactForm";

const fetchMock = vi.fn();

async function fillValidForm(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByRole("textbox", { name: /^Name/ }), "Jane Doe");
  await user.type(screen.getByRole("textbox", { name: /^Email/ }), "jane@example.com");
  await user.type(screen.getByRole("textbox", { name: /^Subject/ }), "Project inquiry");
  await user.type(screen.getByRole("textbox", { name: /^Message/ }), "I would like to talk about a project.");
}

describe("ContactForm", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("keeps send disabled until the message is long enough", async () => {
    const user = userEvent.setup();
    render(<ContactForm />);

    expect(screen.getByRole("button", { name: "Send Message" })).toBeDisabled();
    await user.type(screen.getByRole("textbox", { name: /^Message/ }), "too short");
    expect(screen.getByRole("button", { name: "Send Message" })).toBeDisabled();
    await user.type(screen.getByRole("textbox", { name: /^Message/ }), " now");
    expect(screen.getByRole("button", { name: "Send Message" })).toBeEnabled();
  });

  it("posts the message with a recaptcha token and confirms delivery", async () => {
    const user = userEvent.setup();
    fetchMock.mockImplementation(async () => Response.json({ success: true }));
    render(<ContactForm />);

    await fillValidForm(user);
    await user.click(screen.getByRole("button", { name: "Send Message" }));

    expect(await screen.findByText("Message sent successfully! I'll get back to you soon.")).toBeVisible();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/contact",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          name: "Jane Doe",
          email: "jane@example.com",
          subject: "Project inquiry",
          message: "I would like to talk about a project.",
          recaptchaToken: "contact-token",
        }),
      })
    );
    expect(screen.getByRole("textbox", { name: /^Name/ })).toHaveValue("");
  });

  it("shows the API error and keeps the draft", async () => {
    const user = userEvent.setup();
    fetchMock.mockImplementation(async () =>
      Response.json({ message: "Too many requests. Please try again later." }, { status: 429 })
    );
    render(<ContactForm />);

    await fillValidForm(user);
    await user.click(screen.getByRole("button", { name: "Send Message" }));

    expect(await screen.findByText("Too many requests. Please try again later.")).toBeVisible();
    expect(screen.getByRole("textbox", { name: /^Name/ })).toHaveValue("Jane Doe");
  });
});
