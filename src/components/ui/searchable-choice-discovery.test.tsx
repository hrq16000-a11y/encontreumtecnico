import { fireEvent, render, screen, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SearchableChoice } from "./searchable-choice";
import { discoveryChoices, rankDiscoverySuggestions } from "@/lib/nearby-discovery";

const categories = [{ slug: "computadores", label: "Computadores e notebooks" }, { slug: "redes", label: "Redes e conectividade" }];
const services = [{ slug: "manutencao-notebook", label: "Manutenção de notebooks", category_slug: "computadores" }];
const options = discoveryChoices(categories, services);
const rank = (choices: readonly (typeof options)[number][], text: string) => rankDiscoverySuggestions(choices, text, categories, services);

afterEach(cleanup);

describe("Autocomplete de problema por confirmação explícita", () => {
  it("mantém o filtro anterior enquanto digita, apresenta sugestões e confirma pelo teclado", () => {
    const onChange = vi.fn();
    render(<SearchableChoice id="context" value="redes" options={options} clearOnEdit={false}
      onChange={onChange} rankOptions={rank} />);
    const field = screen.getByRole("combobox");
    fireEvent.change(field, { target: { value: "Meu notebook não liga" } });
    expect(onChange).not.toHaveBeenCalled();
    expect(field.getAttribute("data-choice-value")).toBe("redes");
    expect(screen.getByRole("option", { name: /Manutenção de notebooks/ })).toBeTruthy();
    fireEvent.keyDown(field, { key: "ArrowDown" });
    expect(field.getAttribute("aria-activedescendant")).toBeTruthy();
    fireEvent.keyDown(field, { key: "Enter" });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith("service:manutencao-notebook");
  });

  it("mantém a busca literal nos demais comboboxes", () => {
    const onChange = vi.fn();
    render(<SearchableChoice id="generic" value="" options={options} onChange={onChange} />);
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "Meu notebook não liga" } });
    expect(screen.queryByRole("option", { name: /Manutenção de notebooks/ })).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });
});
