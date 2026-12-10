import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import React, { useState } from "react";
import { ShadowrunFinanceCard } from "../ShadowrunFinanceCard";
import { GenericCharacter } from "../../../core/types";

const baseCharacter = (overrides: Partial<GenericCharacter> = {}): GenericCharacter => ({
  schemaVersion: 2,
  exportVersion: 1,
  systemId: "shadowrun",
  name: "Testläufer",
  attributes: {},
  resources: {},
  skills: [],
  weapons: { melee: [], ranged: [] },
  inventory: [],
  abilities: [],
  party: [],
  currency: { "¥": 10000 },
  systemData: { lifestyle: "Mittelstand", lifestyleCost: 5000 },
  ...overrides,
});

/** Harness, der den Charakter-State wie die echte App hält. */
const Harness = ({
  initial,
  isEditing = false,
}: {
  initial: GenericCharacter;
  isEditing?: boolean;
}) => {
  const [character, setCharacter] = useState<GenericCharacter>(initial);
  return (
    <ShadowrunFinanceCard
      character={character}
      isEditing={isEditing}
      onUpdate={(updates) => setCharacter((prev) => ({ ...prev, ...updates }))}
    />
  );
};

const balance = () => screen.getByTestId("finance-balance").textContent;
const descriptions = () =>
  screen.getAllByTestId("finance-entry-description").map((el) => el.textContent);

describe("ShadowrunFinanceCard", () => {
  it("zeigt Guthaben, Lifestyle und Monatskosten an", () => {
    render(<Harness initial={baseCharacter()} />);
    expect(balance()).toContain("10.000");
    expect(screen.getByTestId("finance-lifestyle")).toHaveTextContent("Mittelstand");
    expect(screen.getByTestId("finance-cost")).toHaveTextContent("5.000");
  });

  it("zieht den halben Lifestyle per Tastendruck ab und bucht ihn", () => {
    render(<Harness initial={baseCharacter()} />);
    fireEvent.click(screen.getByTestId("finance-pay-half"));
    expect(balance()).toContain("7.500");
    expect(descriptions()[0]).toContain("Lebensstil (Mittelstand) hal bezahlt");
  });

  it("zieht den vollen Lifestyle ab", () => {
    render(<Harness initial={baseCharacter()} />);
    fireEvent.click(screen.getByTestId("finance-pay-full"));
    expect(balance()).toContain("5.000");
    expect(descriptions()[0]).toContain("bezahlt");
  });

  it("zieht einen freien Teilbetrag ab", () => {
    render(<Harness initial={baseCharacter()} />);
    fireEvent.change(screen.getByPlaceholderText("Teilbetrag"), {
      target: { value: "1250" },
    });
    fireEvent.click(screen.getByTestId("finance-pay-partial"));
    expect(balance()).toContain("8.750");
    expect(descriptions()[0]).toContain("anteilig bezahlt");
  });

  it("bucht eine freie Ausgabe als Abgang", () => {
    render(<Harness initial={baseCharacter()} />);
    fireEvent.change(screen.getByPlaceholderText("Beschreibung"), {
      target: { value: "Schusspanzer" },
    });
    fireEvent.change(screen.getByPlaceholderText("Betrag"), { target: { value: "800" } });
    fireEvent.click(screen.getByText(/Ausgang/));
    expect(balance()).toContain("9.200");
    expect(descriptions()[0]).toContain("Schusspanzer");
  });

  it("bucht eine freie Einnahme als Eingang", () => {
    render(<Harness initial={baseCharacter()} />);
    fireEvent.change(screen.getByPlaceholderText("Beschreibung"), {
      target: { value: "Auftrag" },
    });
    fireEvent.change(screen.getByPlaceholderText("Betrag"), { target: { value: "2500" } });
    fireEvent.click(screen.getByText(/Eingang/));
    expect(balance()).toContain("12.500");
  });

  it("zeigt die Stammdaten-Editor nur im Bearbeiten-Modus", () => {
    const { rerender } = render(<Harness initial={baseCharacter()} />);
    expect(screen.queryByText("Stammdaten")).not.toBeInTheDocument();
    rerender(<Harness initial={baseCharacter()} isEditing />);
    expect(screen.getByText("Stammdaten")).toBeInTheDocument();
  });

  it("setzt das Guthaben im Bearbeiten-Modus und protokolliert die Differenz", () => {
    render(<Harness initial={baseCharacter()} isEditing />);
    const input = screen.getByDisplayValue("10000");
    fireEvent.change(input, { target: { value: "12000" } });
    fireEvent.click(screen.getByText("OK"));
    expect(balance()).toContain("12.000");
    expect(descriptions()[0]).toContain("Guthaben angepasst");
  });

  it("aendert Lifestyle und Monatskosten im Bearbeiten-Modus", () => {
    render(<Harness initial={baseCharacter()} isEditing />);
    const cost = screen.getByTestId("finance-cost-input");
    fireEvent.change(cost, { target: { value: "7500" } });
    expect(screen.getByTestId("finance-cost")).toHaveTextContent("7.500");

    const lifestyle = screen.getByTestId("finance-lifestyle-input");
    fireEvent.change(lifestyle, { target: { value: "Oberschicht" } });
    expect(screen.getByTestId("finance-lifestyle")).toHaveTextContent("Oberschicht");
  });

  it("verwirft eine ungueltige Kosten-Eingabe beim Verlassen des Feldes", () => {
    render(<Harness initial={baseCharacter()} isEditing />);
    const cost = screen.getByTestId("finance-cost-input");
    fireEvent.change(cost, { target: { value: "abc" } });
    fireEvent.blur(cost);
    expect(screen.getByTestId("finance-cost-input")).toHaveValue("5000");
  });

  it("zieht den Detailbetrag einer Lifestyle-Buchung beim Bearbeiten nach", () => {
    render(<Harness initial={baseCharacter()} />);
    fireEvent.click(screen.getByTestId("finance-pay-half"));
    // Betrag der Buchung aendern
    fireEvent.click(screen.getAllByTestId("finance-entry-edit")[0]);
    const amountInput = screen.getByDisplayValue("-2500");
    fireEvent.change(amountInput, { target: { value: "-2000" } });
    fireEvent.click(screen.getByTestId("finance-entry-save"));
    expect(balance()).toContain("8.000");
    expect(descriptions()[0]).toContain("2.000");
  });

  it("zeigt bestehende Buchungen im Kontoverlauf", () => {
    const character = baseCharacter({
      currency: { "¥": 9500 },
      systemData: {
        lifestyle: "Mittelstand",
        lifestyleCost: 5000,
        nuyenHistory: [
          {
            id: "e1",
            description: "Auftrag",
            amount: 1500,
            balanceAfter: 9500,
            timestamp: "12:00",
          },
        ],
      },
    });
    render(<Harness initial={character} />);
    expect(screen.getByText("Kontoverlauf (1)")).toBeInTheDocument();
    expect(descriptions()[0]).toContain("Auftrag");
    expect(screen.getByTestId("finance-entry-amount")).toHaveTextContent("+1.500");
  });
});
