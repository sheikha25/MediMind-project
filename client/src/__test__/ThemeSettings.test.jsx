// @vitest-environment happy-dom

import React from "react";
import {
  describe,
  test,
  expect,
  beforeEach,
  afterEach,
  vi
} from "vitest";

import {
  render,
  screen,
  fireEvent,
  cleanup,
} from "@testing-library/react";

import ThemeSettings from "../components/ThemeSettings";

describe("MediMind Theme Settings", () => {
 beforeEach(() => {
  const storage = new Map();

  vi.stubGlobal("localStorage", {
    getItem: (key) =>
      storage.get(key) ?? null,

    setItem: (key, value) =>
      storage.set(key, String(value)),

    removeItem: (key) =>
      storage.delete(key),

    clear: () =>
      storage.clear(),
  });

  document.body.classList.remove("dark-theme");
});

afterEach(() => {
  cleanup();
  document.body.classList.remove("dark-theme");
  vi.unstubAllGlobals();
});

  // TC01 - Default theme
  test("Light mode is selected by default", () => {
    render(<ThemeSettings />);

    expect(screen.getByRole("combobox").value)
      .toBe("light");

    expect(document.body.classList.contains("dark-theme"))
      .toBe(false);
  });

  // TC02 - Switch to dark mode
  test("User can switch to dark mode", () => {
    render(<ThemeSettings />);

    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: "dark" },
    });

    expect(screen.getByRole("combobox").value)
      .toBe("dark");

    expect(document.body.classList.contains("dark-theme"))
      .toBe(true);
  });

  // TC03 - Switch back to light mode
  test("User can switch back to light mode", () => {
    localStorage.setItem("medimind-theme", "dark");

    render(<ThemeSettings />);

    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: "light" },
    });

    expect(screen.getByRole("combobox").value)
      .toBe("light");

    expect(document.body.classList.contains("dark-theme"))
      .toBe(false);
  });

  // TC04 - Save dark theme preference
  test("Dark theme preference is saved", () => {
    render(<ThemeSettings />);

    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: "dark" },
    });

    expect(localStorage.getItem("medimind-theme"))
      .toBe("dark");
  });

  // TC05 - Save light theme preference
  test("Light theme preference is saved", () => {
    localStorage.setItem("medimind-theme", "dark");

    render(<ThemeSettings />);

    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: "light" },
    });

    expect(localStorage.getItem("medimind-theme"))
      .toBe("light");
  });

  // TC06 - Restore saved preference
  test("Saved dark theme is restored when the page reopens", () => {
    const { unmount } = render(<ThemeSettings />);

    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: "dark" },
    });

    unmount();
    document.body.classList.remove("dark-theme");

    render(<ThemeSettings />);

    expect(screen.getByRole("combobox").value)
      .toBe("dark");

    expect(document.body.classList.contains("dark-theme"))
      .toBe(true);
  });

  // TC07 - Arabic interface
  test("Theme settings are displayed in Arabic", () => {
    localStorage.setItem("medimindLanguage", "ar");

    render(<ThemeSettings />);

    expect(screen.getByText("المظهر")).toBeTruthy();
    expect(screen.getByText("الوضع الفاتح")).toBeTruthy();
    expect(screen.getByText("الوضع الداكن")).toBeTruthy();

    expect(
      screen.getByRole("combobox")
        .closest(".theme-settings-page")
        .getAttribute("dir")
    ).toBe("rtl");
  });

  // TC08 - Language synchronization
  test("Theme settings respond to language changes", () => {
    render(<ThemeSettings />);

    localStorage.setItem("medimindLanguage", "ar");

    fireEvent(
      window,
      new Event("medimind-language-change")
    );

    expect(screen.getByText("المظهر")).toBeTruthy();
  });
});